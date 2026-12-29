"""Joining the separated parts' notes into one song (score.py joined). A setup says who writes each part; a rule says
what happens when two parts hold the same note (the same pitch starting within 50 ms), which is mostly one
instrument leaking into another's separated part.

Nothing here looks at the true notes except the scoring: the rescue rules use only the separated sound and the notes heard.
"""
import json, os

import numpy as np
import soundfile as sf

from pieces import SOURCES, wavs
from score import DRUMS, PIECES, WORK, OWN, clean, drum_f, f1, heard, load, matched, part_of  # noqa: F401

KINDS = ("bass", "guitar", "keys", "lead", "voice")
OWNFILE = {k: v[0] for k, v in OWN.items()}
_sound, _all = {}, {}


def sound(p, kind):
    """A part's separated sound, mono, and its rate."""
    key = (p["id"], kind)
    if key not in _sound:
        waves = [sf.read(s, dtype="float32", always_2d=True) for s in wavs(p, OWNFILE[kind])]
        _sound[key] = (np.sum([w.mean(axis=1) for w, _ in waves], axis=0), waves[0][1])
    return _sound[key]


def level(p, kind):
    """The part's loudness against all the parts but the drums, in dB (over the whole song)."""
    if p["id"] not in _all:
        _all[p["id"]] = sum(float(np.mean(sf.read(p["stems"][s], dtype="float32", always_2d=True)[0].mean(axis=1) ** 2))
                            for s in SOURCES if s != "drums")
    return 10 * np.log10(max(float(np.mean(sound(p, kind)[0] ** 2)), 1e-12) / max(_all[p["id"]], 1e-12))


def strength(p, kind, n):
    """How loud a note's own pitch and its octave are in a part's sound, just after it starts."""
    x, rate = sound(p, kind)
    a = int(n["time"] * rate)
    seg = x[a:a + int(0.12 * rate)]
    if len(seg) < 256:
        return 0.0
    f = 440.0 * 2 ** ((n["midi"] - 69) / 12)
    t = np.arange(len(seg)) / rate
    win = np.hanning(len(seg))
    return float(sum(abs(np.dot(seg * win, np.exp(-2j * np.pi * h * f * t))) for h in (1, 2)))


def join(p, parts, rule):
    """The parts with doubled notes settled: 'keep' leaves them, 'louder' leaves each only in the part it is louder in."""
    if rule == "keep":
        return parts
    out = {k: list(v) for k, v in parts.items()}
    flat = sorted(((n["midi"], n["time"], k, id(n), n) for k, v in parts.items() for n in v), key=lambda x: x[:2])
    drop = set()
    for a, b in zip(flat, flat[1:]):
        if a[0] == b[0] and a[2] != b[2] and b[1] - a[1] <= 0.05:
            lose = b if strength(p, a[2], a[4]) >= strength(p, b[2], b[4]) else a
            drop.add(lose[3])
    return {k: [n for n in v if id(n) not in drop] for k, v in out.items()}


def dettato_kind(name):
    n = name.lower()
    if "bass" in n and "bassoon" not in n:
        return "bass"
    if "guitar" in n or "banjo" in n or "ukulele" in n:
        return "guitar"
    if any(w in n for w in ("piano", "organ", "harpsichord", "clavinet", "keyboard", "electric piano")):
        return "keys"
    return "lead"


def setup(p, who, rescue=None):
    """{kind: notes} for one piece, or None when a run is missing. `who`: {kind: (system, file)}.
    `rescue`: 'level' takes today's notes for a part whose own stem is nearly silent (under -20 dB of the parts);
    'count' when the specialist finds under half the notes today's way finds."""
    out = {}
    for part in p["parts"]:
        kind = part["kind"]
        if who == "truth":
            out[kind] = [{**n, "velocity": 0.8, "instrument": None} for n in part["notes"]]
            continue
        system, file = who[kind]
        r = load(system, p["id"], file)
        if r is None:
            return None
        if system == "dettato" and file in ("mix", "rest"):
            names = {x["kind"] for x in p["parts"]}
            notes = [n for n in r["notes"] if (dettato_kind(n["instrument"]) if dettato_kind(n["instrument"]) in names else "lead") == kind]
            notes = clean(notes, kind)
        else:
            notes = heard(p, system, file, kind)
        if rescue and kind != "bass":
            today = heard(p, "muscriptor-medium", "rest", kind)
            weak = level(p, kind) < -20 if rescue == "level" else len(notes) < 0.5 * len(today)
            if weak:
                notes = today
        out[kind] = notes
    return out


def drums_of(p, system, file):
    if system == "truth":
        return {"drums": [{"midi": {"kick": 36, "snare": 38, "hat": 42}[d["drum"]], "time": d["time"]} for d in p["drums"]]}
    return load(system, p["id"], file) or {"drums": []}


def grade(p, parts, drums):
    ref = {x["kind"]: x["notes"] for x in p["parts"]}
    all_ref, all_est = sum(ref.values(), []), sum(parts.values(), [])
    row = {"mix": f1(matched(all_ref, all_est), len(all_ref), len(all_est)),
           "ends": f1(matched(all_ref, all_est, True), len(all_ref), len(all_est)),
           "right": f1(sum(matched(ref[k], parts[k]) for k in ref), len(all_ref), len(all_est)),
           "right ends": f1(sum(matched(ref[k], parts[k], True) for k in ref), len(all_ref), len(all_est))}
    for k in ref:
        row[k] = f1(matched(ref[k], parts[k]), len(ref[k]), len(parts[k]))
    if p["drums"] and drums is not None:
        row["drums"] = np.mean(list(drum_f(p, drums["drums"]).values()))
    return row


M, D, T = "muscriptor-medium", "dettato", "tsumugi"
own = lambda **s: {k: (s.get(k, s.get("all")), OWNFILE[k]) for k in KINDS}
LIVE = {"bass": (M, "bass"), "guitar": (M, "rest"), "keys": (M, "rest"), "lead": (M, "rest"), "voice": (M, "rest")}
SETUPS = {  # name: (who writes each part, rescue, doubled notes, drums)
    "The true notes (what the writer alone loses)": ("truth", None, "keep", ("truth", "")),
    "(a) Whole song, MuScriptor": ({k: (M, "mix") for k in KINDS}, None, "keep", (M, "mix")),
    "(b) Live: bass, rest, drums, MuScriptor": (LIVE, None, "keep", (M, "drums")),
    "Whole song, Dettato": ({k: (D, "mix") for k in KINDS}, None, "keep", (D, "mix")),
    "Bass, rest, drums, Dettato": ({**{k: (D, "rest") for k in KINDS}, "bass": (D, "bass")}, None, "keep", (D, "drums")),
    "Each part, MuScriptor": (own(all=M), None, "keep", (M, "drums")),
    "Each part, Dettato": (own(all=D), None, "keep", (D, "drums")),
    "Each part, 19 Dec specialists": (own(bass="bass-filo", guitar="guitar-gaps", keys="kong", lead=M, voice=M), None, "keep", ("app-drums", "drums")),
    "Each part, Tsumugi": (own(all=T), None, "keep", (T, "drums")),
    "Each part, Dettato, louder part wins": (own(all=D), None, "louder", (D, "drums")),
    "Each part, Dettato, rescue by level": (own(all=D), "level", "keep", (D, "drums")),
    "Each part, Dettato, rescue by count": (own(all=D), "count", "keep", (D, "drums")),
    "Each part, Dettato, rescue by count, louder wins": (own(all=D), "count", "louder", (D, "drums")),
}


def report(sets):
    cols = ["mix", "ends", "right", "right ends", "bass", "guitar", "keys", "lead", "voice", "drums"]
    for s in sets:
        ps = [p for p in PIECES if p["set"] == s and len(p["parts"]) > 1]
        if not ps:
            continue
        print(f"\n**{s}** ({len(ps)} pieces)\n\n| Setup | Notes F1 | with ends | Right part | with ends | Bass | Guitar | Keys | Tune | Voice | Drums | Pieces |\n|{'---|' * 12}")
        for name, (who, rescue, rule, (ds, df)) in SETUPS.items():
            rows = []
            for p in ps:
                parts = setup(p, who, rescue)
                if parts is not None:
                    rows.append(grade(p, join(p, parts, rule), drums_of(p, ds, df)))
            if rows:
                cell = lambda c: (lambda v: f"{np.mean(v):.2f}" if v else "—")([r[c] for r in rows if c in r])
                print(f"| {name} | " + " | ".join(cell(c) for c in cols) + f" | {len(rows)} |")


def dump(sets):
    """Each setup's joined notes for score-bench.ts, an instrument at a time as Song Studio gets them:
    <WORK>/joined/<number>/<piece>.json. A model that names no instruments gives a part its first one."""
    names = list(SETUPS)
    for i, (name, (who, rescue, rule, (ds, df))) in enumerate(SETUPS.items()):
        folder = f"{WORK}/joined/{i}"
        os.makedirs(folder, exist_ok=True)
        for p in PIECES:
            parts = setup(p, who, rescue) if p["set"] in sets else None
            if parts is None:
                continue
            instruments = {}
            for kind, notes in join(p, parts, rule).items():
                groups = part_of(p, kind)["groups"]
                for n in notes:
                    id = n["instrument"] if n["instrument"] in groups else groups[0]
                    instruments.setdefault(id, []).append({k: n[k] for k in ("midi", "time", "duration", "velocity")})
            hits = drums_of(p, ds, df)["drums"]
            json.dump({"instruments": [{"id": k, "notes": v} for k, v in instruments.items()],
                       "drums": [{"drum": DRUMS[h["midi"]], "time": h["time"], "strength": 1} for h in hits if h["midi"] in DRUMS]},
                      open(f"{folder}/{p['id']}.json", "w"))
    json.dump(names, open(f"{WORK}/joined/setups.json", "w"))
