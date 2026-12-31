import Capacitor
import Foundation
import UIKit

/// Home-screen shortcuts (docs/plans/phone-apps/professional-phone-app.md, M13): a long press on the app's icon offers
/// Metronome, Tuner and the last tool opened, so a musician is at a click in two seconds.
///
/// - Metronome and Tuner are fixed, in Info.plist (`UIApplicationShortcutItems`), each with its page in
///   `UIApplicationShortcutItemUserInfo` → `path`.
/// - The last tool is the one dynamic shortcut. The app's page sets it through this plugin
///   (apps/web/src/native/shortcuts.ts) each time a tool opens, and clears it on sign-out and account deletion.
/// - Choosing one opens its page as a link to the website would: `https://practicelabmusic.com<path>` goes
///   to Capacitor as a universal link (`SceneDelegateProxy.handle(userActivity:)`), and the page's
///   `appUrlOpen` and `getLaunchUrl()` (native/shell.ts) send the path to React Router. SceneDelegate.swift
///   calls `open` for a running app and for a cold start; Capacitor holds the link until the page is there.
enum HomeShortcuts {
    /// The website: shell.ts's appPathFor only takes links to it.
    static let site = "https://practicelabmusic.com"
    static let lastToolType = "com.practicelabmusic.app.last-tool"
    static let pathKey = "path"
    static let maxTitle = 60

    /// An in-app path such as /practice/online-metronome: one leading slash, no spaces, nothing that could
    /// make it another site's address.
    static func isAppPath(_ path: String) -> Bool {
        path.hasPrefix("/") && !path.hasPrefix("//") && path.count <= 300
            && path.rangeOfCharacter(from: .whitespacesAndNewlines) == nil
            && !path.contains("..") && !path.contains("\\")
    }

    /// The website address for a shortcut, or nil when its path is missing or not an in-app path.
    static func address(for item: UIApplicationShortcutItem) -> URL? {
        guard let path = item.userInfo?[pathKey] as? String, isAppPath(path),
              let url = URL(string: site + path), url.host == "practicelabmusic.com" else { return nil }
        return url
    }

    /// Opens the shortcut's page in the app. False when it names none.
    @discardableResult
    static func open(_ item: UIApplicationShortcutItem) -> Bool {
        guard let url = address(for: item) else { return false }
        let activity = NSUserActivity(activityType: NSUserActivityTypeBrowsingWeb)
        activity.webpageURL = url
        SceneDelegateProxy.shared.handle(userActivity: activity)
        return true
    }
}

/// Sets the "last tool" shortcut. Only the app's own page reaches it (MainFrameGuard in CapacitorView.swift).
@objc(HomeShortcutsPlugin)
public class HomeShortcutsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HomeShortcutsPlugin"
    public let jsName = "HomeShortcuts"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setLastTool", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearLastTool", returnType: CAPPluginReturnPromise),
    ]

    /// `{ path, title }`: the tool's page and its name. Replaces the one dynamic shortcut.
    @objc func setLastTool(_ call: CAPPluginCall) {
        let title = (call.getString("title") ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard let path = call.getString("path"), HomeShortcuts.isAppPath(path), !title.isEmpty else {
            call.reject("A tool's shortcut needs an in-app path and a title.", "shortcuts/argument-error")
            return
        }
        let item = UIApplicationShortcutItem(
            type: HomeShortcuts.lastToolType,
            localizedTitle: String(title.prefix(HomeShortcuts.maxTitle)),
            localizedSubtitle: "Last opened",
            icon: UIApplicationShortcutIcon(systemImageName: "clock.arrow.circlepath"),
            userInfo: [HomeShortcuts.pathKey: path as NSString]
        )
        // UIKit wants the main thread.
        DispatchQueue.main.async {
            UIApplication.shared.shortcutItems = [item]
            call.resolve()
        }
    }

    /// Takes the last-tool shortcut away: the account signed out or was deleted, so a private tool's name
    /// doesn't stay on the home screen (App Review 5.1.1(v)). Metronome and Tuner, in Info.plist, stay.
    @objc func clearLastTool(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UIApplication.shared.shortcutItems = []
            call.resolve()
        }
    }
}
