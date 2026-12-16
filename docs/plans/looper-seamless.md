# Looper: a loop that comes round perfectly, in every mode (11 December 2026)

Status: **Parts A and B are live.** Part A merged at `4cee9d7f` (live at `69a11010`). Part B merged at `73d0fd9f` (live at `2a3f1b14`). What was built, and what was left out on purpose, is in [the archive](../archive/archive-looper-seamless.md). The results are in [looper-flow.md, round 4](../features/looper-flow.md#round-4-11-december-branch-claudelooper-seamless-9011e1).

Part C is Bryan's phone check ([C11](../human-tasks.md#c11)).

## Part C. Checks only a phone can make (for Bryan, after the TestFlight build)

Nothing here is built by the executor. They go to [human-tasks.md](../human-tasks.md) as one item.

1. **The complaint itself:** With a click, 2 bars, 90 BPM. Strum from the count-in to past the end. Play:
   no pause and no tick at the restart.
2. **Free:** play a phrase, wait a second, press. Play: it comes round straight after the last note rings.
3. **Free, "As soon as I press Record":** press, wait, play, press. The quiet at both ends is gone.
4. **Overdub ended by a press** (Overdub length: "Until I press again"): no tick each pass.
5. **No count-in** (Advanced): the first note of the loop and of an overdub are there, or the line says the
   microphone opened late.
6. **Speaker, then wired headphones, then AirPods:** one overdub each. Does it sit in time? With AirPods,
   does the line show (it may not on an iPhone)?
7. **The loop's volume while overdubbing on the speaker:** does it drop when recording starts? (iOS halves
   the volume while the microphone is open; if it bothers you, the next step is a native audio-session
   change in the app, not in this plan.)
8. **The screen** stays on for 2 minutes while a loop plays with the click off.
