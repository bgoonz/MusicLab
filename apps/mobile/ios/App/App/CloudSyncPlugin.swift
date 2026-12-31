import Foundation
import Capacitor
import AuthenticationServices
import Network

/// What My files' sync with the musician's own Google Drive or Dropbox needs from the phone
/// (apps/web/src/native/cloud-sync.ts, docs/plans/product/my-files-sync.md, step 3).
///
/// - `signIn`: Google's or Dropbox's Allow screen in the system sign-in window (ASWebAuthenticationSession), because
///   Google refuses to show it inside a web view. The service returns to our page, practicelabmusic.com/files/connect,
///   which sends the one-time code on to `returnScheme`. The system hands an address with that scheme to this window
///   and no other app, so it isn't registered in Info.plist. The code alone is worth nothing: our server accepts it
///   only from the account that started this, signed in.
/// - `network`, and the "network" event: whether the connection is paid for by the byte (mobile data, somebody's
///   hotspot) or the phone is in Low Data Mode. A web page can't tell.
@objc(CloudSyncPlugin)
public class CloudSyncPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CloudSyncPlugin"
    public let jsName = "CloudSync"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "network", returnType: CAPPluginReturnPromise),
    ]

    /// APP_RETURN in apps/web/src/files/connect/drive-return.ts.
    static let returnScheme = "com.practicelabmusic.app"
    /// The only pages this window opens.
    static let allowHosts: Set<String> = ["accounts.google.com", "www.dropbox.com"]

    /// Main thread only.
    private var session: ASWebAuthenticationSession?

    private let monitor = NWPathMonitor()
    private let queue = DispatchQueue(label: "com.practicelabmusic.cloud-sync")
    /// Only touched on `queue`. Nil until the system has said.
    private var metered: Bool?
    private var waiting: [CAPPluginCall] = []

    override public func load() {
        monitor.pathUpdateHandler = { [weak self] path in
            guard let self else { return }
            // Offline says nothing about the next connection: what was true stays.
            guard path.status == .satisfied || self.metered == nil else { return }
            let now = path.isExpensive || path.isConstrained
            let changed = now != self.metered
            self.metered = now
            self.waiting.forEach { $0.resolve(["metered": now]) }
            self.waiting.removeAll()
            if changed { self.notifyListeners("network", data: ["metered": now]) }
        }
        monitor.start(queue: queue)
    }

    deinit {
        monitor.cancel()
    }

    /// Resolves `{ metered }`.
    @objc func network(_ call: CAPPluginCall) {
        queue.async {
            if let metered = self.metered {
                call.resolve(["metered": metered])
            } else {
                self.waiting.append(call)
            }
        }
    }

    /// `{ url }`: a service's Allow screen. Resolves `{ state, code? }`, without a code when the musician pressed
    /// Cancel there. Rejects with "cancelled" when they closed the window.
    @objc func signIn(_ call: CAPPluginCall) {
        guard let text = call.getString("url"), let url = URL(string: text), url.scheme == "https",
              let host = url.host, Self.allowHosts.contains(host) else {
            call.reject("That isn't a sign-in page.", "argument-error")
            return
        }
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            guard self.session == nil else {
                call.reject("A sign-in window is already open.", "failed")
                return
            }
            let session = ASWebAuthenticationSession(
                url: url, callbackURLScheme: Self.returnScheme
            ) { [weak self] callback, error in
                DispatchQueue.main.async { self?.session = nil }
                if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin {
                    call.reject("The window was closed.", "cancelled")
                    return
                }
                if let error {
                    call.reject(error.localizedDescription, "failed")
                    return
                }
                guard let answer = Self.answer(callback) else {
                    call.reject("The page didn't give an answer.", "failed")
                    return
                }
                call.resolve(answer)
            }
            session.presentationContextProvider = self
            // Shares Safari's sign-ins, so someone signed in to Google or Dropbox there only presses Allow.
            session.prefersEphemeralWebBrowserSession = false
            self.session = session
            if !session.start() {
                self.session = nil
                call.reject("The sign-in window couldn't be opened.", "failed")
            }
        }
    }

    /// The state, and the code if there is one, from our page's address for the app.
    static func answer(_ callback: URL?) -> [String: Any]? {
        guard let callback, callback.scheme == returnScheme,
              let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems,
              let state = items.first(where: { $0.name == "state" })?.value else { return nil }
        var found: [String: Any] = ["state": state]
        if let code = items.first(where: { $0.name == "code" })?.value { found["code"] = code }
        return found
    }
}

extension CloudSyncPlugin: ASWebAuthenticationPresentationContextProviding {
    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.webView?.window ?? ASPresentationAnchor()
    }
}
