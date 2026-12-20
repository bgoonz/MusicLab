"""Whole mix and per-part scores for MuScriptor runs, with and without the instruments named.
Part = the notes it labelled with the song's true instrument group for that part, against that track's truth."""
import json, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from score_band import f, SONGS, SONG_ROOT, NEW  # noqa
G = {"piano": "acoustic_piano", "electric-piano": "electric_piano", "electric-guitar": "clean_electric_guitar",
     "nylon-guitar": "acoustic_guitar", "organ": "organ", "electric-bass": "electric_bass",
     "acoustic-bass": "acoustic_bass", "flute": "flutes", "violin": "violin", "alto-sax": "soprano_and_alto_sax",
     "vibraphone": "chromatic_percussion", "trumpet": "trumpet"}
P = {"pop-c-92": ("piano", "electric-bass", "flute"), "ballad-eb-72": ("electric-piano", "acoustic-bass", "violin"),
     "rock-em-120": ("electric-guitar", "electric-bass", "alto-sax"), "folk-g-104": ("nylon-guitar", "acoustic-bass", "violin"),
     "soul-fsm-88": ("organ", "electric-bass", "vibraphone"), "jazzy-dm-132": ("electric-piano", "acoustic-bass", "vibraphone"),
     "drive-a-150": ("electric-guitar", "electric-bass", "trumpet"), "slow-bbm-80": ("piano", "acoustic-bass", "flute")}
print("| run | mix F1 | mix P / R | F1 with note ends | keys part | bass part | melody part | notes in no true part | s per audio min |")
print("|---|---|---|---|---|---|---|---|---|")
for m in sys.argv[1:]:
    mix, parts, stray, secs, aud, foff, pr = [], {"keys": [], "bass": [], "melody": []}, [], 0, 0, [], []
    for s in SONGS:
        p = f"{NEW}/{m}/{s}__mix.json"
        if not os.path.exists(p): continue
        r = json.load(open(p)); secs += r["secs"]; aud += r["audio_secs"]
        T = json.load(open(f"{SONG_ROOT}/{s}/truth.json"))["tracks"]
        est = [n for n in r["notes"] if n["instrument"] != "drums"]
        union = T["melody"] + T["bass"] + T["keys"]
        a = f(union, est); mix.append(a[2]); pr.append(a[:2]); foff.append(f(union, est, off=0.2)[2])
        k, b, mel = (G[x] for x in P[s])
        for part, g in (("keys", k), ("bass", b), ("melody", mel)):
            parts[part].append(f(T[part], [n for n in est if n["instrument"] == g])[2])
        stray.append(sum(n["instrument"] not in (k, b, mel) for n in est) / max(1, len(est)))
    if not mix: continue
    mP, mR = np.mean([x[0] for x in pr]), np.mean([x[1] for x in pr])
    print(f"| {m} ({len(mix)}) | {np.mean(mix):.2f} | {mP:.2f} / {mR:.2f} | {np.mean(foff):.2f} | {np.mean(parts['keys']):.2f} | {np.mean(parts['bass']):.2f} | {np.mean(parts['melody']):.2f} | {np.mean(stray):.0%} | {secs / aud * 60:.1f} |")
