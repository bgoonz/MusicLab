# musictheory.net: what our SDK can't do yet

8 December 2026. I went through every public page on musictheory.net. That's 25 exercises, 6 calculators, 4 tools
(Tempo Tapper, Staff Paper Generator, Pop-up Piano and Code Checker), the Exercise Customizer with each exercise's
options, and the 41 lessons. I checked each one against `packages/sdk` on `main`. robots.txt was respected; it
only blocks `/ads`, `/prefs`, `/v0`–`/v3` and `/s/`. The option lists come from the site's own menus and its
script labels. I copied no code or text.

**Status (8 December 2026): done.** Gaps 1–11 are built (gap 12 skipped, as recommended), on branch
`claude/mtn-gaps`:

- SDK: `clef="grand"` and the soprano, mezzo-soprano, baritone (C and F), sub-bass and French violin clefs;
  `labels` under notes; one `names` option for note names (`lab.theory.noteLabel`, keyboard and fretboard
  labels, `lab.tuning`); `lab.theory.numeral` / `analyze` / `numerals` (figures, secondary chords, mixture,
  N6, augmented sixths); `lab.theory.toneRow`; `lab.pdf` with `lab.export({ type: "pdf" })`; fretboard
  `starts` for banjo; 11 more sampled instruments. Key signatures still draw wrongly on the six rarer clefs
  (an abcjs limit, noted in REFERENCE.md).
- App and Worker: **Link with settings** on tool, practice and Community pages (gap 8); completion codes
  carry each drill's reported score (version 2 codes, gap 7).
- New templates: Interval Reader, Chord Reader, Scale Reader, Key Signature Reader, Staff Writer,
  Keyboard Shapes, Fretboard Shapes, Note Ear Trainer, Theory Calculator, Staff Paper and Tone Row Matrix
  (Tone Row Matrix removed 8 December at Bryan's request; `lab.theory.toneRow` stays in the SDK);
  Roman Numeral Decoder gained a Chromatic level. Each has a challenge mode where it's a quiz.

**Verdict.** Most of musictheory.net can already be built with the SDK. The exercises map onto `<lab-staff>`,
`<lab-staff-input>` (including `key-signature`), `<lab-keyboard>`, `<lab-fretboard>`, `lab.sound`, `lab.midi`,
`lab.theory`, `lab.tally` and `<lab-accuracy>`. Tap tempo is in `<lab-tempo>`. The real gaps are below, ranked by
how many musictheory.net features each one blocks.

## SDK gaps

| #   | musictheory.net has                                                                                                                                                                                                                                                                          | We have                                                                                                                                                                                                                     | What to add                                                                                                                                      | Size         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| 1   | A **grand staff** option on every staff exercise and calculator.                                                                                                                                                                                                                             | One staff per `<lab-staff>`, `<lab-score>` and `<lab-staff-input>`. A grand staff needs hand-written ABC (`%%score`) or a MusicXML file in `<lab-sheet>`.                                                                   | `clef="grand"`, with notes split at middle C (or by a `/` hand marker). Also in `<lab-staff-input>`.                                             | Medium       |
| 2   | **Clefs:** treble, bass, alto, tenor, soprano, mezzo-soprano, baritone, sub-bass and French violin.                                                                                                                                                                                          | `treble`, `bass`, `alto`, `tenor`, `treble-8` and `percussion` (`notation.ts` `CLEFS`).                                                                                                                                     | The five C and F clefs on other lines. First check which ones abcjs can draw.                                                                    | Small–medium |
| 3   | **Roman numeral analysis** in a key: inversion figures (V6/5, I6/4), secondary dominants and leading-tone chords (V/V, vii°/V), mixture (♭III, ♭VI), the Neapolitan (N6) and augmented sixths (It, Fr, Gr and Swiss). Also lessons on cadences, non-chord tones and second-inversion triads. | tonal's `RomanNumeral` reads a numeral but doesn't build its chord in a key or read figures. `lab.randomizer` accepts only its own set, with no figures, N6 or augmented sixths. No template covers N6 or augmented sixths. | `lab.theory.numeral("Gr6", "C")` returning notes, root, bass and quality, and the reverse `lab.theory.analyze(notes, key)` returning `"V6/5/V"`. | Medium       |
| 4   | **Labels on the staff:** a numeral, figure, interval number or scale degree under each note, as in the analysis calculator and the lessons.                                                                                                                                                  | The `notes` syntax has no labels; only hand-written ABC (`"^text"`, `w:`) does.                                                                                                                                             | A `labels="I IV V6 I"` attribute, or `.label(i, text)`, on `<lab-staff>` and `<lab-score>`.                                                      | Small        |
| 5   | **Note-naming systems:** fixed do (Ti or Si), Ut, movable do with La- or Do-based minor, chromatic syllables (di, ra, me…), German names (H), scale-degree names, pitch-class integers (t, e), Helmholtz octave names (Great, Contra, one-line) and a choice of middle C (C3, C4 or C5).     | `lab.tuning` `names`: `letter`, fixed-do `solfege` and major `movable-do`. `<lab-keyboard labels>` and `<lab-fretboard labels>` show letters only.                                                                          | One `names` option, shared by `lab.tuning.name`, the keyboard and fretboard labels, and a helper that names answer buttons.                      | Small–medium |
| 6   | **Printing:** the Staff Paper Generator (a PDF for blank staves or piano), and printing a progress report.                                                                                                                                                                                   | The sandbox blocks `window.print()`, and `lab.export` has no PDF (only SVG, PNG and the rest).                                                                                                                              | `lab.export({ type: "pdf" })`, where the app turns SVG pages into a PDF, or a `lab.print(svg)` that the app prints.                              | Medium       |
| 7   | **Results a teacher can check:** each exercise gives a verification code, a Code Checker validates it, and the progress report can be signed.                                                                                                                                                | `lab.result` saves to the app. A student has nothing to hand in that a teacher could check.                                                                                                                                 | A signed result code from the Worker, plus a check page. Fits the Teacher plan and the teacher pilot. Mostly app and Worker work, not SDK.       | Medium–large |
| 8   | **Customized-exercise links:** the Exercise Customizer makes a permanent URL that opens with those settings.                                                                                                                                                                                 | Presets reach a tool only through a routine.                                                                                                                                                                                | "Copy link with these settings" on any tool, using the tool's `lab.settings`. App work.                                                          | Small–medium |
| 9   | **Instruments for ear training:** woodwinds, brass, the sax family, strings, banjo, mandolin and ukulele.                                                                                                                                                                                    | 19 sampled instruments. Missing: oboe, bassoon, French horn, tuba, piccolo, soprano, tenor and baritone sax, viola and banjo. Ukulele and mandolin aren't in General MIDI.                                                  | Add rows to `sound-catalog.ts` and rerun `scripts/render-sounds.ts`. This makes the sound library bigger to deploy.                              | Small        |
| 10  | **Fretboards** for banjo (its short 5th string), mandolin, 7-string guitar and 5- and 6-string bass.                                                                                                                                                                                         | `<lab-fretboard tuning>` handles any number of strings, up to 24 frets. A string that starts partway up the neck isn't possible.                                                                                            | `start` frets per string. Niche.                                                                                                                 | Small        |
| 11  | A **twelve-tone matrix** (P, I, R and RI).                                                                                                                                                                                                                                                   | Nothing ready-made, but it's about 20 lines of tool code.                                                                                                                                                                   | Optional: `lab.theory.toneRow(row)`.                                                                                                             | Small        |
| 12  | **Triple and quadruple sharps and flats** in the calculators.                                                                                                                                                                                                                                | tonal can spell them, but abcjs draws only doubles.                                                                                                                                                                         | Not worth doing.                                                                                                                                 | —            |

## Already possible; only a template is missing

These need no SDK work. Each is one tool made from the parts we already have:

- **Staff identification** of intervals, scales and chords. `note-reader` covers notes, and `key-signature-writer`
  writes key signatures but doesn't identify them.
- **Staff construction** of notes, intervals, scales and chords with `<lab-staff-input>`. Only key signatures have
  a template.
- **Keyboard and fretboard identification** of intervals, scales and chords. `keyboard-note-finder` and
  `fretboard-finder` cover single notes.
- **Note ear training**, meaning naming a single note by ear, and **keyboard ear training**, meaning hearing a note
  and pressing its key.
- **Calculators:** interval, scale and chord. Accidentals are covered by `accidental-helper` and analysis partly by
  `roman-numeral-decoder`.
- **Challenge mode**, with a time limit, a question limit and a best score kept, is ordinary tool code with
  `lab.save` or `lab.memory`.

## Not worth copying

- **Pop-up Piano** opens a separate window; `<lab-keyboard>` in a tool covers it.
- **Animated lessons** are old Flash animations converted to the web. Our lessons are a separate app feature, not an
  SDK gap. The pieces they would need are gaps 1–4.

## Suggested order

Do gaps 1, 2, 4 and 5 first: they are notation and naming work in `notation.ts`, `<lab-staff>` and `lab.tuning`,
and they unlock the most exercises. Gap 3 comes next and also strengthens `roman-numeral-decoder` and
`functional-ear`. Gap 9 is a script run. Gaps 6–8 are app or Worker work, so they need Bryan's priority call
alongside the Teacher plan.
