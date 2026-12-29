# A specialist for each separated part (private measurement, 29 December 2026)

Bryan's question: split the song first, send each part to the best transcriber for that instrument, then put the
notes back together. Does that beat (a) MuScriptor on the whole song and (b) what is live for a separated song?
Nothing here ships, and nothing a musician gets was changed.

**(b), what is live** (`separatedTakes` in `apps/web/src/sandbox/media-transcribe.ts`): three takes, all MuScriptor medium,
each told its instruments: the bass part; the voice, guitar, piano and the rest added together; the drums.

## Result

Not measured yet.

## What was compared

| Model                       | Parts                 | Code       | Weights                                                                   | Size       |
| --------------------------- | --------------------- | ---------- | ------------------------------------------------------------------------- | ---------- |
| MuScriptor medium (live)    | all                   | MIT        | CC BY-NC 4.0; its authors allowed our free use on 20 December             |            |
| Dettato v2                  | all                   | Apache-2.0 | Apache-2.0; its authors say some training sets carry non-commercial terms | 28M params |
| Tsumugi                     | one checkpoint a part | MIT        | card says MIT; training data not stated                                   | 57 MB each |
| Basic Pitch                 | all but drums         | Apache-2.0 | Apache-2.0                                                                |            |
| GAPS guitar, guitar-fl      | guitar                | MIT        | card says MIT; authors say further use "may require express permission"   |            |
| FiloBass (reference only)   | bass                  | MIT        | the same; dropped for shipping ([E31](../../../docs/human-tasks.md#e31))  |            |
| Kong (ByteDance)            | piano                 |            | CC BY 4.0                                                                 |            |
| Transkun 2.0                | piano                 | MIT        | not stated                                                                | 56 MB      |
| ADTOF (PyTorch port)        | drums                 | not stated | not stated; the original is CC BY-NC-SA 4.0                               | 3.5 MB     |
| The app's own drum detector | drums                 | ours       | none                                                                      |            |

Found and not run: Aria-AMT, hFT-Transformer, LarsNet, GAME, ADT_STR (non-commercial or share-alike terms), ROSVOT and
SOME (weights' terms not stated). No specialist for electric piano or organ was found.

## The music

| Set    | What                                                                                   | Truth                                                                        |
| ------ | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| real   | 11 songs of RWC Popular with a live guitar, bass, kit and singer, 1:00 to 2:15 of each | aligned MIDI (CC BY-NC 4.0), lined up by machine: read the 100 ms scores too |
| songs  | the 8 rendered band songs of [the band bench](../band/README.md)                       | exact                                                                        |
| scores | the 4 whole band scores of the round-trip bench, more parts and other sounds           | exact, and the written score                                                 |
| guitar | 24 real GuitarSet clips with a rendered bass and kit                                   | hand-checked                                                                 |
| kits   | MDB Drums, 23 real full mixes (CC BY-NC-SA 4.0)                                        | drum hits only                                                               |
| voices | vocadito, 40 real solo singers (CC BY 4.0), nothing to separate                        | hand-written notes                                                           |

Every song is separated once (BS-RoFormer-SW, as live) and the parts saved; every model reads the same files.

## Running it

Downloads, parts and answers stay in the main checkout's git-ignored `scratch/split-specialists` (`SPECIALISTS` to move
it). Bryan agreed to these downloads on 29 December for private testing on this Mac only. New weights load as data
only (`weights_only=True`).

```bash
W="$HOME/Developer/Music Tool/scratch/split-specialists"; PY="$W/env/bin/python"
"$PY" -I tests/bench/specialists/fetch.py rwc        # then: vocadito
"$PY" -I tests/bench/specialists/real.py
scripts/heavy.sh tests/bench/specialists/run.sh      # separate once, then every model; picks up where it stopped
"$PY" -I tests/bench/specialists/score.py parts      # then: joined, joined loose real, timing, dump scores
npx tsx tests/bench/specialists/score-bench.ts
```
