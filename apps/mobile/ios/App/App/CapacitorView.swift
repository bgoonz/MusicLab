import SwiftUI
import Capacitor
import WebKit
import os

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        PracticeLabViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Practice Lab's changes to Capacitor's web view controller.
class PracticeLabViewController: CAPBridgeViewController {
    /// WebKit's element full screen moves the web view into a window of its own, and UIKit aborts the
    /// app because the web view belongs to this view controller (crash seen on an iPhone, 8 December
    /// 2026). The app's own full page (full-page.tsx) covers the screen with CSS instead.
    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let configuration = super.webViewConfiguration(for: instanceConfiguration)
        configuration.preferences.isElementFullscreenEnabled = false
        // The copy of the sandbox inside the app, for running tools offline (OfflineSandboxSchemeHandler below).
        configuration.setURLSchemeHandler(OfflineSandboxSchemeHandler(), forURLScheme: OfflineSandboxSchemeHandler.scheme)
        return configuration
    }

    /// Kept here: WebKit holds its UI and navigation delegates weakly.
    private var frameGuard: MainFrameGuard?
    private var restartGuard: WebContentRestartGuard?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // Tools run in an iframe of this web view. Only the app's own page may reach native code or the
        // microphone, camera and motion sensors (App Review 4.7.2, docs/plans/phone-apps/capacitor-app.md#the-sandbox-inside-the-app).
        if let bridge = bridge as? CapacitorBridge, let webView {
            let guardian = MainFrameGuard(bridge: bridge)
            guardian.install(on: webView)
            frameGuard = guardian
            // iOS stopping the page's process shows the splash and is counted (pass 3, C3 and M-4).
            let restarts = WebContentRestartGuard(bridge: bridge)
            restarts.install(on: webView)
            restartGuard = restarts
        }
        // Sign in with Apple and Google (NativeSignInPlugin.swift), for the web sign-in.
        bridge?.registerPluginInstance(NativeSignInPlugin())
        // Saving files through the share sheet (SaveFilePlugin.swift): a blob: download does nothing in a web view.
        bridge?.registerPluginInstance(SaveFilePlugin())
        // My files: everything saved, kept in the app's Documents folder, also in the Files app (FileLibraryPlugin.swift).
        bridge?.registerPluginInstance(FileLibraryPlugin())
        bridge?.registerPluginInstance(AudioSessionPlugin())
        // The screen stays on while a tool sounds or listens (ScreenAwakePlugin.swift); the web wake lock needs iOS 18.4.
        bridge?.registerPluginInstance(ScreenAwakePlugin())
        // Video links go straight to iOS, so the YouTube app opens with "◀ Practice Lab" (OpenLinkPlugin.swift).
        bridge?.registerPluginInstance(OpenLinkPlugin())
        // The home-screen shortcut to the last tool opened (HomeShortcutsPlugin.swift, M13).
        bridge?.registerPluginInstance(HomeShortcutsPlugin())
        // Settings › Practice Lab in the Settings app, kept in step with Settings in the app (NativeSettingsPlugin.swift).
        bridge?.registerPluginInstance(NativeSettingsPlugin())
        // My files with the musician's own Google Drive or Dropbox: sign-in window and mobile data (CloudSyncPlugin.swift).
        bridge?.registerPluginInstance(CloudSyncPlugin())
        // Swiping in from the screen's left edge goes back a page, like other iOS apps.
        webView?.allowsBackForwardNavigationGestures = true
        // No link-preview pop-up on a long press of a link: it would offer to open the page in Safari.
        webView?.allowsLinkPreview = false
        // Before the page has drawn, the web view shows its own background (it is see-through until the first
        // load, and the splash is added a moment after launch). capacitor.config.ts gives one colour, the
        // light page's, which flashed light between the dark launch screen and the splash in dark mode. This
        // follows the phone's mode with the page's own backgrounds (global.css --bg).
        webView?.backgroundColor = Self.pageBackground
        webView?.scrollView.backgroundColor = Self.pageBackground
        // From iOS 26 a scroll view shades what runs under the status bar. The app's own top bar is already there,
        // so all it drew was a grey smudge across the clock (30 December 2026).
        if #available(iOS 26.0, *) {
            webView?.scrollView.topEdgeEffect.isHidden = true
            webView?.scrollView.bottomEdgeEffect.isHidden = true
        }
        // The page never rubber-bands under the fixed bars: Capacitor turns the web view's bounce off
        // (prepareWebView), and nothing here turns it back on.
    }

    /// global.css --bg: #f9f7f2 light, #111317 dark.
    static let pageBackground = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 17 / 255.0, green: 19 / 255.0, blue: 23 / 255.0, alpha: 1)
            : UIColor(red: 249 / 255.0, green: 247 / 255.0, blue: 242 / 255.0, alpha: 1)
    }
}

/// Keeps tool frames away from native code. Capacitor registers its `bridge` message handler for every
/// frame and handles a message without asking which frame sent it, and it grants the microphone, camera
/// and motion sensors to any frame that asks (WebViewDelegationHandler.swift). Its JavaScript is only put
/// in the main frame, so the app's own messages all come from there. This drops a message from any other
/// frame or origin, and grants devices to the app's own page only; everything else still goes to Capacitor.
final class MainFrameGuard: NSObject, WKScriptMessageHandler, WKUIDelegate {
    private static let handlerName = "bridge"
    private weak var bridge: CapacitorBridge?
    private weak var capacitorDelegate: WebViewDelegationHandler?

    init(bridge: CapacitorBridge) {
        self.bridge = bridge
        self.capacitorDelegate = bridge.webViewDelegationHandler
        super.init()
    }

    func install(on webView: WKWebView) {
        guard let capacitorDelegate else { return }
        let controller = capacitorDelegate.contentController
        controller.removeScriptMessageHandler(forName: Self.handlerName)
        // WKUserContentController keeps its handlers strongly, and this guard keeps the bridge weakly: no cycle.
        controller.add(self, name: Self.handlerName)
        webView.uiDelegate = self
    }

    /// The app's own page: the main frame, at the app's origin (capacitor://localhost, or the live-reload server).
    func isAppPage(_ frame: WKFrameInfo) -> Bool {
        guard frame.isMainFrame, let app = bridge?.config.serverURL else { return false }
        let origin = frame.securityOrigin
        return origin.protocol == app.scheme && origin.host == app.host && origin.port == (app.port ?? 0)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard isAppPage(message.frameInfo) else {
            CAPLog.print("⚡️  Dropped a bridge message from another frame (\(message.frameInfo.securityOrigin.host))")
            return
        }
        capacitorDelegate?.userContentController(userContentController, didReceive: message)
    }

    func webView(
        _ webView: WKWebView,
        requestMediaCapturePermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo,
        type: WKMediaCaptureType,
        decisionHandler: @escaping (WKPermissionDecision) -> Void
    ) {
        decisionHandler(isAppPage(frame) ? .grant : .deny)
    }

    func webView(
        _ webView: WKWebView,
        requestDeviceOrientationAndMotionPermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo,
        decisionHandler: @escaping (WKPermissionDecision) -> Void
    ) {
        decisionHandler(isAppPage(frame) ? .grant : .deny)
    }

    // Every other UI delegate call (alerts, confirms, prompts, new windows) goes to Capacitor's own delegate.
    override func responds(to aSelector: Selector!) -> Bool {
        super.responds(to: aSelector) || (capacitorDelegate?.responds(to: aSelector) ?? false)
    }

    override func forwardingTarget(for aSelector: Selector!) -> Any? {
        if super.responds(to: aSelector) { return nil }
        return capacitorDelegate
    }
}

/// When iOS stops the web view's content process (memory pressure, or WebKit itself), Capacitor reloads the
/// page at once (WebViewDelegationHandler.webViewWebContentProcessDidTerminate) and the musician saw a
/// blank page until it had drawn again (pass 3, C3; M-4). This puts the splash back up first, so the
/// reload looks like a launch, and counts it: on this phone only, never sent anywhere (the app counts
/// nothing, privacy policy). The page gets the count as `<html data-web-restarts>` and the time as
/// `data-web-restarted-at`, which Safari's Web Inspector shows (pass 3's check 1); the device log has a
/// "Web content process terminated" line (check 4). The page's own first draw hides the splash again
/// (native/shell.ts hideSplash), and its showDuration is the backstop. Every other navigation delegate
/// call goes to Capacitor's handler.
final class WebContentRestartGuard: NSObject, WKNavigationDelegate {
    static let countKey = "webContentRestarts"
    static let lastKey = "webContentRestartedAt"
    private static let log = Logger(subsystem: "com.practicelabmusic.app", category: "webview")

    private weak var bridge: CapacitorBridge?
    private weak var capacitorDelegate: WebViewDelegationHandler?
    private let defaults: UserDefaults

    init(bridge: CapacitorBridge, defaults: UserDefaults = .standard) {
        self.bridge = bridge
        self.capacitorDelegate = bridge.webViewDelegationHandler
        self.defaults = defaults
        super.init()
    }

    func install(on webView: WKWebView) {
        guard capacitorDelegate != nil else { return }
        webView.navigationDelegate = self
        tellPage()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        let count = defaults.integer(forKey: Self.countKey) + 1
        defaults.set(count, forKey: Self.countKey)
        defaults.set(Date().timeIntervalSince1970, forKey: Self.lastKey)
        Self.log.error("Web content process terminated (\(count, privacy: .public) on this phone); showing the splash and reloading")
        showSplash()
        tellPage()
        // Capacitor's own handling: forget the old page's calls and listeners, then reload.
        capacitorDelegate?.webViewWebContentProcessDidTerminate(webView)
    }

    /// The splash plugin's own show, as the page would call it, with a backstop if the page never draws.
    private func showSplash() {
        guard let splash = bridge?.plugin(withName: "SplashScreen") else { return }
        let call = CAPPluginCall(
            callbackId: "web-content-restart",
            methodName: "show",
            options: ["autoHide": true, "showDuration": 10_000, "fadeInDuration": 0, "fadeOutDuration": 200],
            success: { _, _ in },
            error: { _ in }
        )
        let show = NSSelectorFromString("show:")
        if splash.responds(to: show) { splash.perform(show, with: call) }
    }

    /// The count and time for the next page load, as attributes on <html> (a script added at document start).
    private func tellPage() {
        guard let controller = capacitorDelegate?.contentController else { return }
        let count = defaults.integer(forKey: Self.countKey)
        let last = defaults.double(forKey: Self.lastKey)
        let at = last > 0 ? ISO8601DateFormatter().string(from: Date(timeIntervalSince1970: last)) : ""
        let source = "document.documentElement.setAttribute('data-web-restarts', '\(count)');"
            + (at.isEmpty ? "" : "document.documentElement.setAttribute('data-web-restarted-at', '\(at)');")
        controller.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    // Every other navigation delegate call (policy, loading, errors) goes to Capacitor's own handler.
    override func responds(to aSelector: Selector!) -> Bool {
        super.responds(to: aSelector) || (capacitorDelegate?.responds(to: aSelector) ?? false)
    }

    override func forwardingTarget(for aSelector: Selector!) -> Any? {
        if super.responds(to: aSelector) { return nil }
        return capacitorDelegate
    }
}

/// Serves the copy of the sandbox that ships in the app (public/offline-sandbox, built by
/// scripts/build-prod.mjs native) at plsandbox://sandbox, so templates and saved tools run with no network
/// (docs/plans/phone-apps/mobile-offline.md). It is an origin of its own, never the app's, and sends the live
/// sandbox's own headers (headers-ios.json, from apps/sandbox/headers.mjs): the tool frame's CSP and the
/// CORS headers its opaque origin needs. The scheme and host must match deploy.json offlineSandboxOrigins.
/// Files are read off the main thread, and a `Range` request (audio and video ask for one) gets just
/// those bytes as a 206, as a web server would (M-6 of professionalization pass 3).
final class OfflineSandboxSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "plsandbox"
    static let host = "sandbox"

    private let root: URL? = Bundle.main.url(forResource: "public/offline-sandbox", withExtension: nil)
    /// Path ("/run.html") or folder ("/sounds/") → headers.
    private lazy var headerRules: [String: [String: String]] = {
        guard let root, let data = try? Data(contentsOf: root.appendingPathComponent("headers-ios.json")),
              let rules = try? JSONSerialization.jsonObject(with: data) as? [String: [String: String]] else { return [:] }
        return rules
    }()

    func headers(for path: String) -> [String: String]? {
        if let exact = headerRules[path] { return exact }
        return headerRules.first { $0.key.hasSuffix("/") && path.hasPrefix($0.key) }?.value
    }

    /// Requests WebKit has asked for and not stopped, not yet answered. Answering a stopped one raises an
    /// exception, so each is answered only if it's still here. Main thread only.
    private var active = Set<ObjectIdentifier>()
    /// Files are read here, never on the main thread: a sample pack is megabytes (M-6 of
    /// professionalization pass 3).
    private let reader = DispatchQueue(label: "com.practicelabmusic.offline-sandbox", qos: .userInitiated, attributes: .concurrent)

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else { return }
        let path = url.path
        guard url.host == Self.host, let root, !path.contains(".."), var headers = headers(for: path) else {
            respond(urlSchemeTask, url: url, status: 404, headers: ["Access-Control-Allow-Origin": "*"], data: Data())
            return
        }
        headers["Content-Type"] = Self.contentType(path)
        headers["Accept-Ranges"] = "bytes"
        let file = root.appendingPathComponent(String(path.dropFirst()))
        let rangeHeader = urlSchemeTask.request.value(forHTTPHeaderField: "Range")
        let id = ObjectIdentifier(urlSchemeTask)
        active.insert(id)
        reader.async {
            let answer = Self.read(file, range: rangeHeader)
            DispatchQueue.main.async { [weak self] in
                guard let self, self.active.remove(id) != nil else { return }
                switch answer {
                case .missing:
                    self.respond(urlSchemeTask, url: url, status: 404, headers: ["Access-Control-Allow-Origin": "*"], data: Data())
                case .whole(let data):
                    headers["Content-Length"] = String(data.count)
                    self.respond(urlSchemeTask, url: url, status: 200, headers: headers, data: data)
                case .part(let data, let range, let size):
                    headers["Content-Length"] = String(data.count)
                    headers["Content-Range"] = "bytes \(range.lowerBound)-\(range.upperBound)/\(size)"
                    self.respond(urlSchemeTask, url: url, status: 206, headers: headers, data: data)
                case .unsatisfiable(let size):
                    headers["Content-Length"] = "0"
                    headers["Content-Range"] = "bytes */\(size)"
                    self.respond(urlSchemeTask, url: url, status: 416, headers: headers, data: Data())
                }
            }
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        active.remove(ObjectIdentifier(urlSchemeTask))
    }

    private func respond(_ task: WKURLSchemeTask, url: URL, status: Int, headers: [String: String], data: Data) {
        guard let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else { return }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    /// What a request gets from a bundled file.
    enum Answer {
        case missing
        case whole(Data)
        /// The bytes of `range` of a file of `size` bytes (206).
        case part(Data, ClosedRange<Int>, Int)
        /// A range past the file's end (416).
        case unsatisfiable(Int)
    }

    /// Which bytes a `Range` header asks for.
    enum Bytes: Equatable {
        case whole
        case part(ClosedRange<Int>)
        case unsatisfiable
    }

    /// One range of `bytes=start-end`, `bytes=start-` or `bytes=-suffix` (RFC 9110 §14.1.2) for a file of
    /// `size` bytes. Anything else (no header, another unit, several ranges, a malformed one) is the whole
    /// file, which the RFC allows a server to send instead.
    static func byteRange(_ header: String?, size: Int) -> Bytes {
        guard let header = header?.trimmingCharacters(in: .whitespaces), header.lowercased().hasPrefix("bytes=") else { return .whole }
        let spec = header.dropFirst("bytes=".count).trimmingCharacters(in: .whitespaces)
        guard !spec.contains(","), let dash = spec.firstIndex(of: "-") else { return .whole }
        let first = spec[..<dash].trimmingCharacters(in: .whitespaces)
        let last = spec[spec.index(after: dash)...].trimmingCharacters(in: .whitespaces)
        if first.isEmpty {
            // The last `suffix` bytes.
            guard let suffix = Int(last), suffix >= 0 else { return .whole }
            guard suffix > 0, size > 0 else { return .unsatisfiable }
            return .part(max(0, size - suffix)...(size - 1))
        }
        guard let start = Int(first), start >= 0 else { return .whole }
        var end = size - 1
        if !last.isEmpty {
            guard let asked = Int(last), asked >= start else { return .whole }
            end = min(asked, size - 1)
        }
        guard start < size else { return .unsatisfiable }
        return .part(start...end)
    }

    /// Reads `file`, or the part of it `range` asks for. Off the main thread: a range reads only its bytes.
    static func read(_ file: URL, range: String?) -> Answer {
        guard let values = try? file.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey]),
              values.isRegularFile == true, let size = values.fileSize else { return .missing }
        switch byteRange(range, size: size) {
        case .whole:
            guard let data = try? Data(contentsOf: file, options: .mappedIfSafe) else { return .missing }
            return .whole(data)
        case .unsatisfiable:
            return .unsatisfiable(size)
        case .part(let bytes):
            guard let handle = try? FileHandle(forReadingFrom: file) else { return .missing }
            defer { try? handle.close() }
            do {
                try handle.seek(toOffset: UInt64(bytes.lowerBound))
                let data = try handle.read(upToCount: bytes.count) ?? Data()
                return .part(data, bytes, size)
            } catch {
                return .missing
            }
        }
    }

    static func contentType(_ path: String) -> String {
        switch (path as NSString).pathExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json"
        case "mp3": return "audio/mpeg"
        case "ogg": return "audio/ogg"
        case "wav": return "audio/wav"
        case "m4a": return "audio/mp4"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "wasm": return "application/wasm"
        default: return "application/octet-stream"
        }
    }
}
