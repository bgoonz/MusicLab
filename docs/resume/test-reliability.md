---
status: active
updated: 2026-12-18T11:45:00Z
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

Read the baseline full-suite log (scratchpad `full-base.log`, unfixed code) for community:308 and the
delete-restore failure, open their traces, and fix them.

## Done

- Ear Trainer (templates:356): the test clicked a checkbox right after the frame grew; now presses Space.
- flashcards-webkit keys deck: C♯/C♭ key cards had 3 answers (pool within 2 accidentals); example quiz fixed.
- looper-echo.test.ts: the fixture's direct convolution (1e9 multiplies) is now an FFT; 16 s → 5 s.
- tuner bench ruler: the reference spectrum uses a half-size real FFT and a cached window; 2× faster, same to 4e-13 cents.

## Tried

- none

## Files

- tests/e2e/templates.spec.ts, packages/generator/examples/spaced-repetition-quiz.html
- apps/web/src/sandbox/looper-echo.test.ts, tests/bench/tuner/reference.ts

## Leave alone

- none

## Needs a person

- none

## Verify

- Each fixed test 10 times beside a full suite via scripts/heavy.sh on spare ports.
