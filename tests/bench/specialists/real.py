"""The downloaded real recordings as test pieces (light work: cutting files): <env python> -I real.py [rwc|mdb|vocadito ...]

- real: 11 songs of RWC Popular with a live guitar, bass and kit and a singer; seconds 60 to 135 of each (one rule for
  all, chosen before any result). Truth: the 2026 re-aligned MIDI, every track.
- kits: MDB Drums' 23 full mixes; truth: drum hits only.
- voices: vocadito's 40 solo voices; truth: the first annotator's notes. Nothing to separate.
Writes <WORK>/<set>/pieces.json and the cut audio.
"""
import csv, io, json, os, re, sys, zipfile

import numpy as np
import pretty_midi
import soundfile as sf

WORK = os.environ.get("SPECIALISTS") or os.path.expanduser("~/Developer/Music Tool/scratch/split-specialists")
DL = f"{WORK}/dl"
FROM, TO = 60.0, 135.0
# RWC writes these singers an octave above what they sing (the usual way for a man's voice on a treble staff). Checked
# against the pitch of the separated voice (librosa's pyin, no note model): in ten songs the median is 12 or 13 semitones
# below the written note, in RWC_P037 none.
SUNG_AN_OCTAVE_LOWER = {f"RWC_P{n}" for n in ("009", "034", "035", "045", "047", "051", "055", "063", "095", "098")}
HIT = {35: "kick", 36: "kick", 38: "snare", 40: "snare", 42: "hat", 46: "hat"}
MAYBE = {37: "snare", 39: "snare", 44: "hat", 49: "hat", 51: "hat", 52: "hat", 53: "hat", 55: "hat", 57: "hat", 59: "hat"}


def part(program, name):
    """(kind, MuScriptor's group) for a General MIDI program; None for a sound effect."""
    if re.match(r"(melo|vocal)", name, re.I):
        return "voice", "voice"
    table = [(1, "keys", "acoustic_piano"), (2, "keys", "electric_piano"), (3, "keys", "acoustic_piano"),
             (6, "keys", "electric_piano"), (8, "keys", "acoustic_piano"), (15, "lead", "chromatic_percussion"),
             (16, "lead", "chromatic_percussion"), (24, "keys", "organ"), (26, "guitar", "acoustic_guitar"),
             (29, "guitar", "clean_electric_guitar"), (32, "guitar", "distorted_electric_guitar"),
             (33, "bass", "acoustic_bass"), (40, "bass", "electric_bass"), (50, "lead", "string_ensemble"),
             (52, "lead", "synth_strings"), (55, "voice", "voice"), (56, "lead", "orchestra_hit"),
             (57, "lead", "trumpet"), (61, "lead", "french_horn"), (64, "lead", "brass_section"),
             (66, "lead", "soprano_and_alto_sax"), (67, "lead", "tenor_sax"), (68, "lead", "baritone_sax"),
             (72, "lead", "clarinet"), (80, "lead", "flutes"), (88, "lead", "synth_lead"), (104, "lead", "synth_pad")]
    return next(((kind, group) for below, kind, group in table if program < below), None)


def save(set, pieces):
    json.dump(pieces, open(f"{WORK}/{set}/pieces.json", "w"))
    print(set, len(pieces))


def rwc():
    out = []
    for f in sorted(os.listdir(f"{DL}/rwc")):
        if not f.endswith(".wav"):
            continue
        id = f[:-4]
        folder = f"{WORK}/real/{id}"
        os.makedirs(folder, exist_ok=True)
        rate = sf.info(f"{DL}/rwc/{f}").samplerate
        if not os.path.exists(f"{folder}/mix.wav"):
            x, _ = sf.read(f"{DL}/rwc/{f}", start=int(FROM * rate), stop=int(TO * rate), dtype="float32", always_2d=True)
            sf.write(f"{folder}/mix.wav", x, rate, subtype="PCM_16")
        tracks, drums = [], []
        for i in pretty_midi.PrettyMIDI(f"{DL}/rwc-annotations/{id}.mid").instruments:
            notes = [n for n in i.notes if FROM <= n.start < TO - 0.1]
            if i.is_drum:
                for n in notes:
                    d = HIT.get(n.pitch) or MAYBE.get(n.pitch)
                    if d:
                        drums.append({"drum": d, "time": n.start - FROM, "optional": n.pitch not in HIT})
            elif notes and (p := part(i.program, i.name.strip())):
                down = 12 if p[0] == "voice" and id in SUNG_AN_OCTAVE_LOWER else 0
                tracks.append({"kind": p[0], "group": p[1], "notes": [
                    {"midi": n.pitch - down, "time": n.start - FROM, "duration": min(n.end, TO) - n.start} for n in notes]})
        out.append({"id": id, "tracks": tracks, "drums": sorted(drums, key=lambda d: d["time"])})
    save("real", out)


def mdb():
    out = []
    names = {"KD": ("kick", False), "SD": ("snare", False), "HH": ("hat", False), "CY": ("hat", True)}
    for f in sorted(os.listdir(f"{DL}/mdb")):
        if f.endswith("_class.txt"):
            name = f[: -len("_class.txt")]
            os.makedirs(f"{WORK}/kits/{name}", exist_ok=True)
            x, rate = sf.read(f"{DL}/mdb/{name}_MIX.wav", dtype="float32", always_2d=True)
            sf.write(f"{WORK}/kits/{name}/mix.wav", x, rate, subtype="PCM_16")
            hits = [line.split() for line in open(f"{DL}/mdb/{f}") if line.strip()]
            out.append({"id": name, "tracks": [], "drums": [
                {"drum": names[c][0], "time": float(t), "optional": names[c][1]} for t, c in hits if c in names]})
    save("kits", out)


def vocadito():
    out = []
    z = zipfile.ZipFile(f"{DL}/vocadito/vocadito.zip")
    for name in sorted(z.namelist()):
        m = re.search(r"(?<!\._)(vocadito_\d+)_notesA1\.csv$", name)
        if not m or "MACOSX" in name:
            continue
        wav = next(n for n in z.namelist() if n.endswith(f"/{m.group(1)}.wav") and "MACOSX" not in n)
        x, rate = sf.read(io.BytesIO(z.read(wav)), dtype="float32", always_2d=True)
        os.makedirs(f"{WORK}/voices/{m.group(1)}", exist_ok=True)
        sf.write(f"{WORK}/voices/{m.group(1)}/mix.wav", x, rate, subtype="PCM_16")
        rows = [list(map(float, r[:3])) for r in csv.reader(io.StringIO(z.read(name).decode())) if len(r) >= 3]
        out.append({"id": m.group(1), "tracks": [{"kind": "voice", "group": "voice", "notes": [
            {"midi": 69 + 12 * float(np.log2(hz / 440)), "time": t, "duration": d} for t, hz, d in rows]}], "drums": []})
    save("voices", out)


for make in [m for m in (rwc, mdb, vocadito) if not sys.argv[1:] or m.__name__ in sys.argv[1:]]:
    try:
        make()
    except FileNotFoundError as e:
        print(make.__name__, "not downloaded yet:", e.filename)
