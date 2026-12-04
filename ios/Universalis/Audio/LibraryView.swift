import SwiftUI
import UniformTypeIdentifiers

struct LibraryView: View {
    @EnvironmentObject private var library: MusicLibrary
    @EnvironmentObject private var audio: AudioReactiveEngine
    @Environment(\.dismiss) private var dismiss
    @State private var importing = false

    var body: some View {
        NavigationStack {
            Group {
                if library.tracks.isEmpty {
                    ContentUnavailableView {
                        Label("No music yet", systemImage: "music.note")
                    } description: {
                        Text("Import audio files you own from Files. They stay on this device.")
                    } actions: {
                        Button("Import music") { importing = true }
                            .buttonStyle(.borderedProminent)
                    }
                } else {
                    List {
                        Section {
                            ForEach(Array(library.tracks.enumerated()), id: \.element.id) { index, track in
                                Button {
                                    audio.play(library.tracks, startAt: index)
                                    dismiss()
                                } label: {
                                    HStack {
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(track.title).foregroundStyle(.primary)
                                            if let artist = track.artist {
                                                Text(artist).font(.footnote).foregroundStyle(.secondary)
                                            }
                                        }
                                        Spacer()
                                        if audio.current?.id == track.id {
                                            Image(systemName: audio.isPlaying ? "speaker.wave.2.fill" : "speaker.fill")
                                                .foregroundStyle(.tint)
                                                .accessibilityLabel("Now playing")
                                        }
                                    }
                                }
                            }
                            .onDelete { library.remove(at: $0) }
                        } footer: {
                            Text("Use music you own or have the rights to play.")
                        }
                    }
                }
            }
            .overlay {
                if library.importing { ProgressView("Importing…").padding().background(.regularMaterial, in: .rect(cornerRadius: 12)) }
            }
            .navigationTitle("My music")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
                ToolbarItem(placement: .primaryAction) {
                    Button { importing = true } label: { Label("Import", systemImage: "plus") }
                }
            }
            .fileImporter(isPresented: $importing, allowedContentTypes: [.audio], allowsMultipleSelection: true) { result in
                if case .success(let urls) = result {
                    Task { await library.importFiles(urls) }
                }
            }
            .alert("Import", isPresented: Binding(get: { library.lastError != nil },
                                                  set: { if !$0 { library.lastError = nil } })) {
                Button("OK", role: .cancel) {}
            } message: {
                Text(library.lastError ?? "")
            }
        }
    }
}
