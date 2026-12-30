"""Scores for the split-specialists experiment (README.md).

  <env python> -I score.py parts   [set...]   each model on its own separated part
  <env python> -I score.py joined  [set...]   the parts joined into a song, against the whole song and today's way
  <env python> -I score.py compare [set...]   each joined setup less today's way, with how far it could move
  <env python> -I score.py dump    [set...]   the joined notes as files, for score-bench.ts
  <env python> -I score.py timing  [set...]   each model's usual onset error, and seconds per minute of audio
  "loose" among the sets: starts within 100 ms, for the real songs, whose truth was lined up by machine

Note F1 as the band bench has it (mir_eval: start within 50 ms, pitch within 50 cents), mean over pieces. "Ends" adds
mir_eval's rule for note ends. "Right part" counts a note only in the part it belongs to: F1 over all parts' matches
together. Every run gets the service's clean-up (notes under 30 ms, and above G4 in a bass part, left out).
"""
import json, os, sys
from collections import defaultdict

import mir_eval
import numpy as np

WORK = os.environ.get("SPECIALISTS") or os.path.expanduser("~/Developer/Music Tool/scratch/split-specialists")
SETS = ["real", "songs", "scores", "guitar", "kits", "voices"]
TOLERANCE = 0.1 if "loose" in sys.argv else 0.05
DRUMS = {35: "kick", 36: "kick", 37: "snare", 38: "snare", 39: "snare", 40: "snare",
         42: "hat", 44: "hat", 46: "hat", 51: "hat", 59: "hat", 49: "hat", 57: "hat", 53: "hat"}
PIECES = json.load(open(f"{WORK}/pieces.json"))
_cache = {}


def load(system, piece, file):
    path = f"{WORK}/out/{system}/{piece}__{file}.json"
    if path not in _cache:
        _cache[path] = json.load(open(path)) if os.path.exists(path) else None
    return _cache[path]


def arrays(notes):
    iv = np.array([[n["time"], n["time"] + max(n["duration"], 0.01)] for n in notes])
    return iv, 440.0 * 2 ** ((np.array([n["midi"] for n in notes], float) - 69) / 12)


def matched(ref, est, ends=False):
    if not ref or not est:
        return 0
    (ri, rp), (ei, ep) = arrays(ref), arrays(est)
    return len(mir_eval.transcription.match_notes(ri, rp, ei, ep, onset_tolerance=TOLERANCE, pitch_tolerance=50.0,
                                                  offset_ratio=0.2 if ends else None))


def f1(hit, ref, est):
    return 2 * hit / (ref + est) if ref + est else 1.0


def note_f(ref, est, ends=False):
    return f1(matched(ref, est, ends), len(ref), len(est))


def clean(notes, kind=None):
    return [n for n in notes if n["duration"] >= 0.03 and not (kind == "bass" and n["midi"] > 67)]


def part_of(p, kind):
    return next((x for x in p["parts"] if x["kind"] == kind), None)


def labelled(p, system, file, kind):
    """A run that names instruments: its notes for one part."""
    r = load(system, p["id"], file)
    groups = part_of(p, kind)["groups"]
    return None if r is None else [n for n in r["notes"] if n["instrument"] in groups]


def heard(p, system, file, kind):
    r = load(system, p["id"], file)
    if r is None:
        return None
    if system.startswith("muscriptor") and file in ("mix", "rest"):
        return clean(labelled(p, system, file, kind), kind)
    return clean(r["notes"], kind)


OWN = {"bass": ["bass"], "guitar": ["guitar"], "keys": ["piano"], "lead": ["lead"], "voice": ["voice"]}


def drum_f(p, hits):
    """Kick, snare and hi-hat F1, hits within 50 ms; a ride, a clap or a pedal hat may be written and need not."""
    out = {}
    for drum in ("kick", "snare", "hat"):
        ref = np.array(sorted(d["time"] for d in p["drums"] if d["drum"] == drum and not d["optional"]))
        free = np.array(sorted(d["time"] for d in p["drums"] if d["drum"] == drum and d["optional"]))
        est = np.array(sorted(h["time"] for h in hits if DRUMS.get(h["midi"]) == drum))
        if not len(ref):
            continue
        pairs = mir_eval.util.match_events(ref, est, TOLERANCE) if len(est) else []
        used = {j for _, j in pairs}
        extra = sum(1 for j, t in enumerate(est) if j not in used and not (len(free) and np.min(np.abs(free - t)) <= TOLERANCE))
        out[drum] = f1(len(pairs), len(ref), len(pairs) + extra)
    return out


def parts(sets):
    systems = sorted(os.listdir(f"{WORK}/out"))
    for s in sets:
        ps = [p for p in PIECES if p["set"] == s]
        for kind in ("bass", "guitar", "keys", "lead", "voice"):
            rows = []
            mine = [p for p in ps if part_of(p, kind)]
            for system in systems:
                for file in ("bass", "guitar", "piano", "lead", "voice", "rest", "mix"):
                    named = system.startswith("muscriptor")
                    if file not in OWN[kind] and not (named and file in ("mix", "rest")):
                        continue
                    got = [(part_of(p, kind)["notes"], heard(p, system, file, kind)) for p in mine]
                    got = [(r, e) for r, e in got if e is not None]
                    if got:
                        fs = [note_f(r, e) for r, e in got]
                        rows.append((np.mean(fs), np.mean([note_f(r, e, True) for r, e in got]), system, file, len(got), fs))
            if rows:
                print(f"\n**{s}: {kind}** ({len(mine)} pieces)\n\n| Model | Hears | F1 | Ends | Pieces | Lowest |\n|---|---|---|---|---|---|")
                for f, e, system, file, n, fs in sorted(rows, key=lambda r: -r[0]):
                    print(f"| {system} | {file} | {f:.2f} | {e:.2f} | {n} | {min(fs):.2f} |")
        rows = []
        for system in systems:
            for file in ("drums", "mix"):
                got = [drum_f(p, r["drums"]) for p in ps if p["drums"] and (r := load(system, p["id"], file)) and r["drums"]]
                if got:
                    m = {d: np.mean([g[d] for g in got if d in g]) for d in ("kick", "snare", "hat")}
                    rows.append((np.mean(list(m.values())), system, file, m, len(got)))
        if rows:
            print(f"\n**{s}: drums**\n\n| Model | Hears | Mean | Kick | Snare | Hat | Pieces |\n|---|---|---|---|---|---|---|")
            for f, system, file, m, n in sorted(rows, key=lambda r: -r[0]):
                print(f"| {system} | {file} | {f:.2f} | {m['kick']:.2f} | {m['snare']:.2f} | {m['hat']:.2f} | {n} |")


def timing(sets):
    print("| Model | Median onset error (ms) | Seconds per audio minute |\n|---|---|---|")
    for system in sorted(os.listdir(f"{WORK}/out")):
        errors, secs, audio = [], 0, 0
        for p in PIECES:
            if p["set"] not in sets:
                continue
            for part in p["parts"]:
                file = OWN[part["kind"]][0]
                r = load(system, p["id"], file)
                if not r or not r["notes"]:
                    continue
                secs, audio = secs + r["secs"], audio + r["audio_secs"]
                (ri, rp), (ei, ep) = arrays(part["notes"]), arrays(r["notes"])
                errors += [ei[j, 0] - ri[i, 0] for i, j in mir_eval.transcription.match_notes(
                    ri, rp, ei, ep, onset_tolerance=0.1, pitch_tolerance=50.0, offset_ratio=None)]
        if errors:
            print(f"| {system} | {1000 * np.median(errors):+.0f} | {60 * secs / audio:.1f} |")


if __name__ == "__main__":
    what, sets = sys.argv[1], [a for a in sys.argv[2:] if a != "loose"] or SETS
    if what in ("joined", "dump", "compare"):
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import join
        {"joined": join.report, "dump": join.dump, "compare": join.compare}[what](sets)
    else:
        {"parts": parts, "timing": timing}[what](sets)
