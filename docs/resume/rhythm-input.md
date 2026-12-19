---
status: active
updated: 2026-12-19T17:25:43Z
session: Codex rhythm input
branch: codex/rhythm-input
worktree: /Users/bryan/Developer/pl-rhythm-input
---

# Microphone rhythm detection

## Goal

Improve tap recall and timing while reducing double counts.

## Next

Review the full browser run, isolate any failures and confirm the targeted microphone specs.

## Done

- Wrote docs/plans/practice-improvements.md and measured main.
- Improved attack detection and added controls for a backing click alone and rapid notes.
- Full tap comparison in docs/features/listening-bench.md. Noisy-room recall fell 1.1 points while extras fell by 465.

## Tried

- Several decay and re-arming settings. A longer tail guard masked repeated notes.

## Files

- packages/sdk/src/input/analysis.ts, clap-onsets.test.ts, tests/bench/tap.test.ts and plan docs.

## Leave alone

- Song Studio and pitch detection.

## Needs a person

- C1

## Verify

- npm run listen:tap, npm run checks, npm run e2e:changed
