import SwiftUI
import UIKit

struct SettingsView: View {
    @EnvironmentObject private var settings: AppSettings
    @EnvironmentObject private var audio: AudioReactiveEngine
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    /// Streaming apps play their own music; Universalis listens through the microphone.
    private struct Service: Identifiable {
        let name: String
        let app: String
        let web: String
        var id: String { name }
    }

    private let services = [
        Service(name: "Apple Music", app: "music://", web: "https://music.apple.com"),
        Service(name: "Spotify", app: "spotify://", web: "https://open.spotify.com"),
        Service(name: "SoundCloud", app: "soundcloud://", web: "https://soundcloud.com"),
        Service(name: "YouTube Music", app: "youtubemusic://", web: "https://music.youtube.com"),
    ]

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    ForEach(services) { service in
                        Button {
                            open(app: service.app, web: service.web)
                        } label: {
                            LabeledContent(service.name) {
                                Image(systemName: "arrow.up.forward.app").foregroundStyle(.secondary)
                            }
                        }
                        .foregroundStyle(.primary)
                    }
                } header: {
                    Text("Music services")
                } footer: {
                    Text("Play music in any app or on any speaker, then choose Listen. Universalis follows the sound through the microphone and never signs in to or reads your streaming accounts.")
                }

                Section("Microphone") {
                    switch audio.microphone {
                    case .granted:
                        LabeledContent("Access", value: "Allowed")
                    case .denied:
                        LabeledContent("Access", value: "Not allowed")
                        Button("Open Settings") {
                            if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
                        }
                    case .undetermined:
                        LabeledContent("Access", value: "Asked when you choose Listen")
                    }
                }

                Section {
                    VStack(alignment: .leading) {
                        Text("Response strength")
                        Slider(value: $settings.responseStrength, in: 0.25...2) {
                            Text("Response strength")
                        } minimumValueLabel: {
                            Image(systemName: "circle.dotted")
                        } maximumValueLabel: {
                            Image(systemName: "circle.hexagongrid.fill")
                        }
                    }
                    Stepper("Each artwork: \(settings.artworkSeconds) s", value: $settings.artworkSeconds, in: 15...300, step: 15)
                    Toggle("Keep screen on while listening", isOn: $settings.keepScreenAwake)
                } header: {
                    Text("Visuals")
                }

                Section {
                    Text("Sound from the microphone is analysed on this device. It is never recorded, stored or sent anywhere.")
                    Text("Artwork images courtesy of the Art Institute of Chicago, released under CC0.")
                    LabeledContent("Version", value: Self.version)
                } header: {
                    Text("About")
                }
            }
            .navigationTitle("Settings")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
    }

    private func open(app: String, web: String) {
        guard let appURL = URL(string: app), let webURL = URL(string: web) else { return }
        openURL(appURL) { accepted in
            if !accepted { openURL(webURL) }
        }
    }

    private static var version: String {
        let info = Bundle.main.infoDictionary
        let version = info?["CFBundleShortVersionString"] as? String ?? "1.0"
        let build = info?["CFBundleVersion"] as? String ?? "1"
        return "\(version) (\(build))"
    }
}
