import Capacitor
import Foundation

/// The app's page in the Settings app (Settings › Practice Lab): Settings.bundle's rows and the Language row
/// iOS adds for an app with .lproj localizations. Both are UserDefaults values in the app's own domain.
///
/// The app's page reads and writes them here; apps/web/src/native/ios-settings.ts decides which side won
/// (a change made in Settings, or one made in the app) on launch, on resume and after each change in the
/// app. Rows are written by apps/mobile/scripts/ios-settings-bundle.mjs.
@objc(NativeSettingsPlugin)
public class NativeSettingsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativeSettingsPlugin"
    public let jsName = "NativeSettings"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
    ]

    /// Only these keys: Settings.bundle's rows, the per-app language iOS sets, and the last values both
    /// sides agreed on (ios-settings.ts). Nothing else in the app's defaults is the page's to touch.
    static let keys: Set<String> = [
        "defaultTempo", "clef", "sound", "timerMode", "theme", "compactLibrary", "pageTips",
        "betaLessons", "betaVideos", "betaCalendar", "AppleLanguages", "practiceLab.syncedSettings",
    ]

    public override func load() {
        // The Version row: "1.0 (39)".
        let info = Bundle.main.infoDictionary ?? [:]
        let version = info["CFBundleShortVersionString"] as? String ?? ""
        let build = info["CFBundleVersion"] as? String ?? ""
        UserDefaults.standard.set("\(version) (\(build))", forKey: "appVersion")
    }

    /// `{ values }`: each key set in the app's own domain. A value set only for every app (the phone's
    /// languages) is left out, so an absent AppleLanguages means "same as the phone".
    @objc func read(_ call: CAPPluginCall) {
        let app = kCFPreferencesCurrentApplication
        CFPreferencesAppSynchronize(app)
        var values: [String: Any] = [:]
        for key in NativeSettingsPlugin.keys {
            guard let value = CFPreferencesCopyValue(key as CFString, app, kCFPreferencesCurrentUser,
                                                     kCFPreferencesAnyHost) else { continue }
            if let flag = value as? Bool, CFGetTypeID(value) == CFBooleanGetTypeID() {
                values[key] = flag
            } else if let text = value as? String {
                values[key] = text
            } else if let number = value as? NSNumber {
                values[key] = number
            } else if let list = value as? [String] {
                values[key] = list
            }
        }
        call.resolve(["values": values])
    }

    /// `{ values }`: strings, booleans, numbers or lists of strings; null removes the key.
    @objc func write(_ call: CAPPluginCall) {
        let values = call.getObject("values") ?? [:]
        let defaults = UserDefaults.standard
        for (key, value) in values where NativeSettingsPlugin.keys.contains(key) {
            switch value {
            case is NSNull:
                defaults.removeObject(forKey: key)
            case let text as String:
                defaults.set(text, forKey: key)
            case let flag as Bool:
                defaults.set(flag, forKey: key)
            case let number as NSNumber:
                defaults.set(number, forKey: key)
            case let list as [Any]:
                defaults.set(list.compactMap { $0 as? String }, forKey: key)
            default:
                continue
            }
        }
        call.resolve()
    }
}
