"""One note or drum model over a list of audio files: the candidates of the split-specialists experiment (README.md).

    <env python> -I run_models.py <system> <jobs.json> <out dir> [device]

<system>: kong | piano-riley | guitar-gaps | guitar-fl | bass-filo (the ByteDance piano network with five
checkpoints), basic-pitch, dettato (pitched notes with their instrument, and drum hits), or muscriptor-medium
(only the instruments each job names).
<jobs.json>: [{"id", "wavs": [paths, added together], "instruments"?: [MuScriptor group names]}, ...].
Writes <out>/<id>.json: {"notes": [{midi, time, duration, velocity, instrument}], "drums": [{midi, time}], "secs",
"audio_secs", "instruments"}. Skips jobs already done. Makes no sound, downloads nothing: weights come from ~/.cache.
"""
import functools, json, os, sys, time, types

os.environ.setdefault("HF_HUB_OFFLINE", "1")
import numpy as np
import soundfile as sf

system, jobs_file, out = sys.argv[1:4]
device = sys.argv[4] if len(sys.argv) > 4 else "mps"
CK = os.path.expanduser("~/.cache/practice-lab-note-models/dl")
CHECKPOINTS = {"kong": "ckpt/kong.pth", "piano-riley": "hfmt/piano.pth", "guitar-gaps": "hfmt/guitar-gaps.pth",
               "guitar-fl": "hfmt/guitar-fl.pth", "bass-filo": "hfmt/filobass_20000_iterations.pth"}
jobs = [j for j in json.load(open(jobs_file)) if not os.path.exists(os.path.join(out, j["id"] + ".json"))]
os.makedirs(out, exist_ok=True)
if not jobs:
    sys.exit(0)


def read(job):
    """The job's files added together: float32 (frames, channels) and the rate."""
    waves = [sf.read(p, dtype="float32", always_2d=True) for p in job["wavs"]]
    rate = waves[0][1]
    n = max(len(w) for w, _ in waves)
    mixed = np.zeros((n, waves[0][0].shape[1]), dtype=np.float32)
    for w, r in waves:
        assert r == rate, job["id"]
        mixed[: len(w)] += w if w.shape[1] == mixed.shape[1] else w.mean(axis=1, keepdims=True)
    return np.clip(mixed, -1, 1), rate


def note(midi, start, end, velocity=0.8, instrument=None):
    return {"midi": int(midi), "time": float(start), "duration": float(max(0.0, end - start)),
            "velocity": float(velocity), "instrument": instrument}


if system in CHECKPOINTS:
    import librosa
    import torch
    from piano_transcription_inference import PianoTranscription, inference, sample_rate

    def no_download(command):
        raise RuntimeError(f"refused to run: {command}")

    # The package takes a checkpoint under 160 MB for a broken download and overwrites it through `wget` (found on
    # claude/song-studio-experiments-2aaa42): its size check always passes here, and it can run no command.
    inference.os = types.SimpleNamespace(
        path=types.SimpleNamespace(exists=os.path.exists, dirname=os.path.dirname, getsize=lambda _: 1 << 40),
        system=no_download)
    # Old checkpoints (a full pickle): only the authors' own files downloaded on 19 December 2026 are read this way.
    torch.load = functools.partial(torch.load, weights_only=False)
    net = PianoTranscription("Note_pedal" if system == "kong" else "Regress_onset_offset_frame_velocity_CRNN",
                             device="cpu", checkpoint_path=f"{CK}/{CHECKPOINTS[system]}",
                             segment_samples=10 * sample_rate)
    # The package loads with strict=False, which would hide a checkpoint that doesn't fit: load it again strictly.
    net.model.load_state_dict(torch.load(f"{CK}/{CHECKPOINTS[system]}", map_location="cpu")["model"], strict=True)
    net.model.to(device).eval()

    def run(job):
        x, rate = read(job)
        est = net.transcribe(librosa.resample(x.mean(axis=1), orig_sr=rate, target_sr=sample_rate), None)
        return [note(e["midi_note"], e["onset_time"], e["offset_time"], e["velocity"] / 127)
                for e in est["est_note_events"]], []
elif system == "basic-pitch":
    import tempfile
    from basic_pitch import ICASSP_2022_MODEL_PATH
    from basic_pitch.inference import Model, predict
    net = Model(ICASSP_2022_MODEL_PATH)

    def run(job):
        x, rate = read(job)
        with tempfile.NamedTemporaryFile(suffix=".wav") as f:
            sf.write(f.name, x, rate)
            _, _, events = predict(f.name, net)
        return [note(p, s, e, v) for s, e, p, v, _ in events], []
elif system == "dettato":
    import soxr
    from dettato.pipeline import Dettato
    net = Dettato.from_pretrained(device)

    def run(job):
        x, rate = read(job)
        mono = x.mean(axis=1)
        # Only the half a file is for: the drums part has no notes to look for, and the other parts no drums.
        if job["id"].endswith("__drums"):
            assert rate == 44100, "the drum model needs the full rate"
            return [], [{"midi": int(h["pitch"]), "time": float(h["onset"])} for h in net.drums.transcribe(mono)]
        if not job["id"].endswith("__mix"):
            mono, rate = soxr.resample(mono, rate, 16000), 16000  # at this rate it skips its drum model
        res = net.transcribe(mono, rate)
        notes, drums = [], []
        for t in res.tracks:
            for on, off, pitch, vel in t.notes:
                if t.is_drum:
                    drums.append({"midi": int(pitch), "time": float(on)})
                else:
                    notes.append(note(pitch, on, off, vel / 127, t.name))
        return notes, drums
elif system.startswith("muscriptor-"):
    import torch
    from muscriptor.events import NoteEndEvent, NoteStartEvent
    from muscriptor.transcription_model import TranscriptionModel
    net = TranscriptionModel.load_model(system.split("-")[1], device=device)

    def run(job):
        x, rate = read(job)
        mono = torch.from_numpy(np.ascontiguousarray(x.mean(axis=1)))
        events = list(net.transcribe((mono, rate), instruments=job["instruments"] or None))
        starts = {e.index: e for e in events if isinstance(e, NoteStartEvent)}
        notes, drums = [], []
        for e in events:
            if isinstance(e, NoteEndEvent):
                s = starts[e.start_event_index]
                if s.instrument == "drums":
                    drums.append({"midi": int(s.pitch), "time": float(s.start_time)})
                else:
                    notes.append(note(s.pitch, s.start_time, e.end_time, 0.8, s.instrument))
        return notes, drums
else:
    sys.exit(f"unknown system {system}")

for job in jobs:
    t0 = time.time()
    notes, drums = run(job)
    secs = time.time() - t0
    info = sf.info(job["wavs"][0])
    notes.sort(key=lambda n: (n["time"], n["midi"]))
    drums.sort(key=lambda d: d["time"])
    path = os.path.join(out, job["id"] + ".json")
    with open(path + ".part", "w") as f:
        json.dump({"notes": notes, "drums": drums, "secs": secs, "audio_secs": info.duration,
                   "instruments": job.get("instruments")}, f)
    os.replace(path + ".part", path)
    print(system, job["id"], len(notes), len(drums), f"{secs:.1f}s", flush=True)
