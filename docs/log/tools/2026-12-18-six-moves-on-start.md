# 18 December 2026: the six tools that moved on Start

Follow-up to [U7](../website/2026-12-17-u7-keep-it-that-way.md), by a Claude Opus 5.5 session (branch `claude/upbeat-noyce-4d7859`).
Live in the app at `1dee0dcc` (18 December, 17:56 UTC; golden path 21/21; the sandbox was unchanged). Checks passed on
`ab6b8b3d`; the full browser suite's six failures each passed alone (load flakes, two of them the latency bench).
`MOVES_ON_START` in `tests/e2e/usability.spec.ts` is now empty: every tool keeps still when Start is pressed, at
1280x800 and 375x812.

| Tool | View | Before | After | How |
|---|---|---|---|---|
| Chord-Change Minute | desktop | chord row down 47 px, Time select 265 px left | still | "Stop to change these." has its own cell beside the two choices from the start, unseen until Start |
| Tuner and Drone | desktop | frame top down 38 px | still | the app's tool bar (below) |
| Play It as Written | desktop | frame top down 38 px | still | the app's tool bar |
| Looper Pedal | desktop, phone | Click 210 px right; phone: lengths row down 100 px | still | Play, Stop, Undo, Redo keep their places unseen before the first recording |
| Sing-Back | desktop, phone | Settings down 256 px; phone: frame +121 px | still | an unseen note card and the pitch trace hold their room; the level line starts hidden |
| Timing Trainer | phone | frame +172 px | still | the result's room is kept from the start and shows an empty chart until a result |

- **The tool bar** (`apps/web/src/sandbox/ToolFrame.module.css`): above 520 px it wrapped to a second row when the
  listening or recording sign appeared. It now stays one row; the sign's words shrink first (cut, then gone, still read
  out), then the tool's name. Checked at 1280, 1024, 820, 700 and 600 px: one row, no overflow. Edited with Song Studio
  3's agreement (it held the file's claim).
- **Sing-Back's level line** was shown in the HTML and hidden by the script; the app grows the frame at once but shrinks
  it a moment later, so the frame opened 39 px taller and shrank (only visible once the bar stopped wrapping).
- **Timing Trainer, U7 versus D3** (orchestrator, 18 December): template quality pass 3 (D3) had removed an empty band
  under the pad on phones by keeping the result's room only from the first Play, which U7 counts as the frame growing.
  The room is now kept from the start and shows an empty chart with "Your timing through the silent bars shows here."
  `merge-gap-click-ramp.spec.ts` checks the new behaviour.
- Behaviour and sound are unchanged.

Not done: Sing-Back on a desktop still moves Settings on Next (the written answer shows after each try and hides on
Next). Not a Start move; not in the spec.
