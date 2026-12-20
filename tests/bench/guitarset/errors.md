# Where the GuitarSet page errors go (true beats as the known grid)

| System | Mode | page fixed R | P | F1 | attacks fixed R | P | F1 | own beats: page best-shift F1 | page fixed F1 | attacks fixed F1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O truth notes | comp | 85.2 | 87.0 | 86.1 | 86.7 | 96.4 | 91.3 | 61.9 | 59.2 | 75.7 |
| O truth notes | solo | 63.6 | 82.4 | 71.8 | 67.2 | 83.7 | 74.6 | 33.0 | 27.0 | 54.6 |
| A Basic Pitch, app decode | comp | 71.0 | 45.4 | 55.4 | 81.7 | 62.5 | 70.8 | 41.1 | 39.8 | 60.4 |
| A Basic Pitch, app decode | solo | 72.8 | 77.6 | 75.1 | 79.1 | 80.9 | 80.0 | 34.4 | 29.8 | 59.3 |
| A Basic Pitch, strict 0.7/0.4 | comp | 60.4 | 79.6 | 68.7 | 75.4 | 89.0 | 81.7 | 38.3 | 34.8 | 63.5 |
| A Basic Pitch, strict 0.7/0.4 | solo | 72.8 | 77.6 | 75.1 | 79.1 | 80.9 | 80.0 | 34.4 | 29.8 | 59.3 |
| B guitar-gaps | comp | 73.2 | 74.0 | 73.6 | 79.8 | 94.1 | 86.3 | 52.5 | 48.2 | 71.4 |
| B guitar-gaps | solo | 56.9 | 78.8 | 66.1 | 62.3 | 82.4 | 70.9 | 21.9 | 14.6 | 48.4 |
| C Dettato | comp | 75.3 | 70.9 | 73.0 | 81.8 | 87.6 | 84.6 | 58.6 | 55.6 | 75.1 |
| C Dettato | solo | 62.1 | 77.7 | 69.1 | 67.9 | 81.3 | 74.0 | 29.9 | 24.2 | 54.2 |
| D YourMT3+ | comp | 77.8 | 79.5 | 78.7 | 83.1 | 94.3 | 88.3 | 46.0 | 41.2 | 64.7 |
| D YourMT3+ | solo | 60.3 | 78.8 | 68.3 | 65.2 | 81.3 | 72.4 | 27.4 | 22.0 | 53.2 |

R / P / F1 in %, summed over the 24 clips (comp: chords + strums, solo: line); F1 from the summed recall and precision. **page** = a note is right when a written note of its pitch sits at its (bar, tick); **attacks** = pitch ignored: a truth attack (truth onsets within 45 ms of the group's first onset are one attack, its tick is the one most of its notes were assigned) is right when a written tick is there; attack precision = right attacks / distinct written ticks in the bars the truth covers (a held chord's start counts as a written attack in comp). **fixed** = the written score's bars are used as they are (whole-beat offset from the score's own time map, see below); **best shift** = the best of the whole-beat offsets -8 to 8, which forgives a score whose bars are shifted. The left block gives the writer the true beats and downbeats as a known grid; the **own beats** block gives it the app's own analysis and map as hints (no known grid). Rows for system A are each decode (A in solo mode is the app's `decodeLine`, which `POLY` does not change, so its solo rows repeat); the strict one is `POLY=onset,frame`.

## How the scores are made

**Acceptable spellings.** In a clip whose measured feel is triplet, a truth note at tick 8 of a beat in which NO truth note sits at tick 4 is a swung eighth: a written note of its pitch at tick 6 OR tick 8 counts (still one written note per truth note). A truth note at tick 8 in a beat that has a truth note at tick 4 is a real triplet: only tick 8. Straight-feel clips: only the truth tick. This no longer depends on whether the writer marked the score swing; the marking is reported on its own (table below).

**Fixed origin.** The written score counts ticks from its first full bar line (`pickup` ticks before it are negative); the truth counts them from its first downbeat (truth tick 0 = `truth.beats[barBeats[0]]`). `score.tickAt(t)` gives the written tick (a fraction) that second `t` falls on, shifts for pickups and intros included. With T = `tickAt(time of the truth's first downbeat)`, the fixed offset is minus T rounded to a whole beat of 12 ticks (clamped to -8 to 8 beats, as the search is), i.e. written tick + offset x 12 = truth tick, with written bar 1 beat 1 = the truth's if T is 0. Offset 0 in this sense means the written bar 1 beat 1 is the truth's first downbeat; a score that starts a bar or a beat early or late is scored as shifted, which best shift forgives. The per-clip table shows both offsets.

## Page scores, truth grid (known beats)

| System | Mode | Truth notes / attacks | page best shift R / P / F1 % | page fixed R / P / F1 % | attacks best shift R / P / F1 % | attacks fixed R / P / F1 % |
| --- | --- | --- | --- | --- | --- | --- |
| O truth notes | comp | 2582 / 1181 | 85.2 / 87.0 / 86.1 | 85.2 / 87.0 / 86.1 | 86.7 / 96.4 / 91.3 | 86.7 / 96.4 / 91.3 |
| O truth notes | solo | 1180 / 1117 | 63.6 / 82.4 / 71.8 | 63.6 / 82.4 / 71.8 | 67.2 / 83.7 / 74.6 | 67.2 / 83.7 / 74.6 |
| A Basic Pitch, app decode | comp | 2582 / 1181 | 71.0 / 45.4 / 55.4 | 71.0 / 45.4 / 55.4 | 81.7 / 62.5 / 70.8 | 81.7 / 62.5 / 70.8 |
| A Basic Pitch, app decode | solo | 1180 / 1117 | 72.8 / 77.6 / 75.1 | 72.8 / 77.6 / 75.1 | 79.1 / 80.9 / 80.0 | 79.1 / 80.9 / 80.0 |
| A Basic Pitch, strict 0.7/0.4 | comp | 2582 / 1181 | 60.4 / 79.6 / 68.7 | 60.4 / 79.6 / 68.7 | 75.4 / 89.0 / 81.7 | 75.4 / 89.0 / 81.7 |
| A Basic Pitch, strict 0.7/0.4 | solo | 1180 / 1117 | 72.8 / 77.6 / 75.1 | 72.8 / 77.6 / 75.1 | 79.1 / 80.9 / 80.0 | 79.1 / 80.9 / 80.0 |
| B guitar-gaps | comp | 2582 / 1181 | 73.2 / 74.0 / 73.6 | 73.2 / 74.0 / 73.6 | 79.8 / 94.1 / 86.3 | 79.8 / 94.1 / 86.3 |
| B guitar-gaps | solo | 1180 / 1117 | 56.9 / 78.8 / 66.1 | 56.9 / 78.8 / 66.1 | 62.3 / 82.4 / 70.9 | 62.3 / 82.4 / 70.9 |
| C Dettato | comp | 2582 / 1181 | 75.3 / 70.9 / 73.0 | 75.3 / 70.9 / 73.0 | 81.8 / 87.6 / 84.6 | 81.8 / 87.6 / 84.6 |
| C Dettato | solo | 1180 / 1117 | 62.1 / 77.7 / 69.1 | 62.1 / 77.7 / 69.1 | 67.9 / 81.3 / 74.0 | 67.9 / 81.3 / 74.0 |
| D YourMT3+ | comp | 2582 / 1181 | 77.8 / 79.5 / 78.7 | 77.8 / 79.5 / 78.7 | 83.1 / 94.3 / 88.3 | 83.1 / 94.3 / 88.3 |
| D YourMT3+ | solo | 1180 / 1117 | 60.3 / 78.8 / 68.3 | 60.3 / 78.8 / 68.3 | 65.2 / 81.3 / 72.4 | 65.2 / 81.3 / 72.4 |

## Page scores, the app's own beats (hints, no known grid)

| System | Mode | Truth notes / attacks | page best shift R / P / F1 % | page fixed R / P / F1 % | attacks best shift R / P / F1 % | attacks fixed R / P / F1 % |
| --- | --- | --- | --- | --- | --- | --- |
| O truth notes | comp | 2582 / 1181 | 59.6 / 64.4 / 61.9 | 57.2 / 61.2 / 59.2 | 71.2 / 84.7 / 77.4 | 69.7 / 82.8 / 75.7 |
| O truth notes | solo | 1180 / 1117 | 28.3 / 39.7 / 33.0 | 23.1 / 32.5 / 27.0 | 51.2 / 68.1 / 58.5 | 47.6 / 64.1 / 54.6 |
| A Basic Pitch, app decode | comp | 2582 / 1181 | 50.2 / 34.8 / 41.1 | 49.0 / 33.4 / 39.8 | 68.8 / 56.7 / 62.2 | 67.3 / 54.8 / 60.4 |
| A Basic Pitch, app decode | solo | 1180 / 1117 | 31.9 / 37.4 / 34.4 | 27.7 / 32.3 / 29.8 | 59.1 / 66.0 / 62.4 | 56.1 / 63.0 / 59.3 |
| A Basic Pitch, strict 0.7/0.4 | comp | 2582 / 1181 | 32.8 / 46.0 / 38.3 | 30.0 / 41.5 / 34.8 | 58.9 / 74.8 / 65.9 | 56.8 / 71.9 / 63.5 |
| A Basic Pitch, strict 0.7/0.4 | solo | 1180 / 1117 | 31.9 / 37.4 / 34.4 | 27.7 / 32.3 / 29.8 | 59.1 / 66.0 / 62.4 | 56.1 / 63.0 / 59.3 |
| B guitar-gaps | comp | 2582 / 1181 | 51.7 / 53.4 / 52.5 | 47.5 / 48.9 / 48.2 | 66.5 / 80.8 / 73.0 | 65.3 / 78.8 / 71.4 |
| B guitar-gaps | solo | 1180 / 1117 | 18.0 / 28.1 / 21.9 | 12.0 / 18.7 / 14.6 | 44.5 / 64.7 / 52.7 | 40.6 / 60.0 / 48.4 |
| C Dettato | comp | 2582 / 1181 | 59.6 / 57.5 / 58.6 | 56.8 / 54.4 / 55.6 | 73.8 / 80.1 / 76.8 | 72.2 / 78.1 / 75.1 |
| C Dettato | solo | 1180 / 1117 | 25.8 / 35.5 / 29.9 | 21.0 / 28.4 / 24.2 | 50.9 / 66.4 / 57.6 | 48.0 / 62.3 / 54.2 |
| D YourMT3+ | comp | 2582 / 1181 | 44.2 / 48.1 / 46.0 | 39.8 / 42.8 / 41.2 | 61.0 / 74.7 / 67.1 | 58.8 / 71.9 / 64.7 |
| D YourMT3+ | solo | 1180 / 1117 | 23.3 / 33.3 / 27.4 | 18.8 / 26.4 / 22.0 | 49.6 / 66.0 / 56.6 | 46.5 / 62.2 / 53.2 |

## System A per clip: fixed against best shift (app decode)

Own beats:

| Clip | Mode | Truth notes | best shift (beats) | page best-shift recall % | fixed offset (beats) | page fixed recall % | attacks best shift (beats) | attacks best-shift recall % | attacks fixed recall % | swing mark |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | comp | 133 | -3 | 28.6 | 1 (written tick -6.7) | 21.1 | -1 | 72.0 | 65.3 |  |
| 01_BN2-131-B_comp | comp | 205 | 0 | 71.7 | 0 (written tick -1.0) | 71.7 | 0 | 80.0 | 80.0 |  |
| 02_BN3-154-E_comp | comp | 243 | 6 | 9.9 | 1 (written tick -10.5) | 7.8 | 7 | 41.3 | 35.6 |  |
| 03_Funk1-114-Ab_comp | comp | 174 | 3 | 22.4 | 2 (written tick -18.7) | 19.0 | 4 | 48.5 | 40.9 |  |
| 04_Funk3-98-A_comp | comp | 404 | 0 | 62.1 | 0 (written tick -0.6) | 62.1 | 0 | 77.3 | 77.3 |  |
| 05_Jazz1-130-D_comp | comp | 141 | 2 | 51.8 | 2 (written tick -18.1) | 51.8 | 2 | 63.2 | 63.2 |  |
| 00_Jazz2-187-F#_comp | comp | 242 | 4 | 9.5 | 0 (written tick -0.3) | 7.9 | 2 | 45.3 | 42.7 |  |
| 01_Jazz3-150-C_comp | comp | 145 | 0 | 66.2 | 0 (written tick -0.1) | 66.2 | 0 | 80.5 | 80.5 |  |
| 02_Rock2-85-F_comp | comp | 270 | 0 | 75.2 | 0 (written tick -0.8) | 75.2 | 0 | 82.5 | 82.5 |  |
| 03_Rock3-117-Bb_comp | comp | 241 | 1 | 71.0 | 1 (written tick -13.2) | 71.0 | 1 | 71.2 | 71.2 |  |
| 04_SS1-100-C#_comp | comp | 162 | -6 | 28.4 | 0 (written tick 0.0) | 24.7 | -6 | 55.0 | 55.0 |  |
| 05_SS2-107-Ab_comp | comp | 222 | 0 | 83.8 | 0 (written tick 0.4) | 83.8 | 0 | 89.2 | 89.2 |  |
| 03_BN1-147-Gb_solo | solo | 64 | 3 | 17.2 | 1 (written tick -17.7) | 4.7 | 0 | 65.1 | 61.9 |  |
| 04_BN2-166-Ab_solo | solo | 48 | 7 | 8.3 | 0 (written tick -0.2) | 6.3 | 1 | 35.4 | 31.3 |  |
| 05_Funk1-97-C_solo | solo | 58 | 2 | 58.6 | 1 (written tick -16.7) | 19.0 | 2 | 66.7 | 40.4 |  |
| 00_Funk2-108-Eb_solo | solo | 121 | -4 | 10.7 | -1 (written tick 6.2) | 9.9 | -1 | 52.6 | 52.6 |  |
| 01_Funk3-112-C#_solo | solo | 167 | 2 | 84.4 | 2 (written tick -24.0) | 84.4 | 2 | 88.5 | 88.5 |  |
| 02_Jazz1-200-B_solo | solo | 42 | 1 | 26.2 | 1 (written tick -6.2) | 26.2 | 5 | 52.4 | 45.2 |  |
| 03_Jazz3-137-Eb_solo | solo | 97 | -1 | 7.2 | 2 (written tick -19.8) | 3.1 | 1 | 62.5 | 62.5 |  |
| 04_Rock1-90-C#_solo | solo | 74 | 0 | 82.4 | 0 (written tick -0.6) | 82.4 | 0 | 87.3 | 87.3 |  |
| 05_Rock2-142-D_solo | solo | 86 | -1 | 8.1 | 2 (written tick -18.4) | 5.8 | 2 | 59.3 | 59.3 |  |
| 00_Rock3-148-C_solo | solo | 146 | 0 | 44.5 | 0 (written tick -0.4) | 44.5 | 0 | 71.7 | 71.7 |  |
| 01_SS2-88-F_solo | solo | 154 | -8 | 7.1 | 0 (written tick 0.0) | 5.2 | -6 | 30.3 | 28.9 |  |
| 02_SS3-84-Bb_solo | solo | 123 | -8 | 8.9 | 0 (written tick 1.0) | 3.3 | -7 | 36.9 | 29.5 |  |

Truth grid:

| Clip | Mode | Truth notes | best shift (beats) | page best-shift recall % | fixed offset (beats) | page fixed recall % | attacks best shift (beats) | attacks best-shift recall % | attacks fixed recall % | swing mark |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | comp | 133 | 0 | 75.9 | 0 (written tick 0.0) | 75.9 | 0 | 88.0 | 88.0 |  |
| 01_BN2-131-B_comp | comp | 205 | 0 | 81.5 | 0 (written tick 0.0) | 81.5 | 0 | 85.9 | 85.9 |  |
| 02_BN3-154-E_comp | comp | 243 | 0 | 67.5 | 0 (written tick 0.0) | 67.5 | 0 | 77.9 | 77.9 |  |
| 03_Funk1-114-Ab_comp | comp | 174 | 0 | 70.1 | 0 (written tick 0.0) | 70.1 | 0 | 84.8 | 84.8 |  |
| 04_Funk3-98-A_comp | comp | 404 | 0 | 59.9 | 0 (written tick 0.0) | 59.9 | 0 | 74.7 | 74.7 |  |
| 05_Jazz1-130-D_comp | comp | 141 | 0 | 84.4 | 0 (written tick 0.0) | 84.4 | 0 | 94.7 | 94.7 |  |
| 00_Jazz2-187-F#_comp | comp | 242 | 0 | 57.0 | 0 (written tick 0.0) | 57.0 | 0 | 80.0 | 80.0 |  |
| 01_Jazz3-150-C_comp | comp | 145 | 0 | 66.2 | 0 (written tick 0.0) | 66.2 | 0 | 80.5 | 80.5 |  |
| 02_Rock2-85-F_comp | comp | 270 | 0 | 77.0 | 0 (written tick 0.0) | 77.0 | 0 | 83.2 | 83.2 |  |
| 03_Rock3-117-Bb_comp | comp | 241 | 0 | 72.6 | 0 (written tick 0.0) | 72.6 | 0 | 76.3 | 76.3 |  |
| 04_SS1-100-C#_comp | comp | 162 | 0 | 75.9 | 0 (written tick 0.0) | 75.9 | 0 | 82.4 | 82.4 |  |
| 05_SS2-107-Ab_comp | comp | 222 | 0 | 79.7 | 0 (written tick 0.0) | 79.7 | 0 | 85.8 | 85.8 |  |
| 03_BN1-147-Gb_solo | solo | 64 | 0 | 82.8 | 0 (written tick 0.0) | 82.8 | 0 | 87.3 | 87.3 |  |
| 04_BN2-166-Ab_solo | solo | 48 | 0 | 87.5 | 0 (written tick 0.0) | 87.5 | 0 | 89.6 | 89.6 |  |
| 05_Funk1-97-C_solo | solo | 58 | 0 | 63.8 | 0 (written tick 0.0) | 63.8 | 0 | 63.2 | 63.2 |  |
| 00_Funk2-108-Eb_solo | solo | 121 | 0 | 64.5 | 0 (written tick 0.0) | 64.5 | 0 | 69.0 | 69.0 |  |
| 01_Funk3-112-C#_solo | solo | 167 | 0 | 84.4 | 0 (written tick 0.0) | 84.4 | 0 | 88.5 | 88.5 |  |
| 02_Jazz1-200-B_solo | solo | 42 | 0 | 90.5 | 0 (written tick 0.0) | 90.5 | 0 | 95.2 | 95.2 |  |
| 03_Jazz3-137-Eb_solo | solo | 97 | 0 | 93.8 | 0 (written tick 0.0) | 93.8 | 0 | 94.8 | 94.8 | yes |
| 04_Rock1-90-C#_solo | solo | 74 | 0 | 82.4 | 0 (written tick 0.0) | 82.4 | 0 | 84.5 | 84.5 |  |
| 05_Rock2-142-D_solo | solo | 86 | 0 | 79.1 | 0 (written tick 0.0) | 79.1 | 0 | 81.4 | 81.4 |  |
| 00_Rock3-148-C_solo | solo | 146 | 0 | 39.0 | 0 (written tick 0.0) | 39.0 | 0 | 67.7 | 67.7 |  |
| 01_SS2-88-F_solo | solo | 154 | 0 | 64.3 | 0 (written tick 0.0) | 64.3 | 0 | 65.8 | 65.8 |  |
| 02_SS3-84-Bb_solo | solo | 123 | 0 | 76.4 | 0 (written tick 0.0) | 76.4 | 0 | 77.9 | 77.9 |  |

## Swung eighths: where they were written, and the swing mark (truth grid)

Only triplet-feel clips. The swung eighths are the truth notes at tick 8 of a beat with no tick 4; of those that were right, how many sit at written tick 6 and how many at tick 8 (best shift). The mark is a property of the score: how many of the triplet-feel clips the writer marked swing.

| Source, mode | triplet-feel clips (of all) | marked swing | swung eighths in the truth | right at tick 6 | right at tick 8 | not right |
| --- | --- | --- | --- | --- | --- | --- |
| O comp | 3 of 12 | 1 | 144 | 110 | 0 | 34 |
| O solo | 4 of 12 | 1 | 81 | 55 | 8 | 18 |
| A comp | 3 of 12 | 0 | 144 | 73 | 20 | 51 |
| A solo | 4 of 12 | 1 | 81 | 55 | 13 | 13 |
| B comp | 3 of 12 | 2 | 144 | 108 | 0 | 36 |
| B solo | 4 of 12 | 1 | 81 | 53 | 8 | 20 |
| C comp | 3 of 12 | 0 | 144 | 95 | 7 | 42 |
| C solo | 4 of 12 | 1 | 81 | 54 | 10 | 17 |
| D comp | 3 of 12 | 1 | 144 | 105 | 0 | 39 |
| D solo | 4 of 12 | 1 | 81 | 54 | 7 | 20 |

## The truth's feel per clip (measured, not assumed from the style)

For each truth onset, x = its fraction of its beat; for a common lean L (-60 to +60 ms, 5 ms steps, subtracted from every onset) the mean distance in ms to the nearest of the straight set {0, 1/4, 1/2, 3/4, 1} and the triplet set {0, 1/3, 2/3, 1}, over onsets whose nearest position in both sets is not the beat itself; each set takes its best L. Triplet feel = triplet error / straight error < 1.2 and at least 5 onsets counted (counted: at the best straight lean / at the best triplet lean). "unclear" = ratio from 1.0 to 1.8. The lean is not applied to the truth ticks.

| Clip | Mode | Style | Tempo | Counted (s / t) | Straight err ms @ lean ms | Triplet err ms @ lean ms | Ratio | Verdict | Flag | Old (style) assumption | Verdict changed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | comp | Bossa Nova | 129 | 85 / 85 | 17.0 @ +24.852291304174656 | 60.1 @ +24.852291304174656 | 3.53 | straight |  | straight |  |
| 01_BN2-131-B_comp | comp | Bossa Nova | 131 | 108 / 108 | 24.1 @ +10.585490990211 | 51.6 @ +10.585490990211 | 2.14 | straight |  | straight |  |
| 02_BN3-154-E_comp | comp | Bossa Nova | 154 | 105 / 105 | 17.5 @ +26.125664811438295 | 45.9 @ +26.125664811438295 | 2.62 | straight |  | straight |  |
| 03_Funk1-114-Ab_comp | comp | Funk | 114 | 98 / 98 | 18.9 @ +24.13500417715475 | 64.4 @ +24.13500417715475 | 3.40 | straight |  | straight |  |
| 04_Funk3-98-A_comp | comp | Funk | 98 | 280 / 280 | 26.4 @ +6.057142857134324 | 65.1 @ +6.057142857134324 | 2.47 | straight |  | straight |  |
| 05_Jazz1-130-D_comp | comp | Jazz | 130 | 70 / 70 | 39.6 @ -9.743310657540846 | 23.8 @ -9.743310657540846 | 0.60 | triplet |  | triplet |  |
| 00_Jazz2-187-F#_comp | comp | Jazz | 187 | 53 / 53 | 24.4 @ -3.986860198560664 | 19.1 @ -3.986860198560664 | 0.78 | triplet |  | triplet |  |
| 01_Jazz3-150-C_comp | comp | Jazz | 150 | 26 / 26 | 33.9 @ +7.456689342504359 | 17.1 @ +7.456689342504359 | 0.50 | triplet |  | triplet |  |
| 02_Rock2-85-F_comp | comp | Rock | 85 | 124 / 124 | 19.1 @ +26.50473522744086 | 95.7 @ +26.50473522744086 | 5.00 | straight |  | straight |  |
| 03_Rock3-117-Bb_comp | comp | Rock | 117 | 98 / 98 | 14.6 @ +31.729216814936123 | 61.7 @ +31.729216814936123 | 4.22 | straight |  | straight |  |
| 04_SS1-100-C#_comp | comp | Singer-Songwriter | 100 | 89 / 89 | 14.9 @ +22.76371882085204 | 65.2 @ +22.76371882085204 | 4.39 | straight |  | straight |  |
| 05_SS2-107-Ab_comp | comp | Singer-Songwriter | 107 | 159 / 159 | 14.3 @ +4.856617288698573 | 78.9 @ +4.856617288698573 | 5.51 | straight |  | straight |  |
| 03_BN1-147-Gb_solo | solo | Bossa Nova | 147 | 34 / 34 | 20.8 @ +9.638095238002187 | 47.3 @ +9.638095238002187 | 2.28 | straight |  | straight |  |
| 04_BN2-166-Ab_solo | solo | Bossa Nova | 166 | 28 / 28 | 16.1 @ +4.401814059065146 | 37.9 @ +4.401814059065146 | 2.36 | straight |  | straight |  |
| 05_Funk1-97-C_solo | solo | Funk | 97 | 38 / 38 | 31.6 @ -16.542010893701313 | 59.2 @ -16.542010893701313 | 1.88 | straight |  | straight |  |
| 00_Funk2-108-Eb_solo | solo | Funk | 108 | 78 / 78 | 24.4 @ +17.402267573743277 | 61.4 @ +17.402267573743277 | 2.51 | straight |  | straight |  |
| 01_Funk3-112-C#_solo | solo | Funk | 112 | 106 / 106 | 18.7 @ +15.521995464755632 | 54.9 @ +15.521995464755632 | 2.94 | straight |  | straight |  |
| 02_Jazz1-200-B_solo | solo | Jazz | 200 | 5 / 5 | 19.2 @ +14.641269841422668 | 17.0 @ +14.641269841422668 | 0.89 | triplet |  | triplet |  |
| 03_Jazz3-137-Eb_solo | solo | Jazz | 137 | 61 / 61 | 31.4 @ +6.595911746743788 | 29.2 @ +6.595911746743788 | 0.93 | triplet |  | triplet |  |
| 04_Rock1-90-C#_solo | solo | Rock | 90 | 44 / 44 | 32.5 @ -29.095691609979156 | 77.4 @ -29.095691609979156 | 2.38 | straight |  | straight |  |
| 05_Rock2-142-D_solo | solo | Rock | 142 | 53 / 53 | 23.4 @ +6.289163552750665 | 46.1 @ +6.289163552750665 | 1.97 | straight |  | straight |  |
| 00_Rock3-148-C_solo | solo | Rock | 148 | 71 / 71 | 22.0 @ +24.10244530243943 | 43.9 @ +24.10244530243943 | 1.99 | straight |  | straight |  |
| 01_SS2-88-F_solo | solo | Singer-Songwriter | 88 | 91 / 91 | 52.9 @ +33.32566481139576 | 34.0 @ +33.32566481139576 | 0.64 | triplet |  | straight | CHANGED |
| 02_SS3-84-Bb_solo | solo | Singer-Songwriter | 84 | 82 / 82 | 58.5 @ +44.119727891110294 | 27.7 @ +44.119727891110294 | 0.47 | triplet |  | straight | CHANGED |

## Summary

- O comp (2582 notes, 2528 written): recall 85%, precision 87%, F1 86%; right 85%, no note, dropped by writer 11%, tick-off 2%, strum-collapsed 2%; 12% of notes sit on an ambiguous truth tick.
- O solo (1180 notes, 911 written): recall 64%, precision 82%, F1 72%; right 64%, no note, dropped by writer 23%, tick-off 14%; 17% of notes sit on an ambiguous truth tick.
- A comp (2582 notes, 4037 written): recall 71%, precision 45%, F1 55%; right 71%, no note, dropped by writer 15%, no note, never produced 9%, tick-off 4%; 12% of notes sit on an ambiguous truth tick.
- A solo (1180 notes, 1107 written): recall 73%, precision 78%, F1 75%; right 73%, no note, never produced 14%, tick-off 12%, no note, dropped by writer 1%; 17% of notes sit on an ambiguous truth tick.
- B comp (2582 notes, 2555 written): recall 73%, precision 74%, F1 74%; right 73%, no note, never produced 18%, no note, dropped by writer 6%, strum-collapsed 1%; 12% of notes sit on an ambiguous truth tick.
- B solo (1180 notes, 851 written): recall 57%, precision 79%, F1 66%; right 57%, no note, dropped by writer 24%, tick-off 11%, no note, never produced 9%; 17% of notes sit on an ambiguous truth tick.
- C comp (2582 notes, 2741 written): recall 75%, precision 71%, F1 73%; right 75%, no note, dropped by writer 14%, no note, never produced 8%, tick-off 1%; 12% of notes sit on an ambiguous truth tick.
- C solo (1180 notes, 943 written): recall 62%, precision 78%, F1 69%; right 62%, no note, dropped by writer 21%, tick-off 12%, no note, never produced 5%; 17% of notes sit on an ambiguous truth tick.
- D comp (2582 notes, 2528 written): recall 78%, precision 80%, F1 79%; right 78%, no note, never produced 11%, no note, dropped by writer 8%, tick-off 2%; 12% of notes sit on an ambiguous truth tick.
- D solo (1180 notes, 904 written): recall 60%, precision 79%, F1 68%; right 60%, no note, dropped by writer 20%, tick-off 12%, no note, never produced 7%; 17% of notes sit on an ambiguous truth tick.

Shares are of all truth notes; the first of the two column groups below counts every note, the second only notes whose truth tick is not a coin flip. Generated by tests/bench/guitarset/errors.ts from the caches; nothing was run through a model.

## Buckets by system and mode (comp: chords + strums; solo: line)

| Group | Truth notes | right % (recall) | precision % | F1 % | no note: never produced % | no note: dropped by writer % | tick-off % | strum-collapsed % | unambiguous share % | right (unamb) % | never (unamb) % | dropped (unamb) % | tick-off (unamb) % | strum-coll. (unamb) % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O comp | 2582 | 85.2 | 87.0 | 86.1 | 0.0 | 11.1 | 2.1 | 1.7 | 87.9 | 87.0 | 0.0 | 11.4 | 1.4 | 0.2 |
| O solo | 1180 | 63.6 | 82.4 | 71.8 | 0.0 | 22.8 | 13.6 | 0.0 | 83.1 | 69.3 | 0.0 | 22.0 | 8.7 | 0.0 |
| A comp | 2582 | 71.0 | 45.4 | 55.4 | 9.2 | 14.8 | 4.1 | 1.0 | 87.9 | 72.2 | 8.5 | 15.5 | 3.7 | 0.1 |
| A solo | 1180 | 72.8 | 77.6 | 75.1 | 14.0 | 0.8 | 12.4 | 0.0 | 83.1 | 79.6 | 12.2 | 0.7 | 7.4 | 0.0 |
| B comp | 2582 | 73.2 | 74.0 | 73.6 | 17.9 | 6.4 | 1.1 | 1.3 | 87.9 | 75.0 | 17.5 | 6.4 | 0.8 | 0.2 |
| B solo | 1180 | 56.9 | 78.8 | 66.1 | 8.6 | 23.6 | 11.0 | 0.0 | 83.1 | 62.2 | 8.1 | 23.0 | 6.7 | 0.0 |
| C comp | 2582 | 75.3 | 70.9 | 73.0 | 8.2 | 13.7 | 1.4 | 1.4 | 87.9 | 76.5 | 7.9 | 14.4 | 1.0 | 0.2 |
| C solo | 1180 | 62.1 | 77.7 | 69.1 | 5.0 | 21.2 | 11.7 | 0.0 | 83.1 | 67.8 | 4.5 | 20.2 | 7.6 | 0.0 |
| D comp | 2582 | 77.8 | 79.5 | 78.7 | 10.6 | 7.9 | 2.2 | 1.5 | 87.9 | 79.6 | 10.1 | 8.4 | 1.6 | 0.2 |
| D solo | 1180 | 60.3 | 78.8 | 68.3 | 6.8 | 20.4 | 12.5 | 0.0 | 83.1 | 66.2 | 6.0 | 19.8 | 8.0 | 0.0 |

bucket `right` equals bench.ts's page % (same offset, same keys) for every clip, system and variant here: the script throws if one differs. Never produced = no note of that pitch with an onset within 60 ms in the source's output (O: impossible, and 0 here).

## Sub-splits

### Bucket 3, tick-off, by kind of disagreement

| Sub-bucket | O comp (% of all notes) | O solo (% of all notes) | A comp (% of all notes) | A solo (% of all notes) | B comp (% of all notes) | B solo (% of all notes) | C comp (% of all notes) | C solo (% of all notes) | D comp (% of all notes) | D solo (% of all notes) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| other | 0.0 (0) | 0.7 (8) | 1.0 (26) | 0.9 (11) | 0.0 (0) | 0.2 (2) | 0.0 (0) | 0.6 (7) | 0.0 (0) | 0.8 (10) |
| swung eighth: written somewhere other than tick 6 or 8 | 0.5 (13) | 1.0 (12) | 0.4 (11) | 0.8 (10) | 0.3 (8) | 0.8 (9) | 0.3 (8) | 0.9 (11) | 0.5 (13) | 1.1 (13) |
| triplet/straight: truth straight, written triplet | 0.1 (3) | 1.9 (22) | 1.8 (46) | 2.5 (30) | 0.2 (4) | 1.5 (18) | 0.0 (0) | 1.8 (21) | 0.3 (7) | 1.5 (18) |
| triplet/straight: truth triplet, written straight | 0.2 (5) | 5.1 (60) | 0.1 (2) | 3.7 (44) | 0.1 (2) | 4.6 (54) | 0.1 (3) | 3.6 (43) | 0.1 (3) | 4.9 (58) |
| ±1 sixteenth | 1.2 (32) | 4.9 (58) | 0.8 (20) | 4.3 (51) | 0.6 (15) | 4.0 (47) | 1.0 (26) | 4.7 (56) | 1.3 (33) | 4.1 (48) |

### Bucket 2, no written note, by stage

| Sub-bucket | O comp (% of all notes) | O solo (% of all notes) | A comp (% of all notes) | A solo (% of all notes) | B comp (% of all notes) | B solo (% of all notes) | C comp (% of all notes) | C solo (% of all notes) | D comp (% of all notes) | D solo (% of all notes) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chord reduction: no strum or attack written there | 2.7 (71) | 0.0 (0) | 1.7 (45) | 0.0 (0) | 1.4 (35) | 0.0 (0) | 2.2 (56) | 0.0 (0) | 2.5 (64) | 0.0 (0) |
| chord reduction: strum written without this pitch | 4.2 (108) | 0.0 (0) | 5.0 (128) | 0.0 (0) | 1.8 (47) | 0.0 (0) | 4.6 (120) | 0.0 (0) | 2.9 (74) | 0.0 (0) |
| dropped after placing (same start and pitch, or range) | 0.0 (0) | 0.4 (5) | 0.0 (0) | 0.5 (6) | 0.0 (0) | 0.7 (8) | 0.0 (0) | 0.4 (5) | 0.0 (0) | 0.4 (5) |
| lost in joinNotes (merged, shadow or lead piece) | 3.1 (80) | 12.0 (142) | 3.6 (92) | 0.0 (0) | 2.7 (70) | 16.5 (195) | 4.8 (124) | 11.9 (140) | 1.8 (47) | 12.0 (142) |
| lost in pickLine (one note a moment) | 0.0 (0) | 4.7 (55) | 0.0 (0) | 0.0 (0) | 0.0 (0) | 2.3 (27) | 0.0 (0) | 4.5 (53) | 0.0 (0) | 4.1 (48) |
| never produced | 0.0 (0) | 0.0 (0) | 9.2 (237) | 14.0 (165) | 17.9 (463) | 8.6 (101) | 8.2 (213) | 5.0 (59) | 10.6 (274) | 6.8 (80) |
| same pitch written 60-250 ms from the onset (outside the match window) | 1.0 (27) | 5.7 (67) | 4.5 (116) | 0.3 (4) | 0.5 (14) | 4.1 (48) | 2.1 (54) | 4.4 (52) | 0.7 (19) | 3.9 (46) |

Bucket 4 (strum-collapsed, comp only) is in the first table; its tick differences are in the histogram.

## By style (main variant)

| Group | Truth notes | right % (recall) | precision % | F1 % | no note: never produced % | no note: dropped by writer % | tick-off % | strum-collapsed % | unambiguous share % | right (unamb) % | never (unamb) % | dropped (unamb) % | tick-off (unamb) % | strum-coll. (unamb) % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O Bossa Nova | 693 | 87.6 | 87.0 | 87.3 | 0.0 | 6.8 | 2.3 | 3.3 | 75.9 | 91.6 | 0.0 | 6.7 | 1.3 | 0.4 |
| O Funk | 924 | 75.1 | 86.3 | 80.3 | 0.0 | 17.1 | 6.5 | 1.3 | 87.0 | 79.5 | 0.0 | 17.7 | 2.6 | 0.2 |
| O Jazz | 667 | 89.2 | 90.3 | 89.7 | 0.0 | 7.5 | 3.1 | 0.1 | 94.5 | 89.8 | 0.0 | 7.5 | 2.7 | 0.0 |
| O Rock | 817 | 72.0 | 88.7 | 79.5 | 0.0 | 22.0 | 5.1 | 0.9 | 82.3 | 76.8 | 0.0 | 21.4 | 1.6 | 0.1 |
| O Singer-Songwriter | 661 | 70.7 | 75.9 | 73.2 | 0.0 | 18.2 | 11.2 | 0.0 | 93.5 | 73.0 | 0.0 | 17.3 | 9.7 | 0.0 |
| A Bossa Nova | 693 | 76.0 | 48.1 | 58.9 | 8.4 | 8.5 | 4.8 | 2.3 | 75.9 | 78.7 | 8.4 | 9.5 | 3.0 | 0.4 |
| A Funk | 924 | 67.1 | 64.2 | 65.6 | 13.9 | 11.3 | 7.0 | 0.8 | 87.0 | 70.5 | 12.9 | 11.6 | 5.0 | 0.0 |
| A Jazz | 667 | 72.3 | 70.9 | 71.6 | 9.3 | 15.3 | 3.1 | 0.0 | 94.5 | 72.2 | 9.0 | 15.9 | 2.9 | 0.0 |
| A Rock | 817 | 69.6 | 52.0 | 59.5 | 14.6 | 8.6 | 6.7 | 0.5 | 82.3 | 75.3 | 11.6 | 9.4 | 3.7 | 0.0 |
| A Singer-Songwriter | 661 | 74.6 | 37.7 | 50.1 | 5.3 | 8.5 | 11.6 | 0.0 | 93.5 | 77.2 | 5.0 | 8.6 | 9.2 | 0.0 |
| B Bossa Nova | 693 | 73.9 | 70.5 | 72.2 | 16.7 | 4.8 | 1.9 | 2.7 | 75.9 | 76.8 | 17.1 | 4.9 | 0.8 | 0.4 |
| B Funk | 924 | 64.6 | 76.6 | 70.1 | 15.5 | 14.8 | 4.0 | 1.1 | 87.0 | 68.3 | 14.7 | 15.2 | 1.5 | 0.4 |
| B Jazz | 667 | 77.7 | 78.8 | 78.2 | 15.6 | 4.5 | 2.2 | 0.0 | 94.5 | 78.6 | 15.4 | 4.1 | 1.9 | 0.0 |
| B Rock | 817 | 60.6 | 77.1 | 67.9 | 19.7 | 15.1 | 4.2 | 0.5 | 82.3 | 65.3 | 20.5 | 13.2 | 0.9 | 0.0 |
| B Singer-Songwriter | 661 | 66.6 | 73.1 | 69.7 | 6.1 | 18.3 | 9.1 | 0.0 | 93.5 | 68.9 | 5.3 | 17.5 | 8.3 | 0.0 |
| C Bossa Nova | 693 | 76.6 | 66.3 | 71.1 | 9.2 | 7.9 | 3.2 | 3.0 | 75.9 | 79.8 | 9.5 | 8.2 | 2.1 | 0.4 |
| C Funk | 924 | 71.0 | 66.5 | 68.7 | 6.7 | 15.6 | 5.6 | 1.1 | 87.0 | 74.5 | 6.2 | 16.4 | 2.6 | 0.2 |
| C Jazz | 667 | 76.9 | 81.6 | 79.2 | 6.0 | 14.7 | 2.4 | 0.0 | 94.5 | 76.7 | 6.0 | 15.4 | 1.9 | 0.0 |
| C Rock | 817 | 63.2 | 80.2 | 70.7 | 9.7 | 22.8 | 3.9 | 0.5 | 82.3 | 67.6 | 9.5 | 21.9 | 1.0 | 0.0 |
| C Singer-Songwriter | 661 | 69.6 | 73.7 | 71.6 | 4.1 | 18.3 | 8.0 | 0.0 | 93.5 | 72.0 | 3.4 | 17.2 | 7.4 | 0.0 |
| D Bossa Nova | 693 | 82.1 | 76.3 | 79.1 | 8.9 | 3.6 | 2.0 | 3.3 | 75.9 | 86.5 | 8.6 | 3.8 | 0.8 | 0.4 |
| D Funk | 924 | 67.6 | 78.2 | 72.5 | 11.6 | 13.1 | 6.7 | 1.0 | 87.0 | 72.1 | 10.6 | 13.7 | 3.4 | 0.2 |
| D Jazz | 667 | 81.1 | 86.4 | 83.7 | 9.0 | 6.6 | 3.3 | 0.0 | 94.5 | 81.7 | 8.9 | 6.7 | 2.7 | 0.0 |
| D Rock | 817 | 66.1 | 82.3 | 73.3 | 11.1 | 18.2 | 3.9 | 0.6 | 82.3 | 70.5 | 10.9 | 17.7 | 0.9 | 0.0 |
| D Singer-Songwriter | 661 | 67.6 | 73.9 | 70.6 | 5.1 | 16.0 | 11.0 | 0.2 | 93.5 | 70.1 | 4.9 | 15.2 | 9.7 | 0.2 |

## Per clip

| Clip | Src | Truth notes | bench page % | right % | precision % | never % | dropped % | tick-off % | strum-coll. % | Offset (beats) | Grid kind chosen | Per-beat subdivision share (beats with a note) | Tempo, meter written vs truth | Truth grid applied |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | O | 133 | 87.2 | 87.2 | 90.6 | 0.0 | 11.3 | 0.8 | 0.8 | 0 | simple | eighths 67, none 28, sixteenths 5 | 129 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | A | 133 | 75.9 | 75.9 | 34.5 | 6.8 | 14.3 | 2.3 | 0.8 | 0 | simple | eighths 56, none 24, sixteenths 13, triplets 4, sextuplets 2 | 129 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | B | 133 | 80.5 | 80.5 | 81.1 | 10.5 | 7.5 | 0.8 | 0.8 | 0 | simple | eighths 66, none 34 | 129 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | C | 133 | 80.5 | 80.5 | 84.9 | 7.5 | 10.5 | 0.8 | 0.8 | 0 | simple | eighths 73, none 27 | 128 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | D | 133 | 81.2 | 81.2 | 83.1 | 11.3 | 4.5 | 2.3 | 0.8 | 0 | simple | eighths 73, none 27 | 129 4/4 vs 129 4/4 | yes |
| 01_BN2-131-B_comp | O | 205 | 91.2 | 91.2 | 89.0 | 0.0 | 3.4 | 1.0 | 4.4 | 0 | simple | none 49, eighths 41, sextuplets 7, triplets 2 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | A | 205 | 81.5 | 81.5 | 51.7 | 6.3 | 5.9 | 3.4 | 2.9 | 0 | simple | none 40, eighths 40, sixteenths 13, sextuplets 6, triplets 2 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | B | 205 | 78.5 | 78.5 | 65.4 | 15.1 | 2.4 | 0.5 | 3.4 | 0 | simple | eighths 58, none 39, sixteenths 3 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | C | 205 | 77.1 | 77.1 | 52.0 | 9.3 | 5.4 | 4.4 | 3.9 | 0 | simple | eighths 69, none 31 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | D | 205 | 87.8 | 87.8 | 76.6 | 5.9 | 1.0 | 1.0 | 4.4 | 0 | simple | none 54, eighths 37, sixteenths 7, sextuplets 2 | 131 4/4 vs 131 4/4 | yes |
| 02_BN3-154-E_comp | O | 243 | 86.4 | 86.4 | 81.7 | 0.0 | 6.6 | 1.6 | 5.3 | 0 | simple | eighths 56, none 36, triplets 6, sixteenths 2 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | A | 243 | 67.5 | 67.5 | 44.3 | 10.7 | 11.5 | 6.6 | 3.7 | 0 | simple | eighths 41, sixteenths 31, none 28 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | B | 243 | 65.8 | 65.8 | 64.0 | 25.9 | 2.1 | 1.6 | 4.5 | 0 | simple | none 53, eighths 45, sixteenths 3 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | C | 243 | 71.2 | 71.2 | 65.3 | 11.9 | 9.9 | 2.1 | 4.9 | 0 | simple | eighths 57, none 37, sixteenths 6 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | D | 243 | 77.8 | 77.8 | 67.7 | 11.5 | 4.1 | 1.2 | 5.3 | 0 | simple | eighths 55, none 34, sixteenths 6, triplets 2, sextuplets 2 | 154 4/4 vs 154 4/4 | yes |
| 03_Funk1-114-Ab_comp | O | 174 | 81.6 | 81.6 | 82.6 | 0.0 | 8.6 | 8.0 | 1.7 | 0 | simple | eighths 68, none 28, sixteenths 5 | 113 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | A | 174 | 70.1 | 70.1 | 57.5 | 14.9 | 13.2 | 1.1 | 0.6 | 0 | simple | eighths 44, none 28, sixteenths 26, triplets 2 | 113 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | B | 174 | 66.1 | 66.1 | 76.7 | 26.4 | 5.2 | 1.7 | 0.6 | 0 | simple | eighths 53, none 37, sixteenths 10 | 114 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | C | 174 | 78.2 | 78.2 | 58.9 | 4.6 | 11.5 | 5.2 | 0.6 | 0 | simple | eighths 72, none 26, sixteenths 2 | 114 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | D | 174 | 75.3 | 75.3 | 73.2 | 13.8 | 3.4 | 6.9 | 0.6 | 0 | simple | eighths 62, none 38 | 113 4/4 vs 114 4/4 | yes |
| 04_Funk3-98-A_comp | O | 404 | 81.2 | 81.2 | 88.9 | 0.0 | 14.9 | 1.7 | 2.2 | 0 | simple | sixteenths 47, eighths 37, none 8, sextuplets 6, triplets 2 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | A | 404 | 59.9 | 59.9 | 55.0 | 12.9 | 19.1 | 6.7 | 1.5 | 0 | simple | sixteenths 69, eighths 16, sextuplets 9, none 5, triplets 2 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | B | 404 | 71.5 | 71.5 | 73.4 | 13.9 | 10.9 | 1.5 | 2.2 | 0 | simple | eighths 42, sixteenths 35, none 23 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | C | 404 | 76.5 | 76.5 | 65.2 | 7.7 | 13.6 | 0.0 | 2.2 | 0 | simple | sixteenths 69, eighths 30, none 2 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | D | 404 | 71.3 | 71.3 | 80.0 | 12.1 | 11.4 | 3.2 | 2.0 | 0 | simple | eighths 42, sixteenths 37, triplets 10, none 10, sextuplets 2 | 98 4/4 vs 98 4/4 | yes |
| 05_Jazz1-130-D_comp | O | 141 | 92.9 | 92.9 | 97.8 | 0.0 | 7.1 | 0.0 | 0.0 | 0 | swung + swing mark | swung eighths 55, none 45 | 130 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | A | 141 | 84.4 | 84.4 | 76.3 | 3.5 | 9.9 | 2.1 | 0.0 | 0 | simple | eighths 49, none 31, sixteenths 9, triplets 9, sextuplets 3 | 131 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | B | 141 | 78.0 | 78.0 | 85.9 | 19.1 | 2.8 | 0.0 | 0.0 | 0 | swung + swing mark | swung eighths 58, none 42 | 130 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | C | 141 | 86.5 | 86.5 | 79.7 | 3.5 | 8.5 | 1.4 | 0.0 | 0 | simple | eighths 53, none 26, sixteenths 18, triplets 3 | 130 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | D | 141 | 87.9 | 87.9 | 99.2 | 5.0 | 7.1 | 0.0 | 0.0 | 0 | swung + swing mark | none 50, swung eighths 50 | 130 4/4 vs 130 4/4 | yes |
| 00_Jazz2-187-F#_comp | O | 242 | 90.5 | 90.5 | 81.1 | 0.0 | 4.5 | 4.5 | 0.4 | 0 | simple | none 71, eighths 24, sixteenths 5 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | A | 242 | 57.0 | 57.0 | 55.4 | 17.4 | 20.2 | 5.4 | 0.0 | 0 | simple | none 53, eighths 33, sixteenths 12, triplets 2 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | B | 242 | 67.8 | 67.8 | 75.2 | 24.4 | 3.7 | 4.1 | 0.0 | 0 | simple | none 68, eighths 30, sixteenths 3 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | C | 242 | 67.8 | 67.8 | 84.1 | 12.0 | 16.5 | 3.7 | 0.0 | 0 | simple | none 72, eighths 25, sixteenths 4 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | D | 242 | 75.2 | 75.2 | 75.8 | 15.7 | 4.5 | 4.5 | 0.0 | 0 | simple | none 70, eighths 25, sixteenths 5 | 187 4/4 vs 187 4/4 | yes |
| 01_Jazz3-150-C_comp | O | 145 | 78.6 | 78.6 | 94.2 | 0.0 | 16.6 | 4.8 | 0.0 | 0 | simple | none 84, eighths 13, sixteenths 3 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | A | 145 | 66.2 | 66.2 | 70.6 | 7.6 | 26.2 | 0.0 | 0.0 | 0 | simple | none 61, eighths 25, sixteenths 13, triplets 2 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | B | 145 | 86.2 | 86.2 | 67.6 | 9.0 | 4.8 | 0.0 | 0.0 | 0 | swung + swing mark | none 80, swung eighths 20 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | C | 145 | 66.2 | 66.2 | 67.1 | 3.4 | 30.3 | 0.0 | 0.0 | 0 | simple | eighths 67, none 32, sixteenths 2 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | D | 145 | 74.5 | 74.5 | 85.0 | 9.0 | 13.1 | 3.4 | 0.0 | 0 | simple | none 84, sixteenths 8, eighths 8 | 150 4/4 vs 150 4/4 | yes |
| 02_Rock2-85-F_comp | O | 270 | 79.3 | 79.3 | 96.0 | 0.0 | 20.7 | 0.0 | 0.0 | 0 | simple | none 49, eighths 40, sixteenths 7, triplets 4 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | A | 270 | 77.0 | 77.0 | 44.5 | 8.1 | 13.0 | 1.9 | 0.0 | 0 | simple | eighths 32, none 27, sextuplets 17, sixteenths 15, triplets 10 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | B | 270 | 56.3 | 56.3 | 86.9 | 33.7 | 9.6 | 0.4 | 0.0 | 0 | simple | none 52, eighths 40, sixteenths 8 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | C | 270 | 62.2 | 62.2 | 86.2 | 16.7 | 21.1 | 0.0 | 0.0 | 0 | simple | eighths 55, none 39, sixteenths 4, triplets 2 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | D | 270 | 69.6 | 69.6 | 84.7 | 13.0 | 17.4 | 0.0 | 0.0 | 0 | simple | none 55, eighths 38, sixteenths 7 | 85 4/4 vs 85 4/4 | yes |
| 03_Rock3-117-Bb_comp | O | 241 | 81.7 | 81.7 | 86.8 | 0.0 | 12.9 | 2.5 | 2.9 | 0 | simple | eighths 48, none 43, sixteenths 7, sextuplets 3 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | A | 241 | 72.6 | 72.6 | 49.4 | 8.3 | 13.7 | 3.7 | 1.7 | 0 | simple | eighths 53, none 39, sixteenths 6, sextuplets 2 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | B | 241 | 77.2 | 77.2 | 72.7 | 15.4 | 5.0 | 0.8 | 1.7 | 0 | simple | none 63, eighths 31, sixteenths 6 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | C | 241 | 74.7 | 74.7 | 79.6 | 7.5 | 15.8 | 0.4 | 1.7 | 0 | simple | eighths 48, none 48, sixteenths 5 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | D | 241 | 75.5 | 75.5 | 83.1 | 12.0 | 8.3 | 2.1 | 2.1 | 0 | simple | none 54, eighths 43, sixteenths 2, sextuplets 2 | 117 4/4 vs 117 4/4 | yes |
| 04_SS1-100-C#_comp | O | 162 | 84.6 | 84.6 | 97.9 | 0.0 | 14.8 | 0.6 | 0.0 | 0 | simple | sixteenths 62, eighths 23, none 13, sextuplets 2 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | A | 162 | 75.9 | 75.9 | 24.7 | 2.5 | 11.1 | 10.5 | 0.0 | 0 | simple | sixteenths 62, eighths 15, none 13, sextuplets 6, triplets 4 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | B | 162 | 72.2 | 72.2 | 92.9 | 11.1 | 16.0 | 0.6 | 0.0 | 0 | simple | sixteenths 87, eighths 6, none 4, sextuplets 2 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | C | 162 | 80.9 | 80.9 | 88.5 | 6.2 | 12.3 | 0.6 | 0.0 | 0 | simple | sixteenths 83, none 9, eighths 6, triplets 2 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | D | 162 | 81.5 | 81.5 | 93.6 | 8.0 | 8.6 | 1.2 | 0.6 | 0 | simple | sixteenths 65, eighths 20, none 13, triplets 2 | 100 4/4 vs 100 4/4 | yes |
| 05_SS2-107-Ab_comp | O | 222 | 92.3 | 92.3 | 74.0 | 0.0 | 7.7 | 0.0 | 0.0 | 0 | simple | eighths 90, none 8, sixteenths 2 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | A | 222 | 79.7 | 79.7 | 32.8 | 3.2 | 15.8 | 1.4 | 0.0 | 0 | simple | eighths 66, sixteenths 22, none 6, triplets 5, sextuplets 2 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | B | 222 | 92.3 | 92.3 | 69.5 | 3.6 | 4.1 | 0.0 | 0.0 | 0 | simple | eighths 80, none 20 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | C | 222 | 89.6 | 89.6 | 70.8 | 1.8 | 8.6 | 0.0 | 0.0 | 0 | simple | eighths 78, sixteenths 16, none 6 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | D | 222 | 89.2 | 89.2 | 73.1 | 5.0 | 5.9 | 0.0 | 0.0 | 0 | simple | eighths 88, none 10, sixteenths 2 | 107 4/4 vs 107 4/4 | yes |
| 03_BN1-147-Gb_solo | O | 64 | 82.8 | 82.8 | 96.4 | 0.0 | 14.1 | 3.1 | 0.0 | 0 | simple | eighths 76, none 24 | 147 4/4 vs 147 4/4 | yes |
| 03_BN1-147-Gb_solo | A | 64 | 82.8 | 82.8 | 88.3 | 12.5 | 0.0 | 4.7 | 0.0 | 0 | simple | eighths 71, none 24, sixteenths 5 | 147 4/4 vs 147 4/4 | yes |
| 03_BN1-147-Gb_solo | B | 64 | 82.8 | 82.8 | 91.4 | 4.7 | 9.4 | 3.1 | 0.0 | 0 | simple | eighths 78, none 23 | 147 4/4 vs 147 4/4 | yes |
| 03_BN1-147-Gb_solo | C | 64 | 82.8 | 82.8 | 91.4 | 4.7 | 9.4 | 3.1 | 0.0 | 0 | simple | eighths 79, none 21 | 147 4/4 vs 147 4/4 | yes |
| 03_BN1-147-Gb_solo | D | 64 | 79.7 | 79.7 | 91.1 | 7.8 | 9.4 | 3.1 | 0.0 | 0 | simple | eighths 77, none 23 | 147 4/4 vs 147 4/4 | yes |
| 04_BN2-166-Ab_solo | O | 48 | 85.4 | 85.4 | 85.4 | 0.0 | 0.0 | 14.6 | 0.0 | 0 | simple | eighths 57, none 38, sixteenths 5 | 166 4/4 vs 166 4/4 | yes |
| 04_BN2-166-Ab_solo | A | 48 | 87.5 | 87.5 | 84.0 | 4.2 | 0.0 | 8.3 | 0.0 | 0 | simple | eighths 52, none 36, sixteenths 10, triplets 2 | 166 4/4 vs 166 4/4 | yes |
| 04_BN2-166-Ab_solo | B | 48 | 64.6 | 64.6 | 77.5 | 10.4 | 14.6 | 10.4 | 0.0 | 0 | simple | eighths 50, none 41, sixteenths 6, triplets 3 | 166 4/4 vs 166 4/4 | yes |
| 04_BN2-166-Ab_solo | C | 48 | 83.3 | 83.3 | 83.3 | 6.3 | 0.0 | 10.4 | 0.0 | 0 | simple | eighths 54, none 37, sixteenths 7, triplets 2 | 166 4/4 vs 166 4/4 | yes |
| 04_BN2-166-Ab_solo | D | 48 | 85.4 | 85.4 | 89.1 | 4.2 | 2.1 | 8.3 | 0.0 | 0 | simple | eighths 53, none 35, sixteenths 13 | 166 4/4 vs 166 4/4 | yes |
| 05_Funk1-97-C_solo | O | 58 | 63.8 | 63.8 | 67.3 | 0.0 | 5.2 | 31.0 | 0.0 | 0 | simple | sixteenths 35, eighths 30, sextuplets 15, triplets 10, none 10 | 97 4/4 vs 97 4/4 | yes |
| 05_Funk1-97-C_solo | A | 58 | 63.8 | 63.8 | 69.8 | 10.3 | 0.0 | 25.9 | 0.0 | 0 | simple | sixteenths 47, triplets 26, eighths 11, none 11, sextuplets 5 | 97 4/4 vs 97 4/4 | yes |
| 05_Funk1-97-C_solo | B | 58 | 58.6 | 58.6 | 69.4 | 6.9 | 10.3 | 24.1 | 0.0 | 0 | simple | sixteenths 38, eighths 24, none 24, triplets 14 | 97 4/4 vs 97 4/4 | yes |
| 05_Funk1-97-C_solo | C | 58 | 65.5 | 65.5 | 64.4 | 5.2 | 5.2 | 24.1 | 0.0 | 0 | simple | sixteenths 46, eighths 29, triplets 13, none 13 | 97 4/4 vs 97 4/4 | yes |
| 05_Funk1-97-C_solo | D | 58 | 62.1 | 62.1 | 65.5 | 5.2 | 1.7 | 31.0 | 0.0 | 0 | simple | sixteenths 40, eighths 20, none 15, triplets 15, sextuplets 10 | 97 4/4 vs 97 4/4 | yes |
| 00_Funk2-108-Eb_solo | O | 121 | 56.2 | 56.2 | 84.0 | 0.0 | 33.1 | 10.7 | 0.0 | 0 | simple | eighths 54, none 22, sixteenths 14, sextuplets 6, triplets 4 | 108 4/4 vs 108 4/4 | yes |
| 00_Funk2-108-Eb_solo | A | 121 | 64.5 | 64.5 | 77.2 | 19.0 | 3.3 | 13.2 | 0.0 | 0 | simple | eighths 54, sixteenths 18, none 18, sextuplets 5, triplets 5 | 108 4/4 vs 108 4/4 | yes |
| 00_Funk2-108-Eb_solo | B | 121 | 52.1 | 52.1 | 81.8 | 13.2 | 25.6 | 9.1 | 0.0 | 0 | simple | eighths 53, none 26, sixteenths 15, sextuplets 4, triplets 2 | 108 4/4 vs 108 4/4 | yes |
| 00_Funk2-108-Eb_solo | C | 121 | 52.9 | 52.9 | 71.1 | 5.0 | 28.1 | 14.0 | 0.0 | 0 | simple | eighths 58, none 20, sixteenths 12, sextuplets 10 | 108 4/4 vs 108 4/4 | yes |
| 00_Funk2-108-Eb_solo | D | 121 | 52.1 | 52.1 | 79.7 | 12.4 | 26.4 | 9.1 | 0.0 | 0 | simple | eighths 58, none 22, sixteenths 12, sextuplets 6, triplets 2 | 108 4/4 vs 108 4/4 | yes |
| 01_Funk3-112-C#_solo | O | 167 | 71.3 | 71.3 | 93.7 | 0.0 | 24.0 | 4.8 | 0.0 | 0 | simple | sixteenths 54, eighths 25, none 19, triplets 2 | 112 4/4 vs 112 4/4 | yes |
| 01_Funk3-112-C#_solo | A | 167 | 84.4 | 84.4 | 88.1 | 12.6 | 0.0 | 3.0 | 0.0 | 0 | simple | sixteenths 57, eighths 30, none 11, triplets 2 | 112 4/4 vs 112 4/4 | yes |
| 01_Funk3-112-C#_solo | B | 167 | 57.5 | 57.5 | 88.1 | 12.6 | 28.1 | 1.8 | 0.0 | 0 | simple | sixteenths 60, eighths 23, none 15, triplets 2 | 112 4/4 vs 112 4/4 | yes |
| 01_Funk3-112-C#_solo | C | 167 | 65.3 | 65.3 | 82.0 | 8.4 | 19.2 | 7.2 | 0.0 | 0 | simple | sixteenths 51, eighths 30, none 12, triplets 7 | 112 4/4 vs 112 4/4 | yes |
| 01_Funk3-112-C#_solo | D | 167 | 64.1 | 64.1 | 84.9 | 9.6 | 21.6 | 4.8 | 0.0 | 0 | simple | sixteenths 55, eighths 28, none 12, triplets 5 | 112 4/4 vs 112 4/4 | yes |
| 02_Jazz1-200-B_solo | O | 42 | 90.5 | 90.5 | 95.0 | 0.0 | 4.8 | 4.8 | 0.0 | 0 | simple | none 89, eighths 8, triplets 3 | 199 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | A | 42 | 90.5 | 90.5 | 86.4 | 4.8 | 0.0 | 4.8 | 0.0 | 0 | simple | none 85, eighths 15 | 200 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | B | 42 | 73.8 | 73.8 | 91.2 | 9.5 | 11.9 | 4.8 | 0.0 | 0 | simple | none 94, eighths 6 | 201 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | C | 42 | 90.5 | 90.5 | 86.4 | 0.0 | 0.0 | 9.5 | 0.0 | 0 | simple | none 85, eighths 10, sixteenths 5 | 200 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | D | 42 | 85.7 | 85.7 | 90.0 | 2.4 | 4.8 | 7.1 | 0.0 | 0 | simple | none 89, eighths 11 | 199 4/4 vs 200 4/4 | yes |
| 03_Jazz3-137-Eb_solo | O | 97 | 95.9 | 95.9 | 98.9 | 0.0 | 3.1 | 1.0 | 0.0 | 0 | swung + swing mark | swung eighths 86, triplets 9, none 5 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | A | 97 | 93.8 | 93.8 | 95.8 | 2.1 | 1.0 | 3.1 | 0.0 | 0 | swung + swing mark | swung eighths 85, none 7, triplets 7, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | B | 97 | 90.7 | 90.7 | 95.7 | 1.0 | 5.2 | 3.1 | 0.0 | 0 | swung + swing mark | swung eighths 86, triplets 7, none 5, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | C | 97 | 95.9 | 95.9 | 98.9 | 1.0 | 2.1 | 1.0 | 0.0 | 0 | swung + swing mark | swung eighths 84, triplets 9, none 5, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | D | 97 | 93.8 | 93.8 | 96.8 | 1.0 | 2.1 | 3.1 | 0.0 | 0 | swung + swing mark | swung eighths 86, triplets 7, none 5, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 04_Rock1-90-C#_solo | O | 74 | 86.5 | 86.5 | 91.4 | 0.0 | 5.4 | 8.1 | 0.0 | 0 | simple | eighths 76, sixteenths 18, triplets 3, none 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | A | 74 | 82.4 | 82.4 | 76.3 | 6.8 | 1.4 | 9.5 | 0.0 | 0 | simple | eighths 66, sixteenths 26, triplets 3, sextuplets 3, none 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | B | 74 | 70.3 | 70.3 | 81.3 | 9.5 | 12.2 | 8.1 | 0.0 | 0 | simple | eighths 74, sixteenths 18, none 6, triplets 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | C | 74 | 78.4 | 78.4 | 81.7 | 4.1 | 10.8 | 6.8 | 0.0 | 0 | simple | eighths 74, sixteenths 18, none 6, triplets 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | D | 74 | 78.4 | 78.4 | 82.9 | 9.5 | 5.4 | 6.8 | 0.0 | 0 | simple | eighths 66, sixteenths 23, none 9, triplets 3 | 90 4/4 vs 90 4/4 | yes |
| 05_Rock2-142-D_solo | O | 86 | 73.3 | 73.3 | 82.9 | 0.0 | 11.6 | 15.1 | 0.0 | 0 | simple | eighths 84, none 14, sixteenths 2 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | A | 86 | 79.1 | 79.1 | 76.4 | 5.8 | 1.2 | 14.0 | 0.0 | 0 | simple | eighths 78, none 13, sixteenths 9 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | B | 86 | 69.8 | 69.8 | 80.0 | 8.1 | 10.5 | 11.6 | 0.0 | 0 | simple | eighths 81, none 13, sixteenths 6 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | C | 86 | 76.7 | 76.7 | 79.5 | 1.2 | 9.3 | 12.8 | 0.0 | 0 | simple | eighths 80, sixteenths 10, none 10 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | D | 86 | 73.3 | 73.3 | 80.8 | 7.0 | 9.3 | 10.5 | 0.0 | 0 | simple | eighths 79, none 15, sixteenths 6 | 142 4/4 vs 142 4/4 | yes |
| 00_Rock3-148-C_solo | O | 146 | 34.2 | 34.2 | 74.6 | 0.0 | 54.1 | 11.6 | 0.0 | 0 | simple | eighths 57, none 33, sixteenths 6, triplets 4 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | A | 146 | 39.0 | 39.0 | 54.8 | 45.9 | 0.0 | 15.1 | 0.0 | 0 | simple | eighths 46, none 31, triplets 11, sixteenths 8, sextuplets 3 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | B | 146 | 30.8 | 30.8 | 62.5 | 13.0 | 45.9 | 10.3 | 0.0 | 0 | simple | eighths 57, none 26, triplets 11, sixteenths 7 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | C | 146 | 30.1 | 30.1 | 64.7 | 8.2 | 51.4 | 10.3 | 0.0 | 0 | simple | eighths 55, none 32, sixteenths 9, triplets 4 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | D | 146 | 33.6 | 33.6 | 73.1 | 9.6 | 47.9 | 8.9 | 0.0 | 0 | simple | eighths 63, none 29, sixteenths 6, triplets 2 | 148 4/4 vs 148 4/4 | yes |
| 01_SS2-88-F_solo | O | 154 | 35.1 | 35.1 | 54.0 | 0.0 | 35.1 | 29.9 | 0.0 | 0 | simple | sixteenths 38, eighths 23, none 21, triplets 19 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | A | 154 | 64.3 | 64.3 | 64.7 | 8.4 | 1.9 | 25.3 | 0.0 | 0 | simple | triplets 34, sixteenths 30, none 18, eighths 10, sextuplets 8 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | B | 154 | 31.8 | 31.8 | 56.3 | 5.8 | 39.0 | 23.4 | 0.0 | 0 | simple | sixteenths 36, none 23, eighths 20, triplets 20 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | C | 154 | 35.7 | 35.7 | 56.7 | 6.5 | 37.7 | 20.1 | 0.0 | 0 | simple | sixteenths 26, none 24, eighths 22, triplets 22, sextuplets 6 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | D | 154 | 30.5 | 30.5 | 50.5 | 5.2 | 36.4 | 27.9 | 0.0 | 0 | simple | sixteenths 38, eighths 21, triplets 19, none 17, sextuplets 4 | 88 4/4 vs 88 4/4 | yes |
| 02_SS3-84-Bb_solo | O | 123 | 57.7 | 57.7 | 72.4 | 0.0 | 20.3 | 22.0 | 0.0 | 0 | simple | triplets 36, sixteenths 25, eighths 23, none 16 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | A | 123 | 76.4 | 76.4 | 79.7 | 8.9 | 0.0 | 14.6 | 0.0 | 0 | simple | triplets 56, none 15, sixteenths 15, eighths 15 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | B | 123 | 56.1 | 56.1 | 73.4 | 4.1 | 21.1 | 18.7 | 0.0 | 0 | simple | triplets 36, sixteenths 26, none 19, eighths 19 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | C | 123 | 61.0 | 61.0 | 76.5 | 2.4 | 19.5 | 17.1 | 0.0 | 0 | simple | triplets 45, sixteenths 20, eighths 20, none 16 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | D | 123 | 56.9 | 56.9 | 70.0 | 1.6 | 18.7 | 22.8 | 0.0 | 0 | simple | triplets 36, sixteenths 27, eighths 20, none 18 | 84 4/4 vs 84 4/4 | yes |

bench page % and right % are equal by construction (checked). Subdivision share is over the beats that hold a note in the pulse's own reading (`readings`/`choose`, recomputed as findRhythm does; tempo, meter and swing were checked equal to the score's).

## Tick differences (written − truth, in sixteenths; 1 sixteenth = 3 ticks)

| Difference | O comp tick-off | O comp strum-collapsed | O solo tick-off | A comp tick-off | A comp strum-collapsed | A solo tick-off | B comp tick-off | B comp strum-collapsed | B solo tick-off | C comp tick-off | C comp strum-collapsed | C solo tick-off | D comp tick-off | D comp strum-collapsed | D solo tick-off |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| -4 ticks (not a sixteenth) | 0 | 0 | 1 | 0 | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 1 | 0 | 0 | 1 |
| -1 sixteenths | 6 | 28 | 33 | 9 | 20 | 31 | 6 | 23 | 29 | 16 | 32 | 39 | 8 | 28 | 28 |
| -2 ticks (not a sixteenth) | 3 | 0 | 9 | 17 | 0 | 14 | 2 | 0 | 6 | 2 | 0 | 7 | 4 | 0 | 8 |
| -1 ticks (not a sixteenth) | 1 | 0 | 16 | 9 | 0 | 18 | 1 | 0 | 12 | 0 | 0 | 12 | 0 | 0 | 11 |
| +1 ticks (not a sixteenth) | 14 | 0 | 36 | 37 | 0 | 29 | 11 | 0 | 32 | 8 | 0 | 30 | 14 | 0 | 39 |
| +2 ticks (not a sixteenth) | 3 | 0 | 39 | 22 | 0 | 31 | 0 | 0 | 30 | 1 | 0 | 31 | 5 | 0 | 38 |
| +1 sixteenths | 26 | 14 | 25 | 11 | 7 | 20 | 9 | 10 | 18 | 10 | 3 | 17 | 25 | 10 | 20 |
| +4 ticks (not a sixteenth) | 0 | 1 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 2 |

Counts of notes. Differences are written tick (after the whole-beat offset) minus the truth tick the note was assigned; a bar boundary does not matter here.

## Written notes with no truth note (extras)

| Kind | O comp | O solo | A comp | A solo | B comp | B solo | C comp | C solo | D comp | D solo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| double (same pitch written twice) | 1 | 0 | 16 | 2 | 1 | 0 | 2 | 1 | 1 | 0 |
| model's spurious note (no truth) | 0 | 0 | 429 | 53 | 0 | 0 | 0 | 0 | 0 | 0 |
| octave error | 136 | 0 | 475 | 0 | 240 | 0 | 195 | 0 | 172 | 0 |
| re-attack of a ringing note | 41 | 0 | 924 | 19 | 124 | 8 | 82 | 3 | 90 | 4 |
| semitone/tone error | 18 | 0 | 59 | 28 | 75 | 18 | 61 | 22 | 39 | 9 |
| writer-added (chord fill / unmatched) | 36 | 0 | 170 | 0 | 197 | 24 | 386 | 46 | 122 | 32 |

Totals written per group for scale: O comp 2528, O solo 911, A comp 4037, A solo 1107, B comp 2590, B solo 851, C comp 2741, C solo 943, D comp 2528, D solo 904.

## Player against the click

Offset = a truth note's onset minus the time of the truth tick it was assigned, in ms (positive = played late), over all truth notes. The writer's right share with the notes shifted by minus each clip's median (truth beats and truth ticks unchanged) is `before → after` (mean over clips, `right` = bench page %).

| Group | Notes | Median ms | IQR ms (Q1 to Q3) | IQR width |
| --- | --- | --- | --- | --- |
| all | 3762 | 13.0 | -5.7 to 30.8 | 36.6 |
| comp | 2582 | 12.9 | -4.0 to 30.1 | 34.2 |
| solo | 1180 | 13.4 | -10.0 to 33.1 | 43.1 |
| Bossa Nova | 693 | 18.7 | 0.2 to 32.4 | 32.1 |
| Funk | 924 | 12.4 | -4.6 to 31.5 | 36.1 |
| Jazz | 667 | -2.1 | -19.1 to 11.7 | 30.7 |
| Rock | 817 | 20.7 | 2.7 to 35.8 | 33.1 |
| Singer-Songwriter | 661 | 15.7 | -1.9 to 36.6 | 38.5 |

| Group | O right % shifted | A right % shifted | truth notes changing tick after minus-median |
| --- | --- | --- | --- |
| all | 77.5 → 79.4 | 74.0 → 73.8 | 133 of 3762 (3.5%) |
| comp | 85.6 → 86.4 | 72.3 → 69.8 | 67 of 2582 (2.6%) |
| solo | 69.4 → 72.5 | 75.7 → 77.9 | 66 of 1180 (5.6%) |

| Clip | Notes | Median ms | IQR ms | IQR width | Notes changing tick | O right shifted | A right shifted |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | 133 | 23.6 | 10.1 to 38.4 | 28.3 | 2 | 87.2 → 86.5 | 75.9 → 66.2 |
| 01_BN2-131-B_comp | 205 | 12.9 | -5.3 to 28.6 | 33.9 | 13 | 91.2 → 86.3 | 81.5 → 70.7 |
| 02_BN3-154-E_comp | 243 | 22.7 | 7.2 to 33.5 | 26.3 | 21 | 86.4 → 86.0 | 67.5 → 66.3 |
| 03_Funk1-114-Ab_comp | 174 | 20.3 | 5.6 to 33.2 | 27.6 | 7 | 81.6 → 86.2 | 70.1 → 64.4 |
| 04_Funk3-98-A_comp | 404 | 12.1 | -3.0 to 34.2 | 37.1 | 14 | 81.2 → 83.2 | 59.9 → 62.1 |
| 05_Jazz1-130-D_comp | 141 | -19.1 | -36.5 to -0.9 | 35.6 | 0 | 92.9 → 92.9 | 84.4 → 76.6 |
| 00_Jazz2-187-F#_comp | 242 | -6.6 | -18.9 to 8.5 | 27.4 | 1 | 90.5 → 93.8 | 57.0 → 60.7 |
| 01_Jazz3-150-C_comp | 145 | 6.4 | -3.8 to 19.0 | 22.9 | 0 | 78.6 → 80.7 | 66.2 → 66.2 |
| 02_Rock2-85-F_comp | 270 | 23.6 | 9.0 to 36.7 | 27.7 | 0 | 79.3 → 81.1 | 77.0 → 74.1 |
| 03_Rock3-117-Bb_comp | 241 | 27.9 | 14.1 to 40.1 | 26.1 | 8 | 81.7 → 83.8 | 72.6 → 74.3 |
| 04_SS1-100-C#_comp | 162 | 23.5 | 11.3 to 36.5 | 25.2 | 1 | 84.6 → 84.0 | 75.9 → 75.3 |
| 05_SS2-107-Ab_comp | 222 | -0.3 | -14.6 to 9.5 | 24.1 | 0 | 92.3 → 92.3 | 79.7 → 80.2 |
| 03_BN1-147-Gb_solo | 64 | 15.1 | -1.1 to 27.3 | 28.4 | 3 | 82.8 → 82.8 | 82.8 → 82.8 |
| 04_BN2-166-Ab_solo | 48 | 3.5 | -5.5 to 22.0 | 27.5 | 1 | 85.4 → 87.5 | 87.5 → 83.3 |
| 05_Funk1-97-C_solo | 58 | -20.6 | -39.8 to 8.4 | 48.2 | 6 | 63.8 → 70.7 | 63.8 → 70.7 |
| 00_Funk2-108-Eb_solo | 121 | 12.7 | -12.6 to 29.8 | 42.4 | 7 | 56.2 → 56.2 | 64.5 → 64.5 |
| 01_Funk3-112-C#_solo | 167 | 7.7 | -2.1 to 25.4 | 27.6 | 1 | 71.3 → 73.7 | 84.4 → 84.4 |
| 02_Jazz1-200-B_solo | 42 | 15.1 | 6.3 to 25.1 | 18.8 | 1 | 90.5 → 88.1 | 90.5 → 92.9 |
| 03_Jazz3-137-Eb_solo | 97 | 0.2 | -25.9 to 19.8 | 45.6 | 0 | 95.9 → 95.9 | 93.8 → 93.8 |
| 04_Rock1-90-C#_solo | 74 | -19.9 | -43.0 to 12.2 | 55.2 | 5 | 86.5 → 82.4 | 82.4 → 81.1 |
| 05_Rock2-142-D_solo | 86 | 10.1 | -3.6 to 27.2 | 30.8 | 6 | 73.3 → 74.4 | 79.1 → 81.4 |
| 00_Rock3-148-C_solo | 146 | 17.1 | -14.1 to 31.9 | 46.0 | 26 | 34.2 → 34.2 | 39.0 → 43.2 |
| 01_SS2-88-F_solo | 154 | 29.4 | 8.7 to 56.7 | 48.1 | 10 | 35.1 → 51.9 | 64.3 → 74.7 |
| 02_SS3-84-Bb_solo | 123 | 35.9 | 17.6 to 54.4 | 36.8 | 0 | 57.7 → 71.5 | 76.4 → 82.1 |

## Comp clips: chord reduction against tick placement

The same 12 comp clips, truth grid, written three ways: layout chords with strums (the app's), piano (every note placed, no chord reduction) and line (one note a moment).

| Group | Truth notes | right % (recall) | precision % | F1 % | no note: never produced % | no note: dropped by writer % | tick-off % | strum-collapsed % | unambiguous share % | right (unamb) % | never (unamb) % | dropped (unamb) % | tick-off (unamb) % | strum-coll. (unamb) % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O comp, chords+strums | 2582 | 85.2 | 87.0 | 86.1 | 0.0 | 11.1 | 2.1 | 1.7 | 87.9 | 87.0 | 0.0 | 11.4 | 1.4 | 0.2 |
| O comp, piano | 2582 | 67.0 | 95.7 | 78.8 | 0.0 | 30.0 | 2.1 | 0.9 | 87.9 | 69.6 | 0.0 | 28.9 | 1.4 | 0.1 |
| O comp, line | 2582 | 28.6 | 94.1 | 43.9 | 0.0 | 69.6 | 1.7 | 0.0 | 87.9 | 28.9 | 0.0 | 70.0 | 1.0 | 0.0 |
| A comp, chords+strums | 2582 | 71.0 | 45.4 | 55.4 | 9.2 | 14.8 | 4.1 | 1.0 | 87.9 | 72.2 | 8.5 | 15.5 | 3.7 | 0.1 |
| A comp, piano | 2582 | 49.0 | 62.4 | 54.9 | 9.9 | 38.3 | 2.0 | 0.9 | 87.9 | 51.0 | 9.2 | 38.1 | 1.6 | 0.1 |
| A comp, line | 2582 | 21.0 | 60.6 | 31.2 | 10.1 | 67.4 | 1.5 | 0.0 | 87.9 | 21.9 | 9.3 | 67.7 | 1.0 | 0.0 |
| B comp, chords+strums | 2582 | 73.2 | 74.0 | 73.6 | 17.9 | 6.4 | 1.1 | 1.3 | 87.9 | 75.0 | 17.5 | 6.4 | 0.8 | 0.2 |
| B comp, piano | 2582 | 35.3 | 82.9 | 49.5 | 19.3 | 44.7 | 0.4 | 0.3 | 87.9 | 36.8 | 18.6 | 44.3 | 0.2 | 0.1 |
| B comp, line | 2582 | 17.8 | 83.0 | 29.3 | 19.3 | 62.5 | 0.4 | 0.0 | 87.9 | 18.6 | 18.5 | 62.6 | 0.3 | 0.0 |
| C comp, chords+strums | 2582 | 75.3 | 70.9 | 73.0 | 8.2 | 13.7 | 1.4 | 1.4 | 87.9 | 76.5 | 7.9 | 14.4 | 1.0 | 0.2 |
| C comp, piano | 2582 | 62.7 | 69.4 | 65.9 | 8.8 | 26.2 | 1.4 | 0.9 | 87.9 | 65.2 | 8.3 | 25.2 | 1.2 | 0.2 |
| C comp, line | 2582 | 24.3 | 73.6 | 36.6 | 8.9 | 66.0 | 0.8 | 0.0 | 87.9 | 24.9 | 8.4 | 66.3 | 0.4 | 0.0 |
| D comp, chords+strums | 2582 | 77.8 | 79.5 | 78.7 | 10.6 | 7.9 | 2.2 | 1.5 | 87.9 | 79.6 | 10.1 | 8.4 | 1.6 | 0.2 |
| D comp, piano | 2582 | 58.3 | 88.0 | 70.1 | 11.3 | 28.1 | 1.5 | 0.8 | 87.9 | 60.8 | 10.5 | 27.3 | 1.2 | 0.2 |
| D comp, line | 2582 | 23.4 | 83.2 | 36.6 | 11.3 | 64.3 | 1.0 | 0.0 | 87.9 | 23.9 | 10.5 | 65.1 | 0.5 | 0.0 |

### Chords + strums: what the chord reduction did to each truth note

A truth note's half bar's written chord = the pitches of written notes that overlap that half bar (written frame, `score.tickAt` of its played time).

| Category (share of all truth notes) | O comp | A comp |
| --- | --- | --- |
| in chord, no strum written at that time | 1.0 | 8.9 | 5.3 | 4.6 | 2.2 |
| in chord, strum at that time, other tick or pitch | 6.3 | 10.3 | 7.8 | 8.7 | 8.4 |
| in chord, strum at that time, right place | 82.8 | 65.5 | 71.8 | 73.2 | 76.1 |
| pitch not in the written chord of its half bar | 9.9 | 15.3 | 15.1 | 13.4 | 13.3 |

## Grid needed against grid chosen, per beat

Per truth beat that holds a truth note: rows are the grid the truth notes of that beat need (their ticks within the beat; `late eighth only` = a note at 2/3 or 1/3 of the beat and nothing finer); columns the subdivision rhythm.ts chose for that beat. Cells: beats / truth notes / notes not `right`. For comp (chords + strums) the chosen grid is the one the strums were placed with (strum moments read again on the pulse, as `rhythm.place` does); for solo the pulse's own reading.

| Source, mode | Needed | none | eighths | swung eighths | sixteenths | triplets | sextuplets | compound | (empty beat) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O comp | none | 148 / 407 / 23 |  |  |  |  |  |  | 13 / 34 / 5 |
| O comp | eighths | 16 / 52 / 22 | 278 / 1047 / 96 |  |  |  |  |  | 1 / 2 / 2 |
| O comp | late eighth only | 8 / 17 / 8 | 23 / 106 / 16 | 16 / 77 / 2 | 4 / 18 / 10 |  |  |  | 2 / 15 / 8 |
| O comp | sixteenths | 22 / 102 / 35 | 38 / 196 / 71 |  | 92 / 492 / 74 | 1 / 4 / 2 | 1 / 7 / 5 |  |  |
| O comp | triplets |  | 1 / 6 / 3 |  |  |  |  |  |  |
| O comp | mixed/sextuplets |  |  |  |  |  |  |  |  |
| O solo | none | 74 / 93 / 10 |  |  | 1 / 2 / 1 |  |  |  | 30 / 34 / 17 |
| O solo | eighths | 7 / 16 / 11 | 154 / 270 / 28 |  |  | 2 / 6 / 4 |  |  | 13 / 25 / 23 |
| O solo | late eighth only | 3 / 8 / 4 | 13 / 19 / 7 | 49 / 80 / 4 | 12 / 23 / 13 | 8 / 13 / 0 |  |  | 5 / 9 / 9 |
| O solo | sixteenths | 18 / 46 / 39 | 41 / 98 / 64 |  | 58 / 173 / 31 | 6 / 17 / 13 | 6 / 26 / 19 |  | 8 / 22 / 22 |
| O solo | triplets | 2 / 6 / 4 | 14 / 41 / 33 |  | 18 / 56 / 47 | 26 / 81 / 11 |  |  | 6 / 16 / 15 |
| O solo | mixed/sextuplets |  |  |  |  |  |  |  |  |
| A comp | none | 78 / 200 / 62 | 34 / 94 / 18 |  | 35 / 106 / 25 | 3 / 5 / 2 | 1 / 8 / 0 |  | 10 / 28 / 12 |
| A comp | eighths | 12 / 41 / 25 | 113 / 412 / 82 |  | 139 / 523 / 97 | 10 / 43 / 32 | 18 / 76 / 14 |  | 3 / 6 / 6 |
| A comp | late eighth only | 8 / 24 / 13 | 33 / 150 / 45 |  | 6 / 28 / 19 | 5 / 24 / 3 |  |  | 1 / 7 / 4 |
| A comp | sixteenths | 5 / 19 / 10 | 19 / 102 / 45 |  | 94 / 495 / 137 | 10 / 55 / 33 | 25 / 128 / 61 |  | 1 / 2 / 1 |
| A comp | triplets |  | 1 / 6 / 4 |  |  |  |  |  |  |
| A comp | mixed/sextuplets |  |  |  |  |  |  |  |  |
| A solo | none | 81 / 101 / 13 | 5 / 6 / 1 |  | 5 / 8 / 4 |  |  |  | 14 / 14 / 0 |
| A solo | eighths | 7 / 17 / 11 | 152 / 267 / 27 |  | 10 / 18 / 7 | 4 / 10 / 6 | 1 / 2 / 1 |  | 2 / 3 / 3 |
| A solo | late eighth only | 2 / 3 / 2 | 12 / 17 / 6 | 48 / 79 / 3 | 11 / 20 / 12 | 15 / 27 / 1 | 2 / 6 / 4 |  |  |
| A solo | sixteenths | 11 / 21 / 18 | 36 / 86 / 58 |  | 68 / 202 / 24 | 14 / 46 / 38 | 6 / 25 / 21 |  | 2 / 2 / 2 |
| A solo | triplets |  | 3 / 6 / 6 | 1 / 2 / 2 | 14 / 46 / 36 | 45 / 135 / 11 | 3 / 11 / 4 |  |  |
| A solo | mixed/sextuplets |  |  |  |  |  |  |  |  |

### Tick-off notes by the grid chosen for their beat

| Chosen grid | O comp | O solo | A comp | A solo |
| --- | --- | --- | --- | --- |
| (empty beat) | 0 | 3 | 0 | 1 |
| eighths | 19 | 58 | 4 | 37 |
| none | 19 | 14 | 5 | 10 |
| sextuplets | 2 | 16 | 35 | 20 |
| sixteenths | 12 | 51 | 29 | 49 |
| swung eighths | 0 | 1 | 0 | 2 |
| triplets | 1 | 17 | 32 | 27 |

## The three worst clips per mode (by O's right share), 6 typical bars each

### 01_Jazz3-150-C_comp (comp; O right 79%, simple, written 150 4/4 vs truth 150 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 5  truth: 0:60.65 12:65.69 24:60.65 30:60 36:65.69
       written: 0:60.65 12:69 24:60.65 30:60 36:65.69
bar 6  truth: 0:60.64 12:60.64.67 24:60 32:60 36:64.67
       written: 0:60.64 12:67 24:60 36:64.67
bar 7  truth: 0:60.65 12:65.69 24:60 32:60 36:60.65.69 42:59
       written: 0:60.65 12:65.69 24:60 36:65.69 42:59
bar 8  truth: 0:59 12:59.62.67 24:59 32:59 36:59.62.67 40:66
       written: 12:62.67 24:59 36:62.67 42:66
bar 9  truth: 0:60 12:60.64.67 24:60 32:60 36:60.64.67
       written: 0:60 12:60.64.67 24:60 33:60 36:60.64.67
bar 10  truth: 0:59 12:62.67 24:59.62 30:59 36:62.67
       written: 0:59 12:62.67 24:59.62 30:59 36:62.67
```

### 02_Rock2-85-F_comp (comp; O right 79%, simple, written 85 4/4 vs truth 85 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 5  truth: 0:43 6:43 12:50.53.59 18:43.50 24:50.53.61 30:43.50 36:50.53.59 42:43.48.58
       written: 0:43 6:43 12:50.53 18:43.50 24:50.53 30:43.50 36:50.53 42:43
bar 6  truth: 0:48.55 6:48 12:48.55 18:55.60 36:55.60.62 42:53.59
       written: 0:55 12:55 18:60 36:55.60 42:53
bar 7  truth: 0:53 6:53 12:65 18:60 24:48.53 30:68 36:67 42:65
       written: 0:53 6:53 12:65 24:48.53 36:67 42:65
bar 8  truth: 0:53 6:53 12:60 18:53 24:65 30:53 36:65.68 42:62.67
       written: 0:53 6:53 12:60 18:53 24:65 30:53 36:68 42:62.67
bar 9  truth: 0:46 6:46 12:46.53.58 18:46.53 24:46.53.58 30:46.53 36:46.53.56 42:43
       written: 0:46 6:46 12:46.53.58 18:46.53 24:46.53.58 30:46.53 36:46.53
bar 10  truth: 0:51 6:51 12:51.58.63.65 18:51.58 24:58.63.65 30:58.61.65 36:51.58.65 42:51.58.61.65
       written: 0:51 6:51 12:51.58.63 18:51.58 24:65 30:51.58.61.65 36:51.58.65 42:51.58.61.65
```

### 04_Funk3-98-A_comp (comp; O right 81%, simple, written 98 4/4 vs truth 98 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 4  truth: 0:59.64.68 6:59.64.68 15:59.64.68 24:58.63.67 27:59.68 30:63.68 33:59.64.68 39:59.64.68 42:59.68
       written: 0:59.64.68 6:59.64.68 15:59.64.68 24:63 27:59.68 30:63.68 33:59.63.64.68 39:59.63.64.68 42:59.68
bar 5  truth: 6:57.62.66 12:62.66 15:57.62.66 24:57.62.66 33:57.62.66 39:57.62.66 42:57.62.66 45:50
       written: 6:57.62.66 12:62.66 15:57.62.66 24:57.62.66 33:57.62.66 39:57.62.66 42:57.62.66
bar 6  truth: 0:45.55.61 6:45.55.61.64 15:45.55.61.64 24:44.54.60.63 27:45.55.64 33:45.55.61.64 39:55.61.64 42:45.55.61 45:50
       written: 0:45.55.61.64 6:45.55.61.64 15:45.55.61.64 27:45.55.61.64 33:45.55.61.64 39:45.55.61.64 42:45.55.61.64 45:50
bar 7  truth: 0:50.54.60.64 6:50.54.60.64 15:54.60 24:53.59.63 27:60.64 33:54.60.64 39:64 42:50.54.60.64 45:67
       written: 0:50.54.60.64 6:50.54.60.64 18:54.60 24:53.59.63 27:60.64 33:54 40:60.64 42:50.54
bar 8  truth: 0:52.56.62.67 6:52.56.62.67 12:52.56.62.67 18:52.56.62.67 24:52.56.62.67 33:56.62.67 39:62.67 42:52.56.62.67 45:57
       written: 0:52.56.62.67 6:52.56.62.67 12:52.56.62.67 18:52.56.62.67 24:52.62.67 33:62.67 39:62.67 42:52.62.67
bar 9  truth: 0:45.56.61.64 6:45.56.61.64 15:56.61.64 24:55.60.63 27:61 30:61.64 33:56.61.64 39:64 42:56.61.64 45:56
       written: 0:45.56.61.64 6:45.56.61.64 18:45.56.61.64 24:55.60.63 27:61 30:64 33:56 39:64 42:56.61
```

### 00_Rock3-148-C_solo (solo; O right 34%, simple, written 148 4/4 vs truth 148 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 6  truth: 0:67.72 6:69 18:67 30:67 36:67 39:69 42:72
       written: 6:69 18:67 39:69 42:72
bar 7  truth: 3:69.72 9:72 12:72 15:69 21:72 24:72 27:69 33:72 39:68.72 45:67.72
       written: 0:69 18:72
bar 8  truth: 0:67.72 3:74 6:74 12:67.74 18:74 24:67.74 30:74 36:67.72 42:74
       written: 6:74 12:67 36:72 42:74
bar 9  truth: 0:67.76 12:67.76 18:76 24:67.76 30:74 42:72
       written: 0:76 30:74 42:72
bar 10  truth: 0:74 6:67.72 18:71 30:67.72 36:70 39:72 45:72
       written: 0:74 6:72 18:71 30:72 42:72
bar 11  truth: 0:70 6:72 12:70 18:72 24:71 30:67.72 36:70 42:72
       written: 0:70 6:72 18:72 24:71 28:67 32:72 36:70 42:72
```

### 01_SS2-88-F_solo (solo; O right 35%, simple, written 88 4/4 vs truth 88 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 8  truth: 0:65.68 4:68.69 8:65.68 12:66 24:65 28:63 32:61 36:63 40:65 44:63
       written: 3:68 6:69 9:65 12:66 24:65 28:63 32:61 36:63 39:65 45:63
bar 9  truth: 0:63 12:63 16:61 20:58 24:61 28:63 32:65 36:63 40:65 44:70
       written: 18:61 21:58 24:61 28:63 32:65 36:63 40:65 44:70
bar 10  truth: 0:65 4:63 8:65 12:70 16:63 20:65 24:70 28:63 32:65 36:70 40:65 44:63
       written: 4:63 8:65 12:70 18:63 21:65 24:70 45:63
bar 11  truth: 0:63 4:61 8:58 12:61 16:63 20:63 24:63 36:63 40:61 44:58
       written: 6:61 9:58 12:61 18:63 36:63 42:61 45:58
bar 12  truth: 12:61 16:58 20:58 24:58 36:58 40:58 44:58
       written: 12:61 18:58
bar 13  truth: 0:55 12:55 16:58 24:58 28:61 32:61 36:63 40:63 44:63
       written: 0:55 12:55 18:58 24:58 30:61 36:63
```

### 00_Funk2-108-Eb_solo (solo; O right 56%, simple, written 108 4/4 vs truth 108 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 9  truth: 0:58 3:58 6:58 9:58 12:58 15:58 21:58 30:61 36:59 42:56
       written: 30:61 36:59 42:56
bar 10  truth: 0:58 3:58 6:58 9:58 12:58 18:58 30:61 36:59 42:56
       written: 0:58 30:61 36:59 42:56
bar 11  truth: 0:58 3:61 6:59 9:56.59 15:58 18:59.61 21:56 24:58 30:59.61 33:56.58 39:58 42:59 45:56.59
       written: 0:58 3:61 6:59 9:56 14:58 16:61 18:59 22:56 24:58 28:61 30:59 34:56 42:59 45:56
bar 12  truth: 0:58 9:59 15:56 18:54
       written: 0:58 9:59 15:56 18:54
bar 13  truth: 0:54 6:53 12:54 18:58 30:56 42:56 45:54
       written: 6:53 12:54 18:58 30:56 45:54
bar 14  truth: 0:53 6:51 12:53 18:54 30:53 36:51 39:53 42:54
       written: 0:53 6:51 12:53 18:54 30:53 36:51 39:53 42:54
```

## Checks

- right == bench.ts page for all 240 clip/system/variant runs (script throws otherwise).
- Clips where bench.ts's `write` could not pass the truth grid (no app analysis): none.
- Written notes without a played time (held chords): 50 (their time is `timeOf(start)`).
- Right matches whose played time is more than 60 ms from the truth onset (bench's page ignores time): 350 of 23601.
