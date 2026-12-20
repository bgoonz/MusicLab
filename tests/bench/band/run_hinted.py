"""MuScriptor with the instruments named (transcribe(instruments=...)): the eight band-song mixes and the guitar
take. `instruments` both conditions the model on the instrument group (soft) and masks every other program and
drum token out of the decode (hard). cfg_coef > 1 strengthens the soft part (classifier-free guidance).
Usage: python -I run_hinted.py <size> <variant: exact|loose> <cfg_coef> <out dir>   (device mps)"""
import json, os, sys, time
import soundfile as sf
size, variant, cfg, out = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]
os.makedirs(out, exist_ok=True)
ROOT = os.environ.get("BAND_SONGS") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../.cache/listening-bench/song")
G = {"piano": "acoustic_piano", "electric-piano": "electric_piano", "electric-guitar": "clean_electric_guitar",
     "nylon-guitar": "acoustic_guitar", "organ": "organ", "electric-bass": "electric_bass",
     "acoustic-bass": "acoustic_bass", "flute": "flutes", "violin": "violin", "alto-sax": "soprano_and_alto_sax",
     "vibraphone": "chromatic_percussion", "trumpet": "trumpet"}
SONGS = {  # keys, bass, melody, from tests/bench/song/songs.ts
    "pop-c-92": ("piano", "electric-bass", "flute"), "ballad-eb-72": ("electric-piano", "acoustic-bass", "violin"),
    "rock-em-120": ("electric-guitar", "electric-bass", "alto-sax"), "folk-g-104": ("nylon-guitar", "acoustic-bass", "violin"),
    "soul-fsm-88": ("organ", "electric-bass", "vibraphone"), "jazzy-dm-132": ("electric-piano", "acoustic-bass", "vibraphone"),
    "drive-a-150": ("electric-guitar", "electric-bass", "trumpet"), "slow-bbm-80": ("piano", "acoustic-bass", "flute")}
DECOYS = ["acoustic_guitar", "voice", "synth_lead", "acoustic_piano"]  # "loose": what a user might tick too many of
jobs = []
for s, parts in SONGS.items():
    inst = [G[p] for p in parts] + ["drums"]
    if variant == "loose":
        inst += [d for d in DECOYS if d not in inst][:3]
    jobs.append((f"{s}__mix", f"{ROOT}/{s}/mix.wav", inst, {G[parts[0]]: "keys", G[parts[1]]: "bass", G[parts[2]]: "melody"}))
gt = ["clean_electric_guitar"] + (["acoustic_guitar", "electric_bass", "acoustic_piano"] if variant == "loose" else [])
jobs.append(("guitar-take", os.path.expanduser("~/.cache/practice-lab-note-models/audio/bryan-guitar-take.wav"), gt, {}))
from muscriptor.events import NoteEndEvent, NoteStartEvent
from muscriptor.transcription_model import TranscriptionModel
model = TranscriptionModel.load_model(size, device="mps")
for key, path, inst, parts in jobs:
    dst = os.path.join(out, key + ".json")
    if os.path.exists(dst): continue
    t0 = time.time()
    events = list(model.transcribe(path, instruments=inst, cfg_coef=cfg))
    starts = {e.index: e for e in events if isinstance(e, NoteStartEvent)}
    notes = []
    for e in events:
        if isinstance(e, NoteEndEvent):
            s0 = starts[e.start_event_index]
            notes.append({"midi": int(s0.pitch), "time": float(s0.start_time), "duration": float(e.end_time - s0.start_time),
                          "velocity": 0.8, "instrument": s0.instrument})
    notes.sort(key=lambda n: (n["time"], n["midi"]))
    r = {"notes": notes, "instruments": inst, "parts": parts, "cfg_coef": cfg, "secs": time.time() - t0,
         "audio_secs": sf.info(path).duration, "device": "mps"}
    json.dump(r, open(dst, "w"))
    print(key, len(notes), f"{r['secs']:.1f}s", flush=True)
