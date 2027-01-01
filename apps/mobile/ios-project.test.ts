import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { NATIVE_VIEWPORT, WEB_VIEWPORT } from "../web/prerender";
import { templatePath } from "../web/src/library/practice-pages/practice-routes";
import { FIELDS, SYNCED_KEY } from "../web/src/native/ios-settings";
import { LPROJ, ROWS, settingsFiles } from "./scripts/ios-settings-bundle.mjs";

/**
 * Checks on the iOS project that App Review, or a crash on a phone, would otherwise find first
 * (docs/plans/phone-apps/app-review-risks.md).
 */
const require = createRequire(import.meta.url);
const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

const plist = read("./ios/App/App/Info.plist");
const project = read("./ios/App/App.xcodeproj/project.pbxproj");

/** The string value of `key` in Info.plist, or undefined. */
function plistString(key: string): string | undefined {
  const match = new RegExp(
    `<key>${key}</key>\\s*<string>([^<]*)</string>`,
  ).exec(plist);
  return match?.[1];
}

describe("iOS permissions (a missing usage string crashes the app when the feature is used)", () => {
  it.each([
    // getUserMedia for tools, the looper, takes and the tuner.
    ["NSMicrophoneUsageDescription", /microphone|listens/i],
    // A file picker that accepts video offers Take Video.
    ["NSCameraUsageDescription", /camera/i],
    // The share sheet offers Save Video / Save to Photos for exported recordings.
    ["NSPhotoLibraryAddUsageDescription", /photo library/i],
  ])("%s says what it's for", (key, about) => {
    const text = plistString(key);
    expect(text, key).toBeTruthy();
    expect(text!, key).toMatch(about);
    // Guideline 5.1.1: a specific purpose, not a placeholder.
    expect(text!.length, key).toBeGreaterThan(40);
    expect(text!, key).not.toMatch(/TODO|lorem|\$\(/i);
  });

  // Phone app plan M12: a tool's sound plays on with the screen locked. Guideline 2.5.4: only the audio
  // mode, which the app uses for real (audible sound from the tools), and nothing else.
  it("declares the audio background mode, and only that one", () => {
    const modes = plist.match(
      /<key>UIBackgroundModes<\/key>\s*<array>([\s\S]*?)<\/array>/,
    );
    expect(modes).not.toBeNull();
    expect(
      [...modes![1]!.matchAll(/<string>([^<]*)<\/string>/g)].map((m) => m[1]),
    ).toEqual(["audio"]);
    expect(plist.match(/UIBackgroundModes/g)).toHaveLength(1);
  });

  it("mutes the web view's microphone in the background, and listens again on return (M12)", () => {
    const plugin = read("./ios/App/App/AudioSessionPlugin.swift");
    expect(plugin).toContain("didEnterBackgroundNotification");
    expect(plugin).toContain("willEnterForegroundNotification");
    expect(plugin).toContain("setMicrophoneCaptureState(.muted");
    expect(plugin).toContain("setMicrophoneCaptureState(.active");
    // The lock screen is WebKit's own (named by the SDK): nothing native competes for it.
    expect(plugin).not.toContain("MPNowPlayingInfoCenter");
    expect(plugin).not.toContain("MPRemoteCommandCenter");
  });

  it("still refuses the microphone to a tool's frame, which the app allows the microphone policy (M12)", () => {
    const view = read("./ios/App/App/CapacitorView.swift");
    expect(view).toMatch(
      /requestMediaCapturePermissionFor[\s\S]*?decisionHandler\(isAppPage\(frame\) \? \.grant : \.deny\)/,
    );
  });

  it("is marked as using no non-exempt encryption", () => {
    expect(plist).toMatch(
      /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/,
    );
  });

  it("ships a privacy manifest", () => {
    expect(
      existsSync(
        fileURLToPath(
          new URL("./ios/App/App/PrivacyInfo.xcprivacy", import.meta.url),
        ),
      ),
    ).toBe(true);
  });

  it("declares every required-reason API the app's Swift uses, and no other", () => {
    const folder = new URL("./ios/App/App/", import.meta.url);
    const swift = readdirSync(folder)
      .filter((file) => file.endsWith(".swift"))
      .map((file) => read(`./ios/App/App/${file}`))
      .join("\n");
    // Apple's list, by the names Swift calls them (developer.apple.com, "Describing use of required reason API").
    const used = {
      UserDefaults: /\b(?:UserDefaults|AppStorage)\b/,
      FileTimestamp:
        /(?:[mM]odification|[cC]reation)Date(?:Key)?\b|\bf?stat\(|\bgetattrlist/,
      SystemBootTime: /\bsystemUptime\b|\bmach_absolute_time\b/,
      DiskSpace: /\bvolume\w*Capacity|\bsystem(?:Free)?Size\b|\bstatv?fs\b/,
      ActiveKeyboards: /\bactiveInputModes\b/,
    };
    const declared = [
      ...read("./ios/App/App/PrivacyInfo.xcprivacy").matchAll(
        /<string>NSPrivacyAccessedAPICategory(\w+)<\/string>/g,
      ),
    ].map((match) => match[1]);
    expect(declared.sort()).toEqual(
      Object.entries(used)
        .filter(([, names]) => names.test(swift))
        .map(([name]) => name)
        .sort(),
    );
  });
});

describe("the Xcode project", () => {
  it("has one build number for Debug and Release, at least 3 (1.0 (2) is on TestFlight)", () => {
    const numbers = [
      ...project.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g),
    ].map((m) => Number(m[1]));
    expect(numbers.length).toBeGreaterThanOrEqual(2);
    expect(new Set(numbers).size).toBe(1);
    expect(numbers[0]).toBeGreaterThanOrEqual(3);
  });

  it("compiles every Swift file in the app folder", () => {
    for (const file of [
      "App.swift",
      "AppDelegate.swift",
      "SceneDelegate.swift",
      "CapacitorView.swift",
      "NativeSignInPlugin.swift",
      "SaveFilePlugin.swift",
      "AudioSessionPlugin.swift",
      "OpenLinkPlugin.swift",
      "ScreenAwakePlugin.swift",
      "HomeShortcutsPlugin.swift",
      "NativeSettingsPlugin.swift",
      "CloudSyncPlugin.swift",
    ])
      expect(project, file).toContain(`/* ${file} in Sources */`);
  });

  it("registers the app's own plugins with the bridge", () => {
    const view = read("./ios/App/App/CapacitorView.swift");
    expect(view).toContain("registerPluginInstance(NativeSignInPlugin())");
    expect(view).toContain("registerPluginInstance(SaveFilePlugin())");
    expect(view).toContain("registerPluginInstance(AudioSessionPlugin())");
    expect(view).toContain("registerPluginInstance(OpenLinkPlugin())");
    expect(view).toContain("registerPluginInstance(ScreenAwakePlugin())");
    expect(view).toContain("registerPluginInstance(HomeShortcutsPlugin())");
    expect(view).toContain("registerPluginInstance(NativeSettingsPlugin())");
    expect(view).toContain("registerPluginInstance(CloudSyncPlugin())");
    // Tools in frames never get the bridge or a device (4.7.2).
    expect(view).toContain("MainFrameGuard");
  });

  // Bryan, 10 December: the YouTube app opened from a tool, but iOS didn't offer "◀ Practice Lab".
  it("hands video links to iOS itself: the site's app first, then youtube://, then Safari", () => {
    const plugin = read("./ios/App/App/OpenLinkPlugin.swift");
    expect(plugin).toContain('jsName = "OpenLink"');
    expect(plugin).toContain("options: [.universalLinksOnly: true]");
    expect(plugin).toContain('parts.scheme = "youtube"');
    // Only https addresses; never the in-app browser sheet (that stays on the web page).
    expect(plugin).toContain('url.scheme == "https"');
    expect(plugin).not.toContain("SFSafariViewController");
  });

  it("sets the audio session for playing and for listening (calibration, Gap Click Ramp)", () => {
    const plugin = read("./ios/App/App/AudioSessionPlugin.swift");
    expect(plugin).toContain('jsName = "AudioSession"');
    // Plays through the silent switch while nothing listens, mixing with other apps.
    expect(plugin).toMatch(
      /setCategory\(\.playback, mode: \.default, options: Self\.playbackOptions\)/,
    );
    expect(plugin).toMatch(/playbackOptions[^=]*= \[\.mixWithOthers\]/);
    // While the microphone is open: play and record, no voice processing, speaker, Bluetooth.
    expect(plugin).toMatch(
      /setCategory\(\.playAndRecord, mode: \.measurement, options: Self\.captureOptions\)/,
    );
    for (const option of [
      ".defaultToSpeaker",
      ".allowBluetoothA2DP",
      ".mixWithOthers",
    ])
      expect(plugin).toContain(option);
    // Put back after a call or headphones, never in answer to a category change (no tug of war).
    expect(plugin).toContain("interruptionNotification");
    expect(plugin).toContain("routeChangeNotification");
    // And made active again when the app comes back from the background (the Looper, 1.0 (4)).
    expect(plugin).toContain("didBecomeActiveNotification");
    // A category change only ever undoes an ambient one, and moves the input off Bluetooth hands-free
    // (which sets no category).
    expect(plugin).toMatch(
      /if reason == \.categoryChange \{\s*queue\.async \{\s*self\.restoreIfSilenced\(\)\s*self\.preferBuiltInMicrophone\(\)\s*\}\s*return\s*\}/,
    );
  });

  // Bryan, 18 December: "If you are recording with headphones in. It should not use the headphones as
  // the input device too." AirPods' microphone (hands-free) also drops their playback to call quality.
  it("records from the phone's microphone, not Bluetooth hands-free, while a microphone is open", () => {
    const plugin = read("./ios/App/App/AudioSessionPlugin.swift");
    const body = plugin.slice(
      plugin.indexOf("private func preferBuiltInMicrophone()"),
      plugin.indexOf("static func isHandsFree"),
    );
    expect(body).toContain("guard capturing else { return }");
    expect(body).toContain("Self.isHandsFree(inputs)");
    expect(body).toContain("$0.portType == .builtInMic");
    expect(body).toContain("setPreferredInput(builtIn)");
    // Only the input: never the category, so it can't take turns with WebKit's.
    expect(body).not.toContain("setCategory");
    expect(plugin).toMatch(/inputs\.contains\(\.bluetoothHFP\)/);
    // Hands-free stays out of our own capture options.
    expect(plugin).not.toMatch(/captureOptions[^\]]*\.allowBluetooth[,\]\s]/);
    // Applied with the capture category, and again when the route or category changes.
    expect(plugin).toMatch(
      /setCategory\(\.playAndRecord, mode: \.measurement, options: Self\.captureOptions\)\s*preferBuiltInMicrophone\(\)/,
    );
  });

  // Bryan, 15 December: "sometimes no sound", always with the silent switch on. A page left at "auto"
  // made WebKit set an ambient category, which the switch mutes, and the plugin ignored category changes.
  it("puts playback back when the web view picks a category the silent switch mutes, and only then", () => {
    const plugin = read("./ios/App/App/AudioSessionPlugin.swift");
    // Only from the two ambient categories: never from play-and-record or playback (no tug of war).
    expect(plugin).toMatch(
      /func mutedBySilentSwitch\(_ category: AVAudioSession\.Category\) -> Bool \{\s*category == \.ambient \|\| category == \.soloAmbient\s*\}/,
    );
    const restore =
      /private func restoreIfSilenced\(\) \{([\s\S]*?)\n {4}\}/.exec(
        plugin,
      )?.[1];
    expect(restore).toBeTruthy();
    expect(restore).toContain(
      "guard Self.mutedBySilentSwitch(AVAudioSession.sharedInstance().category) else { return }",
    );
    // A few times in a while at most, in case WebKit keeps choosing ambient.
    expect(restore).toContain("guard restores.count < Self.restoreLimit");
    expect(restore!.trim().endsWith("apply()")).toBe(true);
    expect(plugin).toMatch(/static let restoreLimit = [1-5]\b/);
    expect(plugin).toMatch(/static let restoreWindow: TimeInterval = \d+/);
    // The page leaves "auto" at start-up too.
    const page = read("../web/src/services/sound/audio-session.ts");
    expect(page).toMatch(
      /export function installCaptureTracking\([\s\S]*?\): boolean \{\s*\/\/[^\n]*\n\s*preferPlayback\(\);/,
    );
  });

  // Phone app plan M7: a call, Siri or an alarm stops the tool and says why; headphones going away
  // leave the sound playing (apps/web/src/native/audio-session.ts reads these events).
  it("tells the app's page when the phone takes the sound or headphones go away", () => {
    const plugin = read("./ios/App/App/AudioSessionPlugin.swift");
    expect(plugin).toContain('notifyListeners("interruption"');
    expect(plugin).toContain('"type": type == .began ? "began" : "ended"');
    // The late notice of a trip to the background is marked, by either key.
    expect(plugin).toContain('"AVAudioSessionInterruptionWasSuspendedKey"');
    expect(plugin).toContain("AVAudioSessionInterruptionReasonKey");
    // The session is still put back when the interruption ends.
    expect(plugin).toMatch(
      /if type == \.ended \{ queue\.async \{ self\.apply\(\) \} \}/,
    );
    expect(plugin).toContain('notifyListeners("routeChange"');
    expect(plugin).toContain(
      'case .oldDeviceUnavailable: return "oldDeviceUnavailable"',
    );
    expect(plugin).toContain(
      'case .newDeviceAvailable: return "newDeviceAvailable"',
    );
    // The page's names for them (native/audio-session.ts) match.
    const page = read("../web/src/native/audio-session.ts");
    for (const name of [
      '"interruption"',
      '"routeChange"',
      '"oldDeviceUnavailable"',
      '"newDeviceAvailable"',
      '"began"',
      '"ended"',
    ])
      expect(page).toContain(name);
  });

  // The web wake lock works in a web view only from iOS 18.4; the app supports iOS 16 (M2 of
  // docs/plans/phone-apps/professional-phone-app.md).
  it("keeps the screen on natively, and lets it sleep when the app goes to the background", () => {
    const plugin = read("./ios/App/App/ScreenAwakePlugin.swift");
    expect(plugin).toContain('jsName = "ScreenAwake"');
    expect(plugin).toContain('CAPPluginMethod(name: "setAwake"');
    expect(plugin).toContain("UIApplication.shared.isIdleTimerDisabled = on");
    // A page that never says "off" can't keep the screen on for good.
    expect(plugin).toContain("didEnterBackgroundNotification");
    expect(plugin).toContain(
      "UIApplication.shared.isIdleTimerDisabled = false",
    );
    // UIKit wants the main thread.
    expect(plugin).toContain("DispatchQueue.main.async");
  });

  // Phone app plan M13: a long press on the icon offers Metronome, Tuner and the last tool.
  it("offers Metronome and Tuner on the icon, each opening its practice page", () => {
    const block =
      /<key>UIApplicationShortcutItems<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(
        plist,
      )?.[1];
    expect(block).toBeTruthy();
    const items = [
      ...block!.matchAll(
        /<dict>\s*<key>UIApplicationShortcutItemType[\s\S]*?<\/dict>\s*<\/dict>/g,
      ),
    ].map(([item]) => {
      const value = (key: string) =>
        new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`).exec(
          item,
        )?.[1];
      return {
        type: value("UIApplicationShortcutItemType"),
        title: value("UIApplicationShortcutItemTitle"),
        symbol: value("UIApplicationShortcutItemIconSymbolName"),
        path: value("path"),
      };
    });
    expect(items).toEqual([
      {
        type: "com.practicelabmusic.app.metronome",
        title: "Metronome",
        symbol: "metronome",
        path: templatePath("standard-metronome"),
      },
      {
        type: "com.practicelabmusic.app.tuner",
        title: "Tuner",
        symbol: "tuningfork",
        path: templatePath("chromatic-tuner"),
      },
    ]);
    // The pages the web side leaves out of "last tool" (native/shortcuts.ts) are these same two.
    const page = read("../web/src/native/shortcuts.ts");
    expect(page).toContain('templatePath("standard-metronome")');
    expect(page).toContain('templatePath("chromatic-tuner")');
  });

  it("sets the last tool as the one dynamic shortcut, from the app's page only", () => {
    const plugin = read("./ios/App/App/HomeShortcutsPlugin.swift");
    expect(plugin).toContain('jsName = "HomeShortcuts"');
    expect(plugin).toContain('CAPPluginMethod(name: "setLastTool"');
    expect(plugin).toContain("UIApplication.shared.shortcutItems = [item]");
    // Sign-out and account deletion take it away (App Review 5.1.1(v)); Info.plist's fixed items stay.
    expect(plugin).toContain('CAPPluginMethod(name: "clearLastTool"');
    expect(plugin).toContain("UIApplication.shared.shortcutItems = []");
    expect(plugin).toContain("DispatchQueue.main.async");
    expect(plugin).toContain("UIApplicationShortcutIcon(systemImageName:");
    // Never another site's address: an in-app path on the website's host only.
    expect(plugin).toContain('!path.hasPrefix("//")');
    expect(plugin).toContain('url.host == "practicelabmusic.com"');
    // The page's plugin name and method match.
    const page = read("../web/src/native/shortcuts.ts");
    expect(page).toContain(
      'registerPlugin<HomeShortcutsPlugin>("HomeShortcuts")',
    );
    expect(page).toContain("setLastTool(");
    expect(page).toContain("clearLastTool()");
    // The website's build stays without it.
    expect(read("../web/vite.config.ts")).toContain(
      '"/src/native/shortcuts.ts"',
    );
    expect(read("../../scripts/release/website-bundle.mjs")).toContain(
      '"HomeShortcuts"',
    );
  });

  it("opens a shortcut on a cold start and in a running app, as a link to the website", () => {
    const scene = read("./ios/App/App/SceneDelegate.swift");
    // Cold start: the shortcut comes with the scene's connection options only.
    expect(scene).toMatch(
      /willConnectTo session[\s\S]*connectionOptions\.shortcutItem[\s\S]*HomeShortcuts\.open\(shortcutItem\)/,
    );
    // Running: performActionFor.
    expect(scene).toMatch(
      /performActionFor shortcutItem[\s\S]*completionHandler\(HomeShortcuts\.open\(shortcutItem\)\)/,
    );
    // URL delivery stays with App.swift's .onOpenURL.
    expect(scene).not.toMatch(/func scene\([^)]*openURLContexts/);
    // The existing link path (Capacitor's appUrlOpen and getLaunchUrl, native/shell.ts), no second one.
    const plugin = read("./ios/App/App/HomeShortcutsPlugin.swift");
    expect(plugin).toContain("NSUserActivityTypeBrowsingWeb");
    expect(plugin).toContain(
      "SceneDelegateProxy.shared.handle(userActivity: activity)",
    );
    expect(plugin).toContain(
      'static let site = "https://practicelabmusic.com"',
    );
    expect(read("../web/src/native/shell.ts")).toContain(
      '"practicelabmusic.com"',
    );
  });

  // Phone app plan M10: the web view's own background shows before the page draws; one light colour
  // flashed between the dark launch screen and the splash in dark mode.
  it("gives the web view the page's background in light and dark mode", () => {
    const view = read("./ios/App/App/CapacitorView.swift");
    const css = read("../web/src/global.css");
    expect(view).toContain("webView?.backgroundColor = Self.pageBackground");
    expect(view).toContain(
      "webView?.scrollView.backgroundColor = Self.pageBackground",
    );
    expect(view).toContain("traits.userInterfaceStyle == .dark");
    // The same colours as the page's --bg, light then dark.
    const hex = (r: number, g: number, b: number) =>
      "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
    const colours = [
      ...view.matchAll(
        /red: (\d+) \/ 255\.0, green: (\d+) \/ 255\.0, blue: (\d+) \/ 255\.0/g,
      ),
    ].map((m) => hex(Number(m[1]), Number(m[2]), Number(m[3])));
    const light = /^:root \{[^}]*?--bg: (#[0-9a-f]{6})/m.exec(css)?.[1];
    const dark = /:root\[data-theme="dark"\] \{[^}]*?--bg: (#[0-9a-f]{6})/.exec(
      css,
    )?.[1];
    expect(light).toBeTruthy();
    expect(colours).toEqual([dark, light]);
  });

  // M10: the whole page never rubber-bands under the fixed top bar and tab bar. Capacitor turns the web
  // view's bounce off; a Capacitor update that stopped doing so would bring it back.
  it("keeps the page from rubber-banding", () => {
    const capacitor = readFileSync(
      join(
        dirname(require.resolve("@capacitor/ios/package.json")),
        "Sources/Capacitor/CAPBridgeViewController.swift",
      ),
      "utf8",
    );
    expect(capacitor).toContain("aWebView.scrollView.bounces = false");
    expect(read("./ios/App/App/CapacitorView.swift")).not.toMatch(
      /bounces\s*=\s*true/,
    );
  });

  // Pass 3, C3 and M-4: iOS stopping the page's process reloaded it with no splash, and nobody knew.
  it("shows the splash again and counts it when iOS stops the web view's process", () => {
    const view = read("./ios/App/App/CapacitorView.swift");
    const guardian = view.slice(
      view.indexOf("final class WebContentRestartGuard"),
      view.indexOf("final class OfflineSandboxSchemeHandler"),
    );
    // Installed as the web view's navigation delegate once Capacitor has loaded, and kept.
    expect(view).toContain(
      "let restarts = WebContentRestartGuard(bridge: bridge)",
    );
    expect(view).toContain("restartGuard = restarts");
    expect(guardian).toContain("webView.navigationDelegate = self");
    // The kill: counted on the phone, logged, splash up, then Capacitor's own reset and reload.
    const kill = guardian.slice(
      guardian.indexOf("func webViewWebContentProcessDidTerminate"),
    );
    const order = [
      "defaults.set(count, forKey: Self.countKey)",
      "Self.log.error(",
      "showSplash()",
      "tellPage()",
      "capacitorDelegate?.webViewWebContentProcessDidTerminate(webView)",
    ].map((step) => kill.indexOf(step));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // The splash plugin's own show, with a backstop; the page's first draw hides it (shell.ts hideSplash).
    expect(guardian).toContain('bridge?.plugin(withName: "SplashScreen")');
    expect(guardian).toContain('"showDuration": 10_000');
    // The page sees the count (Web Inspector), and every other delegate call still reaches Capacitor.
    expect(guardian).toContain("data-web-restarts");
    expect(guardian).toContain("return capacitorDelegate");
    // Capacitor still names that method so: a Capacitor update that renamed it would bypass the guard.
    const capacitor = readFileSync(
      join(
        dirname(require.resolve("@capacitor/ios/package.json")),
        "Sources/Capacitor/WebViewDelegationHandler.swift",
      ),
      "utf8",
    );
    expect(capacitor).toContain(
      "open func webViewWebContentProcessDidTerminate(_ webView: WKWebView)",
    );
    // It sends nothing: the app counts nothing (privacy policy).
    expect(guardian).not.toMatch(/URLSession|URLRequest|fetch\(/);
  });

  it("keeps the Package.swift `cap sync` writes for the installed Capacitor", () => {
    // pnpm (17 December 2026): `cap sync` points each plugin at its real folder in node_modules/.pnpm,
    // because it rewrites the plugin's own Package.swift relative to that folder, and Capacitor itself at
    // the gitignored symlinks/capacitor-ios it makes. So the file is the same on every machine for one
    // lockfile, and a build needs `cap sync ios` after `pnpm install` (it also rewrites the plugins).
    const packages = read("./ios/App/CapApp-SPM/Package.swift");
    expect(packages).toContain('"CapacitorKeyboard"');
    const paths = [...packages.matchAll(/path: "([^"]+)"/g)].map((m) => m[1]!);
    expect(paths).toContain("symlinks/capacitor-ios");
    for (const path of paths.filter((p) => p !== "symlinks/capacitor-ios")) {
      // After a Capacitor upgrade: run `cap sync ios` in apps/mobile and commit this file.
      expect(path).toMatch(
        /^\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/node_modules\/\.pnpm\/@capacitor\+/,
      );
      expect(
        existsSync(
          new URL(
            `./ios/App/CapApp-SPM/${path}/Package.swift`,
            import.meta.url,
          ),
        ),
        `${path} is not installed: pnpm install, then cap sync ios`,
      ).toBe(true);
    }
  });
});

// Bryan, 17 December: Settings › Practice Lab showed only Microphone and Cellular Data. It now has the
// Language row (real .lproj folders) and Settings.bundle's rows, synced with the app (native/ios-settings.ts).
describe("Settings › Practice Lab in the Settings app", () => {
  const localizations = [
    ...plist
      .match(
        /<key>CFBundleLocalizations<\/key>\s*<array>([\s\S]*?)<\/array>/,
      )![1]!
      .matchAll(/<string>([^<]*)<\/string>/g),
  ].map((match) => match[1]!);

  it("has an InfoPlist.strings for every language Info.plist lists, in the project (the Language row)", () => {
    expect(localizations).toEqual(Object.values(LPROJ));
    for (const lang of localizations) {
      expect(
        existsSync(
          new URL(
            `./ios/App/App/${lang}.lproj/InfoPlist.strings`,
            import.meta.url,
          ),
        ),
        lang,
      ).toBe(true);
      expect(project, lang).toContain(
        `path = ${lang}.lproj/InfoPlist.strings;`,
      );
      expect(project, lang).toMatch(
        new RegExp(`knownRegions = \\([^)]*\\b"?${lang}"?,`),
      );
    }
    expect(project).toContain("/* InfoPlist.strings in Resources */,");
  });

  it("ships Settings.bundle", () => {
    expect(project).toContain(
      'lastKnownFileType = "wrapper.plug-in"; path = Settings.bundle;',
    );
    expect(project).toContain("/* Settings.bundle in Resources */,");
  });

  it("matches what scripts/ios-settings-bundle.mjs writes (run it after changing a row or a text)", () => {
    for (const [path, contents] of Object.entries(settingsFiles()))
      expect(read(`./ios/App/App/${path}`), path).toBe(contents);
  });

  it("translates every row and permission prompt in every language", () => {
    for (const [path, contents] of Object.entries(settingsFiles())) {
      if (
        !path.endsWith(".strings") ||
        path.startsWith("en.") ||
        path.includes("/en.")
      )
        continue;
      for (const [, key, value] of contents.matchAll(
        /^"((?:[^"\\]|\\.)*)" = "((?:[^"\\]|\\.)*)";$/gm,
      ))
        if (/UsageDescription$/.test(key!))
          expect(value, `${path} ${key}`).not.toMatch(
            /^Practice Lab (listens|uses|saves)/,
          );
    }
  });

  it("syncs exactly the rows Settings.bundle has, plus Language, and the plugin allows only those keys", () => {
    const rowKeys = ROWS.flatMap((row: { Key?: string }) =>
      row.Key && row.Key !== "appVersion" ? [row.Key] : [],
    );
    const fieldKeys = FIELDS.map((field) => field.key);
    expect(fieldKeys).toEqual([...rowKeys, "AppleLanguages"]);
    const plugin = read("./ios/App/App/NativeSettingsPlugin.swift");
    expect(plugin).toContain('jsName = "NativeSettings"');
    const allowed = [
      ...plugin
        .match(/static let keys: Set<String> = \[([\s\S]*?)\]/)![1]!
        .matchAll(/"([^"]+)"/g),
    ].map((match) => match[1]);
    expect(allowed.sort()).toEqual([...fieldKeys, SYNCED_KEY].sort());
    // The Language row is the app's own defaults, never the phone's languages for every app.
    expect(plugin).toContain("kCFPreferencesCurrentApplication");
    expect(plugin).not.toContain("kCFPreferencesAnyApplication");
  });
});

describe("the app's page", () => {
  it("has the viewport line the app build rewrites", () => {
    expect(read("../web/index.html")).toContain(WEB_VIEWPORT);
  });

  it("draws under the notch and doesn't pinch-zoom", () => {
    expect(NATIVE_VIEWPORT).toContain("viewport-fit=cover");
    expect(NATIVE_VIEWPORT).toContain("user-scalable=no");
  });
});

describe("Android", () => {
  it("asks for the microphone", () => {
    const manifest = read("./android/app/src/main/AndroidManifest.xml");
    expect(manifest).toContain("android.permission.RECORD_AUDIO");
    expect(manifest).toContain("android.permission.MODIFY_AUDIO_SETTINGS");
  });
});
