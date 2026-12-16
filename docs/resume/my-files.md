---
status: active
updated: 2026-12-16T23:46:00Z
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

Build phase 1: `apps/web/src/files/layout.ts` (folder for a file from a hint or its type) with its unit test,
then `files/store.ts` and `files/directory-store.ts` over a FileSystemDirectoryHandle.

## Done

- Plan written with Bryan's four decisions: [docs/plans/my-files.md](../plans/my-files.md).

## Tried

- none

## Files

- `apps/web/src/services/download.ts` (every save goes through it), `apps/web/src/files/` (new)
- `apps/mobile/ios/App/App/SaveFilePlugin.swift` (the chunked write to copy for FileLibraryPlugin.swift)

## Leave alone

- `apps/web/src/library/` and `apps/web/src/i18n/` are claimed by the i18n session: the Library row and the
  translations of the new strings wait for its claim to end (or its OK). `docs/README.md` is claimed by the
  agent-coordination session: add this plan to its index at merge.

## Needs a person

- none

## Verify

- `npm run checks`, `npx playwright test tests/e2e/my-files.spec.ts`, `npm run test:app`; Simulator check of
  save, Files app, share, rename, move and delete.
