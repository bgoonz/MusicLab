"""Does picking ten versions keep the good ones? part_models.best (services/transcription) on the bench songs, whose
notes are known (README.md, Picking ten). No model runs: it reads the answers run_models.py kept.

  <env python> -I pick.py

A song's own result is left out of what its models "measured". A version's score is the mean of its parts' F1.
"""
import itertools, os, sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, f"{HERE}/../../../services/transcription"]
import numpy as np
import part_models as pm
import score as S

M = "muscriptor-medium"
FILES = {"keys": "piano", "guitar": "guitar", "lead": "lead", "bass": "bass", "voice": "voice", "drums": "drums"}


def answer(p, part, model):
    """What a model offered on the page wrote for a part of a bench song, and its F1."""
    system, file = {pm.MUSCRIPTOR: (M, part if part in ("bass", "drums") else "rest"), pm.WHOLE: (M, "mix")}.get(model, (model, FILES[part]))
    if part == "drums":
        r = S.load(system, p["id"], file)
        hits = [{"drum": S.DRUMS[h["midi"]], "time": h["time"]} for h in r["drums"] if h["midi"] in S.DRUMS]
        return sorted(hits, key=lambda h: h["time"]), float(np.mean(list(S.drum_f(p, r["drums"]).values())))
    notes = S.heard(p, system, file, part)
    return notes, S.note_f(S.part_of(p, part)["notes"], notes)


def main():
    songs = {}
    for p in S.PIECES:
        if p["set"] in ("real", "songs", "scores", "guitar"):
            parts = [part for part in pm.CHOICES if (p["drums"] if part == "drums" else S.part_of(p, part))]
            songs[p["id"]] = p["set"], {part: {m: answer(p, part, m) for m, _ in pm.CHOICES[part]} for part in parts}
    print("| Songs | | Auto | First of ten | Best of ten | Best parts of the ten, joined | Best of all | Furthest off, joined |\n|---|---|---|---|---|---|---|---|")
    for name, sets in (("Real", ["real"]), ("Rendered and scores", ["songs", "scores"]), ("GuitarSet", ["guitar"])):
        rows = []
        for id, (of, parts) in songs.items():
            if of not in sets:
                continue
            for part in pm.MEASURED:
                pm.MEASURED[part] = {m: float(np.mean([s[part][m][1] for i, (o, s) in songs.items() if o == "real" and i != id and part in s]))
                                     for m, _ in pm.CHOICES[part]}
            models = {part: list(got) for part, got in parts.items()}
            every = {"parts": list(parts), "writings": {part: [notes for notes, _ in got.values()] for part, got in parts.items()},
                     "versions": {"|".join(ms): [models[part].index(m) for part, m in zip(parts, ms)] for ms in itertools.product(*models.values())}}
            f = lambda ms: np.mean([parts[part][m][1] for part, m in zip(parts, ms)])
            ten = [key.split("|") for key in pm.best(every)]
            most = lambda part, ms: max(ms, key=lambda m: parts[part][m][1])
            joined = f([most(part, {v[i] for v in ten}) for i, part in enumerate(parts)])
            top = f([most(part, models[part]) for part in parts])
            rows.append((f([pm.AUTO[part] for part in parts]), f(ten[0]), max(map(f, ten)), joined, top, top - joined))
        a = np.array(rows)
        print(f"| {name} | {len(a)} | " + " | ".join(f"{x:.3f}" for x in [*a[:, :5].mean(0), a[:, 5].max()]) + " |")


if __name__ == "__main__":
    main()
