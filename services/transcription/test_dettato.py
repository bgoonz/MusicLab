"""What goes to which model, and how the answers are joined (dettato_local.py). No model needed.

    python3 services/transcription/test_dettato.py
"""

import importlib.util, pathlib

spec = importlib.util.spec_from_file_location("dettato_local", pathlib.Path(__file__).parent / "dettato_local.py")
d = importlib.util.module_from_spec(spec); spec.loader.exec_module(d)

# A band with a singer: MuScriptor hears the rest for the voice, told of every instrument in it as today.
p = d.plan(["electric_piano", "electric_bass", "voice", "clean_electric_guitar", "drums"])
assert p["today"] == [["electric_bass"], ["electric_piano", "voice", "clean_electric_guitar"], ["drums"]], p
assert p["muscriptor"] == p["today"]
assert p["dettato"] == {"guitar": ["guitar"], "keys": ["piano"], "left": ["rest"]}

# Nobody sings: MuScriptor hears the rest for the beat only, and the voice part joins the leftover sound.
p = d.plan(["electric_piano", "electric_bass"])
assert p["muscriptor"] == [["electric_bass"], [], []], p
assert p["dettato"] == {"keys": ["piano"], "left": ["vocals", "rest"]}

# Nothing for Dettato: today's way whole.
assert d.plan(["electric_bass", "voice", "drums"])["dettato"] == {}

note = lambda instrument, midi=60, time=1.0, duration=0.5: {"midi": midi, "time": time, "duration": duration, "instrument": instrument}
today = {"notes": [note("electric_bass", 40), note("electric_piano", 61), note("voice", 70)], "drums": [1], "beats": [2], "engine": "muscriptor"}
heard = {"keys": [note("piano", 62), note("piano", 63, duration=0.01)],
         "left": [note("electric piano", 64), note("flute", 80), note("acoustic guitar", 50), note("synth bass", 81)]}
kinds = d.plan(["electric_piano", "electric_bass", "voice", "flutes", "violin", "drums"])["kinds"]
got = {(n["midi"], n["instrument"]) for n in d.join(today, heard, kinds)["notes"]}
# Today's bass and voice stay, today's keys go; a keyboard in the leftover sound goes to the keys, anything else to the tune.
assert got == {(40, "electric_bass"), (70, "voice"), (62, "electric_piano"), (64, "electric_piano"), (80, "flutes"),
               (50, "flutes"), (81, "flutes")}, got
assert d.join(today, heard, kinds)["drums"] == [1] and d.join(today, heard, kinds)["beats"] == [2]
# No tune named: what is left over and is no keyboard is dropped.
kinds = d.plan(["electric_piano", "electric_bass"])["kinds"]
assert {n["midi"] for n in d.join(today, heard, kinds)["notes"]} == {40, 70, 62, 64}
# The same key struck again while it still sounds, from two parts: the earlier note ends there.
twice = {"keys": [note("piano", 62, 1.0, 2.0)], "left": [note("electric piano", 62, 2.0, 1.0)]}
assert [(n["time"], n["duration"]) for n in d.join({"notes": []}, twice, kinds)["notes"]] == [(1.0, 1.0), (2.0, 1.0)]
print("dettato ok")
