import AVFoundation
import Foundation

struct LibraryTrack: Identifiable, Hashable, Codable, Sendable {
    let id: UUID
    let fileName: String
    var title: String
    var artist: String?

    var url: URL { LibraryStorage.folder.appendingPathComponent(fileName) }
}

/// Imported files live in Application Support/Music, inside the app's own container.
enum LibraryStorage {
    static let folder: URL = {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let folder = base.appendingPathComponent("Music", isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder
    }()

    static var index: URL { folder.appendingPathComponent("library.json") }
}

/// The listener's own audio files, imported from Files.
@MainActor
final class MusicLibrary: ObservableObject {
    @Published private(set) var tracks: [LibraryTrack] = []
    @Published private(set) var importing = false
    @Published var lastError: String?

    init() {
        if let data = try? Data(contentsOf: LibraryStorage.index),
           let saved = try? JSONDecoder().decode([LibraryTrack].self, from: data) {
            tracks = saved.filter { FileManager.default.fileExists(atPath: $0.url.path) }
        }
    }

    func importFiles(_ urls: [URL]) async {
        importing = true
        defer { importing = false }
        var failed = 0
        for url in urls {
            do {
                tracks.append(try await Self.ingest(url))
            } catch {
                failed += 1
            }
        }
        lastError = failed == 0 ? nil : "\(failed) file\(failed == 1 ? "" : "s") couldn’t be imported."
        save()
    }

    func remove(at offsets: IndexSet) {
        for index in offsets {
            try? FileManager.default.removeItem(at: tracks[index].url)
        }
        tracks.remove(atOffsets: offsets)
        save()
    }

    private func save() {
        guard let data = try? JSONEncoder().encode(tracks) else { return }
        try? data.write(to: LibraryStorage.index, options: .atomic)
    }

    /// Copies a picked file into the library and reads its title and artist.
    nonisolated private static func ingest(_ source: URL) async throws -> LibraryTrack {
        let scoped = source.startAccessingSecurityScopedResource()
        defer { if scoped { source.stopAccessingSecurityScopedResource() } }
        let id = UUID()
        let ext = source.pathExtension.isEmpty ? "m4a" : source.pathExtension
        let fileName = "\(id.uuidString).\(ext)"
        let destination = LibraryStorage.folder.appendingPathComponent(fileName)
        try FileManager.default.copyItem(at: source, to: destination)
        // Reject files AVAudioFile can't decode, such as protected purchases.
        do {
            _ = try AVAudioFile(forReading: destination)
        } catch {
            try? FileManager.default.removeItem(at: destination)
            throw error
        }
        let asset = AVURLAsset(url: destination)
        let metadata = (try? await asset.load(.commonMetadata)) ?? []
        func text(_ identifier: AVMetadataIdentifier) async -> String? {
            guard let item = AVMetadataItem.metadataItems(from: metadata, filteredByIdentifier: identifier).first else {
                return nil
            }
            return (try? await item.load(.stringValue)) ?? nil
        }
        let title = await text(.commonIdentifierTitle) ?? source.deletingPathExtension().lastPathComponent
        let artist = await text(.commonIdentifierArtist)
        return LibraryTrack(id: id, fileName: fileName, title: title, artist: artist)
    }
}
