> Archived 11 December 2026. What is still open is in [the plan](template-competitor-research.md). This file is the finished part, not a task list.

# Template competitor research

The 7 December research pass and its SDK and template improvements are merged. The final two sections list listening checks and follow-up ideas.

The ask: for each practice template, look at competitors and open-source alternatives and use what they do
well to improve our templates and the lab SDK. Bryan: "Don't do this for ones that you think are already
great." So this starts with a triage, then researches and builds only the ones worth it.

Context used: [friction-review.md](friction-review-leftovers.md) (6 December, every tool), the
`tests/e2e/friction-*.spec.ts` files, the UX quick wins (tempo input, hold to repeat, wake lock, replay),
the Vibrato and Range Coach v3 and the Tab Riff Trainer v5.

## 1. Triage

41 templates. **8 worth improving**, 33 already great (or recently reworked enough that a competitor pass
would only add clutter).

### Worth improving

| Template                 | Why                                                                                                                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `interval-ear` (v2)      | Good first screen, but it forgets how you did per interval: competitors keep per-interval accuracy and lean on your weak ones. No compound intervals, no fixed root.                               |
| `chord-quality-ear` (v2) | Only root-position, close voicings and 8 qualities. Competitors drill inversions and sus, dim7 and minor-major 7 chords, and show which qualities you confuse.                                     |
| `functional-ear` (v2)    | One note per question. The best-known functional trainers move on to two- and three-note melodies after the single degrees, which is where it starts sounding like real music.                     |
| `fretboard-finder` (v2)  | The smallest template (146 lines): guitar only, every string at once, name-the-note only. Trainers let you pick strings, play the note on your instrument, and do the reverse (find a named note). |
| `intonation-drone` (v2)  | Added fifths and thirds are equal-tempered, so the drone beats against itself and teaches the wrong third. Drone apps tune them pure, take a reference pitch (A = 442) and can step through keys.  |
| `gap-click-ramp` (v2)    | It's the site's metronome, but every beat sounds the same and there are no subdivisions. Every metronome app lets you tap a beat to accent or mute it and add eighths, triplets or sixteenths.     |
| `groove-pads` (v2)       | Four preset grooves, all in 4/4 straight sixteenths. Practice drum machines ship a library of common grooves.                                                                                      |
| `scale-ear` (v3)         | Fine as a quiz; gets the shared per-item accuracy panel only (no other change), since it costs a few lines once the SDK has it.                                                                    |

### Already great: skip

| Template                           | Why it's left alone                                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `accidental-helper`                | Narrow drill that does one thing; friction pass fixed its pacing (waits for Next).                       |
| `chord-change-minute` (v4)         | Four passes already, including mic chord checking: ahead of the "one-minute changes" apps.               |
| `chord-play-along` (v2)            | Charts with sections, repeats, styles, loop and transpose: already iReal-style; more would be clutter.   |
| `chord-voicing-lab` (v2)           | Voice leading across guitar, uke and keys is rarer than anything competitors offer.                      |
| `chromatic-tuner` (v3)             | Instruments, transposing winds, reference pitch, eased needle, hold timer: matches dedicated tuner apps. |
| `echo-phrase` (v2)                 | Its rhythm-then-pitches design is unusual and the friction pass fixed its layout.                        |
| `improv-jam-tracks` (v2)           | 12 keys, many feels, scale display: covers what jam-track apps do.                                       |
| `intonation-long-tones` (v2)       | Temperaments, transposition and a sharp/flat map: beyond Tonal Energy's analysis view.                   |
| `key-signature-writer` (v2)        | Writing on a staff (rare among competitors) with lab.review; empty-Check bug fixed.                      |
| `keyboard-note-finder` (v2)        | Both directions plus a sprint with Stop; matches musictheory.net's keyboard drills.                      |
| `looper` (v4)                      | Four passes; more than most looper apps.                                                                 |
| `metric-modulation-metronome` (v2) | Niche drill with no real competitor; friction pass cleared its jargon.                                   |
| `note-reader` (v2)                 | MIDI, mic answers, a Race mode with stars: matches note-reading apps.                                    |
| `offbeat-click-ladder` (v2)        | The friction review's model first screen.                                                                |
| `polyrhythm-trainer` (v3)          | Two-handed scoring per voice: past polyrhythm apps.                                                      |
| `pop-schema-ear` (v5)              | Five passes; ten genres of named progressions.                                                           |
| `practice-randomizer` (v2)         | Lockable progressions, rhythms and licks: nothing comparable.                                            |
| `practice-timer` (v2)              | Simple on purpose; journal apps add accounts and goals that belong in the app, not a tool.               |
| `rhythm-reading` (v2)              | Per-note ms scoring, mic calibration, sight-reading mode: past rhythm-reading apps.                      |
| `roman-numeral-decoder` (v2)       | Lowest friction of its group; both directions, review.                                                   |
| `score-player` (v2)                | Thin wrapper over `<lab-sheet>`, which already has looping, speed trainer, parts and wait mode.          |
| `sight-reading-placement` (v2)     | A placement test is unusual and already levelled and scored.                                             |
| `sing-back` (v2)                   | Levels, tolerance, cents per note, trace: matches Sing Sharp-style pitch apps.                           |
| `song-chord-map` (v3)              | Has its own robustness plan ([song-chord-map-robust.md](../../../plans/songs-and-scores/song-chord-map-robust.md)).                      |
| `spaced-repetition-quiz` (v3)      | FSRS scheduling; its open item is a WebKit layout bug, tracked in the handoff.                           |
| `tab-riff-trainer` (v5)            | Five passes, just reworked.                                                                              |
| `tempo-switch-practice` (v2)       | Clean flow, called out as a model first screen.                                                          |
| `trade-fours` (v2)                 | No direct competitor; the friction pass fixed its layout.                                                |
| `transcribe-helper` (v4)           | Four passes; matches Transcribe!-style loopers for a passage.                                            |
| `vibrato-range-coach` (v3)         | Just reworked (v3).                                                                                      |
| `video-loop-practice` (v2)         | Rides on the host player, which already has loop, speed and reps.                                        |
| `vocal-warm-ups` (v1)              | New, built from singer apps' warm-ups; give it real use before another pass.                             |
| `wait-mode-play-along` (v2)        | Wait mode, per-hand practice, in-time scoring: the Synthesia/Flowkey core.                               |

## 2. Research

Read 7 December 2026, mostly product pages, help pages, app-store listings and GitHub READMEs. Paraphrased; nothing
copied. Where a page couldn't be read, that's said. Every app below is a commercial product; we take ideas
(features, defaults), never names, text or looks.

### Interval and chord ear training

- **ToneDear, intervals** (<https://tonedear.com/ear-training/intervals>): presets plus a checkbox per interval
  up to the major 9th; ascending, descending, both or harmonic; a fixed-root toggle; auto-advance after a right
  answer; hotkeys; a **results table per interval** (heard, wrong, % right).
- **ToneDear, chords** (<https://tonedear.com/ear-training/chord-identification>): 17 chord types including
  sus2, sus4, dim7, minor-major 7th and sixths; **inversions** (root, first, second, third) selectable; per-chord
  results table.
- **teoria** (<https://teoria.com/en/help/exercises/ie2.php>): answer by name, note, on-screen keys or a MIDI
  keyboard. Compound intervals reported by a search summary only (page not rendered).
- **musictheory.net** (<https://www.musictheory.net/faq>): settings inside each exercise, shareable configured
  links, a challenge mode. Exercise options are drawn by script, so not read.
- **Perfect Ear** (App Store listing id1440768353): chord drills with inversions; custom chords and scales;
  streaks and a practice dashboard. Per-item stats not confirmed.

What we lacked: memory of how each item goes (we only had score and streak), weighting toward weak items, and
for chords, inversions and the "colour" chords. We already had custom sets, compare-after-answer and number keys.

### Functional (scale-degree) ear training

- **Functional Ear Trainer** (App Store id1088761926, and <https://www.miles.be/software/34-functional-ear-trainer-v2>):
  cadence then a note, then resolution; custom levels; **two notes at once** in advanced mode; melodic dictation
  in recent versions; stats per level.
- **NaturalEar** (<https://posmlabs.github.io/NaturalEarTrainer/>), describing the same method: start with a few
  degrees, then add notes, octaves, keys and chromatic notes, and gradually take the support away.

What we lacked: anything past one note per question, and per-degree history beyond this session.

### Fretboard trainers

- **FredsBoard** (App Store id6757344687): untimed and timed modes; string groups and custom zones; mic input
  with "one fret off" and "right note, wrong octave" hints; per-note accuracy, a heatmap, adaptive practice.
- **StringKick** (<https://www.stringkick.com/fretboard-note-trainer/>): name the note; play or tap a requested
  note; tap every place a note appears; custom strings and fret range.
- **boardr** (MIT, <https://github.com/VannRR/boardr>): any tuning, fret range, pitch detection with a
  semitones-away meter. **fret-flashcards** (MPL-2.0 web, <https://github.com/d-led/fret-flashcards>): 3–10+
  strings, bias toward the strings with most mistakes. **fretboard-trainer** (MIT,
  <https://github.com/dpapavas/fretboard-trainer>): staff note → find it.

What we lacked: other instruments, choosing strings, the reverse question, and answering on the instrument.

### Drones

- **TonalEnergy** (<https://www.tonalenergy.com/tet-user-guide-ios>): chord holds in **just** or equal
  temperament; many timbres; drones that **auto-transpose** each loop by an interval or round the circle of fifths.
- **JustDrones** (App Store id348861427): a **just-tuned** second drone (3rd, 4th, 5th), fine tune, separate
  volumes. Doctor Drone (search results only): just P5, M3, m3 added to the root.

What we lacked: our added fifth and third were equal-tempered, so the drone itself beat; no reference pitch; no
key stepping. Sampled cello drones (DroneTone, search only) are left for later: our drone is an oscillator.

### Metronomes

- **Soundbrenner** (<https://www.soundbrenner.com/pages/manual-the-metronome-app>): **tap a beat to cycle** its
  accent level or off.
- **Tempo Advance** (App Store id368169363), **Pro Metronome** (id477960671), **Poly Metronome** (id1449133515):
  per-beat levels (accent, normal, soft, silent), subdivisions (eighths, triplets, sixteenths), tempo automation,
  muted-bar trainers.
- Open source: **cwilso/metronome** (MIT, <https://github.com/cwilso/metronome>) for the look-ahead scheduling
  pattern (our clock already does this); **accelonome** (MIT, <https://github.com/raghavio/accelonome>).

What we lacked: per-beat accents, meters other than 4/4, and subdivisions. We already had the gap trainer, tempo
ramp and drift scoring, which most of these lack or charge for.

### Drum machines

- **driftbox** (MIT, <https://github.com/emmettl/driftbox>): off/on/accent steps, swing, 25 shipped songs.
  **Lumbeat** (App Store id725234217): 114 grooves in banks, humanize, fills. **Pop Drummer** (id6746682415):
  hundreds of grooves by feel.

What we lacked: a library. The SDK already had 20 grooves in `lab.patterns.grooves`; the pads just didn't use them.

### Libraries

Tone.js (MIT), VexFlow (MIT), pitchy (0BSD) are compatible with our rules; alphaTab is MPL-2.0 and needs a
visible credit; aubio is GPL-3.0, so not for us. **No open-source code was copied in this pass**: every change is
our own code on our own SDK.

## 3. What changed

### SDK (`packages/sdk`, documented in REFERENCE.md, with unit tests)

| Piece                                        | What it is                                                                                                                                                                                                                  | Tests                    |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `lab.tally(saved?)` (`src/tally.ts`)         | Per-item accuracy kept in the tool's saved data (each item's last 20 answers as `"1101…"`), `pick()` that asks missed items about four times as often as known ones and never repeats, `weakest()`, `entries()`             | `tally.test.ts`          |
| `<lab-accuracy>` (`ui/elements/accuracy.ts`) | One row per item: name, bar, %; good/fair/weak colours that follow light and dark; screen readers hear "minor 3rd: 7 of 10 right"                                                                                           | `beats-accuracy.test.ts` |
| `<lab-beats editable levels>`                | Beats have levels (accent, normal, silent); with `editable` each dot is a button that cycles them; `.levels`, `.level(beat)`, `change`; silent beats draw as a dashed ring; the dots follow `setMeter` even without `clock` | `beats-accuracy.test.ts` |

An SDK change ships to the sandbox and the Worker (REFERENCE.md feeds the AI builder).

### Templates (all on `claude/template-competitors`, e2e in `tests/e2e/competitor-templates.spec.ts`)

| Template            | Version | Changes                                                                                                                                                                                                                                                                                                                                                          |
| ------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `interval-ear`      | 2 → 4   | "Your intervals" card (closed) with accuracy per interval, summary naming the two weakest; missed intervals asked more often (can be turned off); compound intervals (9ths to two octaves, with their usual names); Mixed direction. v4: under Advanced, always start from C, and go on by itself 1.5 s after a right answer (a wrong one still waits for Next). |
| `chord-quality-ear` | 2 → 4   | Sus2, sus4, 6, m6, dim7, minor-major 7th, 7sus4 (new "Sus, sixths, more 7ths" set); Voicing: root position, inversions too (named in the answer), open; accuracy per chord type and weighting. v4: always build on C, and go on by itself after a right answer.                                                                                                  |
| `functional-ear`    | 2 → 3   | Notes per question (1–3, under Advanced), named in order with "Now note 2 of 3", resolving from the last note; the session chips became a saved accuracy card per degree and mode, with weighting.                                                                                                                                                               |
| `scale-ear`         | 3 → 4   | Accuracy card per scale and weighting only.                                                                                                                                                                                                                                                                                                                      |
| `fretboard-finder`  | 2 → 3   | Name it / Find it; Find it by tapping the fret or, with Listen, playing it (any octave counts; near misses get "1 fret too high" hints, not a wrong answer); Show me; guitar, bass, ukulele; strings to practise; accuracy per string and weighting. Adds the microphone permission (asked only on Listen).                                                      |
| `intonation-drone`  | 2 → 3   | Added notes tuned pure by default (5/4, 6/5, 3/2), or equal; major and minor chord drones; A4 reference 415–466 Hz; move through the keys (fifths, fourths, half steps, random) every 10–120 s.                                                                                                                                                                  |
| `gap-click-ramp`    | 2 → 3   | Tap a beat dot to accent or silence it (saved); beats in a bar 2–7; subdivide into eighths, triplets or sixteenths (softer clicks).                                                                                                                                                                                                                              |
| `groove-pads`       | 2 → 3   | 14 grooves in three groups (ours plus the SDK's 4/4 grooves mapped onto the pads); Ride and Shaker rows; older five-row saved patterns still open.                                                                                                                                                                                                               |

Existing tests updated for intended changes: `friction-ear.spec.ts` (functional ear's question is now
`current.degrees`), `friction-intonation.spec.ts` (the drone says "+ pure fifth").

### Checked

- `npm run typecheck`, `npx vitest run` (1220 passed), Worker tests (191 passed).
- e2e on spare ports: the new spec (9 tests; 3 repeats clean, the fixed-root/auto-advance one 2 repeats), `friction-ear`, `-reading`, `-rhythm`,
  `-intonation`, `merge-gap-click-ramp`, `quick-wins`, `ux-batch-2`, `mobile`, `resume`, `full-screen`,
  `settings`, `today`, `calendar`, `lessons`, `library` (one export test flaked under load and passed alone).
- Screenshots of all eight at 1280 and 390 px, light and dark: no sideways scroll, new cards readable in both.

### Not checked

- Real audio by ear (pure vs equal drones, subdivisions), real pitch detection beyond Chromium's fake A4
  microphone, iPhone WebKit, a real MIDI keyboard.

### Left for later (from the research, not built)

- A sampled cello drone (needs a long sustained sample; ours is an oscillator).
- Tempo automation by time and random muted beats in the metronome.
- Groove fills and humanize in Groove Pads; triplet-feel grooves (shuffle, 12/8) need a 12-step grid.
- A fretboard heatmap per fret (we keep accuracy per string only).
