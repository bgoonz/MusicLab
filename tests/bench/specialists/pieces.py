"""The test pieces of the split-specialists experiment (README.md) and the job lists for them.

    <env python> -I pieces.py            writes <WORK>/pieces.json and <WORK>/jobs/<system>.json

A piece: {"id", "set", "mix", "stems": {six BS-RoFormer parts}, "parts": [{"kind", "groups", "notes"}], "drums"}.
`kind` is the specialist a part goes to (guitar, keys, bass, lead: the tune instruments); `groups` are MuScriptor's
names for its instruments, as a musician would name them. Sets: songs (the 8 synthetic band songs of
../song), scores (the 4 whole band scores of ../roundtrip, more parts, other sounds), guitar (real guitar
recordings with a rendered bass and drums, real-guitar.ts), real (recordings of real bands, when there are any).
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("SPECIALISTS") or os.path.expanduser("~/Developer/Music Tool/scratch/split-specialists")
SONG_ROOT = os.path.expanduser("~/.cache/practice-lab-note-models/audio/band-songs")
SONG_STEMS = os.path.expanduser("~/.cache/practice-lab-band-bench/roformer-stems")
BAND = os.path.join(HERE, "../../../.cache/listening-bench/band")
SOURCES = ["bass", "drums", "guitar", "piano", "vocals", "other"]
GROUP = {"piano": "acoustic_piano", "electric-piano": "electric_piano", "electric-guitar": "clean_electric_guitar",
         "nylon-guitar": "acoustic_guitar", "steel-guitar": "acoustic_guitar", "organ": "organ",
         "electric-bass": "electric_bass", "acoustic-bass": "acoustic_bass", "flute": "flutes", "violin": "violin",
         "viola": "viola", "alto-sax": "soprano_and_alto_sax", "vibraphone": "chromatic_percussion",
         "trumpet": "trumpet", "french-horn": "french_horn"}
KIND = {"piano": "keys", "electric-piano": "keys", "organ": "keys", "electric-guitar": "guitar",
        "nylon-guitar": "guitar", "steel-guitar": "guitar", "electric-bass": "bass", "acoustic-bass": "bass"}
SONGS = {  # keys, bass, melody, from tests/bench/song/songs.ts
    "pop-c-92": ("piano", "electric-bass", "flute"), "ballad-eb-72": ("electric-piano", "acoustic-bass", "violin"),
    "rock-em-120": ("electric-guitar", "electric-bass", "alto-sax"), "folk-g-104": ("nylon-guitar", "acoustic-bass", "violin"),
    "soul-fsm-88": ("organ", "electric-bass", "vibraphone"), "jazzy-dm-132": ("electric-piano", "acoustic-bass", "vibraphone"),
    "drive-a-150": ("electric-guitar", "electric-bass", "trumpet"), "slow-bbm-80": ("piano", "acoustic-bass", "flute")}


def piece(id, set, folder, stems, tracks, drums, mix="mix.wav"):
    """`tracks`: [(instrument, notes)]; tracks of one kind and group are one part, as the app writes them."""
    parts = {}
    for instrument, notes in tracks:
        kind = KIND.get(instrument, "lead")
        part = parts.setdefault(kind, {"kind": kind, "groups": [], "notes": []})
        if GROUP[instrument] not in part["groups"]:
            part["groups"].append(GROUP[instrument])
        part["notes"] += [{k: n[k] for k in ("midi", "time", "duration")} for n in notes]
    for part in parts.values():
        part["notes"].sort(key=lambda n: (n["time"], n["midi"]))
    return {"id": id, "set": set, "mix": os.path.join(folder, mix),
            "stems": {s: os.path.join(stems, f"{s}.wav") for s in SOURCES}, "parts": list(parts.values()),
            "drums": [{"drum": "hat" if d["drum"] == "crash" else d["drum"], "time": d["time"],
                       "optional": d.get("optional", False)} for d in drums]}


def pieces():
    out = []
    for song, (keys, bass, melody) in SONGS.items():
        t = json.load(open(f"{SONG_ROOT}/{song}/truth.json"))["tracks"]
        out.append(piece(song, "songs", f"{SONG_ROOT}/{song}", f"{SONG_STEMS}/{song}",
                         [(keys, t["keys"]), (bass, t["bass"]), (melody, t["melody"])], t["drums"]))
    for id in ("maybe", "movin-on", "lighthearted-battle-theme", "overture-2021"):
        path = os.path.join(BAND, id, "truth-parts.json")
        if os.path.exists(path):
            t = json.load(open(path))
            out.append(piece(id, "scores", os.path.realpath(os.path.join(BAND, id)), f"{WORK}/stems/{id}",
                             [("electric-bass" if s["role"] == "bass" else s["instrument"], s["notes"])
                              for s in t["sounds"] if s["role"] != "drums"], t["drums"]))
    for name in ("guitar", "real"):
        path = os.path.join(WORK, name, "pieces.json")
        if os.path.exists(path):
            for p in json.load(open(path)):
                out.append(piece(p["id"], name, os.path.join(WORK, name, p["id"]), f"{WORK}/stems/{p['id']}",
                                 [(t["instrument"], t["notes"]) for t in p["tracks"]], p["drums"]))
    return out


# What each file sent to a model is made of. `rest` is a separated song's own route today (vocals + the app's "other").
FILES = {"bass": ["bass"], "drums": ["drums"], "guitar": ["guitar"], "piano": ["piano"], "lead": ["vocals", "other"],
         "keysplus": ["piano", "other"], "rest": ["vocals", "guitar", "piano", "other"]}
# The files each model hears. MuScriptor's are in `muscriptor` (it is told which instruments are in them).
HEARS = {"kong": ["piano", "keysplus", "rest"], "piano-riley": ["piano"], "guitar-gaps": ["guitar", "rest"],
         "guitar-fl": ["guitar", "rest"], "bass-filo": ["bass"],
         "basic-pitch": ["bass", "guitar", "piano", "lead", "rest", "mix"],
         "dettato": ["bass", "drums", "guitar", "piano", "lead", "rest", "mix"]}


def wavs(p, file):
    return [p["mix"]] if file == "mix" else [p["stems"][s] for s in FILES[file]]


def muscriptor(p):
    """{file: the instruments named}: the whole song, today's takes, and each part to its own stem."""
    g = {part["kind"]: part["groups"] for part in p["parts"]}
    drums = ["drums"] if p["drums"] else []
    plan = {"mix": [x for v in g.values() for x in v] + drums,
            "rest": [x for k, v in g.items() if k != "bass" for x in v], "bass": g.get("bass", []), "drums": drums,
            "guitar": g.get("guitar", []), "piano": g.get("keys", []), "lead": g.get("lead", []),
            "keysplus": g.get("keys", []) + g.get("lead", [])}
    return {f: list(dict.fromkeys(names)) for f, names in plan.items() if names}


if __name__ == "__main__":
    all = pieces()
    json.dump(all, open(os.path.join(WORK, "pieces.json"), "w"))
    os.makedirs(os.path.join(WORK, "jobs"), exist_ok=True)
    ready = [p for p in all if os.path.exists(p["mix"]) and os.path.exists(p["stems"]["other"])]
    for system, files in HEARS.items():
        kinds = {"kong": "keys", "piano-riley": "keys", "guitar-gaps": "guitar", "guitar-fl": "guitar", "bass-filo": "bass"}
        jobs = [{"id": f"{p['id']}__{f}", "wavs": wavs(p, f)} for p in ready for f in files
                if (f != "drums" or p["drums"])
                and (system not in kinds or any(part["kind"] == kinds[system] for part in p["parts"]))]
        json.dump(jobs, open(os.path.join(WORK, "jobs", f"{system}.json"), "w"))
        print(system, len(jobs))
    jobs = [{"id": f"{p['id']}__{f}", "wavs": wavs(p, f), "instruments": names}
            for p in ready for f, names in muscriptor(p).items()]
    json.dump(jobs, open(os.path.join(WORK, "jobs", "muscriptor-medium.json"), "w"))
    print("muscriptor-medium", len(jobs), "|", len(ready), "of", len(all), "pieces ready")
