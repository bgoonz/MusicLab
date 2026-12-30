"""Dettato beside MuScriptor, on this computer only (local_server.py --dettato; never deployed, not in app.py).

The setup measured on 30 December 2026 (tests/bench/specialists/README.md, "Dettato for guitar, keys and tune, leftover
notes named; ... voice as today"), for Bryan to hear and read on his own songs before anything is decided:

- MuScriptor writes the bass, the voice and the drums exactly as today (notes.py, three takes).
- Dettato writes the guitar from the guitar part, the keys from the piano part, and the tune from what is left. Notes
  it finds in what is left and calls a guitar or a keyboard go back to those parts: the splitter often leaves an
  electric piano or an organ there.

Not measured: a band with no tune named. Its leftover sound is read all the same, for the keys and guitar in it.

Run by itself this file is the worker: Dettato needs another version of its libraries than MuScriptor, so it runs in its
own environment and answers over a pipe. A request is one JSON line {"rate", "frames"} and that many float32 samples; the
answer is one JSON line {"notes": [{midi, time, duration, instrument}], "secs"} or {"error"}. No sound is written to disk.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import threading
import time

PYTHON = os.path.expanduser("~/.cache/practice-lab-note-models/envs/dettato/bin/python")
# The channels the app sends for a separated song, in this order (apps/web/src/sandbox/local-parts.ts).
STEMS = ("bass", "vocals", "guitar", "piano", "rest", "drums")
SHORTEST = 0.03

BASSES = ("electric_bass", "acoustic_bass", "contrabass")
GUITARS = ("acoustic_guitar", "clean_electric_guitar", "distorted_electric_guitar")
KEYS = ("acoustic_piano", "electric_piano", "organ")


def kind_of(group: str) -> str:
    """The part one of the app's instruments (MuScriptor's group names) belongs to."""
    for kind, groups in (("bass", BASSES), ("guitar", GUITARS), ("keys", KEYS), ("voice", ("voice",)), ("drums", ("drums",))):
        if group in groups:
            return kind
    return "lead"


def dettato_kind(name: str) -> str:
    """The part a note belongs to by the name Dettato gives its instrument (tests/bench/specialists/join.py)."""
    n = name.lower()
    if "bass" in n and "bassoon" not in n:
        return "bass"
    if any(w in n for w in ("guitar", "banjo", "ukulele")):
        return "guitar"
    if any(w in n for w in ("piano", "organ", "harpsichord", "clavinet", "keyboard")):
        return "keys"
    if any(w in n for w in ("voice", "vocal", "choir")):
        return "voice"
    return "lead"


# Dettato's names for the app's instruments, where a part has several named (a flute and a violin, a piano and an organ).
SAME = {"flute": "flutes", "alto sax": "soprano_and_alto_sax", "soprano sax": "soprano_and_alto_sax", "tenor sax": "tenor_sax",
        "baritone sax": "baritone_sax", "piano": "acoustic_piano", "electric piano": "electric_piano", "organ": "organ",
        "acoustic guitar": "acoustic_guitar", "electric guitar": "clean_electric_guitar", "vibraphone": "chromatic_percussion",
        "celesta": "chromatic_percussion", "harp": "orchestral_harp", "string ensemble": "string_ensemble"}


def group_for(name: str, groups: list) -> str:
    """The named instrument a note is written on: the one Dettato heard when it was named, else the part's first."""
    group = SAME.get(name.lower(), name.lower().replace(" ", "_"))
    return group if group in groups else groups[0]


def plan(instruments: list) -> dict:
    """What to run: the takes for MuScriptor (bass, the rest, drums; notes.py) and the parts for Dettato."""
    by = {}
    for group in instruments:
        by.setdefault(kind_of(group), []).append(group)
    others = [g for g in instruments if kind_of(g) not in ("bass", "drums")]
    ours = [k for k in ("guitar", "keys", "lead") if k in by]
    today = [by.get("bass", []), others, by.get("drums", [])]
    listen = {}
    if ours:
        if "guitar" in by:
            listen["guitar"] = ["guitar"]
        if "keys" in by:
            listen["keys"] = ["piano"]
        # With nobody singing, whatever fell into the voice part goes with the leftover sound.
        listen["left"] = ["rest"] if "voice" in by else ["vocals", "rest"]
    # MuScriptor hears the rest only for a voice: told of every instrument there, as today, and only its voice is kept.
    return {"kinds": by, "today": today, "muscriptor": [today[0], others if "voice" in by else [], today[2]],
            "dettato": listen}


def join(today: dict, heard: dict, kinds: dict) -> dict:
    """Today's answer (notes.py) with the guitar, keys and tune replaced by Dettato's. `heard`: {guitar, keys, left}."""
    groups = {k: v for k, v in kinds.items() if k in ("guitar", "keys", "lead")}
    notes = [n for n in today["notes"] if kind_of(n["instrument"]) in ("bass", "voice")]
    for file, found in heard.items():
        for n in found:
            kind = file
            if file == "left":
                kind = dettato_kind(n["instrument"])
                kind = kind if kind in groups else "lead"
            if kind not in groups or n["duration"] < SHORTEST:
                continue
            notes.append({"midi": n["midi"], "time": n["time"], "duration": n["duration"],
                          "instrument": group_for(n["instrument"], groups[kind])})
    notes.sort(key=lambda n: (n["time"], n["midi"]))
    # The piano part and what is left can both hold a key: struck again, its earlier note ends there.
    ringing = {}
    for i, n in enumerate(notes):
        key = (n["instrument"], n["midi"])
        if key in ringing:
            before = notes[ringing[key]]
            if before["time"] + before["duration"] > n["time"] > before["time"]:
                notes[ringing[key]] = {**before, "duration": round(n["time"] - before["time"], 4)}
        ringing[key] = i
    return {**today, "engine": "muscriptor+dettato", "notes": notes}


class Dettato:
    """The worker, started when first needed and kept: one request at a time."""

    def __init__(self, device: str, python: str = PYTHON):
        self.command = [python, "-I", os.path.abspath(__file__), device]
        self.process = None
        self.lock = threading.Lock()

    def start(self):
        if self.process is None or self.process.poll() is not None:
            self.process = subprocess.Popen(self.command, stdin=subprocess.PIPE, stdout=subprocess.PIPE)

    def transcribe(self, samples, rate: int) -> list:
        import numpy as np

        data = np.ascontiguousarray(samples, dtype="<f4")
        with self.lock:
            self.start()
            self.process.stdin.write(json.dumps({"rate": rate, "frames": len(data)}).encode() + b"\n")
            self.process.stdin.write(data.tobytes())
            self.process.stdin.flush()
            line = self.process.stdout.readline()
        if not line:
            raise RuntimeError("Dettato stopped; its own lines above say why")
        answer = json.loads(line)
        if "error" in answer:
            raise RuntimeError(f"Dettato: {answer['error']}")
        return answer["notes"]

    def stop(self):
        if self.process and self.process.poll() is None:
            self.process.stdin.close()
            self.process.wait(timeout=10)


def muscriptor(notes, model, size: str, data, rate: int, instruments: list, takes: list) -> dict:
    """notes.py exactly as the service runs it, from the six parts: the bass, everything else but the drums, the drums."""
    import io

    import numpy as np
    import soundfile as sf

    part = {name: data[:, i] for i, name in enumerate(STEMS)}
    three = np.stack([part["bass"], sum(part[s] for s in ("vocals", "guitar", "piano", "rest")), part["drums"]], axis=1)
    wav = io.BytesIO()
    sf.write(wav, three, rate, subtype="FLOAT", format="WAV")
    return notes.transcribe(model, wav.getvalue(), instruments, size, takes=takes)


def write_today(notes, model, size: str, data, rate: int, instruments: list) -> dict:
    """A separated song's notes the way that is live."""
    return muscriptor(notes, model, size, data, rate, instruments, plan(instruments)["today"])


def write_song(notes, model, size: str, dettato: Dettato, data, rate: int, instruments: list, both: bool = False) -> dict:
    """A separated song's notes with Dettato, from its STEMS as channels (frames x 6). `both`: today's answer too, as
    {"today", "dettato"}, for the listening page."""
    p = plan(instruments)
    t0 = time.time()
    # Without Dettato's instruments in the band there is nothing to add to today's way.
    takes = p["today"] if both or not p["dettato"] else p["muscriptor"]
    today = muscriptor(notes, model, size, data, rate, instruments, takes)
    t1 = time.time()
    heard = {file: dettato.transcribe(sum(data[:, STEMS.index(s)] for s in stems), rate)
             for file, stems in p["dettato"].items()}
    ours = join(today, heard, p["kinds"]) if heard else today
    ours = {**ours, "secs": round(time.time() - t0, 2)}
    print(f"MuScriptor {t1 - t0:.1f}s, Dettato {time.time() - t1:.1f}s on {', '.join(heard) or 'nothing'}", flush=True)
    return {"today": today, "dettato": ours} if both else ours


def worker(device: str) -> None:
    # Anything a library prints goes to stderr: the pipe carries only answers.
    out = os.fdopen(os.dup(1), "w")
    os.dup2(2, 1)
    os.environ.setdefault("HF_HUB_OFFLINE", "1")  # the weights are on this computer already
    import numpy as np
    import soxr
    from dettato.pipeline import Dettato as Model

    model = Model.from_pretrained(device)
    source = sys.stdin.buffer
    while line := source.readline():
        ask = json.loads(line)
        size = ask["frames"] * 4
        samples = np.frombuffer(source.read(size), dtype="<f4").copy()
        t0 = time.time()
        try:
            # At 16 kHz it skips its drum model, which these parts don't need (as measured).
            mono = soxr.resample(np.clip(samples, -1, 1), ask["rate"], 16000)
            found = [{"midi": int(pitch), "time": round(float(on), 4), "duration": round(max(0.0, float(off - on)), 4),
                      "instrument": track.name}
                     for track in model.transcribe(mono, 16000).tracks if not track.is_drum
                     for on, off, pitch, _ in track.notes]
            answer = {"notes": found, "secs": round(time.time() - t0, 2)}
        except Exception as e:  # noqa: BLE001
            answer = {"error": repr(e)}
        out.write(json.dumps(answer) + "\n")
        out.flush()


if __name__ == "__main__":
    worker(sys.argv[1] if len(sys.argv) > 1 else "mps")
