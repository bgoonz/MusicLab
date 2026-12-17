# Song Studio

A tool for learning a song from a recording the musician has: `templates/song-studio.html`. Plan and research:
[docs/plans/song-studio.md](../plans/song-studio.md).

## What it does today

- **Import:** open an audio or video file, drop one on the player, or record with the microphone (the app's media
  player, `lab.media`). The file stays on the device. Not yet: a link to an audio file, and the iPhone share sheet.
- **Listens once** (up to the first six minutes): key, tempo, tuning in cents, the bar lines, and the chords, with
  the runner-up shown where it was close.
- **Song map** (`lab.theory.songMap`): sections named Intro, Verse, Chorus, Bridge and Outro, each with its repeating
  chord loop and Roman numerals, and the song's main progression. Press a section to loop it; add the sections to the
  player as markers; save the chart as text. The player's Transpose renames everything.
- **Score** (`lab.notation.songScore`): the melody (top line) and bass line on the song's own beats in sixteenths,
  chords above, drawn and played by `<lab-sheet>`, saved as MusicXML or MIDI.
- **Not yet:** separated tracks (Bryan chose a server model; [E27](../human-tasks.md#e27)), drum rhythm, lyrics.

Any failure leaves the player working: the tool shows the app's sentence and nothing else stops.

## How accurate

Measured on eight synthetic band songs with known answers (`tests/bench/song/`); figures and history are in the
[plan's findings](../plans/song-studio.md#findings-analysis-on-the-song-bench-16-december-2026). Run
`npx tsx tests/bench/song/report.ts` (add `--notes` through `scripts/heavy.sh` for the score), and
`npx tsx scripts/chord-accuracy.ts --engine features` for the older set of 12 real-instrument recordings.

## Tests

`packages/sdk/src/song/song.test.ts`, `tests/bench/song.test.ts`, `tests/e2e/song-studio.spec.ts`.
