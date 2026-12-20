# MuScriptor on the GuitarSet bench (private reference, not run yet)

Status: **blocked at the gated download.** Everything is installed and `run_models.py` has a `muscriptor-<size>`
system, but this Mac is not logged in to Hugging Face, so no weights, no outputs and no scores yet. Nothing from
MuScriptor goes into the product: the weights are non-commercial.

## What it is

MuScriptor (Kyutai and Mirelo, 2026; [code, MIT](https://github.com/muscriptor/muscriptor),
[paper](https://arxiv.org/abs/2607.08168)) is a decoder-only transformer that turns audio into multi-instrument notes
(MT3 instrument vocabulary, drums included). Sizes: small 103 M (14 layers), medium 307 M, large 1.4 B. Chunks are 5 s
at 16 kHz, generated one after another (prelude forcing), so it is slow on long audio. On Apple Silicon it picks MPS
(fp16) by itself; the README calls small "the practical choice on CPU-only machines" and large "really wants a GPU".

What the code gives (read, not yet run):

- `TranscriptionModel.transcribe(path)` streams `NoteStartEvent(pitch, start_time, index, instrument)` and
  `NoteEndEvent(end_time)`. **No velocity.** Times may carry a lag of up to about 25 ms.
- **Beats, bar lines and tempo are not from MuScriptor's own network.** `detect_grid` runs Beat This! `final0`
  (`dbn=False`, re-hosted at `MuScriptor/assets`, public) and then fits a tempo, a meter (`beats_per_bar`) and the first
  downbeat. So "its beats" are the same model as our `beat-this-final0` system, and an E2 beat table would repeat the
  Beat This! row (the regularised beats differ slightly).
- `events_to_midi_bytes(events, beat_grid, ExportOptions(quantize=True))` writes MIDI with a tempo map and
  time signature, notes snapped to the beat grid. The `--format sheets` path (MusicXML, PDFs) needs **MuseScore 4**,
  which is not installed here; the quantised MIDI is the only quantised page available without it.

## Licence and conditions (model card, read 19 Dec 2026)

[Model card](https://huggingface.co/MuScriptor/muscriptor-small):

- "provided primarily for research purposes under the CC BY-NC 4.0 licence"; "Weights released under CC-BY-NC."
  "Code released under the MIT License".
- "This repository is publicly accessible, but you have to accept the conditions to access its files and content."
- Conditions include "Use of MuScriptor and its output must comply with all applicable laws" and forbid "inputting
  music files and transcribing them to MIDI/music sheet without having all the necessary rights".

The bench audio is GuitarSet (CC BY 4.0), so that condition is met for it.

## Training data (paper, HTML version)

Synthetic: about 1.45 M MIDI files ("publicly available sources like Lakh MIDI" plus "commercial data providers").
Real: "an internal dataset of 170 000 real music audio recordings (totalling over 11 000 hours)". Evaluation sets:
Bach10, Dagstuhl ChoirSet, PHENICX-Anechoic, RWC subsets, "purposefully chosen" not to be in either model's training
set. GuitarSet is only cited as prior work. So GuitarSet is **not named** in the training data, but the real set is
internal and undescribed, so it cannot be ruled out. Treat GuitarSet numbers with the same caution as the others.

## Install (done; durable)

```
uv venv --python 3.12 ~/.cache/practice-lab-note-models/envs/muscriptor
git clone https://github.com/muscriptor/muscriptor ~/.cache/practice-lab-note-models/src/muscriptor   # read first; commit 2d8f328
uv pip install --python ~/.cache/practice-lab-note-models/envs/muscriptor/bin/python ~/.cache/practice-lab-note-models/src/muscriptor
```

The PyPI 0.4.0 wheel is older than the repo head (it lacks `BEAT_CHECKPOINT_URL`), so install from the clone.
Standard wheels only (torch 2.16, MPS available); no CUDA or private index. Always run it with `python -I` from a
directory that is not the clone.

## What only Bryan can do

1. In a browser, signed in, open <https://huggingface.co/MuScriptor/muscriptor-small> and accept the conditions.
2. In his own terminal, paste his own token when asked:
   `~/.cache/practice-lab-note-models/envs/muscriptor/bin/hf auth login`
3. Then one command runs the small model on the 24 run clips (one heavy job; check `npm run status` first):

```
J=~/.cache/practice-lab-guitarset-bench/jobs.json
scripts/heavy.sh ~/.cache/practice-lab-note-models/envs/muscriptor/bin/python -I tests/bench/guitarset/run_models.py muscriptor-small $J ~/.cache/practice-lab-guitarset-bench/muscriptor-small mps
```

Output per clip: `<id>.json` (`notes` with an `instrument` field, `beats`, `downbeats`, `regular_beats`, `meter`,
`tempo`, `secs`, `audio_secs`) and `<id>.raw.mid`, `<id>.quantized.mid`. Skips clips already done. Run only the 24 `run`
clips in `manifest.json`, never the holdout.

## Not yet done (needs the outputs)

Scoring as system E in `bench.ts` and `errors.ts`: (E1) its notes through our writer with truth beats and with its own
beats as the grid; (E2) beat and downbeat F against truth (expect the Beat This! `final0` numbers); (E3) the quantised
MIDI scored with `pageMetrics`; and the strum bench in `tests/bench/strums`. The `run_models.py` branch was written
from the source and has not been executed past its imports.
