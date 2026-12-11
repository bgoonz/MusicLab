#!/usr/bin/env python3
"""Ear Trainer: Interval, Chord Quality, Scale & Mode and Chord Progression Ear Trainers in one tool (template
reduction round 2, Task 3). The survivor is interval-ear.html: its id, saved data and links stay."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from merge_template import build, parts, settings_block, source  # noqa: E402

REV = "5cf8fbb6"  # main before round 2
old = {name: parts(source(name, REV))[0] for name in ["interval-ear", "chord-quality-ear", "scale-ear", "pop-schema-ear"]}
by_key = {name: {s["key"]: s for s in m["settings"]} for name, m in old.items()}
intervals, chords, scales, progressions = (by_key[n] for n in old)


def labelled(setting, label, **more):
    return {**setting, "label": label, **more}


settings = [
    {"key": "hear", "label": "Hear", "type": "select", "default": "intervals",
     "options": [{"value": "intervals", "label": "Intervals"}, {"value": "chords", "label": "Chords"},
                 {"value": "scales", "label": "Scales and modes"},
                 {"value": "progressions", "label": "Chord progressions"}]},
    labelled(intervals["direction"], "Intervals: direction"),
    labelled(intervals["focus"], "Intervals: which"),
    labelled(intervals["sound"], "Intervals: instrument"),
    labelled(chords["types"], "Chords: types"),
    labelled(chords["mode"], "Chords: how to play them", key="chordPlay"),
    labelled(chords["voicing"], "Chords: voicing"),
    labelled(scales["scales"], "Scales: which"),
    labelled(scales["drone"], "Scales: drone on the root"),
    labelled(progressions["set"], "Progressions: genre"),
    labelled(progressions["start"], "Progressions: where the loop starts"),
    labelled(progressions["swaps"], "Progressions: substitutions"),
    labelled(progressions["style"], "Progressions: band"),
    labelled(progressions["bpm"], "Progressions: tempo"),
]

manifest = {
    "id": "interval-ear",
    "version": old["interval-ear"]["version"] + 1,
    "sdkVersion": "0",
    "title": "Ear Trainer",
    "description": "Train your ear four ways: name an interval, a chord's quality, a scale or mode, or a chord progression a band loops. Each keeps your accuracy and asks the ones you miss more often.",
    "category": "Ear training",
    "instructions": "Pick Intervals, Chords, Scales or Progressions at the top. Press Start (Play for Progressions), listen, and name what you hear; keys 1–9 work too, and Replay plays it again. Intervals: start with the perfect ones, going up. Chords: begin with major and minor, broken then block, then add the rest. Scales: begin with major, Dorian and Mixolydian over the drone and listen for the note that changes. Progressions: stay on one genre until you name ten in a row. Each mode keeps its own scores; the ones you miss come up more often.",
    "review": True,
}

settings_for = settings_block({
    "intervals": "{ direction: v.direction, focus: v.focus, sound: v.sound }",
    "chords": "{ types: v.types, mode: v.chordPlay, voicing: v.voicing }",
    "scales": "{ scales: v.scales, drone: v.drone }",
    "progressions": "{ set: v.set, start: v.start, swaps: v.swaps, style: v.style, bpm: v.bpm }",
})

build(
    out="interval-ear",
    rev=REV,
    manifest=manifest,
    settings=settings,
    attr="hear",
    switch_label="Hear",
    legacy="intervals",
    settings_for=settings_for,
    modes=[
        {"name": "intervals", "file": "interval-ear", "label": "Intervals", "globals": {"current": False, "tally": False}},
        {"name": "chords", "file": "chord-quality-ear", "label": "Chords", "globals": {"current": False}},
        {"name": "scales", "file": "scale-ear", "label": "Scales", "globals": {"current": False}},
        # The band plays on the clock: take it off when another mode takes over, or each visit adds one.
        {"name": "progressions", "file": "pop-schema-ear", "label": "Progressions",
         "globals": {"current": False},
         "tail": "    __mode.stop = () => band.remove();"},
    ],
)
print(json.dumps({"settings": len(settings)}))
