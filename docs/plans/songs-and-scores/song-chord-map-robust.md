# Song Chord Map: more robust, and merge "Guess the notes"

**Status, checked 29 December 2026: partly overtaken.** Planned 6 December. The better chord engine shipped on 16 December
([template reduction, Task 11](../../archive/plans/tools-and-templates/template-reduction.md): 85.6% to 97.2% on the synthetic set), and
[Song Studio](../../features/tools/song-studio.md) now does the beats, tempo, key and separation. What is left is checking it against
Bryan's own marked recordings (C4). The chord recogniser and licence research at the end is still the reference.

**12 December 2026:** Transcribe by Ear is now Loop a Passage's **My recording** (`templates/video-loop-practice.html`, [template reduction round 3](../../archive/plans/tools-and-templates/template-reduction-3.md)); everything below applies to that mode. **10 December 2026:** Song Chord Map was merged into Transcribe by Ear ([template dedupe](../../archive/plans/tools-and-templates/template-dedupe.md)): its chart is now Transcribe by Ear's **Find the chords**, beside Guess the notes. That replaces the "one tool, chord mode and notes mode" decision below; the robustness steps still apply, to that chart.

## Today

- **Song Chord Map** (`templates/song-chord-map.html`, v2): you open a file and choose a passage (90 s at
  most, via `lab.media.transcribe`). Basic Pitch turns it into notes in a Web Worker. `chordTimeline`
  (`packages/sdk/src/recordings/chord-timeline.ts`) groups the notes into frames, scores chord templates and smooths the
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

## Research: chord recognisers that could run in the browser (16 December 2026, Task 11 step 1)

For [Task 11 of the template reduction](../../archive/plans/tools-and-templates/template-reduction.md#task-11-transcribe-by-ear-gives-a-dependable-chord-chart). It shipped on 16 December.
Limits: runs in the browser, nothing over a few tens of MB, and the licence of the code **and** of the
trained weights must allow a paid product.

"WCSR" is the weighted chord symbol recall, the share of time the label is right, scored with `mir_eval` on
pop datasets (Isophonics/Beatles, RWC, uspop2002, Billboard). Published numbers come from full-band studio
recordings; none of these was trained or tested on a phone recording of one guitar or a piano, so the
figures are an upper bound for our use. Where I couldn't read a figure from the source, it is marked "about".

| Candidate | What it is | Browser route | Size | Code licence | Weights licence | Published WCSR (majmin / sevenths) | Solo guitar or piano on a phone |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Basic Pitch** (Spotify, what we have) | Note transcriber (notes, not chords) | TF.js, already in `apps/web/src/sandbox/transcription/transcribe-worker.ts` | about 1 MB model (`apps/web/public/models/basic-pitch`, 988 KB) plus TF.js | Apache-2.0 | Apache-2.0 (ships with the code) | not a chord model; chords come from our `chordTimeline` | Good on clean piano and guitar notes; misses strummed, dense chords and decaying strings, which is what a chord chart needs |
| **BTC** (Park et al., ISMIR 2019, [repo](https://github.com/jayg996/BTC-ISMIR19), [paper](https://arxiv.org/abs/1907.02698)) | Transformer over CQT frames, 25 or 170 chord labels | ONNX export of the PyTorch model, onnxruntime-web, plus our own CQT front end (it uses librosa's CQT, which would have to match exactly) | about 12 MB weights (not stated in the repo); onnxruntime-web's wasm adds about 10 MB | MIT | **not stated**: the repo's MIT licence is the only one; the weights were trained on copyrighted commercial audio. Would need the author's word before a paid product | majmin about 0.76–0.80, root about 0.82 (uspop2002 reproduction in [arXiv 2601.02101](https://arxiv.org/abs/2601.02101)); large vocabulary sevenths about 0.65 | Out of domain (trained on band mixes); unknown |
| **crema** (McFee, [repo](https://github.com/bmcfee/crema)) | Structured chord model (root, bass, pitch classes), Keras | Convert Keras → TF.js; front end is pumpp's CQT | a few MB (Keras h5 in the package) | BSD-2-Clause (repo sidebar; older releases ISC) | ships in the package under the same licence; trained on commercial audio, no separate statement | McFee & Bello 2017: majmin about 0.82, sevenths about 0.70 (about) | Out of domain; unknown |
| **Chordino / NNLS-Chroma** (Mauch & Dixon 2010) | Algorithm: log-frequency spectrum, tuning estimate, NNLS note activations, bass and treble chroma, HMM over chord dictionary | Re-implement in TypeScript (it's an algorithm, no weights) | 0 (code only) | Vamp plugin is GPL-2.0, so **we can't copy its code**, but the published method is free to re-implement | none | MIREX 2010–2014: majmin about 0.73–0.78 on Billboard/Beatles (about) | Works on any timbre: designed for real recordings; no training data to be out of domain from |
| **autochord** ([repo](https://github.com/cjbayron/autochord)) | Bi-LSTM-CRF on NNLS chroma | TF.js possible, but its features come from the GPL Chordino plugin | about 1 MB | MIT | MIT | majmin about 0.67 (its README) | Unknown |
| **ChordMini** ([repo](https://github.com/ptnghia-j/ChordMiniApp)) | An app around BTC and Chord-CNN-LSTM | **Server only** (Python backend), not a browser model | n/a | MIT (app) | taken from upstream projects, not stated | as BTC | n/a |
| **Omnizart** (Music and Culture Tech Lab) | Harmony Transformer chord module, among others | TF/Keras → TF.js, conversion untested; front end is its own CQT | tens of MB with all modules; the chord checkpoint alone was not measured | MIT | released with the code, MIT; trained on BPS-FH (classical piano) and McGill Billboard | Harmony Transformer paper: about 0.80 majmin on Billboard (about) | Piano: partly in domain (BPS-FH) |
| Essentia.js, madmom | — | — | — | AGPL-3.0 (Essentia) | madmom's models CC BY-NC-SA | — | **Excluded** by the decided limits |

### What the numbers say

- No model above clears both bars cleanly. The best published chord models (BTC, crema, Omnizart) score
  about 0.76–0.82 majmin on band mixes, but their **weights have no clear commercial licence** (BTC, crema)
  or are unproven in the browser (Omnizart), and every one needs `onnxruntime-web` or a Keras conversion, a
  new dependency and a weights download, plus a CQT front end matched to the training one.
- The gap between a good feature pipeline and those models is small on studio pop (Chordino about 0.75 vs
  BTC about 0.78 majmin) and probably smaller on our material: one instrument, clean harmony, no drums. The
  models' extra accuracy comes mostly from learning band-mix timbre, which our users don't have.
- What actually fails today is the front end: Basic Pitch hears strummed chords as a few short notes, and
  `chordTimeline` then decides chords every 0.1 s with no beats, key or tuning.

### Recommendation: a better feature front end feeding our own `chordTimeline`

Most accurate that fits our limits: **an NNLS-Chroma-style front end, written by us (no GPL code copied),
with beats, tuning and key, feeding a beat-synchronous `chordTimeline`.** No new dependency, no weights, no
licence question, a few tens of KB of code, and it handles 6 minutes in seconds in a worker:

1. Decode once (the app already does, at 22 050 Hz mono).
2. Tuning: the circular mean of spectral peak deviations from A=440, so a guitar 30 cents flat names the
   right chords.
3. A semitone spectrum (MIDI 28–96) from an 8192-point FFT, tuned, and non-negative note activations
   (a fixed harmonic dictionary, multiplicative updates) so a note's overtones don't read as a fifth or third.
4. Treble chroma (the activations folded into 12) and bass chroma (the low notes, weighted to the lowest).
5. Onset envelope → tempo (autocorrelation with a prior around 100 BPM) → beats (Ellis's dynamic
   programming) → the bar's first beat from where chords and bass change.
6. Beat-synchronous features → `chordTimeline`: template scores on treble chroma plus a bass bonus, a key
   prior (Krumhansl profiles), Viterbi with changes cheaper on the first beat of a bar or half bar, and the
   two best chords kept for uncertain beats.

Run in windows in the worker, with progress and cancel; the tool gets beat features and chords, never the
audio. If later we want a model on top, the one to try is **Omnizart's chord checkpoint** (MIT code and
weights) through `onnxruntime-web`, only after measuring it on our test set; that needs a dependency and a
download, so Bryan's OK first. BTC and crema need their authors' word on the weights.

Accuracy goal for this round: beat today's Basic Pitch → `chordTimeline` on the test set
(`tests/fixtures/chords/`), measured by `scripts/bench/chord-accuracy.ts`; the numbers are in
[Task 11](../../archive/plans/tools-and-templates/template-reduction.md#task-11-transcribe-by-ear-gives-a-dependable-chord-chart).

## Research: licence and server cost (E10, 16 December 2026)

Bryan's E10: research the cost and the Essentia.js licence first, no spend. Nothing was bought, and no account
was made. Prices are list prices read on 16 December 2026.

### Essentia.js licence

- **Licence:** essentia.js is **AGPL-3.0** ([repo](https://github.com/MTG/essentia.js)). The C++ Essentia it
  compiles is AGPL-3.0 too. MTG's page says the open licence is "for non-commercial applications" and that
  Essentia "can be licensed commercially"
  ([licensing page](https://essentia.upf.edu/licensing_information.html)).
- **Commercial licence:** yes, MTG sells one, but **no price is published**. Contact: mtg-info@upf.edu
  ([same page](https://essentia.upf.edu/licensing_information.html)). MTG doesn't sublicense the GPL/LGPL
  third-party libraries some algorithms use, so a buyer clears those separately or builds without them. The
  pre-trained Essentia models are CC BY-NC-SA 4.0, also sold "upon request".
- **AGPL in our closed paid web app:** shipping the WASM to users' browsers is conveying the program, so we
  would have to offer its source. If our tool code and Essentia count as one combined work, our code would
  have to be AGPL too ([AGPL text](https://www.gnu.org/licenses/agpl-3.0.html)). Whether a separate Web Worker
  that only exchanges messages is a separate program is a legal grey area (**not confirmed**; no lawyer
  asked). MTG's own "non-commercial" wording suggests they would expect a commercial licence. **Conclusion:
  not usable in our paid closed app without buying the commercial licence.**
- **What the JS build exposes:** `ChordsDetection`, `ChordsDetectionBeats`, `HPCP`, `Key`, `KeyExtractor`,
  `BeatTrackerMultiFeature`, `BeatTrackerDegara`, `RhythmExtractor2013` and `PercivalBpmEstimator` are all in
  the [API docs](https://mtg.github.io/essentia.js/docs/api/Essentia.html). `TuningFrequency` was not found as
  its own algorithm (only as a parameter).

### Cost of a server-side chord recogniser

Assumptions: a 4-minute song; 1–3 songs per active user per day, so 30–90 songs per user per month.
Self-hosted run times are **estimates, not measured**: about 20 s of CPU for decode, CQT or NNLS chroma and a
small model like BTC (3M parameters).

| Route | Per song | Per 1,000 songs | Cold start | Commercial use of the weights or service |
| --- | --- | --- | --- | --- |
| Self-hosted on [Modal](https://modal.com/pricing), CPU (2 cores, 2 GiB, about 20 s) | about $0.0006 | about $0.60 | Python + PyTorch container, about 10–30 s (**not confirmed**) | Depends on the model (below). Starter plan has $30/month free compute |
| Self-hosted on [Replicate](https://replicate.com/pricing), CPU at $0.0001/s | about $0.002 | about $2 | Similar. A private model is billed for setup and idle time too, which can cost more than the runs | Same |
| Replicate public [triadmusic/chord-detection-cnn-lstm](https://replicate.com/triadmusic/chord-detection-cnn-lstm) (T4) | about $0.018 | about $18 | Runs "typically within 82 seconds" | **Licence not stated**; can't use until confirmed |
| [fal](https://fal.ai/pricing) | GPU only, from $0.000553/s; no chord model | n/a | n/a | Overkill for this |
| [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/models/) | **No music or chord model** in the catalogue | n/a | n/a | n/a |
| [Music.ai](https://music.ai/pricing) chords module, $0.04/min (beats $0.03/min extra) | $0.16 (+$0.12 beats) | $160 (+$120) | Hosted, async job | Commercial API |
| [Fadr API](https://fadr.com/docs/api-billing), $0.05/min (stems + chord MIDI + key + tempo) | $0.20 | $200 | Hosted | Commercial API |
| AudioShake | No published price; credit-based, enterprise form ([billing](https://developer.audioshake.ai/billing)). Chord recognition **not confirmed** | — | — | — |
| Chordify | **No public developer API found** | — | — | — |

Per active user per month: self-hosted CPU about $0.02–0.18; Music.ai about $4.80–14.40 for chords alone.

**Licences of the weights:**
- **BTC:** the code is MIT. A third-party conversion says the weights are CC BY-NC-SA 4.0 because the training
  annotations forbid commercial use ([btc-chords-GGUF](https://huggingface.co/cstr/btc-chords-GGUF)).
  **Not confirmed** by BTC's authors, so treat BTC as non-commercial.
- **Chordino / NNLS-Chroma:** GPL-2.0, no trained weights. Running the unmodified plugin **on our server**
  doesn't distribute it, so plain GPL puts no source duty on us. It is usable commercially server-side
  (**not confirmed** by a lawyer). We still can't copy its code into the browser bundle.
- **Omnizart:** MIT code and weights (see the table above), so it is the commercial-safe model option.
- **Essentia server-side:** unmodified AGPL use over a network has no source duty under §13, but MTG frames the
  open licence as non-commercial. Ask MTG before relying on it.

### Recommendation

1. **Keep the in-browser route from the research above.** Our own NNLS-style chroma, beats and key feed
   `chordTimeline`. No Essentia.js (AGPL, licence price unknown) and no multi-GB model.
2. If a server pass is wanted later, the cheap, licence-clean option is **Chordino (unmodified, GPL-2.0) or
   Omnizart's chord model on a pay-per-second CPU host**. That is about $1–2 per 1,000 songs. It would run as
   a fail-soft extra: if it is slow, cold or down, the browser chart stands. A hosted API (Music.ai, about
   $160 per 1,000 songs) is roughly 100× dearer and only worth it with stems.
3. Any of these needs **Bryan's OK** first: a new account, a new dependency or service, and spend.
   Before paying for Essentia, email MTG for a quote (mtg-info@upf.edu).
