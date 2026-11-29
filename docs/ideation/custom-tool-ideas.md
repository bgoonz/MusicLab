# Practice Lab custom tool ideas

New exercises and upgrades to [existing templates](../../templates/README.md).

1. **Loop the hard part.** Select two bars in Chord Play-Along, get a count-in, and repeat the transition. Start at 60 BPM, raise the tempo after a set of clean reps, and then put the bars back in context. An “again” button repeats at the same tempo.
2. **Follow the music by ear.** Hear a short phrase, tap back its rhythm, then find the notes on the on-screen keyboard or fretboard. Offer a slower replay and a first-note hint. A chord version could ask where a progression wants to resolve.
3. **Play your instrument and get feedback.** Play a short line on a MIDI keyboard and see which notes landed early or late. Sing against the drone and see whether you tend to settle sharp or flat. Both experiences could build on the mic and MIDI work in the [rewrite plan](../rewrite-plan.md).
4. **The band drops out.** Build a groove with Groove Pads, then mute the whole band for a few bars while you keep playing. Hear how closely you line up when it returns. Progress to subtler cues by leaving only the bass or the hi-hat in the mix.
5. **Trade fours.** Alternate four bars with a virtual bandmate. Hear a short drum fill or melodic idea, then answer it over the same groove. Starter prompts could ask you to echo the rhythm, change the ending, or leave space before your answer.
6. **Take it through the keys.** Enter a progression once and practice it in keys you select. Choose whether the next key appears ahead of time and whether chord symbols or Roman numerals guide you. A pianist could work a ii–V–I around the circle of fifths without rewriting it.
7. **One-take sight-reading.** Generate a fresh four- or eight-bar passage for a selected clef, range, and rhythm level. Show a brief scan period, count in, and keep the beat moving through mistakes. Afterward, let the player isolate a difficult measure and try a new passage at the same level.
8. **Hear your timing.** Extend Rhythm Reading with a replay that layers your taps over the target rhythm. See and hear whether you rush after rests or drag on syncopated notes, then retry that fragment at a slower tempo.
9. **Chord voicing lab.** Pick an instrument and a progression, then try different ways to play the same changes. A guitarist could find shapes within five frets, while a pianist could hear how nearby inversions make the top line move smoothly.
10. **Practice with your own audio.** Open a local recording, mark a section, and loop it with pitch-preserving slowdown. Save the loop points and a note for next time. This would work for a teacher’s demo, a rehearsal recording, or a reference track the musician already has.
11. **Record, listen, retry.** Record two short takes with the same backing track and count-in. Switch between them at the same point and add a note like “cleaner entrance in the second take.” This gives players a way to judge phrasing and tone alongside timing and pitch feedback.

**Suggested starting point.** Add section loops to Chord Play-Along as a drill that musicians can include in Today’s Practice.

## Aria-inspired tool proposals

- **Practice at a percentage of the written tempo.** Add 50%, 70%, 85%, and original-speed presets to score-based drills. Show the resulting BPM, remember the speed for each piece, and put count-in and click controls next to it. [Aria practice panel](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Views/ScoreReaderPracticePanel.swift)
- **Ramp a section to performance tempo.** Extend Loop the hard part with a start speed, target speed, and estimated time to target. Keep repeating at the target until the player stops. [Aria tempo ramp](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Views/ScoreReaderTempoRampSheet.swift)
- **Play your part with the ensemble.** For Chord Play-Along, let a player solo the bass to hear its line, then mute it and take over while the other parts continue. A later score-based version could do the same with imported parts. [Aria mixer](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Views/ScoreReaderMixerPanel.swift)

See [platform ideas](ideas.md) and [SDK expansion](sdk-expansion.md).
