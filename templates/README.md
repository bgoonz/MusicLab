# Templates

Starter tools written against the [Practice SDK](../packages/sdk/REFERENCE.md). They do two jobs:

1. **Library starters:** the tools every user sees first.
2. **AI examples:** when someone asks for a new tool, the generator gives the AI the templates
   closest to the request. The AI copies what it sees, so templates have to show the patterns
   we want, not just work.

| Template | Category | Shows |
|---|---|---|
| `gap-click-ramp` | Metronome | `onBeat`, count-in, `setBpm(bpm, time)` on a downbeat, silent bars, saving a best |
| `chord-play-along` | Play-along | Parsing chord symbols, `chord`/`note` on the clock, comping patterns, the shared drum grooves in `lab.patterns`, next-chord preview |
| `groove-pads` | Play-along | `every("16n")`, `<lab-pads>`, drums, 16th swing, autosaved pattern |
| `rhythm-reading` | Rhythm | ABC notation, `inputTime()` tap scoring in ms, mic attacks scored the same way (`onOnset`), multi-phase runs |
| `trade-fours` | Rhythm | Alternating turns on one clock, a groove under both with `lab.patterns.play`, `lab.score.performance` for an echo and `lab.score.timing` against a sixteenth grid for a free answer |
| `chord-quality-ear` | Ear training | Quiz loop, `chordNotes`, broken vs block playback, user-selectable answer set |
| `interval-ear` | Ear training | Quiz loop, `sequence`, `intervalName`, `pickNew` to avoid repeats |
| `scale-ear` | Ear training | `scaleNotes`, up/down playback, a drone under a melody |
| `practice-timer` | Technique | Wall-clock timing without the music clock, a session log in saved data |
| `intonation-drone` | Technique | `drone` handles, retuning live, an animation loop with `requestAnimationFrame` |
| `note-reader` | Sight-reading | `<lab-staff>`, `<lab-keyboard midi>` with `lab.midi`, pitch-class answers, response times |
| `tuner-long-tones` | Technique | `lab.mic` via `<lab-tuner>`, its `pitch` events, a hold timer with a grace period |
| `pitch-match` | Ear training | `lab.mic.onPitch`, waiting for a steady pitch, octave-independent cents scoring, not listening while the reference plays |
| `fretboard-finder` | Theory | `<lab-fretboard>` marks, showing every position of a note |
| `chord-voicing-lab` | Theory | `lab.theory.voiceLead` and `voicing` for close, drop 2, shell and spread shapes, `guitarLead` shapes on `<lab-fretboard>`, held vs moved notes, a progression looped on the clock |
| `roman-numerals` | Theory | `lab.theory.romanToChord`, `chordToRoman` and `diatonicNumerals`, a decoder and a two-way quiz with review of missed numerals |
| `keyboard-note-finder` | Theory | Rebuilding a component when an option changes, a timed sprint mode |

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
- No network, `localStorage`, dialogs or `eval`. `templates.test.ts` enforces this.

## Adding a template

1. Create `templates/<id>.html` with a manifest whose `id` matches the file name.
2. `npm run dev` picks it up in the playground sidebar without a restart.
3. `npm test` checks the manifest and the sandbox rules; `npm run test:e2e` checks it loads
   with no errors or warnings. Add an interaction test to `tests/e2e/templates.spec.ts` if
   it has behaviour worth protecting.
