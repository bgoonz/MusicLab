---
status: active
updated: 2026-12-17T21:30:00Z
session: U3 stage B (tools onto shared parts)
branch: claude/angry-wright-67f824
worktree: .claude/worktrees/angry-wright-67f824
---

# U3 stage B: every tool onto the shared parts

## Goal

Move the templates onto the stage A parts ([plan](../plans/intuitive-app.md#u3-shared-tool-parts-then-every-tool-l-two-stages))
until `templates/interaction-standard.test.ts`'s EXCEPTIONS list holds only named cases. Loop a Passage waits for Song Studio 2.

## Next

Full suite was running on 992e43b3 (log: /private/tmp/claude-501/s/142417085577/scratchpad/e2e-b2.log; rerun if gone). Rerun failures alone, then review `git diff main...`,
merge, `npm run checks`, rollback row, deploy `sandbox,worker,app` (SDK CSS, REFERENCE and the builder example,
templates).

## Done

- Parts build at once on connect (downloaded tool files run the tool's script before DOMContentLoaded).
- Layer 1: every "Advanced" section is `<lab-settings-section>` named Settings (19 templates; Looper and Vocal
  Warm-Ups by hand). An empty one (its card in the phone panel) takes no room (SDK CSS).
- Layer 2: answers say "Correct" / "Not quite. It's X." through `lab.answer`.
- Layer 3: Ear Trainer (4 modes), Sing Back and Play It as Written (both modes) use `<lab-play-button kind="start">`
  with Next as its own button; Start moves 0 px (was 46/64 px). Start is on the first desktop screen in Fretboard
  Shapes (interval ticks into Settings), Theory Calculator and Play It as Written.
- EXCEPTIONS: only named cases (modes with one Start each, a second listening control, the Looper pedal, Loop a Passage).
- Versions raised once on the 22 changed templates; README, interaction standard, REFERENCE say Settings; the AI
  builder's Ear Trainer example uses the parts (browser test in templates.spec).

## Tried

- `<lab-mode-switch>` / `<lab-progress-row>` in the merged tools: not done. The merge harness moves and clones its
  switch and keeps its own pressed state; the score rows' ids are used by the tools and many specs. Both already
  draw the same `.lab-segmented` / `.lab-stats` as the parts, so nothing visible changes. Left for a later pass.

## Files

- templates/ (not video-loop-practice.html), packages/sdk/src/ui/parts/, packages/sdk/REFERENCE.md,
  packages/generator/examples/interval-ear.html, the e2e specs of the tools changed.

## Leave alone

- templates/video-loop-practice.html and song-studio.html (Song Studio 2 session).

## Needs a person

- none

## Verify

- `npx vitest run templates packages/sdk packages/generator`; the full Playwright suite.
