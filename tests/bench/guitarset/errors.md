# Where the GuitarSet page errors go (true beats as the known grid)

## Page recall, precision and F1 (base; main variant: comp = chords + strums, solo = line)

recall = right truth notes / truth notes; precision = written notes that are some truth note's `right` match / written notes in the bars the truth covers; counts summed over the 24 clips, F1 from the summed recall and precision. Checked equal to bench.ts's `pageMetrics` for every run.

| System | Mode | Truth notes | Written notes | recall % | precision % | F1 % |
| --- | --- | --- | --- | --- | --- | --- |
| O truth notes | comp | 2582 | 1963 | 61.7 | 81.1 | 70.1 |
| O truth notes | solo | 1180 | 911 | 63.1 | 81.8 | 71.3 |
| A Basic Pitch | comp | 2582 | 2963 | 58.5 | 51.0 | 54.5 |
| A Basic Pitch | solo | 1180 | 1107 | 72.3 | 77.1 | 74.6 |
| B guitar-gaps | comp | 2582 | 2098 | 55.2 | 68.0 | 60.9 |
| B guitar-gaps | solo | 1180 | 851 | 56.5 | 78.4 | 65.7 |
| C Dettato | comp | 2582 | 2194 | 55.1 | 64.9 | 59.6 |
| C Dettato | solo | 1180 | 943 | 61.7 | 77.2 | 68.6 |
| D YourMT3+ | comp | 2582 | 1963 | 57.2 | 75.2 | 65.0 |
| D YourMT3+ | solo | 1180 | 904 | 59.9 | 78.2 | 67.9 |

## Writer modes compared (4 runs: base, PARTIAL=all, PARTIAL=fresh, PARTIAL=loud)

Same table, one cell per writer mode (process.env.PARTIAL set before each write; the detailed sections below are for base only).

| System | Mode | base: recall / precision / F1 % | PARTIAL=all: recall / precision / F1 % | PARTIAL=fresh: recall / precision / F1 % | PARTIAL=loud: recall / precision / F1 % |
| --- | --- | --- | --- | --- | --- |
| O truth notes | comp | 61.7 / 81.1 / 70.1 | 83.3 / 85.0 / 84.2 | 71.9 / 84.0 / 77.5 | 83.3 / 85.0 / 84.2 |
| O truth notes | solo | 63.1 / 81.8 / 71.3 | 63.1 / 81.8 / 71.3 | 63.1 / 81.8 / 71.3 | 63.1 / 81.8 / 71.3 |
| A Basic Pitch | comp | 58.5 / 51.0 / 54.5 | 69.0 / 39.7 / 50.4 | 61.0 / 48.4 / 54.0 | 68.2 / 43.6 / 53.2 |
| A Basic Pitch | solo | 72.3 / 77.1 / 74.6 | 72.3 / 77.1 / 74.6 | 72.3 / 77.1 / 74.6 | 72.3 / 77.1 / 74.6 |
| B guitar-gaps | comp | 55.2 / 68.0 / 60.9 | 71.9 / 72.7 / 72.3 | 61.7 / 71.6 / 66.3 | 71.9 / 72.7 / 72.3 |
| B guitar-gaps | solo | 56.5 / 78.4 / 65.7 | 56.5 / 78.4 / 65.7 | 56.5 / 78.4 / 65.7 | 56.5 / 78.4 / 65.7 |
| C Dettato | comp | 55.1 / 64.9 / 59.6 | 73.7 / 67.2 / 70.3 | 65.4 / 66.0 / 65.7 | 71.6 / 67.4 / 69.4 |
| C Dettato | solo | 61.7 / 77.2 / 68.6 | 61.7 / 77.2 / 68.6 | 61.7 / 77.2 / 68.6 | 61.7 / 77.2 / 68.6 |
| D YourMT3+ | comp | 57.2 / 75.2 / 65.0 | 76.0 / 77.7 / 76.8 | 65.6 / 76.9 / 70.8 | 76.0 / 77.7 / 76.8 |
| D YourMT3+ | solo | 59.9 / 78.2 / 67.9 | 59.9 / 78.2 / 67.9 | 59.9 / 78.2 / 67.9 | 59.9 / 78.2 / 67.9 |

## The truth's feel per clip (measured, not assumed from the style)

For each truth onset, x = its fraction of its beat; for a common lean L (-60 to +60 ms, 5 ms steps, subtracted from every onset) the mean distance in ms to the nearest of the straight set {0, 1/4, 1/2, 3/4, 1} and the triplet set {0, 1/3, 2/3, 1}, over onsets whose nearest position in both sets is not the beat itself; each set takes its best L. Triplet feel = triplet error < 0.7 x straight error and at least 12 onsets counted (counted: at the best straight lean / at the best triplet lean). "unclear" = ratio from 0.6 to 1.0. The lean is not applied to the truth ticks.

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

- O comp (2582 notes, 1963 written): recall 62%, precision 81%, F1 70%; right 62%, no note, dropped by writer 34%, tick-off 3%, strum-collapsed 1%; 12% of notes sit on an ambiguous truth tick.
- O solo (1180 notes, 911 written): recall 63%, precision 82%, F1 71%; right 63%, no note, dropped by writer 23%, tick-off 14%; 17% of notes sit on an ambiguous truth tick.
- A comp (2582 notes, 2963 written): recall 58%, precision 51%, F1 54%; right 58%, no note, dropped by writer 26%, no note, never produced 9%, tick-off 5%; 12% of notes sit on an ambiguous truth tick.
- A solo (1180 notes, 1107 written): recall 72%, precision 77%, F1 75%; right 72%, no note, never produced 14%, tick-off 13%, no note, dropped by writer 1%; 17% of notes sit on an ambiguous truth tick.
- B comp (2582 notes, 2098 written): recall 55%, precision 68%, F1 61%; right 55%, no note, dropped by writer 23%, no note, never produced 18%, tick-off 2%; 12% of notes sit on an ambiguous truth tick.
- B solo (1180 notes, 851 written): recall 57%, precision 78%, F1 66%; right 57%, no note, dropped by writer 23%, tick-off 11%, no note, never produced 9%; 17% of notes sit on an ambiguous truth tick.
- C comp (2582 notes, 2194 written): recall 55%, precision 65%, F1 60%; right 55%, no note, dropped by writer 31%, no note, never produced 8%, tick-off 4%; 12% of notes sit on an ambiguous truth tick.
- C solo (1180 notes, 943 written): recall 62%, precision 77%, F1 69%; right 62%, no note, dropped by writer 21%, tick-off 12%, no note, never produced 5%; 17% of notes sit on an ambiguous truth tick.
- D comp (2582 notes, 1963 written): recall 57%, precision 75%, F1 65%; right 57%, no note, dropped by writer 28%, no note, never produced 11%, tick-off 3%; 12% of notes sit on an ambiguous truth tick.
- D solo (1180 notes, 904 written): recall 60%, precision 78%, F1 68%; right 60%, no note, dropped by writer 20%, tick-off 13%, no note, never produced 7%; 17% of notes sit on an ambiguous truth tick.

Shares are of all truth notes; the first of the two column groups below counts every note, the second only notes whose truth tick is not a coin flip. Generated by tests/bench/guitarset/errors.ts from the caches; nothing was run through a model.

## Buckets by system and mode (comp: chords + strums; solo: line)

| Group | Truth notes | right % (recall) | precision % | F1 % | no note: never produced % | no note: dropped by writer % | tick-off % | strum-collapsed % | unambiguous share % | right (unamb) % | never (unamb) % | dropped (unamb) % | tick-off (unamb) % | strum-coll. (unamb) % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O comp | 2582 | 61.7 | 81.1 | 70.1 | 0.0 | 33.9 | 3.0 | 1.5 | 87.9 | 63.3 | 0.0 | 33.9 | 2.7 | 0.1 |
| O solo | 1180 | 63.1 | 81.8 | 71.3 | 0.0 | 22.8 | 14.1 | 0.0 | 83.1 | 68.7 | 0.0 | 22.0 | 9.3 | 0.0 |
| A comp | 2582 | 58.5 | 51.0 | 54.5 | 9.3 | 25.7 | 5.3 | 1.3 | 87.9 | 59.9 | 8.6 | 26.3 | 4.9 | 0.2 |
| A solo | 1180 | 72.3 | 77.1 | 74.6 | 14.0 | 0.8 | 13.0 | 0.0 | 83.1 | 79.1 | 12.2 | 0.5 | 8.2 | 0.0 |
| B comp | 2582 | 55.2 | 68.0 | 60.9 | 17.8 | 23.4 | 2.2 | 1.3 | 87.9 | 56.6 | 17.4 | 23.7 | 2.1 | 0.2 |
| B solo | 1180 | 56.5 | 78.4 | 65.7 | 8.8 | 23.3 | 11.4 | 0.0 | 83.1 | 61.9 | 8.2 | 22.8 | 7.1 | 0.0 |
| C comp | 2582 | 55.1 | 64.9 | 59.6 | 8.3 | 30.8 | 4.5 | 1.4 | 87.9 | 55.9 | 7.8 | 31.6 | 4.5 | 0.2 |
| C solo | 1180 | 61.7 | 77.2 | 68.6 | 5.0 | 21.1 | 12.2 | 0.0 | 83.1 | 67.3 | 4.5 | 20.0 | 8.2 | 0.0 |
| D comp | 2582 | 57.2 | 75.2 | 65.0 | 10.7 | 27.8 | 2.9 | 1.4 | 87.9 | 58.8 | 10.1 | 28.0 | 2.8 | 0.3 |
| D solo | 1180 | 59.9 | 78.2 | 67.9 | 6.9 | 20.3 | 12.9 | 0.0 | 83.1 | 65.8 | 6.1 | 19.6 | 8.5 | 0.0 |

bucket `right` equals bench.ts's page % (same offset, same keys) for every clip, system and variant here: the script throws if one differs. Never produced = no note of that pitch with an onset within 60 ms in the source's output (O: impossible, and 0 here).

## Sub-splits

### Bucket 3, tick-off, by kind of disagreement

| Sub-bucket | O comp (% of all notes) | O solo (% of all notes) | A comp (% of all notes) | A solo (% of all notes) | B comp (% of all notes) | B solo (% of all notes) | C comp (% of all notes) | C solo (% of all notes) | D comp (% of all notes) | D solo (% of all notes) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| other | 0.0 (0) | 0.7 (8) | 0.1 (2) | 0.9 (11) | 0.0 (0) | 0.2 (2) | 0.0 (0) | 0.6 (7) | 0.0 (0) | 0.8 (10) |
| swing: truth late eighth, written straight (not marked swing) | 2.1 (53) | 3.1 (36) | 3.5 (90) | 2.7 (32) | 1.6 (42) | 2.9 (34) | 4.0 (102) | 2.5 (30) | 2.2 (56) | 3.0 (35) |
| triplet/straight: truth straight, written triplet | 0.1 (2) | 1.9 (22) | 0.8 (21) | 2.5 (30) | 0.0 (1) | 1.5 (18) | 0.0 (0) | 1.8 (21) | 0.0 (0) | 1.5 (18) |
| triplet/straight: truth triplet, written straight | 0.1 (3) | 3.6 (42) | 0.0 (0) | 2.5 (29) | 0.0 (0) | 2.8 (33) | 0.0 (1) | 2.5 (30) | 0.0 (1) | 3.4 (40) |
| ±1 sixteenth | 0.7 (19) | 4.9 (58) | 0.9 (24) | 4.3 (51) | 0.6 (15) | 4.0 (47) | 0.5 (13) | 4.7 (56) | 0.7 (18) | 4.2 (49) |

### Bucket 2, no written note, by stage

| Sub-bucket | O comp (% of all notes) | O solo (% of all notes) | A comp (% of all notes) | A solo (% of all notes) | B comp (% of all notes) | B solo (% of all notes) | C comp (% of all notes) | C solo (% of all notes) | D comp (% of all notes) | D solo (% of all notes) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chord reduction: no strum or attack written there | 14.0 (362) | 0.0 (0) | 7.0 (180) | 0.0 (0) | 8.8 (227) | 0.0 (0) | 13.2 (341) | 0.0 (0) | 11.7 (303) | 0.0 (0) |
| chord reduction: strum written without this pitch | 1.9 (49) | 0.0 (0) | 3.8 (98) | 0.0 (0) | 0.4 (10) | 0.0 (0) | 2.3 (59) | 0.0 (0) | 1.3 (33) | 0.0 (0) |
| dropped after placing (same start and pitch, or range) | 0.0 (0) | 0.4 (5) | 0.0 (0) | 0.5 (6) | 0.0 (0) | 0.4 (5) | 0.0 (0) | 0.4 (5) | 0.0 (0) | 0.3 (4) |
| lost in joinNotes (merged, shadow or lead piece) | 12.3 (317) | 12.0 (142) | 7.2 (185) | 0.0 (0) | 10.8 (279) | 16.5 (195) | 9.2 (238) | 11.9 (140) | 9.3 (241) | 12.0 (142) |
| lost in pickLine (one note a moment) | 0.0 (0) | 4.7 (55) | 0.0 (0) | 0.0 (0) | 0.0 (0) | 2.3 (27) | 0.0 (0) | 4.5 (53) | 0.0 (0) | 4.1 (48) |
| never produced | 0.0 (0) | 0.0 (0) | 9.3 (239) | 14.0 (165) | 17.8 (460) | 8.8 (104) | 8.3 (214) | 5.0 (59) | 10.7 (275) | 6.9 (82) |
| same pitch written 60-250 ms from the onset (outside the match window) | 5.7 (147) | 5.7 (67) | 7.7 (200) | 0.3 (3) | 3.4 (89) | 4.1 (48) | 6.0 (156) | 4.3 (51) | 5.5 (142) | 3.8 (45) |

Bucket 4 (strum-collapsed, comp only) is in the first table; its tick differences are in the histogram.

## By style (main variant)

| Group | Truth notes | right % (recall) | precision % | F1 % | no note: never produced % | no note: dropped by writer % | tick-off % | strum-collapsed % | unambiguous share % | right (unamb) % | never (unamb) % | dropped (unamb) % | tick-off (unamb) % | strum-coll. (unamb) % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O Bossa Nova | 693 | 62.6 | 81.6 | 70.9 | 0.0 | 32.8 | 2.0 | 2.6 | 75.9 | 65.2 | 0.0 | 33.1 | 1.5 | 0.2 |
| O Funk | 924 | 65.7 | 85.1 | 74.2 | 0.0 | 26.9 | 5.6 | 1.7 | 87.0 | 70.8 | 0.0 | 27.2 | 1.7 | 0.2 |
| O Jazz | 667 | 76.0 | 82.4 | 79.1 | 0.0 | 14.5 | 9.3 | 0.1 | 94.5 | 76.5 | 0.0 | 14.4 | 9.0 | 0.0 |
| O Rock | 817 | 51.4 | 85.2 | 64.1 | 0.0 | 43.6 | 4.7 | 0.4 | 82.3 | 53.3 | 0.0 | 45.2 | 1.5 | 0.0 |
| O Singer-Songwriter | 661 | 55.8 | 70.8 | 62.4 | 0.0 | 32.5 | 11.6 | 0.0 | 93.5 | 57.8 | 0.0 | 31.9 | 10.4 | 0.0 |
| A Bossa Nova | 693 | 64.5 | 55.2 | 59.5 | 8.2 | 21.8 | 3.0 | 2.5 | 75.9 | 67.9 | 8.2 | 22.4 | 1.3 | 0.2 |
| A Funk | 924 | 62.7 | 70.8 | 66.5 | 14.2 | 16.8 | 5.4 | 1.0 | 87.0 | 66.7 | 13.3 | 16.8 | 3.1 | 0.1 |
| A Jazz | 667 | 56.1 | 65.5 | 60.4 | 9.4 | 19.8 | 14.7 | 0.0 | 94.5 | 56.0 | 9.2 | 20.6 | 14.1 | 0.0 |
| A Rock | 817 | 63.3 | 58.9 | 61.0 | 14.4 | 14.9 | 6.6 | 0.7 | 82.3 | 67.9 | 11.5 | 17.0 | 3.6 | 0.1 |
| A Singer-Songwriter | 661 | 67.5 | 44.9 | 53.9 | 5.3 | 16.9 | 10.1 | 0.2 | 93.5 | 70.1 | 5.0 | 17.2 | 7.6 | 0.2 |
| B Bossa Nova | 693 | 60.3 | 66.1 | 63.1 | 16.6 | 18.8 | 1.7 | 2.6 | 75.9 | 63.9 | 16.9 | 18.3 | 0.6 | 0.4 |
| B Funk | 924 | 59.0 | 77.1 | 66.8 | 15.5 | 20.3 | 4.0 | 1.2 | 87.0 | 62.6 | 14.7 | 20.9 | 1.5 | 0.4 |
| B Jazz | 667 | 61.9 | 70.0 | 65.7 | 15.4 | 15.4 | 7.2 | 0.0 | 94.5 | 62.5 | 15.2 | 15.4 | 6.8 | 0.0 |
| B Rock | 817 | 46.6 | 73.7 | 57.1 | 19.8 | 29.1 | 3.9 | 0.5 | 82.3 | 49.4 | 20.5 | 29.2 | 0.9 | 0.0 |
| B Singer-Songwriter | 661 | 50.8 | 66.8 | 57.7 | 6.2 | 33.4 | 9.5 | 0.0 | 93.5 | 52.9 | 5.3 | 33.0 | 8.7 | 0.0 |
| C Bossa Nova | 693 | 60.8 | 62.3 | 61.5 | 9.1 | 24.7 | 2.7 | 2.7 | 75.9 | 62.2 | 9.3 | 26.4 | 1.7 | 0.4 |
| C Funk | 924 | 65.7 | 70.0 | 67.8 | 6.8 | 21.5 | 4.7 | 1.3 | 87.0 | 69.5 | 6.2 | 21.8 | 2.2 | 0.2 |
| C Jazz | 667 | 55.8 | 66.3 | 60.6 | 6.0 | 21.7 | 16.5 | 0.0 | 94.5 | 55.9 | 6.0 | 22.4 | 15.7 | 0.0 |
| C Rock | 817 | 50.1 | 76.2 | 60.4 | 9.7 | 36.0 | 3.8 | 0.5 | 82.3 | 53.4 | 9.4 | 36.2 | 1.0 | 0.0 |
| C Singer-Songwriter | 661 | 51.7 | 69.0 | 59.1 | 4.2 | 35.4 | 8.6 | 0.0 | 93.5 | 53.7 | 3.4 | 34.8 | 8.1 | 0.0 |
| D Bossa Nova | 693 | 61.9 | 74.4 | 67.6 | 8.9 | 25.3 | 1.2 | 2.7 | 75.9 | 65.2 | 8.6 | 25.5 | 0.4 | 0.4 |
| D Funk | 924 | 58.5 | 78.4 | 67.0 | 11.7 | 22.8 | 5.5 | 1.4 | 87.0 | 63.3 | 10.6 | 23.3 | 2.4 | 0.5 |
| D Jazz | 667 | 69.9 | 78.8 | 74.1 | 9.0 | 11.2 | 9.9 | 0.0 | 94.5 | 70.5 | 8.9 | 11.3 | 9.4 | 0.0 |
| D Rock | 817 | 49.3 | 80.4 | 61.2 | 11.3 | 35.6 | 3.3 | 0.5 | 82.3 | 51.8 | 10.9 | 36.8 | 0.6 | 0.0 |
| D Singer-Songwriter | 661 | 52.2 | 67.9 | 59.0 | 5.3 | 31.2 | 11.3 | 0.0 | 93.5 | 54.2 | 5.0 | 30.6 | 10.2 | 0.0 |

## Per clip

| Clip | Src | Truth notes | bench page % | right % | precision % | never % | dropped % | tick-off % | strum-coll. % | Offset (beats) | Grid kind chosen | Per-beat subdivision share (beats with a note) | Tempo, meter written vs truth | Truth grid applied |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | O | 133 | 54.9 | 54.9 | 78.5 | 0.0 | 42.9 | 2.3 | 0.0 | 0 | simple | eighths 67, none 28, sixteenths 5 | 129 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | A | 133 | 62.4 | 62.4 | 43.7 | 6.8 | 28.6 | 1.5 | 0.8 | 0 | simple | eighths 56, none 24, sixteenths 13, triplets 4, sextuplets 2 | 129 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | B | 133 | 53.4 | 53.4 | 63.4 | 9.8 | 36.1 | 0.0 | 0.8 | 0 | simple | eighths 66, none 34 | 129 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | C | 133 | 53.4 | 53.4 | 72.4 | 7.5 | 38.3 | 0.0 | 0.8 | 0 | simple | eighths 73, none 27 | 129 4/4 vs 129 4/4 | yes |
| 00_BN1-129-Eb_comp | D | 133 | 58.6 | 58.6 | 75.7 | 11.3 | 28.6 | 0.8 | 0.8 | 0 | simple | eighths 73, none 27 | 129 4/4 vs 129 4/4 | yes |
| 01_BN2-131-B_comp | O | 205 | 63.4 | 63.4 | 86.1 | 0.0 | 32.7 | 0.0 | 3.9 | 0 | simple | none 49, eighths 41, sextuplets 7, triplets 2 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | A | 205 | 72.7 | 72.7 | 59.6 | 6.3 | 16.6 | 0.5 | 3.9 | 0 | simple | none 40, eighths 40, sixteenths 13, sextuplets 6, triplets 2 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | B | 205 | 68.8 | 68.8 | 63.8 | 15.1 | 12.7 | 0.5 | 2.9 | 0 | simple | eighths 58, none 39, sixteenths 3 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | C | 205 | 61.0 | 61.0 | 49.4 | 9.3 | 22.4 | 3.9 | 3.4 | 0 | simple | eighths 69, none 31 | 131 4/4 vs 131 4/4 | yes |
| 01_BN2-131-B_comp | D | 205 | 59.0 | 59.0 | 75.6 | 5.9 | 31.7 | 0.0 | 3.4 | 0 | simple | none 54, eighths 37, sixteenths 7, sextuplets 2 | 131 4/4 vs 131 4/4 | yes |
| 02_BN3-154-E_comp | O | 243 | 56.4 | 56.4 | 74.1 | 0.0 | 38.7 | 0.8 | 4.1 | 0 | simple | eighths 56, none 36, triplets 6, sixteenths 2 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | A | 243 | 49.4 | 49.4 | 46.2 | 10.3 | 32.5 | 4.5 | 3.3 | 0 | simple | eighths 41, sixteenths 31, none 28 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | B | 243 | 50.2 | 50.2 | 60.7 | 25.9 | 17.7 | 1.6 | 4.5 | 0 | simple | none 53, eighths 45, sixteenths 3 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | C | 243 | 54.3 | 54.3 | 60.3 | 11.5 | 28.0 | 1.6 | 4.5 | 0 | simple | eighths 57, none 37, sixteenths 6 | 154 4/4 vs 154 4/4 | yes |
| 02_BN3-154-E_comp | D | 243 | 56.8 | 56.8 | 65.1 | 11.5 | 26.7 | 0.4 | 4.5 | 0 | simple | eighths 55, none 34, sixteenths 6, triplets 2, sextuplets 2 | 154 4/4 vs 154 4/4 | yes |
| 03_Funk1-114-Ab_comp | O | 174 | 73.0 | 73.0 | 87.6 | 0.0 | 24.7 | 0.6 | 1.7 | 0 | simple | eighths 68, none 28, sixteenths 5 | 114 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | A | 174 | 60.9 | 60.9 | 66.3 | 14.9 | 21.3 | 2.3 | 0.6 | 0 | simple | eighths 44, none 28, sixteenths 26, triplets 2 | 114 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | B | 174 | 59.8 | 59.8 | 74.8 | 26.4 | 11.5 | 1.7 | 0.6 | 0 | simple | eighths 53, none 37, sixteenths 10 | 114 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | C | 174 | 63.2 | 63.2 | 59.1 | 5.2 | 31.0 | 0.0 | 0.6 | 0 | simple | eighths 72, none 26, sixteenths 2 | 114 4/4 vs 114 4/4 | yes |
| 03_Funk1-114-Ab_comp | D | 174 | 67.2 | 67.2 | 77.5 | 14.4 | 16.7 | 1.1 | 0.6 | 0 | simple | eighths 62, none 38 | 114 4/4 vs 114 4/4 | yes |
| 04_Funk3-98-A_comp | O | 404 | 63.4 | 63.4 | 83.9 | 0.0 | 30.4 | 3.0 | 3.2 | 0 | simple | sixteenths 47, eighths 37, none 8, sextuplets 6, triplets 2 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | A | 404 | 53.7 | 53.7 | 63.1 | 13.6 | 28.2 | 2.5 | 2.0 | 0 | simple | sixteenths 69, eighths 16, sextuplets 9, none 5, triplets 2 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | B | 404 | 61.4 | 61.4 | 74.5 | 13.9 | 20.8 | 1.5 | 2.5 | 0 | simple | eighths 42, sixteenths 35, none 23 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | C | 404 | 70.8 | 70.8 | 71.7 | 7.7 | 18.8 | 0.0 | 2.7 | 0 | simple | sixteenths 67, eighths 30, triplets 2, none 2 | 98 4/4 vs 98 4/4 | yes |
| 04_Funk3-98-A_comp | D | 404 | 54.0 | 54.0 | 78.1 | 12.1 | 28.0 | 3.0 | 3.0 | 0 | simple | eighths 42, sixteenths 37, triplets 10, none 10, sextuplets 2 | 98 4/4 vs 98 4/4 | yes |
| 05_Jazz1-130-D_comp | O | 141 | 88.7 | 88.7 | 97.7 | 0.0 | 11.3 | 0.0 | 0.0 | 0 | swung + swing mark | swung eighths 55, none 45 | 130 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | A | 141 | 50.4 | 50.4 | 54.2 | 3.5 | 14.9 | 31.2 | 0.0 | 0 | simple | eighths 49, none 31, sixteenths 9, triplets 9, sextuplets 3 | 130 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | B | 141 | 66.0 | 66.0 | 73.8 | 19.1 | 14.9 | 0.0 | 0.0 | 0 | swung + swing mark | swung eighths 58, none 42 | 130 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | C | 141 | 43.3 | 43.3 | 44.9 | 3.5 | 13.5 | 39.7 | 0.0 | 0 | simple | eighths 53, none 26, sixteenths 18, triplets 3 | 130 4/4 vs 130 4/4 | yes |
| 05_Jazz1-130-D_comp | D | 141 | 85.1 | 85.1 | 99.2 | 5.0 | 9.9 | 0.0 | 0.0 | 0 | swung + swing mark | none 50, swung eighths 50 | 130 4/4 vs 130 4/4 | yes |
| 00_Jazz2-187-F#_comp | O | 242 | 69.0 | 69.0 | 65.7 | 0.0 | 12.4 | 18.2 | 0.4 | 0 | simple | none 71, eighths 24, sixteenths 5 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | A | 242 | 43.4 | 43.4 | 54.1 | 17.8 | 22.7 | 16.1 | 0.0 | 0 | simple | none 53, eighths 33, sixteenths 12, triplets 2 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | B | 242 | 47.5 | 47.5 | 56.4 | 24.0 | 11.2 | 17.4 | 0.0 | 0 | simple | none 68, eighths 30, sixteenths 3 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | C | 242 | 44.6 | 44.6 | 65.1 | 12.0 | 28.1 | 15.3 | 0.0 | 0 | simple | none 72, eighths 25, sixteenths 4 | 187 4/4 vs 187 4/4 | yes |
| 00_Jazz2-187-F#_comp | D | 242 | 55.4 | 55.4 | 60.1 | 15.7 | 9.5 | 19.4 | 0.0 | 0 | simple | none 70, eighths 25, sixteenths 5 | 187 4/4 vs 187 4/4 | yes |
| 01_Jazz3-150-C_comp | O | 145 | 60.0 | 60.0 | 87.9 | 0.0 | 31.7 | 8.3 | 0.0 | 0 | simple | none 84, eighths 13, sixteenths 3 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | A | 145 | 49.0 | 49.0 | 66.4 | 7.6 | 37.9 | 5.5 | 0.0 | 0 | simple | none 61, eighths 25, sixteenths 13, triplets 2 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | B | 145 | 60.0 | 60.0 | 64.9 | 9.0 | 31.0 | 0.0 | 0.0 | 0 | swung + swing mark | none 80, swung eighths 20 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | C | 145 | 51.0 | 51.0 | 61.2 | 3.4 | 38.6 | 6.9 | 0.0 | 0 | simple | eighths 65, none 32, sixteenths 3 | 150 4/4 vs 150 4/4 | yes |
| 01_Jazz3-150-C_comp | D | 145 | 60.7 | 60.7 | 77.9 | 9.0 | 23.4 | 6.9 | 0.0 | 0 | simple | none 84, sixteenths 8, eighths 8 | 150 4/4 vs 150 4/4 | yes |
| 02_Rock2-85-F_comp | O | 270 | 48.5 | 48.5 | 92.3 | 0.0 | 51.5 | 0.0 | 0.0 | 0 | simple | none 49, eighths 40, sixteenths 7, triplets 4 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | A | 270 | 63.7 | 63.7 | 52.3 | 8.1 | 24.4 | 3.7 | 0.0 | 0 | simple | eighths 32, none 27, sextuplets 17, sixteenths 15, triplets 10 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | B | 270 | 37.8 | 37.8 | 82.9 | 33.7 | 28.1 | 0.4 | 0.0 | 0 | simple | none 52, eighths 40, sixteenths 8 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | C | 270 | 47.0 | 47.0 | 81.4 | 16.3 | 36.7 | 0.0 | 0.0 | 0 | simple | eighths 55, none 39, sixteenths 4, triplets 2 | 85 4/4 vs 85 4/4 | yes |
| 02_Rock2-85-F_comp | D | 270 | 45.9 | 45.9 | 84.4 | 13.0 | 41.1 | 0.0 | 0.0 | 0 | simple | none 55, eighths 38, sixteenths 7 | 85 4/4 vs 85 4/4 | yes |
| 03_Rock3-117-Bb_comp | O | 241 | 46.5 | 46.5 | 81.2 | 0.0 | 51.5 | 0.8 | 1.2 | 0 | simple | eighths 48, none 43, sixteenths 7, sextuplets 3 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | A | 241 | 66.0 | 66.0 | 57.6 | 7.9 | 22.4 | 1.2 | 2.5 | 0 | simple | eighths 53, none 39, sixteenths 6, sextuplets 2 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | B | 241 | 50.6 | 50.6 | 66.7 | 15.4 | 32.4 | 0.0 | 1.7 | 0 | simple | none 63, eighths 31, sixteenths 6 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | C | 241 | 47.3 | 47.3 | 71.7 | 7.9 | 43.2 | 0.0 | 1.7 | 0 | simple | eighths 48, none 48, sixteenths 5 | 117 4/4 vs 117 4/4 | yes |
| 03_Rock3-117-Bb_comp | D | 241 | 45.2 | 45.2 | 78.4 | 12.0 | 41.1 | 0.0 | 1.7 | 0 | simple | none 54, eighths 43, sixteenths 2, sextuplets 2 | 117 4/4 vs 117 4/4 | yes |
| 04_SS1-100-C#_comp | O | 162 | 38.3 | 38.3 | 93.9 | 0.0 | 61.1 | 0.6 | 0.0 | 0 | simple | sixteenths 62, eighths 23, none 13, sextuplets 2 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | A | 162 | 53.7 | 53.7 | 26.9 | 2.5 | 40.1 | 3.1 | 0.6 | 0 | simple | sixteenths 62, eighths 15, none 13, sextuplets 6, triplets 4 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | B | 162 | 28.4 | 28.4 | 79.3 | 10.5 | 60.5 | 0.6 | 0.0 | 0 | simple | sixteenths 87, eighths 6, none 4, sextuplets 2 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | C | 162 | 28.4 | 28.4 | 75.4 | 6.8 | 64.2 | 0.6 | 0.0 | 0 | simple | sixteenths 83, none 9, eighths 6, triplets 2 | 100 4/4 vs 100 4/4 | yes |
| 04_SS1-100-C#_comp | D | 162 | 29.6 | 29.6 | 84.2 | 8.0 | 61.1 | 1.2 | 0.0 | 0 | simple | sixteenths 65, eighths 20, none 13, triplets 2 | 100 4/4 vs 100 4/4 | yes |
| 05_SS2-107-Ab_comp | O | 222 | 83.3 | 83.3 | 72.0 | 0.0 | 16.7 | 0.0 | 0.0 | 0 | simple | eighths 90, none 8, sixteenths 2 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | A | 222 | 76.6 | 76.6 | 42.7 | 3.2 | 20.3 | 0.0 | 0.0 | 0 | simple | eighths 66, sixteenths 22, none 6, triplets 5, sextuplets 2 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | B | 222 | 78.8 | 78.8 | 66.3 | 3.6 | 17.6 | 0.0 | 0.0 | 0 | simple | eighths 80, none 20 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | C | 222 | 76.1 | 76.1 | 70.4 | 1.8 | 22.1 | 0.0 | 0.0 | 0 | simple | eighths 78, sixteenths 16, none 6 | 107 4/4 vs 107 4/4 | yes |
| 05_SS2-107-Ab_comp | D | 222 | 82.0 | 82.0 | 70.5 | 5.0 | 13.1 | 0.0 | 0.0 | 0 | simple | eighths 88, none 10, sixteenths 2 | 107 4/4 vs 107 4/4 | yes |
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
| 02_Jazz1-200-B_solo | O | 42 | 83.3 | 83.3 | 87.5 | 0.0 | 4.8 | 11.9 | 0.0 | 0 | simple | none 89, eighths 8, triplets 3 | 200 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | A | 42 | 83.3 | 83.3 | 79.5 | 4.8 | 0.0 | 11.9 | 0.0 | 0 | simple | none 85, eighths 15 | 200 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | B | 42 | 69.0 | 69.0 | 85.3 | 9.5 | 11.9 | 9.5 | 0.0 | 0 | simple | none 94, eighths 6 | 200 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | C | 42 | 85.7 | 85.7 | 81.8 | 0.0 | 0.0 | 14.3 | 0.0 | 0 | simple | none 85, eighths 10, sixteenths 5 | 200 4/4 vs 200 4/4 | yes |
| 02_Jazz1-200-B_solo | D | 42 | 78.6 | 78.6 | 82.5 | 2.4 | 4.8 | 14.3 | 0.0 | 0 | simple | none 89, eighths 11 | 200 4/4 vs 200 4/4 | yes |
| 03_Jazz3-137-Eb_solo | O | 97 | 95.9 | 95.9 | 98.9 | 0.0 | 3.1 | 1.0 | 0.0 | 0 | swung + swing mark | swung eighths 86, triplets 9, none 5 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | A | 97 | 94.8 | 94.8 | 96.8 | 2.1 | 1.0 | 2.1 | 0.0 | 0 | swung + swing mark | swung eighths 85, none 7, triplets 7, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | B | 97 | 91.8 | 91.8 | 96.7 | 1.0 | 5.2 | 2.1 | 0.0 | 0 | swung + swing mark | swung eighths 86, triplets 7, none 5, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | C | 97 | 95.9 | 95.9 | 98.9 | 1.0 | 2.1 | 1.0 | 0.0 | 0 | swung + swing mark | swung eighths 84, triplets 9, none 5, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 03_Jazz3-137-Eb_solo | D | 97 | 93.8 | 93.8 | 96.8 | 1.0 | 2.1 | 3.1 | 0.0 | 0 | swung + swing mark | swung eighths 86, triplets 7, none 5, sixteenths 2 | 137 4/4 vs 137 4/4 | yes |
| 04_Rock1-90-C#_solo | O | 74 | 86.5 | 86.5 | 91.4 | 0.0 | 5.4 | 8.1 | 0.0 | 0 | simple | eighths 76, sixteenths 18, triplets 3, none 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | A | 74 | 82.4 | 82.4 | 76.3 | 6.8 | 1.4 | 9.5 | 0.0 | 0 | simple | eighths 66, sixteenths 26, triplets 3, sextuplets 3, none 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | B | 74 | 70.3 | 70.3 | 81.3 | 9.5 | 12.2 | 8.1 | 0.0 | 0 | simple | eighths 74, sixteenths 18, none 6, triplets 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | C | 74 | 78.4 | 78.4 | 81.7 | 4.1 | 10.8 | 6.8 | 0.0 | 0 | simple | eighths 74, sixteenths 18, none 6, triplets 3 | 90 4/4 vs 90 4/4 | yes |
| 04_Rock1-90-C#_solo | D | 74 | 78.4 | 78.4 | 82.9 | 9.5 | 5.4 | 6.8 | 0.0 | 0 | simple | eighths 66, sixteenths 23, none 9, triplets 3 | 90 4/4 vs 90 4/4 | yes |
| 05_Rock2-142-D_solo | O | 86 | 73.3 | 73.3 | 82.9 | 0.0 | 11.6 | 15.1 | 0.0 | 0 | simple | eighths 84, none 14, sixteenths 2 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | A | 86 | 79.1 | 79.1 | 76.4 | 5.8 | 1.2 | 14.0 | 0.0 | 0 | simple | eighths 78, none 13, sixteenths 9 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | B | 86 | 69.8 | 69.8 | 80.0 | 9.3 | 9.3 | 11.6 | 0.0 | 0 | simple | eighths 81, none 13, sixteenths 6 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | C | 86 | 76.7 | 76.7 | 79.5 | 1.2 | 9.3 | 12.8 | 0.0 | 0 | simple | eighths 80, sixteenths 10, none 10 | 142 4/4 vs 142 4/4 | yes |
| 05_Rock2-142-D_solo | D | 86 | 73.3 | 73.3 | 80.8 | 8.1 | 8.1 | 10.5 | 0.0 | 0 | simple | eighths 79, none 15, sixteenths 6 | 142 4/4 vs 142 4/4 | yes |
| 00_Rock3-148-C_solo | O | 146 | 34.2 | 34.2 | 74.6 | 0.0 | 54.1 | 11.6 | 0.0 | 0 | simple | eighths 57, none 33, sixteenths 6, triplets 4 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | A | 146 | 39.0 | 39.0 | 54.8 | 45.9 | 0.0 | 15.1 | 0.0 | 0 | simple | eighths 46, none 31, triplets 11, sixteenths 8, sextuplets 3 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | B | 146 | 30.8 | 30.8 | 62.5 | 13.0 | 45.9 | 10.3 | 0.0 | 0 | simple | eighths 57, none 26, triplets 11, sixteenths 7 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | C | 146 | 30.1 | 30.1 | 64.7 | 8.2 | 51.4 | 10.3 | 0.0 | 0 | simple | eighths 55, none 32, sixteenths 9, triplets 4 | 148 4/4 vs 148 4/4 | yes |
| 00_Rock3-148-C_solo | D | 146 | 33.6 | 33.6 | 73.1 | 9.6 | 47.9 | 8.9 | 0.0 | 0 | simple | eighths 63, none 29, sixteenths 6, triplets 2 | 148 4/4 vs 148 4/4 | yes |
| 01_SS2-88-F_solo | O | 154 | 34.4 | 34.4 | 53.0 | 0.0 | 35.1 | 30.5 | 0.0 | 0 | simple | sixteenths 38, eighths 23, none 21, triplets 19 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | A | 154 | 63.0 | 63.0 | 63.4 | 8.4 | 1.3 | 27.3 | 0.0 | 0 | simple | triplets 34, sixteenths 30, none 18, eighths 10, sextuplets 8 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | B | 154 | 31.2 | 31.2 | 55.2 | 7.1 | 37.7 | 24.0 | 0.0 | 0 | simple | sixteenths 36, none 23, eighths 20, triplets 20 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | C | 154 | 35.1 | 35.1 | 55.7 | 6.5 | 37.0 | 21.4 | 0.0 | 0 | simple | sixteenths 26, none 24, eighths 22, triplets 22, sextuplets 6 | 88 4/4 vs 88 4/4 | yes |
| 01_SS2-88-F_solo | D | 154 | 29.9 | 29.9 | 49.5 | 5.8 | 35.7 | 28.6 | 0.0 | 0 | simple | sixteenths 38, eighths 21, triplets 19, none 17, sextuplets 4 | 88 4/4 vs 88 4/4 | yes |
| 02_SS3-84-Bb_solo | O | 123 | 56.1 | 56.1 | 70.4 | 0.0 | 20.3 | 23.6 | 0.0 | 0 | simple | triplets 36, sixteenths 25, eighths 23, none 16 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | A | 123 | 74.8 | 74.8 | 78.0 | 8.9 | 0.0 | 16.3 | 0.0 | 0 | simple | triplets 56, none 15, sixteenths 15, eighths 15 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | B | 123 | 54.5 | 54.5 | 71.3 | 4.1 | 21.1 | 20.3 | 0.0 | 0 | simple | triplets 36, sixteenths 26, none 19, eighths 19 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | C | 123 | 59.3 | 59.3 | 74.5 | 2.4 | 19.5 | 18.7 | 0.0 | 0 | simple | triplets 45, sixteenths 20, eighths 20, none 16 | 84 4/4 vs 84 4/4 | yes |
| 02_SS3-84-Bb_solo | D | 123 | 56.1 | 56.1 | 69.0 | 1.6 | 18.7 | 23.6 | 0.0 | 0 | simple | triplets 36, sixteenths 27, eighths 20, none 18 | 84 4/4 vs 84 4/4 | yes |

bench page % and right % are equal by construction (checked). Subdivision share is over the beats that hold a note in the pulse's own reading (`readings`/`choose`, recomputed as findRhythm does; tempo, meter and swing were checked equal to the score's).

## Tick differences (written − truth, in sixteenths; 1 sixteenth = 3 ticks)

| Difference | O comp tick-off | O comp strum-collapsed | O solo tick-off | A comp tick-off | A comp strum-collapsed | A solo tick-off | B comp tick-off | B comp strum-collapsed | B solo tick-off | C comp tick-off | C comp strum-collapsed | C solo tick-off | D comp tick-off | D comp strum-collapsed | D solo tick-off |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| -4 ticks (not a sixteenth) | 0 | 0 | 1 | 0 | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 1 | 0 | 0 | 1 |
| -1 sixteenths | 6 | 24 | 33 | 6 | 21 | 31 | 5 | 23 | 29 | 13 | 30 | 39 | 5 | 24 | 28 |
| -2 ticks (not a sixteenth) | 42 | 0 | 15 | 84 | 0 | 21 | 34 | 0 | 10 | 88 | 0 | 13 | 44 | 0 | 13 |
| -1 ticks (not a sixteenth) | 0 | 0 | 16 | 1 | 0 | 18 | 1 | 0 | 12 | 0 | 0 | 12 | 0 | 0 | 11 |
| +1 ticks (not a sixteenth) | 13 | 0 | 36 | 14 | 0 | 29 | 8 | 0 | 32 | 14 | 0 | 30 | 12 | 0 | 38 |
| +2 ticks (not a sixteenth) | 3 | 0 | 39 | 14 | 0 | 31 | 0 | 0 | 30 | 1 | 0 | 31 | 1 | 0 | 38 |
| +1 sixteenths | 13 | 13 | 25 | 18 | 12 | 20 | 10 | 10 | 18 | 0 | 5 | 17 | 13 | 12 | 21 |
| +4 ticks (not a sixteenth) | 0 | 1 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 2 |

Counts of notes. Differences are written tick (after the whole-beat offset) minus the truth tick the note was assigned; a bar boundary does not matter here.

## Written notes with no truth note (extras)

| Kind | O comp | O solo | A comp | A solo | B comp | B solo | C comp | C solo | D comp | D solo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| double (same pitch written twice) | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| model's spurious note (no truth) | 0 | 0 | 161 | 53 | 0 | 0 | 0 | 0 | 0 | 0 |
| octave error | 138 | 0 | 448 | 0 | 234 | 0 | 196 | 0 | 170 | 0 |
| re-attack of a ringing note | 57 | 0 | 493 | 19 | 114 | 8 | 98 | 3 | 79 | 4 |
| semitone/tone error | 22 | 0 | 53 | 28 | 67 | 18 | 54 | 22 | 37 | 9 |
| writer-added (chord fill / unmatched) | 39 | 0 | 128 | 0 | 201 | 24 | 272 | 46 | 89 | 32 |

Totals written per group for scale: O comp 1963, O solo 911, A comp 2963, A solo 1107, B comp 2133, B solo 851, C comp 2194, C solo 943, D comp 1963, D solo 904.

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
| all | 65.4 → 67.0 | 66.7 → 67.2 | 133 of 3762 (3.5%) |
| comp | 62.1 → 62.7 | 58.5 → 57.8 | 67 of 2582 (2.6%) |
| solo | 68.6 → 71.2 | 75.0 → 76.6 | 66 of 1180 (5.6%) |

| Clip | Notes | Median ms | IQR ms | IQR width | Notes changing tick | O right shifted | A right shifted |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 00_BN1-129-Eb_comp | 133 | 23.6 | 10.1 to 38.4 | 28.3 | 2 | 54.9 → 53.4 | 62.4 → 62.4 |
| 01_BN2-131-B_comp | 205 | 12.9 | -5.3 to 28.6 | 33.9 | 13 | 63.4 → 57.6 | 72.7 → 66.3 |
| 02_BN3-154-E_comp | 243 | 22.7 | 7.2 to 33.5 | 26.3 | 21 | 56.4 → 56.4 | 49.4 → 51.4 |
| 03_Funk1-114-Ab_comp | 174 | 20.3 | 5.6 to 33.2 | 27.6 | 7 | 73.0 → 68.4 | 60.9 → 57.5 |
| 04_Funk3-98-A_comp | 404 | 12.1 | -3.0 to 34.2 | 37.1 | 14 | 63.4 → 66.3 | 53.7 → 54.7 |
| 05_Jazz1-130-D_comp | 141 | -19.1 | -36.5 to -0.9 | 35.6 | 0 | 88.7 → 88.7 | 50.4 → 49.6 |
| 00_Jazz2-187-F#_comp | 242 | -6.6 | -18.9 to 8.5 | 27.4 | 1 | 69.0 → 86.8 | 43.4 → 43.4 |
| 01_Jazz3-150-C_comp | 145 | 6.4 | -3.8 to 19.0 | 22.9 | 0 | 60.0 → 60.0 | 49.0 → 49.0 |
| 02_Rock2-85-F_comp | 270 | 23.6 | 9.0 to 36.7 | 27.7 | 0 | 48.5 → 47.0 | 63.7 → 64.4 |
| 03_Rock3-117-Bb_comp | 241 | 27.9 | 14.1 to 40.1 | 26.1 | 8 | 46.5 → 46.1 | 66.0 → 64.7 |
| 04_SS1-100-C#_comp | 162 | 23.5 | 11.3 to 36.5 | 25.2 | 1 | 38.3 → 38.3 | 53.7 → 53.1 |
| 05_SS2-107-Ab_comp | 222 | -0.3 | -14.6 to 9.5 | 24.1 | 0 | 83.3 → 83.3 | 76.6 → 76.6 |
| 03_BN1-147-Gb_solo | 64 | 15.1 | -1.1 to 27.3 | 28.4 | 3 | 82.8 → 82.8 | 82.8 → 82.8 |
| 04_BN2-166-Ab_solo | 48 | 3.5 | -5.5 to 22.0 | 27.5 | 1 | 85.4 → 87.5 | 87.5 → 83.3 |
| 05_Funk1-97-C_solo | 58 | -20.6 | -39.8 to 8.4 | 48.2 | 6 | 63.8 → 70.7 | 63.8 → 70.7 |
| 00_Funk2-108-Eb_solo | 121 | 12.7 | -12.6 to 29.8 | 42.4 | 7 | 56.2 → 56.2 | 64.5 → 64.5 |
| 01_Funk3-112-C#_solo | 167 | 7.7 | -2.1 to 25.4 | 27.6 | 1 | 71.3 → 73.7 | 84.4 → 84.4 |
| 02_Jazz1-200-B_solo | 42 | 15.1 | 6.3 to 25.1 | 18.8 | 1 | 83.3 → 81.0 | 83.3 → 85.7 |
| 03_Jazz3-137-Eb_solo | 97 | 0.2 | -25.9 to 19.8 | 45.6 | 0 | 95.9 → 95.9 | 94.8 → 94.8 |
| 04_Rock1-90-C#_solo | 74 | -19.9 | -43.0 to 12.2 | 55.2 | 5 | 86.5 → 82.4 | 82.4 → 81.1 |
| 05_Rock2-142-D_solo | 86 | 10.1 | -3.6 to 27.2 | 30.8 | 6 | 73.3 → 74.4 | 79.1 → 81.4 |
| 00_Rock3-148-C_solo | 146 | 17.1 | -14.1 to 31.9 | 46.0 | 26 | 34.2 → 34.2 | 39.0 → 43.2 |
| 01_SS2-88-F_solo | 154 | 29.4 | 8.7 to 56.7 | 48.1 | 10 | 34.4 → 49.4 | 63.0 → 72.1 |
| 02_SS3-84-Bb_solo | 123 | 35.9 | 17.6 to 54.4 | 36.8 | 0 | 56.1 → 66.7 | 74.8 → 74.8 |

## Comp clips: chord reduction against tick placement

The same 12 comp clips, truth grid, written three ways: layout chords with strums (the app's), piano (every note placed, no chord reduction) and line (one note a moment).

| Group | Truth notes | right % (recall) | precision % | F1 % | no note: never produced % | no note: dropped by writer % | tick-off % | strum-collapsed % | unambiguous share % | right (unamb) % | never (unamb) % | dropped (unamb) % | tick-off (unamb) % | strum-coll. (unamb) % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O comp, chords+strums | 2582 | 61.7 | 81.1 | 70.1 | 0.0 | 33.9 | 3.0 | 1.5 | 87.9 | 63.3 | 0.0 | 33.9 | 2.7 | 0.1 |
| O comp, piano | 2582 | 65.3 | 93.3 | 76.8 | 0.0 | 30.0 | 3.8 | 0.9 | 87.9 | 67.7 | 0.0 | 28.9 | 3.3 | 0.1 |
| O comp, line | 2582 | 28.0 | 92.2 | 43.0 | 0.0 | 69.6 | 2.3 | 0.0 | 87.9 | 28.3 | 0.0 | 70.0 | 1.7 | 0.0 |
| A comp, chords+strums | 2582 | 58.5 | 51.0 | 54.5 | 9.3 | 25.7 | 5.3 | 1.3 | 87.9 | 59.9 | 8.6 | 26.3 | 4.9 | 0.2 |
| A comp, piano | 2582 | 46.2 | 58.8 | 51.7 | 9.9 | 38.3 | 4.8 | 0.9 | 87.9 | 48.1 | 9.2 | 38.1 | 4.5 | 0.1 |
| A comp, line | 2582 | 19.9 | 57.6 | 29.6 | 10.1 | 67.4 | 2.6 | 0.0 | 87.9 | 20.9 | 9.3 | 67.7 | 2.1 | 0.0 |
| B comp, chords+strums | 2582 | 55.2 | 68.0 | 60.9 | 17.8 | 23.4 | 2.2 | 1.3 | 87.9 | 56.6 | 17.4 | 23.7 | 2.1 | 0.2 |
| B comp, piano | 2582 | 34.7 | 81.5 | 48.7 | 19.3 | 44.7 | 1.0 | 0.3 | 87.9 | 36.2 | 18.6 | 44.3 | 0.8 | 0.1 |
| B comp, line | 2582 | 17.4 | 81.2 | 28.6 | 19.3 | 62.5 | 0.8 | 0.0 | 87.9 | 18.2 | 18.5 | 62.6 | 0.7 | 0.0 |
| C comp, chords+strums | 2582 | 55.1 | 64.9 | 59.6 | 8.3 | 30.8 | 4.5 | 1.4 | 87.9 | 55.9 | 7.8 | 31.6 | 4.5 | 0.2 |
| C comp, piano | 2582 | 59.3 | 65.7 | 62.3 | 8.8 | 26.2 | 4.7 | 0.9 | 87.9 | 61.5 | 8.3 | 25.2 | 4.8 | 0.2 |
| C comp, line | 2582 | 23.4 | 70.8 | 35.2 | 8.9 | 66.0 | 1.7 | 0.0 | 87.9 | 23.9 | 8.4 | 66.3 | 1.4 | 0.0 |
| D comp, chords+strums | 2582 | 57.2 | 75.2 | 65.0 | 10.7 | 27.8 | 2.9 | 1.4 | 87.9 | 58.8 | 10.1 | 28.0 | 2.8 | 0.3 |
| D comp, piano | 2582 | 56.7 | 85.6 | 68.2 | 11.3 | 28.1 | 3.1 | 0.8 | 87.9 | 59.1 | 10.5 | 27.3 | 3.0 | 0.2 |
| D comp, line | 2582 | 22.9 | 81.3 | 35.7 | 11.3 | 64.3 | 1.5 | 0.0 | 87.9 | 23.3 | 10.5 | 65.1 | 1.1 | 0.0 |

### Chords + strums: what the chord reduction did to each truth note

A truth note's half bar's written chord = the pitches of written notes that overlap that half bar (written frame, `score.tickAt` of its played time).

| Category (share of all truth notes) | O comp | A comp |
| --- | --- | --- |
| in chord, no strum written at that time | 17.2 | 17.5 | 20.2 | 19.9 | 18.9 |
| in chord, strum at that time, other tick or pitch | 7.0 | 10.5 | 5.8 | 8.6 | 6.5 |
| in chord, strum at that time, right place | 59.6 | 55.8 | 54.0 | 53.4 | 55.7 |
| pitch not in the written chord of its half bar | 16.2 | 16.2 | 19.9 | 18.2 | 18.9 |

## Grid needed against grid chosen, per beat

Per truth beat that holds a truth note: rows are the grid the truth notes of that beat need (their ticks within the beat; `late eighth only` = a note at 2/3 or 1/3 of the beat and nothing finer); columns the subdivision rhythm.ts chose for that beat. Cells: beats / truth notes / notes not `right`. For comp (chords + strums) the chosen grid is the one the strums were placed with (strum moments read again on the pulse, as `rhythm.place` does); for solo the pulse's own reading.

| Source, mode | Needed | none | eighths | swung eighths | sixteenths | triplets | sextuplets | compound | (empty beat) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O comp | none | 119 / 334 / 33 |  |  |  |  |  |  | 42 / 107 / 66 |
| O comp | eighths | 55 / 219 / 112 | 176 / 678 / 114 |  |  |  |  |  | 64 / 204 / 180 |
| O comp | late eighth only | 8 / 18 / 8 | 17 / 78 / 53 | 15 / 72 / 2 | 3 / 14 / 9 |  |  |  | 10 / 51 / 29 |
| O comp | sixteenths | 55 / 288 / 143 | 55 / 263 / 146 |  | 33 / 207 / 53 |  | 1 / 7 / 5 |  | 10 / 36 / 34 |
| O comp | triplets |  | 1 / 6 / 3 |  |  |  |  |  |  |
| O comp | mixed/sextuplets |  |  |  |  |  |  |  |  |
| O solo | none | 74 / 93 / 10 |  |  | 1 / 2 / 1 |  |  |  | 30 / 34 / 17 |
| O solo | eighths | 7 / 16 / 11 | 154 / 270 / 28 |  |  | 2 / 6 / 4 |  |  | 13 / 25 / 23 |
| O solo | late eighth only | 3 / 8 / 4 | 13 / 19 / 13 | 49 / 80 / 4 | 12 / 23 / 13 | 8 / 13 / 0 |  |  | 5 / 9 / 9 |
| O solo | sixteenths | 18 / 46 / 39 | 41 / 98 / 64 |  | 58 / 173 / 31 | 6 / 17 / 13 | 6 / 26 / 19 |  | 8 / 22 / 22 |
| O solo | triplets | 2 / 6 / 4 | 14 / 41 / 33 |  | 18 / 56 / 47 | 26 / 81 / 11 |  |  | 6 / 16 / 15 |
| O solo | mixed/sextuplets |  |  |  |  |  |  |  |  |
| A comp | none | 112 / 315 / 93 | 7 / 19 / 5 |  | 6 / 22 / 9 | 1 / 1 / 0 |  |  | 35 / 84 / 45 |
| A comp | eighths | 50 / 173 / 93 | 180 / 712 / 159 |  | 36 / 125 / 40 | 4 / 20 / 10 |  |  | 25 / 71 / 68 |
| A comp | late eighth only | 10 / 32 / 18 | 32 / 145 / 122 |  | 3 / 15 / 11 | 2 / 12 / 6 |  |  | 6 / 29 / 20 |
| A comp | sixteenths | 34 / 169 / 82 | 35 / 168 / 80 |  | 64 / 385 / 135 | 4 / 18 / 18 | 2 / 7 / 3 |  | 15 / 54 / 51 |
| A comp | triplets |  | 1 / 6 / 4 |  |  |  |  |  |  |
| A comp | mixed/sextuplets |  |  |  |  |  |  |  |  |
| A solo | none | 81 / 101 / 13 | 5 / 6 / 1 |  | 5 / 8 / 4 |  |  |  | 14 / 14 / 0 |
| A solo | eighths | 7 / 17 / 11 | 152 / 267 / 27 |  | 10 / 18 / 7 | 4 / 10 / 6 | 1 / 2 / 1 |  | 2 / 3 / 3 |
| A solo | late eighth only | 2 / 3 / 2 | 12 / 17 / 12 | 48 / 79 / 3 | 11 / 20 / 13 | 15 / 27 / 1 | 2 / 6 / 4 |  |  |
| A solo | sixteenths | 11 / 21 / 18 | 36 / 86 / 58 |  | 68 / 202 / 24 | 14 / 46 / 38 | 6 / 25 / 21 |  | 2 / 2 / 2 |
| A solo | triplets |  | 3 / 6 / 6 | 1 / 2 / 1 | 14 / 46 / 36 | 45 / 135 / 11 | 3 / 11 / 4 |  |  |
| A solo | mixed/sextuplets |  |  |  |  |  |  |  |  |

### Tick-off notes by the grid chosen for their beat

| Chosen grid | O comp | O solo | A comp | A solo |
| --- | --- | --- | --- | --- |
| (empty beat) | 6 | 3 | 0 | 1 |
| eighths | 52 | 64 | 86 | 43 |
| none | 8 | 14 | 7 | 10 |
| sextuplets | 2 | 16 | 2 | 21 |
| sixteenths | 9 | 51 | 23 | 50 |
| swung eighths | 0 | 1 | 0 | 1 |
| triplets | 0 | 17 | 19 | 27 |

## The three worst clips per mode (by O's right share), 6 typical bars each

### 04_SS1-100-C#_comp (comp; O right 38%, simple, written 100 4/4 vs truth 100 4/4, offset 0 beats)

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

### 01_SS2-88-F_solo (solo; O right 34%, simple, written 88 4/4 vs truth 88 4/4, offset 0 beats)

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

### 02_SS3-84-Bb_solo (solo; O right 56%, simple, written 84 4/4 vs truth 84 4/4, offset 0 beats)

Ticks are 12 to a quarter; each cell `tick:pitches` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.

```
bar 3  truth: 0:60 4:58 8:57 12:58 16:57 20:55 24:53 32:55 36:52 44:53
       written: 0:60 4:58 8:57 12:58 16:57 20:55 24:53 33:55 36:52 45:53
bar 4  truth: 20:53 24:53 28:55 32:57 44:60
       written: 20:53 28:55 32:57 44:60
bar 5  truth: 0:60 4:57 8:55 16:63 24:62 36:57
       written: 4:57 8:55 18:63 24:62 36:57
bar 6  truth: 0:58 4:57 8:53 16:63 24:62 36:57 44:57
       written: 0:58 6:57 18:63 24:62 36:57
bar 7  truth: 0:58 4:57 8:53 16:63 20:63 24:62 28:63 32:65 40:65 44:67
       written: 0:58 4:57 8:53 18:63 24:62 30:63 33:65 45:67
bar 8  truth: 0:62 12:60 24:63 28:62 32:60 36:62 40:60.62 44:58
       written: 0:62 12:60 24:63 30:62 44:58
```

## Checks

- right == bench.ts page for all 240 clip/system/variant runs (script throws otherwise).
- Clips where bench.ts's `write` could not pass the truth grid (no app analysis): none.
- Written notes without a played time (held chords): 350 (their time is `timeOf(start)`).
- Right matches whose played time is more than 60 ms from the truth onset (bench's page ignores time): 194 of 20779.
