import Foundation

/// Listener preferences, kept in UserDefaults.
@MainActor
final class AppSettings: ObservableObject {
    private enum Key {
        static let strength = "response.strength"
        static let seconds = "artwork.seconds"
        static let awake = "display.keepAwake"
    }

    private let defaults = UserDefaults.standard

    /// Multiplies the audio level that moves the particles (0.25–2).
    @Published var responseStrength: Double {
        didSet { defaults.set(responseStrength, forKey: Key.strength) }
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
        defaults.register(defaults: [Key.strength: 1.0, Key.seconds: 45, Key.awake: true])
        responseStrength = defaults.double(forKey: Key.strength)
        artworkSeconds = defaults.integer(forKey: Key.seconds)
        keepScreenAwake = defaults.bool(forKey: Key.awake)
    }
}
