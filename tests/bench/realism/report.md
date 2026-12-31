# Realism grades: first results

20 December 2026, commit `8f47b90b`. Grades: clean (as rendered), room (human timing, drift, detune, room
sound, noise), phone (room plus a phone microphone's band, compression, clipping and AAC 64 kbps). All
numbers are percentages. Run one bench at a time through `scripts/heavy.sh`.

## Round trip (same-score F, 18 pieces): `tests/bench/roundtrip/report.ts --realism=<grade>`

| Group | Clean exact | Clean human | Room | Phone |
|---|---|---|---|---|
| all | 53 | 58 | 47 | 44 |
| held out | 44 | 47 | 25 | 25 |
| melody | 49 | 49 | 42 | 41 |
| bass | 69 | 98 | 68 | 62 |
| piano | 40 | 40 | 35 | 33 |
| band | 62 | 62 | 49 | 43 |

## Band (2 of 4 pieces per grade): `tests/bench/roundtrip/band-report.ts --realism=<grade>`

| From | Timing | Clean | Room | Phone |
|---|---|---|---|---|
| mix | heard | 12 | 9 | 1 |
| mix | fixed | 24 | 14 | 10 |
| stems | any | 61 | 51 | 50 |

## Song analysis (8 songs): `tests/bench/song/report.ts --realism=<grade>`

| Metric | Clean | Room | Phone |
|---|---|---|---|
| Beats F | 98.8 | 88.7 | 92.8 |
| Bar lines F | 100 | 89.8 | 90.0 |
| Chord maj/min | 98.2 | 92.4 | 94.2 |
| Section names | 85.6 | 73.4 | 73.2 |
| Tempo within 1 | 8/8 | 7/8 | 6/8 |

## Chord accuracy (features engine, majmin): `scripts/bench/chord-accuracy.ts --realism <grade>`

94.9 clean, 92.8 room, 92.2 phone.

## Not run yet (held for the release queue)

The per-effect ablation (`--realism=only:<effect>`), the song bench with `--notes`, the band bench's other
two pieces at room and phone, and chord accuracy with the basic-pitch engine.
