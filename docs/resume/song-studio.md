---
status: active
updated: 2026-12-17T16:00:00Z
session: Bryan / Mac, desktop app (Claude Fable 5.2, Song Studio 2)
branch: claude/song-studio-2
worktree: .claude/worktrees/song-studio-2
---

# Song Studio 2: open in one press, transcribe anything, print a real chart

## Goal

Bryan tested the first release and found it lacking (17 Dec). Requirements and contracts:
[song-studio-2.md](../plans/song-studio-2.md). First release: [plan](../plans/song-studio.md), [feature](../features/song-studio.md).

## Next

Fable writes the new note-to-notation writer (`packages/sdk/src/song/`), measured by `tests/bench/roundtrip/`; three
Opus subagents build opening/saved/link (`apps/web/src/sandbox/`), the PDF chart (`packages/sdk/src/song/chart*.ts`)
and the bench. Then the template is rewritten on top, reviewed, merged, deployed, and E27 goes to a guiding chat.

## Done

- First release and stems in the app are live (hidden until E27). Shared `SongScore` types written.

## Tried

- Copying `.env` into the worktree: refused by the permission rules, so it is done without.

## Files

- templates/song-studio.html, packages/sdk/src/song/, apps/web/src/sandbox/, tests/bench/roundtrip/, services/

## Leave alone

- `apps/web/src/i18n/locales/` (B1 load-fail session's claim)

## Needs a person

- E27. Stems: GPU host account and key

## Verify

- `npx vitest run packages/sdk/src/song tests/bench`; `npx tsx tests/bench/roundtrip/report.ts`
