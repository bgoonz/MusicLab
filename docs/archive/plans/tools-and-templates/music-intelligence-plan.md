# Music intelligence and audio quality: revised plan (9 December 2026)

> **Archived 29 December 2026.** Steps 1 to 3 shipped as the band's arranger, recorded samples and iPhone sound ([band sound](../../../features/tools/band-sound.md)). AI-generated jam tracks were not built.

The music-engine session's review of [Bryan's original plan](music-intelligence-plan-original.md), after
research and an audit of the SDK. Full research with a source for every claim:
`side-session-notes/…/music-engine-research.md` (outside the repo); the key sources are linked below.

**In one line:** most of the "robotic" sound comes from how our band _plays_, not from missing AI. Fix the
playing first (shared, in the SDK, free), then the samples (free, CC0/CC-BY), and treat AI audio
generation as an optional extra that can never block a tool.

## What I agree with

- Shared infrastructure, not per-tool fixes. The SDK already is that place (`lab.band`, `lab.parts`,
  `lab.patterns`, `lab.sound`), and AI-built tools already use it through `REFERENCE.md`.
- Two pipelines: **exact, symbolic music for exercises** (every note known) and **generated audio only
  for jam tracks**, never for anything graded.
- Zero cost as a hard rule, cache first, never a silent switch to anything paid.
- Humanization must be musical and switchable off where an exercise needs exact timing.

## What the audit found

| Area                 | Today                                                                                                                                                                     | Effect                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Chords in `lab.band` | `voiceChord`: every chord in root position, stacked from octave 3                                                                                                         | The biggest "computer" tell: block chords jumping in parallel |
| Comping rhythm       | One pattern repeated identically every bar                                                                                                                                | Mechanical                                                    |
| Bass                 | Root on 1 and 3 for every style except swing (walking) and bossa/country (two-beat)                                                                                       | Funk, rock, pop and Motown all sound the same                 |
| Drums                | One groove bar repeated; fixed velocities; no fills                                                                                                                       | No phrasing, no dynamics                                      |
| Swing                | `lab.clock.setSwing` moves the clock's ticks, but the band schedules from beat times, so **band off-beats were never swung** (the "swing" groove played straight eighths) | Jazz and shuffle sound stiff                                  |
| Timing and dynamics  | Every hit exactly on the grid, same velocity                                                                                                                              | No feel                                                       |
| Samples              | "MS Basic" (MIT; FluidR3-derived) rendered to MP3: **one velocity layer**, a sample every 3 semitones                                                                     | Thin piano, no soft/loud colour                               |
| Room                 | Band dry unless a tool adds effects                                                                                                                                       | Sounds boxed in                                               |
| Duplication          | Little: templates mostly call `lab.band`/`lab.sound`. `voicings.ts` already has voice leading but the band didn't use it                                                  | Fixing the band fixes every tool that uses it                 |

Four templates use `lab.band` (Chord Play-Along, Improv Jam Tracks, Pop Schema Ear, Trade Fours); AI-built
tools use it too.

## What the research found

**Models** (code licence / weights licence / commercial?):

- **ACE-Step 1.5**: MIT code and weights, commercial OK ([repo](https://github.com/ace-step/ACE-Step-1.5),
  [model](https://huggingface.co/ACE-Step/Ace-Step1.5)). BPM, key and time signature controls; no chord
  control, and no published accuracy numbers. Runs on Apple silicon (MPS/MLX; the 2B "turbo" with the small
  LM is the low-memory setup). **Already runs in the browser on WebGPU** (a public static Space,
  [shreyask/ace-step-webgpu](https://huggingface.co/spaces/shreyask/ace-step-webgpu): ~2 GB download,
  ~4 GB free RAM, desktop Chrome/Edge 113+ and Safari 26+, not phones). **The best candidate.**
- **MusicGen / audiocraft**: MIT code, **CC-BY-NC 4.0 weights** for every size and the Transformers.js port
  ([card](https://huggingface.co/facebook/musicgen-small)). **Ruled out** (non-commercial). Meta's chord-aware
  JASCO is CC-BY-NC too.
- **ChatMusician**: 7B, built on Llama 2 (its terms likely apply), outputs ABC, not updated since April
  2024 ([card](https://huggingface.co/m-a-p/ChatMusician)). **Drop**: Claude already writes ABC and
  progressions; the engine's rules do the musical part better and exactly.
- **Magenta.js** (MusicVAE, GrooVAE, ImprovRNN): Apache code, small chord-conditioned checkpoints (5–27 MB),
  runs in the browser on TF.js; but **checkpoints carry no licence**, npm last released 2021 and it pins
  Tone 14 ([repo](https://github.com/magenta/magenta-js),
  [checkpoints](https://github.com/magenta/magenta-js/blob/master/music/checkpoints/README.md)). **Park**: only
  worth it for GrooVAE drum humanizing if Google confirms the licence; our rules already cover it.
- **Music Flamingo**: non-commercial, and it only analyses audio ([card](https://huggingface.co/nvidia/music-flamingo-hf)). **Drop.**
- **Basic Pitch**: Apache-2.0, runs in the browser on TF.js ([basic-pitch-ts](https://github.com/spotify/basic-pitch-ts)),
  JS package unchanged since 2022. **Keep for later**: checking generated tracks' key and chords, and
  "transcribe a recording".
- Others: Stable Audio 3.0 Small is good and tiny (0.6B), but its Community Licence is revenue-capped
  ($1M) and revocable ([card](https://huggingface.co/stabilityai/stable-audio-3-small-music)): second choice.
  YuE (Apache, 6–7B) is too heavy.

**Samples** (all free; CC-BY needs a credit line):

- **Salamander Grand Piano**: CC-BY 3.0, 16 velocity layers ([archive](https://archive.org/details/SalamanderGrandPianoV3));
  a small MP3 set is what Tone.js's own examples use.
- **VCSL** (CC0) and **VSCO-2-CE** (CC0): orchestral, percussion, keys ([VCSL](https://github.com/sgossner/VCSL),
  [VSCO](https://github.com/sgossner/VSCO-2-CE)).
- **FreePats acoustic drum kit**: CC-BY 4.0, multi-velocity ([FreePats](https://freepats.zenvoid.org/Percussion/acoustic-drum-kit.html)).
- **Karoryfer**: free basses and drums (check each pack's licence).
- **tonejs-instruments**: CC-BY 3.0, 19 instruments ([repo](https://github.com/nbrosowsky/tonejs-instruments)).
- **Avoid:** WebAudioFont (GPL code, unlicensed sources), Hydrogen kits (mostly GPL), smplr's hosted copies
  (no licence files), jRhodes (non-commercial).
- **Engines:** keep Tone.js (already in use); **SpessaSynth** (Apache-2.0) is already our offline renderer,
  so new SoundFonts drop into `scripts/render-sounds.ts`.
- **iPhone silent switch**: Web Audio goes quiet; `navigator.audioSession.type = "playback"` fixes it where supported.

**Hosting at a true $0:**

| Option                                        | $0 for sure?                                                                                                                                        | Serves users?                                                                                                                                          | Verdict                       |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| HF ZeroGPU Space (free account, 30+ days old) | Yes: GPU time comes from **each caller's** daily quota (2 min signed out, 5 min signed in) ([docs](https://huggingface.co/docs/hub/spaces-zerogpu)) | Yes, if the browser calls it directly; a Worker proxy pools everyone into one quota ([API docs](https://huggingface.co/docs/hub/spaces-api-endpoints)) | **Use, as optional capacity** |
| HF CPU Gradio Space                           | No: Gradio/Docker Spaces now need PRO ($9/mo); only static Spaces are free ([docs](https://huggingface.co/docs/hub/spaces-overview))                |                                                                                                                                                        | No                            |
| Visitor's own browser (WebGPU)                | Yes                                                                                                                                                 | Desktop only, 2 GB once                                                                                                                                | **Use, desktop opt-in**       |
| Modal                                         | No: card required ([billing](https://modal.com/docs/guide/billing))                                                                                 |                                                                                                                                                        | No                            |
| Replicate, Lambda, HF Inference Providers     | No: billing or credits needed                                                                                                                       |                                                                                                                                                        | No                            |
| Colab free                                    | Forbids serving web apps ([FAQ](https://research.google.com/colaboratory/faq.html))                                                                 |                                                                                                                                                        | No                            |
| Cloudflare Workers AI                         | Yes, hard stop ([pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/))                                                          |                                                                                                                                                        | No music models               |
| Bryan's Mac, offline                          | Yes                                                                                                                                                 | Fills a static library                                                                                                                                 | **Use** for the library       |

## What I'd change or drop

1. **Do the arrangement layer before any model.** It's where the realism is, it costs nothing, works on
   phones and keeps exercises exact. (Done on the branch, see below.)
2. **Drop** ChatMusician, MusicGen and Music Flamingo (licences or no real gain). Park Magenta.
3. **Don't build a big "MusicData v1" format now.** The engine's arranged events (bar, beat, nudge,
   duration, velocity, notes or drum) are already a plain format, and `lab.notation.toMidi` exports MIDI.
   Grow it when a second consumer needs it.
4. **Generated audio is a jam-track extra only**, cache-first, desktop/opt-in, behind a kill switch, and
   **it fails soft** (Bryan, 9 December): if the engine or a model fails, the tool falls back to the
   arranged band and never blocks a page or a request.
5. **No live generation through our Worker.** At $0 it can't scale (pooled quota); visitors call the free
   Space themselves or use cached tracks.
6. **Listening benchmark: Bryan's ears**, on a localhost demo, rather than a scoring framework.

## Order of work

1. **Arrangement engine in the SDK** (branch `claude/music-engine-34b074`, done, not merged):
   `lab.music` (arrange, voice, bassLine, feels) and `lab.band({ feel: "human" })` as the default:
   voiced and voice-led chords by style (rootless jazz, shells, triad inversions, drop-2, power chords,
   fourths), bass lines by style with approach notes (pop, rock, funk, bossa, Motown, boogie, reggae, disco,
   walking…), comping rhythms that vary bar to bar and anticipate the next chord, drum dynamics, ghost
   notes and fills at 4- and 8-bar phrase ends, real swing on the band, per-player push and spread, a
   little room reverb. `feel: "strict"` keeps the old exact playback. New styles: `fusion`, `blues`.
   **If the arranger throws, that bar plays the old way** (tested).
2. **Better samples** (needs Bryan's OK to download): Salamander piano with 2–3 velocity layers, the
   FreePats drum kit with velocity layers, and a better electric piano and bass from the CC0/CC-BY sets,
   self-hosted in the sandbox like `ms-basic` (with credits), lazy-loaded, the old set as fallback.
3. **iPhone audio**: `audioSession.type = "playback"` in `unlock()`; test on Bryan's phone.
4. **Melodic exercises**: motif-and-answer phrases in `lab.randomizer` using the same chord-tone targeting.
5. **Experimental jam-track generation** (second branch): an ACE-Step 1.5 ZeroGPU Space the browser calls
   directly, an in-browser WebGPU option for desktops, and a static library of tracks generated offline;
   always behind a fallback to the arranged band. Needs a free Hugging Face account from Bryan (no card).
6. Later, only if 5 proves worth it: Basic Pitch to check a generated track's key and tempo before it
   enters the library.
