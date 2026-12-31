> Archived 11 December 2026 from `docs/plans/`. Both merges shipped. The Fretboard Finder question is now template reduction round 2, not this file. Not a task list.

# Template dedupe (10 December 2026)

Bryan: "take redundant templates and merge the best of them and get rid of the duplicates or near
duplicates". Done on branch `claude/template-dedupe-3b8ed0`. The rule was to be conservative: two tools
that look alike but practise different skills stay separate. The first dedupe (6 December, seven merges,
`6af1befc`) already took out the plain copies, so what was left are overlaps.

## Inventory

54 templates before this pass (52 after). By category, what each drills:

- **Ear training:** Chord Quality, Echo a Phrase (tap a rhythm, then find the pitches), Functional Ear
  (scale degrees in a key), Interval Ear, Note Ear, Chord Progression Ear (pop schemas), Scale & Mode Ear,
  Sing-Back (sing a note, interval or melody), ~~Song Chord Map~~, Transcribe by Ear.
- **Sight-reading:** Chord, Interval, Note and Scale Reader (name what's on the staff), Sight-Reading
  Placement Test.
- **Theory:** Accidental Helper, Chord Voicing Lab, Fretboard Finder, Fretboard Shapes, Key Signature
  Reader, Key Signature Writer, Keyboard Note Finder, Keyboard Shapes, Random Chord Progression, Roman
  Numeral Decoder, Spaced-Repetition Quiz, Staff Paper, Staff Writer, Theory Calculator.
- **Technique:** Chord-Change Minute, Chromatic Tuner (with a long-tone hold timer), Intonation Drone,
  ~~Long Tones: Intonation Map~~, Practice Timer, Tab Riff Trainer, Vibrato and Range Coach, Vocal Warm-Ups.
- **Metronome:** Gap Click Ramp, Metric Modulation, Offbeat Click Ladder, Tempo Switch Practice.
- **Rhythm:** Polyrhythm Trainer, Rhythm Reading, Trade Fours.
- **Play-along:** Chord Play-Along, Groove Pads, Improv Jam Tracks, Looper, Score Player, Video Loop
  Practice, Wait-Mode Play-Along.

Each manifest's settings were compared (`id`, `version`, settings and options), then the overlapping
pairs were read in full.

## Merged

### 1. Long Tones: Intonation Map → Intonation Drone (v3 → v4)

Long Tones was a drone on the key's note plus a microphone map of each held note (how sharp or flat, how
steady), with temperaments and transposing instruments. Intonation Drone was the richer drone (added
fifth, thirds, octave or chord tuned pure, tone, volume, a long-tone timer, stepping through the keys) with
no microphone. Same drill, long tones in tune against a drone.

- **Kept:** Intonation Drone's id, slug (`/practice/tuning-drone-intonation`) and everything it had.
- **Brought in:** a **Measure my notes** switch (setting `measure`, off by default, so the drone still
  needs no microphone). On, the play button reads Start/Stop and also runs the microphone; a tuner, the
  last measured note and the map appear under the orb, whose ring then shows how long the current note
  has been held. A **Drone** switch (`drone`) lets you measure without the drone sounding. Under Advanced:
  **Instrument** (`transpose`: C, B♭, E♭, F) and **Note names** (`names`). **Tuning** gained Pythagorean
  (added notes tuned 3/2, 81/64, 32/27) and now governs both the added notes and what counts as in tune.
  `hold` (the long-tone time, now 2–30 s) is also the shortest note that gets measured.
- **Routines:** `RETIRED_KEYS` renames `key` → `root`, `temperament` → `tuning`; `RETIRED_PRESETS` adds
  `measure: true, root: "Bb", hold: 4` (Long Tones' defaults). The drone accepts `Db`, `D#`, `Gb`, `G#`,
  `A#` as its own spellings.

### 2. Song Chord Map → Transcribe by Ear (v4 → v5)

Both open your own recording in the app's player, loop a passage, slow it down and transpose it, and both
run Basic Pitch on it (`lab.media.transcribe`). Song Chord Map's only own feature was the chord chart
(`lab.theory.chordTimeline`). Transcribe by Ear has the markers, speed trainer, keyboard, guessed notes and
notes box.

- **Kept:** Transcribe by Ear's id, slug (`/practice/transcribe-music-by-ear`) and everything it had.
- **Brought in:** a **Find the chords** button in the Find the notes card: an estimated chart of the
  passage (90 s at most) in a `<lab-lanes>` lane that follows the playhead, plus one button per change to
  jump back to it. Names move with Transpose; a new passage clears the chart. The chords join the
  practice recap.
- **Routines:** `RETIRED_PRESETS` adds `speed: 100` (Song Chord Map's default). Its `transpose` key is
  the same; `loop` is dropped (Transcribe always loops).
- **Judgment call:** [song-chord-map-robust.md](../../../plans/songs-and-scores/song-chord-map-robust.md) (6 December, not started) had
  planned the opposite: keep both, move "Guess the notes" into Song Chord Map. Transcribe by Ear is the
  stronger tool and already had the notes, so the chart moved there instead. That plan's robustness steps
  (chroma, beats, key, confidence) still apply, now to Transcribe by Ear's chart.

## Retired, without breaking anything

- **Addresses** (`firebase.json`, 301, the pattern of 6 December):
  `/practice/long-tones-intonation-tendencies` and `/templates/intonation-long-tones` →
  `/practice/tuning-drone-intonation`; `/templates/intonation-long-tones/edit` →
  `/templates/intonation-drone/edit`; `/practice/song-chord-map` and `/templates/song-chord-map` →
  `/practice/transcribe-music-by-ear`; `/templates/song-chord-map/edit` → `/templates/transcribe-helper/edit`.
  In the app itself, `currentTemplate()` already sends `/templates/<retired>/edit` to the survivor.
- **Routines and lesson plans** naming the old file open the survivor through `RETIRED_TEMPLATES`, with
  the presets and renamed keys above (`drillSettings`, unit-tested).
- **Saved copies** keep their own HTML and still run. `basedOn` no longer matches a live template, so no
  update is offered (a copy of a different tool shouldn't be "updated" into the survivor). New
  `TEMPLATE_IDS` in `templates.ts` (today's ids, merged ones and removed ones) keeps their cards saying
  they came from a template; it also fixes this for the seven merged on 6 December, which the Library and
  Your tools had been showing as "yours".
- **Catalog and pages:** the practice routes, SEO pages (`seo.ts`), search details, pictures and thumbnails
  (`public/social`), `scripts/template-images.ts` and the tuner offer (`tuner-offer.ts`) no longer list
  them; the survivors' descriptions and search words (`template-match.ts`) cover what was merged in.
- **Community tools** are untouched.

## Considered and kept apart

- **Fretboard Finder and Fretboard Shapes.** The real overlap of this pass: Fretboard Shapes' **Notes**
  mode names a marked fret, as Fretboard Finder's Name it does. But Finder also has Find it (tap, or play
  it into the microphone), string-by-string practice and stats, and a theory hint; Shapes is intervals and
  chords. The keyboard pair (Keyboard Note Finder for notes, Keyboard Shapes for intervals and chords)
  follows the same split. **For Bryan:** either leave it, or drop the Notes mode from Fretboard Shapes
  (routines with `mode: notes` would then open on intervals), or port Finder into Shapes and retire it
  (a big change to a 1,400-line tool, and the `guitar-fretboard-notes` page would redirect).
- **Key Signature Reader and Writer:** reading against writing, the same split as the four Readers against
  Staff Writer. Writer could become a key-signature mode of Staff Writer later.
- **Chromatic Tuner's Hold a note** against the drone's measuring: the tuner tunes an instrument and
  times one held note; the drone maps tendencies across a key. Kept.
- **Echo a Phrase, Sing-Back, Trade Fours:** all call-and-response, but tap-and-find on the keyboard,
  singing into the microphone, and rhythm over a band. Kept.
- **Chord Play-Along and Improv Jam Tracks:** same band engine; comping a chart against improvising over a
  vamp in twelve keys with the scale shown. Kept.
- **Readers against the Spaced-Repetition Quiz**, and the four metronomes: different skills. Kept.

## Checks

`tsc`, vitest (templates, library, services, sandbox), the changed Playwright specs
(`friction-intonation`, `media`, `friction-media`, `merge-transcribe-helper`, `ux-decisions`), and
Intonation Drone measuring at 375 px. The deploy needs sandbox-free parts only: app (templates, redirects,
pages) and Worker (its AI builder bundles the templates).
