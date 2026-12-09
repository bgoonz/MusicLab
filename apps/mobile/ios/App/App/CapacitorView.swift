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

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // Only the app's own page may call native code (security audit, 9 December 2026). WebKit gives
        // `window.webkit.messageHandlers.bridge` to every frame, tool frames included, and Capacitor's
        // iOS handler doesn't ask which frame called (its Android one does), so a tool could otherwise
        // open Browser sheets, make native HTTP requests past the sandbox's CSP, or call any plugin.
        // Capacitor's own script runs in the main frame only, so the app loses nothing.
        if let webView, let handler = webView.navigationDelegate as? WKScriptMessageHandler {
            let controller = webView.configuration.userContentController
            controller.removeScriptMessageHandler(forName: MainFrameOnly.name)
            controller.add(MainFrameOnly(handler), name: MainFrameOnly.name)
        }
        // Sign in with Apple and Google (NativeSignInPlugin.swift), for the web sign-in.
        bridge?.registerPluginInstance(NativeSignInPlugin())
        // Swiping in from the screen's left edge goes back a page, like other iOS apps.
        webView?.allowsBackForwardNavigationGestures = true
        // No link-preview pop-up on a long press of a link: it would offer to open the page in Safari.
        webView?.allowsLinkPreview = false
    }
}

/// Passes on plugin calls from the app's own page only; calls from frames inside it (tools, players)
/// are dropped.
final class MainFrameOnly: NSObject, WKScriptMessageHandler {
    /// Capacitor's message handler name (WebViewDelegationHandler.handlerName).
    static let name = "bridge"
    private let target: WKScriptMessageHandler

    init(_ target: WKScriptMessageHandler) {
        self.target = target
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame else { return }
        target.userContentController(controller, didReceive: message)
    }
}
