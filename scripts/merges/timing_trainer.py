#!/usr/bin/env python3
"""Timing Trainer: Gap Click Ramp, Offbeat Click Ladder and Tempo Switch Practice in one tool (template
reduction round 2, Task 5). The survivor is gap-click-ramp.html: its id, saved data and links stay.
Standard Metronome is not part of it."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from merge_template import build, parts, settings_block, source  # noqa: E402

REV = "5cf8fbb6"  # main before round 2
old = {name: parts(source(name, REV))[0] for name in ["gap-click-ramp", "offbeat-click-ladder", "tempo-switch-practice"]}
by_key = {name: {s["key"]: s for s in m["settings"]} for name, m in old.items()}
gaps, offbeats, switch = (by_key[n] for n in old)


def labelled(setting, label, **more):
    return {**setting, "label": label, **more}


# Each drill keeps its own tempo and bar counts: Offbeats' tempo (40–200) and Tempo switch's target (55–185)
# have their own ranges and defaults, and "bars" means bars per offbeat in one and phrase length in the other.
settings = [
    {"key": "drill", "label": "Drill", "type": "select", "default": "gaps",
     "options": [{"value": "gaps", "label": "Silent bars"}, {"value": "offbeats", "label": "Offbeats"},
                 {"value": "switch", "label": "Tempo switch"}]},
    labelled(gaps["bpm"], "Silent bars: starting tempo"),
    labelled(gaps["on"], "Silent bars: bars with clicks"),
    labelled(gaps["off"], "Silent bars: bars without"),
    labelled(gaps["step"], "Silent bars: speed up each cycle by"),
    labelled(gaps["top"], "Silent bars: speed up to"),
    labelled(gaps["meter"], "Silent bars: beats in a bar"),
    labelled(gaps["subdivide"], "Silent bars: subdivide each beat"),
    labelled(gaps["countIn"], "Silent bars: count-in"),
    labelled(gaps["clickSound"], "Silent bars: click sound"),
    labelled(gaps["input"], "Silent bars: how you play the beat"),
    labelled(offbeats["bpm"], "Offbeats: tempo", key="offbeatBpm"),
    labelled(offbeats["bars"], "Offbeats: bars per offbeat", key="offbeatBars"),
    labelled(offbeats["position"], "Offbeats: click position"),
    labelled(offbeats["guide"], "Offbeats: reference beat"),
    labelled(switch["target"], "Tempo switch: target tempo"),
    labelled(switch["spread"], "Tempo switch: how far apart"),
    labelled(switch["bars"], "Tempo switch: phrase length", key="switchBars"),
    labelled(switch["click"], "Tempo switch: clicks"),
]

manifest = {
    "id": "gap-click-ramp",
    "version": old["gap-click-ramp"]["version"] + 1,
    "sdkVersion": "0",
    "title": "Timing Trainer",
    "description": "Three timing drills: a click that drops out for a few bars, a click that moves to the offbeats, and one phrase at three shuffled tempos. Tap or play along and see whether you rushed or dragged.",
    "category": "Metronome",
    "permissions": ["microphone"],
    "instructions": "Pick Silent bars, Offbeats or Tempo switch at the top. Silent bars: press Play and tap the beat (or press Space) through the clicks and the silent bars; after each cycle you see whether you rushed or dragged and how far off you were when the click came back. Tap a beat dot to accent or silence it; more is under Advanced. Offbeats: play quarter notes while the click moves to the &, e and a; a quiet wood click marks the beat in the first bar of each. Tempo switch: each attempt picks one of three tempos around your target and counts you in for a bar; play your phrase, then mark it Clean or Needs work. Each drill keeps its own tempo and settings.",
}

settings_for = settings_block({
    "gaps": "{ bpm: v.bpm, on: v.on, off: v.off, step: v.step, top: v.top, meter: v.meter, subdivide: v.subdivide, countIn: v.countIn, clickSound: v.clickSound, input: v.input }",
    "offbeats": "{ bpm: v.offbeatBpm, bars: v.offbeatBars, position: v.position, guide: v.guide }",
    "switch": "{ target: v.target, spread: v.spread, bars: v.switchBars, click: v.click }",
})

# Silent bars can leave another meter on the clock; the other two count in 4.
FOUR = (
    "const $ = (id) => document.getElementById(id);",
    "const $ = (id) => document.getElementById(id);\n"
    "// Silent bars may have left another meter on the clock; this drill counts in 4.\n"
    "if (lab.clock.meter.beats !== 4) lab.clock.setMeter(4);",
)

build(
    out="gap-click-ramp",
    rev=REV,
    manifest=manifest,
    settings=settings,
    attr="drill",
    switch_label="Drill",
    legacy="gaps",
    settings_for=settings_for,
    modes=[
        {"name": "gaps", "file": "gap-click-ramp", "label": "Silent bars",
         "globals": {"beats": False, "cycleBeats": False, "played": False, "tap": False}},
        {"name": "offbeats", "file": "offbeat-click-ladder", "label": "Offbeats", "swaps": [FOUR]},
        {"name": "switch", "file": "tempo-switch-practice", "label": "Tempo switch", "swaps": [FOUR]},
    ],
)
print(json.dumps({"settings": len(settings)}))
