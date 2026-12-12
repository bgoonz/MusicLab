# Song Chord Map: more robust, and merge "Guess the notes"

Planned 6 December 2026. Not started. Research notes, when added, go at the end.

**12 December 2026:** Transcribe by Ear is now Loop a Passage's **My recording** (`templates/video-loop-practice.html`, [template reduction round 3](template-reduction-3.md)); everything below applies to that mode. **10 December 2026:** Song Chord Map was merged into Transcribe by Ear ([template dedupe](../history/plans/template-dedupe.md)): its chart is now Transcribe by Ear's **Find the chords**, beside Guess the notes. That replaces the "one tool, chord mode and notes mode" decision below; the robustness steps still apply, to that chart.

## Today

- **Song Chord Map** (`templates/song-chord-map.html`, v2): you open a file and choose a passage (90 s at
  most, via `lab.media.transcribe`). Basic Pitch turns it into notes in a Web Worker. `chordTimeline`
  (`packages/sdk/src/chord-timeline.ts`) groups the notes into frames, scores chord templates and smooths the
  result with Viterbi. Unclear passages stay blank.
- **Transcribe by Ear** (`templates/transcribe-helper.html`, v3) has "Guess the notes": the same Basic Pitch
  pass, shown as notes on a keyboard. Its markers, slowing down, bass/top filters and keyboard are the real
  value. Note guessing is a side feature.

## Decision: one tool for hearing a recording, chord mode and notes mode

- Song Chord Map becomes the place for "what's in this recording": **Chords** (the chart) and **Notes** (the
  piano roll from Basic Pitch, with "Add to my notes").
- Transcribe by Ear keeps markers, looping and the bass/top filters, and drops "Guess the notes". It gets
  a link: "Find the chords and notes in Song Chord Map", which opens the same file.
- Neither template is removed. Saved data keeps its shape, and the version goes up on each.

## Make the chords more robust

1. **Two listeners, combined.** Add a chroma (pitch-class energy) analysis of the audio next to Basic
   Pitch's notes. That would be a constant-Q or Web Audio FFT folded into 12 pitch classes, tuned to the
   song's own reference pitch (A=440 ± cents, estimated first). Score each chord on both. Basic Pitch misses
   dense, distorted or reverb-heavy chords; chroma catches them.
2. **Separate the bass.** Find the lowest note in each beat from a low-band chroma (under about 250 Hz) to
   name inversions and to break ties (C vs Am7).
3. **Beat-synchronous chords.** Find the tempo and beats first (see below), then decide one chord per beat,
   or per half bar. Changes snap to beats, which removes most of the flicker. Viterbi switches chords more
   easily on downbeats.
4. **Key prior.** Estimate the key (Krumhansl-style profiles on the whole passage's chroma) and give a small
   bonus to diatonic chords, so borrowed chords are still possible but less likely by accident.
5. **Confidence, not just blank.** Show each chord's confidence. For low-confidence beats show the top two
   ("C or Am7?") instead of a blank, with a tap to pick one. Your pick is kept.
6. **Longer files.** Analyse in 30 s windows with overlap in the worker, and show progress. The 90 s cap
   becomes a whole song (about 6 min), still on the device.
7. **Optional: stem separation.** Splitting a song into vocals, drums, bass and other first (as Moises does)
   needs a much larger model. Spike it later as a server-side option. It isn't in this plan.

## Tempo, beats and other Moises-style features

- **Tempo and beats:** onset-strength envelope → tempo estimate (autocorrelation / comb filter) → beat
  tracking (dynamic programming, Ellis-style) → downbeats from chord-change and bass-onset positions.
  Show BPM, a click track you can turn on, and bar numbers on the chart.
- **Key:** from the chroma above, shown as "Key: E major (likely)".
- **Sections:** a self-similarity matrix of beat chroma → repeated blocks labelled A/B/C ("verse",
  "chorus" only as a guess). Use these for loop markers.
- **Tuning:** the reference pitch offset, so transposing and the chord names stay right for detuned
  recordings.
- **Already there:** speed, transpose and loop (the media player).

## Steps

1. Spike: the chroma + beat + key analysis in `apps/web/src/sandbox/` (the worker), on 10 test recordings
   with chords marked by hand. Measure the share of beats with the right chord against today.
2. Protocol: extend `lab.media.transcribe` (or add `lab.media.analyze`) to return
   `{ notes, chords, beats, tempo, key, tuning, sections }`.
3. Song Chord Map v3: Chords/Notes switch, beat grid, BPM and key, top-two chords, tap to correct.
4. Transcribe by Ear v4: drop Guess the notes, add the link.
5. Tests: unit tests for chroma, beats and key on synthetic audio (a C–G–Am–F loop at 92 BPM). Browser test:
   a short fixture file shows the right chords, BPM within ±2, and the key.

## Open questions

- What test recordings to use (owner's own playing is safest for rights).
- Whether a server-side model (stems, better chords) is worth the cost later. It would need the paid key.

## Research notes (6 December 2026, quick)

- **Essentia.js** ([site](https://essentia.upf.edu/essentiajs), [repo](https://github.com/MTG/essentia.js)) runs in the
  browser (WebAssembly, about 2 MB, 1–3 s to start; run it in a Web Worker and load it only when needed,
  [write-up](https://dev.to/tagmybeat/i-built-a-free-music-tool-i4l)). It has beat tracking and BPM, and key
  detection from HPCP chroma with Temperley, Krumhansl and EDMA profiles
  ([music extractor](https://essentia.upf.edu/streaming_extractor_music.html)). The C++ library also has
  `ChordsDetection`; **check that the JS build exposes it.** **Licence: Essentia is AGPL-3.0 as far as I know.
  Check that before using it.** If AGPL doesn't fit, write our own versions of steps 1–4 above (chroma,
  tempo, beats, key). They are small, well-documented algorithms.
- **Chord models:** recent transformer models lead
  ([seq2seq with chord tokens, 2025/26](https://arxiv.org/abs/2512.22621v1)). Large-vocabulary models are on
  pip ([lv-chordia](https://pypi.org/project/lv-chordia/), ISMIR 2019). Training on generated audio helps
  rare chords ([paper](https://arxiv.org/html/2508.05878v1)). These are Python/PyTorch, so for us they mean
  a server or an ONNX export in a worker; a later spike.
- **What Moises offers** ([features](https://moises.ai/features),
  [Apple's article](https://developer.apple.com/articles/moises/)):
  - stems (vocals, drums, bass and other on the free tier; finer splits paid)
  - BPM with a bar and beat grid
  - chords synced to playback at **Easy / Medium / Advanced** levels
  - the key, with the chords transposed to any key
  - one shared analysis feeding every feature

  Its chords still struggle with jazz and bossa harmony. Worth copying: **chord simplification levels**
  (Easy = triads only, Medium = adds sevenths, Advanced = everything). This is easy for us, since the
  quality is already known for each chord.

- **Not found:** which model Moises uses for stems (Demucs is the common open one; not confirmed).
