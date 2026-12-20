# Where the GuitarSet page errors go (true beats as the known grid)

| System | Mode | page fixed R | P | F1 | attacks fixed R | P | F1 | own beats: page best-shift F1 | page fixed F1 | attacks fixed F1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O truth notes | comp | 85.2 | 87.0 | 86.1 | 86.7 | 96.4 | 91.3 | 61.9 | 59.2 | 75.7 |
| O truth notes | solo | 63.6 | 82.4 | 71.8 | 67.2 | 83.7 | 74.6 | 33.0 | 27.0 | 54.6 |
| A Basic Pitch, struck 0.6/0.4 | comp | 62.8 | 76.5 | 68.9 | 77.1 | 89.0 | 82.6 | 44.7 | 41.6 | 65.1 |
| A Basic Pitch, struck 0.6/0.4 | solo | 72.8 | 77.6 | 75.1 | 79.1 | 80.9 | 80.0 | 34.4 | 29.8 | 59.3 |
| A Basic Pitch, no struck | comp | 61.5 | 53.6 | 57.3 | 63.3 | 86.9 | 73.3 | 44.0 | 41.9 | 61.0 |
| A Basic Pitch, no struck | solo | 72.8 | 77.6 | 75.1 | 79.1 | 80.9 | 80.0 | 34.4 | 29.8 | 59.3 |
| B guitar-gaps | comp | 73.2 | 74.0 | 73.6 | 79.8 | 94.1 | 86.3 | 52.5 | 48.2 | 71.4 |
| B guitar-gaps | solo | 56.9 | 78.8 | 66.1 | 62.3 | 82.4 | 70.9 | 21.9 | 14.6 | 48.4 |
| C Dettato | comp | 75.1 | 70.8 | 72.9 | 81.7 | 87.5 | 84.5 | 58.6 | 55.6 | 75.1 |
| C Dettato | solo | 62.1 | 77.7 | 69.1 | 67.9 | 81.3 | 74.0 | 29.9 | 24.2 | 54.2 |
| D YourMT3+ | comp | 77.8 | 79.5 | 78.7 | 83.1 | 94.3 | 88.3 | 46.0 | 41.2 | 64.7 |
| D YourMT3+ | solo | 60.3 | 78.8 | 68.3 | 65.2 | 81.3 | 72.4 | 27.4 | 22.0 | 53.2 |
| E1 MuScriptor small, our writer | comp | 71.2 | 67.1 | 69.1 | 79.7 | 85.7 | 82.6 | 48.4 | 45.8 | 70.2 |
| E1 MuScriptor small, our writer | solo | 59.9 | 79.3 | 68.2 | 65.8 | 82.7 | 73.3 | 30.1 | 24.0 | 54.0 |
| E2 MuScriptor small, our writer, its own grid | comp | 67.4 | 62.0 | 64.5 | 79.9 | 83.9 | 81.9 | – | – | – |
| E2 MuScriptor small, our writer, its own grid | solo | 8.3 | 16.0 | 10.9 | 25.9 | 47.4 | 33.5 | – | – | – |
| E3 MuScriptor small, its own page | comp | 70.3 | 63.2 | 66.5 | 83.1 | 81.4 | 82.2 | – | – | – |
| E3 MuScriptor small, its own page | solo | 43.4 | 41.7 | 42.5 | 61.5 | 61.0 | 61.2 | – | – | – |

R / P / F1 in %, summed over the 24 clips (comp: chords + strums, solo: line); F1 from the summed recall and precision. **page** = a note is right when a written note of its pitch sits at its (bar, tick); **attacks** = pitch ignored: a truth attack (truth onsets within 45 ms of the group's first onset are one attack, its tick is the one most of its notes were assigned) is right when a written tick is there; attack precision = right attacks / distinct written ticks in the bars the truth covers (a held chord's start counts as a written attack in comp). **fixed** = the written score's bars are used as they are (whole-beat offset from the score's own time map, see below); **best shift** = the best of the whole-beat offsets -8 to 8, which forgives a score whose bars are shifted. The left block gives the writer the true beats and downbeats as a known grid; the **own beats** block gives it the app's own analysis and map as hints (no known grid). Rows for system A are one per struck setting (`--struck=`; `lines.struck` is what Song Studio writes a strum from, `none` = an old host that sends none); A in solo mode is the app's `decodeLine`, which that setting does not change, so its solo rows repeat. A's `notes` are the app's own decode; B, C, D and O send their own notes as struck.

## How the scores are made

**Acceptable spellings.** In a clip whose measured feel is triplet, a truth note at tick 8 of a beat in which NO truth note sits at tick 4 is a swung eighth: a written note of its pitch at tick 6 OR tick 8 counts (still one written note per truth note). A truth note at tick 8 in a beat that has a truth note at tick 4 is a real triplet: only tick 8. Straight-feel clips: only the truth tick. This no longer depends on whether the writer marked the score swing; the marking is reported on its own (table below).

**Fixed origin.** The written score counts ticks from its first full bar line (`pickup` ticks before it are negative); the truth counts them from its first downbeat (truth tick 0 = `truth.beats[barBeats[0]]`). `score.tickAt(t)` gives the written tick (a fraction) that second `t` falls on, shifts for pickups and intros included. With T = `tickAt(time of the truth's first downbeat)`, the fixed offset is minus T rounded to a whole beat of 12 ticks (clamped to -8 to 8 beats, as the search is), i.e. written tick + offset x 12 = truth tick, with written bar 1 beat 1 = the truth's if T is 0. Offset 0 in this sense means the written bar 1 beat 1 is the truth's first downbeat; a score that starts a bar or a beat early or late is scored as shifted, which best shift forgives. The per-clip table shows both offsets.

## Page scores, truth grid (known beats)

| System | Mode | Truth notes / attacks | page best shift R / P / F1 % | page fixed R / P / F1 % | attacks best shift R / P / F1 % | attacks fixed R / P / F1 % |
| --- | --- | --- | --- | --- | --- | --- |
| O truth notes | comp | 2582 / 1181 | 85.2 / 87.0 / 86.1 | 85.2 / 87.0 / 86.1 | 86.7 / 96.4 / 91.3 | 86.7 / 96.4 / 91.3 |
| O truth notes | solo | 1180 / 1117 | 63.6 / 82.4 / 71.8 | 63.6 / 82.4 / 71.8 | 67.2 / 83.7 / 74.6 | 67.2 / 83.7 / 74.6 |
| A Basic Pitch, struck 0.6/0.4 | comp | 2582 / 1181 | 62.8 / 76.5 / 68.9 | 62.8 / 76.5 / 68.9 | 77.1 / 89.0 / 82.6 | 77.1 / 89.0 / 82.6 |
| A Basic Pitch, struck 0.6/0.4 | solo | 1180 / 1117 | 72.8 / 77.6 / 75.1 | 72.8 / 77.6 / 75.1 | 79.1 / 80.9 / 80.0 | 79.1 / 80.9 / 80.0 |
| A Basic Pitch, no struck | comp | 2582 / 1181 | 61.5 / 53.6 / 57.3 | 61.5 / 53.6 / 57.3 | 63.3 / 86.9 / 73.3 | 63.3 / 86.9 / 73.3 |
| A Basic Pitch, no struck | solo | 1180 / 1117 | 72.8 / 77.6 / 75.1 | 72.8 / 77.6 / 75.1 | 79.1 / 80.9 / 80.0 | 79.1 / 80.9 / 80.0 |
| B guitar-gaps | comp | 2582 / 1181 | 73.2 / 74.0 / 73.6 | 73.2 / 74.0 / 73.6 | 79.8 / 94.1 / 86.3 | 79.8 / 94.1 / 86.3 |
| B guitar-gaps | solo | 1180 / 1117 | 56.9 / 78.8 / 66.1 | 56.9 / 78.8 / 66.1 | 62.3 / 82.4 / 70.9 | 62.3 / 82.4 / 70.9 |
| C Dettato | comp | 2582 / 1181 | 75.1 / 70.8 / 72.9 | 75.1 / 70.8 / 72.9 | 81.7 / 87.5 / 84.5 | 81.7 / 87.5 / 84.5 |
| C Dettato | solo | 1180 / 1117 | 62.1 / 77.7 / 69.1 | 62.1 / 77.7 / 69.1 | 67.9 / 81.3 / 74.0 | 67.9 / 81.3 / 74.0 |
| D YourMT3+ | comp | 2582 / 1181 | 77.8 / 79.5 / 78.7 | 77.8 / 79.5 / 78.7 | 83.1 / 94.3 / 88.3 | 83.1 / 94.3 / 88.3 |
| D YourMT3+ | solo | 1180 / 1117 | 60.3 / 78.8 / 68.3 | 60.3 / 78.8 / 68.3 | 65.2 / 81.3 / 72.4 | 65.2 / 81.3 / 72.4 |
| E1 MuScriptor small, our writer | comp | 2582 / 1181 | 71.2 / 67.1 / 69.1 | 71.2 / 67.1 / 69.1 | 79.8 / 85.6 / 82.6 | 79.7 / 85.7 / 82.6 |
| E1 MuScriptor small, our writer | solo | 1180 / 1117 | 59.9 / 79.3 / 68.2 | 59.9 / 79.3 / 68.2 | 65.8 / 82.7 / 73.3 | 65.8 / 82.7 / 73.3 |
| E2 MuScriptor small, our writer, its own grid | comp | 2582 / 1181 | 67.7 / 62.2 / 64.8 | 67.4 / 62.0 / 64.5 | 80.1 / 83.9 / 82.0 | 79.9 / 83.9 / 81.9 |
| E2 MuScriptor small, our writer, its own grid | solo | 1180 / 1117 | 14.5 / 27.4 / 19.0 | 8.3 / 16.0 / 10.9 | 31.3 / 58.0 / 40.7 | 25.9 / 47.4 / 33.5 |
| E3 MuScriptor small, its own page | comp | 2582 / 1181 | 70.5 / 63.4 / 66.8 | 70.3 / 63.2 / 66.5 | 83.3 / 81.4 / 82.3 | 83.1 / 81.4 / 82.2 |
| E3 MuScriptor small, its own page | solo | 1180 / 1117 | 52.5 / 51.2 / 51.8 | 43.4 / 41.7 / 42.5 | 64.8 / 64.1 / 64.4 | 61.5 / 61.0 / 61.2 |

## Page scores, the app's own beats (hints, no known grid)

| System | Mode | Truth notes / attacks | page best shift R / P / F1 % | page fixed R / P / F1 % | attacks best shift R / P / F1 % | attacks fixed R / P / F1 % |
| --- | --- | --- | --- | --- | --- | --- |
| O truth notes | comp | 2582 / 1181 | 59.6 / 64.4 / 61.9 | 57.2 / 61.2 / 59.2 | 71.2 / 84.7 / 77.4 | 69.7 / 82.8 / 75.7 |
| O truth notes | solo | 1180 / 1117 | 28.3 / 39.7 / 33.0 | 23.1 / 32.5 / 27.0 | 51.2 / 68.1 / 58.5 | 47.6 / 64.1 / 54.6 |
| A Basic Pitch, struck 0.6/0.4 | comp | 2582 / 1181 | 39.8 / 51.1 / 44.7 | 37.1 / 47.2 / 41.6 | 61.0 / 74.7 / 67.2 | 59.3 / 72.3 / 65.1 |
| A Basic Pitch, struck 0.6/0.4 | solo | 1180 / 1117 | 31.9 / 37.4 / 34.4 | 27.7 / 32.3 / 29.8 | 59.1 / 66.0 / 62.4 | 56.1 / 63.0 / 59.3 |
| A Basic Pitch, no struck | comp | 2582 / 1181 | 44.3 / 43.7 / 44.0 | 42.5 / 41.3 / 41.9 | 52.7 / 81.8 / 64.1 | 50.3 / 77.4 / 61.0 |
| A Basic Pitch, no struck | solo | 1180 / 1117 | 31.9 / 37.4 / 34.4 | 27.7 / 32.3 / 29.8 | 59.1 / 66.0 / 62.4 | 56.1 / 63.0 / 59.3 |
| B guitar-gaps | comp | 2582 / 1181 | 51.7 / 53.4 / 52.5 | 47.5 / 48.9 / 48.2 | 66.5 / 80.8 / 73.0 | 65.3 / 78.8 / 71.4 |
| B guitar-gaps | solo | 1180 / 1117 | 18.0 / 28.1 / 21.9 | 12.0 / 18.7 / 14.6 | 44.5 / 64.7 / 52.7 | 40.6 / 60.0 / 48.4 |
| C Dettato | comp | 2582 / 1181 | 59.6 / 57.5 / 58.6 | 56.8 / 54.4 / 55.6 | 73.8 / 80.1 / 76.8 | 72.2 / 78.1 / 75.1 |
| C Dettato | solo | 1180 / 1117 | 25.8 / 35.5 / 29.9 | 21.0 / 28.4 / 24.2 | 50.9 / 66.4 / 57.6 | 48.0 / 62.3 / 54.2 |
| D YourMT3+ | comp | 2582 / 1181 | 44.2 / 48.1 / 46.0 | 39.8 / 42.8 / 41.2 | 61.0 / 74.7 / 67.1 | 58.8 / 71.9 / 64.7 |
| D YourMT3+ | solo | 1180 / 1117 | 23.3 / 33.3 / 27.4 | 18.8 / 26.4 / 22.0 | 49.6 / 66.0 / 56.6 | 46.5 / 62.2 / 53.2 |
| E1 MuScriptor small, our writer | comp | 2582 / 1181 | 50.5 / 46.5 / 48.4 | 47.8 / 44.0 / 45.8 | 69.9 / 73.2 / 71.5 | 68.8 / 71.6 / 70.2 |
| E1 MuScriptor small, our writer | solo | 1180 / 1117 | 25.6 / 36.6 / 30.1 | 20.4 / 29.1 / 24.0 | 50.5 / 67.6 / 57.8 | 46.9 / 63.5 / 54.0 |

## System A per clip: fixed against best shift (struck 0.6/0.4)

Own beats:

| Clip | Mode | Truth notes | best shift (beats) | page best-shift recall % | fixed offset (beats) | page fixed recall % | attacks best shift (beats) | attacks best-shift recall % | attacks fixed recall % | swing mark |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | comp | 133 | -1 | 14.3 | 1 (written tick -7.4) | 6.0 | -1 | 56.0 | 50.7 |  |
| 01_BN2-131-B_comp | comp | 205 | 0 | 69.8 | 0 (written tick -1.3) | 69.8 | 0 | 75.3 | 75.3 |  |
| 02_BN3-154-E_comp | comp | 243 | 4 | 8.2 | 0 (written tick -1.2) | 6.2 | -1 | 37.5 | 35.6 |  |
| 03_Funk1-114-Ab_comp | comp | 174 | -1 | 22.4 | 2 (written tick -18.8) | 10.3 | 4 | 40.9 | 21.2 |  |
| 04_Funk3-98-A_comp | comp | 404 | 0 | 59.7 | 0 (written tick -0.4) | 59.7 | 0 | 75.3 | 75.3 |  |
| 05_Jazz1-130-D_comp | comp | 141 | 2 | 44.0 | 2 (written tick -18.1) | 44.0 | 2 | 50.0 | 50.0 |  |
| 00_Jazz2-187-F#_comp | comp | 242 | -5 | 7.4 | -1 (written tick 6.4) | 2.1 | -1 | 34.7 | 34.7 |  |
| 01_Jazz3-150-C_comp | comp | 145 | 0 | 61.4 | 0 (written tick -0.1) | 61.4 | 0 | 78.0 | 78.0 |  |
| 02_Rock2-85-F_comp | comp | 270 | 0 | 58.5 | 0 (written tick -0.8) | 58.5 | 0 | 73.0 | 73.0 |  |
| 03_Rock3-117-Bb_comp | comp | 241 | 7 | 16.6 | 1 (written tick -6.6) | 14.9 | 7 | 41.5 | 39.8 |  |
| 04_SS1-100-C#_comp | comp | 162 | -7 | 17.3 | 0 (written tick -0.6) | 8.0 | 0 | 51.9 | 51.9 |  |
| 05_SS2-107-Ab_comp | comp | 222 | 0 | 76.6 | 0 (written tick 0.4) | 76.6 | 0 | 91.7 | 91.7 |  |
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
| 00_BN1-129-Eb_comp | comp | 133 | 0 | 67.7 | 0 (written tick 0.0) | 67.7 | 0 | 81.3 | 81.3 |  |
| 01_BN2-131-B_comp | comp | 205 | 0 | 72.2 | 0 (written tick 0.0) | 72.2 | 0 | 77.6 | 77.6 |  |
| 02_BN3-154-E_comp | comp | 243 | 0 | 53.5 | 0 (written tick 0.0) | 53.5 | 0 | 65.4 | 65.4 |  |
| 03_Funk1-114-Ab_comp | comp | 174 | 0 | 59.2 | 0 (written tick 0.0) | 59.2 | 0 | 66.7 | 66.7 |  |
| 04_Funk3-98-A_comp | comp | 404 | 0 | 58.7 | 0 (written tick 0.0) | 58.7 | 0 | 72.7 | 72.7 |  |
| 05_Jazz1-130-D_comp | comp | 141 | 0 | 78.7 | 0 (written tick 0.0) | 78.7 | 0 | 89.5 | 89.5 | yes |
| 00_Jazz2-187-F#_comp | comp | 242 | 0 | 41.7 | 0 (written tick 0.0) | 41.7 | 0 | 76.0 | 76.0 |  |
| 01_Jazz3-150-C_comp | comp | 145 | 0 | 61.4 | 0 (written tick 0.0) | 61.4 | 0 | 78.0 | 78.0 |  |
| 02_Rock2-85-F_comp | comp | 270 | 0 | 58.5 | 0 (written tick 0.0) | 58.5 | 0 | 74.5 | 74.5 |  |
| 03_Rock3-117-Bb_comp | comp | 241 | 0 | 67.2 | 0 (written tick 0.0) | 67.2 | 0 | 73.7 | 73.7 |  |
| 04_SS1-100-C#_comp | comp | 162 | 0 | 75.3 | 0 (written tick 0.0) | 75.3 | 0 | 84.0 | 84.0 |  |
| 05_SS2-107-Ab_comp | comp | 222 | 0 | 76.6 | 0 (written tick 0.0) | 76.6 | 0 | 90.8 | 90.8 |  |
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
| A comp | 3 of 12 | 1 | 144 | 76 | 0 | 68 |
| A solo | 4 of 12 | 1 | 81 | 55 | 13 | 13 |
| B comp | 3 of 12 | 2 | 144 | 108 | 0 | 36 |
| B solo | 4 of 12 | 1 | 81 | 53 | 8 | 20 |
| C comp | 3 of 12 | 0 | 144 | 92 | 7 | 45 |
| C solo | 4 of 12 | 1 | 81 | 54 | 10 | 17 |
| D comp | 3 of 12 | 1 | 144 | 105 | 0 | 39 |
| D solo | 4 of 12 | 1 | 81 | 54 | 7 | 20 |
| E1 comp | 3 of 12 | 0 | 144 | 100 | 5 | 39 |
| E1 solo | 4 of 12 | 1 | 81 | 51 | 8 | 22 |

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
- A comp (2582 notes, 2120 written): recall 63%, precision 76%, F1 69%; right 63%, no note, never produced 21%, no note, dropped by writer 14%, tick-off 2%; 12% of notes sit on an ambiguous truth tick.
- A solo (1180 notes, 1107 written): recall 73%, precision 78%, F1 75%; right 73%, no note, never produced 14%, tick-off 12%, no note, dropped by writer 1%; 17% of notes sit on an ambiguous truth tick.
- B comp (2582 notes, 2555 written): recall 73%, precision 74%, F1 74%; right 73%, no note, never produced 18%, no note, dropped by writer 6%, strum-collapsed 1%; 12% of notes sit on an ambiguous truth tick.
- B solo (1180 notes, 851 written): recall 57%, precision 79%, F1 66%; right 57%, no note, dropped by writer 24%, tick-off 11%, no note, never produced 9%; 17% of notes sit on an ambiguous truth tick.
- C comp (2582 notes, 2741 written): recall 75%, precision 71%, F1 73%; right 75%, no note, dropped by writer 14%, no note, never produced 8%, tick-off 2%; 12% of notes sit on an ambiguous truth tick.
- C solo (1180 notes, 943 written): recall 62%, precision 78%, F1 69%; right 62%, no note, dropped by writer 21%, tick-off 12%, no note, never produced 5%; 17% of notes sit on an ambiguous truth tick.
- D comp (2582 notes, 2528 written): recall 78%, precision 80%, F1 79%; right 78%, no note, never produced 11%, no note, dropped by writer 8%, tick-off 2%; 12% of notes sit on an ambiguous truth tick.
- D solo (1180 notes, 904 written): recall 60%, precision 79%, F1 68%; right 60%, no note, dropped by writer 20%, tick-off 12%, no note, never produced 7%; 17% of notes sit on an ambiguous truth tick.
- E1 comp (2582 notes, 2741 written): recall 71%, precision 67%, F1 69%; right 71%, no note, never produced 18%, no note, dropped by writer 8%, tick-off 2%; 12% of notes sit on an ambiguous truth tick.
- E1 solo (1180 notes, 892 written): recall 60%, precision 79%, F1 68%; right 60%, no note, dropped by writer 22%, tick-off 9%, no note, never produced 9%; 17% of notes sit on an ambiguous truth tick.

Shares are of all truth notes; the first of the two column groups below counts every note, the second only notes whose truth tick is not a coin flip. Generated by tests/bench/guitarset/errors.ts from the caches; nothing was run through a model.

## Taps: how much do a few taps buy?

Systems O and A; page written under each beat condition and scored with the metrics above (fixed origin, from the score's own time map; R / P / F1 summed over the clips of a mode, tapped rows the mean of 5 seeds). **a** own beats (the app's analysis and map as hints). **b** own beats with the true tempo and meter and the best whole-beat `shift` in -3...3 picked by an oracle as the one that puts most written bar lines on true downbeats, then best page F1 (what "A bar starts here" can do today; the fixed-origin page score takes its offset from the score's own time map, so it is blind to bar phase, which shows in the downbeat F column). **c** simulated taps: N consecutive truth beats from the first downbeat at or after 25 % of the clip (N = all: every beat), each moved by uniform +-40 ms and a constant -15 ms (anticipation), one tap in the middle dropped, through `beatsFromTaps`; `grid: { beats, loose: 0.045, downbeats: [the true downbeat nearest the middle of the window, tapped the same way] }`. **d** as c without the downbeat (N = 16). **e** as c with `loose: 0` (N = 16). **f** the true beats and downbeats as the known grid (the ceiling). Written beat F and downbeat F: the written score's beats and bar lines (from its time map, pickup included) against the whole clip's truth, +-70 ms (the mean over clip-runs; for a, b and f too). A clip-run is one clip with one seed; it loses the pulse when its written beat F is under 60 %. Seeds that `beatsFromTaps` could not read (counted as own beats): c8: 0, c16: 0, c32: 0, call: 0, d16: 0, e16: 0. Nothing in the SDK was tuned to these clips.

| Beats | System | Mode | page fixed R | P | F1 | attacks fixed F1 | written beat F | downbeat F | clip-runs with beat F < 60 % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a own beats | O | comp | 57.2 | 61.2 | 59.2 | 75.7 | 71.2 | 55.6 |  |
| a own beats | O | solo | 23.1 | 32.5 | 27.0 | 54.6 | 43.8 | 19.5 |  |
| a own beats | A | comp | 37.1 | 47.2 | 41.6 | 65.1 | 60.3 | 43.1 |  |
| a own beats | A | solo | 27.7 | 32.3 | 29.8 | 59.3 | 43.2 | 21.9 |  |
| b own + true tempo, meter, oracle shift | O | comp | 70.3 | 71.9 | 71.1 | 81.7 | 75.8 | 72.9 |  |
| b own + true tempo, meter, oracle shift | O | solo | 28.6 | 37.3 | 32.4 | 63.1 | 44.5 | 43.4 |  |
| b own + true tempo, meter, oracle shift | A | comp | 51.0 | 62.3 | 56.1 | 74.5 | 72.0 | 70.7 |  |
| b own + true tempo, meter, oracle shift | A | solo | 39.0 | 41.6 | 40.3 | 69.1 | 44.5 | 42.5 |  |
| c taps N=8, downbeat | O | comp | 78.8 | 81.6 | 80.2 | 88.7 | 96.2 | 88.3 | 1 of 60 |
| c taps N=8, downbeat | O | solo | 45.6 | 66.8 | 54.2 | 63.5 | 80.2 | 75.9 | 13 of 60 |
| c taps N=8, downbeat | A | comp | 61.6 | 75.0 | 67.6 | 82.6 | 94.5 | 92.5 | 1 of 60 |
| c taps N=8, downbeat | A | solo | 50.2 | 60.1 | 54.7 | 67.9 | 76.2 | 75.3 | 21 of 60 |
| c taps N=16, downbeat | O | comp | 82.8 | 85.1 | 83.9 | 90.8 | 96.4 | 94.2 | 1 of 60 |
| c taps N=16, downbeat | O | solo | 49.9 | 71.8 | 58.8 | 67.1 | 85.2 | 83.7 | 10 of 60 |
| c taps N=16, downbeat | A | comp | 57.3 | 71.7 | 63.7 | 79.8 | 94.2 | 86.8 | 2 of 60 |
| c taps N=16, downbeat | A | solo | 52.8 | 64.7 | 58.1 | 68.8 | 82.7 | 82.7 | 10 of 60 |
| c taps N=32, downbeat | O | comp | 80.0 | 82.9 | 81.4 | 89.1 | 98.4 | 90.4 | 0 of 60 |
| c taps N=32, downbeat | O | solo | 53.9 | 77.2 | 63.5 | 70.0 | 88.2 | 88.0 | 9 of 60 |
| c taps N=32, downbeat | A | comp | 62.5 | 76.1 | 68.6 | 83.2 | 97.9 | 95.5 | 0 of 60 |
| c taps N=32, downbeat | A | solo | 60.1 | 70.8 | 65.0 | 72.8 | 89.3 | 89.4 | 8 of 60 |
| c taps all beats, downbeat | O | comp | 84.3 | 86.2 | 85.2 | 90.9 | 98.6 | 96.2 | 0 of 60 |
| c taps all beats, downbeat | O | solo | 53.4 | 77.5 | 63.2 | 69.7 | 89.0 | 89.7 | 10 of 60 |
| c taps all beats, downbeat | A | comp | 56.2 | 71.5 | 62.9 | 78.8 | 98.5 | 84.7 | 0 of 60 |
| c taps all beats, downbeat | A | solo | 60.5 | 71.4 | 65.5 | 73.5 | 90.9 | 90.8 | 8 of 60 |
| d taps N=16, no downbeat | O | comp | 83.9 | 85.6 | 84.7 | 90.9 | 96.8 | 78.7 | 0 of 60 |
| d taps N=16, no downbeat | O | solo | 50.6 | 72.5 | 59.6 | 67.7 | 84.5 | 38.0 | 10 of 60 |
| d taps N=16, no downbeat | A | comp | 56.9 | 71.4 | 63.3 | 79.3 | 93.9 | 67.5 | 1 of 60 |
| d taps N=16, no downbeat | A | solo | 53.6 | 65.4 | 59.0 | 69.4 | 82.3 | 50.8 | 10 of 60 |
| e taps N=16, downbeat, loose 0 | O | comp | 82.0 | 84.5 | 83.3 | 89.8 | 96.4 | 94.2 | 1 of 60 |
| e taps N=16, downbeat, loose 0 | O | solo | 50.4 | 71.7 | 59.1 | 66.9 | 86.2 | 84.5 | 9 of 60 |
| e taps N=16, downbeat, loose 0 | A | comp | 57.1 | 71.2 | 63.4 | 79.3 | 94.2 | 86.8 | 2 of 60 |
| e taps N=16, downbeat, loose 0 | A | solo | 51.6 | 64.0 | 57.1 | 67.6 | 81.3 | 81.9 | 12 of 60 |
| f true beats (ceiling) | O | comp | 85.2 | 87.0 | 86.1 | 91.3 | 98.3 | 95.9 |  |
| f true beats (ceiling) | O | solo | 63.6 | 82.4 | 71.8 | 74.6 | 97.7 | 95.3 |  |
| f true beats (ceiling) | A | comp | 62.8 | 76.5 | 68.9 | 82.6 | 98.6 | 96.1 |  |
| f true beats (ceiling) | A | solo | 72.8 | 77.6 | 75.1 | 80.0 | 97.7 | 95.3 |  |

### Where carrying the beats on loses the pulse (beat F under 60 %)

- c taps N=8, downbeat, O comp: 00_BN1-129-Eb_comp (1 of 5)
- c taps N=8, downbeat, O solo: 04_BN2-166-Ab_solo (1 of 5), 05_Funk1-97-C_solo (1 of 5), 01_Funk3-112-C#_solo (1 of 5), 03_Jazz3-137-Eb_solo (2 of 5), 00_Rock3-148-C_solo (1 of 5), 01_SS2-88-F_solo (2 of 5), 02_SS3-84-Bb_solo (5 of 5)
- c taps N=8, downbeat, A comp: 00_BN1-129-Eb_comp (1 of 5)
- c taps N=8, downbeat, A solo: 04_BN2-166-Ab_solo (2 of 5), 05_Funk1-97-C_solo (2 of 5), 01_Funk3-112-C#_solo (3 of 5), 03_Jazz3-137-Eb_solo (1 of 5), 05_Rock2-142-D_solo (1 of 5), 00_Rock3-148-C_solo (4 of 5), 01_SS2-88-F_solo (3 of 5), 02_SS3-84-Bb_solo (5 of 5)
- c taps N=16, downbeat, O comp: 05_Jazz1-130-D_comp (1 of 5)
- c taps N=16, downbeat, O solo: 03_Jazz3-137-Eb_solo (2 of 5), 01_SS2-88-F_solo (3 of 5), 02_SS3-84-Bb_solo (5 of 5)
- c taps N=16, downbeat, A comp: 00_BN1-129-Eb_comp (1 of 5), 02_BN3-154-E_comp (1 of 5)
- c taps N=16, downbeat, A solo: 01_SS2-88-F_solo (5 of 5), 02_SS3-84-Bb_solo (5 of 5)
- c taps N=32, downbeat, O solo: 01_SS2-88-F_solo (4 of 5), 02_SS3-84-Bb_solo (5 of 5)
- c taps N=32, downbeat, A solo: 01_SS2-88-F_solo (3 of 5), 02_SS3-84-Bb_solo (5 of 5)
- c taps all beats, downbeat, O solo: 01_SS2-88-F_solo (5 of 5), 02_SS3-84-Bb_solo (5 of 5)
- c taps all beats, downbeat, A solo: 01_SS2-88-F_solo (3 of 5), 02_SS3-84-Bb_solo (5 of 5)
- d taps N=16, no downbeat, O solo: 03_Jazz3-137-Eb_solo (1 of 5), 01_SS2-88-F_solo (4 of 5), 02_SS3-84-Bb_solo (5 of 5)
- d taps N=16, no downbeat, A comp: 02_BN3-154-E_comp (1 of 5)
- d taps N=16, no downbeat, A solo: 01_SS2-88-F_solo (5 of 5), 02_SS3-84-Bb_solo (5 of 5)
- e taps N=16, downbeat, loose 0, O comp: 05_Jazz1-130-D_comp (1 of 5)
- e taps N=16, downbeat, loose 0, O solo: 03_Jazz3-137-Eb_solo (2 of 5), 01_SS2-88-F_solo (2 of 5), 02_SS3-84-Bb_solo (5 of 5)
- e taps N=16, downbeat, loose 0, A comp: 00_BN1-129-Eb_comp (1 of 5), 02_BN3-154-E_comp (1 of 5)
- e taps N=16, downbeat, loose 0, A solo: 05_Funk1-97-C_solo (2 of 5), 01_SS2-88-F_solo (5 of 5), 02_SS3-84-Bb_solo (5 of 5)

### Per clip: page fixed recall % (truth notes right; mean of seeds for the tapped columns)

| Clip | Mode | System | a own beats | b own + true tempo, meter, oracle shift | c taps N=8, downbeat | c taps N=16, downbeat | c taps N=32, downbeat | c taps all beats, downbeat | d taps N=16, no downbeat | e taps N=16, downbeat, loose 0 | f true beats (ceiling) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | comp | O | 4.5 | 6.0 | 72.5 | 85.7 | 85.7 | 85.7 | 85.7 | 86.8 | 87.2 |
| 00_BN1-129-Eb_comp | comp | A | 6.0 | 6.0 | 57.9 | 59.7 | 64.1 | 14.3 | 53.7 | 61.7 | 67.7 |
| 01_BN2-131-B_comp | comp | O | 86.8 | 86.8 | 87.1 | 87.3 | 87.8 | 86.9 | 87.3 | 87.3 | 91.2 |
| 01_BN2-131-B_comp | comp | A | 69.8 | 69.8 | 66.0 | 69.8 | 70.9 | 71.4 | 69.8 | 69.8 | 72.2 |
| 02_BN3-154-E_comp | comp | O | 8.2 | 67.1 | 84.1 | 84.2 | 85.2 | 85.5 | 84.2 | 83.8 | 86.4 |
| 02_BN3-154-E_comp | comp | A | 6.2 | 20.6 | 47.3 | 43.8 | 49.2 | 52.6 | 43.8 | 42.8 | 53.5 |
| 03_Funk1-114-Ab_comp | comp | O | 20.1 | 21.8 | 13.7 | 86.7 | 13.2 | 86.0 | 91.7 | 83.9 | 81.6 |
| 03_Funk1-114-Ab_comp | comp | A | 10.3 | 12.1 | 60.3 | 60.2 | 60.0 | 60.9 | 60.2 | 61.4 | 59.2 |
| 04_Funk3-98-A_comp | comp | O | 78.5 | 78.5 | 80.8 | 77.7 | 77.0 | 73.9 | 77.7 | 77.3 | 81.2 |
| 04_Funk3-98-A_comp | comp | A | 59.7 | 59.7 | 58.9 | 59.0 | 56.4 | 55.4 | 59.0 | 58.3 | 58.7 |
| 05_Jazz1-130-D_comp | comp | O | 92.9 | 92.9 | 92.9 | 75.5 | 92.9 | 92.9 | 89.8 | 75.5 | 92.9 |
| 05_Jazz1-130-D_comp | comp | A | 44.0 | 44.0 | 78.7 | 78.7 | 78.7 | 78.7 | 78.7 | 79.1 | 78.7 |
| 00_Jazz2-187-F#_comp | comp | O | 8.3 | 90.5 | 79.5 | 77.6 | 90.5 | 90.5 | 77.6 | 77.4 | 90.5 |
| 00_Jazz2-187-F#_comp | comp | A | 2.1 | 45.5 | 39.7 | 36.6 | 45.0 | 45.5 | 36.6 | 36.1 | 41.7 |
| 01_Jazz3-150-C_comp | comp | O | 80.7 | 80.7 | 80.7 | 80.7 | 80.7 | 80.3 | 80.7 | 79.7 | 78.6 |
| 01_Jazz3-150-C_comp | comp | A | 61.4 | 61.4 | 61.4 | 61.4 | 61.4 | 61.4 | 61.4 | 60.8 | 61.4 |
| 02_Rock2-85-F_comp | comp | O | 82.2 | 82.2 | 82.2 | 82.2 | 82.0 | 81.5 | 82.2 | 82.2 | 79.3 |
| 02_Rock2-85-F_comp | comp | A | 58.5 | 58.5 | 58.5 | 58.7 | 58.6 | 58.1 | 58.7 | 58.8 | 58.5 |
| 03_Rock3-117-Bb_comp | comp | O | 85.1 | 84.2 | 84.2 | 84.2 | 83.9 | 84.1 | 84.4 | 81.7 | 81.7 |
| 03_Rock3-117-Bb_comp | comp | A | 14.9 | 69.3 | 69.3 | 69.3 | 69.2 | 69.3 | 68.0 | 68.5 | 67.2 |
| 04_SS1-100-C#_comp | comp | O | 15.4 | 10.5 | 84.0 | 84.0 | 84.0 | 84.0 | 84.0 | 81.4 | 84.6 |
| 04_SS1-100-C#_comp | comp | A | 8.0 | 60.5 | 77.9 | 13.2 | 77.4 | 14.4 | 13.2 | 12.0 | 75.3 |
| 05_SS2-107-Ab_comp | comp | O | 90.5 | 90.5 | 91.4 | 91.4 | 91.6 | 91.4 | 91.4 | 91.0 | 92.3 |
| 05_SS2-107-Ab_comp | comp | A | 76.6 | 76.6 | 77.8 | 77.5 | 77.1 | 76.9 | 77.5 | 77.5 | 76.6 |
| 03_BN1-147-Gb_solo | solo | O | 4.7 | 4.7 | 82.8 | 82.8 | 82.8 | 82.8 | 82.8 | 82.2 | 82.8 |
| 03_BN1-147-Gb_solo | solo | A | 4.7 | 4.7 | 82.8 | 82.8 | 82.8 | 82.8 | 82.8 | 82.8 | 82.8 |
| 04_BN2-166-Ab_solo | solo | O | 0.0 | 83.3 | 66.7 | 73.8 | 83.3 | 83.8 | 73.8 | 75.0 | 85.4 |
| 04_BN2-166-Ab_solo | solo | A | 6.3 | 2.1 | 57.1 | 70.0 | 77.9 | 82.1 | 70.0 | 70.8 | 87.5 |
| 05_Funk1-97-C_solo | solo | O | 19.0 | 19.0 | 59.3 | 59.3 | 73.1 | 71.0 | 72.4 | 56.2 | 63.8 |
| 05_Funk1-97-C_solo | solo | A | 19.0 | 19.0 | 42.4 | 54.1 | 67.9 | 74.1 | 68.3 | 24.1 | 63.8 |
| 00_Funk2-108-Eb_solo | solo | O | 0.8 | 0.8 | 56.9 | 54.0 | 56.2 | 56.0 | 54.0 | 53.4 | 56.2 |
| 00_Funk2-108-Eb_solo | solo | A | 9.9 | 9.9 | 63.3 | 61.8 | 63.8 | 64.3 | 61.8 | 61.7 | 64.5 |
| 01_Funk3-112-C#_solo | solo | O | 73.1 | 73.1 | 65.0 | 64.7 | 70.9 | 71.0 | 64.7 | 64.7 | 71.3 |
| 01_Funk3-112-C#_solo | solo | A | 84.4 | 84.4 | 58.3 | 80.2 | 80.5 | 80.4 | 80.2 | 80.0 | 84.4 |
| 02_Jazz1-200-B_solo | solo | O | 23.8 | 90.5 | 59.0 | 87.1 | 90.5 | 90.5 | 87.1 | 85.2 | 90.5 |
| 02_Jazz1-200-B_solo | solo | A | 26.2 | 90.5 | 72.9 | 88.1 | 90.0 | 88.6 | 88.1 | 88.1 | 90.5 |
| 03_Jazz3-137-Eb_solo | solo | O | 2.1 | 2.1 | 42.3 | 54.0 | 92.2 | 93.2 | 65.2 | 54.0 | 95.9 |
| 03_Jazz3-137-Eb_solo | solo | A | 3.1 | 3.1 | 79.4 | 63.3 | 92.8 | 92.2 | 63.1 | 63.9 | 93.8 |
| 04_Rock1-90-C#_solo | solo | O | 82.4 | 82.4 | 77.8 | 82.2 | 81.1 | 81.4 | 82.2 | 82.7 | 86.5 |
| 04_Rock1-90-C#_solo | solo | A | 82.4 | 82.4 | 73.2 | 82.4 | 82.4 | 82.4 | 82.4 | 85.4 | 82.4 |
| 05_Rock2-142-D_solo | solo | O | 4.7 | 4.7 | 55.1 | 74.9 | 69.5 | 74.7 | 74.9 | 74.9 | 73.3 |
| 05_Rock2-142-D_solo | solo | A | 5.8 | 5.8 | 70.9 | 73.5 | 74.4 | 77.2 | 73.5 | 73.5 | 79.1 |
| 00_Rock3-148-C_solo | solo | O | 33.6 | 33.6 | 28.6 | 33.6 | 32.9 | 33.2 | 33.6 | 33.4 | 34.2 |
| 00_Rock3-148-C_solo | solo | A | 44.5 | 44.5 | 29.3 | 44.7 | 44.4 | 42.9 | 44.7 | 45.3 | 39.0 |
| 01_SS2-88-F_solo | solo | O | 4.5 | 1.9 | 16.2 | 16.2 | 9.0 | 2.6 | 9.5 | 21.9 | 35.1 |
| 01_SS2-88-F_solo | solo | A | 5.2 | 72.1 | 28.1 | 2.6 | 29.1 | 29.2 | 3.6 | 2.3 | 64.3 |
| 02_SS3-84-Bb_solo | solo | O | 2.4 | 3.3 | 3.4 | 3.4 | 4.1 | 3.7 | 3.4 | 3.4 | 57.7 |
| 02_SS3-84-Bb_solo | solo | A | 3.3 | 7.3 | 3.3 | 3.9 | 3.9 | 3.7 | 3.9 | 3.9 | 76.4 |

### Per clip: written beat F % / downbeat F % (mean of seeds; lost = seeds under 60 % beat F)

| Clip | Mode | System | c8 | c16 | c32 | c all | d16 | e16 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | comp | O | 83.9 / 82.2 (1 lost) | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 |
| 00_BN1-129-Eb_comp | comp | A | 89.5 / 88.0 (1 lost) | 91.1 / 89.1 (1 lost) | 99.0 / 96.0 | 99.0 / 27.6 | 91.2 / 80.8 | 91.1 / 89.1 (1 lost) |
| 01_BN2-131-B_comp | comp | O | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 |
| 01_BN2-131-B_comp | comp | A | 89.3 / 89.7 | 96.1 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 96.1 / 97.0 | 96.1 / 97.0 |
| 02_BN3-154-E_comp | comp | O | 97.1 / 94.5 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 |
| 02_BN3-154-E_comp | comp | A | 85.3 / 82.4 | 79.4 / 78.8 (1 lost) | 92.7 / 89.7 | 99.2 / 97.0 | 79.4 / 78.8 (1 lost) | 79.4 / 78.8 (1 lost) |
| 03_Funk1-114-Ab_comp | comp | O | 96.9 / 27.6 | 99.0 / 96.0 | 96.9 / 27.6 | 99.0 / 96.0 | 96.9 / 0.0 | 99.0 / 96.0 |
| 03_Funk1-114-Ab_comp | comp | A | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 | 95.9 / 0.0 | 99.0 / 96.0 |
| 04_Funk3-98-A_comp | comp | O | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 |
| 04_Funk3-98-A_comp | comp | A | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 |
| 05_Jazz1-130-D_comp | comp | O | 95.0 / 92.3 | 85.5 / 84.4 (1 lost) | 95.0 / 92.3 | 95.8 / 93.0 | 92.9 / 91.4 | 85.5 / 84.4 (1 lost) |
| 05_Jazz1-130-D_comp | comp | A | 95.0 / 92.3 | 95.0 / 92.3 | 95.0 / 92.3 | 95.0 / 92.3 | 95.0 / 92.3 | 95.0 / 92.3 |
| 00_Jazz2-187-F#_comp | comp | O | 90.2 / 88.5 | 83.3 / 82.0 | 99.2 / 97.0 | 99.2 / 97.0 | 83.3 / 82.0 | 83.3 / 82.0 |
| 00_Jazz2-187-F#_comp | comp | A | 84.0 / 83.6 | 78.7 / 78.4 | 99.2 / 97.0 | 99.2 / 97.0 | 78.8 / 48.4 | 78.7 / 78.4 |
| 01_Jazz3-150-C_comp | comp | O | 96.2 / 94.1 | 96.2 / 94.1 | 96.2 / 94.1 | 96.2 / 94.1 | 96.2 / 94.1 | 96.2 / 94.1 |
| 01_Jazz3-150-C_comp | comp | A | 96.2 / 94.1 | 96.2 / 94.1 | 96.2 / 94.1 | 96.2 / 94.1 | 96.2 / 94.1 | 96.2 / 94.1 |
| 02_Rock2-85-F_comp | comp | O | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 |
| 02_Rock2-85-F_comp | comp | A | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 |
| 03_Rock3-117-Bb_comp | comp | O | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 97.7 / 0.0 | 99.2 / 97.0 |
| 03_Rock3-117-Bb_comp | comp | A | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 97.7 / 0.0 | 99.2 / 97.0 |
| 04_SS1-100-C#_comp | comp | O | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 |
| 04_SS1-100-C#_comp | comp | A | 99.0 / 96.0 | 99.0 / 27.6 | 99.0 / 96.0 | 98.6 / 27.6 | 99.0 / 27.6 | 99.0 / 27.6 |
| 05_SS2-107-Ab_comp | comp | O | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 |
| 05_SS2-107-Ab_comp | comp | A | 98.6 / 97.0 | 98.6 / 97.0 | 98.3 / 97.0 | 99.2 / 97.0 | 98.6 / 97.0 | 98.6 / 97.0 |
| 03_BN1-147-Gb_solo | solo | O | 95.0 / 92.3 | 95.0 / 92.3 | 95.0 / 92.3 | 95.0 / 92.3 | 96.9 / 0.0 | 95.0 / 92.3 |
| 03_BN1-147-Gb_solo | solo | A | 95.0 / 92.3 | 95.0 / 92.3 | 95.0 / 92.3 | 95.0 / 92.3 | 95.0 / 92.3 | 95.0 / 92.3 |
| 04_BN2-166-Ab_solo | solo | O | 77.5 / 72.5 (1 lost) | 84.7 / 86.1 | 93.6 / 92.1 | 98.6 / 97.0 | 84.7 / 86.1 | 84.7 / 86.1 |
| 04_BN2-166-Ab_solo | solo | A | 62.6 / 57.7 (2 lost) | 73.2 / 71.5 | 91.8 / 89.7 | 98.3 / 95.8 | 73.2 / 71.5 | 73.2 / 71.5 |
| 05_Funk1-97-C_solo | solo | O | 86.3 / 87.6 (1 lost) | 96.1 / 82.3 | 96.5 / 96.0 | 98.1 / 96.0 | 93.1 / 0.0 | 97.3 / 82.3 |
| 05_Funk1-97-C_solo | solo | A | 67.3 / 65.5 (2 lost) | 89.0 / 74.3 | 94.4 / 92.8 | 99.0 / 96.0 | 86.1 / 0.0 | 72.2 / 64.5 (2 lost) |
| 00_Funk2-108-Eb_solo | solo | O | 94.1 / 91.8 | 89.9 / 85.9 | 96.2 / 94.1 | 96.2 / 94.1 | 89.9 / 85.9 | 89.9 / 85.9 |
| 00_Funk2-108-Eb_solo | solo | A | 94.4 / 91.8 | 93.5 / 90.6 | 96.2 / 94.1 | 96.2 / 94.1 | 93.5 / 90.6 | 93.5 / 90.6 |
| 01_Funk3-112-C#_solo | solo | O | 85.4 / 84.7 (1 lost) | 88.7 / 88.2 | 96.2 / 94.1 | 95.6 / 94.1 | 89.1 / 18.8 | 88.7 / 88.2 |
| 01_Funk3-112-C#_solo | solo | A | 65.5 / 64.3 (3 lost) | 96.2 / 94.1 | 96.2 / 94.1 | 96.2 / 94.1 | 96.9 / 0.0 | 96.2 / 94.1 |
| 02_Jazz1-200-B_solo | solo | O | 87.9 / 63.1 | 91.5 / 87.7 | 95.0 / 92.3 | 95.0 / 92.3 | 90.6 / 0.0 | 91.5 / 87.7 |
| 02_Jazz1-200-B_solo | solo | A | 91.5 / 77.7 | 93.1 / 90.8 | 95.0 / 92.3 | 95.0 / 92.3 | 92.2 / 0.0 | 93.1 / 90.8 |
| 03_Jazz3-137-Eb_solo | solo | O | 63.5 / 56.0 (2 lost) | 72.7 / 71.1 (2 lost) | 99.2 / 97.0 | 99.2 / 97.0 | 75.2 / 31.1 (1 lost) | 72.7 / 71.1 (2 lost) |
| 03_Jazz3-137-Eb_solo | solo | A | 86.5 / 86.1 (1 lost) | 70.7 / 72.7 | 99.2 / 97.0 | 99.2 / 97.0 | 68.6 / 0.0 | 71.0 / 72.7 |
| 04_Rock1-90-C#_solo | solo | O | 92.0 / 81.6 | 95.3 / 84.8 | 95.3 / 84.8 | 96.9 / 94.4 | 95.3 / 84.8 | 96.9 / 88.0 |
| 04_Rock1-90-C#_solo | solo | A | 90.7 / 86.4 | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 | 99.0 / 96.0 |
| 05_Rock2-142-D_solo | solo | O | 87.2 / 80.6 | 96.2 / 94.1 | 89.3 / 88.2 | 96.2 / 94.1 | 96.2 / 18.8 | 96.2 / 94.1 |
| 05_Rock2-142-D_solo | solo | A | 85.1 / 84.7 (1 lost) | 86.6 / 87.1 | 88.4 / 89.4 | 96.2 / 94.1 | 86.6 / 87.1 | 86.6 / 87.1 |
| 00_Rock3-148-C_solo | solo | O | 80.9 / 78.5 (1 lost) | 99.2 / 97.0 | 97.4 / 95.8 | 99.2 / 97.0 | 98.5 / 0.0 | 99.2 / 97.0 |
| 00_Rock3-148-C_solo | solo | A | 62.0 / 61.8 (4 lost) | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 | 99.2 / 97.0 |
| 01_SS2-88-F_solo | solo | O | 64.4 / 68.9 (2 lost) | 64.9 / 75.1 (3 lost) | 57.2 / 69.3 (4 lost) | 49.3 / 64.5 (5 lost) | 56.4 / 70.0 (4 lost) | 73.9 / 81.1 (2 lost) |
| 01_SS2-88-F_solo | solo | A | 65.4 / 71.5 (3 lost) | 48.2 / 62.1 (5 lost) | 68.4 / 73.7 (3 lost) | 69.1 / 77.4 (3 lost) | 48.2 / 11.2 (5 lost) | 48.2 / 62.1 (5 lost) |
| 02_SS3-84-Bb_solo | solo | O | 47.6 / 53.1 (5 lost) | 47.9 / 60.0 (5 lost) | 47.9 / 60.0 (5 lost) | 48.7 / 64.0 (5 lost) | 47.9 / 60.0 (5 lost) | 47.9 / 60.0 (5 lost) |
| 02_SS3-84-Bb_solo | solo | A | 48.7 / 64.0 (5 lost) | 48.7 / 64.0 (5 lost) | 48.7 / 64.0 (5 lost) | 48.5 / 64.0 (5 lost) | 48.7 / 64.0 (5 lost) | 48.7 / 64.0 (5 lost) |

## Raw notes (onset within 50 ms, exact pitch, ends ignored; mean over clips)

| System | Clips | n | P % | R % | F1 % | Notes est/ref per clip |
| --- | --- | --- | --- | --- | --- | --- |
| A | all | 24 | 42.6 | 90.9 | 57.6 | 347/157 |
| A | comp | 12 | 40.2 | 89.3 | 54.8 | 494/215 |
| A | solo | 12 | 45.1 | 92.5 | 60.4 | 200/98 |
| B | all | 24 | 88.4 | 85.9 | 86.9 | 152/157 |
| B | comp | 12 | 85.6 | 81.2 | 82.9 | 205/215 |
| B | solo | 12 | 91.2 | 90.7 | 90.9 | 98/98 |
| C | all | 24 | 81.6 | 92.6 | 86.3 | 188/157 |
| C | comp | 12 | 76.3 | 91.4 | 82.4 | 268/215 |
| C | solo | 12 | 86.9 | 93.8 | 90.1 | 107/98 |
| D | all | 24 | 91.8 | 90.5 | 91.1 | 155/157 |
| D | comp | 12 | 90.3 | 89.0 | 89.5 | 213/215 |
| D | solo | 12 | 93.3 | 92.1 | 92.6 | 97/98 |
| E1 | all | 24 | 77.0 | 83.0 | 79.4 | 178/157 |
| E1 | comp | 12 | 71.4 | 77.9 | 73.7 | 250/215 |
| E1 | solo | 12 | 82.7 | 88.1 | 85.2 | 106/98 |

A is the app's recall-first decode (`notes`), not its struck decode. E1 is MuScriptor, all notes it wrote (guitar plus 3 drum hits over the 24 clips).

## Beat sources with MuScriptor (F at ±70 ms, no 5 s trim; mean over clips)

| Source | Clips | n | Beat F % | Downbeat F % |
| --- | --- | --- | --- | --- |
| app analysis | all | 24 | 57.0 | 25.6 |
| app analysis | comp | 12 | 70.9 | 44.7 |
| app analysis | solo | 12 | 43.2 | 6.5 |
| Beat This! final0 (cached) | all | 24 | 81.4 | 68.1 |
| Beat This! final0 (cached) | comp | 12 | 96.5 | 92.7 |
| Beat This! final0 (cached) | solo | 12 | 66.4 | 43.6 |
| E MuScriptor small, Beat This! beats as it ran them | all | 24 | 80.2 | 66.0 |
| E MuScriptor small, Beat This! beats as it ran them | comp | 12 | 96.3 | 92.2 |
| E MuScriptor small, Beat This! beats as it ran them | solo | 12 | 64.1 | 39.9 |
| E MuScriptor small, its own grid (E2) | all | 24 | 81.0 | 66.2 |
| E MuScriptor small, its own grid (E2) | comp | 12 | 96.5 | 92.5 |
| E MuScriptor small, its own grid (E2) | solo | 12 | 65.4 | 39.9 |

- small: its raw Beat This! beats equal the cached `beat-this-final0` beats (same count, each within 1.5 ms) on 0 of 24 clips, its raw downbeats on 1; beat F of raw against cached 90.5%, of its own grid against cached 88.7% (downbeat F: 84.1% raw, 83.9% own grid).
- small: its own grid's meter found on 9 of 24 clips (a bar line every N beats from its first downbeat; no meter = the beat model's own downbeats, and its MIDI has no time signature); its tempo within 4% of the truth's on 19, half or double on 3; MIDI not quantised (no beat subdivision found) on 4 clips.

## MuScriptor runtime on this Mac (Apple MPS, fp16; notes plus Beat This! twice; the model is loaded once and not counted)

| Size | Clips | Mean s per clip | s per audio s | s per audio minute | device |
| --- | --- | --- | --- | --- | --- |
| small | 24 | 2.2 | 0.074 | 4.4 | mps |

## MuScriptor small per clip: page fixed F1 / attacks fixed F1 (%)

| Clip | Tempo truth / its | Meter | A truth page | A truth att. | E1 truth page | E1 truth att. | E2 page | E2 att. | E3 page | E3 att. | A own page | A own att. | E1 own page | E1 own att. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | 129 / 129 | 4 | 71 | 85 | 78 | 87 | 78 | 90 | 83 | 91 | 7 | 54 | 9 | 60 |
| 01_BN2-131-B_comp | 131 / 131 | 4 | 77 | 85 | 56 | 71 | 58 | 73 | 60 | 74 | 74 | 83 | 58 | 75 |
| 02_BN3-154-E_comp | 154 / 154 | 4 | 61 | 72 | 66 | 87 | 67 | 87 | 71 | 87 | 7 | 40 | 14 | 48 |
| 03_Funk1-114-Ab_comp | 114 / 114 | 4 | 67 | 74 | 54 | 70 | 58 | 78 | 62 | 74 | 12 | 25 | 61 | 80 |
| 04_Funk3-98-A_comp | 98 / 98 | 4 | 68 | 81 | 62 | 76 | 63 | 77 | 68 | 80 | 69 | 84 | 62 | 77 |
| 05_Jazz1-130-D_comp | 130 / 130 | – | 87 | 93 | 81 | 84 | 81 | 84 | 35 | 36 | 50 | 53 | 20 | 45 |
| 00_Jazz2-187-F#_comp | 187 / 91 | – | 55 | 83 | 73 | 93 | 11 | 43 | 12 | 42 | 3 | 38 | 10 | 43 |
| 01_Jazz3-150-C_comp | 150 / 150 | 4 | 73 | 84 | 81 | 88 | 80 | 88 | 82 | 89 | 73 | 84 | 17 | 45 |
| 02_Rock2-85-F_comp | 85 / 85 | – | 66 | 82 | 73 | 90 | 74 | 91 | 80 | 95 | 65 | 80 | 74 | 91 |
| 03_Rock3-117-Bb_comp | 117 / 117 | 4 | 72 | 82 | 69 | 82 | 70 | 82 | 76 | 84 | 16 | 47 | 69 | 83 |
| 04_SS1-100-C#_comp | 100 / 100 | 4 | 67 | 85 | 82 | 87 | 83 | 88 | 87 | 93 | 8 | 60 | 15 | 73 |
| 05_SS2-107-Ab_comp | 107 / 107 | 4 | 73 | 89 | 79 | 79 | 77 | 90 | 94 | 96 | 73 | 90 | 79 | 84 |
| 03_BN1-147-Gb_solo | 147 / 78 | – | 85 | 89 | 88 | 92 | 3 | 25 | 3 | 9 | 5 | 64 | 0 | 64 |
| 04_BN2-166-Ab_solo | 166 / 90 | – | 86 | 88 | 73 | 75 | 13 | 18 | 0 | 25 | 6 | 31 | 0 | 21 |
| 05_Funk1-97-C_solo | 97 / 97 | – | 67 | 67 | 71 | 74 | 67 | 70 | 73 | 75 | 20 | 42 | 19 | 38 |
| 00_Funk2-108-Eb_solo | 108 / 110 | – | 70 | 74 | 60 | 64 | 3 | 30 | 8 | 31 | 11 | 57 | 7 | 50 |
| 01_Funk3-112-C#_solo | 112 / 112 | – | 86 | 91 | 73 | 76 | 4 | 23 | 81 | 90 | 86 | 91 | 73 | 77 |
| 02_Jazz1-200-B_solo | 200 / 100 | – | 88 | 93 | 86 | 90 | 19 | 45 | 2 | 35 | 26 | 44 | 12 | 38 |
| 03_Jazz3-137-Eb_solo | 137 / 137 | – | 95 | 95 | 89 | 90 | 3 | 37 | 42 | 43 | 3 | 63 | 1 | 63 |
| 04_Rock1-90-C#_solo | 90 / 91 | – | 79 | 83 | 76 | 84 | 2 | 27 | 50 | 75 | 79 | 84 | 75 | 81 |
| 05_Rock2-142-D_solo | 142 / 71 | – | 78 | 80 | 75 | 75 | 11 | 26 | 2 | 38 | 6 | 59 | 6 | 52 |
| 00_Rock3-148-C_solo | 148 / 145 | – | 46 | 66 | 40 | 63 | 9 | 37 | 52 | 72 | 52 | 71 | 43 | 68 |
| 01_SS2-88-F_solo | 88 / 89 | – | 64 | 66 | 47 | 48 | 12 | 39 | 23 | 71 | 6 | 35 | 6 | 30 |
| 02_SS3-84-Bb_solo | 84 / 84 | – | 78 | 79 | 74 | 74 | 6 | 31 | 97 | 98 | 4 | 37 | 3 | 36 |

A = Basic Pitch with struck struck 0.6/0.4. Truth = the true beats as the known grid; own = the app's own beats as hints. E2 and E3 use MuScriptor's grid and page, not the truth's, and have no own-beats column.

### E3: how its own page was aligned to the truth

Its quantised MIDI (480 ticks a quarter, mapped to our 12 by tick x 12/480) has bar 1 at MIDI tick 0 and writes empty leading bars so the notes start at tick >= 0. A tick maps to the recording through its tempo map and the `muscriptor:bar_offset` marker (recording time = playback time minus that offset). As for our scores, the fixed origin is the written tick at the truth's first downbeat time, rounded to a whole beat (the offset is minus that). Its bars come from its time signature; where it found no meter it writes none and 4/4 is assumed here. Per clip, the whole-beat offset (and the unrounded written tick) at the truth's first downbeat: 00_BN1-129-Eb_comp -4 (47.5), 01_BN2-131-B_comp -4 (47.0), 02_BN3-154-E_comp -4 (47.4), 03_Funk1-114-Ab_comp -4 (48.0), 04_Funk3-98-A_comp -4 (48.0), 05_Jazz1-130-D_comp 0 (0.0), 00_Jazz2-187-F#_comp -1 (6.9), 01_Jazz3-150-C_comp -4 (48.0), 02_Rock2-85-F_comp -1 (12.0), 03_Rock3-117-Bb_comp -4 (47.5), 04_SS1-100-C#_comp -4 (48.0), 05_SS2-107-Ab_comp -4 (48.0), 03_BN1-147-Gb_solo -1 (8.8), 04_BN2-166-Ab_solo -1 (10.4), 05_Funk1-97-C_solo 0 (0.2), 00_Funk2-108-Eb_solo -1 (6.9), 01_Funk3-112-C#_solo 0 (1.9), 02_Jazz1-200-B_solo -1 (12.0), 03_Jazz3-137-Eb_solo 0 (0.0), 04_Rock1-90-C#_solo 0 (0.5), 05_Rock2-142-D_solo -1 (11.7), 00_Rock3-148-C_solo -1 (11.8), 01_SS2-88-F_solo 0 (0.4), 02_SS3-84-Bb_solo 0 (0.3).

## Buckets by system and mode (comp: chords + strums; solo: line)

| Group | Truth notes | right % (recall) | precision % | F1 % | no note: never produced % | no note: dropped by writer % | tick-off % | strum-collapsed % | unambiguous share % | right (unamb) % | never (unamb) % | dropped (unamb) % | tick-off (unamb) % | strum-coll. (unamb) % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O comp | 2582 | 85.2 | 87.0 | 86.1 | 0.0 | 11.1 | 2.1 | 1.7 | 87.9 | 87.0 | 0.0 | 11.4 | 1.4 | 0.2 |
| O solo | 1180 | 63.6 | 82.4 | 71.8 | 0.0 | 22.8 | 13.6 | 0.0 | 83.1 | 69.3 | 0.0 | 22.0 | 8.7 | 0.0 |
| A comp | 2582 | 62.8 | 76.5 | 68.9 | 20.8 | 13.8 | 1.7 | 1.0 | 87.9 | 64.7 | 19.5 | 14.5 | 1.2 | 0.1 |
| A solo | 1180 | 72.8 | 77.6 | 75.1 | 14.0 | 0.8 | 12.4 | 0.0 | 83.1 | 79.6 | 12.2 | 0.7 | 7.4 | 0.0 |
| B comp | 2582 | 73.2 | 74.0 | 73.6 | 17.9 | 6.4 | 1.1 | 1.3 | 87.9 | 75.0 | 17.5 | 6.4 | 0.8 | 0.2 |
| B solo | 1180 | 56.9 | 78.8 | 66.1 | 8.6 | 23.6 | 11.0 | 0.0 | 83.1 | 62.2 | 8.1 | 23.0 | 6.7 | 0.0 |
| C comp | 2582 | 75.1 | 70.8 | 72.9 | 8.2 | 13.7 | 1.5 | 1.4 | 87.9 | 76.4 | 7.9 | 14.4 | 1.1 | 0.2 |
| C solo | 1180 | 62.1 | 77.7 | 69.1 | 5.0 | 21.2 | 11.7 | 0.0 | 83.1 | 67.8 | 4.5 | 20.2 | 7.6 | 0.0 |
| D comp | 2582 | 77.8 | 79.5 | 78.7 | 10.6 | 7.9 | 2.2 | 1.5 | 87.9 | 79.6 | 10.1 | 8.4 | 1.6 | 0.2 |
| D solo | 1180 | 60.3 | 78.8 | 68.3 | 6.8 | 20.4 | 12.5 | 0.0 | 83.1 | 66.2 | 6.0 | 19.8 | 8.0 | 0.0 |
| E1 comp | 2582 | 71.2 | 67.1 | 69.1 | 18.3 | 8.1 | 1.5 | 0.9 | 87.9 | 73.2 | 17.4 | 8.4 | 0.8 | 0.1 |
| E1 solo | 1180 | 59.9 | 79.3 | 68.2 | 8.9 | 21.9 | 9.2 | 0.0 | 83.1 | 65.0 | 7.4 | 21.5 | 6.0 | 0.0 |

bucket `right` equals bench.ts's page % (same offset, same keys) for every clip, system and variant here: the script throws if one differs. Never produced = no note of that pitch with an onset within 60 ms in the source's output (O: impossible, and 0 here).

## Sub-splits

### Bucket 3, tick-off, by kind of disagreement

| Sub-bucket | O comp (% of all notes) | O solo (% of all notes) | A comp (% of all notes) | A solo (% of all notes) | B comp (% of all notes) | B solo (% of all notes) | C comp (% of all notes) | C solo (% of all notes) | D comp (% of all notes) | D solo (% of all notes) | E1 comp (% of all notes) | E1 solo (% of all notes) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| other | 0.0 (0) | 0.7 (8) | 0.2 (4) | 0.9 (11) | 0.0 (0) | 0.2 (2) | 0.0 (0) | 0.6 (7) | 0.0 (0) | 0.8 (10) | 0.2 (4) | 0.7 (8) |
| swung eighth: written somewhere other than tick 6 or 8 | 0.5 (13) | 1.0 (12) | 0.2 (6) | 0.8 (10) | 0.3 (8) | 0.8 (9) | 0.4 (11) | 0.9 (11) | 0.5 (13) | 1.1 (13) | 0.0 (1) | 0.8 (9) |
| triplet/straight: truth straight, written triplet | 0.1 (3) | 1.9 (22) | 0.3 (7) | 2.5 (30) | 0.2 (4) | 1.5 (18) | 0.0 (0) | 1.8 (21) | 0.3 (7) | 1.5 (18) | 0.7 (18) | 1.0 (12) |
| triplet/straight: truth triplet, written straight | 0.2 (5) | 5.1 (60) | 0.1 (2) | 3.7 (44) | 0.1 (2) | 4.6 (54) | 0.1 (3) | 3.6 (43) | 0.1 (3) | 4.9 (58) | 0.0 (1) | 3.2 (38) |
| ±1 sixteenth | 1.2 (32) | 4.9 (58) | 0.9 (24) | 4.3 (51) | 0.6 (15) | 4.0 (47) | 1.0 (26) | 4.7 (56) | 1.3 (33) | 4.1 (48) | 0.6 (15) | 3.6 (42) |

### Bucket 2, no written note, by stage

| Sub-bucket | O comp (% of all notes) | O solo (% of all notes) | A comp (% of all notes) | A solo (% of all notes) | B comp (% of all notes) | B solo (% of all notes) | C comp (% of all notes) | C solo (% of all notes) | D comp (% of all notes) | D solo (% of all notes) | E1 comp (% of all notes) | E1 solo (% of all notes) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chord reduction: no strum or attack written there | 2.7 (71) | 0.0 (0) | 2.8 (72) | 0.0 (0) | 1.4 (35) | 0.0 (0) | 2.2 (56) | 0.0 (0) | 2.5 (64) | 0.0 (0) | 4.1 (105) | 0.0 (0) |
| chord reduction: strum written without this pitch | 4.2 (108) | 0.0 (0) | 4.9 (126) | 0.0 (0) | 1.8 (47) | 0.0 (0) | 4.6 (120) | 0.0 (0) | 2.9 (74) | 0.0 (0) | 1.6 (41) | 0.0 (0) |
| dropped after placing (same start and pitch, or range) | 0.0 (0) | 0.4 (5) | 0.0 (0) | 0.5 (6) | 0.0 (0) | 0.7 (8) | 0.0 (0) | 0.4 (5) | 0.0 (0) | 0.4 (5) | 0.0 (0) | 0.7 (8) |
| lost in joinNotes (merged, shadow or lead piece) | 3.1 (80) | 12.0 (142) | 4.8 (125) | 0.0 (0) | 2.7 (70) | 16.5 (195) | 4.8 (124) | 11.9 (140) | 1.8 (47) | 12.0 (142) | 1.8 (46) | 14.5 (171) |
| lost in pickLine (one note a moment) | 0.0 (0) | 4.7 (55) | 0.0 (0) | 0.0 (0) | 0.0 (0) | 2.3 (27) | 0.0 (0) | 4.5 (53) | 0.0 (0) | 4.1 (48) | 0.0 (0) | 2.5 (29) |
| never produced | 0.0 (0) | 0.0 (0) | 20.8 (536) | 14.0 (165) | 17.9 (463) | 8.6 (101) | 8.2 (213) | 5.0 (59) | 10.6 (274) | 6.8 (80) | 18.3 (472) | 8.9 (105) |
| same pitch written 60-250 ms from the onset (outside the match window) | 1.0 (27) | 5.7 (67) | 1.3 (34) | 0.3 (4) | 0.5 (14) | 4.1 (48) | 2.1 (54) | 4.4 (52) | 0.7 (19) | 3.9 (46) | 0.7 (17) | 4.3 (51) |

Bucket 4 (strum-collapsed, comp only) is in the first table; its tick differences are in the histogram.

## By style (main variant)

| Group | Truth notes | right % (recall) | precision % | F1 % | no note: never produced % | no note: dropped by writer % | tick-off % | strum-collapsed % | unambiguous share % | right (unamb) % | never (unamb) % | dropped (unamb) % | tick-off (unamb) % | strum-coll. (unamb) % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O Bossa Nova | 693 | 87.6 | 87.0 | 87.3 | 0.0 | 6.8 | 2.3 | 3.3 | 75.9 | 91.6 | 0.0 | 6.7 | 1.3 | 0.4 |
| O Funk | 924 | 75.1 | 86.3 | 80.3 | 0.0 | 17.1 | 6.5 | 1.3 | 87.0 | 79.5 | 0.0 | 17.7 | 2.6 | 0.2 |
| O Jazz | 667 | 89.2 | 90.3 | 89.7 | 0.0 | 7.5 | 3.1 | 0.1 | 94.5 | 89.8 | 0.0 | 7.5 | 2.7 | 0.0 |
| O Rock | 817 | 72.0 | 88.7 | 79.5 | 0.0 | 22.0 | 5.1 | 0.9 | 82.3 | 76.8 | 0.0 | 21.4 | 1.6 | 0.1 |
| O Singer-Songwriter | 661 | 70.7 | 75.9 | 73.2 | 0.0 | 18.2 | 11.2 | 0.0 | 93.5 | 73.0 | 0.0 | 17.3 | 9.7 | 0.0 |
| A Bossa Nova | 693 | 66.8 | 77.6 | 71.8 | 23.1 | 5.8 | 2.2 | 2.2 | 75.9 | 70.9 | 21.9 | 5.9 | 1.1 | 0.2 |
| A Funk | 924 | 64.5 | 80.2 | 71.5 | 20.7 | 8.3 | 5.7 | 0.8 | 87.0 | 68.2 | 19.8 | 8.3 | 3.5 | 0.2 |
| A Jazz | 667 | 64.5 | 90.3 | 75.2 | 16.8 | 16.8 | 1.9 | 0.0 | 94.5 | 64.4 | 16.7 | 17.3 | 1.6 | 0.0 |
| A Rock | 817 | 61.9 | 72.9 | 67.0 | 22.4 | 9.7 | 5.6 | 0.4 | 82.3 | 66.8 | 19.9 | 11.2 | 2.1 | 0.0 |
| A Singer-Songwriter | 661 | 73.4 | 67.6 | 70.4 | 8.3 | 8.9 | 9.4 | 0.0 | 93.5 | 76.4 | 7.9 | 8.7 | 7.0 | 0.0 |
| B Bossa Nova | 693 | 73.9 | 70.5 | 72.2 | 16.7 | 4.8 | 1.9 | 2.7 | 75.9 | 76.8 | 17.1 | 4.9 | 0.8 | 0.4 |
| B Funk | 924 | 64.6 | 76.6 | 70.1 | 15.5 | 14.8 | 4.0 | 1.1 | 87.0 | 68.3 | 14.7 | 15.2 | 1.5 | 0.4 |
| B Jazz | 667 | 77.7 | 78.8 | 78.2 | 15.6 | 4.5 | 2.2 | 0.0 | 94.5 | 78.6 | 15.4 | 4.1 | 1.9 | 0.0 |
| B Rock | 817 | 60.6 | 77.1 | 67.9 | 19.7 | 15.1 | 4.2 | 0.5 | 82.3 | 65.3 | 20.5 | 13.2 | 0.9 | 0.0 |
| B Singer-Songwriter | 661 | 66.6 | 73.1 | 69.7 | 6.1 | 18.3 | 9.1 | 0.0 | 93.5 | 68.9 | 5.3 | 17.5 | 8.3 | 0.0 |
| C Bossa Nova | 693 | 76.6 | 66.3 | 71.1 | 9.2 | 7.9 | 3.2 | 3.0 | 75.9 | 79.8 | 9.5 | 8.2 | 2.1 | 0.4 |
| C Funk | 924 | 71.0 | 66.5 | 68.7 | 6.7 | 15.6 | 5.6 | 1.1 | 87.0 | 74.5 | 6.2 | 16.4 | 2.6 | 0.2 |
| C Jazz | 667 | 76.5 | 81.1 | 78.7 | 6.0 | 14.7 | 2.8 | 0.0 | 94.5 | 76.2 | 6.0 | 15.4 | 2.4 | 0.0 |
| C Rock | 817 | 63.2 | 80.2 | 70.7 | 9.7 | 22.8 | 3.9 | 0.5 | 82.3 | 67.6 | 9.5 | 21.9 | 1.0 | 0.0 |
| C Singer-Songwriter | 661 | 69.6 | 73.7 | 71.6 | 4.1 | 18.3 | 8.0 | 0.0 | 93.5 | 72.0 | 3.4 | 17.2 | 7.4 | 0.0 |
| D Bossa Nova | 693 | 82.1 | 76.3 | 79.1 | 8.9 | 3.6 | 2.0 | 3.3 | 75.9 | 86.5 | 8.6 | 3.8 | 0.8 | 0.4 |
| D Funk | 924 | 67.6 | 78.2 | 72.5 | 11.6 | 13.1 | 6.7 | 1.0 | 87.0 | 72.1 | 10.6 | 13.7 | 3.4 | 0.2 |
| D Jazz | 667 | 81.1 | 86.4 | 83.7 | 9.0 | 6.6 | 3.3 | 0.0 | 94.5 | 81.7 | 8.9 | 6.7 | 2.7 | 0.0 |
| D Rock | 817 | 66.1 | 82.3 | 73.3 | 11.1 | 18.2 | 3.9 | 0.6 | 82.3 | 70.5 | 10.9 | 17.7 | 0.9 | 0.0 |
| D Singer-Songwriter | 661 | 67.6 | 73.9 | 70.6 | 5.1 | 16.0 | 11.0 | 0.2 | 93.5 | 70.1 | 4.9 | 15.2 | 9.7 | 0.2 |
| E1 Bossa Nova | 693 | 72.2 | 62.6 | 67.0 | 16.7 | 6.1 | 2.7 | 2.3 | 75.9 | 76.8 | 15.2 | 5.9 | 1.7 | 0.4 |
| E1 Funk | 924 | 65.6 | 58.8 | 62.0 | 14.3 | 14.7 | 4.9 | 0.5 | 87.0 | 68.3 | 13.8 | 15.8 | 2.0 | 0.1 |
| E1 Jazz | 667 | 78.0 | 81.3 | 79.6 | 16.5 | 4.9 | 0.6 | 0.0 | 94.5 | 78.9 | 16.3 | 4.4 | 0.3 | 0.0 |
| E1 Rock | 817 | 58.8 | 78.7 | 67.3 | 21.3 | 15.7 | 3.9 | 0.4 | 82.3 | 63.4 | 20.5 | 14.9 | 1.2 | 0.0 |
| E1 Singer-Songwriter | 661 | 66.4 | 79.4 | 72.3 | 6.8 | 19.5 | 7.3 | 0.0 | 93.5 | 68.4 | 6.0 | 18.8 | 6.8 | 0.0 |

## Per clip

| Clip | Src | Truth notes | bench page % | right % | precision % | never % | dropped % | tick-off % | strum-coll. % | Offset (beats) | Grid kind chosen | Per-beat subdivision share (beats with a note) | Tempo, meter written vs truth | Truth grid applied |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | O | 133 | 87.2 | 87.2 | 90.6 | 0.0 | 11.3 | 0.8 | 0.8 | 0 | simple | eighths 67, none 28, sixteenths 5 | 129 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | A | 133 | 67.7 | 67.7 | 74.4 | 19.5 | 11.3 | 1.5 | 0.0 | 0 | simple | eighths 55, sixteenths 21, none 19, triplets 2, sextuplets 2 | 128 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | B | 133 | 80.5 | 80.5 | 81.1 | 10.5 | 7.5 | 0.8 | 0.8 | 0 | simple | eighths 66, none 34 | 129 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | C | 133 | 80.5 | 80.5 | 84.9 | 7.5 | 10.5 | 0.8 | 0.8 | 0 | simple | eighths 73, none 27 | 128 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | D | 133 | 81.2 | 81.2 | 83.1 | 11.3 | 4.5 | 2.3 | 0.8 | 0 | simple | eighths 73, none 27 | 129 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | E1 | 133 | 76.7 | 76.7 | 79.7 | 18.0 | 3.8 | 0.8 | 0.8 | 0 | simple | eighths 83, none 18 | 129 4/4 vs 129 4/4 | yes |
| 01_BN2-131-B_comp | O | 205 | 91.2 | 91.2 | 89.0 | 0.0 | 3.4 | 1.0 | 4.4 | 0 | simple | none 49, eighths 41, sextuplets 7, triplets 2 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | A | 205 | 72.2 | 72.2 | 81.8 | 20.5 | 4.4 | 0.0 | 2.9 | 0 | simple | none 40, eighths 40, sixteenths 10, sextuplets 8, triplets 3 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | B | 205 | 78.5 | 78.5 | 65.4 | 15.1 | 2.4 | 0.5 | 3.4 | 0 | simple | eighths 58, none 39, sixteenths 3 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | C | 205 | 77.1 | 77.1 | 52.0 | 9.3 | 5.4 | 4.4 | 3.9 | 0 | simple | eighths 69, none 31 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | D | 205 | 87.8 | 87.8 | 76.6 | 5.9 | 1.0 | 1.0 | 4.4 | 0 | simple | none 54, eighths 37, sixteenths 7, sextuplets 2 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | E1 | 205 | 72.2 | 72.2 | 46.4 | 16.6 | 4.4 | 4.4 | 2.4 | 0 | simple | none 71, eighths 29 | 131 4/4 vs 131 4/4 | yes |
| 02_BN3-154-E_comp | O | 243 | 86.4 | 86.4 | 81.7 | 0.0 | 6.6 | 1.6 | 5.3 | 0 | simple | eighths 56, none 36, triplets 6, sixteenths 2 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | A | 243 | 53.5 | 53.5 | 70.3 | 33.7 | 6.6 | 2.5 | 3.7 | 0 | simple | eighths 46, none 33, sixteenths 21 | 153 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | B | 243 | 65.8 | 65.8 | 64.0 | 25.9 | 2.1 | 1.6 | 4.5 | 0 | simple | none 53, eighths 45, sixteenths 3 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | C | 243 | 71.2 | 71.2 | 65.3 | 11.9 | 9.9 | 2.1 | 4.9 | 0 | simple | eighths 57, none 37, sixteenths 6 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | D | 243 | 77.8 | 77.8 | 67.7 | 11.5 | 4.1 | 1.2 | 5.3 | 0 | simple | eighths 55, none 34, sixteenths 6, triplets 2, sextuplets 2 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | E1 | 243 | 67.9 | 67.9 | 64.5 | 19.8 | 6.6 | 1.6 | 4.1 | 0 | simple | eighths 58, none 42 | 154 4/4 vs 154 4/4 | yes |
| 03_Funk1-114-Ab_comp | O | 174 | 81.6 | 81.6 | 82.6 | 0.0 | 8.6 | 8.0 | 1.7 | 0 | simple | eighths 68, none 28, sixteenths 5 | 113 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | A | 174 | 59.2 | 59.2 | 76.3 | 23.6 | 10.9 | 5.7 | 0.6 | 0 | simple | eighths 52, none 29, sixteenths 14, triplets 5 | 114 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | B | 174 | 66.1 | 66.1 | 76.7 | 26.4 | 5.2 | 1.7 | 0.6 | 0 | simple | eighths 53, none 37, sixteenths 10 | 114 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | C | 174 | 78.2 | 78.2 | 58.9 | 4.6 | 11.5 | 5.2 | 0.6 | 0 | simple | eighths 72, none 26, sixteenths 2 | 114 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | D | 174 | 75.3 | 75.3 | 73.2 | 13.8 | 3.4 | 6.9 | 0.6 | 0 | simple | eighths 62, none 38 | 113 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | E1 | 174 | 63.8 | 63.8 | 47.2 | 25.9 | 3.4 | 6.9 | 0.0 | 0 | simple | eighths 53, none 43, sixteenths 5 | 113 4/4 vs 114 4/4 | yes |
| 04_Funk3-98-A_comp | O | 404 | 81.2 | 81.2 | 88.9 | 0.0 | 14.9 | 1.7 | 2.2 | 0 | simple | sixteenths 47, eighths 37, none 8, sextuplets 6, triplets 2 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | A | 404 | 58.7 | 58.7 | 80.6 | 24.8 | 13.4 | 1.7 | 1.5 | 0 | simple | sixteenths 48, eighths 39, none 7, triplets 5, sextuplets 2 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | B | 404 | 71.5 | 71.5 | 73.4 | 13.9 | 10.9 | 1.5 | 2.2 | 0 | simple | eighths 42, sixteenths 35, none 23 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | C | 404 | 76.5 | 76.5 | 65.2 | 7.7 | 13.6 | 0.0 | 2.2 | 0 | simple | sixteenths 69, eighths 30, none 2 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | D | 404 | 71.3 | 71.3 | 80.0 | 12.1 | 11.4 | 3.2 | 2.0 | 0 | simple | eighths 42, sixteenths 37, triplets 10, none 10, sextuplets 2 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | E1 | 404 | 72.5 | 72.5 | 53.6 | 13.1 | 10.9 | 2.2 | 1.2 | 0 | simple | eighths 33, sixteenths 31, none 29, sextuplets 4, triplets 2 | 98 4/4 vs 98 4/4 | yes |
| 05_Jazz1-130-D_comp | O | 141 | 92.9 | 92.9 | 97.8 | 0.0 | 7.1 | 0.0 | 0.0 | 0 | swung + swing mark | swung eighths 55, none 45 | 130 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | A | 141 | 78.7 | 78.7 | 97.4 | 9.2 | 12.1 | 0.0 | 0.0 | 0 | swung + swing mark | swung eighths 58, none 39, sixteenths 3 | 131 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | B | 141 | 78.0 | 78.0 | 85.9 | 19.1 | 2.8 | 0.0 | 0.0 | 0 | swung + swing mark | swung eighths 58, none 42 | 130 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | C | 141 | 86.5 | 86.5 | 79.7 | 3.5 | 8.5 | 1.4 | 0.0 | 0 | simple | eighths 53, none 26, sixteenths 18, triplets 3 | 130 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | D | 141 | 87.9 | 87.9 | 99.2 | 5.0 | 7.1 | 0.0 | 0.0 | 0 | swung + swing mark | none 50, swung eighths 50 | 130 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | E1 | 141 | 70.9 | 70.9 | 95.2 | 21.3 | 7.8 | 0.0 | 0.0 | 0 | simple | eighths 48, none 44, triplets 8 | 130 4/4 vs 130 4/4 | yes |
| 00_Jazz2-187-F#_comp | O | 242 | 90.5 | 90.5 | 81.1 | 0.0 | 4.5 | 4.5 | 0.4 | 0 | simple | none 71, eighths 24, sixteenths 5 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | A | 242 | 41.7 | 41.7 | 81.5 | 30.6 | 24.4 | 3.3 | 0.0 | 0 | simple | none 67, eighths 30, sixteenths 4 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | B | 242 | 67.8 | 67.8 | 75.2 | 24.4 | 3.7 | 4.1 | 0.0 | 0 | simple | none 68, eighths 30, sixteenths 3 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | C | 242 | 67.8 | 67.8 | 84.1 | 12.0 | 16.5 | 3.7 | 0.0 | 0 | simple | none 72, eighths 25, sixteenths 4 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | D | 242 | 75.2 | 75.2 | 75.8 | 15.7 | 4.5 | 4.5 | 0.0 | 0 | simple | none 70, eighths 25, sixteenths 5 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | E1 | 242 | 75.2 | 75.2 | 71.7 | 18.2 | 6.2 | 0.4 | 0.0 | 0 | simple | none 70, eighths 30 | 187 4/4 vs 187 4/4 | yes |
| 01_Jazz3-150-C_comp | O | 145 | 78.6 | 78.6 | 94.2 | 0.0 | 16.6 | 4.8 | 0.0 | 0 | simple | none 84, eighths 13, sixteenths 3 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | A | 145 | 61.4 | 61.4 | 89.9 | 14.5 | 24.1 | 0.0 | 0.0 | 0 | simple | none 75, eighths 23, sixteenths 2 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | B | 145 | 86.2 | 86.2 | 67.6 | 9.0 | 4.8 | 0.0 | 0.0 | 0 | swung + swing mark | none 80, swung eighths 20 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | C | 145 | 64.1 | 64.1 | 65.0 | 3.4 | 30.3 | 2.1 | 0.0 | 0 | simple | eighths 65, none 32, sixteenths 3 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | D | 145 | 74.5 | 74.5 | 85.0 | 9.0 | 13.1 | 3.4 | 0.0 | 0 | simple | none 84, sixteenths 8, eighths 8 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | E1 | 145 | 81.4 | 81.4 | 79.7 | 17.2 | 0.7 | 0.7 | 0.0 | 0 | simple | none 78, eighths 22 | 150 4/4 vs 150 4/4 | yes |
| 02_Rock2-85-F_comp | O | 270 | 79.3 | 79.3 | 96.0 | 0.0 | 20.7 | 0.0 | 0.0 | 0 | simple | none 49, eighths 40, sixteenths 7, triplets 4 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | A | 270 | 58.5 | 58.5 | 75.6 | 23.0 | 18.5 | 0.0 | 0.0 | 0 | simple | eighths 40, none 33, sixteenths 13, sextuplets 10, triplets 3 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | B | 270 | 56.3 | 56.3 | 86.9 | 33.7 | 9.6 | 0.4 | 0.0 | 0 | simple | none 52, eighths 40, sixteenths 8 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | C | 270 | 62.2 | 62.2 | 86.2 | 16.7 | 21.1 | 0.0 | 0.0 | 0 | simple | eighths 55, none 39, sixteenths 4, triplets 2 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | D | 270 | 69.6 | 69.6 | 84.7 | 13.0 | 17.4 | 0.0 | 0.0 | 0 | simple | none 55, eighths 38, sixteenths 7 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | E1 | 270 | 62.2 | 62.2 | 88.0 | 25.9 | 11.9 | 0.0 | 0.0 | 0 | simple | eighths 53, none 42, sixteenths 5 | 85 4/4 vs 85 4/4 | yes |
| 03_Rock3-117-Bb_comp | O | 241 | 81.7 | 81.7 | 86.8 | 0.0 | 12.9 | 2.5 | 2.9 | 0 | simple | eighths 48, none 43, sixteenths 7, sextuplets 3 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | A | 241 | 67.2 | 67.2 | 76.4 | 18.3 | 11.2 | 2.1 | 1.2 | 0 | simple | none 51, eighths 46, sixteenths 3 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | B | 241 | 77.2 | 77.2 | 72.7 | 15.4 | 5.0 | 0.8 | 1.7 | 0 | simple | none 63, eighths 31, sixteenths 6 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | C | 241 | 74.7 | 74.7 | 79.6 | 7.5 | 15.8 | 0.4 | 1.7 | 0 | simple | eighths 48, none 48, sixteenths 5 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | D | 241 | 75.5 | 75.5 | 83.1 | 12.0 | 8.3 | 2.1 | 2.1 | 0 | simple | none 54, eighths 43, sixteenths 2, sextuplets 2 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | E1 | 241 | 63.5 | 63.5 | 76.5 | 28.6 | 6.2 | 0.4 | 1.2 | 0 | simple | none 59, eighths 34, sixteenths 7 | 117 4/4 vs 117 4/4 | yes |
| 04_SS1-100-C#_comp | O | 162 | 84.6 | 84.6 | 97.9 | 0.0 | 14.8 | 0.6 | 0.0 | 0 | simple | sixteenths 62, eighths 23, none 13, sextuplets 2 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | A | 162 | 75.3 | 75.3 | 60.7 | 5.6 | 16.0 | 3.1 | 0.0 | 0 | simple | sixteenths 53, eighths 22, none 20, triplets 4 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | B | 162 | 72.2 | 72.2 | 92.9 | 11.1 | 16.0 | 0.6 | 0.0 | 0 | simple | sixteenths 87, eighths 6, none 4, sextuplets 2 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | C | 162 | 80.9 | 80.9 | 88.5 | 6.2 | 12.3 | 0.6 | 0.0 | 0 | simple | sixteenths 83, none 9, eighths 6, triplets 2 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | D | 162 | 81.5 | 81.5 | 93.6 | 8.0 | 8.6 | 1.2 | 0.6 | 0 | simple | sixteenths 65, eighths 20, none 13, triplets 2 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | E1 | 162 | 75.9 | 75.9 | 88.5 | 11.7 | 11.7 | 0.6 | 0.0 | 0 | simple | sixteenths 94, none 4, eighths 2 | 100 4/4 vs 100 4/4 | yes |
| 05_SS2-107-Ab_comp | O | 222 | 92.3 | 92.3 | 74.0 | 0.0 | 7.7 | 0.0 | 0.0 | 0 | simple | eighths 90, none 8, sixteenths 2 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | A | 222 | 76.6 | 76.6 | 69.4 | 9.9 | 13.5 | 0.0 | 0.0 | 0 | simple | eighths 62, sixteenths 23, none 11, triplets 3 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | B | 222 | 92.3 | 92.3 | 69.5 | 3.6 | 4.1 | 0.0 | 0.0 | 0 | simple | eighths 80, none 20 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | C | 222 | 89.6 | 89.6 | 70.8 | 1.8 | 8.6 | 0.0 | 0.0 | 0 | simple | eighths 78, sixteenths 16, none 6 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | D | 222 | 89.2 | 89.2 | 73.1 | 5.0 | 5.9 | 0.0 | 0.0 | 0 | simple | eighths 88, none 10, sixteenths 2 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | E1 | 222 | 78.8 | 78.8 | 79.9 | 5.0 | 16.2 | 0.0 | 0.0 | 0 | simple | eighths 89, none 11 | 107 4/4 vs 107 4/4 | yes |
| 03_BN1-147-Gb_solo | O | 64 | 82.8 | 82.8 | 96.4 | 0.0 | 14.1 | 3.1 | 0.0 | 0 | simple | eighths 76, none 24 | 147 4/4 vs 147 4/4 | yes |
| 03_BN1-147-Gb_solo | A | 64 | 82.8 | 82.8 | 88.3 | 12.5 | 0.0 | 4.7 | 0.0 | 0 | simple | eighths 71, none 24, sixteenths 5 | 147 4/4 vs 147 4/4 | yes |
| 03_BN1-147-Gb_solo | B | 64 | 82.8 | 82.8 | 91.4 | 4.7 | 9.4 | 3.1 | 0.0 | 0 | simple | eighths 78, none 23 | 147 4/4 vs 147 4/4 | yes |
| 03_BN1-147-Gb_solo | C | 64 | 82.8 | 82.8 | 91.4 | 4.7 | 9.4 | 3.1 | 0.0 | 0 | simple | eighths 79, none 21 | 147 4/4 vs 147 4/4 | yes |
| 03_BN1-147-Gb_solo | D | 64 | 79.7 | 79.7 | 91.1 | 7.8 | 9.4 | 3.1 | 0.0 | 0 | simple | eighths 77, none 23 | 147 4/4 vs 147 4/4 | yes |
| 03_BN1-147-Gb_solo | E1 | 64 | 84.4 | 84.4 | 91.5 | 6.3 | 6.3 | 3.1 | 0.0 | 0 | simple | eighths 78, none 23 | 147 4/4 vs 147 4/4 | yes |
| 04_BN2-166-Ab_solo | O | 48 | 85.4 | 85.4 | 85.4 | 0.0 | 0.0 | 14.6 | 0.0 | 0 | simple | eighths 57, none 38, sixteenths 5 | 166 4/4 vs 166 4/4 | yes |
| 04_BN2-166-Ab_solo | A | 48 | 87.5 | 87.5 | 84.0 | 4.2 | 0.0 | 8.3 | 0.0 | 0 | simple | eighths 52, none 36, sixteenths 10, triplets 2 | 166 4/4 vs 166 4/4 | yes |
| 04_BN2-166-Ab_solo | B | 48 | 64.6 | 64.6 | 77.5 | 10.4 | 14.6 | 10.4 | 0.0 | 0 | simple | eighths 50, none 41, sixteenths 6, triplets 3 | 166 4/4 vs 166 4/4 | yes |
| 04_BN2-166-Ab_solo | C | 48 | 83.3 | 83.3 | 83.3 | 6.3 | 0.0 | 10.4 | 0.0 | 0 | simple | eighths 54, none 37, sixteenths 7, triplets 2 | 166 4/4 vs 166 4/4 | yes |
| 04_BN2-166-Ab_solo | D | 48 | 85.4 | 85.4 | 89.1 | 4.2 | 2.1 | 8.3 | 0.0 | 0 | simple | eighths 53, none 35, sixteenths 13 | 166 4/4 vs 166 4/4 | yes |
| 04_BN2-166-Ab_solo | E1 | 48 | 64.6 | 64.6 | 83.8 | 12.5 | 16.7 | 6.3 | 0.0 | 0 | simple | eighths 53, none 41, sixteenths 6 | 166 4/4 vs 166 4/4 | yes |
| 05_Funk1-97-C_solo | O | 58 | 63.8 | 63.8 | 67.3 | 0.0 | 5.2 | 31.0 | 0.0 | 0 | simple | sixteenths 35, eighths 30, sextuplets 15, triplets 10, none 10 | 97 4/4 vs 97 4/4 | yes |
| 05_Funk1-97-C_solo | A | 58 | 63.8 | 63.8 | 69.8 | 10.3 | 0.0 | 25.9 | 0.0 | 0 | simple | sixteenths 47, triplets 26, eighths 11, none 11, sextuplets 5 | 97 4/4 vs 97 4/4 | yes |
| 05_Funk1-97-C_solo | B | 58 | 58.6 | 58.6 | 69.4 | 6.9 | 10.3 | 24.1 | 0.0 | 0 | simple | sixteenths 38, eighths 24, none 24, triplets 14 | 97 4/4 vs 97 4/4 | yes |
| 05_Funk1-97-C_solo | C | 58 | 65.5 | 65.5 | 64.4 | 5.2 | 5.2 | 24.1 | 0.0 | 0 | simple | sixteenths 46, eighths 29, triplets 13, none 13 | 97 4/4 vs 97 4/4 | yes |
| 05_Funk1-97-C_solo | D | 58 | 62.1 | 62.1 | 65.5 | 5.2 | 1.7 | 31.0 | 0.0 | 0 | simple | sixteenths 40, eighths 20, none 15, triplets 15, sextuplets 10 | 97 4/4 vs 97 4/4 | yes |
| 05_Funk1-97-C_solo | E1 | 58 | 65.5 | 65.5 | 77.6 | 3.4 | 12.1 | 19.0 | 0.0 | 0 | simple | sixteenths 67, eighths 17, none 11, sextuplets 6 | 97 4/4 vs 97 4/4 | yes |
| 00_Funk2-108-Eb_solo | O | 121 | 56.2 | 56.2 | 84.0 | 0.0 | 33.1 | 10.7 | 0.0 | 0 | simple | eighths 54, none 22, sixteenths 14, sextuplets 6, triplets 4 | 108 4/4 vs 108 4/4 | yes |
| 00_Funk2-108-Eb_solo | A | 121 | 64.5 | 64.5 | 77.2 | 19.0 | 3.3 | 13.2 | 0.0 | 0 | simple | eighths 54, sixteenths 18, none 18, sextuplets 5, triplets 5 | 108 4/4 vs 108 4/4 | yes |
| 00_Funk2-108-Eb_solo | B | 121 | 52.1 | 52.1 | 81.8 | 13.2 | 25.6 | 9.1 | 0.0 | 0 | simple | eighths 53, none 26, sixteenths 15, sextuplets 4, triplets 2 | 108 4/4 vs 108 4/4 | yes |
| 00_Funk2-108-Eb_solo | C | 121 | 52.9 | 52.9 | 71.1 | 5.0 | 28.1 | 14.0 | 0.0 | 0 | simple | eighths 58, none 20, sixteenths 12, sextuplets 10 | 108 4/4 vs 108 4/4 | yes |
| 00_Funk2-108-Eb_solo | D | 121 | 52.1 | 52.1 | 79.7 | 12.4 | 26.4 | 9.1 | 0.0 | 0 | simple | eighths 58, none 22, sixteenths 12, sextuplets 6, triplets 2 | 108 4/4 vs 108 4/4 | yes |
| 00_Funk2-108-Eb_solo | E1 | 121 | 50.4 | 50.4 | 73.5 | 10.7 | 28.1 | 10.7 | 0.0 | 0 | simple | eighths 62, none 21, sixteenths 8, sextuplets 6, triplets 4 | 108 4/4 vs 108 4/4 | yes |
| 01_Funk3-112-C#_solo | O | 167 | 71.3 | 71.3 | 93.7 | 0.0 | 24.0 | 4.8 | 0.0 | 0 | simple | sixteenths 54, eighths 25, none 19, triplets 2 | 112 4/4 vs 112 4/4 | yes |
| 01_Funk3-112-C#_solo | A | 167 | 84.4 | 84.4 | 88.1 | 12.6 | 0.0 | 3.0 | 0.0 | 0 | simple | sixteenths 57, eighths 30, none 11, triplets 2 | 112 4/4 vs 112 4/4 | yes |
| 01_Funk3-112-C#_solo | B | 167 | 57.5 | 57.5 | 88.1 | 12.6 | 28.1 | 1.8 | 0.0 | 0 | simple | sixteenths 60, eighths 23, none 15, triplets 2 | 112 4/4 vs 112 4/4 | yes |
| 01_Funk3-112-C#_solo | C | 167 | 65.3 | 65.3 | 82.0 | 8.4 | 19.2 | 7.2 | 0.0 | 0 | simple | sixteenths 51, eighths 30, none 12, triplets 7 | 112 4/4 vs 112 4/4 | yes |
| 01_Funk3-112-C#_solo | D | 167 | 64.1 | 64.1 | 84.9 | 9.6 | 21.6 | 4.8 | 0.0 | 0 | simple | sixteenths 55, eighths 28, none 12, triplets 5 | 112 4/4 vs 112 4/4 | yes |
| 01_Funk3-112-C#_solo | E1 | 167 | 61.7 | 61.7 | 88.0 | 11.4 | 26.9 | 0.0 | 0.0 | 0 | simple | sixteenths 66, eighths 20, none 14 | 112 4/4 vs 112 4/4 | yes |
| 02_Jazz1-200-B_solo | O | 42 | 90.5 | 90.5 | 95.0 | 0.0 | 4.8 | 4.8 | 0.0 | 0 | simple | none 89, eighths 8, triplets 3 | 199 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | A | 42 | 90.5 | 90.5 | 86.4 | 4.8 | 0.0 | 4.8 | 0.0 | 0 | simple | none 85, eighths 15 | 200 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | B | 42 | 73.8 | 73.8 | 91.2 | 9.5 | 11.9 | 4.8 | 0.0 | 0 | simple | none 94, eighths 6 | 201 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | C | 42 | 90.5 | 90.5 | 86.4 | 0.0 | 0.0 | 9.5 | 0.0 | 0 | simple | none 85, eighths 10, sixteenths 5 | 200 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | D | 42 | 85.7 | 85.7 | 90.0 | 2.4 | 4.8 | 7.1 | 0.0 | 0 | simple | none 89, eighths 11 | 199 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | E1 | 42 | 85.7 | 85.7 | 85.7 | 9.5 | 2.4 | 2.4 | 0.0 | 0 | simple | none 90, eighths 10 | 200 4/4 vs 200 4/4 | yes |
| 03_Jazz3-137-Eb_solo | O | 97 | 95.9 | 95.9 | 98.9 | 0.0 | 3.1 | 1.0 | 0.0 | 0 | swung + swing mark | swung eighths 86, triplets 9, none 5 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | A | 97 | 93.8 | 93.8 | 95.8 | 2.1 | 1.0 | 3.1 | 0.0 | 0 | swung + swing mark | swung eighths 85, none 7, triplets 7, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | B | 97 | 90.7 | 90.7 | 95.7 | 1.0 | 5.2 | 3.1 | 0.0 | 0 | swung + swing mark | swung eighths 86, triplets 7, none 5, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | C | 97 | 95.9 | 95.9 | 98.9 | 1.0 | 2.1 | 1.0 | 0.0 | 0 | swung + swing mark | swung eighths 84, triplets 9, none 5, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | D | 97 | 93.8 | 93.8 | 96.8 | 1.0 | 2.1 | 3.1 | 0.0 | 0 | swung + swing mark | swung eighths 86, triplets 7, none 5, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | E1 | 97 | 86.6 | 86.6 | 92.3 | 7.2 | 5.2 | 1.0 | 0.0 | 0 | swung + swing mark | swung eighths 77, triplets 12, none 5, sixteenths 5 | 137 4/4 vs 137 4/4 | yes |
| 04_Rock1-90-C#_solo | O | 74 | 86.5 | 86.5 | 91.4 | 0.0 | 5.4 | 8.1 | 0.0 | 0 | simple | eighths 76, sixteenths 18, triplets 3, none 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | A | 74 | 82.4 | 82.4 | 76.3 | 6.8 | 1.4 | 9.5 | 0.0 | 0 | simple | eighths 66, sixteenths 26, triplets 3, sextuplets 3, none 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | B | 74 | 70.3 | 70.3 | 81.3 | 9.5 | 12.2 | 8.1 | 0.0 | 0 | simple | eighths 74, sixteenths 18, none 6, triplets 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | C | 74 | 78.4 | 78.4 | 81.7 | 4.1 | 10.8 | 6.8 | 0.0 | 0 | simple | eighths 74, sixteenths 18, none 6, triplets 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | D | 74 | 78.4 | 78.4 | 82.9 | 9.5 | 5.4 | 6.8 | 0.0 | 0 | simple | eighths 66, sixteenths 23, none 9, triplets 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | E1 | 74 | 71.6 | 71.6 | 81.5 | 12.2 | 9.5 | 6.8 | 0.0 | 0 | simple | eighths 69, sixteenths 23, none 6, triplets 3 | 90 4/4 vs 90 4/4 | yes |
| 05_Rock2-142-D_solo | O | 86 | 73.3 | 73.3 | 82.9 | 0.0 | 11.6 | 15.1 | 0.0 | 0 | simple | eighths 84, none 14, sixteenths 2 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | A | 86 | 79.1 | 79.1 | 76.4 | 5.8 | 1.2 | 14.0 | 0.0 | 0 | simple | eighths 78, none 13, sixteenths 9 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | B | 86 | 69.8 | 69.8 | 80.0 | 8.1 | 10.5 | 11.6 | 0.0 | 0 | simple | eighths 81, none 13, sixteenths 6 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | C | 86 | 76.7 | 76.7 | 79.5 | 1.2 | 9.3 | 12.8 | 0.0 | 0 | simple | eighths 80, sixteenths 10, none 10 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | D | 86 | 73.3 | 73.3 | 80.8 | 7.0 | 9.3 | 10.5 | 0.0 | 0 | simple | eighths 79, none 15, sixteenths 6 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | E1 | 86 | 70.9 | 70.9 | 80.3 | 5.8 | 14.0 | 9.3 | 0.0 | 0 | simple | eighths 79, none 15, sixteenths 6 | 142 4/4 vs 142 4/4 | yes |
| 00_Rock3-148-C_solo | O | 146 | 34.2 | 34.2 | 74.6 | 0.0 | 54.1 | 11.6 | 0.0 | 0 | simple | eighths 57, none 33, sixteenths 6, triplets 4 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | A | 146 | 39.0 | 39.0 | 54.8 | 45.9 | 0.0 | 15.1 | 0.0 | 0 | simple | eighths 46, none 31, triplets 11, sixteenths 8, sextuplets 3 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | B | 146 | 30.8 | 30.8 | 62.5 | 13.0 | 45.9 | 10.3 | 0.0 | 0 | simple | eighths 57, none 26, triplets 11, sixteenths 7 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | C | 146 | 30.1 | 30.1 | 64.7 | 8.2 | 51.4 | 10.3 | 0.0 | 0 | simple | eighths 55, none 32, sixteenths 9, triplets 4 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | D | 146 | 33.6 | 33.6 | 73.1 | 9.6 | 47.9 | 8.9 | 0.0 | 0 | simple | eighths 63, none 29, sixteenths 6, triplets 2 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | E1 | 146 | 30.8 | 30.8 | 57.7 | 14.4 | 42.5 | 12.3 | 0.0 | 0 | simple | eighths 68, none 22, triplets 7, sixteenths 3 | 148 4/4 vs 148 4/4 | yes |
| 01_SS2-88-F_solo | O | 154 | 35.1 | 35.1 | 54.0 | 0.0 | 35.1 | 29.9 | 0.0 | 0 | simple | sixteenths 38, eighths 23, none 21, triplets 19 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | A | 154 | 64.3 | 64.3 | 64.7 | 8.4 | 1.9 | 25.3 | 0.0 | 0 | simple | triplets 34, sixteenths 30, none 18, eighths 10, sextuplets 8 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | B | 154 | 31.8 | 31.8 | 56.3 | 5.8 | 39.0 | 23.4 | 0.0 | 0 | simple | sixteenths 36, none 23, eighths 20, triplets 20 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | C | 154 | 35.7 | 35.7 | 56.7 | 6.5 | 37.7 | 20.1 | 0.0 | 0 | simple | sixteenths 26, none 24, eighths 22, triplets 22, sextuplets 6 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | D | 154 | 30.5 | 30.5 | 50.5 | 5.2 | 36.4 | 27.9 | 0.0 | 0 | simple | sixteenths 38, eighths 21, triplets 19, none 17, sextuplets 4 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | E1 | 154 | 37.7 | 37.7 | 61.7 | 7.1 | 35.7 | 19.5 | 0.0 | 0 | simple | triplets 30, sixteenths 26, eighths 22, none 17, sextuplets 4 | 88 4/4 vs 88 4/4 | yes |
| 02_SS3-84-Bb_solo | O | 123 | 57.7 | 57.7 | 72.4 | 0.0 | 20.3 | 22.0 | 0.0 | 0 | simple | triplets 36, sixteenths 25, eighths 23, none 16 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | A | 123 | 76.4 | 76.4 | 79.7 | 8.9 | 0.0 | 14.6 | 0.0 | 0 | simple | triplets 56, none 15, sixteenths 15, eighths 15 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | B | 123 | 56.1 | 56.1 | 73.4 | 4.1 | 21.1 | 18.7 | 0.0 | 0 | simple | triplets 36, sixteenths 26, none 19, eighths 19 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | C | 123 | 61.0 | 61.0 | 76.5 | 2.4 | 19.5 | 17.1 | 0.0 | 0 | simple | triplets 45, sixteenths 20, eighths 20, none 16 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | D | 123 | 56.9 | 56.9 | 70.0 | 1.6 | 18.7 | 22.8 | 0.0 | 0 | simple | triplets 36, sixteenths 27, eighths 20, none 18 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | E1 | 123 | 67.5 | 67.5 | 82.2 | 3.3 | 15.4 | 13.8 | 0.0 | 0 | simple | triplets 48, sixteenths 20, none 18, eighths 14 | 84 4/4 vs 84 4/4 | yes |

bench page % and right % are equal by construction (checked). Subdivision share is over the beats that hold a note in the pulse's own reading (`readings`/`choose`, recomputed as findRhythm does; tempo, meter and swing were checked equal to the score's).

## Tick differences (written − truth, in sixteenths; 1 sixteenth = 3 ticks)

| Difference | O comp tick-off | O comp strum-collapsed | O solo tick-off | A comp tick-off | A comp strum-collapsed | A solo tick-off | B comp tick-off | B comp strum-collapsed | B solo tick-off | C comp tick-off | C comp strum-collapsed | C solo tick-off | D comp tick-off | D comp strum-collapsed | D solo tick-off | E1 comp tick-off | E1 comp strum-collapsed | E1 solo tick-off |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| -4 ticks (not a sixteenth) | 0 | 0 | 1 | 0 | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 1 |
| -1 sixteenths | 6 | 28 | 33 | 9 | 20 | 31 | 6 | 23 | 29 | 16 | 32 | 39 | 8 | 28 | 28 | 10 | 23 | 30 |
| -2 ticks (not a sixteenth) | 3 | 0 | 9 | 6 | 0 | 14 | 2 | 0 | 6 | 2 | 0 | 7 | 4 | 0 | 8 | 10 | 0 | 5 |
| -1 ticks (not a sixteenth) | 1 | 0 | 16 | 1 | 0 | 18 | 1 | 0 | 12 | 0 | 0 | 12 | 0 | 0 | 11 | 3 | 0 | 12 |
| +1 ticks (not a sixteenth) | 14 | 0 | 36 | 9 | 0 | 29 | 11 | 0 | 32 | 11 | 0 | 30 | 14 | 0 | 39 | 8 | 0 | 24 |
| +2 ticks (not a sixteenth) | 3 | 0 | 39 | 3 | 0 | 31 | 0 | 0 | 30 | 1 | 0 | 31 | 5 | 0 | 38 | 2 | 0 | 25 |
| +1 sixteenths | 26 | 14 | 25 | 15 | 5 | 20 | 9 | 10 | 18 | 10 | 3 | 17 | 25 | 10 | 20 | 5 | 1 | 12 |
| +4 ticks (not a sixteenth) | 0 | 1 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 2 | 1 | 0 | 0 |

Counts of notes. Differences are written tick (after the whole-beat offset) minus the truth tick the note was assigned; a bar boundary does not matter here.

## Written notes with no truth note (extras)

| Kind | O comp | O solo | A comp | A solo | B comp | B solo | C comp | C solo | D comp | D solo | E1 comp | E1 solo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| double (same pitch written twice) | 1 | 0 | 2 | 2 | 1 | 0 | 2 | 1 | 1 | 0 | 1 | 0 |
| model's spurious note (no truth) | 0 | 0 | 79 | 53 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| octave error | 136 | 0 | 189 | 0 | 240 | 0 | 195 | 0 | 172 | 0 | 145 | 0 |
| re-attack of a ringing note | 41 | 0 | 105 | 19 | 124 | 8 | 82 | 3 | 90 | 4 | 307 | 7 |
| semitone/tone error | 18 | 0 | 21 | 28 | 75 | 18 | 61 | 22 | 39 | 9 | 66 | 25 |
| writer-added (chord fill / unmatched) | 36 | 0 | 35 | 0 | 197 | 24 | 386 | 46 | 122 | 32 | 410 | 61 |

Totals written per group for scale: O comp 2528, O solo 911, A comp 2120, A solo 1107, B comp 2590, B solo 851, C comp 2741, C solo 943, D comp 2528, D solo 904, E1 comp 2830, E1 solo 909.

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
| all | 77.5 → 79.4 | 70.0 → 71.1 | 133 of 3762 (3.5%) |
| comp | 85.6 → 86.4 | 64.2 → 64.3 | 67 of 2582 (2.6%) |
| solo | 69.4 → 72.5 | 75.7 → 77.9 | 66 of 1180 (5.6%) |

| Clip | Notes | Median ms | IQR ms | IQR width | Notes changing tick | O right shifted | A right shifted |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | 133 | 23.6 | 10.1 to 38.4 | 28.3 | 2 | 87.2 → 86.5 | 67.7 → 63.9 |
| 01_BN2-131-B_comp | 205 | 12.9 | -5.3 to 28.6 | 33.9 | 13 | 91.2 → 86.3 | 72.2 → 68.8 |
| 02_BN3-154-E_comp | 243 | 22.7 | 7.2 to 33.5 | 26.3 | 21 | 86.4 → 86.0 | 53.5 → 53.5 |
| 03_Funk1-114-Ab_comp | 174 | 20.3 | 5.6 to 33.2 | 27.6 | 7 | 81.6 → 86.2 | 59.2 → 61.5 |
| 04_Funk3-98-A_comp | 404 | 12.1 | -3.0 to 34.2 | 37.1 | 14 | 81.2 → 83.2 | 58.7 → 59.2 |
| 05_Jazz1-130-D_comp | 141 | -19.1 | -36.5 to -0.9 | 35.6 | 0 | 92.9 → 92.9 | 78.7 → 77.3 |
| 00_Jazz2-187-F#_comp | 242 | -6.6 | -18.9 to 8.5 | 27.4 | 1 | 90.5 → 93.8 | 41.7 → 43.4 |
| 01_Jazz3-150-C_comp | 145 | 6.4 | -3.8 to 19.0 | 22.9 | 0 | 78.6 → 80.7 | 61.4 → 61.4 |
| 02_Rock2-85-F_comp | 270 | 23.6 | 9.0 to 36.7 | 27.7 | 0 | 79.3 → 81.1 | 58.5 → 58.5 |
| 03_Rock3-117-Bb_comp | 241 | 27.9 | 14.1 to 40.1 | 26.1 | 8 | 81.7 → 83.8 | 67.2 → 69.3 |
| 04_SS1-100-C#_comp | 162 | 23.5 | 11.3 to 36.5 | 25.2 | 1 | 84.6 → 84.0 | 75.3 → 78.4 |
| 05_SS2-107-Ab_comp | 222 | -0.3 | -14.6 to 9.5 | 24.1 | 0 | 92.3 → 92.3 | 76.6 → 77.0 |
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
| A comp, chords+strums | 2582 | 62.8 | 76.5 | 68.9 | 20.8 | 13.8 | 1.7 | 1.0 | 87.9 | 64.7 | 19.5 | 14.5 | 1.2 | 0.1 |
| A comp, piano | 2582 | 49.0 | 62.4 | 54.9 | 9.9 | 38.3 | 2.0 | 0.9 | 87.9 | 51.0 | 9.2 | 38.1 | 1.6 | 0.1 |
| A comp, line | 2582 | 21.0 | 60.6 | 31.2 | 10.1 | 67.4 | 1.5 | 0.0 | 87.9 | 21.9 | 9.3 | 67.7 | 1.0 | 0.0 |
| B comp, chords+strums | 2582 | 73.2 | 74.0 | 73.6 | 17.9 | 6.4 | 1.1 | 1.3 | 87.9 | 75.0 | 17.5 | 6.4 | 0.8 | 0.2 |
| B comp, piano | 2582 | 35.3 | 82.9 | 49.5 | 19.3 | 44.7 | 0.4 | 0.3 | 87.9 | 36.8 | 18.6 | 44.3 | 0.2 | 0.1 |
| B comp, line | 2582 | 17.8 | 83.0 | 29.3 | 19.3 | 62.5 | 0.4 | 0.0 | 87.9 | 18.6 | 18.5 | 62.6 | 0.3 | 0.0 |
| C comp, chords+strums | 2582 | 75.1 | 70.8 | 72.9 | 8.2 | 13.7 | 1.5 | 1.4 | 87.9 | 76.4 | 7.9 | 14.4 | 1.1 | 0.2 |
| C comp, piano | 2582 | 62.5 | 69.3 | 65.8 | 8.8 | 26.2 | 1.5 | 0.9 | 87.9 | 65.0 | 8.3 | 25.2 | 1.3 | 0.2 |
| C comp, line | 2582 | 24.3 | 73.6 | 36.6 | 8.9 | 66.0 | 0.8 | 0.0 | 87.9 | 24.9 | 8.4 | 66.3 | 0.4 | 0.0 |
| D comp, chords+strums | 2582 | 77.8 | 79.5 | 78.7 | 10.6 | 7.9 | 2.2 | 1.5 | 87.9 | 79.6 | 10.1 | 8.4 | 1.6 | 0.2 |
| D comp, piano | 2582 | 58.3 | 88.0 | 70.1 | 11.3 | 28.1 | 1.5 | 0.8 | 87.9 | 60.8 | 10.5 | 27.3 | 1.2 | 0.2 |
| D comp, line | 2582 | 23.4 | 83.2 | 36.6 | 11.3 | 64.3 | 1.0 | 0.0 | 87.9 | 23.9 | 10.5 | 65.1 | 0.5 | 0.0 |
| E1 comp, chords+strums | 2582 | 71.2 | 67.1 | 69.1 | 18.3 | 8.1 | 1.5 | 0.9 | 87.9 | 73.2 | 17.4 | 8.4 | 0.8 | 0.1 |
| E1 comp, piano | 2582 | 47.0 | 83.8 | 60.2 | 20.0 | 32.1 | 0.5 | 0.4 | 87.9 | 49.4 | 18.8 | 31.5 | 0.2 | 0.1 |
| E1 comp, line | 2582 | 25.5 | 82.8 | 39.0 | 20.4 | 53.6 | 0.5 | 0.0 | 87.9 | 26.9 | 19.2 | 53.6 | 0.3 | 0.0 |

### Chords + strums: what the chord reduction did to each truth note

A truth note's half bar's written chord = the pitches of written notes that overlap that half bar (written frame, `score.tickAt` of its played time).

| Category (share of all truth notes) | O comp | A comp |
| --- | --- | --- |
| in chord, no strum written at that time | 1.0 | 6.5 | 5.3 | 4.6 | 2.2 | 5.3 |
| in chord, strum at that time, other tick or pitch | 6.3 | 11.4 | 7.8 | 8.8 | 8.4 | 8.2 |
| in chord, strum at that time, right place | 82.8 | 60.8 | 71.8 | 73.1 | 76.1 | 68.0 |
| pitch not in the written chord of its half bar | 9.9 | 21.3 | 15.1 | 13.4 | 13.3 | 18.4 |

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
| A comp | none | 123 / 343 / 119 | 12 / 25 / 9 |  | 2 / 6 / 0 |  |  |  | 24 / 67 / 32 |
| A comp | eighths | 39 / 158 / 83 | 206 / 768 / 205 |  | 39 / 151 / 51 | 2 / 5 / 4 |  |  | 9 / 19 / 19 |
| A comp | late eighth only | 12 / 39 / 25 | 21 / 89 / 36 | 15 / 73 / 16 | 2 / 12 / 9 |  |  |  | 3 / 20 / 13 |
| A comp | sixteenths | 22 / 102 / 51 | 35 / 179 / 93 |  | 88 / 483 / 160 | 2 / 9 / 9 | 3 / 20 / 15 |  | 4 / 8 / 7 |
| A comp | triplets |  | 1 / 6 / 5 |  |  |  |  |  |  |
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
| eighths | 19 | 58 | 5 | 37 |
| none | 19 | 14 | 15 | 10 |
| sextuplets | 2 | 16 | 5 | 20 |
| sixteenths | 12 | 51 | 10 | 49 |
| swung eighths | 0 | 1 | 0 | 2 |
| triplets | 1 | 17 | 8 | 27 |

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

- right == bench.ts page for all 288 clip/system/variant runs (script throws otherwise).
- Clips where bench.ts's `write` could not pass the truth grid (no app analysis): none.
- Written notes without a played time (held chords): 56 (their time is `timeOf(start)`).
- Right matches whose played time is more than 60 ms from the truth onset (bench's page ignores time): 264 of 27802.
