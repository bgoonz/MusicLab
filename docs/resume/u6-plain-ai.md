---
status: active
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

Build workshop/ModelPicker.tsx, swap into AiOptions + SettingsPage, update e2e (ai-model selects), i18n, checks, report to orchestrator local_8e779a55-3356-4a23-92af-07f22e8b480e.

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
