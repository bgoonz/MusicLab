# GuitarSet through the score writer

Generated 2026-12-20T01:20 by tests/bench/guitarset/bench.ts on 24 clips (manifest.json; 12 comp, 12 solo). Truth: the GuitarSet JAMS (hexaphonic pickup notes, click-track beats). Higher is better except spurious.


## Notes (onset ±50 ms, exact pitch, ends ignored; mean over clips)

| System | Clips | n | F1 % | P % | R % | Chroma F1 % (pitch class) | Spurious % | Dur ratio (matched) | Notes est/ref per clip |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A Basic Pitch (app) | all | 24 | 58 | 43 | 91 | 58 | 18 | 0.84 | 347/157 |
| A Basic Pitch (app) | comp | 12 | 55 | 40 | 89 | 56 | 15 | 0.75 | 494/215 |
| A Basic Pitch (app) | solo | 12 | 60 | 45 | 92 | 61 | 21 | 0.93 | 200/98 |
| B guitar-gaps | all | 24 | 87 | 88 | 86 | 87 | 7 | 1.70 | 152/157 |
| B guitar-gaps | comp | 12 | 83 | 86 | 81 | 83 | 7 | 2.00 | 205/215 |
| B guitar-gaps | solo | 12 | 91 | 91 | 91 | 91 | 7 | 1.41 | 98/98 |
| C Dettato | all | 24 | 86 | 82 | 93 | 86 | 14 | 1.02 | 188/157 |
| C Dettato | comp | 12 | 82 | 76 | 91 | 83 | 17 | 1.00 | 268/215 |
| C Dettato | solo | 12 | 90 | 87 | 94 | 90 | 11 | 1.04 | 107/98 |
| D YourMT3+ | all | 24 | 91 | 92 | 91 | 91 | 5 | 1.07 | 155/157 |
| D YourMT3+ | comp | 12 | 90 | 90 | 89 | 90 | 5 | 1.05 | 213/215 |
| D YourMT3+ | solo | 12 | 93 | 93 | 92 | 93 | 5 | 1.08 | 97/98 |
| O truth notes | all | 24 | 100 | 100 | 100 | 100 | 0 | 1.00 | 157/157 |
| O truth notes | comp | 12 | 100 | 100 | 100 | 100 | 0 | 1.00 | 215/215 |
| O truth notes | solo | 12 | 100 | 100 | 100 | 100 | 0 | 1.00 | 98/98 |

Note F1 % by style:

| Style | A Basic Pitch (app) | B guitar-gaps | C Dettato | D YourMT3+ | O truth notes |
| --- | --- | --- | --- | --- | --- |
| Bossa Nova | 57 | 85 | 84 | 90 | 100 |
| Funk | 60 | 85 | 82 | 89 | 100 |
| Jazz | 63 | 88 | 88 | 94 | 100 |
| Rock | 54 | 85 | 87 | 89 | 100 |
| Singer-Songwriter | 53 | 93 | 92 | 95 | 100 |

## Beat sources (F at ±70 ms, no 5 s trim)

| Source | Clips | n | Beat F % | Downbeat F % |
| --- | --- | --- | --- | --- |
| app analysis | all | 24 | 57 | 26 |
| app analysis | comp | 12 | 71 | 45 |
| app analysis | solo | 12 | 43 | 7 |
| Beat This! final0 | all | 24 | 81 | 68 |
| Beat This! final0 | comp | 12 | 96 | 93 |
| Beat This! final0 | solo | 12 | 66 | 44 |
| Beat This! small0 | all | 24 | 76 | 63 |
| Beat This! small0 | comp | 12 | 96 | 92 |
| Beat This! small0 | solo | 12 | 55 | 33 |

App downbeats = the song map's bar times (`songMap(analysis).bars`).

## The rhythm the score writer chose (comp: chords+strums; solo: line)

| System | Beat hints | Clips | n | Tempo ±4% | Half/double | Meter right | Bar lines on a true downbeat % | Bar phase 0 (clips) | Written beats F % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A Basic Pitch (app) | own | all | 24 | 17 | 3 | 23 | 33 | 10 | 51 |
| A Basic Pitch (app) | own | comp | 12 | 9 | 2 | 11 | 44 | 5 | 59 |
| A Basic Pitch (app) | own | solo | 12 | 8 | 1 | 12 | 22 | 5 | 43 |
| A Basic Pitch (app) | beat-this | all | 24 | 19 | 2 | 23 | 38 | 13 | 57 |
| A Basic Pitch (app) | beat-this | comp | 12 | 11 | 1 | 12 | 68 | 8 | 78 |
| A Basic Pitch (app) | beat-this | solo | 12 | 8 | 1 | 11 | 9 | 5 | 37 |
| A Basic Pitch (app) | truth | all | 24 | 22 | 0 | 22 | 58 | 15 | 76 |
| A Basic Pitch (app) | truth | comp | 12 | 12 | 0 | 12 | 75 | 9 | 83 |
| A Basic Pitch (app) | truth | solo | 12 | 10 | 0 | 10 | 41 | 6 | 70 |
| B guitar-gaps | own | all | 24 | 17 | 3 | 22 | 23 | 9 | 55 |
| B guitar-gaps | own | comp | 12 | 9 | 2 | 11 | 38 | 6 | 69 |
| B guitar-gaps | own | solo | 12 | 8 | 1 | 11 | 7 | 3 | 41 |
| B guitar-gaps | beat-this | all | 24 | 15 | 3 | 20 | 38 | 11 | 59 |
| B guitar-gaps | beat-this | comp | 12 | 10 | 1 | 11 | 64 | 8 | 77 |
| B guitar-gaps | beat-this | solo | 12 | 5 | 2 | 9 | 13 | 3 | 41 |
| B guitar-gaps | truth | all | 24 | 20 | 2 | 21 | 52 | 14 | 81 |
| B guitar-gaps | truth | comp | 12 | 11 | 1 | 12 | 75 | 9 | 89 |
| B guitar-gaps | truth | solo | 12 | 9 | 1 | 9 | 29 | 5 | 72 |
| C Dettato | own | all | 24 | 18 | 2 | 24 | 34 | 9 | 60 |
| C Dettato | own | comp | 12 | 10 | 1 | 12 | 58 | 7 | 77 |
| C Dettato | own | solo | 12 | 8 | 1 | 12 | 10 | 2 | 42 |
| C Dettato | beat-this | all | 24 | 19 | 2 | 22 | 49 | 13 | 61 |
| C Dettato | beat-this | comp | 12 | 11 | 1 | 12 | 83 | 10 | 86 |
| C Dettato | beat-this | solo | 12 | 8 | 1 | 10 | 15 | 3 | 37 |
| C Dettato | truth | all | 24 | 21 | 1 | 22 | 66 | 17 | 81 |
| C Dettato | truth | comp | 12 | 12 | 0 | 12 | 99 | 12 | 99 |
| C Dettato | truth | solo | 12 | 9 | 1 | 10 | 33 | 5 | 64 |
| D YourMT3+ | own | all | 24 | 15 | 6 | 24 | 25 | 10 | 48 |
| D YourMT3+ | own | comp | 12 | 7 | 5 | 12 | 38 | 5 | 60 |
| D YourMT3+ | own | solo | 12 | 8 | 1 | 12 | 13 | 5 | 36 |
| D YourMT3+ | beat-this | all | 24 | 17 | 4 | 22 | 46 | 14 | 63 |
| D YourMT3+ | beat-this | comp | 12 | 10 | 2 | 12 | 73 | 9 | 75 |
| D YourMT3+ | beat-this | solo | 12 | 7 | 2 | 10 | 18 | 5 | 51 |
| D YourMT3+ | truth | all | 24 | 21 | 1 | 22 | 50 | 14 | 78 |
| D YourMT3+ | truth | comp | 12 | 11 | 1 | 12 | 83 | 10 | 88 |
| D YourMT3+ | truth | solo | 12 | 10 | 0 | 10 | 18 | 4 | 69 |
| O truth notes | own | all | 24 | 17 | 3 | 23 | 38 | 14 | 58 |
| O truth notes | own | comp | 12 | 9 | 2 | 12 | 57 | 8 | 71 |
| O truth notes | own | solo | 12 | 8 | 1 | 11 | 20 | 6 | 44 |
| O truth notes | beat-this | all | 24 | 17 | 3 | 22 | 47 | 16 | 63 |
| O truth notes | beat-this | comp | 12 | 11 | 1 | 12 | 73 | 10 | 78 |
| O truth notes | beat-this | solo | 12 | 6 | 2 | 10 | 22 | 6 | 47 |
| O truth notes | truth | all | 24 | 22 | 0 | 22 | 63 | 17 | 84 |
| O truth notes | truth | comp | 12 | 12 | 0 | 12 | 83 | 10 | 91 |
| O truth notes | truth | solo | 12 | 10 | 0 | 10 | 42 | 7 | 78 |

`own` = the app's analysis and map as Song Studio passes them; `beat-this` and `truth` = `withGrid` (see bench.ts): the app's analysis with `beats` replaced and `map.bars` rebuilt from that source's downbeats. In `line` layout `songScore` passes only `hints.beats` (no bars), as in the app.

## Page: truth notes written with the right pitch in the right bar and tick

| System | Clips | Layout | n | Own beats % | Beat This! % | Truth beats % | Best offsets (beats), own |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A Basic Pitch (app) | all | chords+strums | 12 | 41 | 47 | 51 | -3 0 7 3 0 2 4 0 0 1 -6 0 |
| A Basic Pitch (app) | all | chords held | 12 | 19 | 22 | 24 | 0 0 7 2 0 2 3 0 1 1 -7 0 |
| A Basic Pitch (app) | all | line | 12 | 30 | 29 | 52 | 3 7 2 -4 2 1 -1 0 -1 0 -8 -1 |
| A Basic Pitch (app) | comp | chords+strums | 12 | 41 | 47 | 51 | -3 0 7 3 0 2 4 0 0 1 -6 0 |
| A Basic Pitch (app) | comp | chords held | 12 | 19 | 22 | 24 | 0 0 7 2 0 2 3 0 1 1 -7 0 |
| A Basic Pitch (app) | solo | line | 12 | 30 | 29 | 52 | 3 7 2 -4 2 1 -1 0 -1 0 -8 -1 |
| B guitar-gaps | all | chords+strums | 12 | 37 | 45 | 51 | -1 0 7 1 0 2 4 7 0 1 -6 0 |
| B guitar-gaps | all | chords held | 12 | 17 | 20 | 22 | 0 1 7 1 0 2 5 1 1 1 -7 1 |
| B guitar-gaps | all | line | 12 | 21 | 15 | 35 | 4 -5 2 -6 -7 1 -1 1 -1 1 -4 -8 |
| B guitar-gaps | comp | chords+strums | 12 | 37 | 45 | 51 | -1 0 7 1 0 2 4 7 0 1 -6 0 |
| B guitar-gaps | comp | chords held | 12 | 17 | 20 | 22 | 0 1 7 1 0 2 5 1 1 1 -7 1 |
| B guitar-gaps | solo | line | 12 | 21 | 15 | 35 | 4 -5 2 -6 -7 1 -1 1 -1 1 -4 -8 |
| C Dettato | all | chords+strums | 12 | 43 | 48 | 53 | -1 0 1 -1 0 2 -4 0 0 0 0 0 |
| C Dettato | all | chords held | 12 | 21 | 23 | 26 | 0 3 7 0 0 3 -3 0 0 1 0 -2 |
| C Dettato | all | line | 12 | 25 | 25 | 41 | 4 -5 2 -3 2 1 -1 0 -1 2 -2 -8 |
| C Dettato | comp | chords+strums | 12 | 43 | 48 | 53 | -1 0 1 -1 0 2 -4 0 0 0 0 0 |
| C Dettato | comp | chords held | 12 | 21 | 23 | 26 | 0 3 7 0 0 3 -3 0 0 1 0 -2 |
| C Dettato | solo | line | 12 | 25 | 25 | 41 | 4 -5 2 -3 2 1 -1 0 -1 2 -2 -8 |
| D YourMT3+ | all | chords+strums | 12 | 29 | 44 | 53 | 2 0 6 0 0 1 -3 7 0 6 4 0 |
| D YourMT3+ | all | chords held | 12 | 14 | 21 | 25 | 0 0 7 2 0 2 -3 8 1 7 -6 -2 |
| D YourMT3+ | all | line | 12 | 21 | 27 | 43 | 4 -5 2 -4 2 1 -1 0 -1 0 -2 -8 |
| D YourMT3+ | comp | chords+strums | 12 | 29 | 44 | 53 | 2 0 6 0 0 1 -3 7 0 6 4 0 |
| D YourMT3+ | comp | chords held | 12 | 14 | 21 | 25 | 0 0 7 2 0 2 -3 8 1 7 -6 -2 |
| D YourMT3+ | solo | line | 12 | 21 | 27 | 43 | 4 -5 2 -4 2 1 -1 0 -1 0 -2 -8 |
| O truth notes | all | chords+strums | 12 | 43 | 51 | 58 | -1 0 7 0 0 0 -4 0 0 1 -4 0 |
| O truth notes | all | chords held | 12 | 24 | 27 | 29 | 0 0 7 2 0 0 -3 0 1 1 0 -2 |
| O truth notes | all | line | 12 | 28 | 25 | 53 | 4 8 2 -4 0 1 -1 0 -1 1 -2 -8 |
| O truth notes | comp | chords+strums | 12 | 43 | 51 | 58 | -1 0 7 0 0 0 -4 0 0 1 -4 0 |
| O truth notes | comp | chords held | 12 | 24 | 27 | 29 | 0 0 7 2 0 0 -3 0 1 1 0 -2 |
| O truth notes | solo | line | 12 | 28 | 25 | 53 | 4 8 2 -4 0 1 -1 0 -1 1 -2 -8 |

Truth notes are placed on the truth beat grid at the nearest sixteenth (Jazz: nearest triplet eighth, its late eighth counted as the straight eighth when the score is marked swing). The written score's ticks are shifted by the whole-beat offset (−8…8) that matches most notes, then (bar, tick in bar, MIDI) must agree exactly, each written note used once.

## Strums (comp clips)

Truth strum = ≥2 note onsets within 50 ms; 740 strums and 427 single attacks over the 12 comp clips (BN1-129-Eb: 29/46, BN2-131-B: 63/20, BN3-154-E: 80/20, Funk1-114-Ab: 50/16, Funk3-98-A: 125/22, Jazz1-130-D: 37/1, Jazz2-187-F#: 65/10, Jazz3-150-C: 46/36, Rock2-85-F: 83/53, Rock3-117-Bb: 83/31, SS1-100-C#: 28/103, SS2-107-Ab: 51/69). Written strum = a start tick with ≥2 notes, at its earliest played time.

| System | Beat hints | Layout | Recall ±60 ms % | Precision % | On the right sixteenth % | Written/true per clip |
| --- | --- | --- | --- | --- | --- | --- |
| A Basic Pitch (app) | own | chords+strums | 65 | 79 | 50 | 51/62 |
| A Basic Pitch (app) | own | chords held | 9 | 71 | 23 | 5/62 |
| A Basic Pitch (app) | beat-this | chords+strums | 67 | 78 | 56 | 54/62 |
| A Basic Pitch (app) | beat-this | chords held | 10 | 79 | 29 | 6/62 |
| A Basic Pitch (app) | truth | chords+strums | 68 | 78 | 59 | 55/62 |
| A Basic Pitch (app) | truth | chords held | 10 | 88 | 30 | 6/62 |
| B guitar-gaps | own | chords+strums | 54 | 98 | 43 | 35/62 |
| B guitar-gaps | own | chords held | 1 | 42 | 23 | 1/62 |
| B guitar-gaps | beat-this | chords+strums | 57 | 98 | 48 | 36/62 |
| B guitar-gaps | beat-this | chords held | 2 | 50 | 26 | 1/62 |
| B guitar-gaps | truth | chords+strums | 57 | 98 | 55 | 37/62 |
| B guitar-gaps | truth | chords held | 2 | 50 | 28 | 1/62 |
| C Dettato | own | chords+strums | 56 | 88 | 46 | 39/62 |
| C Dettato | own | chords held | 11 | 73 | 28 | 8/62 |
| C Dettato | beat-this | chords+strums | 58 | 89 | 51 | 40/62 |
| C Dettato | beat-this | chords held | 12 | 75 | 29 | 9/62 |
| C Dettato | truth | chords+strums | 60 | 89 | 55 | 41/62 |
| C Dettato | truth | chords held | 12 | 73 | 31 | 8/62 |
| D YourMT3+ | own | chords+strums | 55 | 95 | 36 | 34/62 |
| D YourMT3+ | own | chords held | 11 | 59 | 23 | 5/62 |
| D YourMT3+ | beat-this | chords+strums | 59 | 93 | 48 | 37/62 |
| D YourMT3+ | beat-this | chords held | 10 | 56 | 28 | 5/62 |
| D YourMT3+ | truth | chords+strums | 59 | 94 | 56 | 37/62 |
| D YourMT3+ | truth | chords held | 9 | 58 | 32 | 5/62 |
| O truth notes | own | chords+strums | 58 | 98 | 45 | 36/62 |
| O truth notes | own | chords held | 13 | 89 | 31 | 7/62 |
| O truth notes | beat-this | chords+strums | 60 | 97 | 50 | 37/62 |
| O truth notes | beat-this | chords held | 12 | 80 | 32 | 7/62 |
| O truth notes | truth | chords+strums | 60 | 97 | 55 | 38/62 |
| O truth notes | truth | chords held | 12 | 86 | 34 | 7/62 |

## Runtime on this Mac

| System | Clips | Mean s per clip | s per audio s |
| --- | --- | --- | --- |
| A Basic Pitch (app) | 24 | 20.2 | 0.68 |
| B guitar-gaps | 24 | 5.0 | 0.17 |
| C Dettato | 24 | 4.9 | 0.17 |
| D YourMT3+ | 24 | 3.3 | 0.11 |

A: TensorFlow.js CPU backend in Node (a browser uses WebGL). B: CPU. C, D: Apple MPS. The Mac was shared with other sessions' test runs (load average 12-23), so these are upper bounds. Weights: A 1 MB (apps/web/public/models/basic-pitch); B 99 MB (guitar-gaps.pth); C 88 MB pitched (kobimusic/dettato 58 + evidence 19 + grouper 11; drums 19 more, unused); D 538 MB; Beat This! final0 77 MB, small0 8 MB.

## Per clip

| Clip | System | Note F1 | Chroma F1 | Spurious | Tempo, meter (own) | Bar lines on downbeat | Page own | Page Beat This! | Page truth | Strum recall/sixteenth (own) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | basic-pitch | 47 | 47 | 12 | 129 4/4 | 0 | 25 | 24 | 24 | 83/48 |
| 00_BN1-129-Eb_comp | guitar-gaps | 90 | 90 | 2 | 129 4/4 | 0 | 16 | 16 | 56 | 66/31 |
| 00_BN1-129-Eb_comp | dettato | 90 | 90 | 8 | 129 4/4 | 0 | 17 | 17 | 53 | 66/31 |
| 00_BN1-129-Eb_comp | yourmt3 | 91 | 91 | 3 | 129 4/4 | 0 | 15 | 15 | 59 | 66/24 |
| 00_BN1-129-Eb_comp | oracle | 100 | 100 | 0 | 129 4/4 | 0 | 14 | 18 | 53 | 55/28 |
| 01_BN2-131-B_comp | basic-pitch | 62 | 64 | 14 | 131 4/4 | 94 | 67 | 66 | 66 | 75/73 |
| 01_BN2-131-B_comp | guitar-gaps | 77 | 78 | 15 | 131 4/4 | 100 | 65 | 65 | 65 | 71/73 |
| 01_BN2-131-B_comp | dettato | 68 | 69 | 27 | 131 4/4 | 100 | 60 | 60 | 60 | 63/62 |
| 01_BN2-131-B_comp | yourmt3 | 89 | 89 | 7 | 132 4/4 | 100 | 55 | 55 | 55 | 56/56 |
| 01_BN2-131-B_comp | oracle | 100 | 100 | 0 | 131 4/4 | 100 | 59 | 59 | 59 | 57/57 |
| 02_BN3-154-E_comp | basic-pitch | 56 | 58 | 13 | 77 4/4 | 0 | 9 | 52 | 52 | 33/20 |
| 02_BN3-154-E_comp | guitar-gaps | 74 | 74 | 4 | 116 4/4 | 33 | 16 | 48 | 48 | 48/33 |
| 02_BN3-154-E_comp | dettato | 79 | 81 | 13 | 97 4/4 | 10 | 11 | 54 | 54 | 44/24 |
| 02_BN3-154-E_comp | yourmt3 | 81 | 82 | 6 | 77 4/4 | 0 | 7 | 54 | 54 | 31/11 |
| 02_BN3-154-E_comp | oracle | 100 | 100 | 0 | 116 4/4 | 33 | 13 | 57 | 57 | 44/21 |
| 03_Funk1-114-Ab_comp | basic-pitch | 57 | 58 | 22 | 113 4/4 | 0 | 22 | 22 | 22 | 60/30 |
| 03_Funk1-114-Ab_comp | guitar-gaps | 78 | 79 | 8 | 114 4/4 | 0 | 54 | 54 | 55 | 54/52 |
| 03_Funk1-114-Ab_comp | dettato | 79 | 79 | 28 | 114 4/4 | 0 | 67 | 60 | 60 | 64/62 |
| 03_Funk1-114-Ab_comp | yourmt3 | 87 | 87 | 8 | 114 4/4 | 0 | 26 | 26 | 26 | 70/36 |
| 03_Funk1-114-Ab_comp | oracle | 100 | 100 | 0 | 114 4/4 | 0 | 26 | 26 | 26 | 68/34 |
| 04_Funk3-98-A_comp | basic-pitch | 56 | 58 | 25 | 98 4/4 | 100 | 54 | 52 | 54 | 62/62 |
| 04_Funk3-98-A_comp | guitar-gaps | 82 | 83 | 13 | 98 4/4 | 100 | 62 | 62 | 62 | 66/65 |
| 04_Funk3-98-A_comp | dettato | 72 | 72 | 35 | 98 4/4 | 100 | 70 | 72 | 70 | 79/78 |
| 04_Funk3-98-A_comp | yourmt3 | 87 | 87 | 9 | 98 4/4 | 100 | 54 | 54 | 54 | 62/57 |
| 04_Funk3-98-A_comp | oracle | 100 | 100 | 0 | 98 4/4 | 100 | 61 | 64 | 63 | 64/56 |
| 05_Jazz1-130-D_comp | basic-pitch | 62 | 63 | 22 | 129 4/4 | 0 | 31 | 44 | 44 | 73/30 |
| 05_Jazz1-130-D_comp | guitar-gaps | 86 | 87 | 2 | 129 4/4 | 0 | 27 | 66 | 66 | 62/27 |
| 05_Jazz1-130-D_comp | dettato | 89 | 89 | 13 | 129 4/4 | 0 | 33 | 44 | 43 | 76/32 |
| 05_Jazz1-130-D_comp | yourmt3 | 96 | 96 | 2 | 129 4/4 | 0 | 20 | 86 | 86 | 59/19 |
| 05_Jazz1-130-D_comp | oracle | 100 | 100 | 0 | 130 4/4 | 100 | 89 | 89 | 89 | 86/86 |
| 00_Jazz2-187-F#_comp | basic-pitch | 61 | 62 | 15 | 96 4/4 | 11 | 6 | 6 | 44 | 48/14 |
| 00_Jazz2-187-F#_comp | guitar-gaps | 79 | 81 | 7 | 92 4/4 | 0 | 8 | 8 | 48 | 52/17 |
| 00_Jazz2-187-F#_comp | dettato | 88 | 88 | 8 | 93 4/4 | 0 | 7 | 11 | 45 | 52/15 |
| 00_Jazz2-187-F#_comp | yourmt3 | 86 | 86 | 4 | 93 4/4 | 0 | 13 | 10 | 73 | 66/25 |
| 00_Jazz2-187-F#_comp | oracle | 100 | 100 | 0 | 93 4/4 | 0 | 9 | 10 | 69 | 65/12 |
| 01_Jazz3-150-C_comp | basic-pitch | 65 | 66 | 20 | 150 4/4 | 100 | 49 | 48 | 48 | 50/46 |
| 01_Jazz3-150-C_comp | guitar-gaps | 81 | 81 | 17 | 75 4/4 | 0 | 19 | 19 | 19 | 61/37 |
| 01_Jazz3-150-C_comp | dettato | 69 | 70 | 35 | 150 4/4 | 100 | 58 | 58 | 58 | 52/52 |
| 01_Jazz3-150-C_comp | yourmt3 | 89 | 89 | 7 | 75 4/4 | 0 | 13 | 65 | 65 | 76/35 |
| 01_Jazz3-150-C_comp | oracle | 100 | 100 | 0 | 150 4/4 | 100 | 60 | 60 | 60 | 67/63 |
| 02_Rock2-85-F_comp | basic-pitch | 47 | 48 | 10 | 85 4/4 | 100 | 63 | 63 | 63 | 72/72 |
| 02_Rock2-85-F_comp | guitar-gaps | 77 | 77 | 4 | 85 4/4 | 100 | 38 | 38 | 38 | 31/31 |
| 02_Rock2-85-F_comp | dettato | 85 | 85 | 7 | 85 4/4 | 100 | 45 | 45 | 45 | 45/47 |
| 02_Rock2-85-F_comp | yourmt3 | 87 | 88 | 4 | 85 4/4 | 100 | 45 | 45 | 45 | 42/43 |
| 02_Rock2-85-F_comp | oracle | 100 | 100 | 0 | 85 4/4 | 100 | 47 | 49 | 49 | 37/39 |
| 03_Rock3-117-Bb_comp | basic-pitch | 56 | 58 | 9 | 117 4/4 | 0 | 64 | 64 | 64 | 67/70 |
| 03_Rock3-117-Bb_comp | guitar-gaps | 85 | 86 | 5 | 117 4/4 | 0 | 50 | 48 | 48 | 42/46 |
| 03_Rock3-117-Bb_comp | dettato | 89 | 89 | 7 | 117 4/4 | 100 | 45 | 45 | 45 | 39/39 |
| 03_Rock3-117-Bb_comp | yourmt3 | 91 | 91 | 1 | 59 4/4 | 0 | 12 | 12 | 12 | 31/22 |
| 03_Rock3-117-Bb_comp | oracle | 100 | 100 | 0 | 117 4/4 | 0 | 54 | 55 | 55 | 45/45 |
| 04_SS1-100-C#_comp | basic-pitch | 38 | 39 | 7 | 124 3/4 | 20 | 24 | 52 | 53 | 68/43 |
| 04_SS1-100-C#_comp | guitar-gaps | 91 | 91 | 5 | 100 6/8 | 25 | 12 | 33 | 33 | 4/7 |
| 04_SS1-100-C#_comp | dettato | 90 | 90 | 11 | 100 4/4 | 92 | 28 | 28 | 28 | 7/18 |
| 04_SS1-100-C#_comp | yourmt3 | 93 | 93 | 4 | 200 4/4 | 50 | 9 | 29 | 29 | 7/14 |
| 04_SS1-100-C#_comp | oracle | 100 | 100 | 0 | 200 4/4 | 50 | 8 | 38 | 38 | 21/7 |
| 05_SS2-107-Ab_comp | basic-pitch | 48 | 49 | 10 | 107 4/4 | 100 | 75 | 75 | 76 | 90/90 |
| 05_SS2-107-Ab_comp | guitar-gaps | 95 | 95 | 6 | 107 4/4 | 100 | 78 | 78 | 78 | 94/94 |
| 05_SS2-107-Ab_comp | dettato | 92 | 92 | 12 | 107 4/4 | 100 | 76 | 77 | 77 | 90/90 |
| 05_SS2-107-Ab_comp | yourmt3 | 96 | 96 | 3 | 107 4/4 | 100 | 82 | 82 | 82 | 90/90 |
| 05_SS2-107-Ab_comp | oracle | 100 | 100 | 0 | 107 4/4 | 100 | 81 | 82 | 82 | 88/88 |
| 03_BN1-147-Gb_solo | basic-pitch | 69 | 69 | 12 | 147 4/4 | 0 | 17 | 17 | 17 |  |
| 03_BN1-147-Gb_solo | guitar-gaps | 95 | 95 | 6 | 147 4/4 | 0 | 19 | 13 | 83 |  |
| 03_BN1-147-Gb_solo | dettato | 89 | 89 | 10 | 147 4/4 | 0 | 19 | 19 | 83 |  |
| 03_BN1-147-Gb_solo | yourmt3 | 94 | 94 | 5 | 147 4/4 | 0 | 19 | 9 | 80 |  |
| 03_BN1-147-Gb_solo | oracle | 100 | 100 | 0 | 147 4/4 | 0 | 16 | 13 | 83 |  |
| 04_BN2-166-Ab_solo | basic-pitch | 52 | 52 | 16 | 115 4/4 | 27 | 8 | 6 | 81 |  |
| 04_BN2-166-Ab_solo | guitar-gaps | 88 | 88 | 10 | 115 4/4 | 0 | 6 | 6 | 6 |  |
| 04_BN2-166-Ab_solo | dettato | 92 | 92 | 8 | 115 4/4 | 0 | 6 | 8 | 8 |  |
| 04_BN2-166-Ab_solo | yourmt3 | 95 | 95 | 2 | 115 4/4 | 0 | 6 | 6 | 10 |  |
| 04_BN2-166-Ab_solo | oracle | 100 | 100 | 0 | 88 6/8 | 9 | 13 | 8 | 83 |  |
| 05_Funk1-97-C_solo | basic-pitch | 61 | 61 | 17 | 96 4/4 | 0 | 59 | 59 | 59 |  |
| 05_Funk1-97-C_solo | guitar-gaps | 92 | 92 | 4 | 96 4/4 | 0 | 55 | 26 | 55 |  |
| 05_Funk1-97-C_solo | dettato | 87 | 87 | 20 | 96 4/4 | 0 | 57 | 55 | 55 |  |
| 05_Funk1-97-C_solo | yourmt3 | 96 | 96 | 2 | 96 4/4 | 0 | 55 | 31 | 62 |  |
| 05_Funk1-97-C_solo | oracle | 100 | 100 | 0 | 96 4/4 | 0 | 59 | 21 | 76 |  |
| 00_Funk2-108-Eb_solo | basic-pitch | 60 | 62 | 26 | 108 4/4 | 0 | 11 | 11 | 65 |  |
| 00_Funk2-108-Eb_solo | guitar-gaps | 87 | 87 | 9 | 108 4/4 | 0 | 7 | 13 | 54 |  |
| 00_Funk2-108-Eb_solo | dettato | 87 | 87 | 15 | 108 4/4 | 0 | 8 | 8 | 53 |  |
| 00_Funk2-108-Eb_solo | yourmt3 | 86 | 86 | 7 | 108 4/4 | 0 | 8 | 17 | 50 |  |
| 00_Funk2-108-Eb_solo | oracle | 100 | 100 | 0 | 108 4/4 | 0 | 8 | 8 | 57 |  |
| 01_Funk3-112-C#_solo | basic-pitch | 65 | 65 | 22 | 112 4/4 | 0 | 84 | 80 | 81 |  |
| 01_Funk3-112-C#_solo | guitar-gaps | 86 | 86 | 11 | 112 3/4 | 24 | 10 | 9 | 10 |  |
| 01_Funk3-112-C#_solo | dettato | 87 | 87 | 14 | 112 4/4 | 0 | 64 | 64 | 64 |  |
| 01_Funk3-112-C#_solo | yourmt3 | 88 | 88 | 12 | 112 4/4 | 0 | 66 | 60 | 66 |  |
| 01_Funk3-112-C#_solo | oracle | 100 | 100 | 0 | 112 4/4 | 94 | 73 | 73 | 73 |  |
| 02_Jazz1-200-B_solo | basic-pitch | 56 | 56 | 27 | 100 4/4 | 0 | 21 | 21 | 83 |  |
| 02_Jazz1-200-B_solo | guitar-gaps | 94 | 94 | 3 | 100 4/4 | 0 | 21 | 21 | 69 |  |
| 02_Jazz1-200-B_solo | dettato | 97 | 97 | 7 | 100 4/4 | 0 | 21 | 21 | 86 |  |
| 02_Jazz1-200-B_solo | yourmt3 | 98 | 98 | 2 | 100 4/4 | 0 | 21 | 21 | 79 |  |
| 02_Jazz1-200-B_solo | oracle | 100 | 100 | 0 | 100 4/4 | 0 | 21 | 21 | 81 |  |
| 03_Jazz3-137-Eb_solo | basic-pitch | 69 | 70 | 10 | 137 4/4 | 0 | 4 | 93 | 93 |  |
| 03_Jazz3-137-Eb_solo | guitar-gaps | 98 | 98 | 1 | 136 4/4 | 0 | 4 | 24 | 24 |  |
| 03_Jazz3-137-Eb_solo | dettato | 99 | 99 | 0 | 137 4/4 | 0 | 4 | 22 | 22 |  |
| 03_Jazz3-137-Eb_solo | yourmt3 | 99 | 99 | 0 | 137 4/4 | 0 | 4 | 93 | 93 |  |
| 03_Jazz3-137-Eb_solo | oracle | 100 | 100 | 0 | 137 4/4 | 0 | 4 | 23 | 23 |  |
| 04_Rock1-90-C#_solo | basic-pitch | 45 | 45 | 34 | 90 4/4 | 100 | 82 | 23 | 84 |  |
| 04_Rock1-90-C#_solo | guitar-gaps | 89 | 89 | 9 | 90 4/4 | 0 | 72 | 18 | 70 |  |
| 04_Rock1-90-C#_solo | dettato | 87 | 87 | 15 | 90 4/4 | 92 | 74 | 74 | 74 |  |
| 04_Rock1-90-C#_solo | yourmt3 | 87 | 87 | 12 | 91 4/4 | 25 | 23 | 23 | 23 |  |
| 04_Rock1-90-C#_solo | oracle | 100 | 100 | 0 | 90 4/4 | 92 | 82 | 81 | 81 |  |
| 05_Rock2-142-D_solo | basic-pitch | 65 | 65 | 20 | 142 4/4 | 0 | 8 | 8 | 8 |  |
| 05_Rock2-142-D_solo | guitar-gaps | 91 | 91 | 6 | 142 4/4 | 0 | 7 | 5 | 7 |  |
| 05_Rock2-142-D_solo | dettato | 89 | 89 | 10 | 142 4/4 | 0 | 8 | 8 | 8 |  |
| 05_Rock2-142-D_solo | yourmt3 | 91 | 91 | 5 | 142 4/4 | 0 | 8 | 5 | 8 |  |
| 05_Rock2-142-D_solo | oracle | 100 | 100 | 0 | 142 4/4 | 0 | 8 | 5 | 34 |  |
| 00_Rock3-148-C_solo | basic-pitch | 58 | 58 | 21 | 148 4/4 | 100 | 45 | 10 | 45 |  |
| 00_Rock3-148-C_solo | guitar-gaps | 84 | 85 | 12 | 148 4/4 | 0 | 32 | 32 | 32 |  |
| 00_Rock3-148-C_solo | dettato | 83 | 83 | 17 | 148 4/4 | 0 | 29 | 6 | 29 |  |
| 00_Rock3-148-C_solo | yourmt3 | 88 | 88 | 10 | 148 4/4 | 94 | 33 | 35 | 35 |  |
| 00_Rock3-148-C_solo | oracle | 100 | 100 | 0 | 148 4/4 | 0 | 34 | 34 | 34 |  |
| 01_SS2-88-F_solo | basic-pitch | 61 | 62 | 28 | 133 4/4 | 8 | 9 | 8 | 6 |  |
| 01_SS2-88-F_solo | guitar-gaps | 92 | 92 | 8 | 132 4/4 | 25 | 6 | 6 | 5 |  |
| 01_SS2-88-F_solo | dettato | 89 | 89 | 15 | 133 4/4 | 0 | 6 | 5 | 6 |  |
| 01_SS2-88-F_solo | yourmt3 | 93 | 93 | 4 | 133 4/4 | 4 | 6 | 17 | 5 |  |
| 01_SS2-88-F_solo | oracle | 100 | 100 | 0 | 131 4/4 | 8 | 8 | 5 | 5 |  |
| 02_SS3-84-Bb_solo | basic-pitch | 64 | 64 | 16 | 126 4/4 | 33 | 9 | 9 | 5 |  |
| 02_SS3-84-Bb_solo | guitar-gaps | 96 | 96 | 1 | 126 4/4 | 33 | 7 | 4 | 4 |  |
| 02_SS3-84-Bb_solo | dettato | 96 | 96 | 4 | 126 4/4 | 33 | 7 | 7 | 5 |  |
| 02_SS3-84-Bb_solo | yourmt3 | 96 | 96 | 4 | 126 4/4 | 33 | 7 | 4 | 4 |  |
| 02_SS3-84-Bb_solo | oracle | 100 | 100 | 0 | 126 4/4 | 33 | 7 | 7 | 5 |  |

True tempi: BN1-129-Eb, BN2-131-B, BN3-154-E, Funk1-114-Ab, Funk3-98-A, Jazz1-130-D, Jazz2-187-F#, Jazz3-150-C, Rock2-85-F, Rock3-117-Bb, SS1-100-C#, SS2-107-Ab, BN1-147-Gb, BN2-166-Ab, Funk1-97-C, Funk2-108-Eb, Funk3-112-C#, Jazz1-200-B, Jazz3-137-Eb, Rock1-90-C#, Rock2-142-D, Rock3-148-C, SS2-88-F, SS3-84-Bb.

## Bryan's guitar take (no truth): chords layout, strums on, app beats

First 8 bars, each `tick:pitches` (12 ticks a quarter).

#### A Basic Pitch (app): 566 notes → /Users/bryan/.cache/practice-lab-guitarset-bench/take/basic-pitch.musicxml

```
4/4, ♩=121, pickup 0 ticks, 19 bars
  bar 1: 32:43
  bar 2: 0:43  21:43.52.58.62  24:43.52.58.62  30:43.52.58.62  36:43.52.58.62  42:43.52.58.62
  bar 3: 6:43.52.58.62  18:43.52.58.62  30:52  36:58  42:50.59
  bar 4: 0:48  20:36.51  21:48.51.55.62  24:48.51.55.62  36:48.51.55.62  42:43.48.51.55.62
  bar 5: 3:43.48.51.55.62  6:43.48.51.55.62  18:48  24:48.55.60  30:48.55.60  36:48.55.60
  bar 6: 12:62  24:38.50.54.57.62  39:38.50.54.57.62  45:38.50.54.57.62
  bar 7: 0:38.50.54.57.62  9:38.50.54.57.62  12:38.50.54.57.62  30:62  36:60  42:58
  bar 8: 0:57  6:43  24:52  30:43.52.58.62  39:43.52.58.62  42:43.52.58.62
```

#### B guitar-gaps: 118 notes → /Users/bryan/.cache/practice-lab-guitarset-bench/take/guitar-gaps.musicxml

```
4/4, ♩=120, pickup 0 ticks, 19 bars
  bar 1: 0:43  21:52
  bar 2: rest
  bar 3: 0:48  24:55  36:48
  bar 4: 18:48  24:60  30:55
  bar 5: 0:50  24:62
  bar 6: 0:54.57.62  36:60
  bar 7: 0:57  6:43  24:52
  bar 8: 0:43.58.62  30:43
```

#### C Dettato: 132 notes → /Users/bryan/.cache/practice-lab-guitarset-bench/take/dettato.musicxml

```
4/4, ♩=121, pickup 0 ticks, 18 bars
  bar 1: 21:52
  bar 2: 6:58  18:52  24:43  30:52  36:58  42:59
  bar 3: 0:48  21:51  42:62
  bar 4: 6:55  12:51  18:48  36:51
  bar 5: 0:50  12:50  24:62
  bar 6: 12:62  24:63  30:62  36:60  42:58
  bar 7: 0:57  6:43  24:52
  bar 8: 0:62  12:58  24:52  36:52  42:58
```

<!-- findings: written by hand, kept on rerun -->

## Findings (19 December 2026, by hand)

**What ran.** Every system on all 24 run clips: A Basic Pitch (app path), B guitar-gaps, C Dettato 2.0.1 (pip, MPS, installed cleanly; Apache-2.0), D YourMT3+ (the earlier investigation's env, unchanged, MPS); Beat This! final0 and small0; A-C on Bryan's guitar take. **Not run:** the 24 HOLDOUT clips (by design: not run, not listened to, not looked at); D on the guitar take (not asked). **Caveat:** YourMT3+ was trained on GuitarSet (it is in its training mix), so D's numbers are an upper bound, not a fair test; whether guitar-gaps or Dettato saw GuitarSet in training is not checked. "O truth notes" is the GuitarSet notes themselves through the same writer: the writer's own ceiling.

**Headline.**
1. Notes: every other model beats Basic Pitch by about 30 F1 points on real guitar (A 58, B 87, C 86, D 91). Basic Pitch finds the notes (recall 91%) but writes over twice as many as were played (347 per clip against 157), mostly at the right pitch class but wrong onset or duplicated; its chroma F1 equals its F1, so these are not octave errors.
2. Beats: the app's analysis is the weak link: beat F 57%, downbeat F 26% (solo clips 7%). Beat This! final0 gives 81 / 68 (comp 96 / 93; solo 66 / 44). small0 is close on comp (96 / 92) and worse on solo.
3. The page: even perfect notes on perfect beats put only 59% (comp, chords+strums) and 53% (solo, line) of the true notes at the exact bar, tick and pitch. Better notes alone move the page little (own beats, comp: A 41, B 38, C 44, D 30; O 44). With truth beats the systems gain 11-23 points (A 52, B 53, C 55, D 53; solo A 52, B 35, C 41, D 43). Beat This! recovers about half of that gap on comp clips (A 48, B 46, C 49, D 45) and none on solo clips (line layout passes no bar hints, and Beat This! is weak on a lone line).
4. Strums: `strums: true` is essential: recall 57-69% against 1-12% for held chords. Basic Pitch has the highest strum recall (66%) but 78% precision; guitar-gaps 98% precision at 57% recall. With truth beats only 56-60% of true strums land on the right sixteenth, even for the truth notes.

**Five instructive failure patterns** (renderings in ~/.cache/practice-lab-guitarset-bench/examples.md).
1. *The writer re-reads the pulse even when given the true beats.* 01_SS2-88-F_solo (♩=88) is written at ♩=131 by every system, and by the truth notes, with own, Beat This! or truth beats (page 5-8%). Bar 2 of the truth-notes score: `3:58 9:61 12:63 18:64 ...`, a dotted pulse at 1.5× the click. Same for 02_SS3-84-Bb_solo (written 126). `hints.beats` is a hint, and a lone line is re-read at 1.5× the click (the truth beats are dropped for a pulse the notes fit better).
2. *Half and double tempo from the notes.* 01_Jazz3-150-C_comp, guitar-gaps: ♩=75, 9 bars (truth 150); 03_Rock3-117-Bb_comp, YourMT3+: ♩=59; 04_SS1-100-C#_comp, YourMT3+ and truth notes: ♩=200. The same notes from another model give the right tempo, so the choice is fragile.
3. *Wrong meter on a 4/4 clip.* 04_SS1-100-C#_comp, guitar-gaps: written 6/8 (`bar 1: 6:56 15:65 30:56`), Basic Pitch 3/4 at ♩=124; 01_Funk3-112-C#_solo, guitar-gaps: 3/4 (page 10% against 64-84% for the others).
4. *Swing all-or-nothing.* 03_Jazz3-137-Eb_solo with truth beats: Basic Pitch and YourMT3+ 93% on the page, guitar-gaps, Dettato and the truth notes 22-24%. The tempo is right in all; the low ones write the swung eighths straight on 6/18/30/42 without a swing mark, so every off-beat eighth is a tick off (truth on the triplet). Own beats give 4% for all, because the bar phase also slips.
5. *Bar line half a beat off.* 00_BN1-129-Eb_comp, truth notes, own beats: right tempo and meter, but a 6-tick pickup (`bar 0: 42:51.62.65`), so every bar line sits an eighth early and 0% of bar lines are on a true downbeat; page 14-26% for all systems, 53-59% with truth beats. Bossa nova's anticipated chords pull the phase.

Also: 02_BN3-154-E_comp, own beats: Basic Pitch and YourMT3+ ♩=77 (half), page 7-10%; with Beat This! or truth beats 54-57%.

**How to rerun** (one heavy job at a time; outputs are cached and skipped when present):

```
npx tsx tests/bench/guitarset/select.ts     # manifest + extract the run clips from audio_mono-mic.zip
J=~/.cache/practice-lab-guitarset-bench/jobs.json   # [[id, wav], ...]: the 24 clips + the guitar take
M=~/.cache/practice-lab-note-models/envs     # dettato env is here; gtr, beat and ymt3 still live in the earlier /private/tmp research folder (lost on reboot): rebuild with uv venv --python 3.11
scripts/heavy.sh $M/gtr/bin/python -I tests/bench/guitarset/run_models.py guitar-gaps $J ~/.cache/practice-lab-guitarset-bench/guitar-gaps cpu
scripts/heavy.sh $M/dettato/bin/python -I tests/bench/guitarset/run_models.py dettato $J ~/.cache/practice-lab-guitarset-bench/dettato mps
scripts/heavy.sh $M/ymt3/bin/python -I tests/bench/guitarset/run_models.py yourmt3 $J ~/.cache/practice-lab-guitarset-bench/yourmt3 mps
scripts/heavy.sh $M/beat/bin/python -I tests/bench/guitarset/run_models.py beat-this-final0 $J ~/.cache/practice-lab-guitarset-bench/beat-this-final0 cpu
scripts/heavy.sh $M/beat/bin/python -I tests/bench/guitarset/run_models.py beat-this-small0 $J ~/.cache/practice-lab-guitarset-bench/beat-this-small0 cpu
scripts/heavy.sh npx tsx tests/bench/guitarset/bench.ts   # Basic Pitch (first time only, ~8 min), then scoring (~40 s from cache)
```
