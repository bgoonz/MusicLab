"""The eight band songs through Song Studio's separator (BS-RoFormer-SW, services/stems/separator.py), for
run_stems_notes.py. Writes each song's six sources as 16-bit WAV, and prints where each true part landed: the
share of each stem that the true track explains (a least-squares fit of the true track into the stem), and the
SDR of the bass and drums stems against their true tracks.

Usage (the stems env from services/stems/README.md; STEMS_CODE: a checkout's services/stems holding separator.py):
  STEMS_CODE=<checkout>/services/stems ~/.cache/practice-lab-stems/env/bin/python -I \
    tests/bench/band/separate_songs.py [out dir, default ~/.cache/practice-lab-band-bench/roformer-stems] [device mps]
"""
import json, os, subprocess, sys, tempfile, time, wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get("STEMS_CODE") or os.path.join(HERE, "../../../services/stems"))
import separator  # noqa: E402
import torch  # noqa: E402

SONG_ROOT = os.environ.get("BAND_SONGS") or os.path.join(HERE, "../../../.cache/listening-bench/song")
SONGS = ["ballad-eb-72", "drive-a-150", "folk-g-104", "jazzy-dm-132", "pop-c-92", "rock-em-120", "slow-bbm-80",
         "soul-fsm-88"]
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser("~/.cache/practice-lab-band-bench/roformer-stems")
DEVICE = sys.argv[2] if len(sys.argv) > 2 else "mps"


def read(path):
    """Stereo float32 at separator.RATE, (2, samples), through macOS's afconvert."""
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, "x.wav")
        subprocess.run(["afconvert", "-f", "WAVE", "-d", f"LEI16@{separator.RATE}", "-c", "2", path, out],
                       check=True, capture_output=True)
        with wave.open(out) as w:
            pcm = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2")
    return pcm.reshape(-1, 2).T.astype(np.float32) / 32768


def write(path, x):
    pcm = (np.clip(x, -1, 1).T * 32767).round().astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(separator.RATE)
        w.writeframes(np.ascontiguousarray(pcm).tobytes())


def explained(stem, truth):
    """The share of the stem's energy the true track explains (0 to 1)."""
    n = min(stem.shape[-1], truth.shape[-1])
    s, t = stem[..., :n].ravel().astype(np.float64), truth[..., :n].ravel().astype(np.float64)
    tt = np.dot(t, t)
    ss = np.dot(s, s)
    if tt == 0 or ss == 0:
        return 0.0
    a = np.dot(s, t) / tt
    return float(a * a * tt / ss)


def sdr(est, ref):
    n = min(est.shape[-1], ref.shape[-1])
    e, r = est[..., :n].astype(np.float64), ref[..., :n].astype(np.float64)
    return float(10 * np.log10(np.sum(r ** 2) / max(np.sum((r - e) ** 2), 1e-12)))


model = separator.load_model(separator.fetch_checkpoint(os.path.expanduser("~/.cache/practice-lab-stems/bs-roformer-sw")),
                             DEVICE)
report = {}
for song in SONGS:
    folder = os.path.join(OUT, song)
    os.makedirs(folder, exist_ok=True)
    mix = read(f"{SONG_ROOT}/{song}/mix.wav")
    done = all(os.path.exists(os.path.join(folder, f"{s}.wav")) for s in separator.SOURCES)
    took = None
    if not done:
        t0 = time.time()
        out = separator.separate(model, torch.from_numpy(mix), DEVICE).numpy()
        took = time.time() - t0
        for i, name in enumerate(separator.SOURCES):
            write(os.path.join(folder, f"{name}.wav"), out[i])
        if DEVICE == "mps":
            torch.mps.empty_cache()
    stems = {name: read(os.path.join(folder, f"{name}.wav")) for name in separator.SOURCES}
    truth = {part: read(f"{SONG_ROOT}/{song}/{part}.wav") for part in ("keys", "bass", "melody", "drums")}
    row = {"seconds": mix.shape[-1] / separator.RATE, "separate_secs": took,
           "sdr": {p: sdr(stems[p], truth[p]) for p in ("bass", "drums")},
           "explained": {stem: {part: explained(stems[stem], truth[part]) for part in truth} for stem in stems}}
    report[song] = row
    print(song, f"{row['seconds']:.0f}s audio", f"separated in {took:.0f}s" if took else "(cached)",
          "bass", f"{row['sdr']['bass']:.1f} dB", "drums", f"{row['sdr']['drums']:.1f} dB", flush=True)
    for stem, shares in row["explained"].items():
        print(f"   {stem:7s}", "  ".join(f"{p} {v:.2f}" for p, v in shares.items()), flush=True)
json.dump(report, open(os.path.join(OUT, "report.json"), "w"), indent=1)
