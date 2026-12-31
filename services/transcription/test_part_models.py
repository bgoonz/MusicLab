"""Which model hears what, how the answers are joined, and what a failure falls back to (part_models.py). No model needed.

    <python with numpy and soundfile> -I services/transcription/test_part_models.py
"""

import importlib.util, pathlib

import numpy as np

spec = importlib.util.spec_from_file_location("part_models", pathlib.Path(__file__).parent / "part_models.py")
d = importlib.util.module_from_spec(spec); spec.loader.exec_module(d)

# Auto is each part's first choice, so the settings and the table can't disagree.
assert {part: options[0][0] for part, options in d.CHOICES.items()} == d.AUTO
# From here on, an Auto of the tests' own: another choice of Bryan's changes nothing below.
d.AUTO.update(keys="dettato", guitar="dettato", lead="dettato", bass="tsumugi", voice="muscriptor-song", drums="muscriptor")
assert d.parse_choice("keys:transkun,bass:tsumugi") == {"keys": "transkun", "bass": "tsumugi"} and d.parse_choice("") == {}
for bad in ("keys:adtof", "drums", "horn:dettato"):
    try:
        d.parse_choice(bad)
        raise SystemExit(f"{bad} was taken")
    except ValueError:
        pass

BAND = ["electric_piano", "electric_bass", "voice", "clean_electric_guitar", "flutes", "drums"]
by = d.parts_of(BAND)
# Today: as the live service hears it. Auto: MuScriptor's own parts only.
others = ["electric_piano", "voice", "clean_electric_guitar", "flutes"]
today = d.muscriptor_takes(by, dict.fromkeys(by, "muscriptor"))
assert sorted(today[1]) == sorted(others) and today[0] == ["electric_bass"]
assert d.muscriptor_takes(by, d.AUTO) == [[], [], ["drums"]]
assert d.stems_of("lead", by) == ["rest"] and d.stems_of("lead", d.parts_of(["organ", "electric_bass"])) == ["vocals", "rest"]

note = lambda instrument, midi=60, time=1.0, duration=0.5: {"midi": midi, "time": time, "duration": duration, "instrument": instrument}


class Notes:
    """notes.py: a note for every instrument named, whatever is sent."""

    DRUMS = {35: "kick"}
    asked = []

    def transcribe(self, model, wav, instruments, size, takes):
        Notes.asked.append(takes)
        midi = {"electric_bass": 40, "electric_piano": 61, "voice": 70, "clean_electric_guitar": 55, "flutes": 90}
        return {"notes": [note(i, midi[i]) for t in takes for i in t if i != "drums"], "engine": "muscriptor", "onsetDelay": 0,
                "drums": [{"drum": "snare", "time": 1}] if takes[2] else [], "beats": [2]}


FOUND = {("dettato", "keys"): [note("piano", 62), note("piano", 63, duration=0.01)], ("dettato", "guitar"): [note("banjo", 56)],
         ("dettato", "left"): [note("electric piano", 64), note("flute", 80), note("synth bass", 81)],
         ("transkun", "keys"): [note(None, 65)], ("tsumugi", "lead"): [note(None, 82)], ("adtof", "drums"): [note(None, 35), note(None, 99)],
         ("tsumugi", "bass"): [note(None, 41), note(None, 80)], ("tsumugi", "drums"): [note(None, 35)]}


def write(chosen=None, broken=(), song=[0], sung=(71,), **how):
    song[0] += 1  # another song each time, so nothing is remembered

    def run(model, part, samples, rate):
        if model in broken:
            raise RuntimeError("broken")
        return FOUND[model, part]

    s = d.Song(Notes(), None, "medium", run, np.full((22050, 6), song[0] / 1000, np.float32), 22050, BAND, **how)
    s.whole_song_voice = lambda delay: [note("voice", m) for m in sung]
    got = s.write(chosen)
    return {(n["midi"], n["instrument"]) for n in got["notes"]}, got


# Auto: a keyboard in the leftover sound goes to the keys, the rest of it to the tune; the voice from the whole song.
KEYS, GUITAR, TUNE = {(62, "electric_piano"), (64, "electric_piano")}, {(56, "clean_electric_guitar")}, {(80, "flutes"), (81, "flutes")}
have, got = write()
assert have == {(41, "electric_bass"), (71, "voice")} | KEYS | GUITAR | TUNE, have
assert got["beats"] == [2] and got["drums"] == [{"drum": "snare", "time": 1}] and got["fellBack"] == []
assert got["models"]["voice"] == "MuScriptor, whole song"

# Another model for a part changes that part alone; the leftover's keyboard stays with the keys.
have, got = write({"keys": "transkun", "bass": "muscriptor", "drums": "adtof"})
assert have == {(40, "electric_bass"), (71, "voice"), (65, "electric_piano"), (64, "electric_piano")} | GUITAR | TUNE, have
assert got["drums"] == [{"drum": "kick", "time": 1.0, "strength": 1.0}] and Notes.asked[-1] == [["electric_bass"], [], []]
# Another model on the tune hears all of the leftover, so Dettato's notes there would be written twice.
assert write({"lead": "tsumugi"})[0] == {(41, "electric_bass"), (71, "voice"), (62, "electric_piano"), (82, "flutes")} | GUITAR
# MuScriptor for the keys: its own, and none of the leftover's.
assert write({"keys": "muscriptor"})[0] == {(41, "electric_bass"), (71, "voice"), (61, "electric_piano")} | GUITAR | TUNE

# A chosen model that fails: Auto's, and said so. Auto's own failing: MuScriptor.
have, got = write({"keys": "transkun"}, broken=("transkun",))
assert have == {(41, "electric_bass"), (71, "voice")} | KEYS | GUITAR | TUNE and got["fellBack"] == [{"part": "keys", "wanted": "Transkun"}]
have, got = write(broken=("dettato",))
assert have == {(41, "electric_bass"), (71, "voice"), (61, "electric_piano"), (55, "clean_electric_guitar"), (90, "flutes")}, have
assert {f["part"] for f in got["fellBack"]} == {"keys", "guitar", "lead"}

have, got = write(broken=("tsumugi",))
assert (40, "electric_bass") in have and got["fellBack"] == [{"part": "bass", "wanted": "Tsumugi"}]
# Auto's own model for a part may be such a one too: tried next, then MuScriptor.
d.AUTO["drums"] = "tsumugi"
have, got = write({"drums": "adtof"}, broken=("adtof",))
assert got["drums"][0]["drum"] == "kick" and got["models"]["drums"] == "Tsumugi", got
got = write({"drums": "adtof"}, broken=("adtof", "tsumugi"))[1]
assert got["drums"] == [{"drum": "snare", "time": 1}] and [f["wanted"] for f in got["fellBack"] if f["part"] == "drums"] == ["ADTOF", "Tsumugi"]
d.AUTO["drums"] = "muscriptor"
# Dettato chosen where Auto has another, and it fails: Auto's model still writes the part, or MuScriptor after it.
d.AUTO.update(keys="tsumugi", lead="tsumugi")
FOUND["tsumugi", "keys"] = [note(None, 66)]
have, got = write({"keys": "dettato", "lead": "dettato"}, broken=("dettato",))
assert {(66, "electric_piano"), (82, "flutes"), (55, "clean_electric_guitar")} <= have, have
assert got["models"]["keys"] == got["models"]["lead"] == "Tsumugi" and got["models"]["guitar"] == "MuScriptor"
have, got = write({"keys": "dettato"}, broken=("dettato", "tsumugi"))
assert (61, "electric_piano") in have and got["models"]["keys"] == "MuScriptor", have
d.AUTO.update(keys="dettato", lead="dettato")
del FOUND["tsumugi", "keys"]

# On Auto, a voice MuScriptor doesn't hear in the whole song is Dettato's; MuScriptor chosen by the musician stays, silent.
FOUND["dettato", "voice"] = [note("voice", 72)]
have, got = write(sung=())
assert (72, "voice") in have and got["models"]["voice"] == "Dettato" and got["fellBack"] == []
have, got = write({"voice": "muscriptor-song"}, sung=())
assert not any(i == "voice" for _, i in have) and got["models"]["voice"] == "MuScriptor, whole song"
assert write()[1]["models"]["voice"] == "MuScriptor, whole song"

# The service (app.py): nothing of the song kept, and Dettato names no instruments, so the leftover sound isn't filed by them.
before = list(d.Song.kept)
have, got = write(keep=False, names=False)
assert have == {(41, "electric_bass"), (71, "voice"), (62, "electric_piano"), (56, "clean_electric_guitar")}, have
have, got = write(keep=False, names=False, broken=("dettato", "tsumugi"))
assert have == {(40, "electric_bass"), (71, "voice"), (61, "electric_piano"), (55, "clean_electric_guitar"), (90, "flutes")}, have
assert list(d.Song.kept) == before
# What it asks for at once, and what MuScriptor writes meanwhile: `write` then asks MuScriptor for nothing more.
s = d.Song(Notes(), None, "medium", lambda m, p, x, r: FOUND[m, p], np.ones((22050, 6), np.float32), 22050, BAND, keep=False, names=False)
s.whole_song_voice = lambda delay: [note("voice", 71)]
assert {(m, p) for m, p, _ in s.others()} == {("dettato", "keys"), ("dettato", "guitar"), ("dettato", "lead"), ("tsumugi", "bass"), ("dettato", "voice")}
s.meanwhile(); asked = len(Notes.asked); s.began -= 60; got = s.write()
assert len(Notes.asked) == asked and got["secs"] >= 60  # the time it says has that work in it

# The same song again: only the model newly chosen runs.
ran = []
s = lambda: d.Song(Notes(), None, "medium", lambda m, p, x, r: ran.append((m, p)) or FOUND[m, p], np.ones((22050, 6), np.float32), 22050,
                   ["electric_piano", "electric_bass"])
s().write(); s().write({"keys": "transkun"})
assert ran == [("tsumugi", "bass"), ("dettato", "keys"), ("dettato", "left"), ("transkun", "keys")], ran

# Every combination at once: each version is what `write` gives for it, a part that comes out the same is kept once, and a
# model that fails is left out.
OFFERED = d.CHOICES
d.CHOICES = {p: [(m, a) for m, a in o if m != "guitar-fl"] for p, o in d.CHOICES.items() if p in ("keys", "guitar", "bass", "drums")}
def song(broken=()):
    def run(model, part, samples, rate):
        if model in broken:
            raise RuntimeError("broken")
        return FOUND.get((model, part), [note(None, 66)])
    return d.Song(Notes(), None, "medium", run, np.full((22050, 6), 0.5 + len(broken) / 10, np.float32), 22050,
                  ["electric_piano", "electric_bass", "clean_electric_guitar", "drums"])
got = song().every()
assert got["parts"] == ["keys", "guitar", "bass", "drums"] and got["failed"] == [] and len(got["versions"]) == 4 * 3 * 2 * 3
for key, which in got["versions"].items():
    one = song().write(dict(zip(got["parts"], key.split("|"))))
    mine = [n for p, i in zip(got["parts"], which) if p != "drums" for n in got["writings"][p][i]]
    order = lambda n: (n["time"], n["midi"], n["instrument"])
    assert sorted(mine, key=order) == sorted(one["notes"], key=order) and got["writings"]["drums"][which[3]] == one["drums"], key
assert {p: len(w) for p, w in got["writings"].items()} == {"keys": 4, "guitar": 3, "bass": 2, "drums": 2}, got["writings"]
got = song(broken=("transkun",)).every()
assert got["failed"] == [{"part": "keys", "model": "transkun"}] and len(got["versions"]) == 3 * 3 * 2 * 3
d.CHOICES = OFFERED

# The ones worth hearing: a model the others agree with beats one that measured better, one part changes at a time, and
# a version with a silent part, or one that sounds like another, isn't among them.
hit = lambda drum, time: {"drum": drum, "time": time, "strength": 1.0}
say = lambda *midi: [note("electric_piano", m) for m in midi]
one = {"parts": ["keys", "drums"], "failed": [],
       "writings": {"keys": [say(60, 64), say(61, 65), say(61, 65, 68), []], "drums": [[hit("kick", 1)], [hit("kick", 1.01), hit("hat", 2)]]},
       "versions": {f"{k}|{m}": [i, j] for i, k in enumerate(("dettato", "transkun", "tsumugi", "muscriptor"))
                    for m, j in (("muscriptor", 0), ("adtof", 0), ("tsumugi", 1))}}
ten = d.best(one)
assert ten[0] == "transkun|muscriptor" and len(ten) == 6 and not any(k.startswith("muscriptor|") for k in ten), ten
assert all(sum(a != b for a, b in zip(k.split("|"), ten[0].split("|"))) == 1 for k in ten[1:4]) and d.best(one, 3) == ten[:3], ten
assert abs(d.agree(say(60, 64), say(60, 65)) - 0.5) < 1e-9 and d.agree([], []) == 0 and d.agree(say(60), []) == 0
assert d.agree([hit("kick", 1)], [hit("kick", 1.04), hit("hat", 2)]) == 0.5
a = [note("piano")]
assert d.same(a, [note("piano", time=1.005)]) and not d.same(a, [note("piano", time=1.05)]) and not d.same(a, [note("piano", 61)]) and not d.same(a, [])

# The same key struck again while it still sounds, from two parts: the earlier note ends there.
twice = {"keys": [note("piano", 62, 1.0, 2.0)], "left": [note("electric piano", 62, 2.0, 1.0)]}
got = d.join({"notes": [], "drums": []}, {"keys": "dettato"}, twice, d.parts_of(["electric_piano"]))
assert [(n["time"], n["duration"]) for n in got["notes"]] == [(1.0, 1.0), (2.0, 1.0)]
print("part models ok")
