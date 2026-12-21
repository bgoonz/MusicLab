"""MuScriptor on the separated parts (separate_songs.py) instead of the whole song, each part with the instruments
named that a fixed rule sends to it: Bryan's question of 20 December 2026, "split the tracks first, then send
each to the transcriber with a label for what instrument it is". The notes are written as run_hinted.py writes
the whole-song runs, so score_parts.py scores both alike.

Variants (the rule only knows the instruments the musician named, as the app would):
- split: each named instrument to its own stem: basses to `bass`, guitars to `guitar`, piano, electric piano and
  organ to `piano`, drums to `drums`, everything else (flute, violin, sax, trumpet, vibraphone) to vocals + rest.
  A stem gets only the instruments routed to it named; a stem no instrument is routed to is not sent.
- split-lite: only bass and drums taken out; the rest of the song (vocals, guitar, piano and rest summed) sent
  once with the other instruments named.
- split-oracle: like split, but each part to the stem that holds most of it on that song (separate_songs.py's
  report): a ceiling no app could reach without the answers.

Usage (the MuScriptor env, as run_hinted.py):
  python -I run_stems_notes.py <split|split-lite|split-oracle> [stems dir] [out root]   (device mps, medium)
"""
import json, os, sys, tempfile, time

import numpy as np
import soundfile as sf

variant = sys.argv[1]
H = os.path.expanduser
STEMS = sys.argv[2] if len(sys.argv) > 2 else H("~/.cache/practice-lab-band-bench/roformer-stems")
OUT = os.path.join(sys.argv[3] if len(sys.argv) > 3 else H("~/.cache/practice-lab-band-bench"),
                   f"{variant}-medium")
os.makedirs(OUT, exist_ok=True)
G = {"piano": "acoustic_piano", "electric-piano": "electric_piano", "electric-guitar": "clean_electric_guitar",
     "nylon-guitar": "acoustic_guitar", "organ": "organ", "electric-bass": "electric_bass",
     "acoustic-bass": "acoustic_bass", "flute": "flutes", "violin": "violin", "alto-sax": "soprano_and_alto_sax",
     "vibraphone": "chromatic_percussion", "trumpet": "trumpet"}
SONGS = {  # keys, bass, melody, from tests/bench/song/songs.ts (as run_hinted.py)
    "pop-c-92": ("piano", "electric-bass", "flute"), "ballad-eb-72": ("electric-piano", "acoustic-bass", "violin"),
    "rock-em-120": ("electric-guitar", "electric-bass", "alto-sax"), "folk-g-104": ("nylon-guitar", "acoustic-bass", "violin"),
    "soul-fsm-88": ("organ", "electric-bass", "vibraphone"), "jazzy-dm-132": ("electric-piano", "acoustic-bass", "vibraphone"),
    "drive-a-150": ("electric-guitar", "electric-bass", "trumpet"), "slow-bbm-80": ("piano", "acoustic-bass", "flute")}
RULE = {"electric-bass": "bass", "acoustic-bass": "bass", "electric-guitar": "guitar", "nylon-guitar": "guitar",
        "piano": "piano", "electric-piano": "piano", "organ": "piano"}
# The stems summed into each file a rule can send: the six sources, and the sums.
FILES = {"bass": ["bass"], "drums": ["drums"], "guitar": ["guitar"], "piano": ["piano"], "vocals": ["vocals"],
         "other": ["other"], "lead": ["vocals", "other"], "rest": ["vocals", "guitar", "piano", "other"]}
ORACLE_FROM = {"vocals": "vocals", "drums": "drums", "bass": "bass", "guitar": "guitar", "piano": "piano",
               "other": "other"}


def routes(song):
    """{file: [MuScriptor instrument names]} for this song."""
    keys, bass, melody = SONGS[song]
    plan = {}
    if variant == "split":
        for inst in (keys, bass, melody):
            plan.setdefault(RULE.get(inst, "lead"), []).append(G[inst])
    elif variant == "split-lite":
        plan = {"bass": [G[bass]], "rest": [G[keys], G[melody]]}
    elif variant == "split-oracle":
        shares = json.load(open(os.path.join(STEMS, "report.json")))[song]["explained"]
        for part, inst in (("keys", keys), ("bass", bass), ("melody", melody)):
            best = max(shares, key=lambda stem: shares[stem][part])
            plan.setdefault(ORACLE_FROM[best], []).append(G[inst])
    else:
        sys.exit(f"unknown variant {variant}")
    plan.setdefault("drums", []).append("drums")
    return plan


from muscriptor.events import NoteEndEvent, NoteStartEvent  # noqa: E402
from muscriptor.transcription_model import TranscriptionModel  # noqa: E402

model = TranscriptionModel.load_model("medium", device="mps")
for song in SONGS:
    dst = os.path.join(OUT, f"{song}__mix.json")
    if os.path.exists(dst):
        continue
    plan = routes(song)
    notes, calls, secs, audio = [], [], 0.0, None
    with tempfile.TemporaryDirectory() as tmp:
        for file, inst in plan.items():
            waves = [sf.read(os.path.join(STEMS, song, f"{s}.wav"), dtype="float32") for s in FILES[file]]
            rate = waves[0][1]
            mixed = np.sum([w for w, _ in waves], axis=0)
            audio = len(mixed) / rate
            path = os.path.join(tmp, f"{file}.wav")
            sf.write(path, np.clip(mixed, -1, 1), rate)
            t0 = time.time()
            events = list(model.transcribe(path, instruments=inst, cfg_coef=1.0))
            took = time.time() - t0
            secs += took
            starts = {e.index: e for e in events if isinstance(e, NoteStartEvent)}
            got = 0
            for e in events:
                if isinstance(e, NoteEndEvent):
                    s0 = starts[e.start_event_index]
                    notes.append({"midi": int(s0.pitch), "time": float(s0.start_time),
                                  "duration": float(e.end_time - s0.start_time), "velocity": 0.8,
                                  "instrument": s0.instrument, "stem": file})
                    got += 1
            calls.append({"file": file, "instruments": inst, "notes": got, "secs": took})
            print(song, file, inst, got, f"{took:.1f}s", flush=True)
    notes.sort(key=lambda n: (n["time"], n["midi"]))
    json.dump({"notes": notes, "calls": calls, "variant": variant, "secs": secs, "audio_secs": audio, "device": "mps"},
              open(dst, "w"))
