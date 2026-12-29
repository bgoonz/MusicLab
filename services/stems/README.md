# Song Studio's separation service

Song Studio splits a song into its instruments here. What the musician sees, the price and the off switch:
[docs/features/song-studio.md](../../docs/features/song-studio.md) (Stems).

**Live since 21 December 2026, 00:45 UTC: BS-RoFormer-SW** (app `practice-lab-stems` v8). Demucs is gone: Bryan
heard the two side by side on his neo-soul backing track, found BS-RoFormer "way, way better" and asked for Demucs
to go entirely. A deploy changes live separation for everyone: Bryan's OK first.

| File            | What                                                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| `separator.py`  | The model, its pinned weights, cutting a song into overlapping pieces, and the seven files. Shared. |
| `roformer/`     | The model code (BS-RoFormer), MIT, from ZFTurbo's Music-Source-Separation-Training.                  |
| `app.py`        | The Modal app: a CPU front door that checks the Worker's ticket, and the GPU that separates.          |
| `local_server.py` | The same separation on a developer's Mac, for the dev app (below). Never deployed.                 |
| `test_ticket.py` | Ticket check against a Worker token, and which sources go in which file: `python3 services/stems/test_ticket.py` |

## The model and its licence

BS-RoFormer-SW: six sources (bass, drums, other, vocals, guitar, piano). The weights are a community checkpoint,
`BS-Rofo-SW-Fixed.ckpt` (700 MB), pinned to one Hugging Face revision and checked by its SHA-256
(`separator.CHECKPOINT`). **No licence is stated anywhere in the weights' chain.** Bryan accepted that risk on
20 December 2026 ("I'm willing to tolerate the risk on the unclear licensing"). The model code is MIT
(`roformer/LICENSE`).

The zip holds seven AAC files: `vocals`, `drums`, `bass`, `other` (guitar + piano + the model's other, so the four
still make the whole song and older apps read what they know), then `guitar`, `piano` and `rest`.

**Measured** on the eight synthetic band songs against their true parts: bass 7–17 dB SDR (Demucs's stored
outputs: 1–5). Re-checked on `jazzy-dm-132` on 20 December: bass 16.0 dB, drums 16.0 dB. Not yet measured on
real recordings.

## On a developer's Mac

One-time setup (Python 3.11 or 3.12; the env lives outside the repo):

```sh
python3 -m venv ~/.cache/practice-lab-stems/env
~/.cache/practice-lab-stems/env/bin/pip install torch numpy einops==0.8.1 beartype==0.14.1 rotary_embedding_torch==0.3.5 packaging
```

The weights download themselves on the first start (700 MB, into `~/.cache/practice-lab-stems/bs-roformer-sw`,
checked against the pinned hash). Then:

```sh
scripts/heavy.sh ~/.cache/practice-lab-stems/env/bin/python -I services/stems/local_server.py --port 8791 --device mps
```

It listens on 127.0.0.1 only and answers pages served from localhost only. On this Mac (M-series, MPS) a
75-second song takes about 41 s, plus 2 s writing the parts.

In the dev app (`npm run dev`; a production build ignores this), in the browser's console:

```js
localStorage.setItem("practice-lab:local-stems", "1"); // or "http://127.0.0.1:<port>"
```

and reload. Song Studio's Separate then sends the song to this computer (`apps/web/src/sandbox/local-stems.ts`):
no ticket, no Worker, no price. The browser decodes the file and sends a WAV. Remove the key to use the service
again. The same switch for MuScriptor's notes is `practice-lab:local-parts`
([services/transcription/README.md](../transcription/README.md)).

## Deploying (Bryan's OK)

```sh
~/.local/bin/modal deploy services/stems/app.py
python3 services/stems/test_ticket.py
```

The first deploy builds a new image (torch 2.6 and the 700 MB weights baked in: several minutes). Then separate a
6.5-minute song on the live site and read the time in `~/.local/bin/modal app logs practice-lab-stems`, and the
cost in `~/.local/bin/modal billing report --for today --show-resources`. The front door gives up at 140 s
(`ANSWER_WITHIN`): if a long song comes close, lower `BATCH` or `separator.OVERLAP`, or move to an L4.

**Timed on Modal's T4 on 20 December 2026** (a temporary `modal run` app calling `Stems.run` directly, no front
door; the live app untouched): a 6.5-minute song (390 s, AAC) took **105 s from cold and 88 s warm**, round trip
to the Mac, of which 57 s separating and 22 s encoding the seven files (both logged by `Stems.run`). That is under
the front door's 140 s with about 35 s to spare. The zip was 41 MB. Demucs (four parts) took 121 s from cold.
About 4 cents for both runs. To time it again, a local entrypoint like this, run with `modal run`:

```python
from app import Stems, app
@app.local_entrypoint()
def main(song: str):
    import pathlib, time
    t = time.time(); status, body = Stems.with_options(timeout=900)().run.remote(pathlib.Path(song).read_bytes())
    print(status, f"{time.time() - t:.1f}s")
```

## Rolling back

`modal app rollback` needs Modal's Team plan ([Modal's docs](https://modal.com/docs/guide/managing-deployments), read
29 December 2026) and this account is on Starter, so put a version back by deploying its commit again. From a clean
checkout of that commit (`c27dcded` is v8, live since 21 December):

```sh
~/.local/bin/modal deploy services/stems/app.py
```

A song being separated during a deploy finishes on the old version. Earlier rows are in
[docs/rollback.md](../../docs/rollback.md). The app still reads a four-file set,
for sets kept in browsers from before 21 December, so it needs no change either way.
