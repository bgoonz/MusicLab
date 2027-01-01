---
status: done
updated: 2026-12-18T22:50:00Z
session: Bryan / Mac, T3 Code (Claude Fable, Song Lab audit)
branch: claude/song-lab-audit
worktree: .claude/worktrees/song-lab-audit
---

# Song Lab audit (Song Studio 5)

## Goal

Bryan, 18 December: "The song lab is not fully functional. I can't see how to get a full score anymore.
Separating instruments doesn't play the tracks individually. The UI is not easy to use or looks clean." Then:
"one interface with buttons to go to the other interfaces", "audio in, full score out: split the tracks and
transcribe each", and "when you are done merge into main and deploy".

## Done

- Notes for songs of any length: the note model got none for about one song in sixteen
  (`apps/web/src/sandbox/model-pieces.ts`).
- Song Studio version 5: one page, Instruments, Fix timing and Save as screens, the full score opening by itself,
  the offer to separate above the score, Solo and Mute, a staff for the other instruments.
- Live 18 December: sandbox and Worker `015a15e5`, app `c52e224e`.
- [Log](../../../../log/songs-and-sound/2026-12-18-song-lab-audit.md) · [feature](../../../../features/tools/song-studio.md)

## Verify

`E2E_FREE_API=https://free.test npm run test:e2e -- song-studio.spec.ts` (11 of 11);
`npx vitest run apps/web/src/sandbox/model-pieces.test.ts`.

## Needs a person

- [C26](../../../../human-tasks.md#c26): Play, and Solo on a separated part, on a real iPhone.
- [E30](../../../../human-tasks.md#e30): the benchmark through the real separation service.
