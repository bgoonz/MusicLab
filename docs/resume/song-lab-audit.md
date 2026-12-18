---
status: active
updated: 2026-12-18T21:00:00Z
session: Bryan / Mac, T3 Code (Claude Fable, Song Lab audit)
branch: claude/song-lab-audit
worktree: .claude/worktrees/song-lab-audit
---

# Song Lab audit (Song Studio 5)

## Goal

Bryan, 18 December: "The song lab is not fully functional. I can't see how to get a full score anymore.
Separating instruments doesn't play the tracks individually. The UI is not easy to use or looks clean." Then:
"one interface with buttons to go to the other interfaces… too many panels stacked", "audio in, full score out:
split the tracks and transcribe each", and "when you are done merge into main and deploy".

## Next

Rewrite `templates/song-studio.html` (version 5): one page with Instruments, Fix timing and Save as screens that
replace it, a tall page, Full score as where a song lands, Solo and Mute for each separated part.

## Done

- Audit in a real browser (screenshots at 1440 px). Found: Separate pressed after the song was written throws
  the musician back to Chords and hides the part buttons; the page is a 320 px window on a desktop; Lead sheet
  and Full score are greyed out while it listens; the parts only switch off, never play alone.

## Tried

- Separating by itself when a song opens: the app only sends a song on a press in the tool
  (`controller.ts` `#pressedInTool`, Bryan's rule 9), and a file chooser ends the press. Kept as one press.

## Files

- `templates/song-studio.html`, `tests/e2e/song-studio.spec.ts`, `docs/features/song-studio.md`
- `packages/sdk/src/song/score.ts` (`otherNotes`), `apps/web/src/sandbox/MediaPanel.tsx` and `stems.ts` (a part
  alone plays its own file), the five locale files (the manifest's two texts)

## Leave alone

- `templates/looper.html` and the iOS project (claimed by `claude/reverent-kalam-9e2ecd`).

## Needs a person

- none

## Verify

- `npm run test:e2e -- song-studio.spec.ts` with `E2E_FREE_API=https://free.test`; `npm run checks`.
