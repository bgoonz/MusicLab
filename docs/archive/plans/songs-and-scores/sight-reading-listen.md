> Archived 11 December 2026. What is still open is in [the plan](../../../features/tools/play-it-as-written.md). This file is the finished part, not a task list.

# Sight reading by ear: Play It as Written

Status: **live** (first release `c05c0148`, 10 December 2026). The v2 practice flow shipped in `75e27820`. Bryan's
request (10 December): a sight-reading template that gives you notes to play, listens, says whether you
played what's written with a reasonable margin, plays the passage back after a miss and lets you try
again, ships about 20 tunes that sound like music, and opens your own scores.

## What we already had

| Piece | Where | What it does | Limits |
|---|---|---|---|
| Live pitch | `packages/sdk/src/input/pitch.ts`, run by the app in `apps/web/src/sandbox/input.ts` | YIN (FFT difference, CMND threshold 0.15) refined on the spectral peak, on 8192-sample frames (~170 ms) reported ~40 times a second, clarity ≥ 0.85; `lab.mic.onPitch` | **Monophonic.** Sub-cent on steady tones. The long frame smears note boundaries (a reading straddling two notes); readings are dated at the frame's middle. Chords and noise give no pitch. |
| Attacks | `OnsetDetector` in `packages/sdk/src/input/analysis.ts` (AudioWorklet) | Energy jump > 2.5× the 100 ms average, 70 ms refractory, sample-accurate; `lab.mic.onOnset` | Good on struck/plucked/tongued notes; slurred notes on winds, strings and voice have no energy jump, so pitch change has to split them. |
| Polyphonic notes | Basic Pitch (TF.js, ~1 MB, Web Worker): `lab.takes.transcribe`, `lab.takes.listen` (≤ 10 s), `lab.media.transcribe` | Notes with onsets from a recording, chords too | Offline (after the take), 10 s from the mic, 90 s per call; ~71% note F on piano in its paper. |
| Judging | `lab.score.match` | Time-based matching (good/ok/off within 35/75/150 ms) | Built for playing in strict time; a wrong note and a timing slip interact; no tuning or octave allowance. |
| Score import | App's passage picker → `lab.excerpt` (MusicXML, Guitar Pro, text tab) | Whole scores, choice of part and bars | Lives in the app; tools can't open MIDI or ABC. |
| Music engine | `claude/music-engine-34b074` | Arrangements, band parts | Generation only; no transcription. |

So "the transcription engine" is two things: a solid live monophonic pitch tracker (YIN) plus an energy
onset detector, and an offline polyphonic one (Basic Pitch). Neither turned readings into a reliable note
list, and nothing lined that list up with a score.

## Research conclusion

Full notes with 33 sources: `side-session-notes/…/sight-reading-transcription-research.md` (outside the
repo). The short version:

- **The gain is in note segmentation and score alignment, not a bigger pitch model.** Our YIN is already
  pYIN-class on clean monophonic audio (pYIN RPA 0.92 on MDB-stem-synth; full CREPE 0.97, mostly from
  noise robustness).
- **Ruled out by licence** for a closed commercial app: Essentia.js (AGPL; commercial licence on
  request), aubio/aubiojs (GPL), pitchfinder (GPL), LibPyin (GPL).
- **Ruled out by size or scope:** full CREPE (~42 MB), Onsets and Frames (piano only, large, no Worker).
- **Permissive and small, for later:** SwiftF0 (MIT, < 1 MB ONNX, ~180× real time on one core, robust
  in noise, 176 ms look-ahead), CREPE tiny (MIT, 0.5–1 MB, not real time on CPU), Pitchy (0BSD, MPM),
  `audiojs/pitch-detection` (MIT, pYIN + Tony's note model).
- **Best practice:** hysteresis and a minimum note length; ignore octave slips at attacks; split repeated
  notes at onsets; grade by aligning the detected note list with the written one (Needleman–Wunsch /
  edit distance: match, wrong pitch, extra, missed). On-line time warping (Dixon; Arzt & Widmer) for a
  live cursor.

**Choice for v1:** no new model and no download. Keep YIN + onsets, add a note tracker and an
alignment-based matcher in the SDK (`lab.reading`), all pure and unit-tested. It fails soft by
construction: nothing to load, and the template also works with a MIDI keyboard or the keys on screen.

## What was built

**SDK, additive: `lab.reading`** (`packages/sdk/src/reading/`, REFERENCE.md section):

- `listen()`: a `NoteTracker` over `lab.mic` readings. A note starts when a new pitch holds for 2
  readings (~50 ms) more than 0.6 semitone from the current note's median, or at an attack; ends at a
  silence (> 120 ms) or at a new attack on the same pitch (repeated notes, once the note is ≥ 90 ms).
  Its pitch is the median of its readings (first one dropped), so vibrato and scoops don't move it.
  Single stray readings and octave slips are ignored. `ignoreOnset` drops the tool's own click.
- `match(written, heard, options)`: Needleman–Wunsch alignment. Costs: missed 1, extra 0.6, wrong pitch
  1.2, other octave 0.3 (0.05 with `octaves`), plus up to 0.5 for timing; a wrong note can only stand in
  for a written one within the timing window, and nothing pairs beyond 2 beats. Defaults: ±50 cents,
  ±½ beat, pass 85%, extras allowed `max(2, n/8)`. Before judging it takes off a steady tuning offset up
  to 40 cents (median distance from the nearest semitone) and lines up a performance that's steadily
  early or late by up to 1½ beats. Verdicts: right, wrong, octave, early, late, missed; percent counts
  early/late/octave as half.
- `open(file)`, `abc(text)`, `passage(melody)`: MusicXML (.musicxml, .xml, .mxl), MIDI (format 0/1) and
  ABC read into the same shape as `lab.excerpt` (so `toAbc()` / `<lab-score>` indexes line up).

**Template: `templates/sight-reading-listen.html` ("Play It as Written", Sight-reading).** Tune list,
`<lab-score clock>` with a one-bar count-in (or "My own pace": order only, ends itself 1.5 s after the
last expected note, or Done), microphone / MIDI / keys on screen, marks green / amber / red with a
reason on hover, a one-line result ("80%: 12 of 15 right, 2 wrong, 1 missed. First slip: G4 for F4."),
and after a miss it plays the passage (cello for bass clef, else piano) with each note lit, then Try
again has the focus. Settings: timing, speed, pass mark, tolerance (50/35/25 cents), any octave, click
(off by default with the mic: headphones). Your own scores: Open a score file, kept on a `lab-shelf`
(`lab.memory("scores")`); long scores show bars from–to, at most 16 at a time. `lab.excerpt` from the
app's picker appears as "Your passage".

**Built-in tunes (20):** all public-domain melodies, written out in ABC for this tool (no third-party
files copied): Ode to Joy, Frère Jacques, Au clair de la lune, Lightly Row, Mary Had a Little Lamb
(Lowell Mason), Row Your Boat, London Bridge, Yankee Doodle, Old MacDonald (easy); Amazing Grace, Auld
Lang Syne, Oh! Susanna (Foster), Minuet in G (Petzold), Greensleeves, Eine kleine Nachtmusik (Mozart),
Für Elise (Beethoven) (medium); bass clef Ode to Joy, Lightly Row, Amazing Grace; alto clef Twinkle.
Credits are in the tool ("Where the tunes come from"). Composers died before 1900, so these are public
domain everywhere; OpenScore (CC0) and Mutopia are good sources for more.

**What a file loses (said in the tool):** chords keep the top note; first part, top staff, first voice
only; repeats played once (the last ending kept); grace notes, chord symbols, lyrics and decorations
skipped; first key and meter only; MIDI rounded to sixteenths, busiest track only; ABC triplets draw
approximately (the score's ABC is written in sixteenths).

## Tests

- `packages/sdk/src/reading/reading.test.ts` (27): matcher tolerances (cents, tuning offset, octaves,
  timing window, shift, free time, far-away notes, missed and extra limits), tracker (pitch changes,
  stray readings, repeated notes at attacks and silences, attack dating, vibrato, blips), ABC, MIDI,
  MusicXML readers and file sniffing.
- `templates/sight-reading-listen.test.ts` (21): all 20 tunes read as whole bars with no dropped parts.
- `tests/e2e/sight-reading-listen.spec.ts`: every tune draws one score note per written note; own pace
  right (20 cents sharp throughout) passes; wrong + missed notes are marked, it plays back, Try again
  passes; with the beat on Eine kleine (60 ms late) passes; ABC and MusicXML files open and are kept, a
  PNG is explained; fits 375px. Microphone input is the app's pitch and attack messages posted to the
  tool, as the Sing-Back specs do.

## Needs a real instrument

- Thresholds against real sound: piano (decay, repeated notes), guitar (fast decay), flute and violin
  (soft attacks, slurs, vibrato), voice (scoops), low cello/bass notes (long YIN periods, 170 ms frame).
- Speakers vs headphones: the passage played back or the click heard by the mic.
- With the beat on a real device: mic latency calibration and the ½-beat window at faster tempos.
- Large real MusicXML/MIDI files from MuseScore and others.

## Next (not in v1)

1. Spectral-flux onsets (in-house) for soft attacks; split slurred repeated notes better.
2. Optional SwiftF0 (MIT, < 1 MB ONNX) second-opinion pitch track, loaded lazily, falling back to YIN.
3. "Check my recording": `lab.takes.record` + Basic Pitch for piano/guitar, where it beats YIN on
   repeated and decaying notes.
4. A live cursor that follows the player (on-line time warping) in My own pace.
5. A practice page, picture and SEO entry for the template; an /about credit line if Bryan wants one.
