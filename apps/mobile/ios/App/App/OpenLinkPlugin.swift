import Foundation
import Capacitor
import UIKit

/// Opening a video link from the app (apps/web/src/native/video-link.ts): a YouTube, TikTok or Instagram
/// search or video that a tool's Search button, `lab.openLink` or a link on a page asked for.
///
/// The app hands the address to iOS itself, so the site's own app opens straight from Practice Lab and iOS
/// shows "◀ Practice Lab" at the top left to come back (Bryan, 10 December 2026: the YouTube app opened, but
/// not with that breadcrumb). In order:
/// 1. as a universal link only (`.universalLinksOnly`): the site's app, when it's installed and claims the address;
/// 2. YouTube's own `youtube://` address, for when iOS won't treat the https one as a universal link (the
///    musician once chose to open youtube.com in Safari, say);
/// 3. the https address in Safari, which also shows "◀ Practice Lab".
/// Resolves `{ opened: "app" | "browser" | "none" }`.
@objc(OpenLinkPlugin)
public class OpenLinkPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "OpenLinkPlugin"
    public let jsName = "OpenLink"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise),
    ]

    static let youtubeHosts: Set<String> = ["youtube.com", "www.youtube.com", "m.youtube.com"]

    /// The YouTube app's own address for an https YouTube link (youtu.be/ID becomes a watch address), or nil.
    static func youtubeAppAddress(_ url: URL) -> URL? {
        guard url.scheme == "https", let host = url.host?.lowercased() else { return nil }
        var parts = URLComponents()
        parts.scheme = "youtube"
        parts.host = "www.youtube.com"
        if host == "youtu.be" {
            let id = url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            guard !id.isEmpty, !id.contains("/") else { return nil }
            parts.path = "/watch"
            parts.queryItems = [URLQueryItem(name: "v", value: id)]
        } else if youtubeHosts.contains(host) {
            let original = URLComponents(url: url, resolvingAgainstBaseURL: false)
            parts.path = url.path
            parts.queryItems = original?.queryItems
        } else {
            return nil
        }
        return parts.url
    }

    /// `{ url }`: an https address only (the web side sends video sites only).
    @objc func open(_ call: CAPPluginCall) {
        guard let text = call.getString("url"), let url = URL(string: text), url.scheme == "https", url.host != nil else {
            call.reject("Only an https link can be opened.", "open/argument-error")
            return
        }
        DispatchQueue.main.async {
            UIApplication.shared.open(url, options: [.universalLinksOnly: true]) { inApp in
                if inApp {
                    call.resolve(["opened": "app"])
                    return
                }
                guard let appAddress = Self.youtubeAppAddress(url) else {
                    Self.openInBrowser(url, call)
                    return
                }
                UIApplication.shared.open(appAddress, options: [:]) { opened in
                    if opened {
                        call.resolve(["opened": "app"])
                    } else {
                        Self.openInBrowser(url, call)
                    }
                }
            }
        }
    }

    private static func openInBrowser(_ url: URL, _ call: CAPPluginCall) {
        UIApplication.shared.open(url, options: [:]) { opened in
            call.resolve(["opened": opened ? "browser" : "none"])
        }
    }
}
