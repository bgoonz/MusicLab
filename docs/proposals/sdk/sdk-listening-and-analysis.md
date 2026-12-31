# SDK: listening, analysis and scoring

> **11 December 2026.** Built and live: chords from the mic (`onChordPitches`, `lab.takes.listen`, Check my chord) and the chromatic tuner with Open tuner. Still open: spectrum and tone features, a chord symbol with confidence, drum-hit classification, hearing yourself in headphones. A line below that calls section 2 open, or skips the tuner, is out of date; this note wins.


Proposals for what a tool can learn from the musician's playing: the microphone, MIDI input, analysis
of sound, and judging a performance. Today tools get monophonic pitch (about 40 a second), note
attacks and level from the microphone, MIDI note input, latency calibration, and `lab.score`
(timing and pitch matching per note, bar and pass). See the [SDK reference](../../../packages/sdk/REFERENCE.md).

Each proposal keeps the current privacy rule: **raw microphone audio never reaches a tool.** The host
analyses the sound and sends musical events or low-rate features.

Sources: [practice tools survey](../../archive/ideation/reports/Music%20practice%20tools%20survey.md) (S),
[SDK expansion](../../archive/ideation/sdk-expansion.md) (X). Status: **Open** unless marked.

## From the practice tools survey (December 2026)

### 1. Spectrum and tone features (8 surveyed tools)

TonalEnergy's harmonic view and "tone quality", VoceVista's spectrogram, formants and vowel chart,
Sing&See's timbre display, Peterson's strobe precision, Capo and Transcribe!'s spectrum view. Nothing
like this is possible from pitch, onset and level alone.

- **Proposal:** `lab.mic.onSpectrum(cb, { rate })`, sent at most 10–20 times a second, with only
  derived features: band levels (e.g. 1/3-octave or 32 log bands), the first 8–12 harmonic amplitudes
  of the current pitch, spectral centroid (brightness), and noisiness (flatness). Optionally
  `formants` (F1, F2) for a vowel chart. These cannot be turned back into intelligible audio, so the
  privacy rule holds.
- **Unlocks:** tone-quality long-tone drills, vowel and resonance practice for singers, brightness
  matching for winds, a spectrogram picture.
- **Layer:** host (DSP in the mic worklet) plus SDK. No ML.

### 2. Polyphonic and chord detection from the microphone (12 surveyed tools)

Yousician, Simply Piano and Simply Guitar, Flowkey, Skoove, Rocksmith+, Fender Play, JustinGuitar's
One Minute Changes, Trala's double stops, Uberchord, Chordify and Chord AI live mode all hear chords
or strums. The SDK's pitch is monophonic; MIDI covers keyboards only.

- **Proposal:** `lab.mic.onNotes(cb)`: the set of sounding pitch classes or notes with confidence,
  and `lab.mic.onChord(cb)`: a chord symbol with confidence. Start with a chroma-based detector
  (pitch-class energy) good enough for "did they play a G chord", then evaluate a small on-device
  model (for example a Basic Pitch-style network) for note-level detection.
- **Caution:** reviewers complain about unreliable polyphonic detection in the commercial apps. Ship
  it as "confidence", let tools ask for a held strum, and keep MIDI as the precise path.
- **Unlocks:** chord-change drills for guitar (One Minute Changes), strum checks, piano chord drills
  without a MIDI keyboard.
- **Layer:** host DSP, later ML on the device. Check model size and CPU on phones first.

### 3. Drum-hit classification (Melodics, Drumtune)

Melodics tells kick, snare and hat apart from one microphone after a per-kit calibration.

- **Proposal:** extend onsets with a coarse `kind` (`"low" | "mid" | "high" | "noise"`) from the
  spectrum features in proposal 1, and a `lab.mic.learnHits(names)` calibration that records a few
  hits of each drum and classifies later hits by nearest match.
- **Layer:** host DSP; small classifier, no network.

### 4. Hearing yourself and voice effects (Erol Singer's Studio, Smule)

Singers want their own voice in their headphones, sometimes with reverb.

- **Proposal:** a host-side monitor switch (`lab.mic.monitor({ on, reverb })`) that routes the mic to
  the output inside the host's audio graph. The tool never touches the audio.
- **Layer:** host. Needs a latency warning (Bluetooth headphones make monitoring unusable).

### 5. Tuner settings (TonalEnergy, Cleartune, Peterson, Intonia)

**Shipped 3 December:** `lab.tuning` and tuning options on `lab.score.pitch`/`cents` and
`<lab-tuner>` (reference, equal/just/Pythagorean or 12 offsets, key, transpose, letter/solfège/movable
do). Those were deployed in `7b035f1`. **Also shipped 3 December** (`e5e5693`, deployed in `8f13bbb`): the
pitch-history strip (`<lab-tuner history>`, used by Tuner & Long Tones) and `lab.tuning.set(options)`,
which `lab.mic` readings, pitch traces and `<lab-tuner>` follow; unset, everything stays A440 equal.
Nothing open to build; the strip hasn't been checked on the live site or a phone.

Original proposal, from when `<lab-tuner>` took a target note and tolerance only:

- **Proposal:** add `reference` (A4 in Hz, 400–499, default 440, also on `lab.score.pitch` and
  `lab.mic` note naming), `temperament` (equal, just in a key, Pythagorean, or a 12-value cent-offset
  table), `transpose` (written vs sounding pitch for B♭, E♭ and F instruments), `names`
  (`"letter" | "solfege" | "movable-do"`), and a pitch-history strip.
- **Layer:** SDK/UI only.

### 6. Vibrato, stability and pitch-trace helpers (singing and long-tone apps)

**Shipped 3 December:** `lab.analysis.pitchTrace`, `stability`, `vibrato`, `range` (deployed in
`7b035f1`), then (`e4db215`, deployed in `81e8de8`, unverified with a real voice) the `<lab-pitch-trace>` component (`live` follows the microphone, or a tool
passes readings to `add()`/`show()`; target notes with a shaded tolerance band; the line breaks at
gaps and turns green on a target; a screen-reader label with the note and cents).

Singing Carrots, Vocal Pitch Monitor, FirstChair and Tunable draw pitch over time and grade stability.
Tools can do this today from `onPitch`, but every tool writes the same code.

- **Proposal:** `lab.analysis.pitchTrace({ seconds })` giving a rolling buffer, plus helpers
  `stability(trace)` (cents spread), `vibrato(trace)` (rate in Hz and extent in cents), and
  `range(trace)` (lowest and highest steady notes). A `<lab-pitch-trace>` component draws a piano-roll
  trace over target notes.
- **Layer:** SDK/UI only.

### 7. Scoring silent-bar drift (an opening, not a gap)

**Shipped 3 December:** `lab.score.drift` and the Silent-Bar Drift template (`silent-bar-drift`,
/practice/rushing-dragging-timing-test).

Almost every metronome trainer mutes bars to expose drift, and almost none measures it. The survey
found only TempoMetro checks accuracy when the click returns.

- **Proposal:** a `lab.score.drift(expected, played)` helper reporting how the player's tempo moved
  across silent bars (ms per bar, rushing or dragging), and a template that uses it with mic onsets or
  MIDI. Publish the timing windows: no commercial app does.
- **Layer:** SDK and a template. Also listed in [templates and tool ideas](../tools/templates-and-tool-ideas.md).

## Carried over from earlier proposals

- **Unified performance input** (X8): one stream of timestamped notes and onsets for taps, MIDI and the
  mic. **Partly shipped:** `lab.score.match` takes all three; a single `lab.input.onNote` stream
  is still open.
- **Performance matching** (X3): **shipped** as `lab.score.match`.
- **Latency calibration:** **shipped** (`lab.mic.calibrate`, per device).
