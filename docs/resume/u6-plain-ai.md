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

Wait until U5 is live (deploy-meta.json newer than 8ae0f3cb). Then: merge main, `npm run checks`, full Playwright suite via heavy.sh, merge into main, `node scripts/deploy.mjs row app ...`, deploy app, golden path, docs. Branch is at ec1c0a06 with main merged and checks passing.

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
