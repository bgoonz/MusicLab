# SDK: notation, scores and imported music

> **11 December 2026.** Built and live: staff input including key signatures, `<lab-tab>` with techniques, a playhead and `highlight`, falling notes along a fretboard, Guitar Pro and text-tab import, excerpt fret data, and `<lab-sheet>`. Still open: choosing the string under a staff, MIDI import with several parts, finger numbers drawn on the score, PDF scores. A line below that says "not deployed" or "still open" for those built pieces is out of date; this note wins.


Proposals for showing and entering music, and for bringing in music from outside. Today the SDK
renders ABC notation (`lab.notation`, `<lab-staff>`), has an interactive `<lab-score>` (playhead,
measure selection, notes coloured by timing result, measure anchors), shows shapes on `<lab-fretboard>`
and `<lab-keyboard>`, and gives tools one part of an imported MusicXML file as `lab.excerpt`. Since
3 December it also has staff note entry, open-position tab and a falling-note view (below), and spells
staff and score notes against the key signature (`d2f25d2`, deployed in `a2f6250`).

Sources: [practice tools survey](../../archive/ideation/reports/Music%20practice%20tools%20survey.md) (S),
[SDK expansion](../../archive/ideation/sdk-expansion.md) (X), [custom tool ideas](../../archive/ideation/custom-tool-ideas.md) (C).
Status: **Open** unless marked.

## From the practice tools survey (December 2026)

### 1. Writing notes on a staff (9 surveyed tools)

musictheory.net and Tenuto's staff construction, teoria's four-voice dictation, dictation in EarMaster
and Auralia, Perfect Ear's rhythm writing, Groove Scribe's drum grid, and the editors in Flat and
Noteflight all let the musician write an answer. The staff and score components only display.

- **Proposal:** `<lab-staff-input>`: click or tap to place a note, arrow keys to move it by step,
  keys for accidentals and durations, a chord mode, a key-signature mode, and a rhythm-only mode on
  one line. Value as note names and durations (the same format `<lab-staff>` takes). Fires `change`.
  Must work by keyboard and screen reader (announce "E4, quarter note").
- **Shipped 3 December** (`baa4687`, deployed in `81e8de8`; VoiceOver and touch on a real phone unverified): `<lab-staff-input>` with tap and keyboard entry, lengths and
  dots, rests, bar lines, accidentals drawn against the key, chords, a `rhythm` mode, and spoken
  changes. `<lab-staff notes>` takes lengths (`E4:2`) too. The `key-signature` mode was added 4 December
  (committed `fb6f933`, live): sharps or flats tapped or typed in order, read back as the key they make.
- **Unlocks:** staff construction (the community starters already planned), melodic and rhythmic
  dictation, writing exercises for theory classes.
- **Layer:** SDK/UI only.

### 2. Guitar and bass tab (7 surveyed tools)

Songsterr, Guitar Pro, Soundslice, Yousician, Rocksmith+, Fender Play and Simply Guitar all show tab.

- **Proposal:** a tab staff in `lab.notation` (`staff(el, items, { tab: true, tuning })` and a
  `<lab-score tab>` mode under or instead of standard notation), with fret numbers from
  `lab.voicings.guitar` shapes or from string and fret pairs, bends, slides and hammer-ons as symbols,
  and the same playhead and colouring as `<lab-score>`. abcjs already draws tab for some instruments;
  check whether it is enough before writing a renderer.
- **Shipped 3 December** (`11f5552`, deployed in `81e8de8`): abcjs's tab was enough for open-position tab, so `tab="guitar"`
  | `"bass"` with `tuning` and `capo` on `<lab-staff>` and `<lab-score>`, and `tab` in
  `lab.notation.staff`. In `<lab-score>` the fret numbers take the marks, playhead and `hide` of their
  notes. **Added 4 December** (live): `<lab-tab>`, a renderer of our own for tab
  without the staff, taking string and fret pairs (`3@6`) or a pitch on a chosen string (`G3@4`).
  **Added 6 December** (SDK wave 1, `027699a`, live): bends (`7@2b`, `b1`…), hammer-ons
  (`5@3h`), pull-offs (`7@3p`) and slides (`5@3s`) on `<lab-tab>`, drawn as an arrow with "full"/"½",
  a slur marked H or P, and a line, each with screen-reader wording ("hammer-on to fret 7").
  **Still open:** choosing the string under a staff (abcjs always takes the highest string that can
  play a note). A playhead, `highlight(i, mark)`, vibrato, dead notes, palm mute and harmonics shipped in `88daaf7`.
- **Layer:** SDK/UI only.

### 3. A falling-note view (Synthesia, Playground Sessions, Rocksmith+)

- **Proposal:** `<lab-note-highway>` bound to the clock and a list of expected notes, drawing notes
  falling onto `<lab-keyboard>` (or along fretboard strings), coloured by `lab.score.match` results.
- **Shipped 3 December** (`98d5630`, deployed in `f63e6ab`): `<lab-note-highway for="keys">` falls onto a `<lab-keyboard>`
  (measuring its keys, so it follows the octave window on a phone), timed on `lab.clock.inputTime()`,
  coloured by `mark(result)`. Falling along fretboard strings shipped (`fa59b15`, `<lab-note-highway for="neck">`).
- **Layer:** SDK/UI only.

### 4. More from imported files (6 surveyed tools)

`lab.excerpt` gives one part. Synthesia opens MIDI files; Songsterr, Guitar Pro and Soundslice open
Guitar Pro files; MuseScore and Hookpad play every part.

- **Proposal:** import standard MIDI files and Guitar Pro (`.gp`, `.gpx`, `.gp5`) in the host, and
  give an excerpt several parts: `lab.excerpt.parts[]` with names and instruments, so a tool can play
  the band from the other parts while the musician plays theirs ("play your part with the ensemble",
  C). Meter changes should reach the clock (see [timing and sound](sdk-timing-and-sound.md)).
- **Layer:** host (parsing, same size limits as MusicXML) plus SDK.
- **Status (6 December 2026):** Guitar Pro and text tab import built and live (6 December), one part per excerpt. MIDI files and `parts[]` are still open.

### 5. Score display options (5 surveyed tools)

- **Hide the bar being played:** Read Ahead hides the current bar so the reader looks ahead.
  `<lab-score hide="current" | "played">`. **Shipped 3 December** (`1df7710`, deployed in `81e8de8`).
- **Finger numbers and hands:** Flowkey and Synthesia show fingering and mute one hand.
  Fingerings from MusicXML into `lab.excerpt.notes[].finger`; per-hand parts from proposal 4.
  **Data shipped 6 December** (SDK wave 1, `d036e8d`, live): `lab.excerpt.notes[].fingers`
  (one per pitch, any instrument) and, for tab, `frets` (`{ string, fret, bend?, hammer?, pull?,
slide? }` per pitch) with `tuning`, `capo`, `hasTab` and `toTab()`; Tab Riff Trainer v2 plays a
  score's own frets. **Still open:** drawing finger numbers on `<lab-score>`/`<lab-sheet>`.
- **One-line view:** MuseScore's horizontal scroll for small screens. `<lab-score layout="line">`.
  **Shipped 3 December** (`1df7710`, deployed in `81e8de8`; scrolls with the playhead; scores with several voices keep
  their lines).
- **Irrational meters** such as 4/5 (PolyNome): the clock and notation take whole-number denominators
  of 2. Low demand; keep open.
- **Alto and tenor clefs:** **shipped 3 December** (deployed in `7b035f1`): tenor, percussion and `treble-8` (guitar)
  in `lab.notation`, `<lab-staff>` and `<lab-score>`.
- **Layer:** SDK/UI.

### 6. PDF scores (Newzik, forScore, Soundslice)

Musicians keep most of their music as PDFs. Showing a PDF with page turns and annotations is host
work (pdf.js in the host, the tool gets page and position). Reading notes out of a PDF (optical music
recognition) needs a model or a service; leave it out for now.

- **Layer:** host for display; ML for recognition.

## Carried over from earlier proposals

- **Interactive score rendering** (X4): **shipped** (`<lab-score>`: playhead, selection, `mark`).
- **Score excerpts as drill inputs** (X, Aria): **shipped** as `lab.excerpt` (one part).
- **Measure anchors** (X, Aria): **shipped** (`measureBox`, `render` event).
- **Instrument voicings** (X7): **shipped** (`lab.voicings`).
- **Seeded exercise generation** (X5): **shipped** (`lab.random.seeded`).
