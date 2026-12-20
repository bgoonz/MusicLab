# Where the GuitarSet page errors go (true beats as the known grid)

## Page recall, precision and F1 (base; main variant: comp = chords + strums, solo = line)

recall = right truth notes / truth notes; precision = written notes that are some truth note's `right` match / written notes in the bars the truth covers; counts summed over the 24 clips, F1 from the summed recall and precision. Checked equal to bench.ts's `pageMetrics` for every run.

| System        | Mode | Truth notes | Written notes | recall % | precision % | F1 % |
| ------------- | ---- | ----------- | ------------- | -------- | ----------- | ---- |
| O truth notes | comp | 2582        | 1963          | 61.9     | 81.4        | 70.3 |
| O truth notes | solo | 1180        | 911           | 60.8     | 78.8        | 68.7 |
| A Basic Pitch | comp | 2582        | 2963          | 60.3     | 52.5        | 56.1 |
| A Basic Pitch | solo | 1180        | 1107          | 65.3     | 69.6        | 67.3 |
| B guitar-gaps | comp | 2582        | 2098          | 55.1     | 67.8        | 60.8 |
| B guitar-gaps | solo | 1180        | 851           | 53.5     | 74.1        | 62.1 |
| C Dettato     | comp | 2582        | 2194          | 57.7     | 67.9        | 62.4 |
| C Dettato     | solo | 1180        | 943           | 57.1     | 71.5        | 63.5 |
| D YourMT3+    | comp | 2582        | 1963          | 57.6     | 75.8        | 65.4 |
| D YourMT3+    | solo | 1180        | 904           | 57.5     | 75.1        | 65.2 |

## Writer modes compared (4 runs: base, PARTIAL=all, PARTIAL=fresh, PARTIAL=loud)

Same table, one cell per writer mode (process.env.PARTIAL set before each write; the detailed sections below are for base only).

| System        | Mode | base: recall / precision / F1 % | PARTIAL=all: recall / precision / F1 % | PARTIAL=fresh: recall / precision / F1 % | PARTIAL=loud: recall / precision / F1 % |
| ------------- | ---- | ------------------------------- | -------------------------------------- | ---------------------------------------- | --------------------------------------- |
| O truth notes | comp | 61.9 / 81.4 / 70.3              | 83.7 / 85.4 / 84.5                     | 72.3 / 84.4 / 77.9                       | 83.7 / 85.4 / 84.5                      |
| O truth notes | solo | 60.8 / 78.8 / 68.7              | 60.8 / 78.8 / 68.7                     | 60.8 / 78.8 / 68.7                       | 60.8 / 78.8 / 68.7                      |
| A Basic Pitch | comp | 60.3 / 52.5 / 56.1              | 70.4 / 40.6 / 51.5                     | 62.3 / 49.5 / 55.1                       | 69.6 / 44.5 / 54.3                      |
| A Basic Pitch | solo | 65.3 / 69.6 / 67.3              | 65.3 / 69.6 / 67.3                     | 65.3 / 69.6 / 67.3                       | 65.3 / 69.6 / 67.3                      |
| B guitar-gaps | comp | 55.1 / 67.8 / 60.8              | 71.3 / 72.1 / 71.7                     | 61.4 / 71.3 / 66.0                       | 71.3 / 72.1 / 71.7                      |
| B guitar-gaps | solo | 53.5 / 74.1 / 62.1              | 53.5 / 74.1 / 62.1                     | 53.5 / 74.1 / 62.1                       | 53.5 / 74.1 / 62.1                      |
| C Dettato     | comp | 57.7 / 67.9 / 62.4              | 76.0 / 69.2 / 72.5                     | 67.6 / 68.2 / 67.9                       | 73.9 / 69.6 / 71.7                      |
| C Dettato     | solo | 57.1 / 71.5 / 63.5              | 57.1 / 71.5 / 63.5                     | 57.1 / 71.5 / 63.5                       | 57.1 / 71.5 / 63.5                      |
| D YourMT3+    | comp | 57.6 / 75.8 / 65.4              | 76.5 / 78.1 / 77.3                     | 66.0 / 77.3 / 71.2                       | 76.5 / 78.1 / 77.3                      |
| D YourMT3+    | solo | 57.5 / 75.1 / 65.2              | 57.5 / 75.1 / 65.2                     | 57.5 / 75.1 / 65.2                       | 57.5 / 75.1 / 65.2                      |

## The truth's feel per clip (measured, not assumed from the style)

For each truth onset, x = its fraction of its beat; for a common lean L (-60 to +60 ms, 5 ms steps, subtracted from every onset) the mean distance in ms to the nearest of the straight set {0, 1/4, 1/2, 3/4, 1} and the triplet set {0, 1/3, 2/3, 1}, over onsets whose nearest position in both sets is not the beat itself; each set takes its best L. Triplet feel = triplet error < 0.7 x straight error and at least 12 onsets counted (counted: at the best straight lean / at the best triplet lean). "unclear" = ratio from 0.6 to 1.0. The lean is not applied to the truth ticks.

| Clip                  | Mode | Style             | Tempo | Counted (s / t) | Straight err ms @ lean ms | Triplet err ms @ lean ms | Ratio | Verdict  | Flag    | Old (style) assumption | Verdict changed |
| --------------------- | ---- | ----------------- | ----- | --------------- | ------------------------- | ------------------------ | ----- | -------- | ------- | ---------------------- | --------------- |
| 00_BN1-129-Eb_comp    | comp | Bossa Nova        | 129   | 84 / 93         | 16.7 @ +25                | 26.3 @ -40               | 1.57  | straight |         | straight               |                 |
| 01_BN2-131-B_comp     | comp | Bossa Nova        | 131   | 108 / 121       | 22.0 @ +25                | 28.2 @ -45               | 1.28  | straight |         | straight               |                 |
| 02_BN3-154-E_comp     | comp | Bossa Nova        | 154   | 235 / 105       | 16.1 @ -60                | 29.0 @ +60               | 1.81  | straight |         | straight               |                 |
| 03_Funk1-114-Ab_comp  | comp | Funk              | 114   | 96 / 98         | 18.3 @ +15                | 37.3 @ +60               | 2.03  | straight |         | straight               |                 |
| 04_Funk3-98-A_comp    | comp | Funk              | 98    | 282 / 226       | 24.2 @ +20                | 43.9 @ -60               | 1.81  | straight |         | straight               |                 |
| 05_Jazz1-130-D_comp   | comp | Jazz              | 130   | 74 / 70         | 19.1 @ -60                | 18.0 @ -30               | 0.95  | straight | unclear | triplet                | CHANGED         |
| 00_Jazz2-187-F#\_comp | comp | Jazz              | 187   | 137 / 52        | 12.9 @ -60                | 16.5 @ -15               | 1.28  | straight |         | triplet                | CHANGED         |
| 01_Jazz3-150-C_comp   | comp | Jazz              | 150   | 32 / 26         | 17.6 @ -35                | 14.9 @ -5                | 0.85  | straight | unclear | triplet                | CHANGED         |
| 02_Rock2-85-F_comp    | comp | Rock              | 85    | 124 / 126       | 18.2 @ +20                | 44.1 @ -60               | 2.42  | straight |         | straight               |                 |
| 03_Rock3-117-Bb_comp  | comp | Rock              | 117   | 97 / 84         | 13.6 @ +25                | 36.3 @ -35               | 2.68  | straight |         | straight               |                 |
| 04_SS1-100-C#\_comp   | comp | Singer-Songwriter | 100   | 89 / 80         | 14.8 @ +25                | 35.3 @ -55               | 2.39  | straight |         | straight               |                 |
| 05_SS2-107-Ab_comp    | comp | Singer-Songwriter | 107   | 159 / 158       | 13.6 @ +0                 | 29.3 @ +60               | 2.16  | straight |         | straight               |                 |
| 03_BN1-147-Gb_solo    | solo | Bossa Nova        | 147   | 34 / 38         | 17.4 @ +25                | 23.2 @ -40               | 1.33  | straight |         | straight               |                 |
| 04_BN2-166-Ab_solo    | solo | Bossa Nova        | 166   | 28 / 34         | 16.1 @ +5                 | 25.5 @ +60               | 1.59  | straight |         | straight               |                 |
| 05_Funk1-97-C_solo    | solo | Funk              | 97    | 37 / 34         | 27.0 @ -35                | 42.2 @ +45               | 1.56  | straight |         | straight               |                 |
| 00_Funk2-108-Eb_solo  | solo | Funk              | 108   | 76 / 77         | 23.9 @ +15                | 36.8 @ -55               | 1.54  | straight |         | straight               |                 |
| 01_Funk3-112-C#\_solo | solo | Funk              | 112   | 104 / 88        | 16.6 @ +5                 | 32.8 @ -60               | 1.97  | straight |         | straight               |                 |
| 02_Jazz1-200-B_solo   | solo | Jazz              | 200   | 38 / 5          | 11.1 @ -60                | 17.1 @ +15               | 1.54  | straight |         | triplet                | CHANGED         |
| 03_Jazz3-137-Eb_solo  | solo | Jazz              | 137   | 65 / 62         | 18.5 @ -60                | 26.7 @ -10               | 1.45  | straight |         | triplet                | CHANGED         |
| 04_Rock1-90-C#\_solo  | solo | Rock              | 90    | 42 / 45         | 30.7 @ -10                | 48.2 @ +60               | 1.57  | straight |         | straight               |                 |
| 05_Rock2-142-D_solo   | solo | Rock              | 142   | 52 / 56         | 19.3 @ +25                | 28.7 @ -50               | 1.49  | straight |         | straight               |                 |
| 00_Rock3-148-C_solo   | solo | Rock              | 148   | 137 / 90        | 18.5 @ -60                | 29.5 @ -25               | 1.60  | straight |         | straight               |                 |
| 01_SS2-88-F_solo      | solo | Singer-Songwriter | 88    | 99 / 91         | 27.4 @ -60                | 33.8 @ +30               | 1.23  | straight |         | straight               |                 |
| 02_SS3-84-Bb_solo     | solo | Singer-Songwriter | 84    | 81 / 82         | 29.8 @ -45                | 24.3 @ +30               | 0.81  | straight | unclear | straight               |                 |

## Summary

- O comp (2582 notes, 1963 written): recall 62%, precision 81%, F1 70%; right 62%, no note, dropped by writer 34%, strum-collapsed 2%, tick-off 2%; 15% of notes sit on an ambiguous truth tick.
- O solo (1180 notes, 911 written): recall 61%, precision 79%, F1 69%; right 61%, no note, dropped by writer 23%, tick-off 16%; 24% of notes sit on an ambiguous truth tick.
- A comp (2582 notes, 2963 written): recall 60%, precision 53%, F1 56%; right 60%, no note, dropped by writer 26%, no note, never produced 9%, tick-off 3%; 15% of notes sit on an ambiguous truth tick.
- A solo (1180 notes, 1107 written): recall 65%, precision 70%, F1 67%; right 65%, tick-off 20%, no note, never produced 14%, no note, dropped by writer 1%; 24% of notes sit on an ambiguous truth tick.
- B comp (2582 notes, 2098 written): recall 55%, precision 68%, F1 61%; right 55%, no note, dropped by writer 23%, no note, never produced 18%, strum-collapsed 2%; 15% of notes sit on an ambiguous truth tick.
- B solo (1180 notes, 851 written): recall 53%, precision 74%, F1 62%; right 53%, no note, dropped by writer 23%, tick-off 14%, no note, never produced 9%; 24% of notes sit on an ambiguous truth tick.
- C comp (2582 notes, 2194 written): recall 58%, precision 68%, F1 62%; right 58%, no note, dropped by writer 31%, no note, never produced 8%, strum-collapsed 2%; 15% of notes sit on an ambiguous truth tick.
- C solo (1180 notes, 943 written): recall 57%, precision 71%, F1 63%; right 57%, no note, dropped by writer 21%, tick-off 17%, no note, never produced 5%; 24% of notes sit on an ambiguous truth tick.
- D comp (2582 notes, 1963 written): recall 58%, precision 76%, F1 65%; right 58%, no note, dropped by writer 28%, no note, never produced 11%, strum-collapsed 2%; 15% of notes sit on an ambiguous truth tick.
- D solo (1180 notes, 904 written): recall 58%, precision 75%, F1 65%; right 58%, no note, dropped by writer 20%, tick-off 15%, no note, never produced 7%; 24% of notes sit on an ambiguous truth tick.

Shares are of all truth notes; the first of the two column groups below counts every note, the second only notes whose truth tick is not a coin flip. Generated by tests/bench/guitarset/errors.ts from the caches; nothing was run through a model.

## Buckets by system and mode (comp: chords + strums; solo: line)

| Group  | Truth notes | right % (recall) | precision % | F1 % | no note: never produced % | no note: dropped by writer % | tick-off % | strum-collapsed % | unambiguous share % | right (unamb) % | never (unamb) % | dropped (unamb) % | tick-off (unamb) % | strum-coll. (unamb) % |
| ------ | ----------- | ---------------- | ----------- | ---- | ------------------------- | ---------------------------- | ---------- | ----------------- | ------------------- | --------------- | --------------- | ----------------- | ------------------ | --------------------- |
| O comp | 2582        | 61.9             | 81.4        | 70.3 | 0.0                       | 33.9                         | 1.9        | 2.4               | 84.8                | 64.2            | 0.0             | 34.4              | 1.0                | 0.5                   |
| O solo | 1180        | 60.8             | 78.8        | 68.7 | 0.0                       | 22.8                         | 16.4       | 0.0               | 76.4                | 68.8            | 0.0             | 22.6              | 8.5                | 0.0                   |
| A comp | 2582        | 60.3             | 52.5        | 56.1 | 9.3                       | 25.7                         | 2.7        | 2.0               | 84.8                | 62.6            | 8.9             | 26.3              | 1.8                | 0.4                   |
| A solo | 1180        | 65.3             | 69.6        | 67.3 | 14.0                      | 0.8                          | 20.0       | 0.0               | 76.4                | 73.5            | 12.8            | 0.6               | 13.2               | 0.0                   |
| B comp | 2582        | 55.1             | 67.8        | 60.8 | 17.8                      | 23.5                         | 1.4        | 2.2               | 84.8                | 57.1            | 17.5            | 23.8              | 1.1                | 0.5                   |
| B solo | 1180        | 53.5             | 74.1        | 62.1 | 8.7                       | 23.3                         | 14.5       | 0.0               | 76.4                | 61.9            | 8.3             | 22.5              | 7.2                | 0.0                   |
| C comp | 2582        | 57.7             | 67.9        | 62.4 | 8.3                       | 30.8                         | 1.1        | 2.1               | 84.8                | 59.2            | 7.9             | 31.8              | 0.7                | 0.4                   |
| C solo | 1180        | 57.1             | 71.5        | 63.5 | 5.0                       | 21.0                         | 16.9       | 0.0               | 76.4                | 65.0            | 4.7             | 20.8              | 9.5                | 0.0                   |
| D comp | 2582        | 57.6             | 75.8        | 65.4 | 10.7                      | 27.8                         | 1.6        | 2.3               | 84.8                | 59.8            | 10.2            | 28.4              | 1.1                | 0.5                   |
| D solo | 1180        | 57.5             | 75.1        | 65.2 | 6.9                       | 20.3                         | 15.2       | 0.0               | 76.4                | 65.7            | 6.4             | 20.1              | 7.8                | 0.0                   |

bucket `right` equals bench.ts's page % (same offset, same keys) for every clip, system and variant here: the script throws if one differs. Never produced = no note of that pitch with an onset within 60 ms in the source's output (O: impossible, and 0 here).

## Sub-splits

### Bucket 3, tick-off, by kind of disagreement

| Sub-bucket                                        | O comp (% of all notes) | O solo (% of all notes) | A comp (% of all notes) | A solo (% of all notes) | B comp (% of all notes) | B solo (% of all notes) | C comp (% of all notes) | C solo (% of all notes) | D comp (% of all notes) | D solo (% of all notes) |
| ------------------------------------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- |
| other                                             | 0.0 (0)                 | 0.7 (8)                 | 0.1 (2)                 | 0.9 (11)                | 0.0 (0)                 | 0.2 (2)                 | 0.0 (0)                 | 0.6 (7)                 | 0.0 (0)                 | 0.8 (10)                |
| triplet/straight: truth straight, written triplet | 0.1 (2)                 | 6.6 (78)                | 1.2 (30)                | 11.0 (130)              | 0.0 (1)                 | 5.8 (69)                | 0.0 (0)                 | 7.4 (87)                | 0.0 (0)                 | 6.1 (72)                |
| ±1 sixteenth                                      | 1.8 (46)                | 9.1 (107)               | 1.5 (39)                | 8.1 (95)                | 1.4 (36)                | 8.5 (100)               | 1.1 (29)                | 8.9 (105)               | 1.6 (42)                | 8.2 (97)                |

### Bucket 2, no written note, by stage

| Sub-bucket                                                             | O comp (% of all notes) | O solo (% of all notes) | A comp (% of all notes) | A solo (% of all notes) | B comp (% of all notes) | B solo (% of all notes) | C comp (% of all notes) | C solo (% of all notes) | D comp (% of all notes) | D solo (% of all notes) |
| ---------------------------------------------------------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- | ----------------------- |
| chord reduction: no strum or attack written there                      | 14.0 (362)              | 0.0 (0)                 | 7.0 (180)               | 0.0 (0)                 | 8.8 (227)               | 0.0 (0)                 | 13.2 (341)              | 0.0 (0)                 | 11.7 (303)              | 0.0 (0)                 |
| chord reduction: strum written without this pitch                      | 1.9 (49)                | 0.0 (0)                 | 3.8 (98)                | 0.0 (0)                 | 0.4 (10)                | 0.0 (0)                 | 2.3 (59)                | 0.0 (0)                 | 1.3 (33)                | 0.0 (0)                 |
| dropped after placing (same start and pitch, or range)                 | 0.0 (0)                 | 0.4 (5)                 | 0.0 (0)                 | 0.5 (6)                 | 0.0 (0)                 | 0.4 (5)                 | 0.0 (0)                 | 0.4 (5)                 | 0.0 (0)                 | 0.3 (4)                 |
| lost in joinNotes (merged, shadow or lead piece)                       | 12.3 (317)              | 12.0 (142)              | 7.2 (185)               | 0.0 (0)                 | 10.8 (279)              | 16.5 (195)              | 9.2 (238)               | 11.9 (140)              | 9.3 (241)               | 12.0 (142)              |
| lost in pickLine (one note a moment)                                   | 0.0 (0)                 | 4.7 (55)                | 0.0 (0)                 | 0.0 (0)                 | 0.0 (0)                 | 2.3 (27)                | 0.0 (0)                 | 4.5 (53)                | 0.0 (0)                 | 4.1 (48)                |
| never produced                                                         | 0.0 (0)                 | 0.0 (0)                 | 9.3 (239)               | 14.0 (165)              | 17.8 (460)              | 8.7 (103)               | 8.3 (214)               | 5.0 (59)                | 10.7 (275)              | 6.9 (82)                |
| same pitch written 60-250 ms from the onset (outside the match window) | 5.7 (147)               | 5.7 (67)                | 7.8 (201)               | 0.3 (3)                 | 3.5 (90)                | 4.1 (48)                | 6.1 (157)               | 4.2 (50)                | 5.5 (142)               | 3.9 (46)                |

Bucket 4 (strum-collapsed, comp only) is in the first table; its tick differences are in the histogram.

## By style (main variant)

| Group               | Truth notes | right % (recall) | precision % | F1 % | no note: never produced % | no note: dropped by writer % | tick-off % | strum-collapsed % | unambiguous share % | right (unamb) % | never (unamb) % | dropped (unamb) % | tick-off (unamb) % | strum-coll. (unamb) % |
| ------------------- | ----------- | ---------------- | ----------- | ---- | ------------------------- | ---------------------------- | ---------- | ----------------- | ------------------- | --------------- | --------------- | ----------------- | ------------------ | --------------------- |
| O Bossa Nova        | 693         | 62.6             | 81.6        | 70.9 | 0.0                       | 32.8                         | 2.0        | 2.6               | 75.9                | 65.2            | 0.0             | 33.1              | 1.5                | 0.2                   |
| O Funk              | 924         | 65.7             | 85.1        | 74.2 | 0.0                       | 26.9                         | 5.6        | 1.7               | 87.0                | 70.8            | 0.0             | 27.2              | 1.7                | 0.2                   |
| O Jazz              | 667         | 70.5             | 76.4        | 73.3 | 0.0                       | 14.5                         | 11.2       | 3.7               | 79.2                | 76.5            | 0.0             | 14.2              | 8.0                | 1.3                   |
| O Rock              | 817         | 51.4             | 85.2        | 64.1 | 0.0                       | 43.6                         | 4.7        | 0.4               | 82.3                | 53.3            | 0.0             | 45.2              | 1.5                | 0.0                   |
| O Singer-Songwriter | 661         | 58.1             | 73.7        | 65.0 | 0.0                       | 32.5                         | 9.4        | 0.0               | 84.9                | 62.6            | 0.0             | 33.0              | 4.5                | 0.0                   |
| A Bossa Nova        | 693         | 64.5             | 55.2        | 59.5 | 8.2                       | 21.8                         | 3.0        | 2.5               | 75.9                | 67.9            | 8.2             | 22.4              | 1.3                | 0.2                   |
| A Funk              | 924         | 62.7             | 70.8        | 66.5 | 14.2                      | 16.8                         | 5.4        | 1.0               | 87.0                | 66.7            | 13.3            | 16.8              | 3.1                | 0.1                   |
| A Jazz              | 667         | 57.1             | 66.7        | 61.6 | 9.4                       | 19.9                         | 10.6       | 2.8               | 79.2                | 61.0            | 10.2            | 20.5              | 7.6                | 0.8                   |
| A Rock              | 817         | 63.3             | 58.9        | 61.0 | 14.4                      | 14.9                         | 6.6        | 0.7               | 82.3                | 67.9            | 11.5            | 17.0              | 3.6                | 0.1                   |
| A Singer-Songwriter | 661         | 60.8             | 40.5        | 48.6 | 5.3                       | 16.9                         | 16.8       | 0.2               | 84.9                | 64.7            | 5.0             | 18.9              | 11.2               | 0.2                   |
| B Bossa Nova        | 693         | 60.3             | 66.1        | 63.1 | 16.6                      | 18.8                         | 1.7        | 2.6               | 75.9                | 63.9            | 16.9            | 18.3              | 0.6                | 0.4                   |
| B Funk              | 924         | 59.0             | 77.1        | 66.8 | 15.5                      | 20.3                         | 4.0        | 1.2               | 87.0                | 62.6            | 14.7            | 20.9              | 1.5                | 0.4                   |
| B Jazz              | 667         | 55.6             | 62.9        | 59.0 | 15.4                      | 15.6                         | 9.9        | 3.4               | 79.2                | 60.2            | 15.9            | 15.2              | 7.8                | 0.9                   |
| B Rock              | 817         | 46.6             | 73.7        | 57.1 | 19.8                      | 29.1                         | 3.9        | 0.5               | 82.3                | 49.4            | 20.5            | 29.2              | 0.9                | 0.0                   |
| B Singer-Songwriter | 661         | 51.3             | 67.4        | 58.2 | 6.1                       | 33.4                         | 9.2        | 0.0               | 84.9                | 57.0            | 5.3             | 33.0              | 4.6                | 0.0                   |
| C Bossa Nova        | 693         | 60.8             | 62.3        | 61.5 | 9.1                       | 24.7                         | 2.7        | 2.7               | 75.9                | 62.2            | 9.3             | 26.4              | 1.7                | 0.4                   |
| C Funk              | 924         | 65.7             | 70.0        | 67.8 | 6.8                       | 21.5                         | 4.7        | 1.3               | 87.0                | 69.5            | 6.2             | 21.8              | 2.2                | 0.2                   |
| C Jazz              | 667         | 59.8             | 71.1        | 65.0 | 6.0                       | 21.9                         | 9.3        | 3.0               | 79.2                | 63.8            | 6.4             | 22.7              | 6.3                | 0.8                   |
| C Rock              | 817         | 50.1             | 76.2        | 60.4 | 9.7                       | 36.0                         | 3.8        | 0.5               | 82.3                | 53.4            | 9.4             | 36.2              | 1.0                | 0.0                   |
| C Singer-Songwriter | 661         | 49.5             | 65.9        | 56.5 | 4.2                       | 35.2                         | 11.0       | 0.0               | 84.9                | 53.7            | 3.6             | 36.7              | 6.1                | 0.0                   |
| D Bossa Nova        | 693         | 61.9             | 74.4        | 67.6 | 8.9                       | 25.3                         | 1.2        | 2.7               | 75.9                | 65.2            | 8.6             | 25.5              | 0.4                | 0.4                   |
| D Funk              | 924         | 58.5             | 78.4        | 67.0 | 11.7                      | 22.8                         | 5.5        | 1.4               | 87.0                | 63.3            | 10.6            | 23.3              | 2.4                | 0.5                   |
| D Jazz              | 667         | 65.8             | 74.3        | 69.8 | 9.0                       | 11.2                         | 10.5       | 3.4               | 79.2                | 71.4            | 9.3             | 10.6              | 7.6                | 1.1                   |
| D Rock              | 817         | 49.3             | 80.4        | 61.2 | 11.3                      | 35.6                         | 3.3        | 0.5               | 82.3                | 51.8            | 10.9            | 36.8              | 0.6                | 0.0                   |
| D Singer-Songwriter | 661         | 53.6             | 69.7        | 60.6 | 5.3                       | 31.3                         | 9.8        | 0.0               | 84.9                | 57.9            | 5.3             | 31.7              | 5.0                | 0.0                   |

## Per clip

| Clip                  | Src | Truth notes | bench page % | right % | precision % | never % | dropped % | tick-off % | strum-coll. % | Offset (beats) | Grid kind chosen   | Per-beat subdivision share (beats with a note)                 | Tempo, meter written vs truth | Truth grid applied |
| --------------------- | --- | ----------- | ------------ | ------- | ----------- | ------- | --------- | ---------- | ------------- | -------------- | ------------------ | -------------------------------------------------------------- | ----------------------------- | ------------------ |
| 00_BN1-129-Eb_comp    | O   | 133         | 54.9         | 54.9    | 78.5        | 0.0     | 42.9      | 2.3        | 0.0           | 0              | simple             | eighths 67, none 28, sixteenths 5                              | 129 4/4 vs 129 4/4            | yes                |
| 00_BN1-129-Eb_comp    | A   | 133         | 62.4         | 62.4    | 43.7        | 6.8     | 28.6      | 1.5        | 0.8           | 0              | simple             | eighths 56, none 24, sixteenths 13, triplets 4, sextuplets 2   | 129 4/4 vs 129 4/4            | yes                |
| 00_BN1-129-Eb_comp    | B   | 133         | 53.4         | 53.4    | 63.4        | 9.8     | 36.1      | 0.0        | 0.8           | 0              | simple             | eighths 66, none 34                                            | 129 4/4 vs 129 4/4            | yes                |
| 00_BN1-129-Eb_comp    | C   | 133         | 53.4         | 53.4    | 72.4        | 7.5     | 38.3      | 0.0        | 0.8           | 0              | simple             | eighths 73, none 27                                            | 129 4/4 vs 129 4/4            | yes                |
| 00_BN1-129-Eb_comp    | D   | 133         | 58.6         | 58.6    | 75.7        | 11.3    | 28.6      | 0.8        | 0.8           | 0              | simple             | eighths 73, none 27                                            | 129 4/4 vs 129 4/4            | yes                |
| 01_BN2-131-B_comp     | O   | 205         | 63.4         | 63.4    | 86.1        | 0.0     | 32.7      | 0.0        | 3.9           | 0              | simple             | none 49, eighths 41, sextuplets 7, triplets 2                  | 131 4/4 vs 131 4/4            | yes                |
| 01_BN2-131-B_comp     | A   | 205         | 72.7         | 72.7    | 59.6        | 6.3     | 16.6      | 0.5        | 3.9           | 0              | simple             | none 40, eighths 40, sixteenths 13, sextuplets 6, triplets 2   | 131 4/4 vs 131 4/4            | yes                |
| 01_BN2-131-B_comp     | B   | 205         | 68.8         | 68.8    | 63.8        | 15.1    | 12.7      | 0.5        | 2.9           | 0              | simple             | eighths 58, none 39, sixteenths 3                              | 131 4/4 vs 131 4/4            | yes                |
| 01_BN2-131-B_comp     | C   | 205         | 61.0         | 61.0    | 49.4        | 9.3     | 22.4      | 3.9        | 3.4           | 0              | simple             | eighths 69, none 31                                            | 131 4/4 vs 131 4/4            | yes                |
| 01_BN2-131-B_comp     | D   | 205         | 59.0         | 59.0    | 75.6        | 5.9     | 31.7      | 0.0        | 3.4           | 0              | simple             | none 54, eighths 37, sixteenths 7, sextuplets 2                | 131 4/4 vs 131 4/4            | yes                |
| 02_BN3-154-E_comp     | O   | 243         | 56.4         | 56.4    | 74.1        | 0.0     | 38.7      | 0.8        | 4.1           | 0              | simple             | eighths 56, none 36, triplets 6, sixteenths 2                  | 154 4/4 vs 154 4/4            | yes                |
| 02_BN3-154-E_comp     | A   | 243         | 49.4         | 49.4    | 46.2        | 10.3    | 32.5      | 4.5        | 3.3           | 0              | simple             | eighths 41, sixteenths 31, none 28                             | 154 4/4 vs 154 4/4            | yes                |
| 02_BN3-154-E_comp     | B   | 243         | 50.2         | 50.2    | 60.7        | 25.9    | 17.7      | 1.6        | 4.5           | 0              | simple             | none 53, eighths 45, sixteenths 3                              | 154 4/4 vs 154 4/4            | yes                |
| 02_BN3-154-E_comp     | C   | 243         | 54.3         | 54.3    | 60.3        | 11.5    | 28.0      | 1.6        | 4.5           | 0              | simple             | eighths 57, none 37, sixteenths 6                              | 154 4/4 vs 154 4/4            | yes                |
| 02_BN3-154-E_comp     | D   | 243         | 56.8         | 56.8    | 65.1        | 11.5    | 26.7      | 0.4        | 4.5           | 0              | simple             | eighths 55, none 34, sixteenths 6, triplets 2, sextuplets 2    | 154 4/4 vs 154 4/4            | yes                |
| 03_Funk1-114-Ab_comp  | O   | 174         | 73.0         | 73.0    | 87.6        | 0.0     | 24.7      | 0.6        | 1.7           | 0              | simple             | eighths 68, none 28, sixteenths 5                              | 114 4/4 vs 114 4/4            | yes                |
| 03_Funk1-114-Ab_comp  | A   | 174         | 60.9         | 60.9    | 66.3        | 14.9    | 21.3      | 2.3        | 0.6           | 0              | simple             | eighths 44, none 28, sixteenths 26, triplets 2                 | 114 4/4 vs 114 4/4            | yes                |
| 03_Funk1-114-Ab_comp  | B   | 174         | 59.8         | 59.8    | 74.8        | 26.4    | 11.5      | 1.7        | 0.6           | 0              | simple             | eighths 53, none 37, sixteenths 10                             | 114 4/4 vs 114 4/4            | yes                |
| 03_Funk1-114-Ab_comp  | C   | 174         | 63.2         | 63.2    | 59.1        | 5.2     | 31.0      | 0.0        | 0.6           | 0              | simple             | eighths 72, none 26, sixteenths 2                              | 114 4/4 vs 114 4/4            | yes                |
| 03_Funk1-114-Ab_comp  | D   | 174         | 67.2         | 67.2    | 77.5        | 14.4    | 16.7      | 1.1        | 0.6           | 0              | simple             | eighths 62, none 38                                            | 114 4/4 vs 114 4/4            | yes                |
| 04_Funk3-98-A_comp    | O   | 404         | 63.4         | 63.4    | 83.9        | 0.0     | 30.4      | 3.0        | 3.2           | 0              | simple             | sixteenths 47, eighths 37, none 8, sextuplets 6, triplets 2    | 98 4/4 vs 98 4/4              | yes                |
| 04_Funk3-98-A_comp    | A   | 404         | 53.7         | 53.7    | 63.1        | 13.6    | 28.2      | 2.5        | 2.0           | 0              | simple             | sixteenths 69, eighths 16, sextuplets 9, none 5, triplets 2    | 98 4/4 vs 98 4/4              | yes                |
| 04_Funk3-98-A_comp    | B   | 404         | 61.4         | 61.4    | 74.5        | 13.9    | 20.8      | 1.5        | 2.5           | 0              | simple             | eighths 42, sixteenths 35, none 23                             | 98 4/4 vs 98 4/4              | yes                |
| 04_Funk3-98-A_comp    | C   | 404         | 70.8         | 70.8    | 71.7        | 7.7     | 18.8      | 0.0        | 2.7           | 0              | simple             | sixteenths 67, eighths 30, triplets 2, none 2                  | 98 4/4 vs 98 4/4              | yes                |
| 04_Funk3-98-A_comp    | D   | 404         | 54.0         | 54.0    | 78.1        | 12.1    | 28.0      | 3.0        | 3.0           | 0              | simple             | eighths 42, sixteenths 37, triplets 10, none 10, sextuplets 2  | 98 4/4 vs 98 4/4              | yes                |
| 05_Jazz1-130-D_comp   | O   | 141         | 70.2         | 70.2    | 77.3        | 0.0     | 11.3      | 14.2       | 4.3           | 0              | swung + swing mark | swung eighths 55, none 45                                      | 130 4/4 vs 130 4/4            | yes                |
| 05_Jazz1-130-D_comp   | A   | 141         | 66.7         | 66.7    | 71.8        | 3.5     | 15.6      | 11.3       | 2.8           | 0              | simple             | eighths 49, none 31, sixteenths 9, triplets 9, sextuplets 3    | 130 4/4 vs 130 4/4            | yes                |
| 05_Jazz1-130-D_comp   | B   | 141         | 52.5         | 52.5    | 58.7        | 19.1    | 15.6      | 9.2        | 3.5           | 0              | swung + swing mark | swung eighths 58, none 42                                      | 130 4/4 vs 130 4/4            | yes                |
| 05_Jazz1-130-D_comp   | C   | 141         | 70.9         | 70.9    | 73.5        | 3.5     | 14.2      | 7.8        | 3.5           | 0              | simple             | eighths 53, none 26, sixteenths 18, triplets 3                 | 130 4/4 vs 130 4/4            | yes                |
| 05_Jazz1-130-D_comp   | D   | 141         | 66.7         | 66.7    | 77.7        | 5.0     | 9.9       | 14.2       | 4.3           | 0              | swung + swing mark | none 50, swung eighths 50                                      | 130 4/4 vs 130 4/4            | yes                |
| 00_Jazz2-187-F#\_comp | O   | 242         | 79.3         | 79.3    | 75.6        | 0.0     | 12.4      | 0.8        | 7.4           | 0              | simple             | none 71, eighths 24, sixteenths 5                              | 187 4/4 vs 187 4/4            | yes                |
| 00_Jazz2-187-F#\_comp | A   | 242         | 52.1         | 52.1    | 64.9        | 17.8    | 22.7      | 1.7        | 5.8           | 0              | simple             | none 53, eighths 33, sixteenths 12, triplets 2                 | 187 4/4 vs 187 4/4            | yes                |
| 00_Jazz2-187-F#\_comp | B   | 242         | 57.4         | 57.4    | 68.1        | 24.0    | 11.2      | 0.4        | 7.0           | 0              | simple             | none 68, eighths 30, sixteenths 3                              | 187 4/4 vs 187 4/4            | yes                |
| 00_Jazz2-187-F#\_comp | C   | 242         | 53.7         | 53.7    | 78.3        | 12.0    | 28.1      | 0.4        | 5.8           | 0              | simple             | none 72, eighths 25, sixteenths 4                              | 187 4/4 vs 187 4/4            | yes                |
| 00_Jazz2-187-F#\_comp | D   | 242         | 67.8         | 67.8    | 73.5        | 15.7    | 9.5       | 0.4        | 6.6           | 0              | simple             | none 70, eighths 25, sixteenths 5                              | 187 4/4 vs 187 4/4            | yes                |
| 01_Jazz3-150-C_comp   | O   | 145         | 64.1         | 64.1    | 93.9        | 0.0     | 31.7      | 3.4        | 0.7           | 0              | simple             | none 84, eighths 13, sixteenths 3                              | 150 4/4 vs 150 4/4            | yes                |
| 01_Jazz3-150-C_comp   | A   | 145         | 50.3         | 50.3    | 68.2        | 7.6     | 37.9      | 3.4        | 0.7           | 0              | simple             | none 61, eighths 25, sixteenths 13, triplets 2                 | 150 4/4 vs 150 4/4            | yes                |
| 01_Jazz3-150-C_comp   | B   | 145         | 54.5         | 54.5    | 59.0        | 9.0     | 31.0      | 4.8        | 0.7           | 0              | swung + swing mark | none 80, swung eighths 20                                      | 150 4/4 vs 150 4/4            | yes                |
| 01_Jazz3-150-C_comp   | C   | 145         | 54.5         | 54.5    | 65.3        | 3.4     | 38.6      | 2.8        | 0.7           | 0              | simple             | eighths 65, none 32, sixteenths 3                              | 150 4/4 vs 150 4/4            | yes                |
| 01_Jazz3-150-C_comp   | D   | 145         | 64.8         | 64.8    | 83.2        | 9.0     | 23.4      | 2.1        | 0.7           | 0              | simple             | none 84, sixteenths 8, eighths 8                               | 150 4/4 vs 150 4/4            | yes                |
| 02_Rock2-85-F_comp    | O   | 270         | 48.5         | 48.5    | 92.3        | 0.0     | 51.5      | 0.0        | 0.0           | 0              | simple             | none 49, eighths 40, sixteenths 7, triplets 4                  | 85 4/4 vs 85 4/4              | yes                |
| 02_Rock2-85-F_comp    | A   | 270         | 63.7         | 63.7    | 52.3        | 8.1     | 24.4      | 3.7        | 0.0           | 0              | simple             | eighths 32, none 27, sextuplets 17, sixteenths 15, triplets 10 | 85 4/4 vs 85 4/4              | yes                |
| 02_Rock2-85-F_comp    | B   | 270         | 37.8         | 37.8    | 82.9        | 33.7    | 28.1      | 0.4        | 0.0           | 0              | simple             | none 52, eighths 40, sixteenths 8                              | 85 4/4 vs 85 4/4              | yes                |
| 02_Rock2-85-F_comp    | C   | 270         | 47.0         | 47.0    | 81.4        | 16.3    | 36.7      | 0.0        | 0.0           | 0              | simple             | eighths 55, none 39, sixteenths 4, triplets 2                  | 85 4/4 vs 85 4/4              | yes                |
| 02_Rock2-85-F_comp    | D   | 270         | 45.9         | 45.9    | 84.4        | 13.0    | 41.1      | 0.0        | 0.0           | 0              | simple             | none 55, eighths 38, sixteenths 7                              | 85 4/4 vs 85 4/4              | yes                |
| 03_Rock3-117-Bb_comp  | O   | 241         | 46.5         | 46.5    | 81.2        | 0.0     | 51.5      | 0.8        | 1.2           | 0              | simple             | eighths 48, none 43, sixteenths 7, sextuplets 3                | 117 4/4 vs 117 4/4            | yes                |
| 03_Rock3-117-Bb_comp  | A   | 241         | 66.0         | 66.0    | 57.6        | 7.9     | 22.4      | 1.2        | 2.5           | 0              | simple             | eighths 53, none 39, sixteenths 6, sextuplets 2                | 117 4/4 vs 117 4/4            | yes                |
| 03_Rock3-117-Bb_comp  | B   | 241         | 50.6         | 50.6    | 66.7        | 15.4    | 32.4      | 0.0        | 1.7           | 0              | simple             | none 63, eighths 31, sixteenths 6                              | 117 4/4 vs 117 4/4            | yes                |
| 03_Rock3-117-Bb_comp  | C   | 241         | 47.3         | 47.3    | 71.7        | 7.9     | 43.2      | 0.0        | 1.7           | 0              | simple             | eighths 48, none 48, sixteenths 5                              | 117 4/4 vs 117 4/4            | yes                |
| 03_Rock3-117-Bb_comp  | D   | 241         | 45.2         | 45.2    | 78.4        | 12.0    | 41.1      | 0.0        | 1.7           | 0              | simple             | none 54, eighths 43, sixteenths 2, sextuplets 2                | 117 4/4 vs 117 4/4            | yes                |
| 04_SS1-100-C#\_comp   | O   | 162         | 38.3         | 38.3    | 93.9        | 0.0     | 61.1      | 0.6        | 0.0           | 0              | simple             | sixteenths 62, eighths 23, none 13, sextuplets 2               | 100 4/4 vs 100 4/4            | yes                |
| 04_SS1-100-C#\_comp   | A   | 162         | 53.7         | 53.7    | 26.9        | 2.5     | 40.1      | 3.1        | 0.6           | 0              | simple             | sixteenths 62, eighths 15, none 13, sextuplets 6, triplets 4   | 100 4/4 vs 100 4/4            | yes                |
| 04_SS1-100-C#\_comp   | B   | 162         | 28.4         | 28.4    | 79.3        | 10.5    | 60.5      | 0.6        | 0.0           | 0              | simple             | sixteenths 87, eighths 6, none 4, sextuplets 2                 | 100 4/4 vs 100 4/4            | yes                |
| 04_SS1-100-C#\_comp   | C   | 162         | 28.4         | 28.4    | 75.4        | 6.8     | 64.2      | 0.6        | 0.0           | 0              | simple             | sixteenths 83, none 9, eighths 6, triplets 2                   | 100 4/4 vs 100 4/4            | yes                |
| 04_SS1-100-C#\_comp   | D   | 162         | 29.6         | 29.6    | 84.2        | 8.0     | 61.1      | 1.2        | 0.0           | 0              | simple             | sixteenths 65, eighths 20, none 13, triplets 2                 | 100 4/4 vs 100 4/4            | yes                |
| 05_SS2-107-Ab_comp    | O   | 222         | 83.3         | 83.3    | 72.0        | 0.0     | 16.7      | 0.0        | 0.0           | 0              | simple             | eighths 90, none 8, sixteenths 2                               | 107 4/4 vs 107 4/4            | yes                |
| 05_SS2-107-Ab_comp    | A   | 222         | 76.6         | 76.6    | 42.7        | 3.2     | 20.3      | 0.0        | 0.0           | 0              | simple             | eighths 66, sixteenths 22, none 6, triplets 5, sextuplets 2    | 107 4/4 vs 107 4/4            | yes                |
| 05_SS2-107-Ab_comp    | B   | 222         | 78.8         | 78.8    | 66.3        | 3.6     | 17.6      | 0.0        | 0.0           | 0              | simple             | eighths 80, none 20                                            | 107 4/4 vs 107 4/4            | yes                |
| 05_SS2-107-Ab_comp    | C   | 222         | 76.1         | 76.1    | 70.4        | 1.8     | 22.1      | 0.0        | 0.0           | 0              | simple             | eighths 78, sixteenths 16, none 6                              | 107 4/4 vs 107 4/4            | yes                |
| 05_SS2-107-Ab_comp    | D   | 222         | 82.0         | 82.0    | 70.5        | 5.0     | 13.1      | 0.0        | 0.0           | 0              | simple             | eighths 88, none 10, sixteenths 2                              | 107 4/4 vs 107 4/4            | yes                |
| 03_BN1-147-Gb_solo    | O   | 64          | 82.8         | 82.8    | 96.4        | 0.0     | 14.1      | 3.1        | 0.0           | 0              | simple             | eighths 76, none 24                                            | 147 4/4 vs 147 4/4            | yes                |
| 03_BN1-147-Gb_solo    | A   | 64          | 82.8         | 82.8    | 88.3        | 12.5    | 0.0       | 4.7        | 0.0           | 0              | simple             | eighths 71, none 24, sixteenths 5                              | 147 4/4 vs 147 4/4            | yes                |
| 03_BN1-147-Gb_solo    | B   | 64          | 82.8         | 82.8    | 91.4        | 4.7     | 9.4       | 3.1        | 0.0           | 0              | simple             | eighths 78, none 23                                            | 147 4/4 vs 147 4/4            | yes                |
| 03_BN1-147-Gb_solo    | C   | 64          | 82.8         | 82.8    | 91.4        | 4.7     | 9.4       | 3.1        | 0.0           | 0              | simple             | eighths 79, none 21                                            | 147 4/4 vs 147 4/4            | yes                |
| 03_BN1-147-Gb_solo    | D   | 64          | 79.7         | 79.7    | 91.1        | 7.8     | 9.4       | 3.1        | 0.0           | 0              | simple             | eighths 77, none 23                                            | 147 4/4 vs 147 4/4            | yes                |
| 04_BN2-166-Ab_solo    | O   | 48          | 85.4         | 85.4    | 85.4        | 0.0     | 0.0       | 14.6       | 0.0           | 0              | simple             | eighths 57, none 38, sixteenths 5                              | 166 4/4 vs 166 4/4            | yes                |
| 04_BN2-166-Ab_solo    | A   | 48          | 87.5         | 87.5    | 84.0        | 4.2     | 0.0       | 8.3        | 0.0           | 0              | simple             | eighths 52, none 36, sixteenths 10, triplets 2                 | 166 4/4 vs 166 4/4            | yes                |
| 04_BN2-166-Ab_solo    | B   | 48          | 64.6         | 64.6    | 77.5        | 10.4    | 14.6      | 10.4       | 0.0           | 0              | simple             | eighths 50, none 41, sixteenths 6, triplets 3                  | 166 4/4 vs 166 4/4            | yes                |
| 04_BN2-166-Ab_solo    | C   | 48          | 83.3         | 83.3    | 83.3        | 6.3     | 0.0       | 10.4       | 0.0           | 0              | simple             | eighths 54, none 37, sixteenths 7, triplets 2                  | 166 4/4 vs 166 4/4            | yes                |
| 04_BN2-166-Ab_solo    | D   | 48          | 85.4         | 85.4    | 89.1        | 4.2     | 2.1       | 8.3        | 0.0           | 0              | simple             | eighths 53, none 35, sixteenths 13                             | 166 4/4 vs 166 4/4            | yes                |
| 05_Funk1-97-C_solo    | O   | 58          | 63.8         | 63.8    | 67.3        | 0.0     | 5.2       | 31.0       | 0.0           | 0              | simple             | sixteenths 35, eighths 30, sextuplets 15, triplets 10, none 10 | 97 4/4 vs 97 4/4              | yes                |
| 05_Funk1-97-C_solo    | A   | 58          | 63.8         | 63.8    | 69.8        | 10.3    | 0.0       | 25.9       | 0.0           | 0              | simple             | sixteenths 47, triplets 26, eighths 11, none 11, sextuplets 5  | 97 4/4 vs 97 4/4              | yes                |
| 05_Funk1-97-C_solo    | B   | 58          | 58.6         | 58.6    | 69.4        | 6.9     | 10.3      | 24.1       | 0.0           | 0              | simple             | sixteenths 38, eighths 24, none 24, triplets 14                | 97 4/4 vs 97 4/4              | yes                |
| 05_Funk1-97-C_solo    | C   | 58          | 65.5         | 65.5    | 64.4        | 5.2     | 5.2       | 24.1       | 0.0           | 0              | simple             | sixteenths 46, eighths 29, triplets 13, none 13                | 97 4/4 vs 97 4/4              | yes                |
| 05_Funk1-97-C_solo    | D   | 58          | 62.1         | 62.1    | 65.5        | 5.2     | 1.7       | 31.0       | 0.0           | 0              | simple             | sixteenths 40, eighths 20, none 15, triplets 15, sextuplets 10 | 97 4/4 vs 97 4/4              | yes                |
| 00_Funk2-108-Eb_solo  | O   | 121         | 56.2         | 56.2    | 84.0        | 0.0     | 33.1      | 10.7       | 0.0           | 0              | simple             | eighths 54, none 22, sixteenths 14, sextuplets 6, triplets 4   | 108 4/4 vs 108 4/4            | yes                |
| 00_Funk2-108-Eb_solo  | A   | 121         | 64.5         | 64.5    | 77.2        | 19.0    | 3.3       | 13.2       | 0.0           | 0              | simple             | eighths 54, sixteenths 18, none 18, sextuplets 5, triplets 5   | 108 4/4 vs 108 4/4            | yes                |
| 00_Funk2-108-Eb_solo  | B   | 121         | 52.1         | 52.1    | 81.8        | 13.2    | 25.6      | 9.1        | 0.0           | 0              | simple             | eighths 53, none 26, sixteenths 15, sextuplets 4, triplets 2   | 108 4/4 vs 108 4/4            | yes                |
| 00_Funk2-108-Eb_solo  | C   | 121         | 52.9         | 52.9    | 71.1        | 5.0     | 28.1      | 14.0       | 0.0           | 0              | simple             | eighths 58, none 20, sixteenths 12, sextuplets 10              | 108 4/4 vs 108 4/4            | yes                |
| 00_Funk2-108-Eb_solo  | D   | 121         | 52.1         | 52.1    | 79.7        | 12.4    | 26.4      | 9.1        | 0.0           | 0              | simple             | eighths 58, none 22, sixteenths 12, sextuplets 6, triplets 2   | 108 4/4 vs 108 4/4            | yes                |
| 01_Funk3-112-C#\_solo | O   | 167         | 71.3         | 71.3    | 93.7        | 0.0     | 24.0      | 4.8        | 0.0           | 0              | simple             | sixteenths 54, eighths 25, none 19, triplets 2                 | 112 4/4 vs 112 4/4            | yes                |
| 01_Funk3-112-C#\_solo | A   | 167         | 84.4         | 84.4    | 88.1        | 12.6    | 0.0       | 3.0        | 0.0           | 0              | simple             | sixteenths 57, eighths 30, none 11, triplets 2                 | 112 4/4 vs 112 4/4            | yes                |
| 01_Funk3-112-C#\_solo | B   | 167         | 57.5         | 57.5    | 88.1        | 12.6    | 28.1      | 1.8        | 0.0           | 0              | simple             | sixteenths 60, eighths 23, none 15, triplets 2                 | 112 4/4 vs 112 4/4            | yes                |
| 01_Funk3-112-C#\_solo | C   | 167         | 65.3         | 65.3    | 82.0        | 8.4     | 19.2      | 7.2        | 0.0           | 0              | simple             | sixteenths 51, eighths 30, none 12, triplets 7                 | 112 4/4 vs 112 4/4            | yes                |
| 01_Funk3-112-C#\_solo | D   | 167         | 64.1         | 64.1    | 84.9        | 9.6     | 21.6      | 4.8        | 0.0           | 0              | simple             | sixteenths 55, eighths 28, none 12, triplets 5                 | 112 4/4 vs 112 4/4            | yes                |
| 02_Jazz1-200-B_solo   | O   | 42          | 76.2         | 76.2    | 80.0        | 0.0     | 4.8       | 19.0       | 0.0           | 0              | simple             | none 89, eighths 8, triplets 3                                 | 200 4/4 vs 200 4/4            | yes                |
| 02_Jazz1-200-B_solo   | A   | 42          | 78.6         | 78.6    | 75.0        | 4.8     | 0.0       | 16.7       | 0.0           | 0              | simple             | none 85, eighths 15                                            | 200 4/4 vs 200 4/4            | yes                |
| 02_Jazz1-200-B_solo   | B   | 42          | 64.3         | 64.3    | 79.4        | 9.5     | 11.9      | 14.3       | 0.0           | 0              | simple             | none 94, eighths 6                                             | 200 4/4 vs 200 4/4            | yes                |
| 02_Jazz1-200-B_solo   | C   | 42          | 85.7         | 85.7    | 81.8        | 0.0     | 0.0       | 14.3       | 0.0           | 0              | simple             | none 85, eighths 10, sixteenths 5                              | 200 4/4 vs 200 4/4            | yes                |
| 02_Jazz1-200-B_solo   | D   | 42          | 73.8         | 73.8    | 77.5        | 2.4     | 4.8       | 19.0       | 0.0           | 0              | simple             | none 89, eighths 11                                            | 200 4/4 vs 200 4/4            | yes                |
| 03_Jazz3-137-Eb_solo  | O   | 97          | 55.7         | 55.7    | 57.4        | 0.0     | 3.1       | 41.2       | 0.0           | 0              | swung + swing mark | swung eighths 86, triplets 9, none 5                           | 137 4/4 vs 137 4/4            | yes                |
| 03_Jazz3-137-Eb_solo  | A   | 97          | 56.7         | 56.7    | 57.9        | 2.1     | 1.0       | 40.2       | 0.0           | 0              | swung + swing mark | swung eighths 85, none 7, triplets 7, sixteenths 2             | 137 4/4 vs 137 4/4            | yes                |
| 03_Jazz3-137-Eb_solo  | B   | 97          | 53.6         | 53.6    | 56.5        | 1.0     | 5.2       | 40.2       | 0.0           | 0              | swung + swing mark | swung eighths 86, triplets 7, none 5, sixteenths 2             | 137 4/4 vs 137 4/4            | yes                |
| 03_Jazz3-137-Eb_solo  | C   | 97          | 55.7         | 55.7    | 57.4        | 1.0     | 2.1       | 41.2       | 0.0           | 0              | swung + swing mark | swung eighths 84, triplets 9, none 5, sixteenths 2             | 137 4/4 vs 137 4/4            | yes                |
| 03_Jazz3-137-Eb_solo  | D   | 97          | 57.7         | 57.7    | 59.6        | 1.0     | 2.1       | 39.2       | 0.0           | 0              | swung + swing mark | swung eighths 86, triplets 7, none 5, sixteenths 2             | 137 4/4 vs 137 4/4            | yes                |
| 04_Rock1-90-C#\_solo  | O   | 74          | 86.5         | 86.5    | 91.4        | 0.0     | 5.4       | 8.1        | 0.0           | 0              | simple             | eighths 76, sixteenths 18, triplets 3, none 3                  | 90 4/4 vs 90 4/4              | yes                |
| 04_Rock1-90-C#\_solo  | A   | 74          | 82.4         | 82.4    | 76.3        | 6.8     | 1.4       | 9.5        | 0.0           | 0              | simple             | eighths 66, sixteenths 26, triplets 3, sextuplets 3, none 3    | 90 4/4 vs 90 4/4              | yes                |
| 04_Rock1-90-C#\_solo  | B   | 74          | 70.3         | 70.3    | 81.3        | 9.5     | 12.2      | 8.1        | 0.0           | 0              | simple             | eighths 74, sixteenths 18, none 6, triplets 3                  | 90 4/4 vs 90 4/4              | yes                |
| 04_Rock1-90-C#\_solo  | C   | 74          | 78.4         | 78.4    | 81.7        | 4.1     | 10.8      | 6.8        | 0.0           | 0              | simple             | eighths 74, sixteenths 18, none 6, triplets 3                  | 90 4/4 vs 90 4/4              | yes                |
| 04_Rock1-90-C#\_solo  | D   | 74          | 78.4         | 78.4    | 82.9        | 9.5     | 5.4       | 6.8        | 0.0           | 0              | simple             | eighths 66, sixteenths 23, none 9, triplets 3                  | 90 4/4 vs 90 4/4              | yes                |
| 05_Rock2-142-D_solo   | O   | 86          | 73.3         | 73.3    | 82.9        | 0.0     | 11.6      | 15.1       | 0.0           | 0              | simple             | eighths 84, none 14, sixteenths 2                              | 142 4/4 vs 142 4/4            | yes                |
| 05_Rock2-142-D_solo   | A   | 86          | 79.1         | 79.1    | 76.4        | 5.8     | 1.2       | 14.0       | 0.0           | 0              | simple             | eighths 78, none 13, sixteenths 9                              | 142 4/4 vs 142 4/4            | yes                |
| 05_Rock2-142-D_solo   | B   | 86          | 69.8         | 69.8    | 80.0        | 9.3     | 9.3       | 11.6       | 0.0           | 0              | simple             | eighths 81, none 13, sixteenths 6                              | 142 4/4 vs 142 4/4            | yes                |
| 05_Rock2-142-D_solo   | C   | 86          | 76.7         | 76.7    | 79.5        | 1.2     | 9.3       | 12.8       | 0.0           | 0              | simple             | eighths 80, sixteenths 10, none 10                             | 142 4/4 vs 142 4/4            | yes                |
| 05_Rock2-142-D_solo   | D   | 86          | 73.3         | 73.3    | 80.8        | 8.1     | 8.1       | 10.5       | 0.0           | 0              | simple             | eighths 79, none 15, sixteenths 6                              | 142 4/4 vs 142 4/4            | yes                |
| 00_Rock3-148-C_solo   | O   | 146         | 34.2         | 34.2    | 74.6        | 0.0     | 54.1      | 11.6       | 0.0           | 0              | simple             | eighths 57, none 33, sixteenths 6, triplets 4                  | 148 4/4 vs 148 4/4            | yes                |
| 00_Rock3-148-C_solo   | A   | 146         | 39.0         | 39.0    | 54.8        | 45.9    | 0.0       | 15.1       | 0.0           | 0              | simple             | eighths 46, none 31, triplets 11, sixteenths 8, sextuplets 3   | 148 4/4 vs 148 4/4            | yes                |
| 00_Rock3-148-C_solo   | B   | 146         | 30.8         | 30.8    | 62.5        | 13.0    | 45.9      | 10.3       | 0.0           | 0              | simple             | eighths 57, none 26, triplets 11, sixteenths 7                 | 148 4/4 vs 148 4/4            | yes                |
| 00_Rock3-148-C_solo   | C   | 146         | 30.1         | 30.1    | 64.7        | 8.2     | 51.4      | 10.3       | 0.0           | 0              | simple             | eighths 55, none 32, sixteenths 9, triplets 4                  | 148 4/4 vs 148 4/4            | yes                |
| 00_Rock3-148-C_solo   | D   | 146         | 33.6         | 33.6    | 73.1        | 9.6     | 47.9      | 8.9        | 0.0           | 0              | simple             | eighths 63, none 29, sixteenths 6, triplets 2                  | 148 4/4 vs 148 4/4            | yes                |
| 01_SS2-88-F_solo      | O   | 154         | 49.4         | 49.4    | 76.0        | 0.0     | 35.1      | 15.6       | 0.0           | 0              | simple             | sixteenths 38, eighths 23, none 21, triplets 19                | 88 4/4 vs 88 4/4              | yes                |
| 01_SS2-88-F_solo      | A   | 154         | 57.1         | 57.1    | 57.5        | 8.4     | 1.3       | 33.1       | 0.0           | 0              | simple             | triplets 34, sixteenths 30, none 18, eighths 10, sextuplets 8  | 88 4/4 vs 88 4/4              | yes                |
| 01_SS2-88-F_solo      | B   | 154         | 39.6         | 39.6    | 70.1        | 7.1     | 37.7      | 15.6       | 0.0           | 0              | simple             | sixteenths 36, none 23, eighths 20, triplets 20                | 88 4/4 vs 88 4/4              | yes                |
| 01_SS2-88-F_solo      | C   | 154         | 37.7         | 37.7    | 59.8        | 6.5     | 36.4      | 19.5       | 0.0           | 0              | simple             | sixteenths 26, none 24, eighths 22, triplets 22, sextuplets 6  | 88 4/4 vs 88 4/4              | yes                |
| 01_SS2-88-F_solo      | D   | 154         | 41.6         | 41.6    | 68.8        | 5.8     | 35.7      | 16.9       | 0.0           | 0              | simple             | sixteenths 38, eighths 21, triplets 19, none 17, sextuplets 4  | 88 4/4 vs 88 4/4              | yes                |
| 02_SS3-84-Bb_solo     | O   | 123         | 49.6         | 49.6    | 62.2        | 0.0     | 20.3      | 30.1       | 0.0           | 0              | simple             | triplets 36, sixteenths 25, eighths 23, none 16                | 84 4/4 vs 84 4/4              | yes                |
| 02_SS3-84-Bb_solo     | A   | 123         | 46.3         | 46.3    | 48.3        | 8.9     | 0.0       | 44.7       | 0.0           | 0              | simple             | triplets 56, none 15, sixteenths 15, eighths 15                | 84 4/4 vs 84 4/4              | yes                |
| 02_SS3-84-Bb_solo     | B   | 123         | 46.3         | 46.3    | 60.6        | 3.3     | 21.1      | 29.3       | 0.0           | 0              | simple             | triplets 36, sixteenths 26, none 19, eighths 19                | 84 4/4 vs 84 4/4              | yes                |
| 02_SS3-84-Bb_solo     | C   | 123         | 43.9         | 43.9    | 55.1        | 2.4     | 19.5      | 34.1       | 0.0           | 0              | simple             | triplets 45, sixteenths 20, eighths 20, none 16                | 84 4/4 vs 84 4/4              | yes                |
| 02_SS3-84-Bb_solo     | D   | 123         | 48.8         | 48.8    | 60.0        | 1.6     | 19.5      | 30.1       | 0.0           | 0              | simple             | triplets 36, sixteenths 27, eighths 20, none 18                | 84 4/4 vs 84 4/4              | yes                |

bench page % and right % are equal by construction (checked). Subdivision share is over the beats that hold a note in the pulse's own reading (`readings`/`choose`, recomputed as findRhythm does; tempo, meter and swing were checked equal to the score's).

## Tick differences (written − truth, in sixteenths; 1 sixteenth = 3 ticks)

| Difference                 | O comp tick-off | O comp strum-collapsed | O solo tick-off | A comp tick-off | A comp strum-collapsed | A solo tick-off | B comp tick-off | B comp strum-collapsed | B solo tick-off | C comp tick-off | C comp strum-collapsed | C solo tick-off | D comp tick-off | D comp strum-collapsed | D solo tick-off |
| -------------------------- | --------------- | ---------------------- | --------------- | --------------- | ---------------------- | --------------- | --------------- | ---------------------- | --------------- | --------------- | ---------------------- | --------------- | --------------- | ---------------------- | --------------- |
| -1 sixteenths              | 31              | 44                     | 75              | 19              | 38                     | 74              | 25              | 43                     | 75              | 29              | 47                     | 82              | 29              | 45                     | 68              |
| -2 ticks (not a sixteenth) | 1               | 0                      | 18              | 2               | 0                      | 30              | 0               | 0                      | 12              | 0               | 0                      | 19              | 0               | 0                      | 15              |
| -1 ticks (not a sixteenth) | 0               | 0                      | 39              | 10              | 0                      | 72              | 1               | 0                      | 36              | 0               | 0                      | 47              | 0               | 0                      | 39              |
| +1 ticks (not a sixteenth) | 1               | 0                      | 23              | 6               | 0                      | 31              | 0               | 0                      | 19              | 0               | 0                      | 23              | 0               | 0                      | 23              |
| +2 ticks (not a sixteenth) | 0               | 0                      | 6               | 14              | 0                      | 8               | 0               | 0                      | 4               | 0               | 0                      | 5               | 0               | 0                      | 5               |
| +1 sixteenths              | 15              | 18                     | 32              | 20              | 14                     | 21              | 11              | 13                     | 25              | 0               | 8                      | 23              | 13              | 14                     | 29              |

Counts of notes. Differences are written tick (after the whole-beat offset) minus the truth tick the note was assigned; a bar boundary does not matter here.

## Written notes with no truth note (extras)

| Kind                                  | O comp | O solo | A comp | A solo | B comp | B solo | C comp | C solo | D comp | D solo |
| ------------------------------------- | ------ | ------ | ------ | ------ | ------ | ------ | ------ | ------ | ------ | ------ |
| double (same pitch written twice)     | 0      | 0      | 0      | 1      | 0      | 0      | 0      | 0      | 0      | 0      |
| model's spurious note (no truth)      | 0      | 0      | 161    | 53     | 0      | 0      | 0      | 0      | 0      | 0      |
| octave error                          | 138    | 0      | 448    | 0      | 234    | 0      | 196    | 0      | 170    | 0      |
| re-attack of a ringing note           | 57     | 0      | 494    | 19     | 115    | 7      | 99     | 3      | 79     | 4      |
| semitone/tone error                   | 22     | 0      | 53     | 28     | 67     | 18     | 54     | 22     | 37     | 9      |
| writer-added (chord fill / unmatched) | 39     | 0      | 128    | 0      | 201    | 24     | 272    | 45     | 89     | 33     |

Totals written per group for scale: O comp 1963, O solo 911, A comp 2963, A solo 1107, B comp 2133, B solo 851, C comp 2194, C solo 943, D comp 1963, D solo 904.

## Player against the click

Offset = a truth note's onset minus the time of the truth tick it was assigned, in ms (positive = played late), over all truth notes. The writer's right share with the notes shifted by minus each clip's median (truth beats and truth ticks unchanged) is `before → after` (mean over clips, `right` = bench page %).

| Group             | Notes | Median ms | IQR ms (Q1 to Q3) | IQR width |
| ----------------- | ----- | --------- | ----------------- | --------- |
| all               | 3762  | 12.6      | -7.4 to 30.7      | 38.1      |
| comp              | 2582  | 14.3      | -2.8 to 31.1      | 34.0      |
| solo              | 1180  | 7.2       | -23.6 to 29.7     | 53.3      |
| Bossa Nova        | 693   | 18.7      | 0.2 to 32.4       | 32.1      |
| Funk              | 924   | 12.4      | -4.6 to 31.5      | 36.1      |
| Jazz              | 667   | 2.5       | -18.1 to 19.4     | 37.5      |
| Rock              | 817   | 20.7      | 2.7 to 35.8       | 33.1      |
| Singer-Songwriter | 661   | 6.4       | -18.9 to 29.5     | 48.4      |

| Group | O right % shifted | A right % shifted | truth notes changing tick after minus-median |
| ----- | ----------------- | ----------------- | -------------------------------------------- |
| all   | 63.6 → 63.7       | 64.6 → 64.9       | 143 of 3762 (3.8%)                           |
| comp  | 61.8 → 60.8       | 60.7 → 60.2       | 72 of 2582 (2.8%)                            |
| solo  | 65.4 → 66.5       | 68.5 → 69.6       | 71 of 1180 (6.0%)                            |

| Clip                  | Notes | Median ms | IQR ms        | IQR width | Notes changing tick | O right shifted | A right shifted |
| --------------------- | ----- | --------- | ------------- | --------- | ------------------- | --------------- | --------------- |
| 00_BN1-129-Eb_comp    | 133   | 23.6      | 10.1 to 38.4  | 28.3      | 2                   | 54.9 → 53.4     | 62.4 → 62.4     |
| 01_BN2-131-B_comp     | 205   | 12.9      | -5.3 to 28.6  | 33.9      | 13                  | 63.4 → 57.6     | 72.7 → 66.3     |
| 02_BN3-154-E_comp     | 243   | 22.7      | 7.2 to 33.5   | 26.3      | 21                  | 56.4 → 56.4     | 49.4 → 51.4     |
| 03_Funk1-114-Ab_comp  | 174   | 20.3      | 5.6 to 33.2   | 27.6      | 7                   | 73.0 → 68.4     | 60.9 → 57.5     |
| 04_Funk3-98-A_comp    | 404   | 12.1      | -3.0 to 34.2  | 37.1      | 14                  | 63.4 → 66.3     | 53.7 → 54.7     |
| 05_Jazz1-130-D_comp   | 141   | -4.0      | -29.0 to 29.4 | 58.4      | 4                   | 70.2 → 70.2     | 66.7 → 68.8     |
| 00_Jazz2-187-F#\_comp | 242   | -0.7      | -15.6 to 12.6 | 28.2      | 0                   | 79.3 → 79.3     | 52.1 → 52.1     |
| 01_Jazz3-150-C_comp   | 145   | 4.9       | -9.6 to 18.1  | 27.7      | 2                   | 64.1 → 63.4     | 50.3 → 50.3     |
| 02_Rock2-85-F_comp    | 270   | 23.6      | 9.0 to 36.7   | 27.7      | 0                   | 48.5 → 47.0     | 63.7 → 64.4     |
| 03_Rock3-117-Bb_comp  | 241   | 27.9      | 14.1 to 40.1  | 26.1      | 8                   | 46.5 → 46.1     | 66.0 → 64.7     |
| 04_SS1-100-C#\_comp   | 162   | 23.5      | 11.3 to 36.5  | 25.2      | 1                   | 38.3 → 38.3     | 53.7 → 53.1     |
| 05_SS2-107-Ab_comp    | 222   | -0.3      | -14.6 to 9.5  | 24.1      | 0                   | 83.3 → 83.3     | 76.6 → 76.6     |
| 03_BN1-147-Gb_solo    | 64    | 15.1      | -1.1 to 27.3  | 28.4      | 3                   | 82.8 → 82.8     | 82.8 → 82.8     |
| 04_BN2-166-Ab_solo    | 48    | 3.5       | -5.5 to 22.0  | 27.5      | 1                   | 85.4 → 87.5     | 87.5 → 83.3     |
| 05_Funk1-97-C_solo    | 58    | -20.6     | -39.8 to 8.4  | 48.2      | 6                   | 63.8 → 70.7     | 63.8 → 70.7     |
| 00_Funk2-108-Eb_solo  | 121   | 12.7      | -12.6 to 29.8 | 42.4      | 7                   | 56.2 → 56.2     | 64.5 → 64.5     |
| 01_Funk3-112-C#\_solo | 167   | 7.7       | -2.1 to 25.4  | 27.6      | 1                   | 71.3 → 73.7     | 84.4 → 84.4     |
| 02_Jazz1-200-B_solo   | 42    | 11.6      | 2.8 to 21.9   | 19.1      | 3                   | 76.2 → 78.6     | 78.6 → 78.6     |
| 03_Jazz3-137-Eb_solo  | 97    | 1.0       | -32.5 to 30.0 | 62.4      | 2                   | 55.7 → 55.7     | 56.7 → 56.7     |
| 04_Rock1-90-C#\_solo  | 74    | -19.9     | -43.0 to 12.2 | 55.2      | 5                   | 86.5 → 82.4     | 82.4 → 81.1     |
| 05_Rock2-142-D_solo   | 86    | 10.1      | -3.6 to 27.2  | 30.8      | 6                   | 73.3 → 74.4     | 79.1 → 81.4     |
| 00_Rock3-148-C_solo   | 146   | 17.1      | -14.1 to 31.9 | 46.0      | 26                  | 34.2 → 34.2     | 39.0 → 43.2     |
| 01_SS2-88-F_solo      | 154   | 3.6       | -44.7 to 46.2 | 90.9      | 7                   | 49.4 → 48.1     | 57.1 → 55.2     |
| 02_SS3-84-Bb_solo     | 123   | -5.5      | -42.6 to 45.4 | 87.9      | 4                   | 49.6 → 53.7     | 46.3 → 53.7     |

## Comp clips: chord reduction against tick placement

The same 12 comp clips, truth grid, written three ways: layout chords with strums (the app's), piano (every note placed, no chord reduction) and line (one note a moment).

| Group                 | Truth notes | right % (recall) | precision % | F1 % | no note: never produced % | no note: dropped by writer % | tick-off % | strum-collapsed % | unambiguous share % | right (unamb) % | never (unamb) % | dropped (unamb) % | tick-off (unamb) % | strum-coll. (unamb) % |
| --------------------- | ----------- | ---------------- | ----------- | ---- | ------------------------- | ---------------------------- | ---------- | ----------------- | ------------------- | --------------- | --------------- | ----------------- | ------------------ | --------------------- |
| O comp, chords+strums | 2582        | 61.9             | 81.4        | 70.3 | 0.0                       | 33.9                         | 1.9        | 2.4               | 84.8                | 64.2            | 0.0             | 34.4              | 1.0                | 0.5                   |
| O comp, piano         | 2582        | 65.8             | 94.0        | 77.4 | 0.0                       | 30.0                         | 2.4        | 1.8               | 84.8                | 69.0            | 0.0             | 29.4              | 1.3                | 0.3                   |
| O comp, line          | 2582        | 28.0             | 92.1        | 42.9 | 0.0                       | 69.6                         | 2.3        | 0.1               | 84.8                | 28.4            | 0.0             | 70.4              | 1.2                | 0.0                   |
| A comp, chords+strums | 2582        | 60.3             | 52.5        | 56.1 | 9.3                       | 25.7                         | 2.7        | 2.0               | 84.8                | 62.6            | 8.9             | 26.3              | 1.8                | 0.4                   |
| A comp, piano         | 2582        | 47.9             | 61.1        | 53.7 | 9.9                       | 38.3                         | 2.6        | 1.2               | 84.8                | 50.2            | 9.4             | 38.5              | 1.8                | 0.2                   |
| A comp, line          | 2582        | 20.6             | 59.5        | 30.6 | 10.1                      | 67.4                         | 1.9        | 0.0               | 84.8                | 21.7            | 9.5             | 67.7              | 1.0                | 0.0                   |
| B comp, chords+strums | 2582        | 55.1             | 67.8        | 60.8 | 17.8                      | 23.5                         | 1.4        | 2.2               | 84.8                | 57.1            | 17.5            | 23.8              | 1.1                | 0.5                   |
| B comp, piano         | 2582        | 34.2             | 80.3        | 47.9 | 19.3                      | 44.7                         | 1.1        | 0.7               | 84.8                | 36.1            | 18.8            | 44.4              | 0.5                | 0.1                   |
| B comp, line          | 2582        | 17.3             | 80.8        | 28.5 | 19.3                      | 62.5                         | 0.9        | 0.0               | 84.8                | 18.5            | 18.8            | 62.3              | 0.4                | 0.0                   |
| C comp, chords+strums | 2582        | 57.7             | 67.9        | 62.4 | 8.3                       | 30.8                         | 1.1        | 2.1               | 84.8                | 59.2            | 7.9             | 31.8              | 0.7                | 0.4                   |
| C comp, piano         | 2582        | 62.0             | 68.8        | 65.2 | 8.8                       | 26.2                         | 1.2        | 1.7               | 84.8                | 65.1            | 8.4             | 25.5              | 0.6                | 0.4                   |
| C comp, line          | 2582        | 24.0             | 72.7        | 36.1 | 8.9                       | 66.0                         | 1.1        | 0.0               | 84.8                | 24.9            | 8.4             | 66.3              | 0.3                | 0.0                   |
| D comp, chords+strums | 2582        | 57.6             | 75.8        | 65.4 | 10.7                      | 27.8                         | 1.6        | 2.3               | 84.8                | 59.8            | 10.2            | 28.4              | 1.1                | 0.5                   |
| D comp, piano         | 2582        | 57.1             | 86.3        | 68.7 | 11.3                      | 28.1                         | 1.8        | 1.7               | 84.8                | 60.2            | 10.6            | 27.6              | 1.2                | 0.4                   |
| D comp, line          | 2582        | 22.9             | 81.4        | 35.8 | 11.3                      | 64.3                         | 1.5        | 0.0               | 84.8                | 23.6            | 10.6            | 65.0              | 0.8                | 0.0                   |

### Chords + strums: what the chord reduction did to each truth note

A truth note's half bar's written chord = the pitches of written notes that overlap that half bar (written frame, `score.tickAt` of its played time).

| Category (share of all truth notes)               | O comp | A comp |
| ------------------------------------------------- | ------ | ------ | ---- | ---- | ---- |
| in chord, no strum written at that time           | 17.2   | 17.5   | 20.2 | 19.9 | 18.9 |
| in chord, strum at that time, other tick or pitch | 6.8    | 8.7    | 5.9  | 6.0  | 6.2  |
| in chord, strum at that time, right place         | 59.8   | 57.7   | 53.9 | 55.9 | 56.1 |
| pitch not in the written chord of its half bar    | 16.2   | 16.2   | 19.9 | 18.2 | 18.9 |

## Grid needed against grid chosen, per beat

Per truth beat that holds a truth note: rows are the grid the truth notes of that beat need (their ticks within the beat; `late eighth only` = a note at 2/3 or 1/3 of the beat and nothing finer); columns the subdivision rhythm.ts chose for that beat. Cells: beats / truth notes / notes not `right`. For comp (chords + strums) the chosen grid is the one the strums were placed with (strum moments read again on the pulse, as `rhythm.place` does); for solo the pulse's own reading.

| Source, mode | Needed           | none           | eighths         | swung eighths | sixteenths     | triplets       | sextuplets   | compound | (empty beat)   |
| ------------ | ---------------- | -------------- | --------------- | ------------- | -------------- | -------------- | ------------ | -------- | -------------- |
| O comp       | none             | 115 / 314 / 28 |                 |               |                |                |              |          | 42 / 107 / 66  |
| O comp       | eighths          | 55 / 219 / 112 | 179 / 691 / 115 | 7 / 32 / 1    |                |                |              |          | 67 / 219 / 186 |
| O comp       | late eighth only |                |                 |               |                |                |              |          |                |
| O comp       | sixteenths       | 67 / 326 / 159 | 70 / 334 / 179  | 8 / 40 / 26   | 36 / 221 / 53  |                | 1 / 7 / 5    |          | 17 / 72 / 55   |
| O comp       | triplets         |                |                 |               |                |                |              |          |                |
| O comp       | mixed/sextuplets |                |                 |               |                |                |              |          |                |
| O solo       | none             | 68 / 85 / 8    |                 |               |                |                |              |          | 27 / 29 / 14   |
| O solo       | eighths          | 7 / 16 / 11    | 164 / 284 / 28  | 22 / 34 / 1   |                | 2 / 6 / 4      |              |          | 14 / 28 / 26   |
| O solo       | late eighth only |                |                 |               |                |                |              |          |                |
| O solo       | sixteenths       | 29 / 68 / 54   | 58 / 144 / 91   | 27 / 46 / 31  | 89 / 254 / 41  | 40 / 111 / 86  | 6 / 26 / 19  |          | 21 / 49 / 48   |
| O solo       | triplets         |                |                 |               |                |                |              |          |                |
| O solo       | mixed/sextuplets |                |                 |               |                |                |              |          |                |
| A comp       | none             | 108 / 295 / 86 | 7 / 19 / 5      |               | 6 / 22 / 9     | 1 / 1 / 0      |              |          | 35 / 84 / 45   |
| A comp       | eighths          | 50 / 173 / 93  | 191 / 765 / 170 |               | 36 / 125 / 40  | 4 / 20 / 10    |              |          | 27 / 78 / 75   |
| A comp       | late eighth only |                |                 |               |                |                |              |          |                |
| A comp       | sixteenths       | 48 / 221 / 111 | 57 / 266 / 146  |               | 67 / 400 / 138 | 6 / 30 / 30    | 2 / 7 / 3    |          | 19 / 76 / 65   |
| A comp       | triplets         |                |                 |               |                |                |              |          |                |
| A comp       | mixed/sextuplets |                |                 |               |                |                |              |          |                |
| A solo       | none             | 76 / 94 / 12   | 3 / 3 / 0       |               | 2 / 3 / 1      |                |              |          | 14 / 14 / 0    |
| A solo       | eighths          | 7 / 17 / 11    | 159 / 277 / 27  | 21 / 33 / 0   | 12 / 21 / 7    | 6 / 13 / 8     | 2 / 4 / 1    |          | 2 / 3 / 3      |
| A solo       | late eighth only |                |                 |               |                |                |              |          |                |
| A solo       | sixteenths       | 18 / 31 / 26   | 46 / 102 / 68   | 28 / 48 / 33  | 94 / 270 / 33  | 72 / 205 / 147 | 10 / 40 / 31 |          | 2 / 2 / 2      |
| A solo       | triplets         |                |                 |               |                |                |              |          |                |
| A solo       | mixed/sextuplets |                |                 |               |                |                |              |          |                |

### Tick-off notes by the grid chosen for their beat

| Chosen grid   | O comp | O solo | A comp | A solo |
| ------------- | ------ | ------ | ------ | ------ |
| (empty beat)  | 3      | 5      | 0      | 1      |
| eighths       | 15     | 45     | 20     | 34     |
| none          | 8      | 19     | 9      | 15     |
| sextuplets    | 2      | 16     | 2      | 23     |
| sixteenths    | 0      | 0      | 15     | 7      |
| swung eighths | 20     | 29     | 0      | 30     |
| triplets      | 0      | 79     | 25     | 126    |

## The three worst clips per mode (by O's right share), 6 typical bars each

### 04_SS1-100-C#\_comp (comp; O right 38%, simple, written 100 4/4 vs truth 100 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 4  truth: 0:49.65 6:56 9:61 12:56 15:65 18:61 24:49.68 30:49 33:61 39:56.65 42:61 45:45.55
       written: 6:56 12:56 18:61 30:49 36:56
bar 5  truth: 0:42.49.58 6:54 9:58 12:54 18:58 24:42.66 30:54 33:58 36:54 39:61 42:58
       written: 6:54 12:54 30:54 36:54
bar 6  truth: 0:42.58.61 6:54 9:58 12:54 15:61 18:58 24:42.66 30:54 33:58 36:54 42:58
       written: 0:42.54.58.61 6:54 12:54 30:54 36:54
bar 7  truth: 0:49.65 9:61.65 12:56 15:65 18:61 24:49.68 30:56 33:61 36:56 39:65 42:56.61
       written: 9:61 12:56 18:61 30:56 36:56
bar 8  truth: 0:49.65 6:56.65 9:61 12:56 15:65 18:61 24:56.68 45:45
       written: 6:56 12:56 24:56.68 45:45
bar 9  truth: 0:44.51 6:56 9:60 12:56 18:60 24:44.68 30:56 33:60 36:56
       written: 0:44.51 6:56 9:60 12:56 30:56 36:56
```

### 03_Rock3-117-Bb_comp (comp; O right 46%, simple, written 117 4/4 vs truth 117 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 10  truth: 0:53.57 6:53.57 12:57.60.65 21:60.65 30:53.57 36:53.57.60.65
       written: 12:53.57.60.65 36:53.57.60
bar 11  truth: 0:55.58 6:55.58 12:58.62.67 21:62.67 36:55.58.62.67
       written: 12:55.58.62.67
bar 12  truth: 0:50.57 3:62 6:57 12:57.62.65 21:65 30:50.57.62 36:57.62.64 42:55
       written: 0:62 12:50.57.62.65 36:50.57.62.64 42:55
bar 13  truth: 12:51.55.58.63.67 21:63.67 30:55 36:55.58.63 42:55
       written: 12:51.55.58.63.67 21:67 30:55 36:51.55.58.63.67
bar 14  truth: 0:46 6:46 12:50.53.58.62.67 21:58.62.67 30:46.50 36:50.53.58 42:45
       written: 0:46 12:46.50.53.58.62.67 36:46.50.53.58
bar 15  truth: 0:51.55 6:51.55 12:55.58.63 15:67 21:63.67 30:51.55 36:55.58.63.67
       written: 12:51.55.58.63.67 36:51.55.63.67
```

### 02_Rock2-85-F_comp (comp; O right 49%, simple, written 85 4/4 vs truth 85 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 6  truth: 0:48.55 6:48 12:48.55 18:55.60 36:55.60.62 42:53.59
       written: 0:55 12:55 18:60 42:53
bar 7  truth: 0:53 6:53 12:65 18:60 24:48.53 30:68 36:67 42:65
       written: 12:65 36:67 42:65
bar 8  truth: 0:53 6:53 12:60 18:53 24:65 30:53 36:65.68 42:62.67
       written: 12:60 24:65 30:53 36:68 42:62.67
bar 9  truth: 0:46 6:46 12:46.53.58 18:46.53 24:46.53.58 30:46.53 36:46.53.56 42:43
       written: 0:46 12:46.53.58 24:46.53.58
bar 10  truth: 0:51 6:51 12:51.58.63.65 18:51.58 24:58.63.65 30:58.61.65 36:51.58.65 42:51.58.61.65
       written: 0:51 12:51.58.63 24:65 30:51.58.61.65 42:51.58.61.65
bar 11  truth: 0:44 6:44 12:44.51.56 18:44.51 24:44.51.56 30:44.51 36:44.51.56 42:43.48 45:53
       written: 0:44 12:44.51.56 24:44.51.56 36:44.51.56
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

### 01_SS2-88-F_solo (solo; O right 49%, simple, written 88 4/4 vs truth 88 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 10  truth: 0:65 6:63 9:65 12:70 18:63 21:65 24:70 30:63 33:65 36:70 39:65 45:63
       written: 4:63 8:65 12:70 18:63 21:65 24:70 45:63
bar 11  truth: 0:63 6:61 9:58 12:61 18:63 21:63 24:63 36:63 42:61 45:58
       written: 6:61 9:58 12:61 18:63 36:63 42:61 45:58
bar 12  truth: 12:61 15:58 21:58 24:58 36:58 39:58 45:58
       written: 12:61 18:58
bar 13  truth: 0:55 12:55 18:58 24:58 30:61 33:61 36:63 39:63 45:63
       written: 0:55 12:55 18:58 24:58 30:61 36:63
bar 14  truth: 0:60 6:63 12:63 18:63 21:65 24:65 36:65 42:65 45:65
       written: 0:60 6:63 12:63 21:65
bar 15  truth: 0:68 6:67 9:65 12:65 21:65 24:67 27:68 30:67 33:65 36:65 45:65
       written: 0:68 6:67 9:65 24:67 27:68 30:67
```

### 02_SS3-84-Bb_solo (solo; O right 50%, simple, written 84 4/4 vs truth 84 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 8  truth: 0:62 12:60 24:63 27:62 33:60 36:62 39:60.62 45:58
       written: 0:62 12:60 24:63 30:62 44:58
bar 9  truth: 0:53 9:58 21:58 24:55 33:58 42:58 45:58
       written: 0:53 8:58 24:55 33:58
bar 10  truth: 0:53 9:58 18:58 21:58 24:57 33:58 36:60 42:58
       written: 24:57 33:58 36:60 42:58
bar 11  truth: 0:53 9:58 15:58 21:58 24:57 33:58 42:58 45:60
       written: 0:53 8:58 24:57 33:58 45:60
bar 12  truth: 0:62 6:60 9:62 12:65 18:62 21:60 24:67 30:65 33:62 36:65 39:62 45:60
       written: 0:62 6:60 9:62 12:65 16:62 20:60 24:67 28:65 32:62 36:65 40:62 44:60
bar 13  truth: 0:58 9:53 18:58 21:58 24:57 33:58 42:60
       written: 0:58 8:53 18:58 24:57 33:58 42:60
```

## Checks

- right == bench.ts page for all 240 clip/system/variant runs (script throws otherwise).
- Clips where bench.ts's `write` could not pass the truth grid (no app analysis): none.
- Written notes without a played time (held chords): 350 (their time is `timeOf(start)`).
- Right matches whose played time is more than 60 ms from the truth onset (bench's page ignores time): 193 of 20832.
