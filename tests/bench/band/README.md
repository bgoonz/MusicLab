# MuScriptor on the eight band songs (private reference, measured 20 Dec 2026)

Private measurement only. MuScriptor's weights are CC BY-NC 4.0; Bryan asked Kyutai on 20 December 2026 whether a
free feature may use them. Until a written yes, nothing from it ships (see
[services/transcription/README.md](../../../services/transcription/README.md)). The guitar-only results of
19 December are in [../guitarset/muscriptor.md](../guitarset/muscriptor.md).

The material is the eight synthetic band songs of [the note-model report](../../../docs/proposals/tools/note-models.md)
(melody, bass, keys and drums rendered from MIDI by `tests/bench/song/`, 11 minutes in all). Scoring is the
report's: mir_eval note F1, onset within 50 ms, pitch within 50 cents, note ends ignored, drums left out, mean over
songs. "With note ends" adds mir_eval's default offset rule. All runs on this Mac's GPU (MPS), one heavy slot.

## Whole mix (no separation)

| Model                                                   | P    | R    | F1       | F1 ignoring octave | F1 at 100 ms | F1 with note ends |
| ------------------------------------------------------- | ---- | ---- | -------- | ------------------ | ------------ | ----------------- |
| Basic Pitch (the app today)                             | 0.42 | 0.42 | 0.41     | 0.47               | 0.58         | 0.21              |
| YourMT3+                                                | 0.63 | 0.62 | 0.61     | 0.70               | 0.63         | 0.43              |
| guitar-fl                                               | 0.68 | 0.62 | 0.64     | 0.68               | 0.69         | 0.20              |
| YourMT3+ with FiloBass on the Demucs bass (best before) | 0.66 | 0.67 | 0.65     | 0.72               | 0.67         | 0.49              |
| MuScriptor small                                        | 0.59 | 0.69 | 0.62     | 0.66               | 0.64         | 0.24              |
| **MuScriptor medium**                                   | 0.72 | 0.72 | **0.72** | 0.76               | 0.79         | 0.23              |
| MuScriptor large                                        | 0.68 | 0.73 | 0.70     | 0.75               | 0.75         | 0.25              |

Per song (mix F1): MuScriptor medium 0.62 ballad, 0.76 drive, 0.66 folk, 0.45 jazzy, 0.76 pop, 0.73 rock, 0.89 slow,
0.86 soul. Small heard the ballad as flutes, clarinet and 13,000 drum hits (0.15). Every size found the true tempo
on all eight songs and 4/4 on seven (none on the ballad).

## With the instruments named

`transcribe(instruments=[...])`: the song's instruments as MuScriptor's group names (`run_hinted.py` maps the song
generator's instruments to them). The model is told to expect them and can write no other. "Part" = the notes it
labelled with that part's instrument, against that track's truth.

| Run                                 | Mix F1   | Keys part | Bass part | Melody part | Notes on an instrument not in the song | s per audio minute |
| ----------------------------------- | -------- | --------- | --------- | ----------- | -------------------------------------- | ------------------ |
| small, none named                   | 0.62     | 0.33      | 0.40      | 0.00        | 60 %                                   | 10                 |
| small, named                        | 0.68     | 0.61      | 0.89      | 0.37        | 0 %                                    | 8                  |
| medium, none named                  | 0.72     | 0.15      | 0.45      | 0.02        | 63 %                                   | 12                 |
| **medium, named**                   | **0.73** | **0.63**  | **0.94**  | **0.75**    | 0 %                                    | 13                 |
| medium, named plus three wrong ones | 0.68     | 0.62      | 0.79      | 0.51        | 11 %                                   | 16                 |
| medium, named, guidance 2.0         | 0.63     | 0.63      | 0.68      | 0.70        | 0 %                                    | 24                 |
| large, none named                   | 0.70     | 0.30      | 0.46      | 0.09        | 51 %                                   | 43                 |
| large, named                        | 0.71     | 0.61      | 0.89      | 0.68        | 0 %                                    | 47                 |

(Times for "none named" include its beat detection, run twice; "named" runs have none.)

- Naming the instruments barely moves the note score; it puts the notes in the right parts. The bass part out of
  the whole mix (0.94) is as good as medium on the perfect bass stem (0.96, below).
- Naming too many costs (bass 0.79, melody 0.51) but beats naming none. Stronger guidance (`cfg_coef` 2) is worse.
- **Naming an instrument the model doesn't hear can silence it**: small, told Bryan's guitar take was a clean
  electric guitar, wrote no notes at all (with none named it called it an acoustic guitar). Medium (122 notes) and
  large (134) wrote it. Anything built on this needs a fallback for an empty answer.

## Each perfect stem alone

| Stem   | Best before     | MuScriptor small | medium | large          |
| ------ | --------------- | ---------------- | ------ | -------------- |
| keys   | 0.73 Kong piano | 0.87             | 0.87   | 0.93           |
| bass   | 1.00 FiloBass   | 0.83             | 0.96   | 0.94 (7 songs) |
| melody | 0.70 YourMT3+   | 0.79             | 0.75   | not run        |

## Separated first, then each part named (20 December, Bryan's question)

"Split the tracks into stems first, then send each to the transcriber with a label for what instrument it is."
The eight mixes through BS-RoFormer-SW (Song Studio's separator on `claude/muscriptor-local`; `separate_songs.py`,
about 45 s a song on this Mac), then MuScriptor medium on the parts (`run_stems_notes.py`), each part with only
the instruments routed to it named. Three routings, all knowing only what the musician named:

- **split**: each instrument to its own stem by a fixed rule (basses to bass, guitars to guitar, piano,
  electric piano and organ to piano, the rest to vocals + other).
- **split-lite**: only bass and drums taken out; the rest of the song sent once, keys and melody named.
- **split-oracle**: each part to the stem that holds most of it on that song: a ceiling, since it needs the answers.

Scores with one clean-up for every run (`score_clean.py`: notes under 30 ms dropped, and notes above G4 from the
bass part). Without it the separated bass part scores 0.86, not 0.94: on pop-c-92 MuScriptor wrote all 112 true
bass notes plus 447 zero-length high ones from what little else was left in the part. The clean-up changes
nothing in the whole-song run.

| Run (cleaned)                              | Mix F1   | F1 with note ends | Keys part | Bass part | Melody part | MuScriptor calls | s per audio min |
| ------------------------------------------ | -------- | ----------------- | --------- | --------- | ----------- | ---------------- | --------------- |
| Whole song, instruments named (live today) | 0.73     | 0.28              | 0.63      | 0.94      | 0.75        | 1                | 13              |
| split                                      | 0.82     | 0.36              | 0.55      | 0.94      | 0.66        | 3–4              | 18              |
| **split-lite**                             | **0.85** | **0.39**          | **0.80**  | **0.94**  | **0.75**    | 3                | 18              |
| split-oracle                               | 0.82     | 0.37              | 0.75      | 0.94      | 0.71        | 3–4              | 18              |

(Times are MuScriptor's alone, the calls one after another; separation is extra.)

- **Taking out bass and drums is the whole gain.** The keys part goes from 0.63 to 0.80 and the mix from 0.73 to
  0.85; bass and melody hold. Splitting further hurts: electric piano and organ don't land in the piano stem
  (jazzy and soul keys 0.00 with the fixed rule, the part sent to a near-empty stem), and even with the right
  stem (oracle) keys and melody sharing "other" do better sent together.
- **Where the parts landed** (`separate_songs.py`'s report): bass and drums cleanly every time (bass 7–17.5 dB SDR,
  drums 12–17 dB; the ballad has none). Every melody instrument (flute, violin, sax, trumpet, vibraphone) went to
  "other", never "vocals". Piano went to "piano" and guitars to "guitar", but the electric piano and organ to
  "other" or spread thin.
- **Per song, keys part, whole song → split-lite:** better on all eight: folk 0.53 → 0.87, jazzy 0.49 → 0.80,
  rock 0.66 → 0.87, ballad 0.40 → 0.58, drive 0.61 → 0.78, pop 0.87 → 0.99, slow 0.73 → 0.78, soul 0.73 → 0.76.
  The fixed-rule split lost the ballad's keys (0.12) and the jazzy and soul keys (0.00) to near-empty stems.
- **Cost if shipped:** only for songs already separated (a paid feature): two more MuScriptor calls (bass part,
  the rest; drums can stay on the whole song), so about 3 cents of notes a song instead of 1, plus the separation.

## Caveats

- **Synthetic songs in General MIDI sounds**, MuScriptor's home ground: it trained on about 1.45 M MIDI files
  rendered through 250+ soundfonts. Real recordings will score lower and the ranking may change. Real test sets are
  the next step (below).
- Note ends are poor for every MuScriptor size (0.23 to 0.25 with note ends, YourMT3+ 0.43).
- No velocity: every note comes back equally loud.
- One run per setting (greedy decoding, so reruns should repeat; not checked).

## Better test material (research, 20 December; nothing downloaded)

Ranked for a trustworthy band and guitar benchmark with the least overlap with what the models trained on:

1. **RWC Popular, Royalty-Free and Jazz** ([Zenodo](https://zenodo.org/records/17177919), 13.4 GB): real studio
   band recordings with aligned MIDI of the whole arrangement, re-aligned in 2025; MuScriptor's paper tested on it
   as outside its training set. **CC BY-NC 4.0: Bryan's call whether private benchmarking is acceptable.** The MIDI
   was transcribed by professionals and admits missing or extra notes: good for ranking, not exact F1.
2. **Slakh2100-redux test split** ([Zenodo](https://zenodo.org/records/4599666), CC BY 4.0): 151 rendered band
   songs with exact MIDI and stems. Only as one 104 GB download. Its MIDI is from Lakh, which MuScriptor's
   synthetic training data draws on.
3. **Guitar-TECHS** ([Zenodo](https://zenodo.org/records/14963133), CC BY 4.0, about 2.3 GB for the music and
   chord parts): real electric guitar (DI, amp, room) with per-string MIDI. No candidate trained on it.
4. **EGSet12** ([Zenodo](https://zenodo.org/records/11406378), CC BY 4.0, 110 MB): 12 real electric solos with
   Guitar Pro tab.
5. **EGDB** (amp-modelled electric guitar, hand-checked onsets): no licence stated; ask the authors first.

Rejected: GOAT (CC BY-NC, refuses "even internal testing" by a company), ASAP, URMP, MusicNet and GAPS (models
trained on them, or no licence). Cheaper in between: re-render the eight songs through two or three free sample
sets (MuseScore_General, GeneralUser GS, VSCO 2 CE) and report the spread.

## Reproduce

```
# the songs: npx tsx tests/bench/song/report.ts (renders into .cache/listening-bench/song/ of that checkout)
B=~/.cache/practice-lab-band-bench; PY=~/.cache/practice-lab-note-models/envs/muscriptor/bin/python
# none named: jobs.json = [["<song>__<mix|keys|bass|melody>", "<wav>"], ...] for the 8 songs, plus ["guitar-take", <wav>]
scripts/heavy.sh $PY -I tests/bench/guitarset/run_models.py muscriptor-medium $B/jobs.json $B/muscriptor-medium mps
# named: <size> <exact|loose> <cfg_coef> <out>
scripts/heavy.sh $PY -I tests/bench/band/run_hinted.py medium exact 1.0 $B/hinted-medium-exact-cfg1.0
# scores (any Python with mir_eval and numpy; BAND_SONGS when the songs are in another checkout)
python -I tests/bench/band/score_band.py basic-pitch yourmt3plus guitar-fl muscriptor-small muscriptor-medium muscriptor-large
python -I tests/bench/band/score_parts.py muscriptor-medium hinted-medium-exact-cfg1.0
# separated first (20 Dec): the stems env and a checkout with separator.py (claude/muscriptor-local), then MuScriptor
STEMS_CODE=<checkout>/services/stems scripts/heavy.sh ~/.cache/practice-lab-stems/env/bin/python -I tests/bench/band/separate_songs.py
for v in split split-lite split-oracle; do scripts/heavy.sh $PY -I tests/bench/band/run_stems_notes.py $v; done
python -I tests/bench/band/score_clean.py hinted-medium-exact-cfg1.0 split-medium split-lite-medium split-oracle-medium
```

The 19 December models' notes are read from `~/.cache/practice-lab-note-models/out/<model>/<song>/<part>.json`.
