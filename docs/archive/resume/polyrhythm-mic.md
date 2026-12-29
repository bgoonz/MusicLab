---
status: active
updated: 2026-12-19T18:25:00Z
session: Bryan / Mac, Cursor (polyrhythm mic default)
branch: cursor/polyrhythm-mic-default
worktree: /Users/bryan/Developer/pl-polyrhythm-mic
---

# Polyrhythm Trainer: microphone default on phones

## Goal

On the phone app and mobile web, Polyrhythm Trainer starts on the microphone. Desktop still starts on the pad and keys. Then deploy the app, and list other missed defaults in the templates.

## Next

Commit this branch, merge it into `main`, then run the full Playwright suite and deploy the app.

## Done

- Phone views default to the microphone; a saved How you play choice still wins.
- Checks passed. Polyrhythm specs, phone-fit and the WebKit clock start passed.

## Tried

- The Space-score spec failed once under a busy Mac, then passed alone.

## Files

- `templates/polyrhythm-trainer.html`
- `templates/polyrhythm-trainer.test.ts`
- `tests/e2e/friction-rhythm.spec.ts`

## Leave alone

- Song Studio, Score Player, startup, and spend files claimed by other sessions
- Native TestFlight upload: the installed app keeps its packed copy until the next build

## Needs a person

- none

## Verify

- Desktop: pads visible, How you play is tap
- Phone / 390 px: How you play is mic, pads hidden until tap is chosen
- `npm run checks` and the polyrhythm specs
