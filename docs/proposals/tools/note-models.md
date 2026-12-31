# Better notes for Song Studio: what to put beside (or in place of) Basic Pitch

_Research for Song Studio, 19 December 2026. Written by a Claude Sonnet research agent for the session that shipped Song Studio's chord names and one-instrument score; kept as it was written, with local paths taken out. The decision it asks for is E31 in docs/human-tasks.md._

Written 19 December 2026. Everything marked **measured** was run on this Mac by me or by the first agent. Everything marked **cited** comes from a paper or web page, with the link. Nothing was sent off this Mac, nothing was paid for, and the git repository was only read.

## 1. Summary and recommendation

**The short version.** Basic Pitch is the weakest note model I tried on every task except one (it is fine on a clean synthetic piano part). A guitar model fixes most of the clutter on Bryan's guitar take. A bass model is the biggest single gain in a band. Separating a band with Demucs and then transcribing each part did **not** beat transcribing the whole mix with YourMT3+ on my test songs, because the separation loses about 0.2 F1. No tool I could run turns notes into a finished score: beats, bar lines and note values stay with our own TypeScript.

**What I measured, in one table** (eight synthetic band songs, 11 minutes in total; note F1, onset within 50 ms, pitch within 50 cents, note ends ignored; mean over songs. Higher is better.)

| Task | Basic Pitch (today) | Kong piano | YourMT3+ | guitar-gaps | guitar-fl | FiloBass |
|---|---|---|---|---|---|---|
| Whole mix, all notes (no separation) | 0.41 | 0.53 | **0.61** | 0.59 | **0.64** | n/a |
| Perfect keys stem | 0.70 | **0.73** | 0.62 | 0.60 | 0.56 | n/a |
| Perfect bass stem | 0.45 | 0.53 | 0.52 | not run | not run | **1.00** |
| Perfect melody stem | 0.53 | 0.31 | **0.70** | 0.27 | 0.30 | n/a |
| Real Demucs bass stem | 0.32 | 0.40 (1 song) | 0.30 (3 songs) | not run | not run | **0.74** |
| Real Demucs other + vocals stems | 0.38 | not scored (1 song) | 0.46 (2 songs) | **0.43** | not run | n/a |

And on **Bryan's guitar take** (36 s, one clean electric guitar, 44 known chord tones; section 2.5):

| | Basic Pitch | Kong piano | YourMT3+ | guitar-gaps | guitar-fl |
|---|---|---|---|---|---|
| Notes reported | 178 | 75 | 144 | **118** | 122 |
| Known voicing tones found (of 44) | **42** | 33 | 40 | 40 | 41 |
| Notes at a wrong pitch (not a voicing tone, not in the lick) | 34 | **8** | 18 | 11 | 12 |
| Median note length (s) | 0.45 | 0.71 | 0.55 | **0.76** | 0.75 |
| The same Gm6 riff, three repeats (notes) | 15 / 14 / 17 | 6 / 8 / 4 | 19 / 12 / 14 | **12 / 12 / 13** | 13 / 12 / 13 |

(The numbers are *wrong-pitch* counts, so Kong's 8 looks good, but Kong misses a quarter of the tones, including the low G2 in three of the four Gm6 stretches. It is a piano model.)

### Recommendation

1. **One polyphonic instrument (guitar, piano).**
   - **Guitar: add a guitar model** (`guitar-gaps` or `guitar-fl`; they agree with each other at F1 0.98, so pick one). On Bryan's take it gives a third of Basic Pitch's wrong-pitch notes (11 against 34), nearly 70% longer notes (0.76 s against 0.45 s), and the same riff comes out the same each time. It finds 40 of the 44 known chord tones, Basic Pitch 42, but Basic Pitch also adds 65 notes that neither YourMT3+ nor the guitar model agrees with (36% of its output). Cited: 87 to 88 note F1 on GuitarSet against about 66 for Basic Pitch on the Leduc jazz-guitar set. It is a 99 MB PyTorch file that runs on CPU, so it belongs on the server (the Modal container), not in the browser.
   - **Piano: Kong's piano model** (or Transkun, which I did not run). On my synthetic keys the gain is small (0.73 against 0.70). The cited gap on real piano is large (MAESTRO 96.7 against 71 for Basic Pitch). I have no real piano recording with ground truth, so treat that as cited, not measured.
   - Route by what the user says they recorded. Keep Basic Pitch in the browser as the instant first pass and the fallback.
2. **Full band after separation.**
   - **Bass: use the FiloBass model.** It scores 0.74 on the real Demucs bass stem where Basic Pitch scores 0.32, and 1.00 against 0.45 on the perfect stem. It is the largest measured jump in this report.
   - **Everything else in the band: no clear winner.** On the Demucs "other" and vocals stems the guitar model (0.43), Basic Pitch (0.38) and YourMT3+ (0.46, two songs only) are all poor, because the stems carry leakage.
3. **Does one end-to-end model beat "separate, then transcribe"?** On these numbers, **yes, but only just, and not for free.** YourMT3+ on the mix scored 0.61. The best real separate-then-transcribe pipeline I could build scored 0.54 (FiloBass on the Demucs bass, Kong on the Demucs "other", Basic Pitch on the vocals stem). Basic Pitch on the mix scored 0.41. The best hybrid was **YourMT3+ on the mix with its bass notes replaced by FiloBass on the Demucs bass stem: 0.65.** With perfect stems the same idea would reach 0.74, so the gain is waiting in better separation. YourMT3+ has two problems: its licence is unresolved (GPL-3.0 code, Apache-2.0 on the Space card) and it dropped most of the melody in two of eight songs (F1 0.11 and 0.17).
4. **Cost per 4-minute song** (estimate, section 5): about 1 to 3.5 US cents extra for the transcribing models on the Modal T4, on top of Demucs (about 2 cents, from the repo's own doc). A whole separate-then-transcribe song lands near **3 to 5.5 cents.** Nothing here comes near the $0.20 to $0.28 a song that commercial services charge.
5. **What none of this fixes.** Beats, bar lines, time signature, note values and chord grouping still come from our own code. Beat This! (MIT) tracked beats at F1 0.998 and downbeats at 0.983 on the eight songs (measured), which is good enough to feed our quantiser, if ours is weaker. I could not test a MIDI-to-score model on guitar or band material (PM2S is built for piano and needs Python 3.8; MuScriptor does it end to end but its weights are non-commercial). **I do not think one is worth adding yet.** The cheaper test comes first: run the guitar model's notes through our existing quantiser and look at the score.
6. **Smallest change with the biggest gain in fidelity:** *for a single guitar, swap the note source from Basic Pitch to `guitar-gaps` on the server.* The rest of the engine stays. *For a band, add FiloBass on the bass stem the app already gets from Demucs.* Both are drop-in: each returns `{midi, time, duration, velocity}` notes like Basic Pitch does.

### Three warnings

- **The test material is synthetic and clean** (eight songs rendered from MIDI, perfect stems), plus one real guitar take with only its chord tones known, not its onsets. Real recordings will score lower. The ranking is more trustworthy than the absolute numbers.
- **Licences are not settled** for the models that won: see section 4. Kong's checkpoint is CC BY 4.0 but the repo has no licence file. The guitar and bass models say MIT but were trained on YouTube performances matched to commercial scores, and the authors say further use "may require express permission". YourMT3+ is GPL-3.0 or Apache-2.0 depending on where you read. The best published model, **MuScriptor, is non-commercial** (CC BY-NC 4.0), so it is out unless Bryan buys a licence. Someone must write to the authors before anything ships.
- **The "scattered single notes" complaint may not be mainly a note-model problem.** All five models, including Basic Pitch, found the pitches of the known voicings (Basic Pitch 42 of 44 tones). Basic Pitch and YourMT3+, which are unrelated to the guitar model, both contain 102 of the guitar model's 118 notes (same pitch, onset within 50 ms), so the take itself probably has many single picked notes between the chord stabs (68 of 84 note events are single notes for the guitar model). Basic Pitch's real faults on this take are extra notes and short notes. The grouping of notes into chords and the merging of repeats happen after the note model, in our code, which I did not run. Check that first with the guitar model's notes.

## 2. What I measured

### 2.1 What was run and how it is scored

| Model | Version | Where it ran | Finished on |
|---|---|---|---|
| Basic Pitch | `basic-pitch` package, ICASSP 2022 model | CPU | everything (61 files) |
| Kong piano | ByteDance checkpoint (Zenodo) | CPU | mixes, keys, melody, bass stems, guitar take, two mp3s, the Demucs "other" stems of all 8 songs (bass and vocals of 1) |
| YourMT3+ | `YPTF.MoE+Multi (noPS)` from the Hugging Face Space | CPU | mixes, keys, melody and bass stems, guitar take, two mp3s, Demucs stems of 2 songs. **Stopped early** on the parent session's instruction, so the other 6 Demucs songs have no YourMT3+ result |
| guitar-gaps, guitar-fl | `xavriley/midi-transcription-models` | CPU | gaps: mixes, keys, melody stems, Demucs stems, take, mp3s. fl: mixes, keys, melody stems, take, strum mp3. Neither was run on the perfect bass stems |
| FiloBass | same repo | CPU | perfect bass stems and Demucs bass stems |
| htdemucs | `demucs` 4.1.0, the same model the Modal service runs | CPU | mixes of the eight songs |
| Beat This! `final0` | MIT | CPU | the eight mixes |

Scoring: mir_eval `precision_recall_f1_overlap`, onset within 50 ms, pitch within 50 cents, `offset_ratio=None` (note ends ignored). Drums are removed from the estimate. "Ignoring octave" folds every pitch into one octave to show how many errors are octave errors. The scripts are in `scripts/` and the raw rows in `out/`.

**Timings are not clean.** Other sessions ran test suites on this Mac the whole time; the load average was 20 to 37 on 12 cores. All seconds below are upper bounds, probably 1.5 to 3 times too slow. One YourMT3+ file took 650 s for a 66 s song under that load.

### 2.2 Eight band songs: whole mix and perfect stems

Truth is the synthetic MIDI the songs were rendered from. "Mix" is scored against melody + bass + keys together (drums excluded). "Est/ref notes" is how many notes the model wrote against how many exist.

**Whole mix against all three parts**

| Model | est/ref notes | P | R | F1 | F1 ignoring octave | F1 at 100 ms |
|---|---|---|---|---|---|---|
| Basic Pitch | 6639/6692 | 0.42 | 0.42 | 0.41 | 0.47 | 0.58 |
| Kong piano | 6722/6692 | 0.54 | 0.53 | 0.53 | 0.64 | 0.53 |
| YourMT3+ | 6925/6692 | 0.63 | 0.62 | 0.61 | 0.70 | 0.63 |
| guitar-gaps | 5809/6692 | 0.65 | 0.55 | 0.59 | 0.65 | 0.61 |
| guitar-fl | 6616/6692 | 0.68 | 0.62 | **0.64** | 0.68 | 0.69 |

Per song, YourMT3+ ranged from 0.33 (jazzy) and 0.40 (soul) to 0.84 (pop); Basic Pitch from 0.17 (soul) to 0.62 (slow). Songs with a quiet or odd-timbred part are the hard ones for both.

**Each perfect stem against its own track** (P = precision, R = recall)

| Stem | Model | est/ref notes | P | R | F1 | F1 ignoring octave | F1 at 100 ms |
|---|---|---|---|---|---|---|---|
| keys | Basic Pitch | 5339/4450 | 0.67 | 0.77 | 0.70 | 0.71 | 0.82 |
| keys | Kong piano | 5281/4450 | 0.77 | 0.76 | **0.73** | 0.76 | 0.75 |
| keys | YourMT3+ | 3582/4450 | 0.72 | 0.61 | 0.62 | 0.68 | 0.68 |
| keys | guitar-gaps | 3913/4450 | 0.66 | 0.57 | 0.60 | 0.62 | 0.86 |
| keys | guitar-fl | 4117/4450 | 0.61 | 0.55 | 0.56 | 0.57 | 0.87 |
| bass | Basic Pitch | 1652/1304 | 0.41 | 0.55 | 0.45 | 0.48 | 0.67 |
| bass | Kong piano | 2986/1304 | 0.40 | 0.91 | 0.53 | 0.54 | 0.53 |
| bass | YourMT3+ | 751/1304 | 0.76 | 0.40 | 0.52 | 0.54 | 0.52 |
| bass | FiloBass | 1311/1304 | 0.99 | 1.00 | **1.00** | 1.00 | 1.00 |
| melody | Basic Pitch | 1289/938 | 0.47 | 0.62 | 0.53 | 0.53 | 0.80 |
| melody | Kong piano | 1120/938 | 0.52 | 0.44 | 0.31 | 0.34 | 0.32 |
| melody | YourMT3+ | 649/938 | 0.91 | 0.65 | **0.70** | 0.72 | 0.71 |
| melody | guitar-gaps | 2856/938 | 0.20 | 0.42 | 0.27 | 0.27 | 0.34 |
| melody | guitar-fl | 2730/938 | 0.25 | 0.39 | 0.30 | 0.30 | 0.46 |

What it shows:
- FiloBass is nearly perfect on the clean synthetic bass. Real bass will be worse; the size of the gap to Basic Pitch is still telling.
- Basic Pitch is competitive on the keys and has the best timing at 100 ms. Its melody and bass notes carry many extras (precision 0.47 and 0.41).
- The guitar models produce about three times too many notes on the lead-synth melody stem (2,856 against 938). They are not general-purpose.
- YourMT3+ is precise but drops notes: it wrote only 751 bass notes for 1,304.
- Octave errors are large for the models that read a whole mix (0.61 becomes 0.70 when octaves are ignored).

**YourMT3+ labels instruments, so I tried bass-only and melody-only on the mix.**

| Question | est/ref notes | P | R | F1 |
|---|---|---|---|---|
| Notes it labels bass (programs 32 to 39 and 43) against the true bass | 655/1304 | 0.70 | 0.28 | 0.36 |
| Everything it does not label bass, against melody + keys | 6270/5388 | 0.56 | 0.63 | 0.59 |
| Melody only: the single best-matching instrument label per song, chosen with the answer in hand (so a best case) | n/a | n/a | n/a | 0.60 |
| Keys only: the same trick | n/a | n/a | n/a | 0.53 |

The labels are not usable to split melody from keys: the melody is spread over several General MIDI programs from song to song (voice, violin, saxophone, synth lead, others). Half the bass is labelled as something else.

### 2.3 Separate, then transcribe: does it beat transcribing the mix?

I separated each of the eight mixes with `htdemucs` (the model on Modal), transcribed the stems, and scored the pooled notes against melody + bass + keys. "Perfect stems" uses the true stems from the song generator. This is the key comparison.

| pipeline | songs scored | P | R | F1 | F1 ignoring octave |
|---|---|---|---|---|---|
| End to end: Basic Pitch on the mix (today's app, no separation) | 8 | 0.42 | 0.42 | 0.41 | 0.47 |
| End to end: Kong piano on the mix | 8 | 0.54 | 0.53 | 0.53 | 0.64 |
| End to end: YourMT3+ on the mix | 8 | 0.63 | 0.62 | 0.61 | 0.70 |
| Perfect stems: Basic Pitch on all 3 | 8 | 0.56 | 0.70 | 0.62 | 0.65 |
| Perfect stems: YourMT3+ on all 3 | 8 | 0.79 | 0.58 | 0.64 | 0.69 |
| Perfect stems: FiloBass bass + Kong keys + Basic Pitch melody | 8 | 0.71 | 0.79 | 0.74 | 0.76 |
| Perfect stems: FiloBass bass + Kong keys + guitar-gaps melody | 8 | 0.53 | 0.75 | 0.61 | 0.63 |
| Perfect stems: FiloBass bass + YourMT3+ keys + YourMT3+ melody | 8 | 0.85 | 0.69 | 0.74 | 0.77 |
| Real Demucs: Basic Pitch on bass, other, vocals | 8 | 0.36 | 0.49 | 0.40 | 0.47 |
| Real Demucs: FiloBass bass + Basic Pitch other + vocals | 8 | 0.44 | 0.54 | 0.47 | 0.51 |
| Real Demucs: FiloBass bass + Kong other + Basic Pitch vocals | 8 | 0.45 | 0.68 | 0.54 | 0.61 |
| Real Demucs: FiloBass bass + guitar-gaps other + vocals | 8 | 0.52 | 0.55 | 0.53 | 0.56 |
| Same 2 songs only: Basic Pitch on the mix | 2 | 0.39 | 0.31 | 0.35 | 0.40 |
| Same 2 songs only: YourMT3+ on the mix | 2 | 0.63 | 0.55 | 0.58 | 0.65 |
| Same 2 songs only: Real Demucs + FiloBass bass + Basic Pitch other + vocals | 2 | 0.44 | 0.44 | 0.44 | 0.49 |
| Same 2 songs only: Real Demucs + FiloBass bass + guitar-gaps other + vocals | 2 | 0.41 | 0.44 | 0.42 | 0.46 |
| Same 2 songs only: Real Demucs + FiloBass bass + YourMT3+ other + vocals | 2 | 0.53 | 0.60 | 0.55 | 0.62 |
| Same 2 songs only: Real Demucs + YourMT3+ on bass, other, vocals | 2 | 0.50 | 0.53 | 0.50 | 0.60 |

**How to read it**
- Top three rows: no separation. Today's app (Basic Pitch on the mix) scores 0.41.
- "Perfect stems" rows are a ceiling. The best, 0.74, needs a perfect separator.
- "Real Demucs" rows are what the Modal service could deliver today. The best, 0.54, uses FiloBass on the bass stem and Kong on the "other" stem. That is **below** YourMT3+ on the mix (0.61).
- On the two songs where YourMT3+ finished on the Demucs stems, it scored 0.55 (FiloBass bass + YourMT3+ other) and 0.50 (YourMT3+ on all stems), against 0.58 for YourMT3+ on the whole mix. So separating first did not help it either.
- The separation costs about 0.2 F1. The "other" stem carries leakage from the bass, drums and the melody.

**The stems themselves, against the true parts** (mean over the songs that finished; n = songs)

| task | model | songs | P | R | F1 |
|---|---|---|---|---|---|
| Demucs bass stem vs true bass | basic-pitch | 8 | 0.30 | 0.42 | 0.32 |
| Demucs bass stem vs true bass | bass-filo | 8 | 0.87 | 0.66 | 0.74 |
| Demucs bass stem vs true bass | kong-piano | 1 | 0.38 | 0.42 | 0.40 |
| Demucs bass stem vs true bass | yourmt3plus | 3 | 0.59 | 0.20 | 0.30 |
| Demucs other + vocals vs true melody + keys | basic-pitch | 8 | 0.35 | 0.45 | 0.38 |
| Demucs other + vocals vs true melody + keys | guitar-gaps | 8 | 0.41 | 0.46 | 0.43 |
| Demucs other + vocals vs true melody + keys | yourmt3plus | 2 | 0.42 | 0.54 | 0.46 |

**Hybrids (no new inference): YourMT3+ on the mix, bass part replaced by FiloBass on the Demucs bass stem**

| hybrid | songs | P | R | F1 |
|---|---|---|---|---|
| YourMT3+ mix, unchanged | 8 | 0.63 | 0.62 | 0.61 |
| YourMT3+ non-bass-labelled notes + FiloBass(Demucs bass) | 8 | 0.66 | 0.67 | 0.65 |
| YourMT3+ notes at or above E2 (MIDI 40) + FiloBass(Demucs bass) | 8 | 0.63 | 0.68 | 0.65 |
| YourMT3+ notes at or above C3 (MIDI 48) + FiloBass(Demucs bass) | 8 | 0.68 | 0.65 | 0.65 |
| YourMT3+ non-bass-labelled + FiloBass on the PERFECT bass (upper bound) | 8 | 0.65 | 0.70 | 0.67 |


### 2.4 Beats (Beat This!, `final0`, CPU)

| Song | True BPM | Estimated BPM | Beat F1 | Downbeat F1 |
|---|---|---|---|---|
| ballad-eb-72 | 72 | 71.4 | 1.000 | 0.960 |
| drive-a-150 | 150 | 150.0 | 0.997 | 0.988 |
| folk-g-104 | 104 | 103.4 | 0.997 | 0.988 |
| jazzy-dm-132 | 132 | 130.4 | 0.994 | 0.988 |
| pop-c-92 | 92 | 90.9 | 0.996 | 0.985 |
| rock-em-120 | 120 | 120.0 | 0.997 | 0.988 |
| slow-bbm-80 | 80 | 81.1 | 1.000 | 0.982 |
| soul-fsm-88 | 88 | 88.2 | 1.000 | 0.985 |
| **Mean** | | | **0.998** | **0.983** |

Tolerance 70 ms. The songs are drum-led and metronomic, so real, loose playing will score lower. I did not run it on the guitar take (no drums) or compare with our own beat tracker.

### 2.5 Bryan's guitar take

The brief gives the voicing of each stretch (44 chord tones in total across 10 stretches). I counted what each model wrote in each stretch. Stray pitch classes are notes whose pitch class is not in the stretch's voicing (the single-note run and the lick are allowed). "Wrong pitch" is any note not at one of the known pitches, so it includes octave errors. I have no truth for the onsets, so "strikes" are what the models detected; the three long Gm6 stretches should read alike and the final one is shorter.

| Model | Input | Notes | Stray pitch classes | Wrong pitch | Tones found (of 44) | Stretches with all tones | Events of 3+ notes | Single-note events | Median note (s) | Notes in Gm6 stretches (2–6, 14–18, 18–22, 34–38 s) |
|---|---|---|---|---|---|---|---|---|---|---|
| basic-pitch | whole take | 178 | 6 | 34 | 42 | 9/10 | 23 | 47 | 0.45 | 15/14/17/6 |
| basic-pitch | Demucs bass+other stems | 276 | 8 | 48 | 42 | 9/10 | 46 | 19 | 0.41 | 27/23/27/14 |
| kong-piano | whole take | 75 | 5 | 8 | 33 | 3/10 | 8 | 38 | 0.71 | 6/8/4/3 |
| kong-piano | Demucs bass+other stems | 168 | 13 | 36 | 35 | 6/10 | 22 | 31 | 0.39 | 15/7/12/8 |
| yourmt3plus | whole take | 144 | 6 | 18 | 40 | 8/10 | 15 | 49 | 0.55 | 19/12/14/7 |
| yourmt3plus | Demucs bass+other stems | 178 | 6 | 19 | 41 | 8/10 | 22 | 38 | 0.54 | 23/18/25/5 |
| guitar-gaps | whole take | 118 | 5 | 11 | 40 | 8/10 | 12 | 68 | 0.76 | 12/12/13/5 |
| guitar-gaps | Demucs bass+other stems | 186 | 8 | 18 | 41 | 8/10 | 20 | 26 | 0.74 | 17/15/20/8 |
| guitar-fl | whole take | 122 | 6 | 12 | 41 | 8/10 | 13 | 68 | 0.75 | 13/12/13/5 |

Findings:
- **Every model finds nearly all the known pitches** except Kong. The misses are the same low notes: the F#2 and F#3 of the F#dim7 (no model finds them) and the low Eb2 of the Ebmaj7 (every model but Basic Pitch misses it).
- **Basic Pitch writes the most clutter:** 178 notes, 34 at the wrong pitch, short notes (median 0.45 s), and a Gm6 riff that comes out as 15, 14 and 17 notes. The guitar models write 118 to 122 notes, 11 to 12 at the wrong pitch, 0.75 s notes and 12, 12, 13 notes.
- **A third of Basic Pitch's notes are unsupported.** Of its 178 notes, 65 (36%) appear in neither YourMT3+'s nor guitar-gaps's output (same pitch, onset within 50 ms). Only 3 of guitar-gaps's 118 notes appear in neither of the other two.
- **Running Demucs first added notes for every model and found almost no extra tones** (BP 42 to 42, gaps 40 to 41). Notes rose (BP 178 to 276, gaps 118 to 186) and wrong-pitch notes rose with them (BP 34 to 48). The take is a single instrument; separating a bass part off it only splits and doubles notes.
- **Kong is a piano model:** 75 notes, 33 of 44 tones, the low G2 missing in three of four Gm6 stretches.
- Agreement between models (F1 of one model's notes against another's, 50 ms, same pitch). The two guitar models are the same family, so 0.98 is not independent evidence.

| | basic-pitch | kong-piano | yourmt3plus | guitar-fl | guitar-gaps |
|---|---|---|---|---|---|
| basic-pitch | - | 0.55 | 0.66 | 0.74 | 0.74 |
| kong-piano | 0.55 | - | 0.61 | 0.75 | 0.77 |
| yourmt3plus | 0.66 | 0.61 | - | 0.84 | 0.82 |
| guitar-fl | 0.74 | 0.75 | 0.84 | - | 0.98 |
| guitar-gaps | 0.74 | 0.77 | 0.82 | 0.98 | - |

**Per stretch, guitar-gaps** (pitch and how many times it reported it):

| bars (s) | chord | notes | pitches reported (count) | known voicing found | known voicing missing | stray pitch classes | not exact pitch |
|---|---|---|---|---|---|---|---|
| 2–6 | Gm6 | 12 | G2×4 E3×3 Bb3×3 D4×2 | G2 E3 Bb3 D4 |  | 0 | 0 |
| 6–10 | Cm(add9) | 15 | C3×5 Eb3×3 G3×3 D4×2 C4 A2 | C3 Eb3 G3 D4 |  | 1 | 2 |
| 10–14 | D (+run Eb D C Bb A at end) | 15 | D4×4 D3×3 A3×3 F#3×2 Eb4 C4 Bb3 | D3 F#3 A3 D4 |  | 0 | 0 |
| 14–18 | Gm6 | 12 | G2×4 E3×3 Bb3×3 D4×2 | G2 E3 Bb3 D4 |  | 0 | 0 |
| 18–22 | Gm6 | 13 | G2×4 E3×3 Bb3×3 D4×3 | G2 E3 Bb3 D4 |  | 0 | 0 |
| 22–26 | C (no 3rd) +A/G on top | 15 | C3×4 Bb3×4 D4×2 B2 G3 A4 G4 C4 | C3 G3 Bb3 D4 A4 G4 |  | 1 | 2 |
| 26–30 | Ebmaj7 | 12 | Eb3×3 Bb3×3 G4×3 D4×2 G3 | Eb3 Bb3 D4 G4 | Eb2 | 0 | 1 |
| 30–32 | D | 10 | D3×2 F#3×2 A3 D4 F#4 A4 Eb4 C4 | D3 F#3 A3 D4 |  | 2 | 4 |
| 32–34 | F#dim7 + single-note lick | 9 | C4×2 G3×2 F#4 D3 Eb4 D4 B3 | C4 Eb4 | F#2 F#3 A3 | 1 | 2 |
| 34–38 | Gm6 | 5 | G2×2 E3 Bb3 D4 | G2 E3 Bb3 D4 |  | 0 | 0 |

**Per stretch, Basic Pitch** (same columns):

| bars (s) | chord | notes | pitches reported (count) | known voicing found | known voicing missing | stray pitch classes | not exact pitch |
|---|---|---|---|---|---|---|---|
| 2–6 | Gm6 | 15 | G2×5 E3×3 Bb3×3 D4×2 Bb4 B3 | G2 E3 Bb3 D4 |  | 1 | 2 |
| 6–10 | Cm(add9) | 28 | C3×8 G3×8 Eb3×3 C2×2 D4×2 G2×2 C4×2 A2 | C3 Eb3 G3 D4 |  | 1 | 7 |
| 10–14 | D (+run Eb D C Bb A at end) | 24 | D4×7 D3×4 A3×4 D2×3 F#3×2 F#2 Eb4 C4 Bb3 | D3 F#3 A3 D4 |  | 0 | 4 |
| 14–18 | Gm6 | 14 | G2×6 E3×3 Bb3×3 D4×2 | G2 E3 Bb3 D4 |  | 0 | 0 |
| 18–22 | Gm6 | 17 | G2×6 E3×4 Bb3×3 D4×3 G3 | G2 E3 Bb3 D4 |  | 0 | 1 |
| 22–26 | C (no 3rd) +A/G on top | 29 | C3×6 G3×5 Bb3×5 G2×4 D4×4 A4×2 C2 G4 C4 | C3 G3 Bb3 D4 A4 G4 |  | 0 | 6 |
| 26–30 | Ebmaj7 | 21 | Eb3×5 Bb3×4 Eb2×3 G4×3 D4×2 G3×2 Bb4 G2 | Eb2 Eb3 Bb3 D4 G4 |  | 0 | 4 |
| 30–32 | D | 14 | D3×2 D4×2 F#3×2 F#2 A3 D5 F#4 A4 Eb4 C4 E7 | D3 F#3 A3 D4 |  | 3 | 7 |
| 32–34 | F#dim7 + single-note lick | 9 | D3×2 A3 C4 F#4 Eb4 G3 D4 B3 | A3 C4 Eb4 | F#2 F#3 | 1 | 3 |
| 34–38 | Gm6 | 6 | G2×3 E3 Bb3 D4 | G2 E3 Bb3 D4 |  | 0 | 0 |

The same tables for the other models are in `out/<model>/guitar-table.md`, and every note cluster in `out/<model>/guitar-clusters-guitar.txt`.

### 2.6 The two mp3 test files (no truth, only the chords)

I counted notes whose pitch class is not in the chord at that moment. This catches wrong notes, not missed ones, so it is a weak test. Piano stays clean for every model; the strummed guitar is where models differ.

| Model | 13-strum notes | outside chord | share | 14-piano notes | outside chord |
|---|---|---|---|---|---|
| Basic Pitch | 1418 | 62 | 4% | 499 | 2 |
| Kong piano | 1198 | 51 | 4% | 553 | 0 |
| YourMT3+ | 1776 | 101 | 6% | 557 | 1 |
| guitar-gaps | 929 | 82 | 9% | 414 | 0 |
| guitar-fl | 1270 | 44 | 3% | not run | not run |

guitar-gaps wrote the fewest notes on the strum and the highest share outside the chord; guitar-fl the lowest share. This one test does not separate the models. I did not listen to the file.

### 2.7 Speed on this Mac (CPU, under heavy load)

Seconds of wall-clock per minute of audio, median over all files of each model, with the fastest quarter as a better guess at an idle Mac.

| Model | Files timed | Median s per audio minute | Fastest quarter | Slowest 10% |
|---|---|---|---|---|
| Basic Pitch | 61 | 0.5 | 0.4 | 0.8 |
| Kong piano | 37 | 14.0 | 11.2 | 20.5 |
| guitar-gaps | 40 | 18.8 | 13.7 | 40.3 |
| guitar-fl (same network) | 16 | 36.3 | 31.1 | 43.3 |
| FiloBass | 17 | 19.4 | 17.6 | 34.3 |
| YourMT3+ | 42 | 31.0 | 19.3 | 64.8 |
| htdemucs (8 songs) | 8 | 35 (range 25 to 44) | | |

The guitar-gaps and guitar-fl rows are the same network, so the difference between them is only load. Basic Pitch is 30 to 60 times faster than anything else here, which is why it can run in the browser.

## 4. The candidates, one by one

(Section 3, published accuracy, is folded into the table below because the numbers are only useful next to the licence and size.)

"Measured" means I ran it on this Mac. "Cited" means the number comes from a paper or a page I read on 19 December 2026. Paper numbers use their own test sets and are not comparable with each other.

### 4.1 Models you can run yourself

| Model | What it outputs | Licence: can Practice Lab ship it in a paid product? | Size and hardware | Published accuracy (cited) | Known weaknesses |
|---|---|---|---|---|---|
| **Basic Pitch** (Spotify, ICASSP 2022) | Notes plus pitch bends. No instrument label. | Apache-2.0 code and weights. **Yes.** | 16,782 parameters. Browser or laptop CPU. | Note F1 without offsets ([paper](https://arxiv.org/abs/2203.09893), Table 2): GuitarSet 0.79, MAESTRO 0.71, Slakh 0.42, Phenicx 0.49. On the Leduc jazz guitar test, F50 66.1 against 84.8 for the GAPS guitar model ([GAPS paper](https://arxiv.org/html/2408.08653v2), Table 5). | Many extra and repeated notes. One tiny model for every instrument. I measured weak bass and weak melody lines (section 2). |
| **Kong / ByteDance piano** (2020) | Piano notes, velocity, sustain pedal. | Repo has no licence file and is archived. PyPI lists MIT. Checkpoint on Zenodo is CC BY 4.0 ([record](https://zenodo.org/records/4034264)). **Probably yes with credit; get written confirmation.** Trained on MAESTRO, whose own licence is non-commercial (CC BY-NC-SA); whether that reaches the weights is untested law. | 172 MB. CPU is fine. | MAESTRO onset F1 96.72 ([paper](https://arxiv.org/abs/2010.01815)). Zero-shot on GuitarSet only 54.8 F50 (GAPS paper, Table 4). | Piano only. Weak on other timbres. |
| **Transkun** (Yan and Duan, ISMIR 2024) | Piano notes, velocity, pedal. | Code MIT (GitHub API). Weights ship in the pip package. Same MAESTRO-data question as Kong. | CPU or GPU. | The paper claims a new state of the art on MAESTRO ([abstract](https://arxiv.org/abs/2404.09466)); I did not read the table. | **Not run.** Piano only. |
| **Aria-AMT** (EleutherAI) | Piano notes. | Code Apache-2.0 (GitHub API). The README calls the weights "preliminary". | GPU preferred. | Not checked. | **Not run.** Piano only. |
| **Riley, Edwards and Dixon guitar models**: `guitar-fl` (2024) and `guitar-gaps` (GAPS, ISMIR 2024) | Guitar notes with velocity. Chords come out as several notes. | Model card says MIT ([HF](https://huggingface.co/xavriley/midi-transcription-models)). **Caution:** the training audio is YouTube performances aligned to commercial scores (Leduc library, ClassClef). The GAPS paper itself says use "under fair use or fair dealing exemptions defined for research" and that further use "may require express permission" ([GAPS paper](https://arxiv.org/html/2408.08653v2)). The code and weights are MIT. Whether that is safe in a product is a legal question; ask the authors. | 24.7 M parameters, 99 MB a file, CPU is fine. Code: [hf_midi_transcription](https://github.com/xavriley/hf_midi_transcription). | GuitarSet zero-shot F50 87.3 (Riley 2024) and 88.1 (GAPS), against Basic Pitch about 66 and Kong 54.8 ([GAPS paper](https://arxiv.org/html/2408.08653v2), Tables 4 and 5; the Basic Pitch 66.1 is on the Leduc test set). | Guitar only. Trained on classical and jazz guitar. Not tested on a bass-plus-chord electric part by anyone else. |
| **FiloBass model** (same repo, [arXiv 2311.02023](https://arxiv.org/abs/2311.02023)) | Bass notes. | Same MIT card and same training-data caution. | Same CRNN. | Not quoted. | Bass only. My test used clean synthetic bass, so 1.00 is an upper bound. |
| **YourMT3+** (MLSP 2024) | Notes with General MIDI instrument labels, drums, singing. | **Unclear.** The GitHub repo is GPL-3.0; the Hugging Face Space card says Apache-2.0. GPL code would be a problem in a closed product. Ask the authors. | 47.1 M parameters (counted). 561 MB checkpoint. GPU preferred. | Slakh onset F1 84.6 against MT3 76 ([paper](https://arxiv.org/abs/2407.04822)). On real pop (RWC-Pop) instruments other than piano, bass, voice and drums scored below 10% (same paper). MuScriptor's paper measures YourMT3+ at onset F1 36.1 on RWC-P ([MuScriptor paper](https://arxiv.org/abs/2607.08168), Table 2). | Reports one pitch under several instruments. Slow. Some timbres vanish (section 2). |
| **MT3** (Google, 2021) | Notes with instrument labels. | Apache-2.0. **Yes.** | 44.7 M parameters. JAX and T5X, a heavy install. | Slakh onset F1 76. Zero-shot GuitarSet F50 32.0 (GAPS paper). | Weak off its training data. YourMT3+ replaces it. **Not run.** |
| **MuScriptor** (Kyutai and Mirelo, July 2026) | Multi-instrument notes, plus beats, bar lines, tempo map and quantisation; MIDI and MusicXML ([README](https://github.com/muscriptor/muscriptor)). | Code MIT, **weights CC BY-NC 4.0: non-commercial** ([model card](https://huggingface.co/MuScriptor/muscriptor-medium)). The weights are gated behind a Hugging Face login. | 60 M, 100 M, 300 M and 1.3 B parameters ([paper](https://arxiv.org/abs/2607.08168)). | On the authors' own mixed test set, onset F1 60.4 for the 1.3 B model against 32.5 for YourMT3+. On RWC-P onset F1 46.1 against 36.1, and on RWC-G 44.7 against 36.9 (paper, Tables 1 and 2). | **Not run:** needs an account and a licence click, which the brief forbids. **Ruled out for a paid product** unless Bryan buys a licence from the authors. The best published model today, and the one to watch. |
| **Harmonica** (arXiv, Sept 2026) | Instrument-agnostic notes. | No code found. | 26 K to 15 M parameters ([paper](https://arxiv.org/abs/2609.04640)). | OnP F1 .896 on GuitarSet and .930 on GAPS, but both sets are in its training mix. | A paper only today. |
| **Omnizart**, **MR-MT3** | Various. | MIT. | Old TensorFlow stack (Omnizart). | Omnizart GuitarSet 67.1 F50 (GAPS paper). | Not run. No sign they beat the models above. |

### 4.2 Commercial services (nothing was called)

| Service | Output | Price | What its terms say about uploads |
|---|---|---|---|
| **Klangio API** | `/transcription` with models `piano`, `guitar`, `bass`, `vocal`, `universal`, `lead`, `drums`, `multi`, `wind`, `string`; outputs MusicXML, MIDI, quantised MIDI, PDF, GP5. Also source separation (4 or 6 stems), beat tracking, chord recognition, strum recognition, lead sheet ([OpenAPI](https://api.klang.io/openapi.json), [API page](https://klang.io/api)). | **API prices are not public**; the docs say "Request Access". The consumer app costs $4.99 for one transcription, $19.99 a month or $99.99 a year ([pricing](https://klang.io/pricing)). | Terms ([klang.io/terms](https://klang.io/terms), I read them): uploads are "temporarily stored" and used only to make the transcription; "We do not use the content uploaded by you to train our AI models"; the content "will not be passed on to third parties"; you may ask for deletion; without an account the upload cannot be fetched again. Hosting providers named: Azure, AWS, Runpod. The terms also forbid using the transcriptions to train transcription AI. API and bulk access are "separate business services subject to separate terms". |
| **AnthemScore web** (Lunaverus) | PDF, MIDI, MusicXML. | Plus $99.90 a year (30 songs a month, up to 6 minutes). Pro $299.90 a year (100 songs a month, up to 10 minutes) ([pricing](https://lunaverus.com/transcribe/pricing)). About $0.25 to $0.28 a song if every credit is used. No public API seen. | The [privacy page](https://www.lunaverus.com/privacy) says that for the web service "we collect and store the content you submit, including audio files". It also says Lunaverus does not sell data. No retention period found. |
| **Songscription** | MIDI, MusicXML, PDF, Guitar Pro. Plus: 600 credits a month ("60 min of audio"), Pro: 3,000 credits ("300 min"), songs up to 15 minutes ([pricing](https://songscription.ai/pricing)). | Dollar prices are loaded by script and were not in the page text. API is Enterprise only, "contact sales". | "Opt out of AI model training" is a Plus and Pro feature, so on the free plan assume uploads may be used for training. |
| **Mureka transcription on fal.ai** | Archive with MusicXML, PDF and lyric timings. | $0.20 a song ([fal.ai](https://fal.ai/models/mureka/api/song/transcribe/llms.txt)). | Audio goes to fal.ai and Mureka. Not read. |

I could not measure the quality of any of them without sending Bryan's recording out. None has a public API price except Mureka.

### 4.3 Supporting pieces

| Piece | What it does | Licence | Measured or cited |
|---|---|---|---|
| **htdemucs** (4 stems) | Vocals, drums, bass, other. | MIT code and weights. Repo archived April 2024 ([README](https://github.com/facebookresearch/demucs)). | **Measured** here on the eight band mixes (section 2.3). The Modal service already runs it. |
| **htdemucs_6s** | Adds guitar and piano stems. | Same. | Cited: the README says the guitar stem is "okay" and the piano stem has "a lot of bleeding and artifacts". Not run. |
| **BS-RoFormer SW 6-stem** (community model, vocals, bass, drums, guitar, piano, other) | Better 6-stem separation than htdemucs_6s according to the community. | **Licence conflict between sources:** one model card says CC BY-NC-SA 4.0, another repackaging says MIT ([search result](https://huggingface.co/Ryan5453/unblend)). Treat as non-commercial until the original card is read. | Not run. |
| **Beat This!** (ISMIR 2024) | Beats and downbeats. | MIT code ([GitHub](https://github.com/CPJKU/beat_this)). | **Measured** (section 2.4). |
| **madmom** | Older beat tracker. | Model files CC BY-NC-SA ([README](https://github.com/CPJKU/madmom)). Not usable commercially. | Not run. |
| **PM2S** (ISMIR 2022) | Performance MIDI to score: beats, bar lines, key, note values. | MIT ([GitHub](https://github.com/cheriell/PM2S)). | Not run. Python 3.8 and PyTorch 1.12; built for piano. |
| **Beyer and Dai 2024** | Piano MIDI to score with a transformer ([paper](https://arxiv.org/abs/2410.00210)). | Not checked. | Not run. Piano only. |
| **partitura, MuseScore importer** | MIDI to score spelling and import. | partitura Apache-2.0. | Not run. Our TypeScript does this already. |

## 5. Cost per 4-minute song on a Modal T4

**Not measured.** I could not use the GPU, so these are estimates from the CPU timings above. Assumptions, all stated:

- T4 price $0.59 an hour ($0.000164 a second), plus the 30 s idle tail the service already waits. CPU and memory charges on Modal are small and left out.
- The repo's own measurement is the only GPU data point I have: Demucs on the T4 took 121 s for a 6.5-minute song from cold, including upload, and 15 s for a 30 s song warm ([song-studio.md](../../features/tools/song-studio.md), measured 17 December). That is 19 to 30 s per audio minute, no faster than this loaded Mac's 35 s. So I cannot assume the T4 is much faster than this Mac, which is why the table shows **1x** (as slow as this loaded Mac) and **3x**.
- 20 s to load the weights if a model gets its own container (about 100 to 560 MB). Inside the container that already runs Demucs the tail and start-up are shared; I add 10 s for the extra weights.
- A 4-minute song is 240 s of audio. Median seconds per audio minute from section 2.7.

**A model on its own container**

| Model | T4 speed-up vs this Mac | GPU seconds | Cost (US cents) |
|---|---|---|---|
| Kong piano | 1x | 56 compute + 20 load + 30 tail = 106 | 1.7 |
| Kong piano | 3x | 19 + 20 + 30 = 69 | 1.1 |
| guitar-gaps | 1x | 75 + 20 + 30 = 125 | 2.0 |
| guitar-gaps | 3x | 25 + 20 + 30 = 75 | 1.2 |
| FiloBass | 1x | 78 + 20 + 30 = 128 | 2.1 |
| FiloBass | 3x | 26 + 20 + 30 = 76 | 1.2 |
| YourMT3+ | 1x | 124 + 20 + 30 = 174 | 2.9 |
| YourMT3+ | 3x | 41 + 20 + 30 = 91 | 1.5 |
| Basic Pitch | in the browser | 0 | 0 |

**A whole separate-then-transcribe song in the existing Demucs container** (Demucs about 2 cents is the repo's own figure)

| Extra models after Demucs | speed-up | Extra GPU seconds | Extra cents | Total with Demucs |
|---|---|---|---|---|
| FiloBass on bass + Kong on other | 1x | 144 | 2.4 | 4.4 |
| FiloBass on bass + Kong on other | 3x | 55 | 0.9 | 2.9 |
| FiloBass on bass + guitar-gaps on other | 1x | 163 | 2.7 | 4.7 |
| FiloBass on bass + guitar-gaps on other | 3x | 61 | 1.0 | 3.0 |
| FiloBass on bass + YourMT3+ on other | 1x | 212 | 3.5 | 5.5 |
| FiloBass on bass + YourMT3+ on other | 3x | 77 | 1.3 | 3.3 |

YourMT3+ on the whole mix with no separation: about 1.5 to 2.9 cents. For comparison, the commercial prices in section 4.2 are $0.20 to $0.28 a song. The repo says the account's spend limit is $20 a month on top of $30 free credit, and caps free songs at 2,000 a month (about $40 at 2 cents). At 3 to 5.5 cents a song that cap would cost $60 to $110, so the cap or the limit needs rework if models are added. The service also has a 150 s web limit (a 6.5 minute song already takes 121 s), so chaining Demucs and a model in one request needs a background job or a split request.

## 6. What could not be run, and why

| Item | Why |
|---|---|
| **MuScriptor** (the best published model) | Weights are gated behind a Hugging Face login and a licence click. I may not sign up. Weights are non-commercial anyway. |
| **MT3**, **MR-MT3** | JAX and T5X install; YourMT3+ is the same family and replaces it. Skipped for time. |
| **Transkun**, **Aria-AMT**, **Omnizart** | Not downloaded; time. Transkun is the piano model to try next. |
| **htdemucs_6s**, **BS-RoFormer SW** (guitar and piano stems) | Not run. htdemucs_6s guitar stem is "okay" by its own README. BS-RoFormer SW's licence is disputed between sources. |
| **Klangio, AnthemScore, Songscription, Mureka** | Paid and would send audio out. Prices and terms were read from their pages, nothing was called. Quality is unknown. |
| **PM2S, Beyer and Dai, MuseScore importer, partitura** | PM2S needs Python 3.8 and PyTorch 1.12 and is built for piano; I judged it not worth the time before the notes are fixed. No MIDI-to-score quality is measured here. |
| **YourMT3+ on all Demucs stems** | Stopped after 2 songs on the parent session's instruction (it was holding heavy slots and had run 650 s on one file). Results for those two songs are in section 2.3. |
| **guitar-gaps and guitar-fl on the perfect bass stems; Kong on Demucs vocals and bass stems** | Low value; skipped to free the machine. |
| **Real recordings with ground truth** | None exist in the folder. The eight band songs are synthetic; the guitar take only has its chord tones, with no onset truth. Every number above is therefore optimistic for real recordings. |
| **GPU timing** | No cloud GPU allowed. Section 5 is an estimate. |
| **Live app output** | I did not run the app or its quantiser (read-only rule). I do not know what the app currently draws for the guitar take. |

## 7. Where the files are

The scripts, the models' notes and the tables were in a temporary folder on Bryan's Mac (a session scratchpad),
not in the repo, and a restart clears it. To repeat a measurement: the eight band songs and their true notes are
made by `tests/bench/song/` (`npx tsx tests/bench/song/report.ts` renders them into `.cache/listening-bench/song/`),
each model is installed with `uv` from the source named in section 4, and the score is mir_eval's
`precision_recall_f1_overlap` with a 50 ms onset tolerance and `offset_ratio=None`.
