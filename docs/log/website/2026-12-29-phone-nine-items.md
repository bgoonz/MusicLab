# 29 December 2026: the phone items from the iPhone review (E12)

Branch `claude/phone-interface-nine-items-bf4833`. Parts: app, sandbox, worker (the worker carries the templates,
the builder's examples and the SDK reference). Bryan's answers are in [E12](../../human-tasks.md); the test on a real
phone is [C32](../../test-later.md#c32).

- **Templates:** a "Recently opened" strip on phones.
- **Community:** two cards across; the rating has its own line. Add to your tools: a second press while it saves
  no longer makes a second copy, and a failure is said on that card. A failed Unpublish no longer says "Couldn't
  publish"; a failed review delete is said.
- **Workshop:** the tool first, the prompt below. Below 1200 px the plan is in view while the first tool is built,
  folds when it is ready and opens again. On phones the description is one line and the buttons slide sideways.
- **Rhythm Reading:** the latest take stays open; earlier ones open from the figures row. It fits the 393 x 659
  page and keeps its height through a take, also at 360 px, where the summary leaves out the hit counts (they
  are in the figures row).
- **Timing words** (`lab.score.words`): "You got it" and a green circle inside the good window, the figure only
  outside it. In Rhythm Reading, Timing Trainer, Polyrhythm Trainer, Groove Pads, Trade Fours, Play It as Written.
- **Every tool:** a larger staff for writing key signatures on touch, sliders coloured up to the handle, disabled
  buttons that can still be read.

Left alone on Bryan's word: the planner stays open; answer buttons don't wait for Start. "Avg off" stays among
Rhythm Reading's figures: it measures a whole take, not a note.

Pictures: `scripts/shots/phoneui.shots.ts` (every scene at 360, 390 and 430, light and dark) and
`scripts/shots/row.mjs` (pictures side by side).
