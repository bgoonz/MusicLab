"""A guitar note model for a recording of ONE guitar: an experiment on a developer's own computer (E31.2).

guitar-gaps (Riley, Edwards and Dixon, https://huggingface.co/xavriley/midi-transcription-models) says MIT, but it
was trained on YouTube performances matched to commercial scores and its authors say further use "may require
express permission". They were asked on 20 December 2026. Until they say yes this is NOT for the service at Modal
or the live app: guitar_server.py (localhost) and tests/bench/guitarset/run_models.py are its only users.
"""

import os
import types

CHECKPOINT = os.path.expanduser("~/.cache/practice-lab-note-models/dl/hfmt/guitar-gaps.pth")
RATE = 16000  # what the network hears


def _no_download(command):
    raise RuntimeError(f"refused to run: {command}")


def load(device="cpu", checkpoint=CHECKPOINT):
    if not os.path.exists(checkpoint):
        raise SystemExit(f"No guitar model at {checkpoint}: services/transcription/README.md, One guitar.")
    from piano_transcription_inference import PianoTranscription, inference

    # The package takes any checkpoint under 160 MB for a broken download and overwrites it with its own piano
    # model through `wget`. This one is 99 MB: its size check always passes here, and it can run no command.
    inference.os = types.SimpleNamespace(
        path=types.SimpleNamespace(exists=os.path.exists, dirname=os.path.dirname, getsize=lambda _: 1 << 40),
        system=_no_download,
    )
    return PianoTranscription("Regress_onset_offset_frame_velocity_CRNN", device=device, checkpoint_path=checkpoint,
                              segment_samples=10 * RATE)


def transcribe(model, audio):
    """Notes [{midi, time, duration, velocity}] from mono float samples at RATE."""
    est = model.transcribe(audio, None)
    return sorted(({"midi": int(e["midi_note"]), "time": float(e["onset_time"]),
                    "duration": float(e["offset_time"] - e["onset_time"]), "velocity": int(e["velocity"]) / 127}
                   for e in est["est_note_events"]), key=lambda n: (n["time"], n["midi"]))
