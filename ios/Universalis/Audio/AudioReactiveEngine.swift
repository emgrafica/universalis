import Accelerate
import AVFoundation
import MediaPlayer

/// Measures how loud the music is and reports a smoothed level (0–1) for the renderer.
///
/// Two sources, neither of which touches a streaming service:
/// - Listen: the microphone hears music playing in another app, on another device or
///   on a speaker. The session mixes with other apps, so their playback continues.
/// - My music: audio files the listener imported, played and analysed here.
@MainActor
final class AudioReactiveEngine: ObservableObject {
    enum Source: String, CaseIterable, Identifiable {
        case off, listen, library
        var id: String { rawValue }
        var title: String {
            switch self {
            case .off: "Off"
            case .listen: "Listen"
            case .library: "My music"
            }
        }
        var symbol: String {
            switch self {
            case .off: "speaker.slash"
            case .listen: "ear"
            case .library: "music.note"
            }
        }
    }

    enum MicrophoneAccess { case undetermined, granted, denied }

    private enum EngineError: LocalizedError {
        case noInput
        var errorDescription: String? { "No microphone is available." }
    }

    @Published private(set) var source: Source = .off
    @Published private(set) var microphone = AudioReactiveEngine.currentMicrophoneAccess()
    @Published private(set) var current: LibraryTrack?
    @Published private(set) var isPlaying = false
    @Published var lastError: String?

    /// Multipliers from Settings, one for each source.
    var listenStrength = 1.0
    var libraryStrength = 1.0
    /// Receives every smoothed level, about 45 times a second while a source is on.
    var levelHandler: (@MainActor (Double) -> Void)?
    private(set) var level = 0.0

    private var engine: AVAudioEngine?
    private var player: AVAudioPlayerNode?
    private var queue: [LibraryTrack] = []
    private var index = 0
    private var duration = 0.0
    private var generation = 0
    private var lastUpdate: TimeInterval?
    private var commandsInstalled = false
    private var interruptionObserver: NSObjectProtocol?

    init() {
        interruptionObserver = NotificationCenter.default.addObserver(
            forName: AVAudioSession.interruptionNotification, object: nil, queue: .main
        ) { [weak self] note in
            let type = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt)
                .flatMap { AVAudioSession.InterruptionType(rawValue: $0) }
            let options = (note.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt)
                .map { AVAudioSession.InterruptionOptions(rawValue: $0) } ?? []
            MainActor.assumeIsolated { self?.handleInterruption(type, resume: options.contains(.shouldResume)) }
        }
    }

    nonisolated static func currentMicrophoneAccess() -> MicrophoneAccess {
        switch AVAudioApplication.shared.recordPermission {
        case .granted: .granted
        case .denied: .denied
        default: .undetermined
        }
    }

    // MARK: Listen

    func listen() async {
        if microphone != .granted {
            let granted = await AVAudioApplication.requestRecordPermission()
            microphone = granted ? .granted : .denied
            guard granted else { return }
        }
        stopEngine()
        do {
            let session = AVAudioSession.sharedInstance()
            // Measurement mode turns off voice processing and automatic gain.
            try session.setCategory(.playAndRecord, mode: .measurement,
                                    options: [.mixWithOthers, .defaultToSpeaker, .allowBluetoothA2DP, .allowAirPlay])
            try session.setActive(true)
            let engine = AVAudioEngine()
            let input = engine.inputNode
            let format = input.outputFormat(forBus: 0)
            guard format.sampleRate > 0, format.channelCount > 0 else { throw EngineError.noInput }
            input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
                let rms = Self.rms(buffer)
                Task { @MainActor in self?.receive(rms) }
            }
            try engine.start()
            self.engine = engine
            source = .listen
            current = nil
            clearNowPlaying()
        } catch {
            fail(error)
        }
    }

    // MARK: My music

    func play(_ tracks: [LibraryTrack], startAt start: Int = 0) {
        guard !tracks.isEmpty else { return }
        queue = tracks
        index = min(max(0, start), tracks.count - 1)
        do {
            try prepareLibraryEngine()
            try scheduleCurrent()
        } catch {
            fail(error)
        }
    }

    func togglePlayback() {
        isPlaying ? pause() : resume()
    }

    func pause() {
        guard source == .library, let player else { return }
        player.pause()
        isPlaying = false
        updateNowPlayingRate()
    }

    func resume() {
        guard source == .library, let engine, let player else { return }
        do {
            if !engine.isRunning { try engine.start() }
            player.play()
            isPlaying = true
            updateNowPlayingRate()
        } catch {
            fail(error)
        }
    }

    func next() { skip(by: 1) }
    func previous() { skip(by: -1) }

    private func skip(by offset: Int) {
        guard source == .library, !queue.isEmpty else { return }
        index = (index + offset + queue.count) % queue.count
        do { try scheduleCurrent() } catch { fail(error) }
    }

    private func prepareLibraryEngine() throws {
        if source == .library, engine != nil, player != nil { return }
        stopEngine()
        let session = AVAudioSession.sharedInstance()
        // Long-form audio routes to AirPlay speakers and Apple TV as a whole.
        try session.setCategory(.playback, mode: .default, policy: .longFormAudio, options: [])
        try session.setActive(true)
        let engine = AVAudioEngine()
        let player = AVAudioPlayerNode()
        engine.attach(player)
        engine.connect(player, to: engine.mainMixerNode, format: nil)
        let mixer = engine.mainMixerNode
        mixer.installTap(onBus: 0, bufferSize: 1024, format: mixer.outputFormat(forBus: 0)) { [weak self] buffer, _ in
            let rms = Self.rms(buffer)
            Task { @MainActor in self?.receive(rms) }
        }
        engine.prepare()
        try engine.start()
        self.engine = engine
        self.player = player
        source = .library
        installRemoteCommands()
    }

    private func scheduleCurrent() throws {
        guard let engine, let player, queue.indices.contains(index) else { return }
        let track = queue[index]
        let file = try AVAudioFile(forReading: track.url)
        generation += 1
        let token = generation
        player.stop()
        engine.disconnectNodeOutput(player)
        engine.connect(player, to: engine.mainMixerNode, format: file.processingFormat)
        player.scheduleFile(file, at: nil, completionCallbackType: .dataPlayedBack) { [weak self] _ in
            Task { @MainActor in self?.finished(token) }
        }
        if !engine.isRunning { try engine.start() }
        player.play()
        isPlaying = true
        current = track
        duration = Double(file.length) / file.processingFormat.sampleRate
        updateNowPlaying()
    }

    private func finished(_ token: Int) {
        // Stopping or replacing a file also calls its handler; only a natural end advances.
        guard token == generation, source == .library else { return }
        next()
    }

    // MARK: Stop

    func stop() {
        stopEngine()
        source = .off
        current = nil
        clearNowPlaying()
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    private func stopEngine() {
        generation += 1
        if let engine {
            if source == .listen {
                engine.inputNode.removeTap(onBus: 0)
            } else {
                engine.mainMixerNode.removeTap(onBus: 0)
            }
            player?.stop()
            engine.stop()
        }
        engine = nil
        player = nil
        isPlaying = false
        lastUpdate = nil
        level = 0
        levelHandler?(0)
    }

    private func fail(_ error: Error) {
        stop()
        lastError = error.localizedDescription
    }

    private func handleInterruption(_ type: AVAudioSession.InterruptionType?, resume: Bool) {
        guard let type else { return }
        switch type {
        case .began:
            isPlaying = false
        case .ended:
            guard resume else { return }
            if source == .listen {
                try? engine?.start()
            } else if source == .library {
                self.resume()
            }
        @unknown default:
            break
        }
    }

    // MARK: Level

    nonisolated static func rms(_ buffer: AVAudioPCMBuffer) -> Float {
        guard let data = buffer.floatChannelData else { return 0 }
        let frames = Int(buffer.frameLength)
        let channels = Int(buffer.format.channelCount)
        guard frames > 0, channels > 0 else { return 0 }
        var total: Float = 0
        for channel in 0..<channels {
            var meanSquare: Float = 0
            vDSP_measqv(data[channel], 1, &meanSquare, vDSP_Length(frames))
            total += meanSquare
        }
        return (total / Float(channels)).squareRoot()
    }

    /// Same response curve as the web renderer: fast attack, slower release.
    private func receive(_ rms: Float) {
        guard source != .off else { return }
        let now = ProcessInfo.processInfo.systemUptime
        let elapsed = min(0.1, now - (lastUpdate ?? now - 1.0 / 45))
        lastUpdate = now
        // A file is a clean, close signal; the microphone hears a quieter room.
        let gain = source == .listen ? 7.0 : 4.0
        let strength = source == .listen ? listenStrength : libraryStrength
        let target = min(1, max(0, (Double(rms) - 0.006) * gain * strength))
        let time = target > level ? 0.026 : 0.115
        var next = level + (target - level) * (1 - exp(-elapsed / time))
        if next < 0.0005 { next = 0 }
        level = next
        levelHandler?(next)
    }

    // MARK: Now Playing and remote controls

    private func installRemoteCommands() {
        guard !commandsInstalled else { return }
        commandsInstalled = true
        let center = MPRemoteCommandCenter.shared()
        center.playCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.resume() }
            return .success
        }
        center.pauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.pause() }
            return .success
        }
        center.togglePlayPauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.togglePlayback() }
            return .success
        }
        center.nextTrackCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.next() }
            return .success
        }
        center.previousTrackCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.previous() }
            return .success
        }
    }

    private var elapsed: TimeInterval {
        guard let player, let nodeTime = player.lastRenderTime,
              let time = player.playerTime(forNodeTime: nodeTime), time.sampleRate > 0 else { return 0 }
        return max(0, Double(time.sampleTime) / time.sampleRate)
    }

    private func updateNowPlaying() {
        guard let current else { return }
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: current.title,
            MPMediaItemPropertyPlaybackDuration: duration,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: 0.0,
            MPNowPlayingInfoPropertyPlaybackRate: 1.0,
        ]
        if let artist = current.artist { info[MPMediaItemPropertyArtist] = artist }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }

    private func updateNowPlayingRate() {
        guard var info = MPNowPlayingInfoCenter.default().nowPlayingInfo else { return }
        info[MPNowPlayingInfoPropertyElapsedPlaybackTime] = elapsed
        info[MPNowPlayingInfoPropertyPlaybackRate] = isPlaying ? 1.0 : 0.0
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }

    private func clearNowPlaying() {
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
    }
}
