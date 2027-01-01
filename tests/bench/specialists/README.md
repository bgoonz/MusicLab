# A specialist for each separated part (private measurement, 29 December 2026)

Bryan's question: split the song first, send each part to the best transcriber for that instrument, then put the
notes back together. Does that beat (a) MuScriptor on the whole song and (b) what is live for a separated song?
Nothing here ships, and nothing a musician gets was changed.

**(b), what is live** (`separatedTakes` in `apps/web/src/sandbox/transcription/media-transcribe.ts`): three takes, all MuScriptor medium,
each told its instruments: the bass part; the voice, guitar, piano and the rest added together; the drums.

## Result

**Splitting first and using a better transcriber for each part does beat today's way.** The simplest setup that does it adds
one model: Dettato writes the guitar, the keys and the tune, each from its own part; MuScriptor keeps the bass, the voice
and the drums exactly as today. On the real songs right notes on the right part go from 0.48 to 0.58, better on 9 of 11
songs. On the written page, notes that are exactly right go from 46 % to 58 % (68 % is all our score writer manages from perfect notes).

Change from today, mean over songs, with the range it would fall in 19 times in 20 for songs like these:

| Setup                                                    | Real songs (11), right part | GuitarSet clips (24), right part | Rendered songs (8), right part | Short band scores (4), right part | Written page (the same 4), exactly right |
| -------------------------------------------------------- | --------------------------- | -------------------------------- | ------------------------------ | --------------------------------- | ---------------------------------------- |
| Today, itself                                            | 0.48                        | 0.79                             | 0.83                           | 0.71                              | 46 %                                     |
| **Dettato for guitar, keys and tune; the rest as today** | **+0.10** (+0.04 to +0.17)  | **+0.11** (+0.08 to +0.14)       | 0.00 (−0.10 to +0.08)          | **+0.17** (+0.05 to +0.31)        | **58 %**                                 |
| Best model for each part, today's drums                  | +0.13 (+0.08 to +0.20)      | +0.12 (+0.08 to +0.16)           | −0.01 (−0.11 to +0.08)         | +0.18 (+0.04 to +0.32)            | 60 %                                     |
| The same with Tsumugi's drums                            | +0.13 (+0.07 to +0.20)      | +0.12 (+0.08 to +0.16)           | −0.01 (−0.11 to +0.08)         | +0.18 (+0.04 to +0.32)            | 44 %                                     |
| Dettato on the whole song, no split                      | +0.05 (−0.01 to +0.11)      | −0.06 (−0.13 to 0.00)            | +0.07 (+0.02 to +0.12)         | −0.02 (−0.26 to +0.14)            | 38 %                                     |
| (a) MuScriptor on the whole song                         | +0.02 (−0.03 to +0.06)      | −0.08 (−0.12 to −0.03)           | −0.13 (−0.20 to −0.07)         | −0.26 (−0.37 to −0.08)            | 32 %                                     |

"Right part" is note F1 (start within 50 ms, right pitch) counting a note only in the instrument it belongs to. Counting
right notes in any part, the recommended setup gains +0.08, +0.08, +0.06 and +0.10. "Best model for each part" is Tsumugi
for bass and guitar, Dettato for keys and tune, MuScriptor on the whole song for the voice. Both named setups file the
leftover notes by instrument (see Joining).

### Best transcriber for each part, on its own separated part

| Part   | Real songs | Best there                        | Today there | Elsewhere                                                                                                             |
| ------ | ---------- | --------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------- |
| Bass   | 11         | Tsumugi 0.83                      | 0.78        | Tsumugi 1.00 on GuitarSet (today 0.98), FiloBass 0.99 on rendered songs (0.94)                                        |
| Guitar | 11         | Tsumugi 0.52, Dettato 0.50        | 0.44        | guitar-fl 0.90, Dettato and Tsumugi 0.87 on GuitarSet (0.79); Dettato 0.95 on rendered (0.84)                         |
| Keys   | 7          | Dettato 0.55; four others 0.53    | 0.17        | Transkun 0.96, Dettato and Tsumugi 0.93 on band scores (0.57); today 0.78 on rendered, where the split loses the keys |
| Tune   | 10         | Dettato 0.60, Tsumugi 0.59        | 0.16        | Dettato 0.92 on GuitarSet (0.54)                                                                                      |
| Voice  | 11         | MuScriptor on the whole song 0.69 | 0.56        | Solo singers: Dettato 0.58, Basic Pitch 0.49, MuScriptor 0.29                                                         |
| Drums  | 11         | Tsumugi 0.79                      | 0.76        | 23 real kits: ADTOF 0.88, MuScriptor 0.86, Tsumugi 0.75. No steady winner                                             |

### Joining

- **Keep every note.** Leaving a doubled note only in the part it is louder in lowered the real songs by 0.02 to 0.05.
  So no part needs to win a conflict.
- **Name the leftovers.** The splitter often leaves an electric piano or organ out of the piano part and in the leftover
  sound, where its notes were filed as the tune. Dettato names an instrument for each note, so its keyboard and guitar notes there
  go back to those parts: rendered songs from −0.09 to −0.01, no change on the real ones. It does not fix everything (keys 0.65
  there against 0.78 today). Pieces with no tune were not tested for leftovers.
- **Alignment is not a problem.** The parts share one clock and every model's usual start error is 3 to 18 ms.
- **False high bass notes:** today's cut above G4 was kept for every model.
- **Tsumugi's drums upset the bar lines** on the written page (99 % right to 73 %). On the 11 real songs they changed one song's
  beat (`bar-lines.ts`: how steadily the real drum hits sit on the written grid, 0.87 with today's drums, 0.81 with Tsumugi's).

### Picking ten

The listening page can make hundreds of versions of a song (864 of one with six parts). `best` in `services/transcription/part_models.py` picks
ten: a part's writing scores a third what its model measured on the real songs, and two thirds how far the other models agree with it on
this song; the ten are the likeliest version, then those that change one part of it. `pick.py` tests it (30 December), a song's own result left out. Auto here is the one of that day, before Bryan chose
another by ear (0.666, 0.764 and 0.893 on the same songs):

| Songs               | Number | Auto  | First of ten | Best of ten | Best parts of the ten, joined | Best of all |
| ------------------- | ------ | ----- | ------------ | ----------- | ----------------------------- | ----------- |
| Real                | 11     | 0.662 | 0.665        | 0.676       | 0.681                         | 0.684       |
| Rendered and scores | 12     | 0.771 | 0.807        | 0.848       | 0.867                         | 0.867       |
| GuitarSet           | 24     | 0.930 | 0.949        | 0.955       | 0.956                         | 0.956       |

- Simply taking the ten highest scores was worse (0.673, 0.825, 0.955 for the best of ten): when the favourite model fails a part, all ten share it.
- Comparing the notes with the separated sound (its pitches and attacks) picked worse than Auto on the real songs, so it isn't used.
- The weights were chosen on these same songs. On the real ones the first of ten is no better than Auto: the gain is in hearing ten.

### A piano alone (31 December 2026)

Bryan's question: use Transkun for acoustic piano? Two tests, note F1 (starts within 50 ms), and starts with ends.

**A piano alone, the whole recording:** 12 of the [Vienna 4x22 Piano Corpus](https://repo.mdw.ac.at/projects/IWK/the_vienna_4x22_piano_corpus/index.html) (W. Goebl, CC BY 4.0): Chopin, Mozart and Schubert on a real Bösendorfer
that recorded each key; pianists 1, 8 and 15 of each piece, chosen before any result. None of the models names it among its training music. The MIDI's clock was lined up by one shift and one rate a recording (left over: 8 to 10 ms).

| Writes the piano                                        | Starts    | Starts and ends (key lifted) | Notes written that are right |
| ------------------------------------------------------- | --------- | ---------------------------- | ---------------------------- |
| The Piano page today: Basic Pitch on the device, joined | 0.63      | 0.14                         | 69 %                         |
| Tsumugi                                                 | 0.93      | 0.16                         | 89 %                         |
| **Dettato** (on the service already)                    | **0.985** | 0.40                         | 99 %                         |
| Transkun                                                | 0.990     | 0.60                         | 99 %                         |

Dettato as the service runs it, without naming instruments, on Modal: 0.986 and 0.40 on the same 12 recordings (31 December).
Transkun less Dettato: +0.005 (+0.002 to +0.008) for starts, +0.20 (+0.11 to +0.29) with ends. Where the pedal is known (6 recordings) and a note ends when the pedal lets go, ends are 0.56 for Tsumugi, 0.41 Transkun, 0.23 Dettato.

**A piano in a song,** its separated part, the nine bench songs with only an acoustic piano for keys: starts 0.90 Transkun, 0.88 Tsumugi, 0.90 Dettato; with ends 0.46, 0.69, 0.74. The four real ones are RWC, which Tsumugi learned
from; on the five rendered ones Transkun is 0.03 better than Tsumugi (0.00 to +0.06). So Transkun isn't worth its place in a song.

- **Four classical excerpts, one piano, one room:** not pop, not an upright on a phone. The written page was not compared, nor anything listened to.

### A second model for the guitar (31 December 2026)

Most wrong notes on a band's page are the guitar's: 67 % of them, and the commonest is an octave of a true one. So a note of Dettato's stays only when another model starts the same pitch within 50 ms. The
rule was found on seconds 60 to 135 of the 11 RWC songs with a singer, written down, and then tried on seconds 135 to 185: other music, the same bands. Per 100 true notes of the whole page:

| Who must agree                                         | Found        | Wrong        | Page F1             | Songs better, worse | Cost a song     |
| ------------------------------------------------------ | ------------ | ------------ | ------------------- | ------------------- | --------------- |
| Tsumugi alone                                          | 60.5 to 56.5 | 42.4 to 29.4 | +1.1 (+0.1 to +2.1) | 7, 3                | about 0.2 cents |
| **Tsumugi, or MuScriptor's hearing of the whole song** | 60.5 to 58.9 | 42.4 to 32.7 | +1.8 (+1.0 to +2.7) | 10, 1               | the same        |
| Tsumugi, or MuScriptor on the guitar's part            | 60.5 to 59.3 | 42.4 to 33.7 | +1.8 (+1.0 to +2.7) | 10, 0               | about 1.5 more  |

MuScriptor hears the whole song anyway, for the voice, so the second is the one used, only where a singer is named. Ten made tunes: level. A guitar alone (24 GuitarSet takes, Tsumugi only): +1.3, but -1.7 to
+3.7, so it isn't used there. The costs are worked out from the timings below, not billed.

### What the numbers can't show

- **The recommended setup was put together after seeing the results.** The fair test, where each song's models are chosen on the
  other songs only, gives +0.13 on the real songs (+0.08 to +0.20), +0.14 on GuitarSet, +0.01 on rendered, +0.16 on the scores.
- **At a looser 100 ms the gain on the real songs is smaller**, +0.08 (+0.02 to +0.15) for the fair pick: part of the gain is closer timing.
- **Tsumugi learned from RWC, where all 11 real songs come from** ([its author, May 2026](https://github.com/anime-song/tsumugi/issues/1); found 31 December). RWC had the largest weight in
  its training, so its scores on the real songs flatter it and don't show it is better. MuScriptor's paper uses RWC Popular for testing. Dettato's author
  says no benchmark recording was used.
- **The octave of ten RWC singers was corrected** in the reference (written an octave above what is sung; measured on the voice part).
- The written page rests on four pieces, none with a singer. Nobody has listened to any of it.

## Cost and time a song

|                               | Wait                                                         | Cost                                         |
| ----------------------------- | ------------------------------------------------------------ | -------------------------------------------- |
| The split                     | 88 s warm, 105 s cold for 6.5 minutes (measured 21 December) | about 2 cents for 3 to 4 minutes             |
| Today's notes                 | 31 s a minute of music on this Mac                           | about 1 cent on Modal                        |
| Adding Dettato on three parts | about 26 s a minute of music on this Mac                     | about 1 cent more: an estimate, not measured |

The Mac times are from two cores with other work running, one song; use them only against each other. Tsumugi and Transkun ran without
their compiled code, so their speeds were not compared. No paid GPU time was used.

## One split for both screens

A song splits on the first press that needs it, on Stems or on notes, and never again for that song on that device.

1. First press: split, save the seven parts in the browser. This is the whole wait and the 2 cents.
2. Stems plays the saved parts. Notes adds the voice, guitar, piano and the rest together for MuScriptor as today, and sends guitar,
   piano and the rest to Dettato.
3. If the notes come first, a 3 to 4 minute song costs about 4 cents in all (2 split, 2 notes); opening Stems afterwards is free. If Stems came
   first, notes cost only their own 2 cents and wait. One split must count once against the daily limit.

## Recommendation

**Don't ship yet; test one thing next: Dettato on the guitar, keys and tune parts, everything else as today.** It is one small model
(about 107 MB with its helpers) with an Apache-2.0 licence, and has nearly all of the gain. Before it ships:

1. Bryan listens to a few of his own songs, today's score against this one.
2. The licence question is settled: its authors say some training sets carry non-commercial terms.
3. A timed run on Modal, with Bryan's yes to the amount.
4. Songs with an electric piano or organ: keep today's keys when the piano part is nearly empty, tested on songs not used here.

Not worth it: Tsumugi (a little better, but on songs it was trained on, and trained on non-commercial sets too), swapping the drums, Kong, GAPS, Basic Pitch.

## What was compared

| Model                       | Parts                 | Code       | Weights                                                                                                      | Size               |
| --------------------------- | --------------------- | ---------- | ------------------------------------------------------------------------------------------------------------ | ------------------ |
| MuScriptor medium (live)    | all                   | MIT        | CC BY-NC 4.0; its authors allowed our free use on 20 December                                                | 1.1 GB             |
| Dettato v2                  | all                   | Apache-2.0 | Apache-2.0; its authors say some training sets carry non-commercial terms                                    | 28M params, 107 MB |
| Tsumugi                     | one checkpoint a part | MIT        | card says MIT; trained on non-commercial sets too ([author](https://github.com/anime-song/tsumugi/issues/1)) | 55 MB each         |
| Basic Pitch                 | all but drums         | Apache-2.0 | Apache-2.0                                                                                                   |                    |
| GAPS guitar, guitar-fl      | guitar                | MIT        | card says MIT; authors say further use "may require express permission"                                      |                    |
| FiloBass (reference only)   | bass                  | MIT        | the same; dropped for shipping ([E31](../../../docs/human-tasks.md#e31))                                     |                    |
| Kong (ByteDance)            | piano                 |            | CC BY 4.0                                                                                                    |                    |
| Transkun 2.0                | piano                 | MIT        | not stated                                                                                                   | 54 MB              |
| ADTOF (PyTorch port)        | drums                 | not stated | not stated; the original is CC BY-NC-SA 4.0                                                                  | 3.5 MB             |
| The app's own drum detector | drums                 | ours       | none                                                                                                         |                    |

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
python3 -I tests/bench/specialists/drive.py          # separate once, then every model, in small batches
"$PY" -I tests/bench/specialists/score.py parts      # then: joined, compare, compare loose real, timing, dump scores
npx tsx tests/bench/specialists/score-bench.ts
```
