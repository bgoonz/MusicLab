#!/usr/bin/env python3
"""Staff Reader: Scale Reader joins Note, Interval and Chord Reader as a fourth mode (template reduction
round 2, Task 8). The Reader was merged in round 1 with its own harness (switch #read-switch, data-read,
READS); this adds Scales to it, and brings back the settings round 1 had no room for (keyMost, names,
answer, voicing) now that a tool may have 24 settings."""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from merge_template import (  # noqa: E402
    PRESET_DEFAULTS,
    PRESET_FIELD,
    PRESET_READS,
    ROOT,
    check_manifest,
    manifest_text,
    parts,
    scope_css,
    setting_defaults,
    source,
    wrap_script,
)

READER_REV = "283d8bc1"  # Note Reader with lab.carried (Task 1)
SCALE_REV = "5cf8fbb6"  # main before round 2
OLD_READERS = "adb482a3^"  # Interval Reader and Chord Reader before round 1

reader = source("note-reader", READER_REV)
manifest = json.loads(re.search(r'<script type="application/lab-manifest">(.*?)</script>', reader, re.S).group(1))
scale_manifest, scale_style, scale_markup, scale_script = parts(source("scale-reader", SCALE_REV))
interval_manifest, *_ = parts(source("interval-reader", OLD_READERS))
chord_manifest, *_ = parts(source("chord-reader", OLD_READERS))
have = {s["key"]: s for s in manifest["settings"]}
scale = {s["key"]: s for s in scale_manifest["settings"]}
interval = {s["key"]: s for s in interval_manifest["settings"]}
chord = {s["key"]: s for s in chord_manifest["settings"]}

read = have["read"]
read["options"] = [
    {"value": "notes", "label": "Notes"},
    {"value": "intervals", "label": "Intervals"},
    {"value": "scales", "label": "Scales"},
    {"value": "chords", "label": "Chords"},
]
have["mode"]["help"] = "Race for Notes; Challenge for the others"
have["keysig"]["label"] = "Intervals, scales and chords: key signature"
settings = [
    read,
    have["clef"],
    have["mode"],
    have["race"],
    have["keysig"],
    {**interval["keyMost"], "label": "Intervals, scales and chords: most sharps or flats", "min": 0,
     "help": "Scales can use 0: scales with no sharps or flats in their key. Intervals and chords start at 1"},
    {**chord["names"], "label": "Scales and chords: note names"},
    have["accidentals"],
    have["range"],
    have["input"],
    have["octave"],
    have["numbers"],
    have["compound"],
    have["qualities"],
    have["direction"],
    {**interval["answer"], "label": "Intervals: answer with"},
    {**scale["types"], "key": "scaleTypes", "label": "Scales: which scales"},
    {**scale["direction"], "key": "scaleDirection", "label": "Scales: written"},
    have["types"],
    have["inversions"],
    have["figures"],
    {**chord["voicing"], "label": "Chords: on the grand staff"},
]
manifest.update(
    # +1 for Scales (Task 8), +1 for the button that opens Staff Writer (Task 9).
    version=manifest["version"] + 2,
    title="Staff Reader",
    description="Read the staff four ways: find single notes on the keyboard, a MIDI keyboard or your instrument; name an interval; name a written scale's tonic and type; or name a chord's root, quality and inversion. Any clef, untimed or against the clock.",
    instructions="Pick Notes, Intervals, Scales or Chords at the top. Notes: play the key that matches the note; any octave counts. Intervals: count the letter names for the number, then the half steps for the quality. Scales: the first note is the tonic; where the half steps fall gives the type. Chords: stack the notes in thirds to find the root, then pick the root, quality and inversion. Keys 1–9 answer the rows. Hear plays what's on the staff. Race and Challenge time you and keep your best. Advanced has the microphone, more clefs and more options.",
)
manifest["settings"] = settings
check_manifest(manifest, settings)
head = {k: v for k, v in manifest.items() if k != "settings"}

doc = reader
# The manifest.
doc = re.sub(
    r'<script type="application/lab-manifest">.*?</script>',
    lambda m: '<script type="application/lab-manifest">\n' + manifest_text(head, settings) + "\n</script>",
    doc,
    count=1,
    flags=re.S,
)

# Scale Reader's CSS, scoped to Scales.
style = scale_style
doc = doc.replace(
    "</style>",
    "  /* Scales (scale-reader until 11 December 2026). */\n" + scope_css(style, ':root[data-read="scales"]') + "</style>",
    1,
)

# The switch: Notes, Intervals, Scales, Chords.
chords_button = re.search(r'\n(\s*)<button type="button" data-read="chords"', doc)
doc = (
    doc[: chords_button.start()]
    + f'\n{chords_button.group(1)}<button type="button" data-read="scales" aria-pressed="false">Scales</button>'
    + doc[chords_button.start() :]
)

doc = doc.replace(
    """  #read-switch > button {
    padding-inline: var(--lab-space-3);
  }""",
    """  #read-switch > button {
    padding-inline: var(--lab-space-1);
  }""",
    1,
)

# Its markup, after the other modes'.
last_template = doc.rindex("</template>") + len("</template>")
doc = doc[:last_template] + f'\n\n<template id="tpl-scales">\n{scale_markup}\n</template>' + doc[last_template:]

# Its script, as a mode (the round 1 harness passes the mode object second, as __mode here).
scales_fn = wrap_script(
    "scalesMode",
    scale_script,
    tail="""
    // Leaving Scales: no question waiting to come, no challenge clock.
    __mode.stop = () => {
      clearTimeout(pending);
      if (challenge) clearInterval(challenge.timer);
      challenge = null;
    };""",
    swaps=[('phone.addEventListener("change", fitPhone)', '__mode.on(phone, "change", fitPhone)')],
    globals_={"current": False, "next": False},
)
harness_at = doc.index("  // ---------- One reader, three modes ----------")
doc = doc[:harness_at] + scales_fn + "\n" + doc[harness_at:]


def swap(old, new):
    global doc
    assert old in doc, old
    doc = doc.replace(old, new, 1)


swap("  // ---------- One reader, three modes ----------", "  // ---------- One reader, four modes ----------")
swap(
    """    intervals: intervalsMode,
    chords: chordsMode,
  };""",
    """    intervals: intervalsMode,
    scales: scalesMode,
    chords: chordsMode,
  };""",
)
swap(
    """  const CARRIED = { intervals: "interval-reader", chords: "chord-reader" };""",
    """  const CARRIED = {
    intervals: "interval-reader",
    chords: "chord-reader",
    scales: "scale-reader",
  };""",
)
swap("// Saved data: { read, notes, intervals, chords }.", "// Saved data: { read, notes, intervals, scales, chords }.")
swap(""""chords" in saved""", """"chords" in saved ||
        "scales" in saved""")
# The settings each mode understands: the ones round 1 fixed are settings again.
swap(
    """            keyMost: 4,
            mode: timed ? "challenge" : "practice",
            challenge: v.race === "60s" ? "60s" : "20q",
            ...(read === "intervals\"""",
    """            keyMost: read === "scales" ? v.keyMost : Math.max(1, v.keyMost),
            mode: timed ? "challenge" : "practice",
            challenge: v.race === "60s" ? "60s" : "20q",
            ...(read === "scales"
              ? {
                  types: v.scaleTypes,
                  direction: v.scaleDirection,
                  names: v.names,
                }
              : read === "intervals\"""",
)
swap("""                  answer: "auto",""", """                  answer: v.answer,""")
swap("""                  voicing: "close",
                  names: "letter",""", """                  voicing: v.voicing,
                  names: v.names,""")

# Task 9: Staff Writer writes the same four. On the tool's own pages a button opens it on the same subject
# and clef (lab.openTool); elsewhere it stays hidden. On a phone it moves into the Settings panel.
swap(
    """<div id="stage"></div>""",
    """<div id="stage"></div>
<p class="pair" id="pair" data-lab-settings hidden>
  <button type="button" id="pairOpen">Write notes instead</button>
</p>""",
)
swap(
    """  let active = null;
  function start(read) {""",
    """  const pair = document.getElementById("pair");
  const pairOpen = document.getElementById("pairOpen");
  const WRITE = {
    notes: "note",
    intervals: "interval",
    scales: "scale",
    chords: "chord",
  };
  realLab.canOpenTool?.("staff-writer").then((can) => {
    pair.hidden = !can;
  });
  pairOpen.addEventListener("click", () => {
    const read = stage.dataset.read ?? "notes";
    const clef = document.getElementById("clef")?.value;
    realLab.openTool("staff-writer", {
      mode: WRITE[read],
      ...(clef ? { clef } : {}),
    });
  });

  let active = null;
  function start(read) {""",
)
swap(
    """    stage.dataset.read = read;
    document.documentElement.dataset.read = read;""",
    """    stage.dataset.read = read;
    document.documentElement.dataset.read = read;
    pairOpen.textContent = `Write ${read} instead`;""",
)
swap(
    """  #read-switch > button {""",
    """  .pair {
    margin: var(--lab-space-3) 0 0;
    text-align: center;
  }
  #read-switch > button {""",
)

# A mode is preset only when a setting it reads, other than the mode picker, differs from the default
# (merge_template.PRESET_DEFAULTS says why).
swap(
    "  /** The settings one mode understands, from the shared ones. */\n  function settingsFor(read) {\n    const v = realLab.settings.values;",
    PRESET_DEFAULTS.replace("__SETTING_DEFAULTS__", setting_defaults(settings))
    + "  /** The settings one mode understands, from the shared ones. */\n  function settingsFor(read) {\n"
    + PRESET_READS,
)
swap("preset: realLab.settings.preset,", PRESET_FIELD.replace("__ATTR__", "read"))
assert "preset: realLab.settings.preset," not in doc

path = ROOT / "templates" / "note-reader.html"
path.write_text(doc)
import subprocess  # noqa: E402

subprocess.run(["pnpm", "exec", "prettier", "--write", str(path)], cwd=ROOT, check=True, capture_output=True)
print(f"templates/note-reader.html: {path.stat().st_size:,} bytes, {len(settings)} settings")
