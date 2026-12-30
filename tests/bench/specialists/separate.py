"""The pieces' mixes through Song Studio's separator (BS-RoFormer-SW): <WORK>/stems/<piece>/<six parts>.wav.
  scripts/heavy.sh ~/.cache/practice-lab-stems/env/bin/python -I tests/bench/specialists/separate.py [device mps]
The eight songs' parts were made on 20 December (../band/separate_songs.py). Skips what is done; no sound."""
import json, os, subprocess, sys, tempfile, time, wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "../../../services/stems"))
sys.path.insert(1, HERE)
import separator  # noqa: E402
import torch  # noqa: E402
from yields import STOPPED, make_way  # noqa: E402

WORK = os.environ.get("SPECIALISTS") or os.path.expanduser("~/Developer/Music Tool/scratch/split-specialists")
DEVICE = sys.argv[1] if len(sys.argv) > 1 else "mps"


def read(path):
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, "x.wav")
        subprocess.run(["afconvert", "-f", "WAVE", "-d", f"LEI16@{separator.RATE}", "-c", "2", path, out], check=True)
        with wave.open(out) as w:
            pcm = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2")
    return pcm.reshape(-1, 2).T.astype(np.float32) / 32768


def write(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(separator.RATE)
        w.writeframes(np.ascontiguousarray((np.clip(x, -1, 1).T * 32767).round().astype("<i2")).tobytes())


todo = [p for p in json.load(open(f"{WORK}/pieces.json"))
        if p["set"] != "voices" and os.path.exists(p["mix"]) and not os.path.exists(p["stems"]["other"])]
todo = [p for p in todo if os.environ.get("ONLY_SET", p["set"]) == p["set"]][:int(os.environ.get("BATCH", 10**6))]
if todo:
    model = separator.load_model(separator.fetch_checkpoint(os.path.expanduser("~/.cache/practice-lab-stems/bs-roformer-sw")), DEVICE)
for p in todo:
    if why := make_way():
        print("making way:", why, flush=True)
        sys.exit(STOPPED)
    mix = read(p["mix"])
    t0 = time.time()
    out = separator.separate(model, torch.from_numpy(mix), DEVICE).numpy()
    os.makedirs(os.path.dirname(p["stems"]["other"]), exist_ok=True)
    # "other" last: it is what says a piece is done.
    for name in sorted(separator.SOURCES, key=lambda s: s == "other"):
        write(p["stems"][name], out[separator.SOURCES.index(name)])
    print(p["id"], f"{mix.shape[-1] / separator.RATE:.0f}s audio in {time.time() - t0:.0f}s", flush=True)
