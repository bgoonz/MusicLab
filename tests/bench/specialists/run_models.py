"""One note or drum model over a list of audio files: the candidates of the split-specialists experiment (README.md).

    <env python> -I run_models.py <system> <jobs.json> <out dir> [device]

<system>: kong | guitar-gaps | guitar-fl | bass-filo (the ByteDance piano network with four
checkpoints), transkun (piano), tsumugi (a checkpoint a part), adtof (drums), basic-pitch, dettato (pitched notes with their instrument, and drum hits), or muscriptor-medium
(only the instruments each job names).
<jobs.json>: [{"id", "wavs": [paths, added together], "instruments"?: [MuScriptor group names]}, ...].
Writes <out>/<id>.json: {"notes": [{midi, time, duration, velocity, instrument}], "drums": [{midi, time}], "secs",
"audio_secs", "instruments"}. Skips jobs already done. Makes no sound, downloads nothing: weights come from ~/.cache.
"""
import functools, json, os, sys, time, types

os.environ.setdefault("HF_HUB_OFFLINE", "1")
import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yields import STOPPED, make_way

system, jobs_file, out = sys.argv[1:4]
device = sys.argv[4] if len(sys.argv) > 4 else "mps"
CK = os.path.expanduser("~/.cache/practice-lab-note-models/dl")
DL = os.path.join(os.path.dirname(os.path.abspath(jobs_file)), "../dl")
CHECKPOINTS = {"kong": "ckpt/kong.pth", "guitar-gaps": "hfmt/guitar-gaps.pth",
               "guitar-fl": "hfmt/guitar-fl.pth", "bass-filo": "hfmt/filobass_20000_iterations.pth"}
jobs = [j for j in json.load(open(jobs_file)) if not os.path.exists(os.path.join(out, j["id"] + ".json"))
        and os.environ.get("ONLY_SET", j["set"]) == j["set"]][:int(os.environ.get("BATCH", 10**6))]
os.makedirs(out, exist_ok=True)
if not jobs:
    sys.exit(0)


def plain_torch_script():
    """This PyTorch (2.16) has no torch.jit.script, which two models put on some functions to speed them up. Without it
    they run as the ordinary Python they are: the same sums, slower, so their times are not a fair speed test."""
    import torch
    if not hasattr(torch.jit, "script"):
        torch.jit.script = lambda f: f
    if not hasattr(torch.jit, "annotate"):
        torch.jit.annotate = lambda _, value: value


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
elif system == "transkun":
    # Downloaded code and weights (29 December 2026): the code was read first, and the weights load as data only.
    import soxr
    import torch
    plain_torch_script()
    sys.path.insert(0, f"{DL}/transkun")
    from transkun.ModelTransformer import TransKun
    conf = TransKun.Config()
    conf.__dict__.update(json.load(open(f"{DL}/transkun/transkun/pretrained/2.0.conf"))["Model"]["config"])
    net = TransKun(conf=conf)
    state = torch.load(f"{DL}/transkun/transkun/pretrained/2.0.pt", map_location="cpu", weights_only=True)
    print("transkun load", net.load_state_dict(state.get("best_state_dict") or state["state_dict"], strict=False))
    net.to(device).eval()

    def run(job):
        x, rate = read(job)
        x = np.repeat(x, 2, axis=1) if x.shape[1] == 1 else x
        with torch.no_grad():
            est = net.transcribe(torch.from_numpy(np.ascontiguousarray(soxr.resample(x, rate, net.fs), np.float32)).to(device))
        return [note(n.pitch, n.start, n.end, n.velocity / 127) for n in est if n.pitch > 0], []
elif system == "tsumugi":
    # Downloaded code and weights (29 December 2026): the code was read first, and the weights load as data only.
    import torch
    import torchaudio
    # Its progress bar, which stays off here and isn't installed: the list itself will do.
    bar = types.ModuleType("tqdm.auto")
    bar.tqdm = lambda items=None, **_: items
    sys.modules["tqdm"] = sys.modules["tqdm.auto"] = bar
    plain_torch_script()
    sys.path.insert(0, f"{DL}/tsumugi-code")
    load_any = torch.load
    torch.load = lambda *a, **k: load_any(*a, **{**k, "weights_only": True})
    from pathlib import Path
    from instrument_agnostic_amt.amt.cli import infer
    from instrument_agnostic_amt.amt.inference.instruments import resolve_stem_instrument_class_ids
    # The checkpoint its own stem workflow gives each separated part (the vocal one is the lead voice's).
    CKPT = {"bass": "bass_v2", "guitar": "guitar_v1_5", "piano": "other_v1_5", "lead": "other_v1_5", "voice": "vocal",
            "drums": "drums_v1_5"}
    STEM = {"lead": "other", "voice": "vocals"}
    nets = {}

    def run(job):
        file = job["id"].rsplit("__", 1)[1]
        name = CKPT[file]
        if name not in nets:
            nets[name] = infer._load_model_and_settings(
                Path(f"{DL}/tsumugi-weights/best_model_{name}.pth"), device=torch.device(device),
                window_ms_override=None, stride_ms_override=None, track_batch_size_override=None)
        model, config, settings = nets[name]
        x, rate = read(job)
        x = torch.from_numpy(np.ascontiguousarray((np.repeat(x, 2, axis=1) if x.shape[1] == 1 else x).T))
        x = torchaudio.functional.resample(x, rate, int(config.sample_rate)).contiguous()
        with torch.no_grad():
            est, _, _ = infer.run_inference(
                model=model, waveform=x, model_config=config, settings=settings, device=torch.device(device),
                amp_enabled=False, amp_dtype=torch.float16, disable_tqdm=True,
                allowed_instrument_ids=resolve_stem_instrument_class_ids(STEM.get(file, file)))
        r = float(config.sample_rate)
        if file == "drums":
            return [], [{"midi": int(n.pitch), "time": n.start_sample / r} for n in est]
        return [note(n.pitch, n.start_sample / r, n.end_sample / r, n.velocity / 127) for n in est], []
elif system == "adtof":
    # Downloaded code and weights (29 December 2026): the code was read first, and the weights load as data only.
    import tempfile
    import torch
    sys.path.insert(0, f"{DL}/adtof/src")
    load_any = torch.load
    torch.load = lambda *a, **k: load_any(*a, **{**k, "weights_only": True})
    import adtof_pytorch as adtof
    net = adtof.load_pytorch_weights(adtof.create_frame_rnn_model(adtof.calculate_n_bins()), adtof.get_default_weights_path())
    net.eval()

    def run(job):
        x, rate = read(job)
        with tempfile.NamedTemporaryFile(suffix=".wav") as f, torch.no_grad():
            sf.write(f.name, x, rate)
            peaks = adtof.PeakPicker().pick(net(adtof.load_audio_for_model(f.name)).numpy())[0]
        return [], [{"midi": k, "time": float(t)} for k, times in peaks.items() for t in times]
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
    if why := make_way():
        print("making way:", why, flush=True)
        sys.exit(STOPPED)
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
