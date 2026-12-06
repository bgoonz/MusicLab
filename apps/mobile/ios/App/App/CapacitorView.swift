import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        PracticeLabViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Practice Lab's changes to Capacitor's web view controller.
class PracticeLabViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // Swiping in from the screen's left edge goes back a page, like other iOS apps.
        webView?.allowsBackForwardNavigationGestures = true
        // No link-preview pop-up on a long press of a link: it would offer to open the page in Safari.
        webView?.allowsLinkPreview = false
    }
}
