import AVKit
import SwiftUI

struct ContentView: View {
    @EnvironmentObject private var settings: AppSettings
    @EnvironmentObject private var audio: AudioReactiveEngine
    @EnvironmentObject private var library: MusicLibrary
    @EnvironmentObject private var gallery: GalleryStore
    @EnvironmentObject private var renderer: RendererController

    private enum Sheet: String, Identifiable {
        case gallery, library, settings
        var id: String { rawValue }
    }

    @State private var sheet: Sheet?
    @State private var controlsVisible = true
    @State private var hint: String?
    @State private var hideTask: Task<Void, Never>?
    @State private var hintTask: Task<Void, Never>?

    var body: some View {
        ZStack(alignment: .bottom) {
            RendererView(controller: renderer, onTap: revealControls)
                .ignoresSafeArea()

            if renderer.onExternalDisplay {
                VStack(spacing: 12) {
                    Image(systemName: "tv").font(.system(size: 44, weight: .light))
                    Text("Showing on your TV").font(.title3)
                    Text("Use the controls below. Stop Screen Mirroring in Control Centre to bring the visuals back here.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                .padding(32)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Color.black)
                .ignoresSafeArea()
            }

            VStack(spacing: 10) {
                if let hint {
                    Text(hint)
                        .font(.callout)
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 8)
                        .background(.ultraThinMaterial, in: .capsule)
                        .transition(.opacity)
                }
                if controlsVisible {
                    if audio.source == .library, let track = audio.current {
                        Text([track.title, track.artist].compactMap { $0 }.joined(separator: " · "))
                            .font(.footnote)
                            .lineLimit(1)
                            .foregroundStyle(.secondary)
                    }
                    controlBar.transition(.move(edge: .bottom).combined(with: .opacity))
                }
            }
            .padding(.horizontal)
            .padding(.bottom, 8)
        }
        .background(Color.black)
        .statusBarHidden(!controlsVisible)
        .persistentSystemOverlays(controlsVisible ? .automatic : .hidden)
        .sheet(item: $sheet, onDismiss: scheduleHide) { sheet in
            Group {
                switch sheet {
                case .gallery: GalleryView()
                case .library: LibraryView()
                case .settings: SettingsView()
                }
            }
            .environmentObject(settings)
            .environmentObject(audio)
            .environmentObject(library)
            .environmentObject(gallery)
        }
        .alert("Audio", isPresented: Binding(get: { audio.lastError != nil },
                                             set: { if !$0 { audio.lastError = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(audio.lastError ?? "")
        }
        .onAppear(perform: start)
        .onChange(of: audio.source) { _, source in
            renderer.setActive(source != .off)
            updateIdleTimer()
            if source == .listen { showHint("Listening. Play music in any app or on a speaker nearby.") }
        }
        .onChange(of: settings.listenStrength) { _, value in audio.listenStrength = value }
        .onChange(of: settings.libraryStrength) { _, value in audio.libraryStrength = value }
        .onChange(of: settings.cameraFacing) { _, facing in renderer.setCameraFacing(facing) }
        .onChange(of: renderer.onExternalDisplay) { _, external in
            if external { withAnimation { controlsVisible = true } } else { scheduleHide() }
        }
        .onChange(of: renderer.cameraProblem) { _, problem in
            guard problem else { return }
            renderer.cameraProblem = false
            showHint("The camera didn’t start. Check camera access for Universalis in Settings.")
        }
        .onChange(of: settings.keepScreenAwake) { _, _ in updateIdleTimer() }
        .onChange(of: settings.artworkSeconds) { _, seconds in
            renderer.configure(artwork: gallery.shownWorks, seconds: seconds)
        }
        .onChange(of: gallery.shownWorks) { _, works in
            renderer.configure(artwork: works, seconds: settings.artworkSeconds)
        }
        .onChange(of: audio.microphone) { _, access in
            if access == .denied {
                showHint("Allow microphone access in Settings to use Listen.")
            }
        }
    }

    // MARK: Controls

    private var controlBar: some View {
        HStack(spacing: 4) {
            Menu {
                Picker("Sound source", selection: Binding(get: { audio.source }, set: choose)) {
                    ForEach(AudioReactiveEngine.Source.allCases) { source in
                        Label(source.title, systemImage: source.symbol).tag(source)
                    }
                }
            } label: {
                icon(audio.source.symbol)
            }
            .accessibilityLabel("Sound source: \(audio.source.title)")

            if audio.source == .library {
                button("backward.fill", "Previous track") { audio.previous() }
                button(audio.isPlaying ? "pause.fill" : "play.fill", audio.isPlaying ? "Pause" : "Play") {
                    audio.togglePlayback()
                }
                button("forward.fill", "Next track") { audio.next() }
            }

            RoutePicker()
                .frame(width: 44, height: 44)
                .accessibilityLabel("AirPlay")

            Menu {
                Picker("Scene", selection: Binding(get: { renderer.route }, set: { renderer.go($0) })) {
                    ForEach(RendererController.stages) { stage in
                        Text(stage.title).tag(stage.id)
                    }
                }
            } label: {
                icon("sparkles")
            }
            .accessibilityLabel("Scenes")

            button(renderer.cameraActive ? "camera.fill" : "camera",
                   renderer.cameraActive ? "Stop camera particles" : "Camera particles") {
                renderer.setCamera(!renderer.cameraActive)
            }

            button("photo.on.rectangle", "Gallery") { sheet = .gallery }
            button("music.note.list", "My music") { sheet = .library }
            button("gearshape", "Settings") { sheet = .settings }
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 4)
        .background(.ultraThinMaterial, in: .capsule)
        .simultaneousGesture(TapGesture().onEnded { scheduleHide() })
    }

    private func icon(_ symbol: String) -> some View {
        Image(systemName: symbol)
            .font(.system(size: 18, weight: .medium))
            .frame(width: 44, height: 44)
            .contentShape(.rect)
    }

    private func button(_ symbol: String, _ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) { icon(symbol) }
            .buttonStyle(.plain)
            .accessibilityLabel(label)
    }

    // MARK: Behaviour

    private func start() {
        audio.listenStrength = settings.listenStrength
        audio.libraryStrength = settings.libraryStrength
        renderer.setCameraFacing(settings.cameraFacing)
        audio.levelHandler = { [weak renderer = renderer] level in renderer?.setLevel(level) }
        renderer.configure(artwork: gallery.shownWorks, seconds: settings.artworkSeconds)
        scheduleHide()
    }

    private func choose(_ source: AudioReactiveEngine.Source) {
        switch source {
        case .off:
            audio.stop()
        case .listen:
            Task { await audio.listen() }
        case .library:
            if library.tracks.isEmpty {
                sheet = .library
            } else {
                audio.play(library.tracks)
            }
        }
        scheduleHide()
    }

    private func revealControls() {
        withAnimation(.easeOut(duration: 0.2)) { controlsVisible = true }
        scheduleHide()
    }

    private func scheduleHide() {
        hideTask?.cancel()
        hideTask = Task {
            try? await Task.sleep(for: .seconds(5))
            guard !Task.isCancelled, sheet == nil, !renderer.onExternalDisplay else { return }
            withAnimation(.easeIn(duration: 0.4)) { controlsVisible = false }
        }
    }

    private func showHint(_ text: String) {
        hintTask?.cancel()
        withAnimation { hint = text }
        hintTask = Task {
            try? await Task.sleep(for: .seconds(4))
            guard !Task.isCancelled else { return }
            withAnimation { hint = nil }
        }
    }

    private func updateIdleTimer() {
        UIApplication.shared.isIdleTimerDisabled = settings.keepScreenAwake && audio.source != .off
    }
}

/// The system AirPlay button: sends audio to an Apple TV, HomePod or other AirPlay speaker.
/// Screen Mirroring from Control Centre shows the visuals on a TV.
private struct RoutePicker: UIViewRepresentable {
    func makeUIView(context: Context) -> AVRoutePickerView {
        let view = AVRoutePickerView()
        view.tintColor = .white
        view.activeTintColor = .tintColor
        view.prioritizesVideoDevices = false
        return view
    }

    func updateUIView(_ view: AVRoutePickerView, context: Context) {}
}
