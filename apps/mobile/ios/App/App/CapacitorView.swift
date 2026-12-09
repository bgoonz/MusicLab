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
        // Sign in with Apple and Google (NativeSignInPlugin.swift), for the web sign-in.
        bridge?.registerPluginInstance(NativeSignInPlugin())
        // Swiping in from the screen's left edge goes back a page, like other iOS apps.
        webView?.allowsBackForwardNavigationGestures = true
        // No link-preview pop-up on a long press of a link: it would offer to open the page in Safari.
        webView?.allowsLinkPreview = false
    }
}
