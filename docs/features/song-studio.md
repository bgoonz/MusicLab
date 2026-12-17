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

## Stems (built 17 December; off until the service is set up)

With `lab.media.offer({ stems: true })` the player gets an **Instruments** section, closed by default. When the
Worker's public offer says stems are set up (`STEMS_URL` and `STEMS_SECRET`; [E27](../human-tasks.md#e27)) and the
song is audio of at most six and a half minutes, it offers to separate the song: the musician reads that the song
is sent to the separation service and deleted there, and presses the button. The app takes a ticket
(`POST /free/stems/ticket`: signed in, App Check, 5 a day per account), posts the file straight to the service and
gets four parts back, kept in the browser's private files under the song's name, size and length, so the next
visit uploads nothing (and works signed out or offline). Until then nothing about stems shows anywhere.

- Code: `apps/web/src/sandbox/stems.ts` (ticket, upload, zip, keeping, mixing), `MediaPanel.tsx` (Instruments),
  `media-transcribe.ts` (one stem for `analyze` and `transcribe`), `apps/worker/src/stems.ts`,
  `services/stems/app.py`.
- Playing: the parts at their levels are mixed into one WAV that the player's own element plays; all at full is
  the original file again.
- For tools: `lab.media.stems`, `separate()`, `setStems()`, `transcribe({ stem })`, `analyze({ stem })`;
  `lab.notation.songScore(..., { melodyNotes, bassNotes, drums })`.
- Song Studio writes the melody from the vocals (from the other instruments when nobody sings), the bass from the
  bass, and a drum part from the drums. Chords stay on the whole mix (no gain measured without drums).
- Older phone apps: every field is optional on the wire; they have no stems and behave as before.
