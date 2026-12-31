# The app's page in iOS Settings (17 December 2026)

Claude Opus 5.5, side session of the orchestrator. Branch `claude/ios-settings` (local only). Nothing deployed,
uploaded or submitted.

- **Asked:** Settings › Practice Lab showed only Microphone and Cellular Data; Bryan wants Language and most of the
  app's built-in settings there, synced both ways.
- **Done:** real `.lproj` localizations (Language row, translated permission prompts and quick actions), a
  generated Settings.bundle (tempo, clef, sound, routine timer, theme, compact templates, page tips, three beta
  features, version), `NativeSettingsPlugin.swift` and `native/ios-settings.ts` with a three-way merge.
  [Feature](../../features/app/ios-settings.md).
- **Checked:** 15 unit tests for the merge and runner, 5 new project checks in `ios-project.test.ts`, typecheck.
  Simulator (iPhone 18 Pro, iOS 27.2, Mac muted): the page shows Language with all six languages and every row;
  Theme changed in Settings switched the app on resume; Language → Deutsch restarted the app in German and
  synced `de`; Dark and "Same as my device" chosen in the app reached the Settings page.
- **Note:** the Simulator was signed in to Bryan's account, so the test briefly set his account's theme to Light
  and language to German; both are back to Dark and "Same as my device".
- **Not checked:** a real iPhone ([C23](../../human-tasks.md#c23)); the Settings rows in another phone language
  (the strings files pass `plutil` and the test checks every text is translated).
