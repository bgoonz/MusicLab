"""Band songs: MuScriptor (cached runs) beside the 19 Dec models (~/.cache/practice-lab-note-models/out). Same scoring as the 19 Dec report (mir_eval, onset 50 ms,
pitch 50 cents, offsets ignored), plus F1 with offsets (mir_eval default: 20% of the note or 50 ms)."""
import json, os, sys, collections, numpy as np, mir_eval
H = os.path.expanduser
OLD, NEW = H("~/.cache/practice-lab-note-models/out"), H("~/.cache/practice-lab-band-bench")
SONG_ROOT = os.environ.get("BAND_SONGS") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../.cache/listening-bench/song")
SONGS = ["ballad-eb-72","drive-a-150","folk-g-104","jazzy-dm-132","pop-c-92","rock-em-120","slow-bbm-80","soul-fsm-88"]
hz = lambda m: 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)
def prep(notes, fold=False):
    iv = np.array([[n["time"], n["time"] + max(n["duration"], 0.01)] for n in notes])
    p = np.array([n["midi"] for n in notes], float)
    return iv, hz(60 + p % 12 if fold else p)
def f(ref, est, tol=0.05, fold=False, off=None):
    if not ref or not est: return (0, 0, 0)
    ri, rp = prep(ref, fold); ei, ep = prep(est, fold)
    return mir_eval.transcription.precision_recall_f1_overlap(ri, rp, ei, ep, onset_tolerance=tol, pitch_tolerance=50.0, offset_ratio=off)[:3]
def load(model, song, part):
    if model.startswith("muscriptor"):
        p = f"{NEW}/{model}/{song}__{part}.json"
        if not os.path.exists(p): return None
        return [dict(n, drum=n["instrument"] == "drums", bass="bass" in n["instrument"]) for n in json.load(open(p))["notes"]]
    p = f"{OLD}/{model}/{song}/{part}.json"
    if not os.path.exists(p): return None
    return [dict(n, bass=32 <= n.get("program", -1) <= 39 or n.get("program", -1) == 43) for n in json.load(open(p))]
def main():
    models = sys.argv[1:]
    rows = collections.defaultdict(list)
    per = {}
    for m in models:
        for s in SONGS:
            T = json.load(open(f"{SONG_ROOT}/{s}/truth.json"))["tracks"]
            union = T["melody"] + T["bass"] + T["keys"]
            mix = load(m, s, "mix")
            for task, ref, part in [("mix", union, "mix"), ("keys stem", T["keys"], "keys"), ("bass stem", T["bass"], "bass"), ("melody stem", T["melody"], "melody")]:
                est = load(m, s, part)
                if est is None: continue
                est = [n for n in est if not n.get("drum")]
                P, R, F = f(ref, est)
                rows[(task, m)].append(dict(P=P, R=R, F=F, Fo=f(ref, est, fold=True)[2], F100=f(ref, est, tol=0.1)[2], Foff=f(ref, est, off=0.2)[2], ne=len(est), nr=len(ref)))
                if task == "mix": per[(m, s)] = F
            if mix is None: continue
            mix = [n for n in mix if not n.get("drum")]
            labelled = m.startswith("muscriptor") or m == "yourmt3plus"
            if labelled:
                b = [n for n in mix if n["bass"]]; rest = [n for n in mix if not n["bass"]]
                for task, ref, est in [("mix: bass-labelled vs bass", T["bass"], b), ("mix: not bass vs melody+keys", T["melody"] + T["keys"], rest)]:
                    P, R, F = f(ref, est)
                    rows[(task, m)].append(dict(P=P, R=R, F=F, Fo=f(ref, est, fold=True)[2], F100=f(ref, est, tol=0.1)[2], Foff=f(ref, est, off=0.2)[2], ne=len(est), nr=len(ref)))
                fb = json.load(open(f"{OLD}/bass-filo/{s}/dm-bass.json"))
                for task, est in [("hybrid: not-bass notes + FiloBass on the Demucs bass", rest + fb)]:
                    P, R, F = f(union, est)
                    rows[(task, m)].append(dict(P=P, R=R, F=F, Fo=f(union, est, fold=True)[2], F100=f(union, est, tol=0.1)[2], Foff=f(union, est, off=0.2)[2], ne=len(est), nr=len(union)))
    tasks = []
    for (t, m) in rows:
        if t not in tasks: tasks.append(t)
    for t in tasks:
        print(f"\n**{t}**\n\n| model | songs | est/ref notes | P | R | F1 | F1 ignoring octave | F1 at 100 ms | F1 with note ends |\n|---|---|---|---|---|---|---|---|---|")
        for m in models:
            rs = rows.get((t, m))
            if not rs: continue
            a = lambda k: np.mean([r[k] for r in rs])
            print(f"| {m} | {len(rs)} | {sum(r['ne'] for r in rs)}/{sum(r['nr'] for r in rs)} | {a('P'):.2f} | {a('R'):.2f} | {a('F'):.2f} | {a('Fo'):.2f} | {a('F100'):.2f} | {a('Foff'):.2f} |")
    print("\n**Mix F1 per song**\n\n| model | " + " | ".join(s.split('-')[0] for s in SONGS) + " |\n|---|" + "---|" * len(SONGS))
    for m in models:
        if (m, SONGS[0]) in per: print(f"| {m} | " + " | ".join(f"{per[(m, s)]:.2f}" for s in SONGS if (m, s) in per) + " |")
    print("\n**MuScriptor: time, grid, instruments on the mixes**\n")
    for m in models:
        if not m.startswith("muscriptor"): continue
        secs = aud = 0; inst = collections.Counter(); grid = []
        for s in SONGS:
            for part in ["mix", "keys", "bass", "melody"]:
                p = f"{NEW}/{m}/{s}__{part}.json"
                if not os.path.exists(p): continue
                r = json.load(open(p)); secs += r["secs"]; aud += r["audio_secs"]
                if part == "mix":
                    for n in r["notes"]: inst[n["instrument"]] += 1
                    true_bpm = int(s.split("-")[-1]); t = r.get("tempo")
                    grid.append(f"{s.split('-')[0]} {t['bpm']:.0f}/{true_bpm} meter {r.get('meter')} sub {t['beat_subdivision']}" if t else f"{s.split('-')[0]} no grid")
        if aud: print(f"- {m}: {secs / aud * 60:.1f} s per audio minute ({aud / 60:.1f} min). Grid (its bpm/true): {'; '.join(grid)}. Instruments: {dict(inst.most_common())}")

if __name__ == "__main__":
    main()
