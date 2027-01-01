"""The note models beside MuScriptor, each in a process of its own environment, on this computer only (part_models.py).

The same models, set up the same way, as tests/bench/specialists/run_models.py, which measured them. Nothing is
downloaded: the weights are on this Mac already (Bryan's yes of 29 December 2026, for private testing).

A worker (`<python> -I model_workers.py <env> <device>`) loads a model when it is first asked for. A request is one JSON
line {"model", "part", "rate", "frames"} and that many float32 samples; the answer is one JSON line {"notes": [{midi, time,
duration, instrument}]} (a drum hit is a note with its General MIDI number) or {"error"}. No sound is written to disk
except ADTOF's, which reads a file: a temporary one, deleted at once.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import threading
import time

NOTE_MODELS = os.path.expanduser("~/.cache/practice-lab-note-models")
# Tsumugi, Transkun and ADTOF: their code and weights, in dl/ here (the service, app.py, has Tsumugi's in its image).
SPLIT = os.environ.get("SPECIALISTS") or os.path.expanduser("~/Developer/Music Tool/scratch/split-specialists")
PYTHON = {"dettato": f"{NOTE_MODELS}/envs/dettato/bin/python", "specialists": f"{SPLIT}/env/bin/python"}


class Worker:
    """One environment's process, started when first needed and kept: one request at a time."""

    def __init__(self, env: str, device: str):
        self.command = [PYTHON[env], "-I", os.path.abspath(__file__), env, device]
        self.process = None
        self.lock = threading.Lock()

    def ask(self, model: str, part: str, samples, rate: int) -> list:
        import numpy as np

        data = np.ascontiguousarray(samples, dtype="<f4")
        with self.lock:
            if self.process is None or self.process.poll() is not None:
                self.process = subprocess.Popen(self.command, stdin=subprocess.PIPE, stdout=subprocess.PIPE)
            ask = {"model": model, "part": part, "rate": rate, "frames": len(data)}
            self.process.stdin.write(json.dumps(ask).encode() + b"\n" + data.tobytes())
            self.process.stdin.flush()
            line = self.process.stdout.readline()
        if not line:
            raise RuntimeError("it stopped; its own lines above say why")
        answer = json.loads(line)
        if "error" in answer:
            raise RuntimeError(answer["error"])
        return answer["notes"]

    def stop(self):
        if self.process and self.process.poll() is None:
            self.process.stdin.close()
            self.process.wait(timeout=10)


class Workers:
    def __init__(self, device: str):
        self.of = {env: Worker(env, device) for env in PYTHON}

    def run(self, model: str, part: str, samples, rate: int) -> list:
        return self.of["dettato" if model.startswith("dettato") else "specialists"].ask(model, part, samples, rate)

    def stop(self):
        for worker in self.of.values():
            worker.stop()


# ---------- In the worker ----------
def note(midi, start, end, instrument=None):
    return {"midi": int(midi), "time": round(max(0.0, float(start)), 4), "duration": round(max(0.0, float(end - start)), 4),
            "instrument": instrument}


def load_dettato(device):
    import soxr
    from dettato.pipeline import Dettato

    net = Dettato.from_pretrained(device)

    def run(x, rate, part):
        # At 16 kHz it skips its drum model, which these parts don't need (as measured).
        found = net.transcribe(soxr.resample(x, rate, 16000), 16000)
        return [note(pitch, on, off, t.name) for t in found.tracks if not t.is_drum for on, off, pitch, _ in t.notes]

    return run


def load_dettato_notes(device):
    """Dettato's notes without its last stage, which names their instruments: that one learned partly from sets with non-commercial
    terms (MUSDB18, IRMAS). The service uses this: a separated guitar or voice needs no name. The same steps as
    Dettato.pitched up to there, and the grouper's own rule for a note written twice (the same key within 30 ms)."""
    import numpy as np
    import soxr
    import torch
    from dettato.evidence import EvidenceRepairer
    from dettato.grouper import retune  # the tuning, no model
    from dettato.pipeline import HOST_BUF_AFTER_S, MIN_END_S
    from dettato.transcriber import Transcriber

    transcriber, repairer = Transcriber.from_pretrained(device), EvidenceRepairer.from_pretrained(device)

    def run(x, rate, part):
        y = np.asarray(soxr.resample(x, rate, 16000), np.float32)
        _, _, shift, r = retune.ratio(y)
        y = retune.resample(y, r) if shift else y
        host = len(y) > HOST_BUF_AFTER_S * 16000 and str(device).startswith("cuda")
        with torch.no_grad():
            maps, kept = transcriber.run(y, hop_frac=0.25, batch=2, taps=("hidden",), buf_device="cpu" if host else None)
            found = repairer.from_run(transcriber, maps, kept.pop("hidden"))[0]
        notes, last = [], {}
        for on, off, pitch in sorted(zip(found["onset"], found["offset"], found["pitch"])):
            if pitch in last and (on - last[pitch]) * r <= 0.03:
                continue
            last[pitch] = on
            notes.append(note(pitch, on * r, max(off, on + MIN_END_S) * r))
        return notes

    return run


def plain_torch_script():
    """This PyTorch has no torch.jit.script, which two models use for speed alone: without it, the same sums."""
    import torch

    if not hasattr(torch.jit, "script"):
        torch.jit.script = lambda f: f
    if not hasattr(torch.jit, "annotate"):
        torch.jit.annotate = lambda _, value: value


def load_transkun(device):
    import numpy as np
    import soxr
    import torch

    plain_torch_script()
    home = f"{SPLIT}/dl/transkun"
    sys.path.insert(0, home)
    from transkun.ModelTransformer import TransKun

    conf = TransKun.Config()
    with open(f"{home}/transkun/pretrained/2.0.conf") as f:
        conf.__dict__.update(json.load(f)["Model"]["config"])
    net = TransKun(conf=conf)
    state = torch.load(f"{home}/transkun/pretrained/2.0.pt", map_location="cpu", weights_only=True)
    net.load_state_dict(state.get("best_state_dict") or state["state_dict"], strict=False)
    net.to(device).eval()

    def run(x, rate, part):
        two = np.ascontiguousarray(np.repeat(soxr.resample(x, rate, net.fs)[:, None], 2, axis=1), np.float32)
        with torch.no_grad():
            return [note(n.pitch, n.start, n.end) for n in net.transcribe(torch.from_numpy(two).to(device)) if n.pitch > 0]

    return run


def load_tsumugi(device):
    import types
    from importlib.machinery import ModuleSpec
    from pathlib import Path

    import torch
    import torchaudio

    bar = types.ModuleType("tqdm.auto")  # its progress bar, not installed
    bar.tqdm = lambda items=None, **_: items
    bar.__spec__ = ModuleSpec("tqdm", None)  # without one, Transkun can't write a part after Tsumugi has loaded
    sys.modules["tqdm"] = sys.modules["tqdm.auto"] = bar
    plain_torch_script()
    sys.path.insert(0, f"{SPLIT}/dl/tsumugi-code")
    from instrument_agnostic_amt.amt.cli import infer
    from instrument_agnostic_amt.amt.inference.instruments import resolve_stem_instrument_class_ids

    checkpoint = {"bass": "bass_v2", "guitar": "guitar_v1_5", "keys": "other_v1_5", "lead": "other_v1_5",
                  "voice": "vocal", "drums": "drums_v1_5"}
    stem = {"keys": "piano", "lead": "other", "voice": "vocals"}
    nets = {}

    def run(x, rate, part):
        name = checkpoint[part]
        if name not in nets:
            nets[name] = data_only(torch, lambda: infer._load_model_and_settings(
                Path(f"{SPLIT}/dl/tsumugi-weights/best_model_{name}.pth"), device=torch.device(device),
                window_ms_override=None, stride_ms_override=None, track_batch_size_override=None))
        model, config, settings = nets[name]
        r = int(config.sample_rate)
        two = torchaudio.functional.resample(torch.from_numpy(x)[None].repeat(2, 1), rate, r).contiguous()
        with torch.no_grad():
            found, _, _ = infer.run_inference(
                model=model, waveform=two, model_config=config, settings=settings, device=torch.device(device),
                amp_enabled=False, amp_dtype=torch.float16, disable_tqdm=True,
                allowed_instrument_ids=resolve_stem_instrument_class_ids(stem.get(part, part)))
        return [note(n.pitch, n.start_sample / r, n.start_sample / r + 0.1 if part == "drums" else n.end_sample / r)
                for n in found]

    return run


def load_guitar_fl(device):
    import functools
    import types

    import soxr
    import torch
    from piano_transcription_inference import PianoTranscription, inference, sample_rate

    def no_download(command):
        raise RuntimeError(f"refused to run: {command}")

    # The package downloads a checkpoint it thinks too small, through a command: here it can run none.
    inference.os = types.SimpleNamespace(
        path=types.SimpleNamespace(exists=os.path.exists, dirname=os.path.dirname, getsize=lambda _: 1 << 40),
        system=no_download)
    checkpoint = f"{NOTE_MODELS}/dl/hfmt/guitar-fl.pth"
    load_any = torch.load
    # An old checkpoint (a full pickle), read this way only here: the authors' own file, downloaded 19 December 2026.
    torch.load = functools.partial(load_any, weights_only=False)
    try:
        net = PianoTranscription("Regress_onset_offset_frame_velocity_CRNN", device="cpu", checkpoint_path=checkpoint,
                                 segment_samples=10 * sample_rate)
        net.model.load_state_dict(torch.load(checkpoint, map_location="cpu")["model"], strict=True)
    finally:
        torch.load = load_any
    net.model.to(device).eval()

    def run(x, rate, part):
        found = net.transcribe(soxr.resample(x, rate, sample_rate), None)["est_note_events"]
        return [note(e["midi_note"], e["onset_time"], e["offset_time"]) for e in found]

    return run


def load_adtof(device):
    import tempfile

    import soundfile as sf
    import torch

    sys.path.insert(0, f"{SPLIT}/dl/adtof/src")
    import adtof_pytorch as adtof

    net = data_only(torch, lambda: adtof.load_pytorch_weights(
        adtof.create_frame_rnn_model(adtof.calculate_n_bins()), adtof.get_default_weights_path()))
    net.eval()

    def run(x, rate, part):
        with tempfile.NamedTemporaryFile(suffix=".wav") as f, torch.no_grad():
            sf.write(f.name, x, rate)
            peaks = adtof.PeakPicker().pick(net(adtof.load_audio_for_model(f.name)).numpy())[0]
        return [note(midi, t, t + 0.1) for midi, times in peaks.items() for t in times]

    return run


def data_only(torch, work):
    """Downloaded weights read as data, never as code, whatever the model's own loader asks for."""
    load_any = torch.load
    torch.load = lambda *a, **k: load_any(*a, **{**k, "weights_only": True})
    try:
        return work()
    finally:
        torch.load = load_any


LOADERS = {"dettato": load_dettato, "dettato-notes": load_dettato_notes, "transkun": load_transkun, "tsumugi": load_tsumugi, "guitar-fl": load_guitar_fl,
           "adtof": load_adtof}


def worker(device: str) -> None:
    # Anything a library prints goes to stderr: the pipe carries only answers.
    out = os.fdopen(os.dup(1), "w")
    os.dup2(2, 1)
    os.environ.setdefault("HF_HUB_OFFLINE", "1")
    import numpy as np

    models, source = {}, sys.stdin.buffer
    while line := source.readline():
        ask = json.loads(line)
        samples = np.frombuffer(source.read(ask["frames"] * 4), dtype="<f4")
        try:
            name = ask["model"]
            if name not in models:
                t0 = time.time()
                models[name] = LOADERS[name](device)
                print(f"loaded {name} in {time.time() - t0:.1f}s", file=sys.stderr, flush=True)
            answer = {"notes": models[name](np.clip(samples, -1, 1), ask["rate"], ask["part"])}
        except Exception as e:  # noqa: BLE001
            answer = {"error": repr(e)}
        out.write(json.dumps(answer) + "\n")
        out.flush()


if __name__ == "__main__":
    worker(sys.argv[2])
