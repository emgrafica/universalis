import SwiftUI

@main
struct UniversalisApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @StateObject private var settings = AppSettings()
    @StateObject private var audio = AudioReactiveEngine()
    @StateObject private var library = MusicLibrary()
    @StateObject private var gallery = GalleryStore()
    @StateObject private var renderer = RendererController.shared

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
