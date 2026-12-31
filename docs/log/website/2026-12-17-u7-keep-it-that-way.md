# 17 December 2026: U7 Keep it that way

Package U7 of the [intuitive app plan](../../archive/plans/tools-and-templates/intuitive-app.md#u7-keep-it-that-way-s-done-17-december), built by a Sonnet 5.5
session on branch `claude/amazing-satoshi-90da75`. Built and tested; waiting for the orchestrator's review (not merged, not
deployed).

`tests/e2e/usability.spec.ts` is the [measuring script](../../archive/usability-2026-12-17-evidence/README.md) as a
Playwright spec: 64 tests, about 50 seconds on two workers, headless and silent, no fixed sleeps.

- **One bright button.** 12 app pages (home, templates, community, pricing, settings, about, guides, feedback, new,
  tools, files, a 404) have at most one filled button. On every template page nothing around the tool is filled and the
  tool has at most one. Note keys, drum pads, metronome steps and chosen toggles don't count (the script counted them).
- **Start on the first screen** at 1280x800 and 375x812, all 26 templates.
- **Nothing moves on Start:** every control, the frame's top and height and the page's scroll, before and after the
  press, once the layout holds still for 12 frames. Moves under 4 px are rounding and a centred Play/Stop label.
- **Top edge:** the frame's top at most 120 px (desktop) and 160 px (phone); measured 90 and 135. Rhythm Reading, Play It
  as Written and Tab Riff Trainer sit at 201 and 229, so they get 215 and 245.

## Corrections to the script

- It guessed Start from its words. The spec uses the shared control, `lab-play-button button.lab-play`. U3 gave it no
  test id, so this is its element and class; changing it means changing the spec's `SHARED_START`. The 8 tools with a hand-written Start
  are named in `START_OF`, and 8 with nothing to start (or a Start that comes after choosing something: Note Reader's microphone, Song Studio and
  Score Player's song, Video Loop's video) are listed as `null` with the reason.
- It waited 2.8 s per page. The spec waits for the frame's controls, the page's `data-height-pending` and the layout.
- It ran against a dev server by absolute path; the spec runs with the other browser tests on their own servers.

## What the test found (not fixed here)

Listed in `MOVES_ON_START`; the test fails when a listed tool stops moving, so the list can only shrink:

| Tool | View | What moves on Start |
| --- | --- | --- |
| Chord-Change Minute | desktop | the chord row under Start drops 47 px |
| Tuner and Drone | desktop | the frame's top moves 38 px |
| Play It as Written | desktop | the frame's top moves 38 px |
| Looper Pedal | both | Record shifts the click control (210 px across on desktop, 100 px down on phone) |
| Sing-Back | both | desktop: Settings and its controls drop 256 px; phone: the frame grows 121 px |
| Timing Trainer (gap-click-ramp) | phone | the frame grows 172 px |

U3 stage B said every converted tool measured 0 px; these are the ones it did not reach or where something other than the
Start button's own row moves.

## Not done

- `docs/interaction-standard.md` still says "U7 turns the measuring script into that test": another session (stems
  paywall) holds that file. One line to change when it is free.
- `docs/status.md` not touched (the work is not in main yet).
