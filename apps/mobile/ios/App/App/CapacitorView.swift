import SwiftUI
import Capacitor
import WebKit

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
        return configuration
    }

    /// Kept here: WebKit holds its UI delegate weakly.
    private var frameGuard: MainFrameGuard?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // Tools run in an iframe of this web view. Only the app's own page may reach native code or the
        // microphone, camera and motion sensors (App Review 4.7.2, docs/plans/capacitor-app.md#the-sandbox-inside-the-app).
        if let bridge = bridge as? CapacitorBridge, let webView {
            let guardian = MainFrameGuard(bridge: bridge)
            guardian.install(on: webView)
            frameGuard = guardian
        }
        // Sign in with Apple and Google (NativeSignInPlugin.swift), for the web sign-in.
        bridge?.registerPluginInstance(NativeSignInPlugin())
        // Swiping in from the screen's left edge goes back a page, like other iOS apps.
        webView?.allowsBackForwardNavigationGestures = true
        // No link-preview pop-up on a long press of a link: it would offer to open the page in Safari.
        webView?.allowsLinkPreview = false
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
