# Practice tools for Open Music Theory

Practice tools matched to [Open Music Theory, version 2](https://viva.pressbooks.pub/openmusictheory/)
(OMT2). Crawled 5 December 2026: the Pressbooks table of contents (14 parts, 140 chapters, 518
subsections), the [digital workbook](https://viva.pressbooks.pub/openmusictheory/chapter/digital-workbook/),
and the chapters whose rules a checker would have to encode (species, SATB, galant summary, cadences,
tonicization, sequences, jazz voicings and substitutions, chord-scales, blues, pop schemas, collections,
augmented sixths, orchestration, metrical dissonance, fugue, twelve-tone row properties).

The book is the curriculum. These are drills a musician can repeat. Status: **Open**. Nothing here is built.

Authors: Mark Gotham, Kyle Gullings, Chelsey Hamm, Bryn Hughes, Brian Jarvis, Megan Lavengood, and
John Peterson. Editor: Erin K. Maher. Licence: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Chapter links below use the slug on `https://viva.pressbooks.pub/openmusictheory/chapter/<slug>/`.

## What we would and would not take from the book

The book already embeds video, playback, and short quizzes, and almost every chapter ends in a
worksheet. A Practice Lab tool should do what the worksheet cannot: a new item every time, sound,
an instrument or the voice, and a miss that comes back later (`lab.review` / `lab.spaced`).

Generate every exercise. Link the chapter from the tool's instructions. Adapting their prose,
worksheets, engraved examples, or anthology excerpts into a template would pull ShareAlike onto
that adaptation. Their worksheets also point at commercial recordings. We do not ship those
playlists. A musician can still open their own file in Media Speed Trainer or Transcribe Helper.

Public-domain technique (a scale, a species rule, a row operation, a schema's scale degrees) is
ours to generate. A full analysis of one named score waits on
[notation proposal 4](../sdk/sdk-notation-and-scores.md#4-more-from-imported-files-6-surveyed-tools).

Leave these workbook tasks alone. They are not drills:

- Handwriting noteheads, clefs, stems, beams, and hairpins.
- A video made with a partner (the swing chapter and the blues-scale chapter both ask for one).
- A graded composition (bebop tune, set-class ABA, graphic score). A free-write mode can sit on
  a drill later. It is not the drill.
- Fixed melodies in the sight-singing example chapters, Fux's cantus firmi, and rows from the
  twelve-tone anthology. Generate equivalents.

## What a row means

| Word         | Meaning                                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| **Have**     | A template already drills this. Extend it before adding a near-duplicate.                                                         |
| **Template** | A new template on today's SDK: staff, staff input (alto and tenor included), theory, band, clock, mic, MIDI, sampled instruments. |
| **Checker**  | Same, plus a new rule module. No new host feature.                                                                                |
| **Score**    | Worth doing once a real excerpt can be imported.                                                                                  |
| **Reading**  | The chapter is context. No drill.                                                                                                 |

`lab.theory` is Tonal, so notes, intervals, chords, scales, keys, Roman numerals, progressions,
and pitch-class sets are already callable. The holes are the drills and the checkers.

## What every drill shares

- Two directions wherever the workbook has both: name what you hear or see, and write or play the
  thing you were named. A routine can preset the direction.
- The key, clef, and meter are settings. A miss is stored as a specific item (`alto C4`,
  `Ger+6 in A minor`, `Prinner`), not as "intervals."
- Quizzes set `"review": true` and ask `lab.review` items first, scheduled with `lab.spaced`.
- Report `lab.result` with attempts, correct, and the misses.
- The screen shows one job. The chapter link sits in the instructions.

## What we already practice

| Skill in the book                               | Template                                                                                                   | What it does not cover                                                                |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Name a treble or bass note; find a key          | Note Reader, Keyboard Note Finder                                                                          | Alto, tenor, other C clefs, ledger-line depth, ASPN, neutral clef                     |
| Write a key signature; choose an accidental     | Key Signature Writer, Accidental Helper                                                                    | Writing the scale, degrees, the circle, relative and parallel                         |
| Hear an interval, scale, or chord quality       | Interval Ear, Scale Ear, Chord Quality Ear                                                                 | Writing the interval or chord, inversions, diminished and augmented, sevenths by name |
| Hear a scale degree after a cadence             | Functional Ear                                                                                             | Naming a cadence, or a schema                                                         |
| Name a diatonic Roman numeral                   | Roman Numeral Decoder                                                                                      | Sevenths, figures, inversions, a phrase, applied chords                               |
| Read and tap a rhythm                           | Rhythm Reading, Sight-Reading Placement, Polyrhythm Trainer, Silent-Bar Drift                              | Completing or rebeaming a bar, counting, conducting, hypermeter                       |
| Voice a chord; play a chart; roll a progression | Chord Voicing Lab, Chord Play-Along, Chart Play-Along, Practice Randomizer, Improv Jam Tracks, Groove Pads | Jazz guide-tone lines, a named pop schema, shell voicings, tritone subs               |
| Sing back a short line; match a pitch           | Sing-back, Pitch Match, Echo a Phrase                                                                      | Writing a dictation, solfège in a melody, sight-counting                              |

The randomizer can drop in a secondary dominant or a borrowed chord. That is a taste of
tonicization and mixture, not a spelling drill.

## Chapter index

Every chapter in the 5 December 2026 contents, and the tool that practices it. Subsections are
the contents headings, so a later session can see what the tool's modes have to include.
Cross-listed chapters are the same text under another part.

### I. Fundamentals

[Part](https://viva.pressbooks.pub/openmusictheory/part/fundamentals/).

| Chapter                                                                                                                               | Subsections                                                                                                                                                                        | Tool                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [Western notation](https://viva.pressbooks.pub/openmusictheory/chapter/introduction-to-western-musical-notation/)                     | (overview)                                                                                                                                                                         | Reading. The drills start at the next chapter.                                                          |
| [Notes, clefs, ledger lines](https://viva.pressbooks.pub/openmusictheory/chapter/notation-of-notes-clefs-and-ledger-lines/)           | Noteheads, staff, placement, stems and beams, drawing seconds, drawing clefs, ledger lines                                                                                         | Clef ladder for reading. Handwriting is out of scope.                                                   |
| [Reading clefs](https://viva.pressbooks.pub/openmusictheory/chapter/clefs/)                                                           | Treble, bass, alto, tenor, other C clefs, ledger lines, neutral clef, ranges                                                                                                       | Clef ladder                                                                                             |
| [Keyboard and grand staff](https://viva.pressbooks.pub/openmusictheory/chapter/the-keyboard-and-grand-staff/)                         | Keyboard, octave equivalence, white-key names, grand staff, generic interval size                                                                                                  | Clef ladder, both directions, keyboard and staff                                                        |
| [Half and whole steps](https://viva.pressbooks.pub/openmusictheory/chapter/half-and-whole-steps/)                                     | Steps, sharps flats naturals, black keys, enharmonic equivalence                                                                                                                   | Step drill                                                                                              |
| [ASPN](https://viva.pressbooks.pub/openmusictheory/chapter/aspn/)                                                                     | Pitch versus pitch class, octave designations, keyboard, staff                                                                                                                     | Clef ladder, ASPN mode                                                                                  |
| [Other notation](https://viva.pressbooks.pub/openmusictheory/chapter/other-aspects-of-notation/)                                      | Dynamics, articulations, tempo, structural marks, style periods                                                                                                                    | Notation symbols                                                                                        |
| [Texture](https://viva.pressbooks.pub/openmusictheory/chapter/texture/)                                                               | Monophony, heterophony, homophony, polyphony                                                                                                                                       | Texture ear                                                                                             |
| [Notating rhythm](https://viva.pressbooks.pub/openmusictheory/chapter/notating-rhythm/)                                               | Note values, rests, dots and ties                                                                                                                                                  | Rhythm notation                                                                                         |
| [Simple meter](https://viva.pressbooks.pub/openmusictheory/chapter/simple-meter-and-time-signatures/)                                 | Terms, listening, conducting, signatures, counting, beat units of 2, 8, and 16, beaming, ties                                                                                      | Rhythm notation                                                                                         |
| [Compound meter](https://viva.pressbooks.pub/openmusictheory/chapter/compound-meters-and-time-signatures/)                            | Listening and conducting, signatures, counting, divisions of 4 and 16, beaming                                                                                                     | Rhythm notation                                                                                         |
| [Other rhythm](https://viva.pressbooks.pub/openmusictheory/chapter/other-rhythmic-essentials/)                                        | Borrowed divisions, a first look at hypermeter, syncopation                                                                                                                        | Rhythm notation. Hypermeter itself is the later tool.                                                   |
| [Major scales](https://viva.pressbooks.pub/openmusictheory/chapter/major-scales/)                                                     | Scale, degree names and solfège, signatures, circle of fifths                                                                                                                      | Scale and circle. Signatures: **Have**, Key Signature Writer.                                           |
| [Minor scales](https://viva.pressbooks.pub/openmusictheory/chapter/minor-scales/)                                                     | Natural, harmonic, melodic, degree names, parallel and relative, signatures, circle, major or minor                                                                                | Scale and circle                                                                                        |
| [Modes and the chromatic scale](https://viva.pressbooks.pub/openmusictheory/chapter/intro-to-diatonic-modes-and-the-chromatic-scale/) | Modes in parallel, pentatonic collection, chromatic scales                                                                                                                         | Scale and circle. Hearing the collections is Collection ear.                                            |
| [Sight-singing cross-list](https://viva.pressbooks.pub/openmusictheory/chapter/the-basics-of-sight-singing-and-dictation-crosslist/)  |                                                                                                                                                                                    | Sight-singing levels and Dictation pad                                                                  |
| [Intervals](https://viva.pressbooks.pub/openmusictheory/chapter/intervals/)                                                           | Size, perfect major minor, major-scale method, augmented and diminished, doubly and triply, compound, inversion, consonance and dissonance, white-key method, enharmonic intervals | Interval builder. Hearing: **Have**, Interval Ear.                                                      |
| [Triads](https://viva.pressbooks.pub/openmusictheory/chapter/triads/)                                                                 | Quality, listening, symbols, quality in major and minor, spelling, doubling and spacing                                                                                            | Chord speller. Hearing: **Have**, Chord Quality Ear.                                                    |
| [Seventh chords](https://viva.pressbooks.pub/openmusictheory/chapter/seventh-chords/)                                                 | Quality and names, listening, quality in a key, spelling, doubling and spacing                                                                                                     | Chord speller                                                                                           |
| [Inversion](https://viva.pressbooks.pub/openmusictheory/chapter/inversion/)                                                           | Spell and identify triads and sevenths in inversion                                                                                                                                | Chord speller, inversion mode                                                                           |
| [Roman numerals](https://viva.pressbooks.pub/openmusictheory/chapter/roman-numerals/)                                                 | Quality, sevenths, analysis of a phrase                                                                                                                                            | **Have** for diatonic triads (Roman Numeral Decoder). Extend to sevenths and a short generated chorale. |
| [Figured bass](https://viva.pressbooks.pub/openmusictheory/chapter/figured-bass/)                                                     | Triad figures, seventh figures, other symbols, numerals with figures                                                                                                               | Figured bass                                                                                            |
| [SATB style](https://viva.pressbooks.pub/openmusictheory/chapter/chords-in-satb-style/)                                               | Stem direction, construction, range, spacing, crossing, doubling                                                                                                                   | SATB part-writer                                                                                        |

### II. Counterpoint and galant schemas

[Part](https://viva.pressbooks.pub/openmusictheory/part/counterpoint/).

| Chapter                                                                                                    | Subsections                                                                                                                        | Tool                                                                            |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [Species introduction](https://viva.pressbooks.pub/openmusictheory/chapter/species-counterpoint/)          | Consonance and dissonance, types of motion, writing a cantus firmus, melodic and harmonic rules, why the method is taught this way | Species workshop, cantus mode. The psychology section is reading.               |
| [First species](https://viva.pressbooks.pub/openmusictheory/chapter/first-species-counterpoint/)           | The line, beginning and ending, independence, intervals and motion                                                                 | Species workshop                                                                |
| [Second species](https://viva.pressbooks.pub/openmusictheory/chapter/second-species-counterpoint/)         | 2:1, strong beats, weak beats                                                                                                      | Species workshop                                                                |
| [Third species](https://viva.pressbooks.pub/openmusictheory/chapter/third-species-counterpoint/)           | 4:1, strong beats, the other beats, consonance, dissonance                                                                         | Species workshop                                                                |
| [Fourth species](https://viva.pressbooks.pub/openmusictheory/chapter/fourth-species-counterpoint/)         | The suspension, the offset line, beginning and ending                                                                              | Species workshop                                                                |
| [Fifth species](https://viva.pressbooks.pub/openmusictheory/chapter/fifth-species-counterpoint/)           | Beginning and ending, embellished suspensions, mixed rhythms                                                                       | Species workshop                                                                |
| [Gradus exercises](https://viva.pressbooks.pub/openmusictheory/chapter/gradus-ad-parnassum-exercises/)     | Fux's set, for download                                                                                                            | Reading and a source of cantus shapes. Generate our own. Do not ship his files. |
| [16th-century style](https://viva.pressbooks.pub/openmusictheory/chapter/16th-century-contrapuntal-style/) | Imitation, melody, rhythm and meter, text setting, texture, harmony                                                                | Renaissance imitation                                                           |
| [Fugal exposition](https://viva.pressbooks.pub/openmusictheory/chapter/high-baroque-fugal-exposition/)     | Entries, subject, real and tonal answer, countersubject, free counterpoint, links                                                  | Fugal answer now. Marking entries in a real fugue is **Score**.                 |
| [Ground bass](https://viva.pressbooks.pub/openmusictheory/chapter/ground-bass/)                            | Several harmonizations of one bass; a Purcell analysis                                                                             | Ground bass. The Purcell analysis is **Score**.                                 |
| [Galant schemas](https://viva.pressbooks.pub/openmusictheory/chapter/galant-schemas/)                      | Opening gambits (Meyer and the tonic-return family), Prinner, and the others the chapter points at                                 | Galant lab                                                                      |
| [Schema summary](https://viva.pressbooks.pub/openmusictheory/chapter/galant-schemas-summary/)              | The itemized list below                                                                                                            | Galant lab                                                                      |
| [Rule of the octave](https://viva.pressbooks.pub/openmusictheory/chapter/rule-of-the-octave/)              | The rule of the octave, harmonizing a scale with sequences                                                                         | Galant lab, two further modes                                                   |

The summary chapter's itemized list, in its order: Romanesca, Do-Re-Mi, Sol-Fa-Mi, Meyer, Aprile,
Jupiter, Pastorella, Prinner, Modulating Prinner, Fonte, Monte, Ponte, Fenaroli, Indugio, deceptive
cadence, evaded cadence, Passo Indietro, Comma, converging cadence, Cadenza Semplice, Cadenza
Composta, Cadenza Doppia, Quiescenza. Each row in that chapter gives meter, melody syllables, bass
syllables, figures, and a Roman numeral. The lab stores those stage patterns. It does not import
the chapter's MuseScore files.

### III. Diatonic harmony, tonicization, and modulation

[Part](https://viva.pressbooks.pub/openmusictheory/part/diatonic-harmony/).

| Chapter                                                                                                                         | Subsections                                                                                                                  | Tool                               |
| ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| [Cadences and phrase endings](https://viva.pressbooks.pub/openmusictheory/chapter/intro-to-harmony/)                            | Authentic, half, IAC versus PAC, hearing cadences, writing I–V and i–V only                                                  | Cadence lab                        |
| [V7](https://viva.pressbooks.pub/openmusictheory/chapter/strengthening-endings-with-v7/)                                        | Default resolution to I, alternative resolutions                                                                             | Cadence lab, then SATB part-writer |
| [Strong predominants](https://viva.pressbooks.pub/openmusictheory/chapter/strong-predominants/)                                 | ii6, IV, root-position ii, IV with ii6                                                                                       | Cadence lab and SATB part-writer   |
| [Embellishing tones](https://viva.pressbooks.pub/openmusictheory/chapter/embellishing-tones/)                                   | Passing and neighbor; appoggiatura and escape; suspension, anticipation, and pedal                                           | Embellishing tones                 |
| [Cadential 6/4](https://viva.pressbooks.pub/openmusictheory/chapter/cadential-64/)                                              | Labeling, writing                                                                                                            | Cadence lab                        |
| [V6 and inverted V7](https://viva.pressbooks.pub/openmusictheory/chapter/inverted-v7s/)                                         | Tonic prolongation, combining progressions, bass-line summary                                                                | Prolongation lab                   |
| [Phrase model](https://viva.pressbooks.pub/openmusictheory/chapter/performing-harmonic-analysis-using-the-phrase-model/)        | Doing an analysis, finding the model in an excerpt                                                                           | Cadence lab, phrase-model mode     |
| [Leading-tone chord](https://viva.pressbooks.pub/openmusictheory/chapter/leading-tone-chord/)                                   | Standing in for V(7), vii°4/2, half-diminished seventh                                                                       | Prolongation lab                   |
| [6/4 as prolongation](https://viva.pressbooks.pub/openmusictheory/chapter/64-chords-as-prolongations/)                          | The types, summarized                                                                                                        | Prolongation lab                   |
| [Plagal motion](https://viva.pressbooks.pub/openmusictheory/chapter/plagal-motion/)                                             | After an authentic cadence, and at a beginning                                                                               | Prolongation lab                   |
| [La in the bass](https://viva.pressbooks.pub/openmusictheory/chapter/la-in-the-bass/)                                           | Beginnings, middles, endings                                                                                                 | Prolongation lab                   |
| [The mediant](https://viva.pressbooks.pub/openmusictheory/chapter/the-mediant/)                                                 | iii under mi in the bass                                                                                                     | Prolongation lab                   |
| [Predominant sevenths](https://viva.pressbooks.pub/openmusictheory/chapter/predominant-seventh-chords/)                         | A seventh on ii, and the other predominant sevenths                                                                          | SATB part-writer                   |
| [Diatonic sequences](https://viva.pressbooks.pub/openmusictheory/chapter/diatonic-sequences/)                                   | Descending fifths, descending thirds, ascending 5–6                                                                          | Sequence lab                       |
| [Tonicization](https://viva.pressbooks.pub/openmusictheory/chapter/tonicization/)                                               | V, other chords, tonicized deceptive motion, adding one to a diatonic progression, applied chords as altered diatonic chords | Applied chords                     |
| [Modulation](https://viva.pressbooks.pub/openmusictheory/chapter/extended-tonicization-and-modulation-to-closely-related-keys/) | Analysis, writing with a pivot, tonicization versus modulation                                                               | Pivot modulation                   |

### IV. Form

[Part](https://viva.pressbooks.pub/openmusictheory/part/form/).

| Chapter                                                                                                            | Subsections                                                                                           | Tool                       |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | -------------------------- |
| [Phrase foundations](https://viva.pressbooks.pub/openmusictheory/chapter/foundational-concepts/)                   | Hierarchy, motives, the idea, segmentation                                                            | Phrase-form lab            |
| [Archetypes and unique forms](https://viva.pressbooks.pub/openmusictheory/chapter/phrase-archetypes-unique-forms/) | Sentence, period, repeated phrase, compound forms, unique forms                                       | Phrase-form lab            |
| [Hybrids](https://viva.pressbooks.pub/openmusictheory/chapter/hybrid-phrase-level-forms/)                          | Beginnings, endings, the hybrid pairs, listening                                                      | Phrase-form lab            |
| [Expansion and contraction](https://viva.pressbooks.pub/openmusictheory/chapter/expansion-and-contraction/)        | Internal, external, contraction                                                                       | Phrase-form lab            |
| [Sections in general](https://viva.pressbooks.pub/openmusictheory/chapter/formal-sections-in-general/)             | Core, auxiliary, external auxiliary, connective                                                       | Section diagram            |
| [Binary](https://viva.pressbooks.pub/openmusictheory/chapter/binary-form/)                                         | Repeats, rounded, simple, balanced, harmonic expectations                                             | Section diagram            |
| [Ternary](https://viva.pressbooks.pub/openmusictheory/chapter/ternary-form/)                                       | Simple versus compound sections, contrast, stability, keys, auxiliaries                               | Section diagram            |
| [Sonata](https://viva.pressbooks.pub/openmusictheory/chapter/sonata-form/)                                         | Exposition, development, recapitulation, relation to binary, MC / EEC / ESC, introduction and closing | **Score**                  |
| [Rondo](https://viva.pressbooks.pub/openmusictheory/chapter/rondo/)                                                | Refrain, episode, auxiliaries, five-part, sonata-rondo                                                | **Score**                  |
| Pop form cross-lists                                                                                               |                                                                                                       | Section diagram, pop modes |

### V. Chromaticism

[Part](https://viva.pressbooks.pub/openmusictheory/part/chromaticism/).

| Chapter                                                                                                                  | Subsections                                                                      | Tool                                                                          |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Modal mixture](https://viva.pressbooks.pub/openmusictheory/chapter/modal-mixture/)                                      | Common progressions, use, Picardy third, mixture across a section                | Chromatic speller                                                             |
| [Neapolitan](https://viva.pressbooks.pub/openmusictheory/chapter/bii6/)                                                  | Context, voice leading, the progressions it joins                                | Chromatic speller                                                             |
| [Augmented sixths](https://viva.pressbooks.pub/openmusictheory/chapter/augmented-sixth-chords/)                          | Italian, French, German, the lament-bass link, the German diminished third       | Chromatic speller                                                             |
| [Common-tone chords](https://viva.pressbooks.pub/openmusictheory/chapter/common-tone-chords/)                            | CTo7 from neighbors, spelling, resolving to V7, incomplete neighbors, CT+6       | Chromatic speller                                                             |
| [Harmonic elision](https://viva.pressbooks.pub/openmusictheory/chapter/harmonic-elision/)                                | Raised-root elision, finding it                                                  | **Score**. The judgment depends on a real passage.                            |
| [Chromatic modulation](https://viva.pressbooks.pub/openmusictheory/chapter/reinterpreting-augmented-sixth-chords/)       | Enharmonic reinterpretation, diminished sevenths                                 | Chromatic speller, respelling mode                                            |
| [Augmented options](https://viva.pressbooks.pub/openmusictheory/chapter/augmented-options/)                              | Readings of an augmented triad                                                   | Chromatic speller for spelling. "Which reading of this passage" is **Score**. |
| [Equal divisions](https://viva.pressbooks.pub/openmusictheory/chapter/equal-divisions-of-the-octave/)                    |                                                                                  | Pattern lab                                                                   |
| [Chromatic sequences](https://viva.pressbooks.pub/openmusictheory/chapter/chromatic-sequences/)                          | Descending fifths, ascending 5–6, descending 5–6, parallel 6/3, further variants | Sequence lab                                                                  |
| [Omnibus](https://viva.pressbooks.pub/openmusictheory/chapter/the-omnibus-progression/)                                  | Converging, diverging                                                            | Pattern lab                                                                   |
| [Altered and extended chords](https://viva.pressbooks.pub/openmusictheory/chapter/altered-and-extended-dominant-chords/) | Altered, extended, fake versus real extensions                                   | Chromatic speller, and Jazz symbols for the lead-sheet names                  |
| [Neo-Riemannian](https://viva.pressbooks.pub/openmusictheory/chapter/neo-riemannian-triadic-progressions/)               | P, L, R, the Tonnetz, chains, further operations, networks                       | Transformation lab                                                            |
| [Mediants](https://viva.pressbooks.pub/openmusictheory/chapter/mediants/)                                                | Diatonic (grade 1), chromatic (grade 2), doubly chromatic (grade 3)              | Transformation lab                                                            |

### VI. Jazz

[Part](https://viva.pressbooks.pub/openmusictheory/part/jazz/).

| Chapter                                                                                                 | Subsections                                                                                      | Tool                                                                                                                           |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| [Swing](https://viva.pressbooks.pub/openmusictheory/chapter/swing-rhythms/)                             | Swing eighths, backbeat, syncopation                                                             | Swing coach. The partner video is out of scope.                                                                                |
| [Chord symbols](https://viva.pressbooks.pub/openmusictheory/chapter/chord-symbols/)                     | Triads and sevenths, extensions, add and sus, symbols versus numerals                            | Jazz symbols and voicings                                                                                                      |
| [Voicings](https://viva.pressbooks.pub/openmusictheory/chapter/jazz-voicings/)                          | Spacing, doubling the bass or the root, omitting the fifth, smooth voice leading, the paradigms  | Jazz symbols and voicings. **Have** for guitar and keyboard shapes (Chord Voicing Lab), which does not drill these guidelines. |
| [ii–V–I](https://viva.pressbooks.pub/openmusictheory/chapter/ii-v-i/)                                   | The schema, applied ii–Vs, turnarounds                                                           | Changes lab                                                                                                                    |
| [Embellishing chords](https://viva.pressbooks.pub/openmusictheory/chapter/jazz-embellishing-chords/)    | Embellishing an applied chord, common-tone diminished, rhythm, what a lead sheet shows and hides | Changes lab                                                                                                                    |
| [Substitutions](https://viva.pressbooks.pub/openmusictheory/chapter/substitutions/)                     | Applied chords, mode mixture, tritone substitution, parentheses on a lead sheet                  | Changes lab                                                                                                                    |
| [Chord-scales](https://viva.pressbooks.pub/openmusictheory/chapter/chord-scale-theory/)                 | The basic pairs, the seven diatonic modes, choices by quality, and the chapter's own warnings    | Chord-scale. The warnings (voice leading, blue notes, bebop chromaticism) are a mode, not a lecture.                           |
| [Blues harmony](https://viva.pressbooks.pub/openmusictheory/chapter/blues-harmony/)                     | 12-bar, guide-tone voice leading, 16-bar, minor, jazz blues with ii–Vs                           | Blues lab                                                                                                                      |
| [Blues melody](https://viva.pressbooks.pub/openmusictheory/chapter/blues-melodies-and-the-blues-scale/) | Phrase and lyric structure, the blues scale                                                      | Blues lab. The call-and-response video is out of scope; Trade Fours is the pattern for a two-bar trade with the band.          |

Chord-scale pairs the chapter tables for a major key: IΔ ionian, ii7 dorian, iii7 phrygian,
IVΔ lydian, V7 mixolydian, vi7 aeolian, viiø7 locrian. By quality, a minor seventh may be dorian,
phrygian, or aeolian, and a major seventh ionian or lydian. The drill asks for the scale that
fits the key, not every scale that fits the quality.

### VII. Popular music

[Part](https://viva.pressbooks.pub/openmusictheory/part/popular-music/).

| Chapter                                                                                                                     | Subsections                                                                                                                                                                                                              | Tool                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| [Pop rhythm](https://viva.pressbooks.pub/openmusictheory/chapter/rhythm-and-meter-in-pop-music/)                            | Straight syncopation, tresillo                                                                                                                                                                                           | Pop syncopation                                                                                     |
| [Drumbeats](https://viva.pressbooks.pub/openmusictheory/chapter/drumbeats/)                                                 | The kit, five-line notation, snare backbeat, kick, cymbals, compound quadruple and simple triple                                                                                                                         | Drumbeat grid. The chapter names basic rock, double-time, half-time, four-on-the-floor, and dembow. |
| [Melody and phrasing](https://viva.pressbooks.pub/openmusictheory/chapter/melody-and-phrasing/)                             | Two-part, three-part, four-part phrases                                                                                                                                                                                  | Section diagram                                                                                     |
| [Pop form introduction](https://viva.pressbooks.pub/openmusictheory/chapter/intro-to-form-in-popular-music/)                | Sections, terms, analytical notation                                                                                                                                                                                     | Section diagram                                                                                     |
| [AABA and strophic](https://viva.pressbooks.pub/openmusictheory/chapter/aaba-and-strophic-form/)                            | Strophic, 32-bar AABA, sections, refrains                                                                                                                                                                                | Section diagram                                                                                     |
| [Verse-chorus](https://viva.pressbooks.pub/openmusictheory/chapter/verse-chorus-form/)                                      | Sections, standout lyrics                                                                                                                                                                                                | Section diagram. Lyric identity is the musician's own track, not a shipped song.                    |
| [Pop texture](https://viva.pressbooks.pub/openmusictheory/chapter/texture-in-pop-music/)                                    | Explicit beat, functional bass, melody, harmonic filler, novelty                                                                                                                                                         | Pop texture                                                                                         |
| [Schemas introduction](https://viva.pressbooks.pub/openmusictheory/chapter/intro-to-pop-schemas/)                           |                                                                                                                                                                                                                          | Pop schema ear                                                                                      |
| [Blues-based schemas](https://viva.pressbooks.pub/openmusictheory/chapter/blues-based-schemas/)                             | Plagal IV–I, minor iv, double plagal ♭VII–IV–I, extended ♭VI–♭III–♭VII–IV–I                                                                                                                                              | Pop schema ear                                                                                      |
| [Four-chord schemas](https://viva.pressbooks.pub/openmusictheory/chapter/4-chord-schemas/)                                  | Doo-wop I–vi–IV–V (ii for IV; rotations), singer/songwriter vi–IV–I–V or I–V–vi–IV (also i–VI–III–VII), hopscotch IV–V–vi–I (VI–VII–i–III, sometimes V for VII)                                                          | Pop schema ear                                                                                      |
| [Classical schemas in pop](https://viva.pressbooks.pub/openmusictheory/chapter/classical-schemas/)                          | Lament, circle of fifths (often minor, pulling toward the relative major)                                                                                                                                                | Pop schema ear                                                                                      |
| [Puff schemas](https://viva.pressbooks.pub/openmusictheory/chapter/puff-schemas/)                                           | I–III♯–IV, and III♯–IV heard as a deceptive move                                                                                                                                                                         | Pop schema ear                                                                                      |
| [Modal schemas](https://viva.pressbooks.pub/openmusictheory/chapter/modal-schemas/)                                         | Mixolydian ♭VII, Aeolian ♭VII and ♭VI, Dorian IV under a minor tonic, Lydian II♯                                                                                                                                         | Pop schema ear                                                                                      |
| [Pentatonic harmony](https://viva.pressbooks.pub/openmusictheory/chapter/pentatonic-harmony/)                               |                                                                                                                                                                                                                          | Pop schema ear                                                                                      |
| [Fragile, absent, emergent tonics](https://viva.pressbooks.pub/openmusictheory/chapter/fragile-absent-and-emergent-tonics/) | Fragile: the tonic is there and weakened, often by inversion. Emergent: the tonic is withheld until a later section. Absent: the tonic never arrives as a chord and is carried by the melody and a familiar progression. | Pop schema ear, rewrite mode                                                                        |

### VIII. 20th- and 21st-century techniques

[Part](https://viva.pressbooks.pub/openmusictheory/part/20th-and-21st-century-techniques/).

| Chapter                                                                                                                        | Subsections                                                                                                                                                        | Tool                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| [20th-century rhythm](https://viva.pressbooks.pub/openmusictheory/chapter/twentieth-century-rhythmic-techniques/)              | Asymmetrical meter, ametric music, heard versus notated meter, changing meter, polymeter, metric modulation, timeline notation, feathered notes, ostinato          | Modern rhythm. Feathered beams and ametric graphics are reading until the staff can draw them.                   |
| [Pitch and pitch class](https://viva.pressbooks.pub/openmusictheory/chapter/pitch-and-pitch-class/)                            | Pitch, pitch class, integers                                                                                                                                       | Integer lab                                                                                                      |
| [Integer intervals](https://viva.pressbooks.pub/openmusictheory/chapter/intervals-in-integer-notation/)                        | Ordered and unordered pitch intervals, ordered pitch-class intervals, interval class                                                                               | Integer lab                                                                                                      |
| [Sets, normal order, Tn and In](https://viva.pressbooks.pub/openmusictheory/chapter/pc-sets-normal-order-and-transformations/) | Sets, normal order, transposition, inversion, the clock                                                                                                            | Set-class bench                                                                                                  |
| [Set class and prime form](https://viva.pressbooks.pub/openmusictheory/chapter/set-class-and-prime-form/)                      | Prime form, the set-class table                                                                                                                                    | Set-class bench                                                                                                  |
| [Interval-class vectors](https://viva.pressbooks.pub/openmusictheory/chapter/interval-class-vectors/)                          | The method, use in analysis                                                                                                                                        | Set-class bench                                                                                                  |
| [Analyzing with sets](https://viva.pressbooks.pub/openmusictheory/chapter/analyzing-with-set-theory/)                          | Segmentation, relations, and what the method will not say                                                                                                          | Set-class bench can ask "what do these notes share?" A named piece is **Score**. The caution section is reading. |
| [Diatonic modes](https://viva.pressbooks.pub/openmusictheory/chapter/diatonic-modes/)                                          | Church modes, later use, modes beyond this repertoire                                                                                                              | Collection ear. The global-context section is reading.                                                           |
| [Collections](https://viva.pressbooks.pub/openmusictheory/chapter/collections/)                                                | Diatonic and pandiatonic, pentatonic, whole tone (even and odd), octatonic (three), hexatonic (four, named by the lowest semitone), acoustic (raised 4, lowered 7) | Collection ear                                                                                                   |
| [Analysis with collections](https://viva.pressbooks.pub/openmusictheory/chapter/analyzing-with-collections-scales-and-modes/)  |                                                                                                                                                                    | **Score** for a named work. The "in theory" framing is reading.                                                  |

### IX. Twelve-tone music

[Part](https://viva.pressbooks.pub/openmusictheory/part/twelve-tone-music/).

| Chapter                                                                                                                        | Subsections                                                                                                    | Tool                                       |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| [Basics](https://viva.pressbooks.pub/openmusictheory/chapter/basics-of-twelve-tone-theory/)                                    | Rows, P R I RI, the matrix, and how loosely real pieces follow the textbook                                    | Row matrix                                 |
| [Naming](https://viva.pressbooks.pub/openmusictheory/chapter/naming-conventions-for-rows/)                                     | Pitch labels, row labels, matrix labels                                                                        | Row matrix                                 |
| [Row properties](https://viva.pressbooks.pub/openmusictheory/chapter/row-properties/)                                          | All-interval rows, derived rows, segmental invariance, hexachords, partially ordered sets, other special forms | Row properties                             |
| [Webern Op. 21 and 24](https://viva.pressbooks.pub/openmusictheory/chapter/twelve-tone-analysis-examples-webern-op-21-and-24/) |                                                                                                                | **Score**                                  |
| [Composing](https://viva.pressbooks.pub/openmusictheory/chapter/composing-with-twelve-tones/)                                  | Choosing a row, examples                                                                                       | A free-write on the matrix. Not a checker. |
| [History](https://viva.pressbooks.pub/openmusictheory/chapter/history-and-context-of-serialism/)                               |                                                                                                                | Reading                                    |

### X. Orchestration

[Part](https://viva.pressbooks.pub/openmusictheory/part/orchestration/).

| Chapter                                                                                                  | Subsections                                                                                                                  | Tool                                                                   |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [Core principles](https://viva.pressbooks.pub/openmusictheory/chapter/core-principles-of-orchestration/) | Vertical blend (treat each family as if it could stand alone), horizontal succession, dovetailing a line across instruments  | Color ear                                                              |
| [Subtle color](https://viva.pressbooks.pub/openmusictheory/chapter/subtle-color-changes/)                | A timbral cadence, a structural boundary, attack then sustain, a crescendo handed across families, a melody passed for color | Color ear, as short A/B listenings. A real orchestration is **Score**. |
| [From piano](https://viva.pressbooks.pub/openmusictheory/chapter/transcription-from-piano/)              | Principles, case studies                                                                                                     | Range desk for a generated bar. Case studies are **Score**.            |

### XI. Rhythm and meter

[Part](https://viva.pressbooks.pub/openmusictheory/part/rhythm-and-meter/). The four fundamentals
chapters, swing, pop rhythm, drumbeats, and twentieth-century rhythm are cross-lists. The two
chapters that exist only here:

| Chapter                                                                                                      | Subsections                                                             | Tool                                                                                    |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [Hypermeter](https://viva.pressbooks.pub/openmusictheory/chapter/hypermeter/)                                | Hyperbeats in threes, performance, how deep a hypermeter can go         | Hypermeter                                                                              |
| [Metrical dissonance](https://viva.pressbooks.pub/openmusictheory/chapter/metrical-dissonance/)              | Displacement, grouping, a dissonance that changes                       | Metrical dissonance                                                                     |
| [Hypermeter, new version](https://viva.pressbooks.pub/openmusictheory/chapter/hypermeter2/) (in development) | Tactus versus meter, reinterpretation, repetition that shifts the count | Hypermeter, once that chapter settles. The current chapter is the one to build against. |

### Ear training, anthology, and the rest

| Chapter                                                                                                                                                                                                                                          | Tool                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| [Sight-singing and dictation](https://viva.pressbooks.pub/openmusictheory/chapter/the-basics-of-sight-singing-and-dictation/)                                                                                                                    | Strategies, then protonotation, then staff dictation. Sight-singing levels and Dictation pad. |
| [Level 1 examples](https://viva.pressbooks.pub/openmusictheory/chapter/examples-for-sight-counting-and-sight-singing/) and [level 2](https://viva.pressbooks.pub/openmusictheory/chapter/examples-for-sight-counting-and-sight-singing-level-2/) | Read them for how hard each section gets. Generate. Do not store the examples.                |
| Harmony, meter, and twelve-tone anthologies                                                                                                                                                                                                      | **Score**, or a row the musician types into the matrix.                                       |
| [Graphic notation](https://viva.pressbooks.pub/openmusictheory/chapter/graphic-notation-and-scores/)                                                                                                                                             | Reading. Composing a graphic score is out of scope.                                           |
| Glossary, instructor pages, changelog, translations                                                                                                                                                                                              | Not drills.                                                                                   |

## The drills

Forty-seven templates or checkers, listed below. Six further jobs wait on an imported score. They
are the "After a score" column in [Coverage](#coverage): entries in a real fugue, a sonata or
rondo, harmonic elision in a real passage, a named post-tonal analysis, the Webern examples, and
a piano transcription or orchestration case study. Counts are in that section.

### Clef ladder

**Needs:** Template. Extend Note Reader and Keyboard Note Finder. `<lab-staff>` already draws alto
and tenor.

**Modes:** name a note; write a note; tap the key; ASPN in both directions (`C4` ↔ the staff);
generic size on the white keys (a third, a fifth), which the keyboard chapter separates from
quality. Clefs: treble, bass, alto, tenor, then soprano, mezzo-soprano, and baritone C clefs.
Neutral clef is a rhythm-only staff and belongs to Rhythm notation. Ledger lines start at one and
add more.

**Right:** the pitch class and the octave. Enharmonic spelling follows the key setting.
**Review key:** `alto C4`, `ASPN F♯3`.

### Step drill

**Needs:** Template. Accidental Helper only answers "which sign does this key want?"

**Modes:** half or whole step up or down, on the staff and on the keyboard; name the accidental;
give the other enharmonic spelling; mark every half step in a short melody.

**Right:** pitch class. Both enharmonic spellings count when the question asks for either.

### Scale and circle

**Needs:** Template. Key Signature Writer stays the signature quiz. This one writes the scale and
names degrees.

**Modes:** major; natural, harmonic, and melodic minor; a mode built in parallel to a major scale
(the fundamentals chapter's framing); chromatic scales inside and outside a signature; pentatonic
as 1–2–3–5–6. Degree names and solfège, using `lab.tuning` names. Parallel and relative keys.
"Is this collection major or minor?" Circle of fifths: the next signature, and the key a fifth away.

**Right:** the spelled notes in order, or the degree name. Melodic minor is ascending as asked,
descending as natural, matching the chapter.

### Notation symbols

**Needs:** Template. Low priority next to the clef and interval drills. Included because the
workbook asks students to order dynamics and tempi and to name articulations.

**Modes:** order a dynamic list; name an articulation the staff can draw; put three tempo words in
order; name a sign (repeat, coda, breath). Style-period dates are a short quiz, not a practice tool
worth a template of its own, and can be the last mode or dropped.

### Texture ear

**Needs:** Template.

**Modes:** monophony, heterophony (one line, two slightly different versions), homophony (chordal,
or melody plus accompaniment), polyphony. `lab.band` plays each for a few bars. Pop's five layers
are a different tool.

### Rhythm notation

**Needs:** Template. Rhythm Reading asks you to play a finished rhythm.

**Modes:** value and rest names; add a dot or a tie and give the length; complete a bar; rebeam so
the groups show the meter; count aloud or tap the count (1 e & a, or 1 la li) while the click
holds the beat; conducting pattern shown, student taps the ictus. Meters: simple with a beat of a
quarter, eighth, half, or sixteenth; compound with a division of an eighth, sixteenth, or quarter.
Then a tuplet (borrowed division) and a syncopation to rebeam.

**Right:** the bar sums to the meter, and beams do not cross the middle of a simple bar or the
beat of a compound bar. `<lab-staff-input rhythm>` is the pad.

### Interval builder

**Needs:** Template. Interval Ear stays the aural quiz.

**Modes:** size only; perfect, major, and minor by the major-scale method; augmented and
diminished; doubly and triply augmented and diminished as a late setting; compound (a tenth is a
third plus an octave); inversion; label consonant or dissonant as the chapter classifies them;
enharmonic respelling of the same interval. One mode pulls a single interval out of a generated melody.

**Right:** size and quality. The white-key method is a hint the tool can show, not a separate answer.

### Chord speller

**Needs:** Template.

**Modes:** triad quality; seventh quality and the chapter's names; symbol from a closed voicing and
the reverse; which qualities are diatonic in major and in minor; spell and identify inversions.
Doubling and spacing in open voicings are the SATB part-writer, not this quiz.

**Right:** the pitch classes. Spelling follows the key. Hearing stays on Chord Quality Ear; this
tool can play the chord after the answer.

### Figured bass

**Needs:** Template. Roman Numeral Decoder does not drill figures.

**Modes:** figure from a closed chord; inversion from a figure; numeral plus figure; the extra
symbols the chapter adds beyond 6, 6/4, 7, 6/5, 4/3, and 4/2. Then realize the figure as a
keyboard voicing, checked by the SATB rules only when the player asks for four voices.

**Right:** the sounding pitch classes and the bass degree. Several upper-voice orders are legal.
The bass has to be the note the figure names.

### SATB part-writer

**Needs:** Checker. One module, shared with the species workshop's vertical rules.

The chapter's rules to encode, from the chapter text:

- Soprano and alto on the treble staff, tenor and bass on the bass staff. Soprano and tenor take
  up-stems, alto and bass down-stems.
- The bass is the inversion the figure names. The upper three notes may be arranged.
- No more than an octave from soprano to alto or alto to tenor. No more than a twelfth from tenor
  to bass.
- No voice crosses another.
- In a triad, double the bass, and never double the leading tone or a chordal seventh. A seventh
  chord has four distinct notes.
- Use the ranges the chapter prints. Do not invent a second set. Flag a note outside them.

Later modes add the writing chapters in order: I and V only, then V7 resolving to I, ii6 and IV,
cadential 6/4, predominant sevenths, applied chords, mixture, Neapolitan, augmented sixths.
Parallel perfect fifths and octaves are illegal throughout, and the checker should say which two
voices and which two beats.

**Modes:** realize a numeral; realize a figured bass; find the error in a planted voicing (the
workbook's error-detection pattern).

### Species workshop

**Needs:** Checker. Same vertical-interval code as SATB.

**Modes:** write a cantus; write species 1 through 5 above or below a generated cantus; mark the
one beat that breaks a rule.

Rules verified in the chapter text, which the checker should start from:

- First species opens on a perfect consonance, ends on a perfect unison or octave, and the
  penultimate bar is a third or a sixth (clausula vera). Parallel perfect consonances are
  forbidden. A melodic leap of a tritone or a seventh is forbidden. One climax. A single repeated
  note is allowed and discouraged.
- Second species is 2:1, half notes against whole notes. Strong beats are consonant. A weak-beat
  dissonance is a passing tone. Motion from a weak beat into the next downbeat follows first-species
  rules, so two perfect fifths in a row across the bar line are still illegal. Leap from strong to
  weak inside the bar rather than across the bar when a leap is needed. The penultimate bar may
  collapse to a whole note.
- Fourth species is a chain of suspensions: consonant preparation, dissonant suspension on the
  strong beat, consonant resolution. The lines are offset by a half note and move in oblique motion
  while the tie holds.
- Third species (4:1) and fifth species (mixed, with embellished suspensions) follow the same
  chapter's strong-beat and dissonance sections. Read those sections when encoding them. Do not
  copy Fux's cantus firmi; generate cantus lines that already pass the cantus mode.

### Galant lab

**Needs:** Template.

**Modes:** hear a prototype and name it; given the name, play or choose the next stage; given a
bass, pick the figure. Start with Meyer, Prinner, Fonte, Monte, and Ponte, then open the rest of
the summary list. Store each schema as stages: strong or weak, melody syllable, bass syllable,
figure, numeral. The Modulating Prinner is the Prinner up a fifth, which the schema chapter
describes.

**Rule of the octave:** a scale in the bass, one chord per degree, major and minor. **Sequences:**
continue a short pattern that harmonizes the scale, which is that chapter's second half.

**Right:** the stage's bass degree and figure. Embellishment on top of the prototype is a later
free-write, not the quiz.

### Ground bass

**Needs:** Template.

A two- or four-bar bass loops. The player picks a chord for each bass note. Several picks are
legal. The tool plays each and refuses a chord that does not contain the bass note. A second mode
asks which of two harmonizations changes at the cadence.

### Renaissance imitation

**Needs:** Checker, after species 1 is trustworthy.

A short subject is given. The player writes an entrance a fourth or a fifth away, at a distance of
one or two bars, and a line that stays in the chapter's consonant world. Text underlay is out of
scope. This is a small tool. It is here so the chapter is not silently dropped.

### Fugal answer

**Needs:** Template for the answer. **Score** for "find every entry in this fugue."

The chapter's split: a real answer transposes the subject by a perfect fifth or fourth and keeps
every generic interval. A tonal answer is required when the subject starts on sol, or leans on sol
at the start; sol is not transposed up to a note a fifth above the tonic. The drill generates
subjects of both kinds, asks which answer is required, and checks the written answer. A
countersubject is a second staff that is consonant with the subject on the species-1 rules.

### Cadence lab

**Needs:** Template.

**Modes:** hear and name PAC, IAC, or half cadence, first with only I and V (or i and V); write
that cadence in four voices (the part-writer checks it); add a predominant; add a cadential 6/4
and label it as the chapter says to label it; mark tonic, predominant, and dominant on a played
phrase and point at the cadence. The chapter's warning belongs in the item design: do not plant a
cadence every two bars.

**Right:** the label, and for a written cadence the final soprano (tonic for PAC, another chord
tone for IAC) and the bass motion.

### Prolongation lab

**Needs:** Template, then the part-writer when the answer is four voices.

**Modes,** one per chapter: V6 and inverted V7 expanding tonic at the start; a leading-tone chord
standing in for V, including vii°4/2 and the half-diminished seventh; the 6/4 types the summary
section distinguishes from the cadential 6/4; plagal motion after a cadence and at a beginning;
la in the bass at the beginning, middle, and end; iii under mi in the bass.

**Right:** the bass degree and the numeral. Several upper voicings pass.

### Embellishing tones

**Needs:** Template.

A two-voice line. Click the note outside the chord. Name it: passing, neighbor, appoggiatura,
escape, suspension, anticipation, or pedal. A write mode gives a skeleton and asks for one named
embellishment. Suspensions here are the chordal kind (prepare, strike, resolve), which should use
the same three-part check as fourth species.

### Sequence lab

**Needs:** Template.

**Modes:** descending fifths, descending thirds, ascending 5–6, then the chromatic chapter's
descending fifths, ascending and descending 5–6, and parallel 6/3. Two chords of the model are
given. The player writes the next copy. The chapter's writing order: whole model first, then the
whole first chord of the copy, then the rest.

**Right:** the copy transposes the model by the sequence's interval.

### Applied chords

**Needs:** Template.

Spell and resolve V, V7, vii°, and vii°7 of V, then of ii, IV, and vi. Three worksheet shapes from
the tonicization chapter, as modes: full figures including the half-diminished seventh; without the
half-diminished seventh; jazz and pop, root position, chord symbol plus numeral. Further modes:
a tonicized deceptive resolution, and one applied chord dropped into an otherwise diatonic phrase.

**Right:** spelling and the resolution of the leading tone and the chordal seventh.

### Pivot modulation

**Needs:** Template.

Name the closely related keys of a given key. Given an eight-bar sketch, pick the pivot (a chord
that functions in both), name the moment tonicization becomes a modulation, and finish in the new
key. Closely related only. Chromatic respelling is the chromatic speller.

### Phrase-form lab

**Needs:** Template.

Generated melodies, eight bars unless the mode says otherwise.

**Modes:** bracket the motive; label a sentence (basic idea, repetition, continuation, cadence);
label a period (antecedent, consequent, and which cadence is weaker); label a repeated phrase, a
compound (a sentence of periods, or the chapter's other compound), a hybrid (which beginning plus
which ending), or unique. Expansion: something was inserted or added outside. Contraction: two
functions share a bar. A write mode gives a two-bar basic idea and asks for a sentence.

**Right:** the labels and the bar numbers. Harmony underneath can be added from the cadence lab
once that exists. Melody-only is a legal first version, which matches the workbook's melody-only
sentence assignment.

### Section diagram

**Needs:** Template for generated pieces. **Score** when the musician imports one.

**Modes:** binary (simple, rounded, balanced), ternary (and whether each section is itself a
small form), pop phrases of two, three, and four parts, strophic, 32-bar AABA, verse-chorus.
The player marks sections and whether material returns. Core versus auxiliary (introduction,
coda, bridge, link) is a second pass.

Sonata (exposition, development, recapitulation, MC, EEC, ESC) and rondo (refrain, episode) are
the **Score** tool, Sonata map. A generated sixteen-bar binary is not a sonata, and pretending
otherwise would teach the wrong thing.

### Chromatic speller

**Needs:** Template, with the part-writer checking resolutions.

**Modes:** borrowed iv, ii°, ♭VI, ♭VII, and a Picardy third; ♭II6 and its usual resolution;
Italian, French, and German sixths, identified by le–fi in the voices rather than by stacking
thirds, plus the German diminished third (fi in the bass); CTo7 and CT+6; altered dominants and
the chapter's distinction between a real extension and a fake one; respell a German sixth as a
V7, or a diminished seventh, into the other key.

**Right:** the scale degrees. For an augmented sixth, le and fi must both be present and resolve
outward to an octave on sol.

### Transformation lab

**Needs:** Template. The geometry is small. Tonal does not need a new module first.

**Modes:** apply P, L, or R, then the chapter's further operations (SLIDE, N, H); walk a chain;
given two triads, find a short path on the Tonnetz; name a mediant relationship as grade 1
(diatonic), grade 2 (chromatic), or grade 3 (doubly chromatic). A compose mode plays the chain
as a short piano loop.

### Pattern lab

**Needs:** Template.

**Modes:** continue a converging omnibus and a diverging omnibus by one stage; continue an octave
divided into equal steps. These are "what is the next chord," not analysis essays.

### Swing coach

**Needs:** Template. Groove Pads can swing a grid. This one scores a player.

The ride plays. The player plays eighths. The tool reports the long-short ratio against a swing
grid (the chapter's "about 2:1") and whether the backbeat landed on 2 and 4. A second mode is
written swing syncopations to read, which Rhythm Reading can host if this stays a thin tool.

### Jazz symbols and voicings

**Needs:** Template. Chord Voicing Lab shows a shape. This one drills the chapter's guidelines.

**Modes:** symbol from a chord and the reverse, through the seventh; extensions; add versus sus;
build a voicing that may omit the fifth, doubles the bass or the root, and moves the upper voices
as little as possible while the bass takes the root. The chapter is explicit that these are
guidelines. The drill should mark a voicing that leaps in every upper voice, and allow a break
when the player is shown the guideline they broke.

### Changes lab

**Needs:** Template.

**Modes:** ii–V–I in all twelve keys, shells, guide tones by step; an applied ii–V; a turnaround;
substitute (an applied chord, a borrowed chord, a tritone sub a tritone away that shares the
tritone); a common-tone diminished seventh as an embellishment; read a lead sheet where the
substitute is in parentheses and play either.

**Right:** the chord tones, and for a tritone sub the shared tritone with the V7 it replaces.

### Chord-scale

**Needs:** Template.

A progression plays in one key. For each chord, pick the scale from the chapter's diatonic table,
not from the "any scale of this quality" list, unless the mode says "quality only." Then improvise
a bar on those notes, scored by pitch class. A third mode plants a line that changes scale every
chord with no common tones and asks what the chapter says is wrong with that (the voice-leading
warning). Blue notes and passing chromaticism are allowed in a bebop mode and forbidden in the
strict mode.

### Blues lab

**Needs:** Template.

**Modes:** write a basic 12-bar; a 16-bar (four phrases, tonic twice, then subdominant and
dominant); a minor blues; a jazz blues that inserts ii–Vs and a turnaround; connect thirds and
sevenths by step across the changes; spell the blues scale; trade two bars with the band.

### Pop syncopation

**Needs:** Template.

Hear a one-bar riff. Mark straight syncopation or tresillo. Then tap it. `lab.patterns.rhythms.tresillo`
already exists.

### Drumbeat grid

**Needs:** Template. Groove Pads is the authoring surface.

Hear one bar. Place kick, snare, and cymbal on a 16-step grid, or on an eighth grid in 6/8 and
3/4. Modes named as the chapter names them: basic rock, double-time, half-time, four-on-the-floor,
dembow, and a simple-triple backbeat. A kit-identification mode plays one instrument and asks
which piece of the kit it is, using the sampled kit.

### Pop texture

**Needs:** Template.

A short loop with up to five layers: explicit beat, functional bass, melody, harmonic filler,
novelty. Mute one. The player names the layer, or says which layer just dropped out. This is the
pop chapter's list, not the classical mono/homo/poly list.

### Pop schema ear

**Needs:** Template. This is the pop workbook's main task: name the schema, including a rotation
or a substitution.

**Modes:** blues-based (plagal, minor iv, double plagal, extended plagal); four-chord (doo-wop,
singer/songwriter, hopscotch, with the rotations and the substitutions listed in the index);
lament; circle of fifths; puff (I–III♯–IV); modal (the four in the index); a pentatonic loop.
The player names the schema and the key they hear. Singer/songwriter and hopscotch items should
sometimes be tonally ambiguous, and accept either relative key when the chapter says both are
plausible.

**Rewrite mode:** a singer/songwriter loop is given. Rewrite it so the tonic is fragile (present,
weakened, often in inversion), emergent (withheld until the last section), or absent (never a
chord; the melody still outlines it). Play both.

### Integer lab

**Needs:** Template.

**Modes:** pitch versus pitch class; integer, note name, and staff; ordered and unordered pitch
interval; ordered pitch-class interval; interval class. Octave equivalence is the point of the
pitch-class modes.

### Set-class bench

**Needs:** Template. `lab.theory` exposes Tonal's pitch-class sets.

**Modes:** normal order, by the clock or by the arithmetic the chapter shows; prime form; the Tn
or In that relates two sets, including the index; the interval-class vector; "these notes were
grouped: what do they share?" Hear the set as a chord. The set-class table in the book's back
matter is a reference, not something to copy into the tool. A free-write can ask for a short ABA
on one set class. It does not grade the piece.

### Collection ear

**Needs:** Template. Scale Ear remains the major/minor quiz.

Name a collection: the church modes, pentatonic, whole tone (and whether it is the even or the odd
one), octatonic (which of the three), hexatonic (which of the four), acoustic. A written mode
asks which note you would change to turn major into that collection. Pandiatonicism is "diatonic
notes, not functional harmony," judged on a generated texture, and can wait until the other
collections are in.

### Modern rhythm

**Needs:** Template.

**Modes:** read and tap an asymmetrical meter (5, 7, 3+3+2); a meter that changes every bar; a
polymeter (two clocks); a metric modulation (the old division becomes the new beat); an ostinato
against a changing melody. The clock already takes a meter and a tempo map. Ametric music,
timeline notation, and feathered notes stay reading until the notation can show them.

### Row matrix

**Needs:** Template. The community-starter list already names this.

Enter a twelve-tone row, or roll one. Show P, R, I, and RI as integers and on a staff, then the
48 forms. Naming mode: the same row labeled the way the naming chapter labels pitches, rows, and
matrix cells. Play the form. A row with a repeated pitch is rejected.

### Row properties

**Needs:** Template, on the same matrix.

**Modes:** mark a derived row's repeated trichord or dyad and hear it as a chord; say whether a
row is all-interval; find a segmental invariance; name the hexachord content; a partially ordered
set is shown as a cloud of pitches and the player names which orderings the row still allows.

### Color ear

**Needs:** Template, using the sampled instruments already in the SDK.

**Modes:** two instruments on the same line, blend versus contrast; a line dovetailed across two
instruments; attack on one instrument and sustain on another; a crescendo handed from one family
to another. The player names the device. "Treat each family as if it could stand alone" is a
voicing check when the player writes a chord: each family they used contains a complete chord, or
they broke the guideline on purpose.

### Range desk

**Needs:** Template. `lab.tuning` already transposes B-flat, E-flat, and F.

Pick an instrument. See its written range (new data; take the ranges from a standard table we
write, and cite it, rather than from the book's figures). Given a piano bar, rewrite it so the
sounding pitch is unchanged and every written note sits in range. Reject a part that does not.

### Hypermeter

**Needs:** Template.

A phrase plays. Tap the hyperbeat: one tap per bar, or one per two or three bars (the chapter's
hyperbeats in threes). Show the depth. A second mode, aimed at the in-development chapter,
repeats a bar or reinterprets the count and asks where the hypermeter slipped.

### Metrical dissonance

**Needs:** Template. The Polyrhythm Trainer performs a grouping dissonance. This one names it.

**Modes:** displacement (the same cycle, shifted) versus grouping (3 against 4, or another pair)
versus a dissonance that changes mid-phrase. A write mode asks for two ostinatos of different
lengths. That matches the workbook's grouping-dissonance composition, scaled down to a loop.

### Dictation pad

**Needs:** Template. Sing-back judges the voice. This judges what was written.

The order the dictation chapter gives: rhythm first, as slash notation (protonotation: a grid,
slashes for attacks, dashes for held notes, circles for rests), then staff rhythm; melody next,
degrees or movable do, then the staff; harmony last, bass note plus quality for a short phrase.
Each item plays a fixed number of times. The key and the meter are known before the first play,
unless a harder setting hides them.

### Sight-singing levels

**Needs:** Template. Extend Sing-back.

A new melody. Optional syllables. The click is the beat, and the conducting pattern can be shown.
The mic scores cents and whether the note landed in the right beat. Level 1 matches the first
example chapter's three sections in difficulty only. Level 2 matches the second chapter. Read
those chapters for the rhythm and leap limits, then generate. A sight-counting mode drops the
pitches and asks for the count, tapped.

## Suggested order

1. Clef ladder, interval builder, scale and circle, figured bass, chord speller. The workbook
   spends most of Fundamentals here, and each one is a quiz on components we have.
2. Pop schema ear, galant lab, cadence lab. The band can play these now, and no current template
   asks for the name of a pattern.
3. Dictation pad and sight-singing levels.
4. Applied chords and the chromatic speller. One spelling habit, two vocabularies.
5. Species workshop, then the SATB part-writer. One rule module. This is the largest gap between
   the book and the catalog.
6. Set-class bench and the row matrix.
7. Changes lab, blues lab, swing coach, drumbeat grid.
8. Phrase-form lab, section diagram, hypermeter.
9. Sonata map, fugal entries in a real piece, piano-to-parts, and the other **Score** rows.
   After a score can be imported.

## Coverage

| Part                              | Already | Build now | After a score |
| --------------------------------- | ------: | --------: | ------------: |
| Fundamentals                      |       7 |         9 |             0 |
| Counterpoint and galant schemas   |       0 |         5 |             1 |
| Diatonic harmony                  |       3 |         7 |             0 |
| Form                              |       0 |         2 |             1 |
| Chromaticism                      |       0 |         3 |             1 |
| Jazz                              |       3 |         5 |             0 |
| Popular music                     |       2 |         4 |             0 |
| 20th- and 21st-century techniques |       0 |         4 |             1 |
| Twelve-tone                       |       0 |         2 |             1 |
| Orchestration                     |       0 |         2 |             1 |
| Rhythm and meter                  |       3 |         2 |             0 |
| Aural skills                      |       3 |         2 |             0 |

Forty-seven drills are templates or checkers. The six "after a score" cells are one job each:
fugal entries, sonata and rondo, harmonic elision, a named post-tonal analysis, the Webern
examples, and piano-to-parts (orchestration case studies included). The build-now column is
[The drills](#the-drills).

Already, counted once: Fundamentals is Note Reader, Keyboard Note Finder, Key Signature Writer,
Accidental Helper, and the interval, scale, and chord-quality ear trainers. Harmony is the Roman
Numeral Decoder, Functional Ear, and the Practice Randomizer. Jazz is Chord Voicing Lab, Chord
Play-Along, and Improv Jam Tracks. Pop is Chart Play-Along and Groove Pads. Rhythm is Rhythm
Reading, the Polyrhythm Trainer, and Silent-Bar Drift. Aural skills is Sing-back, Pitch Match, and
Echo a Phrase.
