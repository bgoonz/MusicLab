import UIKit

// SwiftUI owns the window. Don't implement scene(_:openURLContexts:) here: it would take URL delivery away
// from App.swift's .onOpenURL. This exists so per-scene UIKit APIs that SwiftUI does not surface have
// somewhere to go: today, the home-screen shortcuts (HomeShortcutsPlugin.swift, M13).
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    /// A cold start from a home-screen shortcut: iOS hands the shortcut over here, and calls nothing else.
    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        if let shortcutItem = connectionOptions.shortcutItem {
            HomeShortcuts.open(shortcutItem)
        }
    }

    /// A home-screen shortcut while the app is running (in the background or not).
    func windowScene(
        _ windowScene: UIWindowScene,
        performActionFor shortcutItem: UIApplicationShortcutItem,
        completionHandler: @escaping (Bool) -> Void
    ) {
        completionHandler(HomeShortcuts.open(shortcutItem))
    }
}
