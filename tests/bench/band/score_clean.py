"""Scores for MuScriptor runs after one clean-up, applied to every run alike: notes shorter than 30 ms dropped,
and notes above G4 (MIDI 67) dropped from the bass part. On a separated bass part MuScriptor writes a few hundred
zero-length, high notes from what little else is left in it (pop-c-92: 447 beside the 112 true ones); the
clean-up removes them and changes nothing in the whole-song runs.
Usage: python -I score_clean.py <run> ...   (runs in ~/.cache/practice-lab-band-bench; BAND_SONGS as score_band.py)"""
import json, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from score_band import f, SONGS, SONG_ROOT, NEW  # noqa: E402
G = {"piano": "acoustic_piano", "electric-piano": "electric_piano", "electric-guitar": "clean_electric_guitar",
     "nylon-guitar": "acoustic_guitar", "organ": "organ", "electric-bass": "electric_bass",
     "acoustic-bass": "acoustic_bass", "flute": "flutes", "violin": "violin", "alto-sax": "soprano_and_alto_sax",
     "vibraphone": "chromatic_percussion", "trumpet": "trumpet"}
P = {"pop-c-92": ("piano", "electric-bass", "flute"), "ballad-eb-72": ("electric-piano", "acoustic-bass", "violin"),
     "rock-em-120": ("electric-guitar", "electric-bass", "alto-sax"), "folk-g-104": ("nylon-guitar", "acoustic-bass", "violin"),
     "soul-fsm-88": ("organ", "electric-bass", "vibraphone"), "jazzy-dm-132": ("electric-piano", "acoustic-bass", "vibraphone"),
     "drive-a-150": ("electric-guitar", "electric-bass", "trumpet"), "slow-bbm-80": ("piano", "acoustic-bass", "flute")}
def clean(notes, bass_names):
    return [n for n in notes if n["duration"] >= 0.03 and not (n["instrument"] in bass_names and n["midi"] > 67)]
def main(runs):
    print("| run (filtered) | mix F1 | F1 with note ends | keys part | bass part | melody part |")
    print("|---|---|---|---|---|---|")
    for m in runs:
        mix, off, parts = [], [], {"keys": [], "bass": [], "melody": []}
        for s in SONGS:
            r = json.load(open(f"{NEW}/{m}/{s}__mix.json"))
            T = json.load(open(f"{SONG_ROOT}/{s}/truth.json"))["tracks"]
            k, b, mel = (G[x] for x in P[s])
            est = clean([n for n in r["notes"] if n["instrument"] != "drums"], {b})
            union = T["melody"] + T["bass"] + T["keys"]
            mix.append(f(union, est)[2]); off.append(f(union, est, off=0.2)[2])
            for part, g in (("keys", k), ("bass", b), ("melody", mel)):
                parts[part].append(f(T[part], [n for n in est if n["instrument"] == g])[2])
        print(f"| {m} | {np.mean(mix):.2f} | {np.mean(off):.2f} | {np.mean(parts['keys']):.2f} | {np.mean(parts['bass']):.2f} | {np.mean(parts['melody']):.2f} |")


if __name__ == "__main__":
    main(sys.argv[1:])
