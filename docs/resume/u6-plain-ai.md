---
status: paused
updated: 2026-12-17T23:10:00Z
session: U6 plain AI settings
branch: claude/jovial-cannon-78539c
worktree: fervent-sanderson-6df882
---

# U6 Plain AI settings

## Goal

U6 of docs/plans/intuitive-app.md: one ModelPicker (Auto + "Choose a model" short list; full list with search for own key,
and behind "Show all models" for credits; no prices unless own key); one closed "Your own AI key" section in Settings
(key, planner model, effort); same picker in Settings, Workshop Options, planner. t() in 5 languages, tests. Do not merge/deploy.

## Next

State (17 Dec, ~6 pm): branch claude/jovial-cannon-78539c with main (incl. U5, app 5bfb3f8a) merged; `npm run checks` passed. The full Playwright suite was started in the background on spare ports 5373/5374 (log: /private/tmp/claude-501/s/274216559620/scratchpad/full.log); it may have finished or died, so read the log tail. Known failures: templates.spec.ts:356, and flaky flashcards-webkit:27, community:308, delete-restore Community; rerun failures alone.
Then: merge into main, `node scripts/deploy.mjs row app ...` (main checkout), deploy app from a clean detached worktree, golden path, update docs/status.md Live line (keep under 10 KB) and the log, report to orchestrator local_8e779a55-3356-4a23-92af-07f22e8b480e. No deploy started. Orchestrator will message to resume ~7:04 pm.

## Done

- claims taken

## Tried

- none

## Files

- apps/web/src/workshop/ModelPicker.tsx, model-choices.ts, AiOptions.tsx, SettingsPage.tsx

## Leave alone

- Worker (PAID_MODELS falls back silently for non-listed models with credits)

## Needs a person

- none

## Verify

- npm run checks, npm run e2e:changed
