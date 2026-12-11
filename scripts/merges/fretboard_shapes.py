#!/usr/bin/env python3
"""Fretboard Shapes with Fretboard Finder as a second mode (template reduction round 2, Task 4)."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from merge_template import build, parts, settings_block, source  # noqa: E402

REV = "5cf8fbb6"  # main before round 2
shapes_manifest, *_ = parts(source("fretboard-shapes", REV))
finder_manifest, *_ = parts(source("fretboard-finder", REV))
shapes = {s["key"]: s for s in shapes_manifest["settings"]}
finder = {s["key"]: s for s in finder_manifest["settings"]}


def prefixed(setting, label):
    return {**setting, "label": label}


settings = [
    {"key": "tool", "label": "Practise", "type": "select", "default": "shapes",
     "options": [{"value": "shapes", "label": "Shapes: notes, intervals, chords"},
                 {"value": "finder", "label": "Find notes, string by string"}]},
    shapes["instrument"],
    prefixed(shapes["mode"], "Shapes: practise"),
    prefixed(shapes["maxFret"], "Shapes: up to fret"),
    prefixed(shapes["noteSet"], "Shapes: notes"),
    prefixed(shapes["intervalSet"], "Shapes: intervals"),
    prefixed(shapes["range"], "Shapes: intervals up to"),
    prefixed(shapes["spread"], "Shapes: interval shapes"),
    prefixed(shapes["chordSet"], "Shapes: chords"),
    prefixed(shapes["askRoot"], "Shapes: name the chord's root too"),
    prefixed(shapes["labels"], "Shapes: show note names on the neck"),
    shapes["names"],
    prefixed(shapes["autoplay"], "Shapes: play each shape as it's shown"),
    {**finder["mode"], "key": "finderMode", "label": "Find notes: mode"},
    {**finder["maxFret"], "key": "finderFrets", "label": "Find notes: up to fret"},
    {**finder["play"], "key": "finderPlay", "label": "Find notes: play the note"},
]
settings[1] = {**settings[1], "help": "Find notes has guitar, bass and ukulele; banjo uses guitar there"}

manifest = {
    "id": "fretboard-shapes",
    "version": shapes_manifest["version"] + 1,
    "sdkVersion": "0",
    "title": "Fretboard Shapes",
    "description": "Learn the guitar, bass, ukulele or banjo neck: name the note, interval or chord the marked frets make, or find a named note string by string by tapping it or playing it on your instrument.",
    "category": "Theory",
    "permissions": ["microphone"],
    "instructions": "Pick Shapes or Find notes at the top. Shapes: look at the marked frets (press Play to hear them) and name the note, the interval from the lower note to the higher, or the chord's root and then its kind. Tick the ones you want to practise; a shape you miss comes back soon, and there's a 60-second challenge. Find notes: Name it asks for the marked fret's name; Find it asks you to tap a named note on a string, or press Listen and play it. Choose the strings under Advanced; the strings you miss come up more often.",
    "review": True,
}

settings_for = settings_block({
    "shapes": "{ " + ", ".join(
        f"{key}: v.{key}" for key in
        ["mode", "instrument", "maxFret", "noteSet", "intervalSet", "range", "spread", "chordSet",
         "askRoot", "labels", "names", "autoplay"]
    ) + " }",
    "finder": """{
          mode: v.finderMode,
          instrument: v.instrument === "banjo" ? "guitar" : v.instrument,
          maxFret: v.finderFrets,
          play: v.finderPlay,
        }""",
})

build(
    out="fretboard-shapes",
    rev=REV,
    manifest=manifest,
    settings=settings,
    attr="tool",
    switch_label="Practise",
    legacy="shapes",
    settings_for=settings_for,
    modes=[
        # Shapes keeps its own Notes / Intervals / Chords switch in the Settings panel on a phone, and has no
        # height to spare: there the switch goes beside it. Wider, it starts Shapes' top row.
        {"name": "shapes", "file": "fretboard-shapes", "label": "Shapes", "bar_in": ".top",
         "panel_switch": True,
         "globals": {"current": False, "spellRoot": False, "challenge": False}},
        {"name": "finder", "file": "fretboard-finder", "label": "Find notes",
         "globals": {"current": True, "NAMES": False, "tuning": False}},
    ],
)
print(json.dumps({"settings": len(settings)}))
