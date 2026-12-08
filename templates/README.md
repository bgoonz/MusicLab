# Templates

Starter tools written against the [Practice SDK](../packages/sdk/REFERENCE.md). They do two jobs:

1. **Library starters:** the tools every user sees first.
2. **AI examples:** when someone asks for a new tool, the generator gives the AI the templates
   closest to the request. The AI copies what it sees, so templates have to show the patterns
   we want, not just work.

| Template | Category | Shows |
|---|---|---|
| `gap-click-ramp` | Metronome | `onBeat`, `<lab-beats editable>` (tap a beat to accent or silence it; `beats.level(beat)` decides each click, `.levels` saved), beats in a bar with `setMeter`, softer subdivision clicks between beats, count-in, `setBpm(bpm, time)` on a downbeat, silent bars, saving a best; optional beat tapping (pad, Space or `lab.mic` onsets) scored with `lab.score.drift` one beat after each cycle (rushing or dragging, where the player was when the click came back) and a per-beat early/late chart; mic opened only on demand; settings in an Advanced `<details>` |
| `offbeat-click-ladder` | Metronome | `every("16n")` plays an offbeat with an optional reference beat for the first bar, then returns to quarter notes after the round |
| `metric-modulation-metronome` | Metronome | `setTempoMap` inside a looping `setRange`, audio-clock cues spaced at the upcoming tempo, and guide reduction by pass |
| `tab-riff-trainer` | Technique | `<lab-tab>` riffs (string and fret pairs, chords, bass), `<lab-note-highway for>` a `<lab-fretboard>` so notes fall onto their frets, a loop by `setRange({ beats })` with each pass's sound and notes scheduled on `passStart`, a tempo change held for the next pass with `setBpm(bpm, time)`, the playing note lit from `inputTime()`, one Start/Stop button |
| `tempo-switch-practice` | Metronome | Shuffling a set of tempos without replacement, count-in-only playback, and per-tempo self-ratings reported with `lab.result` |
| `chord-play-along` | Play-along | One box for plain chords or a full chart: `lab.charts.parse` (sections, repeats, endings, shared bars) with its error shown as typed, played by `lab.band` (walking or roots bass), `setMeter(3)` for a waltz groove, section styles (`[B: bossa]`) and time signatures (`chart.meterMap` to `setTempoMap`), muting `band.parts` so the player takes the chords or drums, next-chord preview and a visible count-in, looping the hard part with `setRange` (bars picked by clicking, repeat count, tempo ramp per pass), `lab.clock.speed`, through the keys with `lab.patterns.transposeChord` |
| `groove-pads` | Play-along | `every("16n")`, `<lab-pads>`, a groove library read from `lab.patterns.grooves` onto the pads (each drum on its nearest row), older saved patterns padded to the new rows, drums, 16th swing, autosaved pattern, the band dropping out via a `lab.parts` part muted on downbeats, drift scored with `lab.score.match` |
| `video-loop-practice` | Play-along | `lab.video` with any YouTube, TikTok, Facebook or Instagram link: `read()` to check a link and show what the site allows, `show()` with a passage, repeat and gap, the app's player under the video owning the passage controls, the tool's Advanced passage applied with `set()` and kept in step with `state.start`/`end`/`gap`, Clean rep waiting for `state.loaded`, counting `state.passes` toward a rep goal, falling back to manual counting where a site can't be controlled |
| `song-chord-map` | Ear training | `lab.media.transcribe` and `lab.theory.chordTimeline` turn a passage into a chord chart (sevenths, sus, slash chords), spelled again from `root`/`quality`/`bass` when transposed. A media lane follows playback and transposition. |
| `transcribe-helper` | Ear training | `lab.media` for working on a passage of your own recording: section markers saved with the recording (`lab.media.markers`), `loopBetween` to loop a phrase slowed down, the speed trainer (`set({ trainer })`, speed up each pass, best speed in `lab.result`), drawing `lab.media.peaks` on a canvas and choosing the passage by dragging, `<lab-keyboard sound>` to find notes, `lab.media.transcribe` to guess the looped phrase's notes, notes saved per recording within the 100 KB limit; leaves speed/transpose/Hear/gap/mirror to the app's player |
| `rhythm-reading` | Rhythm | ABC notation, `lab.score.match` for per-note early/late and per-bar scores (taps via `inputTime()`, mic attacks via `onOnset`), an early/late timeline, `lab.mic.calibrate()` for mic timing, multi-phase runs, one-take sight-reading on `<lab-score>` with a `lab.random.seeded` passage or an imported excerpt (`"excerpt": true`, `lab.excerpt`), replaying taps over the written rhythm |
| `chord-quality-ear` | Ear training | Quiz loop, `chordNotes` (sus, sixths, dim7, minor-major 7th too), inversions and open voicings by moving chord tones an octave, broken vs block playback, user-selectable answer set, `lab.tally` + `<lab-accuracy>` per chord type with weak ones asked more often |
| `interval-ear` | Ear training | Quiz loop, `sequence`, `intervalName`, compound intervals to two octaves, mixed direction, `lab.tally.pick` so missed intervals come back more often (never the same twice), `<lab-accuracy>` in a closed card whose summary names the weakest |
| `scale-ear` | Ear training | `scaleNotes`, up/down playback, a drone under a melody, `lab.tally` + `<lab-accuracy>` per scale |
| `trade-fours` | Rhythm | `lab.band` + a `lab.parts` bandmate, `lab.patterns.rhythm` phrases with pitches added, `expected({ pass })` and `lab.score.match` per trade, echo vs answer scoring, tap or mic input |
| `chord-voicing-lab` | Theory | `lab.voicings` (`guitar`, `keyboardVoicings`, `voiceLead`, `movement`), `<lab-fretboard>` marks for a shape, `<lab-keyboard>` highlights, cycling alternatives, tempo under Advanced |
| `practice-timer` | Technique | Wall-clock timing without the music clock, a session log in saved data |
| `intonation-drone` | Technique | `drone` handles given frequencies (`"221.000Hz"`) so added notes are tuned pure (5/4, 3/2) or equal, a reference pitch through `lab.tuning.frequency`, triad drones, retuning live, stepping through the keys from a `requestAnimationFrame` loop |
| `note-reader` | Sight-reading | `<lab-staff>`, `<lab-keyboard midi>` with `lab.midi`, pitch-class answers, response times; a Race mode (wall-clock race with stars, bests per clef and race kept in saved data) and microphone answers (a steady pitch, re-attacked before it counts again) under Advanced |
| `chromatic-tuner` | Technique | `<lab-tuner instrument>` with `lab.tuning.instruments` (guitars, basses, ukuleles, strings, winds), reference pitch, whole cents, a Start/Stop over `lab.mic.start/stop` + `onChange`, a reference tone at `lab.tuning.frequency` played as `"82.4Hz"`, and an optional long-tone hold timer on its `pitch` events with a grace period and best hold |
| `intonation-long-tones` | Technique | `lab.tuning` options (temperament, reference, transposing instruments, solfège) shared by `<lab-tuner>`, one Start for `lab.mic` and an optional drone at `lab.tuning.frequency`, held tones measured with `lab.analysis.pitchTrace` and `stability`, a per-note sharp/flat map |
| `vibrato-range-coach` | Technique | A guided round for singers: `lab.sound.note` plays the target, readings are ignored while it sounds, then a held note fills a bar and is judged by `lab.analysis.vibrato` and `stability` against the target; three-zone meters in plain words, `<lab-pitch-trace live targets>`, a two-step Find my range that sets the starting note, Next note a half step at a time |
| `vocal-warm-ups` | Technique | Warm-up patterns moved a half step at a time through the singer's range and back down: keys planned so the pattern's top and bottom notes stay inside it, `lab.sound.sequence` cues spelled in each key with `Note.transpose`, a siren as a `drone` sliding with `setPitch(note, seconds)`, the range set by voice type, by hand, or by singing it (`lab.analysis.range` over `lab.mic.onPitch` readings), kept in saved data |
| `fretboard-finder` | Theory | `<lab-fretboard>` marks, showing every position of a note, rebuilt for guitar, bass or ukulele tunings; Name it or Find it (the fretboard's `note` event, or a steady `lab.mic.onPitch` reading with near-miss hints), strings to practise as `.lab-chips`, `lab.tally.pick` by string |
| `key-signature-writer` | Theory | `<lab-staff-input key-signature>` with its `.signature` (`key`, `minor`, `inOrder`), the answer shown by setting `.value`, feedback that names the key written instead, `lab.review` of missed keys |
| `interval-reader` | Sight-reading | Two notes on `<lab-staff>` (any clef from `lab.notation.clefs`, the grand staff, `clefTopLine` to keep them on the staff), melodic up/down or harmonic, simple or compound, with augmented/diminished, spelled by `Note.transpose` so C to E♭ is a minor 3rd; an optional key signature (`key`); one button per interval or quality-then-number rows for big sets; note names as `labels` after answering; `lab.tally.pick` + `<lab-accuracy>`; `lab.review`; a 60-second or 20-question challenge with bests in `lab.save` |
| `chord-reader` | Sight-reading | A chord on `<lab-staff>` from `Chord.getChord` (triads, the sevenths, sus), close on one staff or spread over the grand staff, inversions named in words or figured bass (6, 6/4, 6/5, 4/3, 4/2), root by letter keys (# and - for accidentals) and quality by 1–9, `noteLabel` naming systems (German, fixed do), a slash-chord label under the chord after answering, `lab.tally` per quality, `lab.review`, the challenge |
| `scale-reader` | Sight-reading | A scale from `Scale.get` written up, down or up and back down (melodic minor with its classical descending form), with or without its key signature (the parent major of each mode or minor), scale degrees (♭3, ♯4) as `labels` under the notes, two staves for up-and-down on a phone, major, three minors, modes and pentatonics as presets or a custom set, tonic by letter keys and type by 1–9, `lab.tally`, `lab.review`, the challenge |
| `key-signature-reader` | Theory | The reverse of `key-signature-writer`: a key signature alone on `<lab-staff>` (an invisible `x` rest via `notesToAbc` + `abc`), the major key, the minor key, either, or both, sharps/flats/both up to N, tonics as answers with letter keys, the tonics drawn and named after answering, a hint that teaches the rule (last sharp + half step, second-to-last flat, minor 3rd down), `lab.tally` per signature, `lab.review` by key name, the challenge |
| `keyboard-note-finder` | Theory | Rebuilding a component when an option changes, a timed sprint mode that Start/Stop toggles, Next after a wrong answer, and both directions: find a named note, or name the one lit key (`highlight` a MIDI number, answer buttons by pitch class) |
| `accidental-helper` | Theory | `lab.notation.keySignature` to decide sharp, flat, natural, or no sign, then `<lab-staff key>` so the note is spelled the way the key writes it |
| `echo-phrase` | Ear training | A two-pass `setRange`: the phrase played on one pitch, then tapped and scored with `lab.score.match`, then the same notes found in order on `<lab-keyboard>` |
| `roman-numeral-decoder` | Theory | `lab.theory.Key` for diatonic chords in major and (harmonic) minor, both quiz directions, presettable options, `lab.review` of missed numerals |
| `practice-randomizer` | Theory | `lab.randomizer`: `seeded(passage).prompt()` for a progression that starts at home and ends so it can loop (three-chord, diatonic, sevenths, or with a secondary dominant and a borrowed chord), a one-bar `rhythm.grid` for `lab.patterns.rhythm`, a scale lick, locking numerals and rolling the rest |
| `polyrhythm-trainer` | Rhythm | A polyrhythm as one clock bar (`setMeter(b)`) with the other voice scheduled at its downbeat, muting the voice the player takes, two-handed tapping scored per voice with `lab.score.match` and its per-pass tally, a `requestAnimationFrame` cursor driven by `inputTime()` |
| `functional-ear` | Ear training | One- to three-note questions answered in order, `lab.tally` + `<lab-accuracy>` per degree and mode, a I–IV–V–I cadence from `lab.voicings.voiceLead`, `sequence` with nested chords, scale degrees by semitones from the tonic, the answer walking stepwise to the tonic, `lab.review` of missed degrees per mode |
| `chord-change-minute` | Technique | `lab.voicings.guitar` with a ukulele `tuning` and `keyboard` voicings drawn on `<lab-fretboard>` and `<lab-keyboard>`, a bad symbol shown in a status line, a timed count with a per-pair history kept small in saved data, an optional click on `lab.clock`, v3: Check my chord with `lab.mic.start({ chords: true })` and `onChordPitches`, continuous feedback against the displayed shape until stopped; Start → Stop also cancels the count-in and ends a run early without saving it, common pairs and pace click under Advanced |
| `improv-jam-tracks` | Play-along | The whole jam as one `lab.band` chord list so the key changes exactly on the bar, roots moved by `Interval.distance` to spell chords in each key, scales on `<lab-keyboard>` or `<lab-fretboard>` by pitch class, a countdown to the next key, a Feel from `lab.patterns.styles` (gospel, slow blues, country, …) |
| `sight-reading-placement` | Sight-reading | Writing ABC from `lab.random.seeded` passages that get harder by level, one take each on `<lab-score clock>` with `setRange({ repeat: 1 })`, scoring after the last note with `lab.score.match` (taps, MIDI, keys or mic onsets with their pitch), passing or placing |
| `pop-schema-ear` | Ear training | `lab.band` looping a named progression from `lab.theory.Progression.fromRomanNumerals` across pop, rock, jazz, blues, classical, country, Latin, gospel, film and groove, a genre picker, four choices when the list is long, bars lit on the clock, `lab.review` by progression |
| `score-player` | Play-along | `<lab-sheet controls picker wait>`: the musician's MusicXML drawn by OpenSheetMusicDisplay and played with a cursor, bars looped with a speed trainer, parts muted, notes lit on `<lab-keyboard>` from `move`, wait mode on `lab.midi`, and the score gzipped into `lab.save` when it fits, plus a built-in sample score loaded with `.load(text)` for musicians without a file |
| `spaced-repetition-quiz` | Theory | An FSRS schedule from `lab.spaced` (box, due day and memory per card) in saved data, older Leitner saves carried over with `lab.spaced.fromBox`, decks generated with `lab.theory`, missed cards re-queued in the session, a debounced `lab.save`, `lab.review` prompts asked first |
| `wait-mode-play-along` | Play-along | Two `<lab-score>` staves (one per hand) whose `.notes` are grouped into steps by beat; wait mode moves only when every note of the step has come from `lab.midi` or `<lab-keyboard>`, with the other hand played for you and the keys to play hinted; play-in-time mode with a count-in, `<lab-note-highway>`, chords scored per note with `lab.score.match` and coloured on the staff by their worst note; an imported excerpt in place of the built-in passages; a new `<lab-keyboard>` when the range changes |
| `sing-back` | Ear training | One note, intervals and short melodies sung or played back, the `lab.mic.onPitch` stream cut into steady notes at silences and jumps, not listening while the reference plays, each note judged in cents within a chosen tolerance in any octave, `<lab-pitch-trace live targets>` while singing, the answer on `<lab-staff>`, levels that move up after three right and down after two misses, Skip, `lab.review` of missed notes and intervals |
| `looper` | Play-along | `lab.looper` with `"record"`, one big pedal that records, finishes, overdubs and cancels, with a ring for where the loop is: two ways to loop, with a click (a first layer in bars started on bar 1 of `lab.clock`, tap tempo, an optional count-in) or free, where `record({ at: "sound", quantize: "none" })` waits for the musician to play and `finish()` closes it. Overdubs of one or more passes, per-layer mute (number keys), volume, delete and waveforms from `peaks`, undo/redo, half speed and reverse, `save` as WAV and `keep` as takes, the space bar as the pedal and C for the click, the input folded away under Input, and Show the notes: `lab.looper.transcribe()` named with `lab.theory.chordsIn` |

## Conventions

- One focused job per tool, with a title and description a musician understands.
  `instructions` says how to practice with it, not how the code works.
- Start sound only from a user action (a play button, Start, a key press).
- Schedule sound with the `time` from clock callbacks; update the screen in `ui(() => …)`.
- Save what a returning user wants back: settings and bests, not every click. Restore it in
  `lab.load().then(…)`.
- Handle stop cleanly: clear highlights, reset text, stop drones.
- Make drills work in routines: declare presettable `settings` in the manifest (tempo, level,
  which items to practice) and apply `lab.settings` at startup when `lab.settings.preset` is
  true. Report the session with `lab.result(...)`: a one-line summary, attempts and correct
  answers or reps, a few measurements, and what was missed. Quizzes also set `"review": true`
  and ask the items in `lab.review` more often. `templates.test.ts` checks all of this.
- Use SDK components and `lab-*` classes before custom UI, so tools look like one product in
  both light and dark themes. Use theme variables (`var(--lab-accent)`) instead of fixed
  colours.
- Drills that practice part of a piece use `lab.clock.setRange` for count-in, looping and
  tempo ramps instead of counting bars by hand. Show bars to people from 1, show the pass and
  tempo while looping, and make the loop presettable (`loop`, `loopFrom`, `loopTo`, …) so
  routines can reopen it.
- Drills built on reading or playing music can take a passage the musician imported: declare
  `"excerpt": true`, use `lab.excerpt` when it's there (its meter, key, tempo and `toAbc()`), and
  keep the tool's own generated material for when it's `null`.
- Score timing with `lab.score.match`, not hand-rolled nearest-note code: show each note early
  or late in ms, count misses and extras, and summarise per bar. Mic times are already corrected
  for the device's measured latency; tools that score mic timing show whether it's measured and
  offer `lab.mic.calibrate()` with plain guidance (speakers on, no headphones, quiet room).
- Practicing with real recordings: a link goes through `lab.video` (check `capabilities`: only
  YouTube changes speed, Instagram can only be shown); a file the musician has goes through
  `lab.media`. Never embed or fetch media in the tool itself.
- No network, `localStorage`, dialogs or `eval`. `templates.test.ts` enforces this.

## Adding a template

1. Create `templates/<id>.html` with a manifest whose `id` matches the file name.
2. `npm run dev` picks it up in the playground sidebar without a restart.
3. `npm test` checks the manifest and the sandbox rules; `npm run test:e2e` checks it loads
   with no errors or warnings. Add an interaction test to `tests/e2e/templates.spec.ts` if
   it has behaviour worth protecting.
