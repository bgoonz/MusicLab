# MuScriptor on the GuitarSet bench (private reference, measured 19 Dec 2026)

Private measurement only. MuScriptor's weights are CC BY-NC, so nothing from it goes into the product. The small
model ran on the 24 `run` clips of `manifest.json` (never the holdout) and on the 14 rendered strum-bench clips. The
medium model was not run: its Hugging Face page returns 403 (the conditions were accepted for small only). Large was
not run, as asked.

## Results

Page fixed F1 / attacks fixed F1, in %, summed over the 24 clips (comp: chords + strums, solo: line). From
[errors.md](errors.md) (top table); the fixed-origin metric, where the written bar lines are used as they are.

| System                                                          | comp, truth beats | comp, own beats | solo, truth beats | solo, own beats |
| --------------------------------------------------------------- | ----------------- | --------------- | ----------------- | --------------- |
| A Basic Pitch, our writer, struck 0.6/0.4 (shipping)            | 68.9 / 82.6       | 41.6 / 65.1     | 75.1 / 80.0       | 29.8 / 59.3     |
| E1 MuScriptor notes, our writer (app beats as hints)            | 69.1 / 82.6       | 45.8 / 70.2     | 68.2 / 73.3       | 24.0 / 54.0     |
| E2 MuScriptor notes, our writer, its own grid as the known grid | –                 | 64.5 / 81.9     | –                 | 10.9 / 33.5     |
| E3 MuScriptor's own written page, no writer of ours             | –                 | 66.5 / 82.2     | –                 | 42.5 / 61.2     |

"Truth beats" = the true click beats and downbeats as the known grid. "Own beats" = each system's own: for A and E1
the app's own analysis as hints, for E2 MuScriptor's grid as the known grid, for E3 its own bars. So E2 and E3 have
no truth-beats cell, and their only cell is under "own beats". Full R / P / F1 and best-shift numbers are in
errors.md ("Page scores, truth grid" and "own beats").

What the table says:

- **Comp, truth beats: a tie with the shipping configuration** (E1 69.1 against A 68.9 page, 82.6 both for attacks).
  MuScriptor finds more of the notes of a chord (raw note recall 78 % against 89 %, precision 71 % against 40 %: A's
  recall-first decode is noisy, the writer's struck decode cleans it) but A's struck decode is just as good at picking the real chord strikes.
- **Solo, truth beats: A is clearly better** (75.1 against 68.2; attacks 80.0 against 73.3). A's solo line is
  `decodeLine`, tuned for one voice; MuScriptor's raw solo notes are good (F1 85 % against 60 % for A's recall decode)
  but not better than what A's line decode gives the page.
- **E2, its own grid, is poor on solo (10.9 page) and fine on comp (64.5).** Its grid is Beat This! (see below), which
  is trained on GuitarSet comping. On 4 of the 12 solo clips it counts at about half the true tempo, and where MuScriptor
  finds no meter (15 of 24 clips, all 12 solos and 3 comps) the bar lines are Beat This!'s raw downbeats, which on solo
  clips come about every 2 beats (31 downbeats on 65 beats in 00_Funk2-108-Eb_solo), so the bars do not match the truth's.
- **E3, its own page, is as good as the shipping page on comp** (66.5 against 68.9 page, 82.2 against 82.6 attacks,
  with no writer of ours and no truth beats), and weaker on solo (42.5 against 75.1, or 29.8 for A with our own beats)
  because of the same grid failures. Where its grid is right it is strong: 02_SS3 solo 97 %, 05_SS2 comp 94 %. A plain
  snap to a correct subdivision beats our writer's per-beat grid choice (the writer's ceiling O is only 64 % on solo).
- **Raw notes** (onset 50 ms, exact pitch, mean over clips, errors.md): E1 P 77.0 / R 83.0 / F1 79.4, against A 42.6 /
  90.9 / 57.6, B guitar-gaps 88.4 / 85.9 / 86.9, C Dettato 81.6 / 92.6 / 86.3, D YourMT3+ 91.8 / 90.5 / 91.1 (D is
  trained on GuitarSet; its numbers are not a fair test).
- **Strum bench** (14 rendered clips, [strums/report.md](../strums/report.md), cell "MuScriptor notes as struck",
  `notes` still the app's decode): strikes found 544 of 552 (recall 99 %), precision 92 %, F1 95 %, against 95 / 83 / 89
  for struck 0.6/0.4. Whole downstrokes 252 of 252, upstrokes or some strings 220 of 228, single notes 72 of 72
  (precision 100 %). Pitches: struck pitches written 98 % (83 % at 0.6/0.4), written pitches really struck 91 % (88 %),
  ticks right 85 %. 46 false attacks (108 at 0.6/0.4); 11 of 36 muted strokes written. The audio there is rendered
  from the app's samples, the sound a model trained on synthetic MIDI renderings knows, so it is the easy case.

### Beats

Beat F / downbeat F at ±70 ms, mean over clips (errors.md "Beat sources with MuScriptor"):

| Source                                      | all         | comp        | solo        |
| ------------------------------------------- | ----------- | ----------- | ----------- |
| app analysis                                | 57.0 / 25.6 | 70.9 / 44.7 | 43.2 / 6.5  |
| Beat This! final0 (our cached system)       | 81.4 / 68.1 | 96.5 / 92.7 | 66.4 / 43.6 |
| MuScriptor, Beat This! beats as it ran them | 80.2 / 66.0 | 96.3 / 92.2 | 64.1 / 39.9 |
| MuScriptor, its own grid (E2)               | 81.0 / 66.2 | 96.5 / 92.5 | 65.4 / 39.9 |

Its beats are Beat This! `final0`, but not byte-identical to our cached ones: none of the 24 clips has the same beats
within 1.5 ms (beat F of its raw beats against ours 90.5 %, downbeats 84.1 %). Probably the 16 kHz mono input it feeds
the beat model against our file at its own rate; not checked. Its own grid (regularised beats: missed beats put
back, extra ones dropped) moves beat F by +0.8 against its raw beats and downbeat F by +0.2. Meter found on 9 of 24
clips; tempo within 4 % of the truth on 19 clips, about half of it on 5 (00_Jazz2 comp; 03_BN1, 04_BN2, 02_Jazz1, 05_Rock2 solo); its MIDI is not quantised (no beat
subdivision found) on 4 clips, which E3 scores as written.

### Per clip (page fixed F1 / attacks fixed F1, truth beats, A against E1)

E1 clearly better than A:

- 00_Jazz2-187-F#\_comp: 73 / 93 against 55 / 83
- 04_SS1-100-C#\_comp: 82 / 87 against 67 / 85
- 01_Jazz3-150-C_comp: 81 / 88 against 73 / 84
- 02_Rock2-85-F_comp: 73 / 90 against 66 / 82
- 02_BN3-154-E_comp: 66 / 87 against 61 / 72 (attacks)

E1 clearly worse than A:

- 01_BN2-131-B_comp: 56 / 71 against 77 / 85
- 01_SS2-88-F_solo: 47 / 48 against 64 / 66
- 03_Funk1-114-Ab_comp: 54 / 70 against 67 / 74
- 04_BN2-166-Ab_solo: 73 / 75 against 86 / 88
- 01_Funk3-112-C#\_solo: 73 / 76 against 86 / 91

E3 (its own page) against A: much better on 05_SS2-107-Ab_comp (94 against 73), 04_SS1-100-C#\_comp (87 against 67)
and 02_SS3-84-Bb_solo (97 against 78); much worse where its grid is wrong, 04_BN2-166-Ab_solo (0 against 86, it counts
at 90 bpm for a true 166), 03_BN1-147-Gb_solo (3 against 85, 78 bpm for 147), 05_Jazz1-130-D_comp (35 against 87:
no meter, MIDI not quantised). The full per-clip table is in errors.md ("MuScriptor small per clip").

### How E3 was aligned to the truth

No writer of ours: its `<id>.quantized.mid` is read back (run_models.py, with `mido`) into the clip's JSON: notes as
MIDI ticks (480 a quarter), the time signature, the tempo map, and the `muscriptor:bar_offset` marker. Ticks map to
our 12 a quarter by x 12/480. Its bar 1 is MIDI tick 0 (it adds empty leading bars so notes start after tick 0), its
bars follow its time signature (4/4 assumed where it wrote none). A recording time maps to a tick through its tempo
map (recording time = playback time minus the marker's offset). Bar 1 is then aligned to the truth the way it is for
our scores: the written tick at the truth's first downbeat time, rounded to a whole beat, gives the fixed offset;
written tick + offset x 12 = truth tick. The per-clip offsets are listed in errors.md. This forgives a bar phase off
by whole beats (as for our scores' fixed origin); it does not forgive a wrong tempo.

### What constant velocity disables in our writer

MuScriptor gives no velocity; the runner writes 0.8 for every note. Rules that read velocity and so do nothing for
E1 to E3's writer runs: `joinNotes` (lines.ts) cannot see a quieter re-attack inside a long note, so repeats of one
pitch with a small gap are joined; its quiet-lead and "much quieter piece" tests never fire; its shadow filter
(short quiet note beside a louder one at an octave or semitone) never removes anything. `pickLine` always takes the
edge note (its "unless much quieter" test never fires). `reduceChords` (reduce.ts) never judges a repeat as weaker than
the previous note and never drops a quiet in-between note (`< 0.6 x usual`, `< usual`). `rings()` in score.ts (an
overtone is quieter than its low note) never fires, and `moments` weights in rhythm.ts are flat. A has real velocities
for all of these, so some of A's lead is the velocities; the bench cannot separate the two.

## Runtime on this Mac

Apple MPS (fp16), device `mps`, model loaded once and not counted. The Mac was shared with other sessions; the job
waited for a heavy slot first.

| Size   | Clips                                     | Mean s per clip  | s per audio second | s per audio minute |
| ------ | ----------------------------------------- | ---------------- | ------------------ | ------------------ |
| small  | 24 GuitarSet (14 to 46 s, 711 s of audio) | 2.2 (1.1 to 4.1) | 0.074              | 4.4                |
| small  | 14 strum clips                            | 1.5 to 5.0       |                    |                    |
| medium | not run (403, conditions not accepted)    |                  |                    |                    |

Each clip's time also includes Beat This! twice (once inside the grid detection, once for the raw beats).

## What failed, and what had to change in the runner

- The `muscriptor-<size>` branch had never run. First run: `TypeError: can't convert mps:0 device type tensor to
numpy`, in the second Beat This! call (the audio tensor sits on MPS). Fixed with `.detach().cpu()`. Everything else
  (the model load, `transcribe`, `events_to_midi_bytes`) ran as written.
- `beats` / `downbeats` in the JSON are now MuScriptor's own grid (regularised beats; bar lines every `beats_per_bar`
  beats from the beat nearest its first downbeat, or Beat This!'s own downbeats when no meter was found) so E2 can use
  them; `raw_beats` / `raw_downbeats` hold Beat This! as detected.
- New: `quantized` (its MIDI read back) in each JSON, and a `muscriptor-requantize` mode that fills it from existing
  `.quantized.mid` files without running the model.
- The medium download is refused (403 gated). Not tried again; nothing asked of anyone.
- MuScriptor logged "not quantizing: no beat subdivision" on 4 GuitarSet clips and 6 strum clips: its `quantized.mid`
  there is the raw timing.
- Output instruments: 4268 acoustic-guitar notes and 3 drum hits over the 24 clips (the drum hits were passed to our
  writer as notes); 2069 acoustic guitar, 317 clean electric guitar and 207 acoustic piano notes on the strum clips.
- The strum cell's other numbers in `report.md` and errors.md's A..D rows come out as the current writer writes them:
  C comp moved by 0.1 to 0.2 and the taps tables changed against the committed errors.md, because the writer
  changed after it was generated (commit b4331496); the top table's A, B and D rows are unchanged.

## Reproduce

```
J=~/.cache/practice-lab-guitarset-bench/jobs.json          # 24 run clips + the guitar take: use only the 24 run clips
scripts/heavy.sh ~/.cache/practice-lab-note-models/envs/muscriptor/bin/python -I tests/bench/guitarset/run_models.py muscriptor-small $J24 ~/.cache/practice-lab-guitarset-bench/muscriptor-small mps
# only to re-read existing .quantized.mid files:
~/.cache/practice-lab-note-models/envs/muscriptor/bin/python -I tests/bench/guitarset/run_models.py muscriptor-requantize $J24 ~/.cache/practice-lab-guitarset-bench/muscriptor-small
npx tsx tests/bench/guitarset/errors.ts --struck=0.6:0.4,none     # errors.md, from the caches, light
# strum bench
npx tsx tests/bench/strums/report.ts --wav                                       # 14 WAVs in ~/.cache/practice-lab-strum-bench/wav
scripts/heavy.sh ~/.cache/practice-lab-note-models/envs/muscriptor/bin/python -I tests/bench/guitarset/run_models.py muscriptor-small ~/.cache/practice-lab-strum-bench/wav/jobs.json ~/.cache/practice-lab-strum-bench/muscriptor-small mps
npx tsx tests/bench/strums/report.ts --struck=muscriptor && npx tsx tests/bench/strums/report.ts --assemble
```

`$J24` is `$J` with the clips of `manifest.json` `run` only (the first 24 entries). `errors.ts` includes the E rows
only when `muscriptor-small` (and `muscriptor-medium`) is cached for all 24 clips. Always run MuScriptor with
`python -I` from a directory that is not the clone.

## Caveats

- **Training data is unknown.** The paper names about 1.45 M synthetic MIDI files and "an internal dataset of 170 000
  real music audio recordings (over 11 000 hours)". GuitarSet is only cited as prior work, but the internal set is
  undescribed, so GuitarSet cannot be ruled out. Read the GuitarSet numbers with the same caution as the others.
- **Its beats are Beat This!**, which was trained on GuitarSet comping among other sets: the comp numbers for E2 and E3
  borrow that, and the solo failures are Beat This!'s own (see our `beat-this-final0` rows).
- **No velocity** (above): the writer runs are not the writer at its best.
- **MusicXML / sheet export** (`--format sheets`) needs MuseScore 4, which is not installed here; its quantised MIDI is
  the only page of its own that was scored.
- Single run per clip; no seeds were varied (the model decodes greedily, so reruns should repeat, not checked).
- E3 versus A is not like for like: E3 uses its own grid, A the true one; only E1 is the same grid for both.

## What it is

MuScriptor (Kyutai and Mirelo, 2026; [code, MIT](https://github.com/muscriptor/muscriptor),
[paper](https://arxiv.org/abs/2607.08168)) is a decoder-only transformer that turns audio into multi-instrument notes
(MT3 instrument vocabulary, drums included). Sizes: small 103 M, medium 307 M, large 1.4 B. Chunks are 5 s at 16 kHz,
generated one after another. `TranscriptionModel.transcribe(path)` streams `NoteStartEvent` / `NoteEndEvent` with no
velocity. `detect_grid` runs Beat This! `final0` (`dbn=False`) and fits a tempo, a meter and the first downbeat;
`events_to_midi_bytes(..., ExportOptions(quantize=True))` writes the quantised MIDI with a tempo map and time signature.

Licence (model card, read 19 Dec 2026): weights CC BY-NC 4.0 "primarily for research purposes", code MIT; the files are
gated behind accepted conditions, which include "must comply with all applicable laws" and no transcribing of music
"without having all the necessary rights". GuitarSet (CC BY 4.0) and our own rendered clips meet that.

Install (done, durable): `uv venv --python 3.12 ~/.cache/practice-lab-note-models/envs/muscriptor`, then
`git clone https://github.com/muscriptor/muscriptor ~/.cache/practice-lab-note-models/src/muscriptor` (read first; commit
2d8f328) and `uv pip install --python <env>/bin/python <clone>`. The PyPI 0.4.0 wheel is older than the repo head, so
install from the clone. Login: `hf auth login` with Bryan's own token; never read or copy it.
