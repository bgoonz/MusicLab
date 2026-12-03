# Templates and tool ideas

Ideas for practice tools: new built-in templates, upgrades to existing ones, and community starters.
These are tools built **with** the SDK; anything a tool can't do yet is in the SDK docs and linked
below. Templates today: Gap Click Ramp, Chord Play-Along, Groove Pads, Rhythm Reading, Trade Fours,
Chord Voicing Lab, interval, scale and chord ear trainers, Note Reader, Keyboard Note Finder,
Fretboard Finder, Pitch Match, Intonation Drone, Tuner Long Tones, Practice Timer, Roman Numeral
Decoder, YouTube Passage Practice, Video Loop Practice, Media Speed Trainer and Transcribe Helper.

Sources: [custom tool ideas](../ideation/custom-tool-ideas.md) (C),
[practice tools survey](../ideation/reports/Music%20practice%20tools%20survey.md) (S).
Status: **Open** unless marked.

## Buildable with the SDK today

From the survey: features rival apps sell that the SDK can already do. Each would make a good template
or community starter.

| Idea | Inspired by | What it does |
|---|---|---|
| **Silent-bar drift check** | Time Guru, Tempo, TempoMetro | Click drops out for N bars; mic onsets or MIDI measure how far the player drifted and whether they rushed or dragged, shown per bar in ms. Almost no metronome measures this. |
| **Polyrhythm trainer** | PolyNome, Bounce Metronome | Two or three voices (3:2, 4:3, 5:4), mute one voice and play it yourself, scored. |
| **Functional ear trainer** | Functional Ear Trainer, Perfect Ear | Cadence sets the key, one note plays, answer the scale degree, hear it resolve to the tonic. |
| **Sing-back interval and melody check** | EarMaster, Theta | Hear an interval or short melody, sing it, pitch matched by the mic. **Built** 3 December as `sing-back` (branch `claude/templates-group-f-8a5290`, not merged). |
| **Wait-mode MIDI play-along** | Synthesia, Flowkey, Simply Piano | The clock pauses until the right key is pressed; per-hand practice from an excerpt. **Built** 3 December as `wait-mode-play-along` (same branch, not merged). |
| **Vocal range finder and warm-ups** | Singing Carrots, SWIFTSCALES | Find lowest and highest steady notes, then generate warm-up scales inside that range. |
| **Long-tone stability score** | FirstChair, Tonestro | Timer runs only while sounding; score from pitch and level steadiness. |
| **Note-reading race** | Note Rush, Flashnote Derby | Notes on the staff, answer by playing them (mic or MIDI), timed stars. |
| **Sight-reading placement test** | Piano Marvel SASR | Seeded passages get harder until accuracy drops; reports a level. |
| **Spaced-repetition quiz mode** | (none surveyed has it) | Uses `lab.review` misses on a Leitner schedule; better with [tool data proposal 4](sdk-tool-data-and-host-bridge.md). |
| **Improv jam tracks in 12 keys** | Improvise for Real, iReal Pro | Band plays a vamp; scale tones shown on the fretboard or keyboard; key moves on a schedule. |
| **Chord-change minute** | JustinGuitar One Minute Changes | Count changes between two chords in a minute. By tapping today; by ear once chord detection exists ([listening proposal 2](sdk-listening-and-analysis.md)). |

## Earlier tool ideas (C)

1. **Loop the hard part** in Chord Play-Along: **shipped** (ranges, count-in, tempo plan).
2. **Follow the music by ear**: hear a phrase, tap its rhythm, then find the notes. Open.
3. **Play your instrument and get feedback** (MIDI timing, singing against a drone): **shipped** in
   Rhythm Reading, Pitch Match and Intonation Drone.
4. **The band drops out**: **shipped** in Groove Pads (parts mute on the downbeat).
5. **Trade fours**: **shipped**.
6. **Take it through the keys**: a progression in keys you choose, next key shown ahead or not. Open.
7. **One-take sight-reading**: fresh seeded passage, scan period, count-in, keep going through mistakes.
   Open (all pieces exist).
8. **Hear your timing**: replay your taps over the target rhythm. Open; a sound replay of the taps is
   possible today, an audio replay needs [take recording](sdk-media-and-recording.md).
9. **Chord voicing lab**: **shipped**.
10. **Practice with your own audio**: **shipped** (Media Speed Trainer, Transcribe Helper).
11. **Record, listen, retry**: needs [take recording](sdk-media-and-recording.md).
- **Practice at a percentage of the written tempo**, **ramp a section to performance tempo** (Aria):
  **shipped** in the clock; practice-speed presets (50, 70, 85, 100 %) built 3 December in Rhythm
  Reading and Chord Chart Play-Along (Chord Play-Along already had 50–100 %). Not deployed yet.
- **Play your part with the ensemble** (Aria): solo or mute the bass in Chord Play-Along today; imported
  multi-part scores need [notation proposal 4](sdk-notation-and-scores.md).

## Community starters (from musictheory.net's catalog)

Original exercises in Practice Lab's own style, each with a clear goal and a few settings.

| Starter | Modes | Needs |
|---|---|---|
| Staff recognition | Name a note, key signature, interval, scale or chord | Today (extend Note Reader) |
| Staff construction | Place a note, fill a key signature, build an interval, scale or chord | [Staff note entry](sdk-notation-and-scores.md) |
| Keyboard recognition | Both directions; multi-note questions | Today (extend Keyboard Note Finder) |
| Fretboard recognition | Notes, intervals, scales, chord shapes; string and fret ranges | Today (extend Fretboard Finder) |
| Ear training | Single notes with optional reference; intervals, scales, chords | Today (adapt the ear trainers) |
| Accidental helper, interval, scale and chord builders | Calculators with staff view and playback | Today |
| Twelve-tone matrix | Row → matrix with labelled transformations | Today |
| Tap-to-tempo | Tap to estimate BPM, open a metronome at it | Today |
| Printable staff paper | Page size, staves, clefs | [Export and printing](sdk-tool-data-and-host-bridge.md) |
| Quick piano | Playable keyboard | Today |

**First batch:** staff note recognition, keyboard note finding in both directions, interval ear
training. Then staff construction and more decoders.
