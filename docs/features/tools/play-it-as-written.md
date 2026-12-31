# Play It as Written

Play It as Written is live (first release `c05c0148`, 10 December 2026; the v2 practice flow shipped in `75e27820`). What was built, the research and the tests are in [the archive](../../archive/plans/songs-and-scores/sight-reading-listen.md).

Wait-Mode Play-Along joined this tool as Wait for me in [template reduction round 2](../../archive/plans/tools-and-templates/template-reduction-2.md) (task 6, live 11 December).

## When the keys are on screen (Bryan, 19 December 2026)

Nobody plays in time on an on-screen keyboard, so it is only there where the right notes in order are all that counts.

| Where | What is judged | Keys on screen |
| --- | --- | --- |
| Tunes, With the beat | Notes and rhythm (half a beat either way) | No: microphone or MIDI keyboard |
| Tunes, My own pace | Right notes in order | Yes, when **Play with** says so |
| Wait for me, Waits | Right notes in order | Yes, and they always count, whatever else is listening |
| Wait for me, In time | Notes and rhythm (`lab.score.match`) | No, nor the falling notes above them |

In Tunes the two choices move each other: choosing Keys on screen sets My own pace, choosing With the beat sets the
microphone, and a saved or linked pair that can't be keeps the keys. A refused microphone, or no MIDI keyboard, offers
**Use the keys on screen**, which starts the same tune at the player's own pace in one press. Wait for me's old saved
input "keys" (a MIDI keyboard or the screen) is now MIDI keyboard.

Cut the same day: the pass mark (always 85%), the pitch tolerance (always half a semitone), Next tune, the line about the
tune (its level is the menu's group now), and Wait for me's octave setting (another octave always counts by microphone).
Speed shows as BPM. The Tunes / Wait for me switch is on the phone's screen, not in its Settings panel.

## Loop the weakest bars (19 December 2026)

Adaptive practice, rank 2 of [practice improvements](../../plans/product/practice-improvements.md). After a Tunes take with the beat,
**Loop bar N at 70%** appears under the result: the bar with the most trouble (a missed or wrong note counts 1,
another octave or off the beat ½), with its worse neighbour if that slipped too, never the whole passage. It loops
at 70% of the chosen speed (steps of 5, not under 40%). Two clean takes in a row (at the pass mark) raise it 10
points; two misses in a row lower it 10; clean twice at the chosen speed goes back to the whole piece. **Back to the
whole piece** leaves at any time, as do changing the tune, bars, timing or speed. Free timing has no loop (speed
means nothing there). Pure helpers in the `drill-math` block, a scripted miss / clean / retry run in
`sight-reading-listen.test.ts`, the real flow in `tests/e2e/tool-page/adaptive-practice.spec.ts`. Score Player and Tab Riff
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
