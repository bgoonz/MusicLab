---
status: paused
updated: 2026-12-17T01:05:00Z
session: Bryan / Mac, T3 (Claude Opus 5.5, My files)
branch: claude/my-files
worktree: .claude/worktrees/my-files
---

# My files: organized saves in the app and a chosen folder on the website

## Goal

Every save (tool files, a tool's MIDI and scores, takes, recordings, backups, calendar files) lands in one
organized My files: the app's Documents folder (also in the iPhone Files app), or a folder picked on disk on
the website (Chrome and Edge). A `/files` page browses, searches, plays, shares, renames, moves and deletes.

## Next

Review `git diff main...claude/my-files`, merge into `main`, run `npm run checks` and the specs under Verify,
then ship the app part (`node scripts/deploy.mjs row app …`, then `deploy.mjs app`). The iPhone part goes
out with the next TestFlight build; Bryan checks it (C22).

## Done

- Phases 1 and 2 built: `apps/web/src/files/`, every save routed through `downloadBlob` with a folder hint,
  `/files`, the save toast, sidebar entry, Settings and app Library rows, translations (5 languages).
- `FileLibraryPlugin.swift` + Info.plist `UIFileSharingEnabled`/`LSSupportsOpeningDocumentsInPlace`; ran in
  the iPhone 17 Simulator (save in pieces, unique names, list, read via convertFileSrc, rename, case-only
  rename, move, prune, bad names refused); files landed in Documents.
- Checks on the branch: typecheck, lint, unit (files, download, save-file, i18n), `my-files.spec.ts` 3/3,
  every spec that saves a file 85/86 (the staff-paper PDF failed once cold, then 4/4), app-build 38/39
  (the failure is on main too: "Share your feedback" in the locale chunks since `f4594ba2`).

## Tried

- Swift typecheck with the newest archive's module maps fails (its worktree is gone); the
  `App-bfnlheqnhapedsdbynjowuhlwnws` archive works.

## Files

- `apps/web/src/files/` (layout, store, directory-store, native-store, location, save, SavedToast,
  MyFilesPage, FileList, MyFilesRow), `apps/web/src/services/download.ts`
- `apps/mobile/ios/App/App/FileLibraryPlugin.swift`, `docs/features/my-files.md`, `docs/plans/my-files.md`

## Leave alone

- At merge: add the plan to `docs/README.md`'s plan index (claimed by the agent-coordination session today),
  and replace `docs/gotchas/phones.md`'s "Downloads in the app go through the share sheet" bullet (claimed by
  the pnpm switch) with: saves go into My files (FileLibraryPlugin, Documents, also in the Files app); the share
  sheet is now only the fallback and the Share button.
- Android has no FileLibrary yet: saves there stay the share sheet or link (phase 3).

## Needs a person

- C22. My files on the iPhone, about 5 minutes

## Verify

- `npm run checks`; `npx playwright test tests/e2e/my-files.spec.ts` (spare ports); `scripts/heavy.sh npx
  playwright test -c playwright.app.config.ts -g "My files"`; Bryan's C22 on a TestFlight build.
