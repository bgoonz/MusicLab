# Named setups

Rank 3 of Bryan's practice improvements plan (19 December): save named settings-and-state snapshots of a
tool, reopen them from the Library, keep each one's edits apart. Built by Claude (Opus 5.5) in worktree
`angry-wright-67f824`, branch `claude/elated-gauss-0a0247`. How it works: [setups.md](../../features/tools/setups.md).

- **What a musician gets:** ⋯ › **Save setup** on a tool page (practice pages, `/templates/:file`, your own
  tools) saves at once as "<tool> 1", "<tool> 2"…, with Undo. The Library shows **Your setups** once there is
  one (the home layout is unchanged before that). A setup opens with a "Setup" notice whose name is edited in
  place, and "Open the tool without it". × on a card removes it, with Undo.
- **How the state stays apart:** a setup copies what the tool saved (`lab.save`) into the progress key
  `setup:<id>`, and the tool runs with that as its `storageKey`. Two setups and the tool by itself never
  share state. A setup saved from a shared settings link starts from those settings until its first save.
- **Private, media local:** `users/{uid}/setups` is owner-only (new rule, with tests); recordings, files and
  `lab.memory` are not copied. The bar's Share link drops `?setup=`, and no analytics sends page addresses.
  What a shared setup would disclose is written down in the feature doc; no sharing was built.
- **Everywhere data goes:** guest → account move, export, import (an existing setup is kept), Delete all
  tools and Delete account. Translated into the five languages.
- **Checks:** `tests/e2e/setups.spec.ts` (2, Chromium): two setups of a counter tool, each opened from the
  Library, practised, reloaded, renamed, removed and restored; a template's setups on its practice page; a
  gone setup. `setups.test.ts` (6), the rules tests in the emulator (38 with 4 new), typecheck, lint.
- **Not checked:** signed in against the live Firestore (no emulator browser test here); a phone by hand.
- **Not done:** sending a setup to a student, setups in routines and Continue, renaming from the Library, a
  setup of a Community tool. `lab.openTool` is off inside a setup (as for any tool with its own key).
