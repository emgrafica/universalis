import Foundation

/// Which works the renderer shows. An empty selection shows the studio's own particle art.
@MainActor
final class GalleryStore: ObservableObject {
    enum LoadState {
        case loading
        case loaded([Artwork])
        case failed(String)
    }

    private enum Key {
        static let collection = "gallery.collection"
        static let works = "gallery.works"
    }

    @Published private(set) var shownCollectionID: String?
    @Published private(set) var shownWorks: [Artwork] = []
    @Published private(set) var states: [String: LoadState] = [:]

    private let defaults = UserDefaults.standard

    init() {
        shownCollectionID = defaults.string(forKey: Key.collection)
        if let data = defaults.data(forKey: Key.works),
           let works = try? JSONDecoder().decode([Artwork].self, from: data) {
            shownWorks = works
        }
    }

    func load(_ collection: ArtCollection) async {
        if case .loaded? = states[collection.id] { return }
        states[collection.id] = .loading
        do {
            let works = try await ArtInstituteClient.search(collection.query)
            states[collection.id] = works.isEmpty ? .failed("No public-domain works found.") : .loaded(works)
        } catch {
            states[collection.id] = .failed("Couldn’t reach the Art Institute. Check your connection.")
        }
    }

    func show(_ collection: ArtCollection, works: [Artwork]) {
        shownCollectionID = collection.id
        shownWorks = works
        persist()
    }

    func showStudioArt() {
        shownCollectionID = nil
        shownWorks = []
        persist()
    }

    private func persist() {
        defaults.set(shownCollectionID, forKey: Key.collection)
        defaults.set(try? JSONEncoder().encode(shownWorks), forKey: Key.works)
    }
}
