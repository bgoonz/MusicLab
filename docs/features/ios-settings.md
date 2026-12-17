# The app's page in iOS Settings (Settings › Practice Lab)

Asked by Bryan on 17 December 2026: the page showed only Microphone and Cellular Data. From the next TestFlight
build (after 1.0.2 (39)) it shows:

- **Language** (iOS's own "Preferred Language" row). iOS shows it because the app bundle now has real localizations
  (`en`, `es`, `pt-BR`, `fr`, `de`, `ja` `.lproj` folders with `InfoPlist.strings`); `CFBundleLocalizations` alone
  never did. Those files also translate the permission prompts and the Metronome/Tuner quick actions.
- **Settings.bundle rows:** Practice (Usual tempo, Clef, Sound, Routine timer), Appearance (Theme, Compact
  templates, Page tips), Beta features (Lessons, YouTube library, Calendar) and the Version line.
  Left out on purpose: account, billing, AI, delete, blocked people, timing measurements and anything else that
  needs a screen or the network.

## How it fits together

| Part                                                               | File                                                                                                                   |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Rows and their words (generated)                                   | `apps/mobile/scripts/ios-settings-bundle.mjs` → `ios/App/App/Settings.bundle`, `ios/App/App/*.lproj/InfoPlist.strings` |
| Native read/write of the app's own UserDefaults (allowlisted keys) | `apps/mobile/ios/App/App/NativeSettingsPlugin.swift` (jsName `NativeSettings`)                                         |
| Merge rule and runner                                              | `apps/web/src/native/ios-settings.ts` (unit tests beside it)                                                           |
| Started from                                                       | `SettingsProvider` in `apps/web/src/app/settings.tsx` (dynamic import, `IS_NATIVE` only)                               |

Words come from the website's catalogs; texts the catalogs lack (the tempo footer, Version, Tuner and the three
permission prompts) are translated in the script's `NEW_TEXT`. After changing a row, a catalog text it uses or an
English string in Info.plist, run `node apps/mobile/scripts/ios-settings-bundle.mjs`; `apps/mobile/ios-project.test.ts`
fails while the files on disk differ from what it writes.

**Sync rule.** The last values both sides agreed on are stored natively (`practiceLab.syncedSettings`). On launch,
on resume and after every change in the app: a row that differs from the agreed value (and from the app) was
changed in the Settings app and wins; otherwise the app's value is written to the row. On the first sync only a
row someone actually set wins (Settings.bundle defaults aren't stored until changed). The settings are the
account's, so a change in iOS Settings follows the account to the website too.

**Language.** No `AppleLanguages` in the app's own defaults means "Same as my device" (`auto`); a choice is
`["de"]` etc. (`pt` ↔ `pt-BR`). Changing it in iOS Settings restarts the app, which then starts in it. Choosing a
language in the app writes `AppleLanguages`, so the permission prompts follow from the next launch.

## Gotchas

- iOS shows the Language row only when the phone has **more than one language** under General › Language & Region.
- The web view's `navigator.languages` follows the per-app language. After switching the app back to "Same as my
  device" from inside the app, the page keeps the old per-app language until the app restarts.
- The Settings rows are translated in the **phone's** language, not the per-app one (iOS behaviour).
- In the Simulator, `simctl spawn … defaults write com.practicelabmusic.app` doesn't reach the app's container; read
  `$(xcrun simctl get_app_container <udid> com.practicelabmusic.app data)/Library/Preferences/com.practicelabmusic.app.plist`.
- A signed-in Simulator app syncs the real account's settings: test with a throwaway account or put them back.
