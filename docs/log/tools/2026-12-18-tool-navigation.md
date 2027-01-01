# Previous and next tools, 18 December 2026

Live on the website in the [combined release](../releases/2026-12-18-orchestrator-release.md) `e6d658d6`.
The installed apps need a new build. No native build was submitted for this change.

- `3c0147d1`, merged in `969558a6`. Below the playable area, Previous tool and Next tool name their
  destinations. They wrap in the default order of Templates, Your tools or Community. With no other
  listed tool the buttons are disabled. A new page starts each tool with its own settings and practice timer.
- A firm, quick swipe left goes forward and right goes back. Start on open space away from screen edges,
  controls and horizontal scrollers. Swipes pause for dialogs, the settings panel, recording and full screen.
  The app sends an optional port with the tool's startup message. The frame reports a direction on a trusted
  touch and the app chooses the destination. Older versions on either side keep working.
- Standard checks passed. The full Playwright run on `969558a6` had 1,108 passes, 7 skips and 3 failures.
  The phone layout check now measures the new row and the gap before the practice hint (`f48db851`, all
  four first-practice tests passed). The marker test gives its setup seek a fresh request window after
  the speed changes (`46a33ff3`, 3/3). The speaker latency bench passed 2/2 alone without changes.
- Golden path 21/21. On the live site in muted Chromium at 390 × 844, swiping inside Standard Metronome
  opened Timing Trainer to the left and Theory Calculator to the right. Both buttons returned to the
  metronome. No physical device test.
