# Song Studio: how it is built, where it stands, where it is going

> **Archived 29 December 2026.** A snapshot of 20 December, before MuScriptor and BS-RoFormer went live. Song Studio today is the [feature doc](../../../features/tools/song-studio.md).

20 December 2026, for Bryan. Written on the branch `claude/song-transcription` from the code and docs in that
worktree. Each claim was checked against a file; where I could not, it says "not verified". Numbers are the
ones the docs already hold: I ran no benchmark for this page.

## 1. The whole app on one screen

| Part | Where it runs | What one use costs |
|---|---|---|
| Website and app shell (`apps/web`) | Firebase Hosting; the same code inside the phone app | Nothing per use |
| Tools (the HTML files in `templates/`, Song Studio is one) | A locked box on a second site (`apps/sandbox`, Cloudflare Pages). A tool never gets the sound or the network; it asks the app | Nothing |
| The tool kit `lab.*` (`packages/sdk`) | Inside that box, on the musician's device | Nothing |
| Worker (`apps/worker`) | Cloudflare Workers plus a small database (D1): accounts' credits, AI, stem tickets | Cloudflare's free tier, for now |
| Firebase | Sign-in and the musician's saved data | Free tier |
| Stem separation (`services/stems`) | Modal, a rented graphics chip that wakes only for a song | About half a cent to 3 cents a song; free songs are paid by you, capped at $20 a month |
| AI tool builder | Worker calling OpenRouter | Free key $15 a month; paid key $300 total, expires 31 May 2027 |

Source: [docs/code-architecture](../../../code-architecture/README.md) (checked on 16 December, so a month old),
[docs/spend.md](../../../spend.md). Everything Song Studio does with notes, chords, beats and the page runs on the
device. Only the optional "separate the instruments" press leaves it.

## 2. Song Studio today (live on main)

```mermaid
flowchart LR
  A[File or microphone] --> B[Decode to mono sound]
  B --> C[Basic Pitch, in a worker]
  B --> D[Chords and beats, no model]
  C --> E[Join notes, decode lines]
  D --> F[Rhythm reading]
  E --> F
  F --> G[Score writer, per layout]
  G --> H[Chords / Lead sheet / Full score]
  H --> I[Play, loop, speed]
  H --> J[PDF, MusicXML, MIDI]
  B -. one press, paid .-> K[Demucs on Modal]
  K -. four parts .-> E
```

1. **Decode.** `apps/web/src/sandbox/media-transcribe.ts` decodes the file once to mono samples (files over 150 MB
   refused; the first six minutes are heard). Device, free.
2. **Notes: Basic Pitch** (`transcribe-worker.ts`). A Spotify note model in a browser worker. The model files total
   993,140 bytes (about 1 MB), run on the device, free. It gives about 86 readings a second of how likely each of 88
   piano notes is sounding or starting.
3. **Joining and line decoding** (`note-lines.ts`, `packages/sdk/src/song/lines.ts`). No model. Pieces of one note
   are joined; a single line (melody, bass, solo) is picked by a best-path search. Device.
4. **Chords and beats** (`chord-features.ts`, `packages/sdk/src/chord-beats.ts`). No model: spectrum maths, then
   tempo and beats, then a chord for each beat. Device.
5. **Rhythm reading** (`song/rhythm.ts`). Competes several guesses for pulse, subdivision (eighths, triplets...),
   meter and bar line; picks the one that writes most simply. No model.
6. **Score writing** (`song/score.ts`, `reduce.ts`). One layout per choice: one line, piano, one instrument playing
   chords, or a band (melody, bass, drums). In "chords" the notes are weighed per half bar into held chords.
7. **Pages.** Chords (a box per bar), Lead sheet, Full score; Play, loop in bars, speed, key.
8. **Exports.** PDF, MusicXML, MIDI (`musicxml.ts`, `midi-file.ts`).
9. **Separation (optional).** One press sends the song to Demucs on Modal: free 5 per browser signed out (30 a day
   in all), 10 per account, then 5 cents of credit; 2,000 free a month in all, 20 a day per account; songs up to
   6.5 minutes. Four parts come back and are kept on the device. Code: `apps/worker/src/stems.ts`, `stems.ts`.

**Known weak points** (docs/features/song-studio.md, song-studio-transcription.md):

| What | Measured |
|---|---|
| Single-line pitch heard right | 96% |
| Exactly right written notes (36 rendered clips) | 53% exact performances, 59% human-like |
| Full band, notes right (4 pieces) | 18% as opened, 32% after Fix timing, 66% with perfect separated parts (tune 38, bass 77, drums 84) |
| Whole chord name right (16 recordings) | 90.7% |
| Tempo found (36 rendered clips, baseline run of 19 December) | Right 26, double 6, half 2, wrong 2 |
| Strums | A held chord keeps one sign; four strums were one. On the plan's controlled test one attack came out of four |
| Swing in MIDI | Played straight (an off-beat 83 ms early) |

## 3. What this branch has changed (built on the branch, not live)

Five commits ahead of main, all committed: `1de9f789`, `8f600230`, `19adce11`, `4e6b50f3`, `abb0f831`.

| Change | State |
|---|---|
| Each note keeps when, how long, how hard (`time`, `duration`, `velocity` in `song/types.ts`) | Committed |
| Two-way time map: `timeOf` (bar position to seconds) and `tickAt` (seconds to bar position) | Committed (`tickAt` is new) |
| Strums written at each attack with rests (`songScore ... strums: true`); "Chords written: Each strum / Held" | Committed, in `reduce.ts` and the template |
| MIDI "as written" with the score's real meter; "as played" with a tempo for each beat (`toMidiSong`) | Committed |
| The lead sheet plays swung when the page plays (`writtenSeconds`) | Committed |
| Instrument choice kept per song, wins over guesses and over a separation | Committed (main only had the "voice and drums under 3%" guess) |
| Full score player plays swing (`sheet-timing.ts`, `sheet.ts`) | **Uncommitted**; the committed doc still says it plays straight |
| Benches: strum attacks (`tests/bench/strums`), real guitar recordings from GuitarSet (`tests/bench/guitarset`), room and phone grades (`tests/bench/realism`) | **Untracked files, not committed.** Edits to the older benches are uncommitted too |

The strum bench (`tests/bench/strums/report.md`, 14 rendered clips, 480 true strums) gave the first design 31%
of strums found at 87% precision: the note model heard 99% of them, but joining the notes erased 70%. The
detection was reworked to read the model's notes before joining (`99e59ef3`): 91% found, 78% precision. Known
limit: fingerpicking over ringing strings still reads as strums. Bar phase was right in 9 of the 14 clips, which
is the next weakness. The GuitarSet bench has code and a clip list; its results are pending.

## 4. Future state

```mermaid
flowchart TD
  H[Hear: note source] --> P[Performance: every note, as played]
  BT[Beats] --> TM[Time map: seconds and bar positions]
  P --> W[Written page]
  TM --> W
  W --> PR[Practice: loop, slow, follow]
  W --> O[Outputs: PDF, MusicXML, MIDI]
  TM --> PR
  TM --> O
  C[Corrections kept per song] --> TM
  C --> W
  M[Measurement] -. judges .-> H
  M -. judges .-> BT
  MO[Money rules] -. gate .-> H
```

- **Hear (Built for Basic Pitch; others Only if proven).** Basic Pitch stays the free default on the device.
  A specialist or whole-mix model is added only where the benchmark shows a clearly better written page. Honest
  sizes: the guitar model is 99 MB and runs on CPU (server only); Dettato is about 182 MB across four files;
  YourMT3+ has an unsettled licence. None is a small download. A bass model on the separated bass scored 74%
  against 32% for Basic Pitch on rendered songs, the largest measured gain.
- **Beats (Planned, Only if proven).** Today's deterministic beats stay. Beat This! scored 0.998 beat and 0.983
  downbeat on eight drum-led synthetic songs; real playing is untested. Size is 10.6 MB plus an optional 4.47 MB
  helper (the plan) or "8 MB" (E30); I did not check the file.
- **Performance (Built).** Every note keeps its played time, length and force.
- **Time map (Built; Planned for the fixes).** One two-way map is used by the page, cursor, loop, playback and
  export. Planned: "beat one is here" at any bar, changing only what follows until the next fix.
- **Written page (Built for strums; Planned for chords).** Rhythm reading, strums, parts per instrument choice
  exist. Planned: fix one chord, and ranked alternatives (a G-Bb-D-E could be Gm6 or Em7b5).
- **Practice (partly built).** Loop, slow down, play what is written. Swung play is committed for the lead sheet,
  uncommitted for the full score. "Marker that follows the song on the pages" is listed as not yet.
- **Outputs (Built, committed).** PDF, MusicXML, MIDI as written and as played.
- **Corrections kept per song (partly built).** Done: instrument choice, strums or held, Fix timing. Planned:
  timing anchors, chord fixes, surviving a change of model.
- **Measurement (partly built).** Rendered benches at clean, room and phone grades; real recordings with
  human-verified notes from GuitarSet; the final judge is your listening check. The two newest benches are not yet
  committed and have no published results beyond the strum report.
- **Money (policy).** The free path stays on the device; nothing new is uploaded. A paid pass appears only if it
  beats the best free path by a clear margin, behind credits, with a hard monthly cap. The plan's own gate: at
  least 3 more playable passages in 12, half the correction time, and 10 of 12 playable.

## 5. Decisions still open

1. Which extra note model, if any ([E31](../../../human-tasks.md#e31): bass model, guitar model, a guitar part in
   Instruments).
2. Whether the beat tracker is worth an optional download ([E30](../../../human-tasks.md#e30), option b: measure only).
3. Licences for the guitar and bass models (E31: MIT, but trained on YouTube performances matched to commercial
   scores; the authors say further use "may require express permission").
4. Whether to run the four benchmark songs through the real separation service (E30, a few cents of the $20 limit).
