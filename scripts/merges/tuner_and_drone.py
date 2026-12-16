#!/usr/bin/env python3
"""Tuner and Drone: Chromatic Tuner and Intonation Drone in one tool (template reduction round 3, Task 2).
The survivor is chromatic-tuner.html: its id, saved data and links stay, and so does the tuner other tools
open in a popup (TunerDialog), which asks for the Tuner mode."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from merge_template import build, parts, settings_block, source  # noqa: E402

REV = "01113582"  # main before round 3
old = {name: parts(source(name, REV))[0] for name in ["chromatic-tuner", "intonation-drone"]}
by_key = {name: {s["key"]: s for s in m["settings"]} for name, m in old.items()}
tuner, drone = (by_key[n] for n in old)


def labelled(setting, label, **more):
    return {**setting, "label": label, **more}


# Shared: the A4 reference (the same setting in both, 415–466 Hz, default 440), so it is set once.
# "hold" means a long-tone timer switch in the Tuner and the long tone's length in the Drone: the Drone's
# becomes droneHold.
settings = [
    {"key": "tool", "label": "Use", "type": "select", "default": "tuner",
     "options": [{"value": "tuner", "label": "Tuner"}, {"value": "drone", "label": "Drone"}]},
    labelled(tuner["reference"], "A4 reference"),
    labelled(tuner["instrument"], "Tuner: instrument"),
    labelled(tuner["tolerance"], "Tuner: in tune within"),
    labelled(tuner["hold"], "Tuner: hold a note (long-tone timer)"),
    labelled(tuner["target"], "Tuner: target note"),
    labelled(tuner["grace"], "Tuner: breaks the hold forgives"),
    labelled(drone["root"], "Drone: note"),
    labelled(drone["octave"], "Drone: octave"),
    labelled(drone["add"], "Drone: add"),
    labelled(drone["hold"], "Drone: long tone", key="droneHold"),
    labelled(drone["pace"], "Drone: long-tone timer (hold, then breathe)"),
    labelled(drone["measure"], "Drone: measure my notes (microphone)"),
    labelled(drone["drone"], "Drone: sound the drone while measuring"),
    labelled(drone["tuning"], "Drone: tuning"),
    labelled(drone["step"], "Drone: move through the keys"),
    labelled(drone["stepEvery"], "Drone: change note every"),
    labelled(drone["transpose"], "Drone: instrument"),
    labelled(drone["names"], "Drone: note names"),
]
assert tuner["reference"]["default"] == drone["reference"]["default"]
assert (tuner["reference"]["min"], tuner["reference"]["max"]) == (drone["reference"]["min"], drone["reference"]["max"])

manifest = {
    "id": "chromatic-tuner",
    "version": old["chromatic-tuner"]["version"] + 1,
    "sdkVersion": "0",
    "title": "Tuner and Drone",
    "description": "Tune any instrument, from guitar to horn in F, and read each note in cents, or play long tones against a steady drone with a fifth, third or chord tuned pure. Time a long tone in tune, or map how sharp or flat and how steady you hold each note.",
    "category": "Technique",
    "permissions": ["microphone"],
    "instructions": "Pick Tuner or Drone at the top. Tuner: press Start listening and play one note; pick your instrument so the tuner locks to the nearest string, or leave it on Chromatic. Green means in tune. Turn on Hold a note to time a long tone and beat your best hold. Drone: start the drone and play long notes against it. When you're slightly out of tune you hear a slow pulsing (beating); adjust until it disappears. Added notes are tuned pure, so match your thirds to the drone. Turn on the long-tone timer to pace long tones, or Measure my notes (with headphones) to see, note by note, whether you sit sharp or flat and how steady you are. The A4 reference is shared; each keeps its own other settings.",
}

settings_for = settings_block({
    "tuner": "{ instrument: v.instrument, reference: v.reference, tolerance: v.tolerance, hold: v.hold, target: v.target, grace: v.grace }",
    "drone": "{ root: v.root, octave: v.octave, add: v.add, hold: v.droneHold, pace: v.pace, measure: v.measure, drone: v.drone, reference: v.reference, tuning: v.tuning, step: v.step, stepEvery: v.stepEvery, transpose: v.transpose, names: v.names }",
})

# Leaving the Drone stops it the way its own Stop does: the drone, the microphone and its animation frame.
STOP_DRONE = "    __mode.stop = () => stop();"
# A fix the merge brings (12 December 2026): Stop, or Measure my notes turned off, while the microphone is
# still opening (on a phone, while it asks) left the microphone on once it opened, with nothing measuring.
MIC_RACE = (
    "      await lab.mic.start();\n      return true;",
    "      await lab.mic.start();\n"
    "      // Stopped, or measuring turned off, while it was opening (the phone asking): close it again.\n"
    "      if (!playing || !measuring()) lab.mic.stop();\n"
    "      return true;",
)

build(
    out="chromatic-tuner",
    rev=REV,
    manifest=manifest,
    settings=settings,
    attr="tool",
    switch_label="Use",
    legacy="tuner",
    settings_for=settings_for,
    # The Tuner is what other pages open by this id (the popup in other tools, the iPhone's Tuner
    # shortcut, the home page's card), so the tool opens on it unless a routine or link names the Drone.
    remember=False,
    modes=[
        {"name": "tuner", "file": "chromatic-tuner", "label": "Tuner", "until": "12 December 2026"},
        {"name": "drone", "file": "intonation-drone", "label": "Drone", "tail": STOP_DRONE,
         "until": "12 December 2026",
         "globals": {"pitches": False, "drones": False, "lastStep": True},
         "swaps": [MIC_RACE]},
    ],
)
print(json.dumps({"settings": len(settings)}))
