---
status: done
updated: 2026-12-18T13:20:00Z
session: test-reliability (Claude Opus)
branch: claude/elegant-wilbur-c002e3
worktree: .claude/worktrees/angry-wright-67f824
---

# Test reliability: root causes of the tests that fail under load

## Goal

Make templates:356 (Ear Trainer), community:308, delete-restore Community, flashcards-webkit:27, the
looper-echo and tuner-ruler unit tests, and if time allows the friction/hands-free/phone-fit list reliable
under a busy Mac, by root cause (no retries, no bare timeouts, no deleted tests). Prove each 10 times
beside a full suite (heavy.sh, spare ports). Report to the orchestrator.

## Next

Done: merged into main and deployed (see docs/log/2026-12-18-test-reliability.md). Follow-up: the note-reader
phone staff height (proposed as its own session).

## Done

- Every test's cause and fix: docs/log/2026-12-18-test-reliability.md.
- Proof: 170/170 and 50/50 repeats beside a full suite; full suite 1098 passed.

## Tried

- Retrying clicks into the tool frame in toPass() (polyrhythm-clap, delete-restore): still failed under load.

## Files

- tests/e2e (10 specs), packages/sdk/src/ui/keys-overlay.ts, packages/generator/examples/spaced-repetition-quiz.html
- apps/web/src/sandbox/looper-echo.test.ts, tests/bench/tuner/reference.ts, tests/bench/tuner.test.ts

## Leave alone

- none

## Needs a person

- none

## Verify

- none
