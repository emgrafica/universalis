import SwiftUI
import UIKit
import WebKit

/// Owns the web view that runs the Musica Universalis renderers and talks to the
/// page through `window.UniversalisNative` (app/native-bridge.js).
@MainActor
final class RendererController: NSObject, ObservableObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    /// One renderer for the whole app; it moves to an external display when one connects.
    static let shared = RendererController()

    struct Stage: Identifiable, Hashable {
        let id: String
        let title: String
    }

    static let stages = [
        Stage(id: "listen", title: "Listening room"),
        Stage(id: "cassiopeia", title: "Cassiopeia"),
        Stage(id: "expo-67", title: "Expo ’67"),
        Stage(id: "seasons", title: "Seasons"),
        Stage(id: "fieldnotes", title: "Fieldnotes"),
        Stage(id: "bearna", title: "Bearna 1043"),
        Stage(id: "about", title: "About"),
    ]

    let webView: WKWebView
    @Published private(set) var route = "listen"
    @Published private(set) var onExternalDisplay = false
    @Published private(set) var cameraActive = false
    /// Set when the camera was asked for but didn't start, cleared after it is read.
    @Published var cameraProblem = false

    private var ready = false
    private var loaded = false
    private var active = false
    private var skipIntroductionOnReady = false
    private var lastLevel = -1.0
    private var configJSON = ""
    private var rotation: Timer?
    private var cameraRequested = false
    private var cameraRequestedAt: Date?
    private var cameraFacing = "user"
    private weak var phoneHost: UIView?
    private weak var externalHost: UIView?

    override init() {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: BundleSchemeHandler.scheme)
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        webView = WKWebView(frame: .zero, configuration: configuration)
        super.init()
        webView.configuration.userContentController.add(WeakScriptMessageHandler(self), name: "universalis")
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.backgroundColor = .black
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        #if DEBUG
        webView.isInspectable = true
        #endif
    }

    // MARK: Configuration

    /// Supplies the gallery works (or none, for the studio mark) and loads or reloads the page.
    func configure(artwork: [Artwork], seconds: Int) {
        let json = Self.nativeConfig(artwork: artwork, seconds: seconds)
        startRotation(every: seconds, enabled: artwork.count > 1)
        guard json != configJSON else { return }
        configJSON = json
        let scripts = webView.configuration.userContentController
        scripts.removeAllUserScripts()
        scripts.addUserScript(WKUserScript(source: "window.UniversalisNativeConfig = \(json);",
                                           injectionTime: .atDocumentStart, forMainFrameOnly: true))
        ready = false
        if loaded {
            skipIntroductionOnReady = true
            webView.reload()
        } else {
            loaded = true
            webView.load(URLRequest(url: BundleSchemeHandler.startURL))
        }
    }

    private static func nativeConfig(artwork: [Artwork], seconds: Int) -> String {
        var config: [String: Any] = [:]
        if !artwork.isEmpty {
            let images: [[String: Any]] = artwork.prefix(60).map { work in
                [
                    "id": work.id,
                    "url": work.imageURL.absoluteString,
                    "alt": work.altText ?? "\(work.title) by \(work.artist)",
                    "credit": ["title": work.title, "year": work.date,
                               "artist": "\(work.artist) · The Art Institute of Chicago"],
                ]
            }
            config["artwork"] = ["seconds": seconds, "rotate": false, "images": images]
        }
        let data = (try? JSONSerialization.data(withJSONObject: config, options: [.sortedKeys])) ?? Data("{}".utf8)
        return String(decoding: data, as: UTF8.self)
    }

    private func startRotation(every seconds: Int, enabled: Bool) {
        rotation?.invalidate()
        rotation = nil
        guard enabled else { return }
        rotation = Timer.scheduledTimer(withTimeInterval: TimeInterval(max(15, seconds)), repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.evaluate("window.UniversalisNative?.nextArtwork()") }
        }
    }

    // MARK: Where the renderer is shown

    /// The phone's full-screen container. The renderer returns here when the TV disconnects.
    func attachToPhone(_ host: UIView) {
        phoneHost = host
        if !onExternalDisplay { move(to: host) }
    }

    func attachToExternalDisplay(_ host: UIView) {
        externalHost = host
        onExternalDisplay = true
        move(to: host)
    }

    func externalDisplayDisconnected() {
        externalHost = nil
        onExternalDisplay = false
        if let phoneHost { move(to: phoneHost) }
    }

    private func move(to host: UIView) {
        guard webView.superview !== host else { return }
        webView.removeFromSuperview()
        webView.frame = host.bounds
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        host.addSubview(webView)
    }

    // MARK: Commands

    func setCamera(_ on: Bool) {
        cameraRequested = on
        cameraRequestedAt = on ? Date() : nil
        if on { route = "listen" }
        evaluate("window.UniversalisNative?.camera(\(on))")
    }

    func setCameraFacing(_ facing: String) {
        cameraFacing = facing == "environment" ? "environment" : "user"
        evaluate("window.UniversalisNative?.setCameraFacing('\(cameraFacing)')")
    }

    func setLevel(_ level: Double) {
        guard ready, active else { return }
        // Skip near-identical frames; always send silence so particles settle.
        if level != 0, abs(level - lastLevel) < 0.002 { return }
        lastLevel = level
        evaluate("window.UniversalisNative?.setLevel(\(String(format: "%.4f", level)))")
    }

    func setActive(_ value: Bool) {
        active = value
        lastLevel = -1
        if ready { evaluate("window.UniversalisNative?.setActive(\(value))") }
    }

    func go(_ scene: String) {
        route = scene
        evaluate("window.UniversalisNative?.go('\(scene)')")
    }

    private func evaluate(_ script: String) {
        webView.evaluateJavaScript(script, completionHandler: nil)
    }

    // MARK: Page messages

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        switch type {
        case "ready":
            ready = true
            route = body["route"] as? String ?? "listen"
            evaluate("window.UniversalisNative?.setActive(\(active))")
            evaluate("window.UniversalisNative?.setCameraFacing('\(cameraFacing)')")
            cameraActive = false
            cameraRequested = false
            if skipIntroductionOnReady {
                skipIntroductionOnReady = false
                evaluate("window.UniversalisNative?.skipIntroduction()")
            }
        case "route":
            route = body["route"] as? String ?? route
        case "camera":
            let active = body["active"] as? Bool ?? false
            // The renderer marks the camera on while it waits for permission and turns it off
            // again if the camera fails; an off soon after the request means it didn't start.
            if !active, cameraRequested, let asked = cameraRequestedAt, Date().timeIntervalSince(asked) < 20 {
                cameraProblem = true
            }
            cameraActive = active
            if !active { cameraRequested = false }
        case "error":
            #if DEBUG
            print("Renderer error:", body["message"] ?? "")
            #endif
        default:
            break
        }
    }

    // MARK: Navigation

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = navigationAction.request.url else { return .cancel }
        if url.scheme == BundleSchemeHandler.scheme || url.scheme == "about" { return .allow }
        // Links in the case studies open in Safari; nothing else leaves the app.
        if (url.scheme == "https" || url.scheme == "http"), navigationAction.navigationType == .linkActivated {
            _ = await UIApplication.shared.open(url)
        }
        return .cancel
    }

    // MARK: Camera permission

    /// The page may use the camera for camera particles. The microphone stays with the
    /// app's own audio engine, so the page never gets it.
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        origin.protocol == BundleSchemeHandler.scheme && type == .camera ? .grant : .deny
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        ready = false
        webView.reload()
    }
}

/// Breaks the retain cycle between WKUserContentController and the controller.
@MainActor
private final class WeakScriptMessageHandler: NSObject, WKScriptMessageHandler {
    private weak var target: (any WKScriptMessageHandler)?

    init(_ target: any WKScriptMessageHandler) {
        self.target = target
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}

/// The phone's full-screen host. A tap anywhere reveals the controls without stopping
/// the page from receiving the same touch.
struct RendererView: UIViewRepresentable {
    let controller: RendererController
    var onTap: () -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onTap: onTap) }

    func makeUIView(context: Context) -> UIView {
        let host = UIView()
        host.backgroundColor = .black
        let tap = UITapGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.tapped))
        tap.cancelsTouchesInView = false
        tap.delegate = context.coordinator
        host.addGestureRecognizer(tap)
        controller.attachToPhone(host)
        return host
    }

    func updateUIView(_ host: UIView, context: Context) {
        context.coordinator.onTap = onTap
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var onTap: () -> Void

        init(onTap: @escaping () -> Void) {
            self.onTap = onTap
        }

        @objc func tapped() { onTap() }

        func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                               shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }
    }
}
