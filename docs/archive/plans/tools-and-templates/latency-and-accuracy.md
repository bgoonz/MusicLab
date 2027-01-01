> Archived 16 December 2026. Merged at `d7e16916` and live. What is still open is in [the plan](latency-and-accuracy.md). This file is the finished part, not a task list.

# Latency and accuracy

**Status, 16 December 2026:** merged at `d7e16916` and live. Bryan's AirPods check is still [C19](../../../human-tasks.md#c19). What is still open is in [the plan](latency-and-accuracy.md).

This is package D2 and "special" item 2 of [professionalization pass 3](../../../plans/product/professionalization-pass-3.md), fixing
its finding T-12.

## The problem

Every speaker and pair of headphones plays sound a little late. A phone's speaker or wired headphones are late by
tens of milliseconds; Bluetooth headphones often by 150 to 250 ms. The clock didn't allow for it:

- Beat lights fired at the time the click was scheduled, so on Bluetooth the light led the click.
- Tap times were read back by the browser's reported output latency. Safari reports none, and our own code never
  read Chrome's either (see "What the bench found"). A musician in time on AirPods was told they were 200 ms late.
- Only the microphone had a measurement, and it needs speakers.

## What was built

**One measurement per output, made by tapping along.** The musician hears 12 clicks, listens to the first four and
taps the other eight. The middle (median) tap-minus-click is that output's offset. It needs no figure from the
browser, so it works in Safari. It includes the tapper's own habit (people tap slightly early), on purpose: the
aim is that a steady tap reads as on time.

| Piece                                                                                                                     | Where                                                           |
| ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| The maths: `analyzeTapCalibration`, `tapSchedule`, strictness scale. Reuses `analyzeCalibration`, the microphone's maths. | `packages/sdk/src/input/calibration.ts`                         |
| `lab.timing`: the offset in use, `begin()` and `measure()`, the output's kind                                             | `packages/sdk/src/timing.ts`                                    |
| The clock: `info.ui()` runs at beat time + offset; `inputTime()` is the audio clock − offset                              | `packages/sdk/src/clock.ts`                                     |
| Microphone times with headphones: also take off the output delay the browser didn't allow for                             | `packages/sdk/src/input/mic.ts`                                 |
| The dialog, and `<lab-timing>` (status line, Measure, optional "How strict")                                              | `packages/sdk/src/ui/timing-dialog.ts`, `ui/elements/timing.ts` |
| One stored offset per output device, and telling outputs apart                                                            | `apps/web/src/services/output-device.ts`                        |
| Notices under a timing tool: output changed, measure, "what are you listening on?"                                        | `apps/web/src/sandbox/OutputTiming.tsx`                         |
| Settings › Timing measurements: the list, with Forget                                                                     | `apps/web/src/app/OutputTimings.tsx`                            |
| The public page                                                                                                           | `apps/web/src/accuracy/`, at `/accuracy`                        |

**Before it is measured** the offset is the browser's own `outputLatency`, else the iPhone app's figure for the
audio route (from iOS), else `baseLatency`, else 0. That is a starting guess only; a measurement replaces it.

**Telling outputs apart.**

- The iPhone app asks iOS for the audio route: the kind for certain. The device's name needs a build with the new
  `outputNames` line in `AudioSessionPlugin.swift` (36 or later); until then all Bluetooth devices share one slot.
- Chrome, Edge and Firefox name the default output once the page may see device names (after the microphone has
  been allowed). The kind is read from the name; where the name doesn't say, the musician's choice is kept.
- Safari, and any browser before that permission, names nothing. The dialog asks "Listening on: speaker, wired,
  Bluetooth", one slot each. When devices change, the bar under the tool asks what they are listening on now, and
  a quiet line says when a headphone measurement is in use.

**A device's name never reaches a tool.** It is often a person's name and a tool is someone else's code. Tools
get the kind and the numbers.

**Tools.** `<lab-timing>` is in the Advanced settings of the Timing Trainer (Silent bars), Trade Fours, Rhythm
Reading, Polyrhythm Trainer, Groove Pads and Play It as Written. Every other tool gets the corrected beat lights
and `inputTime()` without a change, the metronome's flash included. The `<lab-sheet>` cursor now follows what is
heard.

**Strictness** (lenient ×1.5, moderate ×1, strict ×0.6) is in Trade Fours, Rhythm Reading and Polyrhythm Trainer.
It scales the "good" and "ok" windows only, never which tap pairs with which note, and Moderate is exactly the
old windows. Skipped, because there is no good/ok window to scale:

- Timing Trainer, Silent bars: reports drift in ms and rushing or dragging.
- Groove Pads: reports average drift in ms.
- Play It as Written, Tunes: its window is half a beat and also lines notes up.
- Play It as Written, Wait for me: could take it; left out because the merged template routes its settings per
  mode. A small follow-up.

## Compatibility with iPhone 1.0 (29)

New protocol pieces only: `output` on init, input events `output` and `timing-measure`, and the sandbox message
`output-offset`. Nothing existing changed. The 1.0 app sends no `output` and drops `output-offset`, so there a tool
starts from the browser's figure and a measurement lasts until the tool is closed. `app-1.0.test.ts` lists the new
message. The Worker and the Firestore rules are untouched.

**Fails soft.** A measurement that fails, is cancelled or can't start changes nothing. A throwing offset never
reaches the scheduler.

## Proof on the listening bench

`tests/e2e/listening-latency.spec.ts` ([listening bench](../../../features/tools/listening-bench.md#latency-bench)) runs the
Timing Trainer in muted headless Chromium with a simulated listener who hears each click a fixed time late and
taps then, inside the tool's frame. It measures with the tool's own Measure button, plays again, and reloads.

**Tolerance the test enforces:** measured offset within 10 ms of the true delay from exact taps and 20 ms from
taps scattered ±15 ms; after measuring, tap error median ≤ 10 ms and 95th ≤ 20 ms; beat light within 20 ms
(median) and 35 ms (95th) of the heard click, with no drift beyond 2 ms a minute plus three standard errors.
`tests/bench/latency-analysis.test.ts` plants a 180 ms lead and a 5 ms a minute drift and checks both fail.

Results, 16 December, 60-second runs (ms; + is late):

| Output (simulated delay) | Tap error before | Measured, exact taps | Measured, uneven taps | Tap error after, median / 95th | Light error after, median / 95th |
| ------------------------ | ---------------: | -------------------: | --------------------: | -----------------------------: | -------------------------------: |
| Speaker (30)             |            +16.7 |                   32 |                    41 |                      1.3 / 2.7 |                       8.0 / 11.3 |
| Wired (12)               |             −2.0 |                   15 |                    15 |                      1.7 / 3.0 |                       9.3 / 13.3 |
| Bluetooth (150)          |           +136.7 |                  152 |                   161 |                      1.3 / 2.7 |                       4.7 / 14.7 |
| Bluetooth (200)          |           +186.7 |                  203 |                   201 |                      1.7 / 3.0 |                       9.3 / 14.0 |
| Bluetooth (250)          |           +236.7 |                  253 |                   251 |                      1.0 / 3.0 |                       4.0 / 16.0 |

The full table, the tuner's cents by register and every caveat are in
`apps/web/src/accuracy/accuracy-data.json`, written by `npm run accuracy:data` from the bench's own output, and
shown at `/accuracy`. `accuracy-data.test.ts` fails if the published file contradicts the stated tolerance.

### What the bench found

- **The SDK never read the browser's `outputLatency`.** Tone's context is a wrapper without it, so the old code
  always fell back to `baseLatency` (5 ms where Chrome reported 16). Fixed: `browserOutputLatency()` reads the
  browser's own context.
- **A chosen kind was dropped** for an output the browser names without saying what it is. Fixed.
- **A press right after Advanced opens can be lost** (two of ten in the bench): the frame is still growing. This
  is the known gotcha for every button, not this feature. A second press works.
- **The drift figure at 60 seconds is the screen's refresh sliding against the audio clock**, not something that
  builds up. A run of five minutes or more is needed to test 2 ms a minute on its own.

## Limits, stated plainly

- The outputs are simulated. No real speaker, headphones, Safari or phone was measured; that is
  [C19](../../../human-tasks.md#c19).
- Real Bluetooth delay differs between devices and can change during a session. One measurement can't follow that.
- One number serves the beat lights and the taps. It includes the tapper's habit of tapping early, so lights can
  sit a few tens of ms off the true delay. Under about 40 ms most people can't see that.
- A beat light can only change on a screen refresh: up to about 17 ms late at 60 Hz.
- Delays over about 440 ms can't be measured (the dialog says "not enough taps").
- With headphones, microphone timing leans on the tap measurement plus the microphone's own, which was measured
  on speakers. Expect it to be less exact than taps. Not checked on a real device.
- In Safari on the web the app can't see which output is in use, so it asks. If someone changes headphones and
  answers "No change", the old offset stays until they measure again.
- The Looper lines its recordings up with its own code and is not changed by this.
- An exported (standalone) tool keeps a measurement only until it is closed.

## Checks run

`tsc -b`, lint, the full root vitest (2,712 passed), the Worker tests (286), and 154 e2e tests across the timing,
rhythm, bench, score, settings, about, public and iPhone specs. One, `polyrhythm-clap.spec.ts`, failed about one
run in eight: its first click after opening Advanced landed while the frame was growing (Advanced is taller now).
It retries that click, as the handoff's testing note says to, and then passed 16 times in a row.
`npm run test:app` was not run: routing and the native build are unchanged.

## What ships

Sandbox and Worker (the SDK and `REFERENCE.md`), then the app. The Swift line needs the next TestFlight build.

## Left for later

- Strictness in Play It as Written's Wait for me.
- A real-device row on the accuracy page once C19 and a few more phones are measured.
- Remembering a measurement in exported tools.
