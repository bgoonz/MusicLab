---
status: done
updated: 2026-12-16T15:43:01Z
session: Bryan / Mac, Cursor (Grok)
branch: main
worktree: .
---

# Resume files for multi-agent work

## Goal

Any agent or model can find a task another session started and continue it after that chat stops or runs out of credits.

## Done

- `docs/resume/` holds one file per live task. `node scripts/resume-status.mjs` lists every worktree, including uncommitted files.
- Standing instructions (`AGENTS.md`, `CLAUDE.md`, `rules.md`, the handoff) point at that folder and stop a new session from reading the whole handoff.
- Template first use is the first paused file: the checks and release that were handed off when credits ran out.

## Verify

- `node scripts/resume-status.mjs --self-test` and `--check`
- `npx vitest run scripts/resume-status.test.ts`
- `node scripts/check-doc-links.mjs`

## Needs a person

- none
