> Archived 16 December 2026. Parts A and B are live (Part A `4cee9d7f`, Part B `73d0fd9f`). What is still open is [Part C](looper-seamless.md). This file is the finished part, not a task list.

# Looper: a loop that comes round perfectly, in every mode (11 December 2026)

Status: **Parts A and B are live.** Part A merged at `4cee9d7f` (live at `69a11010`, TestFlight 1.0 (31)). Part B merged at `73d0fd9f` and went live at `2a3f1b14`. What changed is under A2, A3, A4, A5 and B3; the results are in [looper-flow.md, round 4](../../../features/tools/looper-flow.md#round-4-11-december-branch-claudelooper-seamless-9011e1). Part C, the phone checks, is [the plan](looper-seamless.md) and [C11](../../../human-tasks.md#c11).

Bryan, 11 December: the recorded loop "pauses awkwardly at the end before it restarts", even when he plays
straight through. "When the loop is recorded, we should trim the relative silence on either side of the
recording" so it plays "pretty much continuous". Then: every mode (with a click, free, by sound; speaker and
headphones; phone and web) "must be perfect", and the plan should cover what is annoying to use, not only
bugs.

## What was found

Playback is not the problem. Each layer is a looping `AudioBufferSourceNode`, started at one context time,
so the restart is exact to the sample. A pause can only come from **silence inside the recorded loop**.

| #   | What you notice                                                         | Cause                                                                                                                                                                                                    | Measured?                                                                                                                                                                                                 |
| --- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A pause before the restart on a bar loop, even playing straight through | The "trim" from 10 December (`gateSilence`) takes the take's quietest tenth as the room's noise. When you never stop, that tenth is music, so the ring of the last strum counts as silence and is muted. | **Yes.** Strums that never stop, 2 bars: **0.35 s muted** at 90 BPM (notes dying away 20 dB per beat), 0.59 s at 60 BPM, 0.09–0.23 s in the other cases. Nothing muted when notes die away 12 dB or less. |
| 2   | A pause at the end of a free loop                                       | The loop runs to your press. The time between your last note and the press stays in the loop. Trim only mutes; it never shortens.                                                                        | Read from the code.                                                                                                                                                                                       |
| 3   | The first note missing, or a hole at the start (no count-in)            | The loop's start time is fixed first and the microphone is opened after. Whatever is played before the microphone delivers is lost.                                                                      | Read from the code. Not timed on a phone.                                                                                                                                                                 |
| 4   | A tick at the restart when you play through it                          | No crossfade at the seam.                                                                                                                                                                                | Read from the code.                                                                                                                                                                                       |
| 5   | A tick every pass after an overdub ended by a press                     | The layer is cut dead at the press: no fade.                                                                                                                                                             | Read from the code.                                                                                                                                                                                       |

Not measured: anything on a real phone, and the browser test `tests/e2e/looper-seam.spec.ts` (written, never
run: the heavy lock was busy).

Research on other loopers (a Sonnet subagent; most numbers were from its memory, not read, so they are
starting points only): hardware loopers fade 2–10 ms at the seam; none trims a free loop by itself; Loopy
starts on a level threshold; iOS halves the output volume while the microphone is open
([WebKit 236219](https://bugs.webkit.org/show_bug.cgi?id=236219), still open); Bluetooth headphones add
0.15–0.25 s that no web page can see.

## Rules every task keeps

1. **A bar loop never changes length.** Its length is bars × beats × 60 ÷ BPM, to the frame. Only free loops
   with no tempo may get shorter.
2. **Overdubs stay lined up.** Nothing moves a take inside the loop.
3. **Every clean-up fails soft.** When it isn't sure, the take stays as recorded.
4. **Tests are silent** (`tests/mute.ts`) and heavy runs go through `scripts/heavy.sh` on
   `E2E_APP_PORT=6073 E2E_SANDBOX_PORT=6074`.
5. **No new meters or mixing controls on the main screen** (they live in settings).
6. **Protocol changes are optional fields only.** The iPhone build carries its own copy of the template and
   SDK, so an old tool must keep working with a new app and the other way round.
7. `templates/looper.html` goes from version 5 to **6**, once, in the first task that touches it.

## Where the code is

- Engine: `apps/web/src/sandbox/looper.ts` (`LooperHost`: `record`, `finish`, `#closeFree`, `#capture`,
  `#progress`, `#keepLayer`, `#clean`).
- Clean-up: `apps/web/src/sandbox/looper-dsp.ts` (`levels`, `playingSpan`, `gateSilence`, `cleanTake`).
- Requests and state: `packages/protocol/src/looper.ts`. SDK: `packages/sdk/src/looper.ts`, and
  `packages/sdk/REFERENCE.md` when the API changes.
- The pedal: `templates/looper.html`. How it should behave: [looper-flow.md](../../../features/tools/looper-flow.md).
- Tests: `looper.test.ts` and `looper-dsp.test.ts` beside the engine (a fake audio clock at 1,000 frames a
  second); `tests/e2e/looper*.spec.ts`.

---

## Part A. The seam (do these first; they are Bryan's complaint)

### A1. Trim never mutes music

- **You notice:** the pause at the end of a bar loop is gone.
- **Change:** in `playingSpan` (`looper-dsp.ts`), a 10 ms window is silence only when it is **both** within
  12 dB of the floor **and** at least 30 dB under the loudest window:
  `threshold = Math.max(1e-4, Math.min(floor * 4, peak * 0.03))` (today it is
  `Math.max(floor * 4, peak * 0.02, 1e-4)`). Keep the `peak < floor * 6` early return. Update the two
  comments that describe the rule.
- **Test** (`looper-dsp.test.ts`, fails today): build strums that never stop, 48 kHz, 2 bars, a 196 Hz tone
  at 0.4 restarting on every beat with a 2 ms attack and dying away D dB by the next beat, plus noise at
  0.002. For D = 6, 12, 20, 30 at 60, 90 and 120 BPM, `gateSilence` returns null or mutes nothing (today:
  0.35 s at D = 20, 90 BPM). For D = 40, whatever it mutes had a window level under 3% of the loudest.
  The existing tests (noise before and after one note is silenced; all noise is left) still pass.
- **Done when:** those pass, and the table's 0.35 s reads 0.
- **Done, 11 December:** this test's take (seeded noise) measured 0.39 s muted at 90 BPM, 20 dB a beat, and
  0.63 s at 60 BPM, before; 0 after, in every case up to 30 dB a beat. At 40 dB a beat it still mutes
  0.07–0.14 s, all under 3% of the loudest window.

### A2. A crossfade at the seam, and soft edges on every take

- **You notice:** no tick at the restart, and no tick from an overdub you ended with a press.
- **Change** (`looper.ts`): one rule, applied as samples arrive in `#capture`. With `F` = 12 ms of frames
  (`SEAM_S = 0.012`):
  - samples in the first `F` frames after `startFrame` are multiplied by `sin(x · π/2)`, x from 0 to 1;
  - recording carries on for `F` frames after `endFrame`; those samples are multiplied by `cos(x · π/2)` and
    **added** at their place in the loop (`mod(heard − anchorFrame, length)`);
  - `#progress` keeps the layer once `heardUpTo >= endFrame + F` (the 1.5 s time-out stays).
    For a take that fills the loop this is an equal-power crossfade of the end into the start. For a take cut
    short it is a fade in and a fade out.
  - Free loops keep raw samples in `recording.free` until they close. In `#closeFree`: fade the first `F`
    frames of the copied data in; add `free[n … n+F)` faded out onto the start for the frames already
    captured; `#capture` does the rest as they arrive. Count no frame twice.
  - A layer begun on the first note (`startOn: "sound"`) gets **no** fade in: it starts from the room's
    quiet 30 ms before the note, and a fade would soften the attack.
  - Make-up gain: the faded samples go through the same `boost` as the rest.
- **Tests** (`looper.test.ts`, the first fails today):
  1. Signal `sin(2π · frame / 37)` (it doesn't fit the loop a whole number of times). Record one bar at
     120 BPM. The jump from the loop's last sample to its first is no bigger than 1.5× the largest step
     between neighbours inside the loop. Samples from `F` to the end equal the signal exactly.
  2. An overdub finished by `finish()` half way: its first and last kept samples are under 5% of the
     signal's level, and the layer is silent outside the take.
  3. A two-pass overdub: the middle of the loop holds exactly twice the signal (the fades touch only the
     ends).
- **Done when:** the three pass and every existing `looper.test.ts` test still passes (some expect exact
  first samples: update those to start after `F`, and say so in the commit).
- **Found while building (11 December):**
  - The fade out runs x from 1/F to 1 (the fade in from 0), so a take cut short ends on an exact zero. At
    48 kHz the two differ by 0.3%.
  - A signal that is the same at the loop's end and its start (a held, in-phase tone; the loop's own echo
    in an overdub on the speaker) adds up to 2.5 dB louder for those 12 ms: an equal-power crossfade is
    right for playing, which differs from one pass to the next. Make-up gain still caps the layer's peak.
  - The echo clean-up (`cancelBleed`) fits the take as kept, seam included, so in an overdub's first
    12 ms a little of the loop's echo is left (in the host test: 15 dB under the take, where the rest is
    60 dB under). Left as it is: undoing the seam for the clean-up would mean keeping raw copies of both
    ends through the worker, for 12 ms of the loop's own sound, in time with the loop.
  - The first time a loop comes round, the layer's preview is playing (started before the layer's end, so
    before the fade out was heard): that one restart has the 12 ms fade in without the end crossfaded
    onto it. The kept layer takes over about 0.1 s later.

### A3. A free loop ends where the playing ends

- **You notice:** on Free, press when you like after your last note: the loop still comes round straight
  after the note rings out. On "As soon as I press Record", the quiet before your first note goes too.
- **Change** (`looper.ts`, `finish()` → `#closeFree`), only when `recording.trim` is on **and** the length
  isn't rounded (quantize is "none", or there is no tempo):
  - run `playingSpan(captured, rate, { preroll: 0.03, tail: 0.15 })` on what has been captured;
  - **end:** if the span ends more than 0.1 s before the press, the loop ends at the span's end;
  - **start** (only when the layer began at the press, not on sound): if the span starts after frame 0,
    drop the frames before it and move `startFrame` and `anchorFrame` on by the same amount;
  - never shorter than `LOOPER_LIMITS.minSeconds`; when `playingSpan` is null, change nothing.
  - Set `layer.trimmed = true` when anything was cut.
    A loop rounded to beats or bars is never shortened (rule 1).
- **Template:** the setting's label becomes "Trim the quiet at either end of a take" with the note "(a free
  loop gets shorter; a loop in bars keeps its length)". After a trimmed free loop the message reads
  "Loop recorded. The quiet at the ends was trimmed."
- **Know this:** a rest you meant to keep at the end of a free loop is cut too. That is what was asked for;
  the switch under Advanced turns it off, and With a click keeps every rest.
- **Tests** (`looper.test.ts`, fail today): a signal that is loud for 1.5 s then quiet; `finish()` at 2.4 s
  → the loop is 1.65 s long, give or take 0.03 s (today 2.4 s). The same with `trim: false` → 2.4 s. A loud
  signal all the way to the press → the length is the press, as today. A layer begun at the press with
  0.5 s of quiet first → the loop starts within 0.04 s of the first loud sample.

### A4. The loop starts when the microphone is really listening

- **You notice:** with no count-in, the first note isn't lost.
- **Change:**
  - `looper.ts`: note the first heard frame the microphone delivers (`frame − delayFrames` of the first
    block). For a **first layer with no `startAt` and not on sound**, if that frame is after `startFrame`,
    move `startFrame`, `anchorFrame` and (for bars) `endFrame` to it.
  - For a take whose start was given (clock or loop top) and whose first heard frame is more than 20 ms
    late: keep its place, and add `lateSeconds` to the layer's summary in `finished` (an optional number in
    `LooperLayerSchema`).
  - `templates/looper.html`: an overdub with no count-in leads by 0.6 s, not 0.15 s (`armOverdub`,
    `const lead = …`). When `finished.lateSeconds` is set, the message reads "The microphone took N s to
    open, so the start of that layer is missing. Count in one bar avoids it."
- **Tests:** in `looper.test.ts`, wrap the fake `openMic` so it opens 300 ms after `record()` returns. A
  first layer of one bar, no `startAt`: its first 20 ms isn't silent (today 300 ms is). An overdub at a
  given time 100 ms ahead: `finished.lateSeconds` is about 0.2 and the layer keeps its place.
- **Found while building (11 December):** the template's ring for the first layer was drawn from the start
  `record()` returned, so a moved start would have filled it early: it now follows `state.recording.endsAt`.
  An overdub missing its start still has its own end crossfaded over the first 12 ms of the gap (A2).

### A5. Prove it in a browser

- `tests/e2e/looper-seam.spec.ts` exists but has **never run**. Its fake microphone plays strums that never
  stop. Make it pass after A1–A4 and check it fails on `main` (run it once on a detached checkout of
  `b89f01d1`, or revert A1 locally). It asserts: a 1-bar loop and a free loop closed by a press have under
  0.03 s of dead silence at the ends.
- Then run `looper*.spec.ts`, `clock-start-webkit.spec.ts` and the listening clock bench.
  `looper-overdub.spec.ts:154` ("Play carries on") is a known flake: rerun it alone before calling it broken.
- **Run, 11 December:** both pass (gap 0 s; the waveform has 120 buckets, 44 ms each on the 2-bar loop).
  With A1 reverted locally, the 2-bar loop fails (0.044 s of dead silence at its end, one bucket); the free
  loop passes either way, because the fake strums run right up to the press. Full vitest 2,445 passed,
  Worker 286, `looper*`, `clock-start-webkit` and the short clock bench 53 of 54: the one failure was
  `looper-overdub.spec.ts:154`, which fails 2 of 8 alone both on this branch and with the base's Looper
  files swapped in (a second Play press cancels the clock's start: "The count-in was cancelled.").

---

## Part B. The press (how it feels on a phone)

### B1. A press counts from the moment the finger lands

- **You notice:** ending a free loop or an overdub lands where you pressed, not a moment after.
- **Why:** the pedal acts on `click`, which fires when the finger lifts, and the app stamps the end when
  the message reaches it. On a busy phone that is 50–150 ms after the touch.
- **Change:**
  - protocol: `finish` gains optional `at` (wall-clock ms). Host: `finish()` uses `at` when it is within
    the last 500 ms, else now. SDK: `finish({ at })` with `at` on the audio clock (as `record`), and
    `pedal()` passes it through. Add it to `REFERENCE.md`.
  - template: the pedal listens for `pointerdown` as well. When the state is recording or overdubbing,
    `pointerdown` finishes at once with `at` = that event's time, and the `click` that follows is ignored.
    **Starting** a recording stays on `click`: the browser only allows the microphone from a finished
    press. Space and Enter pass their key-down time the same way.
- **Tests:** host: `finish` with `at` 120 ms ago ends the loop 120 ms earlier than without. e2e
  (`looper-bug-hunt.spec.ts` style): `pointerdown` on the pedal while recording closes the loop before
  `pointerup`.

### B2. The pedal says what just happened, in one line

Each line appears under the pedal (`#message`) and never stops the music:

| When                                                 | Line                                                                                                    |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| A free loop was trimmed (A3)                         | "Loop recorded. The quiet at the ends was trimmed."                                                     |
| The microphone opened late (A4)                      | "The microphone took 0.4 s to open, so the start of that layer is missing. Count in one bar avoids it." |
| A take was all quiet (its peak under 0.005)          | "That layer is almost silent. Check the input under Input, then Undo and try again."                    |
| A take hit full level (its raw peak at 0.98 or more) | "That layer was too loud and may sound rough. Move back from the microphone or turn the input down."    |

The last two need the raw peak in the layer's summary: optional `inputPeak` in `LooperLayerSchema`, set in
`#keepLayer` before make-up gain. Tests: one host test per line's flag, one e2e for the silent take.

### B3. Timing on this device, where you can see it

- **You notice:** under Advanced, one line: "Overdub timing: measured, 38 ms" or "Overdub timing: not
  measured on this device", with a **Measure** button.
- **Change (template only):** read `lab.mic.latency`; the button calls `lab.mic.calibrate()` (8 clicks from
  the speaker, about 7 s) and shows its message. Disabled while anything records or plays. If `lab.mic`
  needs a permission the Looper doesn't have, add it to the manifest and say so in the commit. A note beside
  it: "Measure on the speaker, not with headphones."
- **Test:** e2e: the line shows, and pressing Measure changes it (the fake microphone may answer "not
  heard"; either answer passes).
- **Found while building (11 December):** `lab.mic.calibrate()` needs `"microphone"`, so the manifest asks
  for `["record", "microphone"]`. With it the app draws its own mic-timing strip under the tool; it stays
  hidden unless `lab.mic` listens (the Looper never starts it) or a measurement runs. `lab.mic.latency`
  reads without the permission.

### B4. Wireless headphones: say it once

- **You notice:** with AirPods or other Bluetooth headphones, a line before the first overdub: "Wireless
  headphones add a delay the app can't see, so overdubs can land late. Wired headphones or the speaker stay
  in time."
- **Change:** `apps/web/src/services/output-route.ts` already reads the output's name. Add an optional
  `wireless: boolean` to the looper state beside `route` (true when the name matches
  `/airpods|bluetooth|buds|wireless/i`). The template shows the line once per visit, when `wireless` is
  true and an overdub is armed. Where the name can't be read (iPhone Safari), nothing shows.
- **Test:** unit test for the name match; host test that `wireless` reaches the state.

---

## Part C. Checks only a phone can make (for Bryan, after the TestFlight build)

Nothing here is built by the executor. They go to [human-tasks.md](../../../human-tasks.md) as one item.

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

## Left out on purpose

- **Guessing a free loop's tempo** and snapping its length to it. It can be wrong in ways that sound worse
  than a late press. By sound with "Round to whole bars" already covers playing to a tempo.
- **Keeping the microphone open between takes** so it is always ready. It would keep the iPhone in its
  quieter play-and-record mode and its microphone light on. A4 handles the late start instead.
- **Moving a take to fix timing by itself** from the loop's echo in it. Promising (the echo shows how late
  a take sits), but it needs real phone recordings first: "Save the last overdub for checking" gives them.
- **A native audio-session change** for the volume drop (check 7 decides whether it is worth it).

## For the session that executes this

Parts A and B are done. This section is the record of how they were built.

1. Read `CLAUDE.md`, [session-handoff.md](../../../../HANDOFF.md), [rules.md](../../../rules.md) and
   [looper-flow.md](../../../features/tools/looper-flow.md). The In flight line for this branch is already there: make
   it yours.
2. Do A1 → A5, then B1 → B4, in order. One commit per task, staged by name, with its tests. After each:
   `npm run typecheck`, `npm run lint`, and that task's vitest files. Full vitest and the Looper browser
   tests after A5 and at the end.
3. A1 and the B2 wording are mechanical: a cheaper subagent (Sonnet) can do them, one at a time. A2–A4 and
   B1 need care with frames and are yours.
4. Add a section to [looper-flow.md](../../../features/tools/looper-flow.md) ("Round 4, 11 December") with what
   changed and the before/after numbers, and add Part C to `human-tasks.md`.
5. Do not merge, push or deploy. Report to the orchestrator ("Main chat task orchestrator") when A is done
   and when all is done: commits, before/after numbers, what wasn't checked.
