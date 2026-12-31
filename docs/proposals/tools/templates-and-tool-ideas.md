# Templates and tool ideas

> **12 December 2026.** Round 3 merged Video Loop Practice and Transcribe by Ear (Loop a Passage), Chromatic Tuner and Intonation Drone (Tuner and Drone), and Chord Voicing Lab into Chord Play-Along (its chord shapes), and retired the Spaced-Repetition Theory Quiz ([plan](../../archive/plans/tools-and-templates/template-reduction-3.md)); don't propose them again as separate tools. **11 December 2026.** Retired names (Tuner Long Tones, Pitch Match, Media Speed Trainer, YouTube Passage Practice, Chart Play-Along, Silent-Bar Drift, Note Reading Race) were merged into the tools that remain. Vocal warm-ups are live. Echo a Phrase, Accidental Helper and Keyboard Note Finder's "Name the key" are committed. Takes exist, so "record, listen, retry" does not wait on recording. Don't propose those again.


Ideas for practice tools: new built-in templates, upgrades to existing ones, and community starters.
These are tools built **with** the SDK; anything a tool can't do yet is in the SDK docs and linked
below. Templates today: 26 files, listed in the [template README](../../../templates/README.md). The
[template reduction](../../archive/plans/tools-and-templates/template-reduction.md) of 10 December 2026 removed Keyboard Note Finder,
Practice Timer, Roman Numeral Decoder, Functional Ear, Echo a Phrase, Vibrato & Range Coach and four
others, folded Jam Tracks into Chord Play-Along, and merged the readers (Note, Interval and Chord
Reader) and the key signature tools (Key Signatures: Read and Write). [Round 2](../../archive/plans/tools-and-templates/template-reduction-2.md)
(11 December, in progress) folds tools into others: Fretboard Finder into Fretboard Shapes (Find
notes); Scale Reader into the Staff Reader; the Chord Quality, Scale & Mode and Chord Progression Ear
Trainers into the Ear Trainer (once Interval Ear Trainer); Offbeat Click Ladder and Tempo Switch
Practice into the Timing Trainer (once Gap Click Ramp); Wait-Mode Play-Along into Play It as Written
(Wait for me). Names below are as they were when each idea was written.

Sources: [custom tool ideas](../../archive/ideation/custom-tool-ideas.md) (C),
[practice tools survey](../../archive/ideation/reports/Music%20practice%20tools%20survey.md) (S).
Status: **Open** unless marked.

## Buildable with the SDK today

From the survey: features rival apps sell that the SDK can already do. Each would make a good template
or community starter. Rows marked **Built** are merged and deployed (release named); nobody has listened
to them or played a real instrument or voice into them.

| Idea                                    | Inspired by                         | What it does                                                                                                                                                                                                                                                                                           |
| --------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Silent-bar drift check**              | Time Guru, Tempo, TempoMetro        | Click drops out for N bars; mic onsets or MIDI measure how far the player drifted and whether they rushed or dragged, shown per bar in ms. Almost no metronome measures this. **Built** as `silent-bar-drift` (taps and mic onsets; deployed in `7b035f1`).                                            |
| **Polyrhythm trainer**                  | PolyNome, Bounce Metronome          | Two or three voices (3:2, 4:3, 5:4), mute one voice and play it yourself, scored. **Built** as `polyrhythm-trainer` (`46fd41e`).                                                                                                                                                                       |
| **Functional ear trainer**              | Functional Ear Trainer, Perfect Ear | Cadence sets the key, one note plays, answer the scale degree, hear it resolve to the tonic. **Built** as `functional-ear` (`46fd41e`), removed 10 December 2026 (template reduction).                                                                                                                 |
| **Sing-back interval and melody check** | EarMaster, Theta                    | Hear an interval or short melody, sing it, pitch matched by the mic. **Built** as `sing-back` (`cb52f7c`, deployed in `cc7ec96`).                                                                                                                                                                      |
| **Wait-mode MIDI play-along**           | Synthesia, Flowkey, Simply Piano    | The clock pauses until the right key is pressed; per-hand practice from an excerpt. **Built** as `wait-mode-play-along` (`cb52f7c`, deployed in `cc7ec96`); Play It as Written's Wait for me since 11 December 2026.                                                                                   |
| **Vocal range finder and warm-ups**     | Singing Carrots, SWIFTSCALES        | Find lowest and highest steady notes, then generate warm-up scales inside that range. `vibrato-range-coach` tracks the range (`7b035f1`). **Built and live** (SDK wave 1) as `vocal-warm-ups`: sirens, a five-note scale and lip trills moved a half step at a time through the singer's range and back down. |
| **Long-tone stability score**           | FirstChair, Tonestro                | Timer runs only while sounding; score from pitch and level steadiness. **Partly built:** `intonation-long-tones` measures held notes' intonation and steadiness (`7b035f1`).                                                                                                                           |
| **Note-reading race**                   | Note Rush, Flashnote Derby          | Notes on the staff, answer by playing them (mic or MIDI), timed stars. **Built** as `note-reading-race` (`46fd41e`).                                                                                                                                                                                   |
| **Sight-reading placement test**        | Piano Marvel SASR                   | Seeded passages get harder until accuracy drops; reports a level. **Built** as `sight-reading-placement` (`46fd41e`).                                                                                                                                                                                  |
| **Spaced-repetition quiz mode**         | (none surveyed has it)              | Uses `lab.review` misses on a Leitner schedule; better with [tool data proposal 4](../sdk/sdk-tool-data-and-host-bridge.md). **Built** as `spaced-repetition-quiz` (`46fd41e`; keeps its own deck).                                                                                                           |
| **Improv jam tracks in 12 keys**        | Improvise for Real, iReal Pro       | Band plays a vamp; scale tones shown on the fretboard or keyboard; key moves on a schedule. **Built** as `improv-jam-tracks` (`46fd41e`).                                                                                                                                                              |
| **Chord-change minute**                 | JustinGuitar One Minute Changes     | Count changes between two chords in a minute. By tapping today; by ear once chord detection exists ([listening proposal 2](../sdk/sdk-listening-and-analysis.md)). **Built** (tapping) as `chord-change-minute` (`46fd41e`).                                                                                  |

## Earlier tool ideas (C)

1. **Loop the hard part** in Chord Play-Along: **shipped** (ranges, count-in, tempo plan).
2. **Follow the music by ear**: the small version (no microphone) was built as Echo a Phrase and
   removed 10 December 2026 (template reduction). See the [easy leftovers plan](../../archive/plans/code/easy-wins.md).
3. **Play your instrument and get feedback** (MIDI timing, singing against a drone): **shipped** in
   Rhythm Reading, Pitch Match and Intonation Drone.
4. **The band drops out**: **shipped** in Groove Pads (parts mute on the downbeat).
5. **Trade fours**: **shipped**.
6. **Take it through the keys**: **shipped** in Chord Play-Along (`Through the keys` moves the progression
   by a chosen interval each time around, and the next chord is shown in the new key).
7. **One-take sight-reading**: **shipped** in Rhythm Reading's One-take mode (seeded passage, reading time,
   count-in, the beat keeps going).
8. **Hear your timing**: **shipped** in Rhythm Reading (the written rhythm on a rim, the taps or onsets on
   a clap). A recording of the player's own sound still needs [take recording](../sdk/sdk-media-and-recording.md).
9. **Chord voicing lab**: **shipped**.
10. **Practice with your own audio**: **shipped** (Media Speed Trainer, Transcribe Helper).
11. **Record, listen, retry**: needs [take recording](../sdk/sdk-media-and-recording.md).

- **Practice at a percentage of the written tempo**, **ramp a section to performance tempo** (Aria):
  **shipped** in the clock; practice-speed presets (50, 70, 85, 100 %) built 3 December in Rhythm
  Reading and Chord Chart Play-Along (Chord Play-Along already had 50–100 %). Deployed in `d7b9909`.
- **Play your part with the ensemble** (Aria): solo or mute the bass in Chord Play-Along today; imported
  multi-part scores need [notation proposal 4](../sdk/sdk-notation-and-scores.md).

## Community starters (from musictheory.net's catalog)

Original exercises in Practice Lab's own style, each with a clear goal and a few settings.

| Starter                                               | Modes                                                                 | Needs                                                                                                                                  |
| ----------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Staff recognition                                     | Name a note, key signature, interval, scale or chord                  | Today (extend Note Reader)                                                                                                             |
| Staff construction                                    | Place a note, fill a key signature, build an interval, scale or chord | Key signatures shipped (`key-signature-writer`). Notes, intervals and chords can use [`<lab-staff-input>`](../sdk/sdk-notation-and-scores.md) |
| Keyboard recognition                                  | Both directions; multi-note questions                                 | Note Reader (Keyboard Note Finder was removed 10 December 2026)                                                                        |
| Fretboard recognition                                 | Notes, intervals, scales, chord shapes; string and fret ranges        | Today (extend Fretboard Shapes' Find notes)                                                                                            |
| Ear training                                          | Single notes with optional reference; intervals, scales, chords       | Today (adapt the ear trainers)                                                                                                         |
| Accidental helper, interval, scale and chord builders | Calculators with staff view and playback                              | Today                                                                                                                                  |
| Twelve-tone matrix                                    | Row → matrix with labelled transformations                            | Removed 5 December 2026. The catalog page was too complicated.                                                                         |
| Tap-to-tempo                                          | Tap to estimate BPM, open a metronome at it                           | Today                                                                                                                                  |
| Printable staff paper                                 | Page size, staves, clefs                                              | [PDF and printing](../sdk/sdk-tool-data-and-host-bridge.md) (file export shipped; these didn't)                                               |
| Quick piano                                           | Playable keyboard                                                     | Today                                                                                                                                  |

**First batch:** staff note recognition (Note Reader), keyboard note finding in both directions (Keyboard
Note Finder; "Name the key" is written, not committed), and interval ear training are in the catalog.
The Roman Numeral Decoder and the key-signature writer shipped later (on 10 December 2026 the decoder was removed and the writer merged into Key Signatures: Read and Write). The accidental helper is written
as `templates/accidental-helper.html` (not committed). Tap tempo is already on `<lab-tempo>`.
