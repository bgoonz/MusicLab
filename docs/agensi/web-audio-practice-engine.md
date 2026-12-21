---
name: web-audio-practice-engine
description: Design or debug browser playback for music learning apps. Map beats to audio time, synchronize notation, change speed without losing position and cancel scheduled sounds reliably.
---

# Build a Web Audio Engine for Music Practice Apps

Use when building or debugging audio timing in a browser music product. Start from the supplied code or brief. Identify the existing playback owner and preserve its API. In a design request, supply an implementable core in chat. For an authorized patch, make the smallest correction in the existing engine and test it.

## Trace one sound

1. Identify the source of truth for each coordinate. Distinguish beat index, source seconds, audio context seconds, and screen time. Trace one beat from user gesture through scheduling to the displayed highlight. Check units before changing a latency constant.
2. Define BPM by its beat unit. For fixed tempo, beats per bar = meter numerator × note value of a meter unit / note value of a tempo beat. In 6/8 at dotted-quarter = 60, there are two beats per bar. For rubato use measured beat anchors with interpolation. Keep edits to the source map separate from playback speed.
3. Anchor each run to a source position and audio start time. Compute deadlines from the anchor, never by adding timer delays to the last callback. For a speed change, sample the old position once, invalidate queued work, then re-anchor at that position. Plain playbackRate also changes pitch on a buffer source. If pitch must stay fixed, specify a time-stretch path and account for its delay.
4. Start or resume the shared audio context on a user gesture. Use a short lookahead to queue events on the audio clock. A timer may refill the queue. Skip expired events after a stall instead of bursting through them. For loops use a half-open interval, with unique event IDs per iteration. Drive the playhead from the clock, accounting for output delay once.
5. Have Stop invalidate pending starts, cancel the refill timer, fade active voices and stop queued sources. Release finished nodes, tracks and listeners. Never close a context owned by another view. On interruption pause and require a fresh gesture if needed.
6. Return a timeline with units, code for the risky transition, and reproducible checks. Verify first and last events, repeated loops, Stop during decode and restart. Use fake clocks or offline renders for timing. Distinguish simulated results from real device latency. State what was and was not run.

## Worked example

> In Song Lab the chord highlight gets ahead after slowing playback. Show a TypeScript fix for a two-bar loop in 6/8 at dotted-quarter = 60. Switch to half speed after one second and keep the click aligned.

## Song Lab · One clock for sound and score

Two dotted-quarter beats per bar give a four-beat loop. At 60 BPM the source loop lasts four seconds. Use one anchor for both the scheduler and the highlight.

```ts
type Run = { start: number, source: number, speed: number }
const position = (r: Run, now: number) =>
  r.source + (now - r.start) * r.speed

function changeSpeed(r: Run, now: number, speed: number): Run {
  if (!Number.isFinite(speed) || speed <= 0) throw RangeError("speed")
  return { start: now, source: position(r, now), speed }
}

const deadline = (r: Run, sourceSec: number) =>
  r.start + (sourceSec - r.source) / r.speed
```

Start at audio time 0 with source 0 and speed 1. At audio time 1, switch to 0.5. The new source anchor is 1. The next three beat deadlines are **3, 5 and 7 seconds**. Second 7 is the next downbeat, scheduled once.

Keep source time unwrapped in the scheduler. For the highlight use `position(run, now) % 4`. On the speed change, cancel the old queue, replace the anchor and schedule the backing audio and clicks from the same source position. If the backing uses time stretching, compensate its processing delay on the click path.

**Silent checks** — At second 3 the highlight starts bar two. At second 7 it returns to bar one. Simulate a frozen animation from second 2 through 4. On the next frame the highlight reads source 2.5. No catch-up clicks should play.

## About the example

Song Lab is a sample project inspired by [Practice Lab](https://practicelabmusic.com/). The example uses illustrative interfaces. No Practice Lab account, source code or service is required.
