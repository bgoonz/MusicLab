# Lesson echo bench

Speakers that leak into the microphone in a live lesson: how surely the app notices, what removing it live would do, and
what cleaning a recording afterwards would do. Offline: nothing is played. Results and decisions:
[docs/investigations/lesson-echo.md](../../../docs/investigations/lesson-echo.md) and
[docs/proposals/practice-and-lessons/lesson-recording-cleanup.md](../../../docs/proposals/practice-and-lessons/lesson-recording-cleanup.md).
Instruments are the app's own samples, speech is ffmpeg's `flite`; speaker, room, delay, drift and codec are simulated. It
isn't proof about a real room. Needs an ffmpeg with `flite` and `libopus`; files are kept in `.cache/lesson-echo-bench/`.

```bash
npx tsx tests/bench/lesson-echo/detect.ts 12 4
NONE=1 npx tsx tests/bench/lesson-echo/detect.ts 24 4
ONLY=synth NONE=1 npx tsx tests/bench/lesson-echo/detect.ts 24 4
npx tsx tests/bench/lesson-echo/summary.ts .cache/lesson-echo-bench/detect-4s.jsonl
npx tsx tests/bench/lesson-echo/hour.ts
npx tsx tests/bench/lesson-echo/check.ts
npx tsx tests/bench/lesson-echo/recording.ts
npx tsx tests/bench/lesson-echo/recording.ts cost
```

The first three take 5 to 15 minutes each on four cores; `summary` and `hour` read what they wrote, so a change to the rules in
`EchoVerdict` needs only those two.

- `sounds.ts` makes the sounds and the leak. `measure.ts` says how much the playing changed.
- `detect.ts` cuts 24-second scenes into the 4-second checks of a lesson. `hour.ts` draws hours from them. `check.ts` is the sound check.
- `live.ts` compares cancellers: `canceller.ts` (ours, only here) and WebRTC's through `aec3.py`. The second needs a Python with
  `livekit` and `numpy`: `AEC3=/path/to/python npx tsx tests/bench/lesson-echo/live.ts` (add `settled` or `echo`).
- `recording.ts` uses the Looper's removal on two separate tracks; `KNOWN=1` tells it the delay.
