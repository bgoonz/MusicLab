---
status: done
updated: 2026-12-17T21:00:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, build usefulness)
branch: claude/angry-herschel-91c0a9
worktree: .claude/worktrees/angry-wright-67f824
---

# Build reliability: musical usefulness (dry) and the server comparison

## Goal

The dry, free half of [build-reliability](../../../../plans/ai-and-money/build-reliability.md): the acceptance corpus as a
verified benchmark set with image, phone/WebKit and microphone coverage, a review path, the A25 comparison
script, the approved D1 read, and a paid-run proposal.

## Done

- Corpus v2, WebKit phone project, stubbed mic; fixtures 26/26 Chromium, 27/27 WebKit.
- acceptance-bench/review/report scripts; 40 dry builds graded, every case matched.
- a25-compare.ts; D1 read once each (19 server runs, 1 unsettled, 4 of 12 paid holds failed without reason).
- Regression test for a run the Worker never finished.

## Verify

- `npx tsx scripts/acceptance-report.ts --graded <dir>` exits 0 on a fixture run in both browsers.
- `npx vitest run scripts/a25-compare.test.ts scripts/acceptance-review.test.ts`.

## Needs a person

- A25, A32
