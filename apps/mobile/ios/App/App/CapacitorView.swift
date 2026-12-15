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
        // microphone, camera and motion sensors (App Review 4.7.2, docs/plans/capacitor-app.md#the-sandbox-inside-the-app).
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
        bridge?.registerPluginInstance(AudioSessionPlugin())
        // The screen stays on while a tool sounds or listens (ScreenAwakePlugin.swift); the web wake lock needs iOS 18.4.
        bridge?.registerPluginInstance(ScreenAwakePlugin())
        // Video links go straight to iOS, so the YouTube app opens with "◀ Practice Lab" (OpenLinkPlugin.swift).
        bridge?.registerPluginInstance(OpenLinkPlugin())
        // The home-screen shortcut to the last tool opened (HomeShortcutsPlugin.swift, M13).
        bridge?.registerPluginInstance(HomeShortcutsPlugin())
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
        // The page never rubber-bands under the fixed bars: Capacitor turns the web view's bounce off
        // (prepareWebView), and nothing here turns it back on.
    }

    /// global.css --bg: #f4f4f0 light, #111317 dark.
    static let pageBackground = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 17 / 255.0, green: 19 / 255.0, blue: 23 / 255.0, alpha: 1)
            : UIColor(red: 244 / 255.0, green: 244 / 255.0, blue: 240 / 255.0, alpha: 1)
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
/// (docs/plans/mobile-offline.md). It is an origin of its own, never the app's, and sends the live
/// sandbox's own headers (headers-ios.json, from apps/sandbox/headers.mjs): the tool frame's CSP and the
/// CORS headers its opaque origin needs. The scheme and host must match deploy.json offlineSandboxOrigins.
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

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else { return }
        let path = url.path
        guard url.host == Self.host, let root, !path.contains(".."), var headers = headers(for: path),
              let data = try? Data(contentsOf: root.appendingPathComponent(String(path.dropFirst()))) else {
            respond(urlSchemeTask, url: url, status: 404, headers: ["Access-Control-Allow-Origin": "*"], data: Data())
            return
        }
        headers["Content-Type"] = Self.contentType(path)
        headers["Content-Length"] = String(data.count)
        respond(urlSchemeTask, url: url, status: 200, headers: headers, data: data)
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private func respond(_ task: WKURLSchemeTask, url: URL, status: Int, headers: [String: String], data: Data) {
        guard let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else { return }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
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
