import Capacitor
import Foundation
import UIKit

/// Keeps the screen on while a tool sounds or listens (apps/web/src/native/screen-awake.ts, driven by
/// apps/web/src/sandbox/tool-view/wake-lock.ts).
///
/// The web Screen Wake Lock API works in a web view only from iOS 18.4, and the app supports iOS 16: below
/// 18.4 the phone dimmed and locked in the middle of a metronome or a long tuning, and iOS then stopped the
/// sound (docs/plans/phone-apps/professional-phone-app.md, M2). `isIdleTimerDisabled` works on every version.
///
/// The page turns it off when the tool stops, when the page is left and when the app is hidden. Going to the
/// background also turns it off here, so a page that never says "off" can't keep the screen on for good; the
/// page turns it back on when it is shown again while a tool still sounds.
@objc(ScreenAwakePlugin)
public class ScreenAwakePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ScreenAwakePlugin"
    public let jsName = "ScreenAwake"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setAwake", returnType: CAPPluginReturnPromise),
    ]

    public override func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(enteredBackground(_:)),
                                               name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    /// `{ on }`: hold off Auto-Lock (true), or let the screen follow it again (false).
    @objc func setAwake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve()
        }
    }

    @objc private func enteredBackground(_ notification: Notification) {
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = false
        }
    }
}
