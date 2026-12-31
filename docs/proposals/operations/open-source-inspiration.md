# Open-source projects to learn from

> **11 December 2026.** alphaTab is the Guitar Pro importer. Basic Pitch, on-device chord detection and live mic chords are built. FSRS lives in `packages/sdk/src/saving/spaced.ts`, not only in `services/practice/review.ts`. Don't treat "alphaTab when Guitar Pro is next" or "live chords not yet" as open work.


Open-source projects that do something close to Practice Lab, and what each could teach us or give us.
Researched on 5 December 2026 from READMEs, project pages and GitHub stats. **Nobody has opened these
codebases or run them yet**, so every item here is a lead, not a finding. Star counts and last-push dates
are from the GitHub API on 5 December 2026.

Status: **Open** unless marked.

## Licences come first

Practice Lab takes payments, so it is a commercial product. Projects under **GPL or AGPL** (Strudel,
Music Blocks, Neothesia, Sightread, ftrain/sightreading under LGPL) are for ideas only: do not copy their
code into the app, the SDK or the templates. **MIT, BSD, 0BSD, Apache-2.0 and MPL-2.0** projects can be
used as dependencies (MPL asks that changes to its own files stay open). [A browser DAW](../tools/browser-daw.md)
already applies the same rule to DAWs.

## How this compares with what we already have

| Area                      | Practice Lab today                                                                                | Where it lives                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Pitch from the microphone | YIN, one note at a time                                                                           | `packages/sdk/src/input/pitch.ts`                                            |
| Notation                  | abcjs, plus our own staff input and tab                                                           | `packages/sdk/src/score/notation.ts`, `ui/`                                        |
| Music theory and sound    | Tonal and Tone.js                                                                                 | `packages/sdk/src/theory/theory.ts`, `voicings.ts`, `samples.ts`                    |
| Sampled instruments       | SoundFont through spessasynth                                                                     | `packages/sdk/src/sound/samples.ts`                                                |
| Spaced repetition         | Leitner boxes (same day, 1, 3, 7, 16 days) worked out from session history; FSRS since 5 December | `apps/web/src/services/practice/review.ts`, `lab.review`                              |
| Untrusted tools           | Opaque-origin iframe on its own site, CSP, validated messages, watchdogs                          | [04 — Sandbox and protocol](../../code-architecture/04-sandbox-and-protocol.md) |

## Code we could use

### 1. ts-fsrs for spaced repetition

[ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) (MIT, ★905, active) is the TypeScript version of
FSRS, the scheduler Anki now uses. Instead of fixed boxes it estimates how well each item is known and
when it will be forgotten, so easy items wait longer and hard ones come back sooner.

- **Proposal:** replace the fixed Leitner waits in `services/practice/review.ts` with FSRS, replaying the same
  session history (a miss is "Again", a right answer is "Good"). Keep `lab.review.items[].box` (1–5) for
  existing tools, worked out from the FSRS interval, and keep the due date. Later it could also answer
  "what should I practise today?" across Routines and the Calendar.
- **Layer:** host. No tool change needed; the Spaced-Repetition Quiz's own fallback waits can follow.
- **Status: live** (5 December 2026, `fc54af7`): `packages/sdk/src/saving/spaced.ts` wraps `ts-fsrs` 6 (FSRS-7,
  90% retention, whole-day waits, at most a year). `services/practice/review.ts` replays history through it, tools get
  `lab.spaced`, and the Spaced-Repetition Quiz (template v2) uses it and carries old boxes over.

### 2. alphaTab for tab, scores and Guitar Pro files

[alphaTab](https://github.com/CoderLine/alphaTab) (MPL-2.0, ★1.9k, pushed 5 December) shows tab and standard
notation together, plays them with its own synthesizer and a following cursor, and opens Guitar Pro 3–7,
alphaTex and (partly) MusicXML.

- **Proposal:** try it for the Guitar Pro import in [notation 4](../sdk/sdk-notation-and-scores.md#4-more-from-imported-files-6-surveyed-tools),
  either as a parser in the host or as a renderer. At least read how its cursor follows playback.
- **Watch:** bundle size, and whether its synth clashes with our clock.

### 3. OpenSheetMusicDisplay for full MusicXML scores

[OSMD](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay) (BSD-3, ★2k) draws MusicXML with VexFlow.
abcjs cannot show what teachers export from MuseScore, Finale or Sibelius.

- **Proposal:** a small test showing a teacher's MusicXML in a lesson. Playback is a separate add-on, so
  our own sound would play it.
- **Status: live** (5 December 2026, `2679d3a`): a lesson's Scores section takes `.musicxml`, `.xml` or
  `.mxl` files (up to five, kept on the device). OSMD 3.0 draws them on the sandbox site's `score.html`, with
  its own CSP, and the app sends the XML by message. Playback, a cursor and syncing to recordings are planned
  in the [Score Player](../../plans/songs-and-scores/score-player.md).

### 4. Basic Pitch for chords and transcription

Spotify's [basic-pitch-ts](https://github.com/spotify/basic-pitch-ts) (Apache-2.0, ★368, last pushed 2023)
turns a recording into notes, several at once, in the browser through TensorFlow.js.

- **Proposal:** the model behind [listening 2](../sdk/sdk-listening-and-analysis.md#2-polyphonic-and-chord-detection-from-the-microphone-12-surveyed-tools)
  (chords from the mic) and transcription of takes for Transcribe Helper and the Looper. Load it only
  when a tool asks for it; it is heavy.
- **Status: built** (5 December 2026): the app runs Basic Pitch (TensorFlow.js 3, model in
  `apps/web/public/models/basic-pitch`, one lazy ~1 MB chunk) on audio it already holds and gives tools
  only the notes: `lab.takes.transcribe(take, { from, to })` and `lab.looper.transcribe(layer?)`, up to
  90 s a call. `lab.theory.chordsIn(notes)` names chords. The Looper Pedal (v2) has Show the notes.
  `lab.media.transcribe({ from, to })` hears the musician's own file (the looped passage by default), and
  Transcribe by Ear (v3) has Guess the notes. Live chords from the microphone are built (`lab.mic` chord mode, `lab.takes.listen`).

### 5. pitchy to check our pitch detection

[pitchy](https://github.com/ianprime0509/pitchy) (0BSD, ★141) uses the McLeod method.
[pitchfinder](https://github.com/peterkhayes/pitchfinder) has YIN, AMDF and others.

- **Proposal:** compare them with our YIN in `bench/` on voice, low bass and guitar, looking for octave
  jumps and how fast a note settles. Only switch if one is clearly better.
- **Status: done, no switch** (5 December 2026, `f765686`): on sine, voice-like, guitar-like and
  inharmonic bass tones with controlled noise, our detector matched or beat pitchy everywhere, and was
  about ten times closer on inharmonic bass. The comparison found low pure tones in noise reading sharp
  (YIN stopped on a wiggle in the dip); fixed by taking the dip's lowest point. The tuner now shows whole
  cents, as hardware and app tuners do.

### 6. Keep up with Tonal

[Tonal](https://github.com/tonaljs/tonal) (★4.3k, active) is already an SDK dependency (`voicings.ts`,
`bass.ts`). Nothing to add; check its changelog when upgrading.

## Product ideas (ideas only where the licence is GPL or AGPL)

- **[OpenEar](https://github.com/ShacharHarshuv/open-ear)** (TypeScript, ★192): ear-training exercises that
  adapt to the player, including chords heard as numbers in a key. Check our ear templates against its list.
- **Sightread** ([sightread.dev](https://alternativeto.net/software/sightread/about), GPL) and
  **[Neothesia](https://github.com/PolyMeilex/Neothesia)** (GPL, ★1.6k): falling-note piano with a wait mode.
  Our fretboard highway and Wait-Mode Play-Along do the same; look at how they load MIDI files and at
  Sightread's mode that is half falling notes, half sheet music.
- **[ftrain/sightreading](https://github.com/ftrain/sightreading)** (LGPL): endless generated sight-reading with
  a step-by-step curriculum. A model for steady difficulty in Note Reader and Rhythm Reading.
- **[Strudel](https://github.com/tidalcycles/strudel)** (AGPL, ★3k): a live-coding music editor in the browser
  that highlights each note in the code as it plays. The Workshop could highlight the pattern that is
  sounding. Its scheduler is worth reading next to `clock.ts`.
- **[Chrome Music Lab](https://github.com/googlecreativelab/chrome-music-lab)** (Apache-2.0, ★2.4k): simple,
  playful experiments. A standard for first-visit templates.
- **[Music Blocks](https://github.com/sugarlabs/musicblocks)** (AGPL, ★943): programming music with blocks,
  for teachers. Relevant if a no-code way to build tools is ever planned.
- **[BeatDaddy](https://www.github.com/donanroherty/BeatDaddy)**: a metronome with a chord drone.
- **[earbetter](https://github.com/ryanatkn/earbetter)** (Unlicense): ear-training tools and a small audio library.

## Sandbox and AI building

- **[E2B Fragments](https://github.com/e2b-dev/fragments)** (Apache-2.0, ★6.4k) and
  **[Cloudflare VibeSDK](https://github.com/cloudflare/vibesdk)** turn a prompt into a sandboxed app. VibeSDK runs
  on Cloudflare like our Worker. Compare how they feed errors back to the model and stream output with
  our automatic error repair.
- **[CopilotKit Open Generative UI](https://docs.copilotkit.ai/google-adk/generative-ui/open-generative-ui)** uses
  an iframe with a message bridge to app functions, like our sandbox. Comparing how strictly each side
  checks messages would make a useful security review (see [security and privacy](../website-and-phone/security-and-privacy.md)).

## Suggested order

1. ~~ts-fsrs in `services/practice/review.ts`~~ (live).
2. ~~pitchy and pitchfinder against our YIN~~ (done; ours kept).
3. ~~OSMD for lesson scores~~ (live); alphaTab when Guitar Pro import is next.
4. ~~Basic Pitch~~ (built for takes and loops; `lab.media` and the live microphone next).
