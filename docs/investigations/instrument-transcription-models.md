# The best model for each instrument, on its own recording

30 December 2026. Research only: no model was downloaded or run. It adds to the [bench of 30 December](../../tests/bench/specialists/README.md)
(what these models do on our own separated parts) and the [note model report](../proposals/tools/note-models.md). "Bench" below means the first.

## The answer

**"Best to use"** is what its licence allows on a public site with paid parts, though several have an open question, named in the
table. **"Best to try privately"** has non-commercial terms or no licence: for the Mac only.

| Instrument | Best to use | Best to try privately | Today |
| --- | --- | --- | --- |
| **Acoustic piano** | **Transkun V2**, the version the bench ran: 0.96 on band scores there. In a real band Dettato is level or a little better (0.55 against 0.53). Open question: Transkun's training recordings are non-commercial | **Harmonica** x-large (rebuilt by a third party) | MuScriptor medium: 0.17 on real songs, 0.57 on band scores |
| **Electric piano** | **Dettato**. Nobody publishes a specialist | **DeFormer** to split it off (it has its own `keys` part), then Dettato or **Harmonica** | MuScriptor; the splitter often leaves the instrument in "the rest" |
| **Organ** | **Dettato**, same reason | the same pair; Harmonica was trained and tested on organ parts | the same |
| **Synth** | **Dettato**, though its author says it is weak at naming synths | the same pair; synth pads are among Harmonica's hardest sounds | the same |
| **Electric guitar** | **Dettato**: 0.50 on real songs | **Harmonica** x-large, the only one here to download that is known to have learned from distorted guitar | MuScriptor: 0.44 |
| **Acoustic guitar** | **Dettato**: 0.87 on GuitarSet | **guitar-fl**: 0.90 on GuitarSet, waiting for its authors' answer | MuScriptor: 0.79 |
| **Bass** | **Today's**: 0.78 | **Tsumugi bass_v2**: 0.83. Its card says MIT, but not what it was trained on | MuScriptor: 0.78 |
| **Drums** | **Today's**: 0.76 on real songs, 0.86 on 23 real kits | **ADTOF** after splitting the kit into its drums: more kinds of drum, and loudness | MuScriptor |
| **Lead voice** | **MuScriptor on the whole song** (0.69), not on the separated voice (0.56) | **SheetSage2**: far ahead on two sets of real songs | MuScriptor on the separated voice: 0.56 |
| **Sax and winds** | **Dettato** | **FiloSax** for sax; **Harmonica** for the others | MuScriptor: 0.16 for "tune" |
| **Violin and strings** | **Dettato** | **STRAdi** for solo violin; **Harmonica** for the others | the same |

Plain numbers are the bench's note F1 (right pitch, start within 50 ms) on 11 real songs (keys on 7 of them, tune on 10), each part separated first.
**MuScriptor's place under "best to use" is for free use only:** its weights are non-commercial, and its authors allowed our free use on 20 December. Before
notes from it become a paid part, ask them again.

### What is new since the bench

1. **For keyboards the split looks like the limit, not the note model.** Five different models all land at 0.53 to 0.55 on real separated
   keys, which suggests something they share is the limit. **DeFormer**, out this month, is a downloadable splitter
   with a part for electric piano, organ and synth, beside acoustic piano. Non-commercial, so private only.
2. **Harmonica can now be tried.** The note model report had it as "a paper only". A third party has rebuilt it and published
   weights. It was built for exactly this job: one instrument a file, any instrument.
3. **No specialist for electric piano or organ exists that I could find**, again: papers, code hosts and model hubs, 2025 and 2026 included.
4. **SheetSage2 is the lead for the voice**, by a wide margin, but its published score ignores the octave.
5. **Dettato's licence worry is narrower than we wrote.** The non-commercial music went into the stage that names instruments (and one
   drum model), not the stage that finds notes.
6. **A Transkun rerun isn't needed.** The version in its package, which the bench used, is already the one hardened with noise and room sound.

## Why a high MAESTRO score isn't proof

MAESTRO is concert piano, recorded alone. Three results show how little it says about our songs:

| Test | Piano-only training | Hardened with noise and room sound | Trained on piano with other instruments |
| --- | --- | --- | --- |
| Transkun on MAESTRO ([model card](https://github.com/Yujia-Yan/Transkun#model-cards)) | 98.3 | 98.4 | |
| The piano in real trios ([paper](https://arxiv.org/abs/2610.29222)) | 69.8 | 89.7 | 94.7 |
| The piano in real concertos (same paper) | 64.2 | 84.8 | 90.5 |

(Note starts, F1 in per cent.) The last column's model, Transkun-Phase, would suit us, but I found no download. A
[second study](https://arxiv.org/abs/2512.14602) measured a loss of about 20 points from a changed sound and 14 more from a changed style.
[A third](https://arxiv.org/abs/2610.11197) found that varied synthetic pianos, electric ones among them, taught a model slightly more
than MAESTRO itself, tested on MAPS (78.1 against 77.1).

**Nearly every published score is on clean recordings.** The only published scores on separated parts I found are for sax, drums and
voice (below), so for our songs the bench is better evidence than these papers.

## Keyboards

### Acoustic piano

Note F1 in per cent: starts, then starts and ends, then loudness too. MAPS is a different real piano, so it says more than MAESTRO.

| Model | MAESTRO | MAPS | Size | Loudness, pedal | Licence: code · weights · training data |
| --- | --- | --- | --- | --- | --- |
| [Transkun](https://github.com/Yujia-Yan/Transkun) V2 Aug | 98.4 / 93.1 / 92.6 | **92.2** / 69.8 / 55.0 | about 14M, 54 MB | both | MIT · in the MIT package, no terms of their own · MAESTRO, non-commercial |
| Transkun V2, as packaged | 98.3 / 81.5 / 81.1 | **92.2** / 54.7 / 43.5 | the same | both | the same. Its note ends are the finger lifting, not the pedal, so they don't compare with the others |
| [Resona-AMT](https://huggingface.co/Morsus/resona-amt) (27 December) | 98.2 / 88.1 / 87.4, on 12 pieces | not given | 9.7M, 39 MB | both, three pedals | MIT · **CC BY-NC-SA 4.0** · MAESTRO, PianoVAM (non-commercial) |
| [PianoPoet](https://huggingface.co/loubb/pianopoet) (Sony) | 97.9 / 91.5 / 90.6 | 89.7 / 67.1 / 53.7 | 613 MB | loudness | **CC BY-NC-SA 4.0** weights |
| [Harmonica](https://arxiv.org/abs/2609.04640) x-large, rebuilt | 95.1 / 83.9 | 85.9 / 52.5 | 15.1M | loudness | **no licence given** (below) |
| [SFT-CRNN](https://arxiv.org/abs/2605.17405) | 98.4 / 90.8 | not given | 15M | no pedal | code has no licence, no weights offered |
| [hFT-Transformer](https://github.com/sony/hFT-Transformer) | 97.4 / 90.5 | 85.1 | 5.5M | loudness | MIT · **CC BY-NC-SA 4.0** |
| [Kong](https://zenodo.org/records/4034264) | 96.7 / 82.5 / 80.9 | | 172 MB | both | MIT · CC BY 4.0 · MAESTRO |

Transkun's authors' own table is the source of its rows; [PianoPoet's paper](https://arxiv.org/abs/2612.11981) measured Transkun
at 90.4 on MAPS, and is also the source for hFT's MAPS score. Resona's scores are its one author's own.

- **Speed:** Transkun does about 59 seconds of music a second on an RTX 4090 (measured in the Harmonica paper). Resona says 12 times real
  time on an RTX 3050 with 3.3 GB, 1.5 times on a processor alone.
- **Transkun's open question:** MAESTRO is CC BY-NC-SA 4.0. Whether that reaches a model trained on it isn't settled, and its author doesn't say.
  Kong's weights have the same question behind a clear CC BY 4.0.

### Electric piano, organ and synth

**Dettato** ([code](https://github.com/kobimusic/dettato), [weights](https://huggingface.co/kobimusic/dettato)) is the best that may be used.

- **Scores** (its author's; note starts): RWC Popular 57.1, RWC Jazz 63.6, Slakh 73.5. MuScriptor's largest gets 46.1, 59.4 and 58.9.
  These are whole songs, all instruments, from its first stage alone. No score exists for electric piano or organ alone.
- **Gives** note ends, loudness and an instrument for each note. No pedal, no bends.
- **Size and speed:** 28M in four stages. A 4-minute song takes about 15 s on an RTX 5060 with under 4 GB. On a laptop processor, a 15-second
  clip took 87 s.
- **Licence:** code and weights are Apache-2.0. The training music differs by stage:

  | Stage | What it does | Non-commercial training music |
  | --- | --- | --- |
  | [1](https://huggingface.co/kobimusic/dettato) | finds the notes | none named: synthetic sound, URMP solos and Creative Commons voices. "No copyrighted recordings were used" |
  | [2](https://huggingface.co/kobimusic/dettato-evidence) | corrects them | none: synthetic |
  | [3](https://huggingface.co/kobimusic/dettato-grouper) | names instruments | "MUSDB18 and IRMAS are released for non-commercial research use only" |
  | [4](https://huggingface.co/kobimusic/dettato-drums) | drums | in one of its models: MUSDB18-HQ |

  A part that is already separated may not need stage 3. The bench does use it, to send a leaked electric piano back to the keys. I couldn't
  confirm URMP's terms, or exactly which Creative Commons terms the voices carry.

**Harmonica** (BandLab, [paper](https://arxiv.org/abs/2609.04640), September 2026) is the best to try privately.

- **Why:** it takes one instrument a file and was trained on Slakh's separate parts, with Organ, Synth Lead and Synth Pad each scored as a
  family. Electric piano has no score of its own. The family scores are only a chart, with no numbers; synth pad and tuned percussion are the hardest.
- **Note starts, paper:** Slakh parts 91.8, against 83.3 for Transkun and 89.6 for YourMT3+ retrained on the same music. MuScriptor medium, the one
  we run, got 45.7 there: it wasn't trained on that music, and was made for mixes.
- **What can be downloaded** is a [rebuild by one person](https://github.com/z-huang/harmonica), not the authors' model:
  [Slakh 88.7, MAPS 85.9](https://github.com/z-huang/harmonica/blob/HEAD/docs/results.md). It adds loudness. Five sizes, 26K to 15.1M, 71 MB together.
- **Speed (paper):** the medium size does 848 seconds of music a second on a large graphics card; 156 s of music took 22 s on an iPhone 15 Pro Max's processor.
- **Licence: private at most.** Neither the repository nor its package names one, so nothing is formally allowed. Its training music includes MAESTRO
  (non-commercial) and GOAT (given on request). Ask the author for a licence before building anything on it.
- **Catch:** those Slakh parts are clean and synthetic. I found no score for it on separated parts, and it doesn't name instruments, so it can't
  tell a leaked organ from a guitar.

**DeFormer** (Meta, [paper](https://arxiv.org/abs/2612.27220), [code](https://github.com/facebookresearch/DeFormer),
[weights](https://huggingface.co/facebook/DeFormer), December 2026) is a splitter, not a note model.

- **Twelve parts:** drums, bass, vocals, piano, acoustic guitar, electric guitar, wind, tuned percussion, **keys**, sitar, effects, strings. Its paper lists
  electric piano, FM piano, clavinet, organ and synthesizer under keys, and there is no "rest" part.
- **How well:** still poorly for keys. On real songs (MoisesDB), its best model gets 1.9 dB for keys and 3.1 for piano, against 13.6 for bass. A
  BS-RoFormer retrained for the same twelve parts got 1.4 and 2.0. That isn't the BS-RoFormer-SW we use, which has no keys part to compare.
- **Size:** 46M (184 MB) or 152.5M (610 MB). Measured on an H100; I found no figure for a Mac.
- **Licence:** code and weights **CC BY-NC 4.0**. Private only.
- **An older one, [Banquet](https://github.com/kwatcharasupat/query-bandit)** (2024, code MIT), pulls out whatever sounds like an example you give it.
  Its [own paper](https://arxiv.org/abs/2406.18747) gets under 1 dB for a typical electric piano and calls its organ and synth results very weak.

## Guitar

Note starts, F1 in per cent. GuitarSet is a clean acoustic guitar; EGDB is electric through amplifiers; GOAT includes heavy distortion.

| Model | GuitarSet | EGDB | GOAT | Gives | Licence: code · weights · training data |
| --- | --- | --- | --- | --- | --- |
| [TART](https://arxiv.org/abs/2609.11904) (2026) | 87.4 | about 10 points above guitar-fl | | bends, slides, vibrato, string and fret | **nothing to download found** |
| [guitar-fl](https://github.com/xavriley/hf_midi_transcription) | **88.1** in TART's test, 0.90 on our bench | "collapses" (TART's word) | | loudness | MIT · card says MIT · matched to commercial scores; authors say further use may need permission |
| Harmonica x-large, rebuilt | 89.6, trained on it | 86.4, trained on it | 72.2, trained on it | loudness | none given |
| Dettato | 0.87 on our bench | not given | not given | loudness | Apache-2.0, see above |
| Tsumugi guitar_v1_5 | 0.87 on our bench | not given | not given | loudness, by a second model | MIT · card says MIT · not stated |

- **Harmonica's scores are on music like what it learned from**, so they flatter it beside TART and guitar-fl.
- **Distortion is unsolved.** Tsumugi's own notes say distorted electric guitar doesn't carry over well. MT3 gets 29.1 on GOAT.
- **String and fret:** TART gets 54 % from start to finish, 72 % when given the right notes. One small model with an MIT card,
  [guitar-transcription-cnn-mtl](https://huggingface.co/MehmetErenn0/guitar-transcription-cnn-mtl), says 77.6 on GuitarSet, the only music it learned from. Neither is ready.

## Bass

**No new bass model with weights turned up.** Stay with today's, or use Tsumugi if its training music can be explained.

- **Tsumugi** ([code](https://github.com/anime-song/tsumugi), [weights](https://huggingface.co/anime-song/instrument_agnostic_amt), 57 MB a part): 0.83 on the
  bench's real songs, against 0.78. Both the code and the card say MIT; neither says what music it learned from. Its author suggests 12 GB of graphics memory. The bench
  already ran the newest versions for bass, guitar, other and drums. Not run: `vocal_harmony_v1_5` and `v1_6`.
- **FiloBass** stays dropped ([E31](../human-tasks.md#e31)).

## Drums

| Model | MDB Drums, real mixes | Gives | Licence |
| --- | --- | --- | --- |
| [ADTOF](https://github.com/MZehren/ADTOF) | 0.87 (0.88 on our bench) | 5 kinds of drum | **CC BY-NC-SA 4.0** |
| ADTOF, then a [kit splitter](https://arxiv.org/abs/2509.24853) | 0.89 for 5 kinds; 0.84 for 8, against 0.72 without the splitter | 8 kinds, loudness | ADTOF's; the splitter's weights not confirmed |
| [N2N](https://arxiv.org/abs/2509.21739) | 0.88 | loudness | no weights found |
| [ADT_STR](https://github.com/pier-maker92/ADT_STR) | 0.79 | 26 kinds | CC BY-SA 4.0, weights in the repository |
| [Separate-and-Detect](https://huggingface.co/ddman1101/Separate-and-Detect) | 0.71 in its own paper, ADTOF 0.80 in the same test | separate drum sounds | MIT |
| MuScriptor, today | 0.86 on our bench | many kinds | see above |

The papers group and match hits differently, so read across a row's own comparison, not down the column. LarsNet (weights CC BY-NC 4.0) is a splitter that loses to newer ones.
**Nothing usable beats today's by enough to change.** The kit splitter is worth a private try, because it adds tom and cymbal kinds and loudness.

## Lead voice

| Model | Published score | Licence: code · weights · training data |
| --- | --- | --- |
| [SheetSage2](https://huggingface.co/m-a-p/SheetSage2) | **83.1** on RWC Popular, 66.0 on Rock Corpus, from the **whole song** | **CC BY-NC 4.0** weights; "part of the training data is private" |
| MuScriptor large, whole song | 47.0 and 37.4, same test | as above |
| YourMT3+, whole song | 49.1 and 36.1, same test | GPL-3.0 |
| [ROSVOT](https://github.com/RickyL-2000/ROSVOT) on a separated voice | 26.1 and 19.9, same test | MIT · not stated · M4Singer only, CC BY-NC-SA 4.0 |
| [GAME](https://github.com/openvpi/GAME) | none on a public set | MIT · see below · about 32 hours of private singing |
| Mel-RoFormer, [ByteDance](https://arxiv.org/abs/2409.04702) | 84.2 on MIR-ST500, note starts and pitch | no weights found |

- **SheetSage2 needs care.** The score counts C3 and C4 as the same note, and its authors discuss octave slips. MuScriptor gets 0.69 on our bench with
  octaves counted, on 11 of the same 100 songs, so the 36-point lead won't carry over. Taking the octave from the separated voice should fix most
  slips. The weights are 229 MB.
- **[SheetSage2-Refined](https://github.com/anime-song/SheetSage2-Refined)** adds a small melody reader that takes "a few seconds per song on a GPU" and marks each note as sung or played: the easier one to run.
  Weights also CC BY-NC 4.0.
- **GAME** is the one made for dirty, separated voices, and gives pitch between the keys. Its repository is MIT and a
  [repackaged copy](https://huggingface.co/NewComer00/GAME-quant) says the weights are too. The bench listed it as non-commercial; I couldn't open the release page to settle it. Some of the noise it trained against is
  from research-only sets.
- **Tsumugi's vocal harmony v1.5** says 0.68 on MIR-ST500 for start, pitch and end. It is meant for harmonies.

## Sax, winds and strings

| Model | Clean | Separated or harder | Licence |
| --- | --- | --- | --- |
| [FiloSax](https://arxiv.org/abs/2405.16687), sax | 96.2 | **75.4 on Charlie Parker records, separated first** | card says MIT · training recordings are [restricted](https://zenodo.org/records/6335779) |
| [STRAdi](https://github.com/seingreen/STRAdi), violin | 94.4 (URMP) | 88.0 (Bach10), 78.0 (Kreisler recordings) | Apache-2.0 code; weights are release files with no terms of their own found |
| [VioPTT](https://github.com/y10ab1/VioPTT), violin | 93.1 (URMP) | 79.5 (Bach10), 75.6 (Kreisler) | Apache-2.0 code · weights not confirmed |
| [MUSC](https://github.com/MTG/violin-transcription), violin | 93.0 (URMP) | 77.0 (Bach10), 60.5 (Kreisler) | **AGPL-3.0**. Pitch in steps of a tenth of a semitone, so it shows bends |
| Harmonica x-large, rebuilt | 92.5 (URMP: strings, brass, winds) | not given | none given |

- **FiloSax shows the size of the problem:** 96 alone, 75 on a separated part. It plays one note at a time only.
- **All of these need to know the instrument first.** Our "tune" part can be anything, so a model that takes anything (Dettato, Harmonica) comes first.
- **Violin scores** are note starts from [STRAdi's paper](https://arxiv.org/abs/2612.01513), which copied some rows from the others' papers.

## Why the others are left out

| Model | Why |
| --- | --- |
| **Aria-AMT** | Code Apache-2.0. Its better-known weights sit in the [Aria-MIDI set](https://huggingface.co/datasets/loubb/aria-midi), whose licence is CC BY-NC-SA 4.0; a third party's copy says Apache-2.0, a conflict. 447 MB there, and I found no score on a standard test |
| **hFT-Transformer** | Weights are for non-commercial use, and it is below Transkun on both MAESTRO and MAPS |
| **Kong** | Clear licence, but well behind once other instruments play: 74.9 in real concertos against 84.8. Level with the others (0.53) on our real songs, so it is the fallback if Transkun's terms are a problem |
| **Transkun** | Not left out for piano. It knows no other instrument, and scored no better than the rest on real songs |
| **PianoPoet, Resona-AMT** | Non-commercial, and no evidence that they do better on a separated part |
| **HPPNet, SFT-CRNN** | Code only: you train them yourself |
| **YourMT3+, MT3** | GPL-3.0 and Apache-2.0. Made for whole mixes; Dettato's author has YourMT3+ at 41.1 against 58.4 over eight sets. MT3 gets 90.0 on Slakh's clean parts, but it learned from Slakh, and 80.1 on MAPS |
| **MIROS** | Won the [2025 AMT Challenge](https://arxiv.org/abs/2603.27528) with 0.60 (MT3: 0.39). I found no repository to check; it falls from 0.72 with one instrument to 0.44 with three |
| **Basic Pitch** | Clear licence, weakest: 39.4 on Slakh parts, 59.7 on MAPS |
| **SOME** | Its own makers replaced it with GAME |

## What the Mac should measure next

All private, all on parts the bench has already separated except the first. **The gains are my estimates, not measurements.**

| | Measure | Why | Gain to expect |
| --- | --- | --- | --- |
| 1 | **DeFormer-M's piano and keys parts, then Dettato**, on the 7 real songs with keys and the 8 rendered ones | The split is the shared limit, and this is the first with a part for electric piano and organ | Rendered songs' keys: back from 0.65 to about today's 0.78 or above. Real songs: 0 to +0.10. If it gains nothing, the real limit is elsewhere |
| 2 | **Harmonica x-large and medium** on keys, guitar and tune | The only other model trained on single parts of every kind; quick to run | 0 to +0.05 on each. Most likely to show on organ, synth and distorted guitar. Below Dettato: drop it |
| 3 | **SheetSage2-Refined's melody** on the whole song, octave taken from the separated voice | Far ahead in print | 0.69 to about 0.75, maybe more. Score it with and without octaves |
| 4 | **GAME and Tsumugi vocal harmony v1.6** on the separated voice | The likelier routes to a voice model we could publish | Beating 0.56 is likely; beating 0.69 is not |
| 5 | **Dettato's first two stages alone**, without the instrument namer | Shows whether we can avoid the stage trained on non-commercial music | No gain: the question is how little is lost. About nothing where the part is clean; more where keys leak |
| 6 | **ADTOF after a kit splitter** | More drums, and loudness | About +0.02 on the 5 kinds. The real gain is toms, cymbals and loudness on the page |

- **Add to the test music first:** a few songs with a real electric piano and a real organ, with known notes. The bench has too few to judge either. MoisesDB
  (separate parts, no notes) could help judge the split.
- **Not worth a run:** Transkun again, PianoPoet, Resona-AMT, FiloSax (until a song has a sax and we know it), any violin model.
- **For the site:** items 1, 3 and 6 can't be published as they are. If one wins, the next step is asking its makers, as with MuScriptor.

## What I couldn't confirm

- **Licences:** URMP, EGDB and MAPS; the kit splitter's weights; GAME's own weights; STRAdi's and VioPTT's weights. MAESTRO's terms come from two model
  cards that quote them, because its own page was out of reach. FiloBass's and GuitarSet's pages at Zenodo refused too many requests (Dettato's card gives CC BY 4.0 for GuitarSet).
- **MIREX:** its site's security certificate has expired, so I didn't open it. A search found no 2025 or 2026 transcription results there.
- **Makers' own scores**, not repeated by anyone else that I found: Dettato, Resona-AMT, Tsumugi, SheetSage2, DeFormer, and the Harmonica rebuild.
- **Songs in both training and test:** SheetSage2 used RWC Popular key labels to tune its key finder. I found no sign that its melodies were in the training, but part of that music is private.
- **Speed on a Mac:** known only for Dettato (about 10 s for a 30-second clip on an M1 Ultra).
