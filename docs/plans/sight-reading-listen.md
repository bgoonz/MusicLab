# Sight reading by ear: what's left

Play It as Written is live (first release `c05c0148`, 10 December 2026; the v2 practice flow shipped in `75e27820`). What was built, the research and the tests are in [the archive](../archive/archive-sight-reading-listen.md).

Wait-Mode Play-Along joined this tool as Wait for me in [template reduction round 2](../history/plans/template-reduction-2.md) (task 6, live 11 December).

## Loop the weakest bars (19 December 2026)

Adaptive practice, rank 2 of [practice improvements](practice-improvements.md). After a Tunes take with the beat,
**Loop bar N at 70%** appears under the result: the bar with the most trouble (a missed or wrong note counts 1,
another octave or off the beat ½), with its worse neighbour if that slipped too, never the whole passage. It loops
at 70% of the chosen speed (steps of 5, not under 40%). Two clean takes in a row (at the pass mark) raise it 10
points; two misses in a row lower it 10; clean twice at the chosen speed goes back to the whole piece. **Back to the
whole piece** leaves at any time, as do changing the tune, bars, timing or speed. Free timing has no loop (speed
means nothing there). Pure helpers in the `drill-math` block, a scripted miss / clean / retry run in
`sight-reading-listen.test.ts`, the real flow in `tests/e2e/adaptive-practice.spec.ts`. Score Player and Tab Riff
Trainer come next.

## Needs a real instrument

- Thresholds against real sound: piano (decay, repeated notes), guitar (fast decay), flute and violin (soft attacks, slurs, vibrato), voice (scoops), low cello/bass notes (long YIN periods, 170 ms frame).
- Speakers vs headphones: the passage played back or the click heard by the mic.
- With the beat on a real device: mic latency calibration and the ½-beat window at faster tempos.
- Large real MusicXML/MIDI files from MuseScore and others.

## Next (not in v1)

1. Spectral-flux onsets (in-house) for soft attacks; split slurred repeated notes better.
2. Optional SwiftF0 (MIT, < 1 MB ONNX) second-opinion pitch track, loaded lazily, falling back to YIN.
3. "Check my recording": `lab.takes.record` + Basic Pitch for piano/guitar, where it beats YIN on repeated and decaying notes.
4. A live cursor that follows the player (on-line time warping) in My own pace.
5. An /about credit line, if Bryan wants one. The practice page, picture and search entry are already live (`/practice/sight-reading-practice`).
