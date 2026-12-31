---
status: done
updated: 2026-12-17T16:10:00Z
session: u1-quick-fixes
branch: claude/quizzical-shtern-c31692
worktree: /Users/bryan/Developer/Music Tool/.claude/worktrees/quizzical-shtern-c31692
---

# U1 quick fixes

## Goal

The five items of U1 in [the plan](../../../plans/tools-and-templates/intuitive-app.md): quiet Customize, "?" not over Export, no negative prices, honest "Practiced/Opened", Settings order with Timing.

## Next

Opus review of `git diff main...claude/quizzical-shtern-c31692`; then merge into main, `npm run checks`, rollback row, `node scripts/deploy.mjs app`.

## Done

- All five items built, tested, logged ([log](../../../../log/tools/2026-12-17-u1-quick-fixes.md)).

## Tried

- none

## Files

- `apps/web/src/tool/ToolPage.tsx`, `library/`, `workshop/ModelGuide.tsx`, `app/SettingsPage.tsx`, `app/PageTip.tsx`

## Leave alone

- Merging and deploying: the orchestrator and an Opus review do that.

## Needs a person

- none

## Verify

- `npm run checks`, `npm run e2e:changed`
