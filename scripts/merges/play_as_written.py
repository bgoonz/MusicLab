#!/usr/bin/env python3
"""Play It as Written: Wait-Mode Play-Along joins as "Wait for me" (template reduction round 2, Task 6). The
survivor is sight-reading-listen.html: its id, saved data and links stay."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from merge_template import build, parts, settings_block, source  # noqa: E402

REV = "5cf8fbb6"  # main before round 2
old = {name: parts(source(name, REV))[0] for name in ["sight-reading-listen", "wait-mode-play-along"]}
by_key = {name: {s["key"]: s for s in m["settings"]} for name, m in old.items()}
tunes, wait = (by_key[n] for n in old)


def labelled(setting, label, **more):
    return {**setting, "label": label, **more}


settings = [
    {"key": "play", "label": "Play", "type": "select", "default": "tunes",
     "options": [{"value": "tunes", "label": "Tunes"}, {"value": "wait", "label": "Wait for me"}]},
    # Shared: Wait for me's "keys" is a MIDI keyboard or the keys on screen, so Tunes' "midi" and "keys" both
    # mean that there.
    labelled(tunes["input"], "How you play"),
    labelled(tunes["tune"], "Tunes: tune"),
    labelled(tunes["timing"], "Tunes: timing"),
    labelled(tunes["speed"], "Tunes: speed"),
    labelled(tunes["pass"], "Tunes: pass mark"),
    labelled(tunes["cents"], "Tunes: pitch tolerance"),
    labelled(tunes["octaves"], "Tunes: any octave counts"),
    labelled(tunes["metronome"], "Tunes: metronome while I play"),
    labelled(wait["passage"], "Wait for me: passage"),
    labelled(wait["hand"], "Wait for me: hand"),
    labelled(wait["mode"], "Wait for me: mode", key="waitMode"),
    labelled(wait["bpm"], "Wait for me: tempo for playing in time"),
    labelled(wait["accompany"], "Wait for me: play the other hand for me"),
    labelled(wait["hints"], "Wait for me: show the keys to play"),
    labelled(wait["octaves"], "Wait for me: with the microphone, another octave counts", key="waitOctaves"),
]

manifest = {
    "id": "sight-reading-listen",
    "version": old["sight-reading-listen"]["version"] + 1,
    "sdkVersion": "0",
    "title": "Play It as Written",
    "description": "Play from the music on your instrument or voice. Tunes: a short tune with a metronome, each note turning green as you play it right. Wait for me: the music waits until you play the right note, one hand or both, then you play it in time for a score.",
    "category": "Sight-reading",
    "permissions": ["microphone", "midi"],
    "excerpt": True,
    "instructions": "Pick Tunes or Wait for me at the top. Tunes: pick a tune and read it through, then press Start and play it with the metronome after a bar of count-in. Each note turns green when right, amber when early, late or in another octave, red when wrong or missed; below the pass mark it plays the passage for you, then Try again. Wait for me: press Start and play each highlighted note; the music waits for the right one while the other hand plays itself. When a hand is clean, try both, then set its mode to Play in time for a scored run. Both listen with the microphone, which hears one note at a time (headphones help; in Wait for me any note of a chord counts), or take a MIDI keyboard or the keys on screen. An excerpt from a score you imported can be the music.",
}

settings_for = settings_block({
    "tunes": "{ tune: v.tune, input: v.input, timing: v.timing, speed: v.speed, pass: v.pass, cents: v.cents, octaves: v.octaves, metronome: v.metronome }",
    "wait": "{ passage: v.passage, hand: v.hand, mode: v.waitMode, bpm: v.bpm, accompany: v.accompany, hints: v.hints, input: v.input === \"mic\" ? \"mic\" : \"keys\", octaves: v.waitOctaves }",
})

# Both listen with lab.reading.listen, which the harness doesn't track: stop it when the mode is left.
STOP_LISTENING = "    __mode.stop = () => listener.stop();"

build(
    out="sight-reading-listen",
    rev=REV,
    manifest=manifest,
    settings=settings,
    attr="play",
    switch_label="Play",
    legacy="tunes",
    settings_for=settings_for,
    modes=[
        # Both filled a phone screen exactly, so on a phone the switch is at the top of the Settings panel (as
        # Fretboard Shapes'). Starting a row they have instead squeezed the tune name out of sight (Tunes) and
        # pushed Hear it onto a second row (Wait for me). Wider, it has a row of its own.
        {"name": "tunes", "file": "sight-reading-listen", "label": "Tunes", "tail": STOP_LISTENING,
         "panel_switch": True,
         "globals": {"written": False, "lastResult": False, "clicks": False, "firstBeat": False}},
        {"name": "wait", "file": "wait-mode-play-along", "label": "Wait for me", "tail": STOP_LISTENING,
         "panel_switch": True,
         "globals": {"steps": False, "clicks": False, "expected": False, "press": False},
         "swaps": [('phone.addEventListener("change", sizeStaves);', '__mode.on(phone, "change", sizeStaves);')]},
    ],
)
print(json.dumps({"settings": len(settings)}))
