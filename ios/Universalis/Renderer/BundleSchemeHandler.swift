import Foundation
import WebKit

/// Serves the bundled renderer (the `Web` folder built by `npm run build:ios`) at
/// universalis://localhost/ so pages, iframes, scripts and fetches share one origin.
@MainActor
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "universalis"
    static let host = "localhost"
    static let startURL = URL(string: "\(scheme)://\(host)/index.html#listen")!

    private let root: URL?
    private var pending: [ObjectIdentifier: any WKURLSchemeTask] = [:]

    override init() {
        root = Bundle.main.url(forResource: "Web", withExtension: nil)?.standardizedFileURL
        super.init()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: any WKURLSchemeTask) {
        let id = ObjectIdentifier(urlSchemeTask)
        pending[id] = urlSchemeTask
        guard let url = urlSchemeTask.request.url, let file = resolve(url) else {
            complete(id, url: urlSchemeTask.request.url, file: nil, result: .failure(URLError(.fileDoesNotExist)))
            return
        }
        Task.detached(priority: .userInitiated) {
            let result = Result { try Data(contentsOf: file, options: .mappedIfSafe) }
            await self.complete(id, url: url, file: file, result: result)
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: any WKURLSchemeTask) {
        pending.removeValue(forKey: ObjectIdentifier(urlSchemeTask))
    }

    private func complete(_ id: ObjectIdentifier, url: URL?, file: URL?, result: Result<Data, Error>) {
        // A task the page has already cancelled must not receive anything.
        guard let task = pending.removeValue(forKey: id) else { return }
        switch result {
        case .success(let data):
            let headers = [
                "Content-Type": Self.mimeType(for: file?.pathExtension ?? ""),
                "Content-Length": String(data.count),
                "Access-Control-Allow-Origin": "*",
                "Cache-Control": "no-cache",
            ]
            let response = HTTPURLResponse(url: url ?? Self.startURL, statusCode: 200,
                                           httpVersion: "HTTP/1.1", headerFields: headers)!
            task.didReceive(response)
            task.didReceive(data)
            task.didFinish()
        case .failure(let error):
            task.didFailWithError(error)
        }
    }

    /// Maps a request to a file inside the bundle folder, refusing anything outside it.
    private func resolve(_ url: URL) -> URL? {
        guard let root, url.scheme == Self.scheme, url.host == Self.host else { return nil }
        var path = url.path
        while path.hasPrefix("/") { path.removeFirst() }
        if path.isEmpty { path = "index.html" }
        var candidate = root.appendingPathComponent(path).standardizedFileURL
        guard candidate.path.hasPrefix(root.path + "/") else { return nil }
        var isDirectory: ObjCBool = false
        guard FileManager.default.fileExists(atPath: candidate.path, isDirectory: &isDirectory) else { return nil }
        if isDirectory.boolValue {
            candidate.appendPathComponent("index.html")
            guard FileManager.default.fileExists(atPath: candidate.path) else { return nil }
        }
        return candidate
    }

    private static func mimeType(for pathExtension: String) -> String {
        switch pathExtension.lowercased() {
        case "html": "text/html; charset=utf-8"
        case "js", "mjs": "text/javascript; charset=utf-8"
        case "css": "text/css; charset=utf-8"
        case "json": "application/json"
        case "svg": "image/svg+xml"
        case "png": "image/png"
        case "jpg", "jpeg": "image/jpeg"
        case "webp": "image/webp"
        case "gif": "image/gif"
        case "woff2": "font/woff2"
        case "wasm": "application/wasm"
        case "txt": "text/plain; charset=utf-8"
        case "md": "text/markdown; charset=utf-8"
        default: "application/octet-stream"
        }
    }
}
