> Finished 16 December 2026. Moved from `docs/plans/`. Merged at `9b9b02f9` and live in the app (`bfd14b52`). Not a task list.

# First use of the 25 practice templates

**Status, 16 December 2026:** live. Merged at `9b9b02f9` and shipped with the combined release. The live app (`bfd14b52`) contains it.

16 December 2026 · Codex · `codex/template-first-use`

Bryan asked for clearer first actions and more useful examples. This pass covers the app around the tools. Template polish and template quality shipped on their own.

## Findings and changes

| What got in the way | What changed |
| --- | --- |
| A musician had to expand How to practice to learn the first action. On phones the description and customization buttons came before it. | All 25 tools now show a short cue in the folded heading. It sits above the exercise on desktop and immediately below it on mobile web. The native app keeps it in About this tool. Saved and community tools retain their own instructions. |
| On the laptop capture of Play It as Written, the Start button fell below the 890 px viewport. | Desktop actions share the title row when space permits. Start and Hear it both fit in the updated 1280 × 890 capture. |
| Several exercises assumed too much or contradicted the controls. The metronome opened its lesson with 7/8 at 200 BPM, and Chord-Change Minute described counting only the change to G. | Rewrote all 25 Try this exercises. The metronome starts the example in 4/4 at 70 BPM. Both directions count in the chord drill. Rhythm Reading switches its cue to Start the take when the picker supplies music. |
| The phone menu clipped “The tool's own”. An example in Paste tab looked usable but was only a placeholder. | Examples… opens two short exercises per passage tool. Built-in returns to the tool's material. Use example tab fills the empty editor without replacing typed tab. |

The six new passages are optional, at 64–70 BPM. Low E and Bass walk practice single-string fretting. C steps and Thirds practice reading a melody. Eighths and Offbeats move from steady beats to subdivisions and syncopation. The choice is remembered on this device. The examples never create library records. Existing default repertoire and saved settings are unchanged.

## What was checked

- First version `9b644447` passed typecheck, lint, 2,665 unit tests (39 skipped), 287 Worker tests and 32 browser checks on its original base. The desktop and WebKit phone captures are in `.claude/worktrees/template-first-use/.cache/first/`.
- After syncing with main and tightening the layout, typecheck and lint passed. A Chromium sweep checked the folded hint at 1280 px and opened the instructions at 375 px on all 25 public pages. No horizontal overflow. The updated desktop captures passed inspection. No physical phone or listening check.
- Bryan asked to merge for handoff. The combined release then shipped this with the rest of main (live app `bfd14b52`).
- Hints describe the starting exercise and cannot see a mode change inside the frame. Tab Riff Trainer still prefers a linked riff; `e31f2e01` offers the selected passage beside it.
