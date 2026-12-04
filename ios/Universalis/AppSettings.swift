import Foundation

/// Listener preferences, kept in UserDefaults.
@MainActor
final class AppSettings: ObservableObject {
    private enum Key {
        static let strength = "response.strength"
        static let libraryStrength = "response.libraryStrength"
        static let facing = "camera.facing"
        static let seconds = "artwork.seconds"
        static let awake = "display.keepAwake"
    }

    private let defaults = UserDefaults.standard

    /// Multiplies the audio level that moves the particles (0.25–2), set separately for the
    /// microphone (a voice may want a subtle effect) and for the listener's own files.
    @Published var listenStrength: Double {
        didSet { defaults.set(listenStrength, forKey: Key.strength) }
    }

    @Published var libraryStrength: Double {
        didSet { defaults.set(libraryStrength, forKey: Key.libraryStrength) }
    }

    /// "user" (front) or "environment" (back) camera for camera particles.
    @Published var cameraFacing: String {
        didSet { defaults.set(cameraFacing, forKey: Key.facing) }
    }

    /// Seconds each artwork stays on screen before the next one.
    @Published var artworkSeconds: Int {
        didSet { defaults.set(artworkSeconds, forKey: Key.seconds) }
    }

    /// Keeps the screen on while Universalis responds to music.
    @Published var keepScreenAwake: Bool {
        didSet { defaults.set(keepScreenAwake, forKey: Key.awake) }
    }

    init() {
        defaults.register(defaults: [Key.strength: 1.0, Key.libraryStrength: 1.0, Key.facing: "user",
                                     Key.seconds: 45, Key.awake: true])
        listenStrength = defaults.double(forKey: Key.strength)
        libraryStrength = defaults.double(forKey: Key.libraryStrength)
        cameraFacing = defaults.string(forKey: Key.facing) ?? "user"
        artworkSeconds = defaults.integer(forKey: Key.seconds)
        keepScreenAwake = defaults.bool(forKey: Key.awake)
    }
}
