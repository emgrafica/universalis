import SwiftUI

@main
struct UniversalisApp: App {
    @StateObject private var settings = AppSettings()
    @StateObject private var audio = AudioReactiveEngine()
    @StateObject private var library = MusicLibrary()
    @StateObject private var gallery = GalleryStore()
    @StateObject private var renderer = RendererController()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(settings)
                .environmentObject(audio)
                .environmentObject(library)
                .environmentObject(gallery)
                .environmentObject(renderer)
                .preferredColorScheme(.dark)
        }
    }
}
