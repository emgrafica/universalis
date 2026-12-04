import UIKit

/// Sends the external-display scene to its own delegate. SwiftUI keeps the main scene.
final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: session.role)
        if session.role == .windowExternalDisplayNonInteractive {
            configuration.delegateClass = ExternalDisplaySceneDelegate.self
        }
        return configuration
    }
}

/// When the phone mirrors to an Apple TV or a display is plugged in, the renderer moves
/// to that screen full size, and the phone shows the controls.
final class ExternalDisplaySceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: windowScene)
        let controller = UIViewController()
        controller.view.backgroundColor = .black
        window.rootViewController = controller
        window.isHidden = false
        self.window = window
        RendererController.shared.attachToExternalDisplay(controller.view)
    }

    func sceneDidDisconnect(_ scene: UIScene) {
        window = nil
        RendererController.shared.externalDisplayDisconnected()
    }
}
