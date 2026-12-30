"""The test pieces of the split-specialists experiment (README.md) and the job lists for them.

    <env python> -I pieces.py            writes <WORK>/pieces.json and <WORK>/jobs/<system>.json

A piece: {"id", "set", "mix", "stems": {six BS-RoFormer parts}, "parts": [{"kind", "groups", "notes"}], "drums"}.
`kind` is the specialist a part goes to (guitar, keys, bass, voice, lead: every other instrument); `groups` are MuScriptor's
names for its instruments, as a musician would name them. Sets: songs (the 8 synthetic band songs of
../song), scores (the 4 whole band scores of ../roundtrip, more parts, other sounds), guitar (real guitar
recordings with a rendered bass and drums, real-guitar.ts), and real.py's real recordings: real (whole bands with a
singer), kits (drums only) and voices (one singer alone).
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


def once(notes):
    """In time order, a note two tracks play together (a doubled guitar) once: nobody could hear it as two."""
    out = []
    for n in sorted(notes, key=lambda n: (n["time"], n["midi"])):
        twin = next((m for m in reversed(out[-24:]) if m["midi"] == n["midi"] and n["time"] - m["time"] <= 0.03), None)
        if twin:
            twin["duration"] = max(twin["duration"], n["duration"])
        else:
            out.append(n)
    return out


def named(instrument, notes):
    return KIND.get(instrument, "lead"), GROUP[instrument], notes


def piece(id, set, folder, stems, tracks, drums, mix="mix.wav"):
    """`tracks`: [(kind, MuScriptor group, notes)]; tracks of one kind are one part. `sings`: a voice has its own part."""
    parts = {}
    for kind, group, notes in tracks:
        part = parts.setdefault(kind, {"kind": kind, "groups": [], "notes": []})
        if group not in part["groups"]:
            part["groups"].append(group)
        part["notes"] += [{k: n[k] for k in ("midi", "time", "duration")} for n in notes]
    for part in parts.values():
        part["notes"] = once(part["notes"])
    return {"id": id, "set": set, "sings": "voice" in parts, "mix": os.path.join(folder, mix),
            "stems": {s: os.path.join(stems, f"{s}.wav") for s in SOURCES}, "parts": list(parts.values()),
            "drums": [{"drum": "hat" if d["drum"] == "crash" else d["drum"], "time": d["time"],
                       "optional": d.get("optional", False)} for d in drums]}


def pieces():
    out = []
    for song, (keys, bass, melody) in SONGS.items():
        t = json.load(open(f"{SONG_ROOT}/{song}/truth.json"))["tracks"]
        out.append(piece(song, "songs", f"{SONG_ROOT}/{song}", f"{SONG_STEMS}/{song}",
                         [named(keys, t["keys"]), named(bass, t["bass"]), named(melody, t["melody"])], t["drums"]))
    for id in ("maybe", "movin-on", "lighthearted-battle-theme", "overture-2021"):
        path = os.path.join(BAND, id, "truth-parts.json")
        if os.path.exists(path):
            t = json.load(open(path))
            out.append(piece(id, "scores", os.path.realpath(os.path.join(BAND, id)), f"{WORK}/stems/{id}",
                             [named("electric-bass" if s["role"] == "bass" else s["instrument"], s["notes"])
                              for s in t["sounds"] if s["role"] != "drums"], t["drums"]))
    for name in ("guitar", "real", "kits", "voices"):
        path = os.path.join(WORK, name, "pieces.json")
        if os.path.exists(path):
            for p in json.load(open(path)):
                tracks = [named(t["instrument"], t["notes"]) if "instrument" in t else (t["kind"], t["group"], t["notes"])
                          for t in p["tracks"]]
                out.append(piece(p["id"], name, os.path.join(WORK, name, p["id"]), f"{WORK}/stems/{p['id']}",
                                 tracks, p["drums"]))
    return out


# What each file sent to a model is made of. `rest` is a separated song's own route today (vocals + the app's "other").
FILES = {"bass": ["bass"], "drums": ["drums"], "guitar": ["guitar"], "piano": ["piano"], "voice": ["vocals"],
         "rest": ["vocals", "guitar", "piano", "other"]}
# The files each model hears, and the kind of part that makes them worth hearing. MuScriptor's are in `muscriptor`.
OWN = {"bass": "bass", "guitar": "guitar", "keys": "piano", "lead": "lead", "voice": "voice"}
HEARS = {"kong": ["piano"], "transkun": ["piano"], "guitar-gaps": ["guitar"], "guitar-fl": ["guitar"],
         "bass-filo": ["bass"], "adtof": ["drums"], "tsumugi": ["bass", "guitar", "piano", "lead", "voice", "drums"],
         "basic-pitch": ["bass", "guitar", "piano", "lead", "voice"],
         "dettato": ["bass", "guitar", "piano", "lead", "voice", "drums", "rest", "mix"]}


def wavs(p, file):
    if file == "mix" or p["set"] == "voices":
        return [p["mix"]]
    # The tune instruments are in what is left; with nobody singing, whatever fell into the voice part goes with them.
    names = (["other"] if p["sings"] else ["vocals", "other"]) if file == "lead" else FILES[file]
    return [p["stems"][s] for s in names]


def files(p):
    """The files this piece has something in: a part's own for each kind, and the shared ones."""
    kinds = [part["kind"] for part in p["parts"]]
    own = [OWN[k] for k in kinds]
    return own + (["drums"] if p["drums"] else []) + (["rest", "mix"] if len(kinds) > 1 else [])


def muscriptor(p):
    """{file: the instruments named}: the whole song, today's takes, and each part to its own stem."""
    g = {part["kind"]: part["groups"] for part in p["parts"]}
    drums = ["drums"] if p["drums"] else []
    plan = {OWN[k]: names for k, names in g.items()}
    if len(g) > 1:
        plan["mix"] = [x for v in g.values() for x in v] + drums
        plan["rest"] = [x for k, v in g.items() if k != "bass" for x in v]
    if drums:
        plan["drums"] = drums
    return {f: list(dict.fromkeys(names)) for f, names in plan.items()}


if __name__ == "__main__":
    all = pieces()
    json.dump(all, open(os.path.join(WORK, "pieces.json"), "w"))
    os.makedirs(os.path.join(WORK, "jobs"), exist_ok=True)
    # The real recordings first: they decide.
    all.sort(key=lambda p: ["real", "songs", "scores", "kits", "voices", "guitar"].index(p["set"]))
    ready = [p for p in all if os.path.exists(p["mix"]) and (p["set"] == "voices" or os.path.exists(p["stems"]["other"]))]
    for system, hears in HEARS.items():
        jobs = [{"id": f"{p['id']}__{f}", "set": p["set"], "wavs": wavs(p, f)} for p in ready for f in files(p) if f in hears]
        json.dump(jobs, open(os.path.join(WORK, "jobs", f"{system}.json"), "w"))
        print(system, len(jobs))
    jobs = [{"id": f"{p['id']}__{f}", "set": p["set"], "wavs": wavs(p, f), "instruments": names}
            for p in ready for f, names in muscriptor(p).items()]
    json.dump(jobs, open(os.path.join(WORK, "jobs", "muscriptor-medium.json"), "w"))
    print("muscriptor-medium", len(jobs), "|", len(ready), "of", len(all), "pieces ready")
