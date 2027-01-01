# U5 Forgiveness (17 December 2026)

Branch `claude/wonderful-mestorf-7b50c7`, Sonnet 5.5. Opus review passed. Merged into main and **live in app `5bfb3f8a`** (17 Dec 22:52 UTC; rollback row first; golden path 21 of 21). Not pushed.
Package U5 of the [intuitive app plan](../../archive/plans/tools-and-templates/intuitive-app.md) and rule 5 and 6 of the
[interaction standard](../../interaction-standard.md).

## What changed

- **One Undo message** (`app/undo.ts` holds it, `app/UndoMessage.tsx` draws it, mounted once in `App.tsx`): bottom of
  the screen, 8 seconds, stays while the pointer or focus is on it, polite live region so screen readers read it.
  `showUndo({ message, onUndo })` for a removal; `showNotice(message)` for the same bar with no button.
- **Undo is used for:** a routine's step (also after leaving the page), a calendar slot (written to the stored week, so
  it works whichever week is on screen), a marker (media and video panels, `restoreMarker` in `sandbox/markerStore.ts`),
  a review (posts the same rating and words again), deleting a tool that isn't published (the confirm is gone;
  Recently deleted stays; `tool/tool-events.ts` tells Your tools to reload), and **Clear loop** (`Looper.clearKeeping()`
  parks the layers as undone layers, `restoreCleared(count)` redoes them; the message goes when the loop does
  anything else).
- **The question stays** for deleting an account, bulk delete, publish, Reset, and **deleting a published tool**: it also
  leaves the community and restoring doesn't publish it again, so Undo couldn't honestly put it back.
- **Discard** after a routine asks first ("Discard this session?").
- **Leave warnings** (`app/leave-warning.tsx`, `useLeaveWarning(dirty)`): the browser's own question on closing or
  reloading, and an in-app "Leave without saving?" when a link to another page is clicked. On the Workshop's code,
  New lesson, Your profile and the YouTube video form. (Not the AI key box: it renders above the router, where the hook can't navigate; it is a dialog, so rule 8 covers it.)
- **Browser pop-ups gone:** `library/files.ts` and `services/download.ts` now show a notice; `AudioPracticePage` names a
  section in the app's own dialog.
- **Reset finding (plan said to check):** `progress.clear` runs against the signed-in account's Firestore progress, so
  Reset cleared it on every device while its message said "on this device". The message now says signed-in progress
  clears everywhere. The behaviour is unchanged.
- Strings go through `t()` in all five languages (21 new). `delete-restore.spec.ts` and `library.spec.ts` no longer expect
  a question on an unpublished tool's delete.

## Tests

`tests/e2e/forgiveness.spec.ts` (10 tests): each item is removed and restored; the message sits at the bottom in a
polite status region and survives focus; Discard asks; Workshop code asks before a link leaves it. Unit tests:
`app/undo.test.ts`, `app/leave-warning.test.ts`, a looper test for clear and restore, and `services/download.test.ts`
(the notice replaces `window.alert`).

## Not covered

- **Browser Back isn't caught** by the leave warning: the app uses `BrowserRouter` (no `useBlocker`), so only closing,
  reloading and clicking a link ask. Moving to a data router would fix it.
- **Library's home cards don't re-add a restored tool** (that page is U4's, left alone): `onToolRestored` in
  `tool/tool-events.ts` is what to listen to, as `YourToolsPage` does. Three lines in `LibraryPage.tsx` once U4 merges.
- A tool's own `lab.looper.clear()` still throws the loop away (only the app's button keeps it).
- Only Chromium was run, and no signed-in page (no emulator Java here).

## Also in this release

- **Decision (Bryan, 17 Dec, "Show to everyone"):** the iPhone app's home shows Your routines to everyone, not only with the Calendar beta. The condition in `LibraryPage.tsx` is gone; the native Library test in `tests/app/app-build.spec.ts` now expects `home-routines`.
- `LibraryPage.tsx` listens to `onToolRestored`, so Undo on a deleted tool brings its card back on the home page.

## Release notes

Full Playwright suite: 1025 passed, 7 failed, 5 skipped. Six passed alone (`friction-intonation:234`, `friction-rhythm:538`, `hands-free:213`, `polyrhythm-clap:158`, `u1-quick-fixes` Customize in ⋯, `phone-fit:112`); `templates.spec.ts:356` is broken on main (not U5). `test:app` 41 of 41 on rerun (two iPad cases flaked once).
