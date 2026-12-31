---
name: web-audio
description: >-
  Practice Lab's rules for sound, timing and microphone code (lab.sound, lab.clock, Tone.js, Web Audio,
  AudioWorklets), and for designing a click, cue or chime. Use before changing or reviewing audio code.
---

# Web Audio in Practice Lab

Read [docs/code-architecture/05-practice-sdk.md](../../../docs/code-architecture/05-practice-sdk.md) ("One
audio engine", "Three clocks") for the why. This file has the rules. Pick the layer first. Designing or
re-tuning a sound (what it should sound like): also read [references/sound-design.md](references/sound-design.md).

## 1. Which layer

| Code | Use | Never |
|---|---|---|
| Tool or template (sandbox) | `lab.sound`, `lab.clock`, `lab.render.wav`, `lab.mic`, `lab.timing` | `new AudioContext`/`OfflineAudioContext` (lint rule `audio-context`, `packages/protocol/src/lint.ts`), importing Tone |
| SDK (`packages/sdk/src`) | Tone.js, on the one shared context | A second live context; Tone's old `Transport`/`Destination` exports (bound to `tone-stand-in.ts`) |
| App pages (`apps/web/src`) | Raw Web Audio: mic (`sandbox/input.ts`), looper, takes, media transpose (`sandbox/media/mediaGraph.ts`), live lessons (`live/mic-and-camera/audio.ts`), routine chime | A new context where an existing one fits: each is an audio thread (three in a live lesson crackled) |

In a tool, schedule every sound at the `time` the clock hands you, and move visuals inside `ui()` so they
land when the sound is heard (it allows for `lab.timing`'s output delay). `setTimeout` is for UI only
(debounce, auto-next), never for when a sound plays.

## 2. Context lifecycle

- Create or `resume()` the context **inside the press**. On an iPhone, a context made after the
  microphone prompt or from a timer stays suspended (it silenced the count-in on the retired `/audio` page).
- `tone-stand-in.ts` stays the SDK index's first import: no context exists until the first press.
- App-page sound calls `preferPlayback()` first (else the silent switch mutes it), and anything that
  opens a mic sets play-and-record before `getUserMedia` (`services/sound/audio-session.ts`, [phones
  gotchas](../../../docs/gotchas/phones.md)).
- Close what you open on unmount (`if (ctx.state !== "closed") void ctx.close().catch(() => {})`).
- Microphones open through `rawAudio()` (`services/sound/raw-mic.ts`): no echo cancellation, noise
  suppression or auto gain, which remove or pump the notes a tool listens for. `stopTracks` on the way out.

## 3. Envelope and graph rules (rule ids for reviews)

- `set-before-ramp`: `setValueAtTime` (or `cancelScheduledValues` + `setValueAtTime(getValueAtTime(t))`)
  before any ramp, or the ramp starts from an undefined point.
- `no-exp-to-zero`: `exponentialRampToValueAtTime` targets 0.0001 or more; it throws on 0. Linear
  ramps and `setTargetAtTime` may go to 0.
- `no-hard-steps`: never assign `.value` on a gain or frequency that is sounding: ramp 5–30 ms or
  `setTargetAtTime(v, now, 0.01)`. Setting `.value` while building a node is fine.
- `stop-after-tail`: `osc.stop()` at least 10 ms after the envelope's end, or it clicks.
- `one-now`: read `currentTime` once per event and derive every time from it.
- `crossfade-rewires`: rewiring a playing graph (new filter, new shifter) fades the old path out and the
  new one in over ~20–30 ms instead of `disconnect()`/`connect()`, which ticks.
- `cleanup`: buffer-source chains disconnect in `onended`; Tone nodes go through `disposeLive` (never
  inside `Tone.Offline`, which hasn't rendered yet); pool synth voices instead of one per note.
- `headroom`: voices sum below 1. The SDK master and the looper already soft-clip; don't add a second
  limiter or remove them.

## 4. Timing

- Stop works because sounds more than 0.15 s ahead are handed to Web Audio only just before they're due
  (`cancelable.ts`) and everything but drones goes through the music bus. New SDK sound goes through
  `play()`; anything scheduled another way won't stop.
- Raw Web Audio loops use the lookahead pattern: a 50 ms timer schedules what falls in the next 250 ms
  on the audio clock (1.2 s while the tab is hidden). `live/metronome/useSharedMetronome.ts` is the model.
- Compare taps to clicks in audio time, never `Date.now()` (`packages/sdk/src/input/time.ts`). Output
  delay comes from the measured figure (`lab.timing`), else the SDK's `outputDelay()`: on an iPhone
  `outputLatency` alone can be out of date or next to nothing.
- Tone: `Tone.immediate()` is now; `Tone.now()` (and `lab.clock.now()`, and a `lab.sound` call with no
  time) adds the 0.1 s look-ahead. A sound that answers a press plays at `lab.sound.pressTime()`, as
  `<lab-keyboard>` and `<lab-fretboard>` do (`press-sound.spec.ts`). A `Synth` plays one note, a
  `PolySynth` several. Use the context's own `setTimeout`, so offline renders and tests can drive it.

## 5. AudioWorklets

Load from a source string with `addWorklet` (`services/sound/raw-mic.ts`); keep detection logic a plain
class with Vitest tests and embed it (`input.ts` embeds `OnsetDetector`). In `process()`: guard a
missing input (`inputs[0]?.[0]`), return `true` while needed, and allocate nothing per 128-frame block.
Posting a copied frame every few blocks is fine; transfer the buffer when you can.

## 6. Testing

Tests make no sound: every browser launch goes through `tests/mute.ts`. Maths (positions, envelopes as
numbers, detectors) in Vitest without Tone or the DOM; scheduling and the mic in Playwright. To check
what a sound does, render it (`lab.render.wav`, or an `OfflineAudioContext` in a test) and assert on
the samples: peak, length, no clipping.

## Review mode

Report `file:line — [rule-id] problem`, most serious first, with the fix. A rule broken on purpose with
a comment saying why (the calibration click peaks at 1 so onset detection finds it) is not a finding.

Adapted from hamzabellouch/agent-skills `web-audio-api-synthesis` and dannyjpwilliams
`ui-sound-design` (both MIT), and plyght `tonejs-skill`. Works in any agent that reads Agent Skills.
