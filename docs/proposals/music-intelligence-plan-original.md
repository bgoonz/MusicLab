# PracticeLab — Specialized Music Intelligence and Audio Quality Enhancement Plan (Bryan's original, 9 December 2026)

Bryan's plan from chat, sections 4–20 lightly condensed into lists with nothing dropped. The music-engine session reviews it, researches it and writes the revised plan
beside it (`music-intelligence-plan.md`); this file stays as the original.

## 1. Primary objective

Significantly improve the musical and audio quality of PracticeLab across all existing and future practice tools.

Many AI-generated music practice tools produce technically correct but musically uninspiring content. Common problems include:

- Sterile, robotic backing tracks.
- Chord progressions without interesting voicings.
- Unnatural rhythmic patterns.
- Repetitive, predictable melodies.
- Artificial-sounding synthesized instruments.
- Bass lines that simply follow root notes.
- Drum patterns without groove or dynamics.
- Exercises that sound like computer-generated sequences rather than actual music.

The objective is to make PracticeLab sound as though its musical content was composed, arranged, and performed by competent human musicians.

This should be achieved through shared infrastructure rather than individually implementing audio improvements within each tool.

## 2. Strict zero-cost requirements

The implementation must not introduce additional monetary costs.

- Do not purchase API credits.
- Do not subscribe to additional services.
- Do not provision continuously running paid servers.
- Do not enable automatic billing or paid overages.
- Do not introduce paid sample libraries.
- Prioritize open-weight models that permit the intended commercial use.
- Prioritize browser-side inference and audio processing.
- Use local hardware for offline generation when necessary.
- Only use hosted inference services if spending can be reliably restricted to zero.
- If free inference capacity is exhausted, fall back to locally generated or previously cached content.
- Never silently switch to a paid provider.

Verify current pricing, licensing, hosting eligibility, and resource requirements before integrating any external dependency.

A free compute credit is not equivalent to a guaranteed free service. If a provider cannot enforce a zero-dollar spending limit, do not enable it for production inference.

## 3. Audit the existing audio architecture

Before implementing changes, inspect the entire PracticeLab codebase.

Identify:

- Every tool that generates or plays musical audio.
- Existing synthesizers, samples, sequencers, and audio libraries.
- How chord progressions are generated.
- How melodies and exercises are generated.
- How backing tracks are constructed.
- Whether musical logic is duplicated across tools.
- How AI-generated tools access audio functionality.
- Existing audio playback issues on mobile devices.
- Opportunities to consolidate musical functionality.

Document the current architecture and identify the highest-impact opportunities for improvement.

Preserve existing functionality and avoid unnecessary rewrites.

## 4. Create a centralized Music Intelligence Engine

Develop a shared music engine that can be consumed by all PracticeLab tools.

The engine should provide capabilities such as: chord progression composition; chord voicing generation; melodic composition; bass line generation; drum arrangement; accompaniment generation; groove and rhythmic variation; instrument selection; musical humanization; audio rendering; backing track generation; exercise generation; musical validation; MIDI generation and export.

Separate the engine into four conceptual layers:

- **Composition layer:** decides what notes, chords, rhythms and phrases should be played.
- **Arrangement layer:** turns basic musical ideas into complete arrangements with instrumentation, voicings, dynamics and variation.
- **Performance layer:** makes the arrangement feel performed by human musicians.
- **Audio rendering layer:** converts arrangements into high-quality audible output.

The general-purpose LLM responsible for building a practice tool should be able to request musical content from this engine without implementing its own synthesizer or composition logic.

## 5. Evaluate specialized open-weight music models

Investigate the following models and projects. Do not assume that every model is suitable for production or commercial use.

- **ACE-Step** (https://github.com/ace-step/ACE-Step): instrumental backing tracks, realistic arrangements, genre-specific accompaniment, musical texture and production quality, reusable audio assets. Prioritize as a candidate for generating realistic audio offline. Test whether it reliably follows specified keys, tempos, chord progressions and instrumental constraints.
- **MusicGen** (https://github.com/facebookresearch/audiocraft): instrumental music, short backing tracks, loops, style-specific accompaniment. Check the licensing of the model weights independently of the source code. Do not deploy weights with incompatible noncommercial restrictions.
- **ChatMusician** (https://github.com/hf-lin/ChatMusician): symbolic composition, melodic exercises, phrases, chord progressions, ABC notation, structured musical reasoning. Determine whether its output is meaningfully better than existing general-purpose LLM-generated musical content.
- **Magenta MusicVAE and related symbolic models** (https://github.com/magenta/magenta): melodic variation, drum grooves, phrase generation, interpolation, human-like rhythm. Investigate browser-compatible implementations where practical.
- **Music Flamingo:** musical understanding, audio analysis, arrangement evaluation, harmonic analysis, feedback. Treat as a potential analysis and evaluation component rather than a primary generator.
- **Basic Pitch** (https://github.com/spotify/basic-pitch): audio-to-MIDI transcription, extracting melodies from generated audio, analyzing recorded performances, converting audio into reusable material.

Model selection requirements: benchmark candidates using identical musical requests. Compare musical quality, harmonic accuracy, tempo accuracy, rhythmic quality, instrument realism, controllability, inference time, memory requirements, licensing and zero-cost deployment feasibility. Select models on actual musical output rather than popularity or general AI benchmarks. Do not integrate every model simply because it is available.

## 6. Implement two distinct music generation pipelines

**Pipeline A: Generative audio.** Use specialized audio generation models to create realistic recordings. Best for jam tracks, improvisation practice, genre-specific backing tracks, inspiration, listening exercises, full arrangements, realistic accompaniment. Example request: "Create a 60-second instrumental jazz-fusion backing track in A Dorian at 105 BPM, featuring expressive electric bass, natural acoustic drums, Rhodes piano, and subtle rhythm guitar. Leave sufficient space for a lead guitarist to improvise. Avoid vocals and prominent lead melodies." Generated audio should be validated before being published or used in exercises.

**Pipeline B: Structured composition and realistic rendering.** Use symbolic models, musical algorithms and curated patterns to generate structured arrangements, rendered with realistic sampled instruments. Best for chord progression trainers, ear training, scales, arpeggios, sight-reading, rhythm training, melodic dictation, interactive accompaniment and anything needing exact synchronization. This pipeline must preserve exact knowledge of every note, chord, beat and measure, instrument assignments, durations, tempo, key and structure. Do not use unrestricted generative audio for exercises that require exact accuracy unless the output can be reliably validated.

## 7. Replace sterile synthesis with realistic sampled instruments

Improving composition alone will not solve poor audio quality. Investigate free, appropriately licensed instrument libraries and browser-compatible sample playback: Tone.js, Web Audio API, AudioWorklet, WebAudioFont, SoundFont-compatible engines, FluidSynth, GeneralUser GS (subject to license verification), open instrument sample libraries.

Prioritize: acoustic piano, Rhodes, Hammond-style organ, acoustic guitar, clean electric guitar, electric bass, upright bass, acoustic drums, percussion, strings.

Where available use multiple velocity layers, round-robin samples, natural attack and decay, sustain behaviour, articulation-specific samples and release samples. Avoid relying only on oscillator tones for accompaniment (they remain useful for metronomes, pitch recognition and some ear training). Load samples lazily and cache them locally.

## 8. Build a musical humanization engine

Humanization should be musically intentional, not merely random. Genre-aware.

- **Timing:** controlled microtiming, swing and shuffle, behind/ahead-of-the-beat phrasing, instrument-specific feel, coordinated bass and drums, natural strumming.
- **Dynamics:** variable velocities, phrase-level crescendos and decrescendos, natural accents, ghost notes, strong/weak beats.
- **Articulation:** legato and staccato, note overlap, muted notes, sustained notes, guitar strumming, instrument-appropriate articulation.
- **Arrangement:** fills at phrase boundaries, bass approach notes, inversions, voice leading, passing chords where permitted, rhythmic comping, motifs, call and response, tension and resolution.

Humanization must not compromise an exercise's educational requirements (a rhythm accuracy exercise may need exact timing; a jazz backing track benefits from expressive timing).

## 9. Improve chord progression generation

Don't play chord names as root-position block chords. Generate a coherent arrangement: inversions, smooth voice leading, genre-specific voicings, register management, comping rhythms, independent bass, appropriate extensions, transitions, instrument-specific techniques.

- **Jazz:** rootless and shell voicings, walking bass, swing drums, syncopated comping, tasteful extensions.
- **Blues:** shuffle, turnarounds, dominant sevenths, blues bass movement, expressive accompaniment.
- **Funk:** syncopated bass, sixteenth-note patterns, muted guitar comping, tight drums and bass.
- **Rock:** natural grooves, guitar voicings, power chords where appropriate, bass movement and fills, phrase-based variation.
- **Jazz fusion:** extended harmony, syncopation, expressive bass, Rhodes and electric guitar, dynamic drums, tasteful complexity.

Preserve user-specified harmony unless reharmonization is explicitly requested.

## 10. Improve melodic exercise generation

Melodic exercises should sound like short pieces of music: motivic development, repetition with variation, question-and-answer phrases, rhythmic diversity, intentional rests, harmonic targeting, tension and resolution, natural phrase lengths, difficulty-aware intervals, genre-specific phrasing. An exercise teaching a scale should show how the scale is used musically, while keeping strict educational constraints (an intermediate A Dorian exercise should sound like a legitimate jazz-fusion phrase, not random A Dorian notes).

## 11. Create a reusable backing track library

Generate musical assets once and reuse them. Build an internal library of backing tracks, accompaniment patterns and phrases, generated offline on local hardware or verified free inference. Organize by genre, key, tempo, time signature, progression, difficulty, instrumentation, feel, duration and loop compatibility. Keep separate stems where practical (drums, bass, piano, rhythm guitar, other) so users can mute instruments. Store compressed, on existing hosting within its free limits. Don't generate a new track for every playback.

## 12. Implement intelligent asset reuse

Search for compatible existing content before generating anything: key transposition, tempo adjustment, looping, muting, section rearrangement, pattern variation, combining stems, re-rendering symbolic arrangements. For symbolic music, transpose and change tempo before rendering. For recorded audio, pitch-shift and time-stretch only within ranges that keep quality acceptable.

## 13. Zero-cost inference and deployment architecture

Priority order:

1. **Browser-side execution:** ONNX Runtime Web, Transformers.js, TensorFlow.js, WebGPU, WebAssembly, Web Audio. Lightweight fallback for mobile without WebGPU or memory.
2. **Cached musical assets:** the default for common content.
3. **Local offline generation:** PyTorch MPS, MLX, ONNX Runtime, quantized inference, mainly to populate the shared library. Don't require the developer's computer to stay online.
4. **Verified free hosted inference:** Modal free allowances, Hugging Face ZeroGPU, other legitimate recurring free resources — only if the license permits the use, the provider permits the deployment pattern, spending is reliably restricted to zero, usage limits are enforced, paid overages are impossible or disabled, and it fails gracefully. Treat as optional capacity, not a critical dependency.

## 14. Integrate the music engine with AI-generated tools

Newly generated tools get shared musical capabilities through a stable, documented interface, conceptually: `generateChordProgression()`, `generateMelody()`, `generateArrangement()`, `generateBassLine()`, `generateDrumGroove()`, `getBackingTrack()`, `renderArrangement()`, `humanizePerformance()`, `playInstrument()`, `transposeArrangement()`, `exportMIDI()` — adapted to the existing architecture. Tools describe their musical needs (key, genre, tempo, instruments, complexity, lead excluded, loopable, user progression) and the engine decides how to meet them. Update the tool-generation prompts and docs to discourage home-made synthesizers. Generated tools must never reach private inference credentials or bypass usage limits.

## 15. Standardize musical data

A shared, versioned format supporting key and mode, tempo, time signature, chord symbols, measures, note events, MIDI pitches, durations, velocity, articulation, instruments, sections, groove settings, audio asset references, loop points, generation provenance and licensing, so content moves between tools (a progression from one tool usable by an improvisation trainer, backing-track generator, ear-training tool or MIDI exporter).

## 16. Musical validation and quality control

Automated checks: key and scale constraints, correct progression, measure lengths, valid durations, tempo accuracy, instrument ranges, clipping, excessive silence, seamless loops, unexpected vocals, corrupt output, educational constraint violations. Analyze generated audio where practical; don't assume a generative model follows chords or tempo.

Listening benchmark: jazz ii–V–I, twelve-bar blues, funk groove, rock backing track, jazz-fusion improvisation track, beginner pentatonic exercise, intermediate melodic exercise, advanced arpeggio exercise, swing rhythm exercise, odd-meter accompaniment. Compare current PracticeLab output with the proposals, scoring 1–5 for musicality, instrument realism, groove, harmonic accuracy, expressiveness, educational usefulness and overall enjoyment. Include human listening tests.

## 17. Mobile audio reliability

Must work on mobile, especially iOS Safari. Test audio start after a tap, AudioContext resume, sample loading, playback inside embedded tools, cross-origin iframe permissions, memory limits, Bluetooth and headphones, screen lock and unlock, backgrounding, interruption recovery, switching tools, simultaneous playback, volume and mute (including the iPhone silent switch), orientation changes. Use a shared audio lifecycle manager where possible. No autoplay; a clear tap-to-enable-audio when needed. Test on real hardware.

## 18. Implementation phases

1. **Audio audit and immediate quality:** audit, find duplicated logic, sampled instruments, better voicings, humanization, mobile fixes, baseline benchmarks.
2. **Shared music infrastructure:** the engine, standard data, arrangement and rendering interfaces, migrate representative tools, automated validation.
3. **Specialized model experiments:** benchmark open-weight models, local hardware, zero-cost inference options, licensing, choose candidates.
4. **Offline asset generation:** backing tracks, grooves and phrases, indexed library, caching and retrieval, transposition and tempo.
5. **AI tool-generation integration:** expose the APIs to generated tools, update instructions, reference implementations, migrate tools incrementally.
6. **Optional live generation:** only within zero cost — request deduplication, rate limiting, global quotas, cache first, automatic fallback, admin kill switches, usage monitoring.

## 19. Acceptance criteria

Backing tracks sound substantially more like real music; progressions have convincing voicings and accompaniment; melodic exercises sound composed; instruments sound natural; genres are recognizable; accuracy is preserved; existing and new tools share the infrastructure; mobile playback is reliable; users can customize and reuse content; the system works when specialized inference is unavailable; no additional monetary cost.

## 20. Instructions for the implementing agent

Start by inspecting the repository and finding the most practical integration points. Don't immediately deploy external infrastructure or install large models. First establish what improved arrangement algorithms, realistic sampled instruments, browser-side processing and reusable assets can achieve; then benchmark specialized models to see where they add a meaningful improvement. Prefer incremental, measurable improvements over a large rewrite. Document architectural decisions, licensing, model limits, performance tradeoffs and cost risks. The goal is not more AI but a genuinely musical platform whose exercises and accompaniment musicians actively want to play along with.
