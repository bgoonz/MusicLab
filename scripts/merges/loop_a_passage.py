#!/usr/bin/env python3
"""Loop a Passage: Video Loop Practice and Transcribe by Ear in one tool (template reduction round 3, Task 1;
round 2's Task 7). The survivor is video-loop-practice.html: its id, saved data and links stay.

Each mode puts up the app's own player: Online video the video panel (lab.video), My recording the media
panel (lab.media). Leaving a mode takes its panel down, so the other mode's screen is as it was."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from merge_template import build, parts, settings_block, source  # noqa: E402

REV = "01113582"  # main before round 3
old = {name: parts(source(name, REV))[0] for name in ["video-loop-practice", "transcribe-helper"]}
by_key = {name: {s["key"]: s for s in m["settings"]} for name, m in old.items()}
video, recording = (by_key[n] for n in old)


def labelled(setting, label, **more):
    return {**setting, "label": label, **more}


# Each mode keeps its own pause: the same words and default, but one goes to the video player and the other
# to the media player, and a routine for one shouldn't move the other.
settings = [
    {"key": "source", "label": "Loop", "type": "select", "default": "video",
     "options": [{"value": "video", "label": "Online video"}, {"value": "recording", "label": "My recording"}]},
    labelled(video["link"], "Online video: link"),
    labelled(video["start"], "Online video: start"),
    labelled(video["end"], "Online video: end (0 = end of video)"),
    labelled(video["gap"], "Online video: pause between repeats"),
    labelled(video["goal"], "Online video: rep goal"),
    labelled(video["rate"], "Online video: starting speed (YouTube)"),
    labelled(video["repsPerStep"], "Online video: clean reps per speed step"),
    labelled(recording["speed"], "My recording: loop speed"),
    labelled(recording["trainer"], "My recording: speed up each pass"),
    labelled(recording["from"], "My recording: speed up from"),
    labelled(recording["to"], "My recording: speed up to"),
    labelled(recording["step"], "My recording: speed-up per pass"),
    labelled(recording["gap"], "My recording: pause before each repeat", key="recordingGap"),
    labelled(recording["focus"], "My recording: hear"),
    labelled(recording["transpose"], "My recording: transpose"),
]

manifest = {
    "id": "video-loop-practice",
    "version": old["video-loop-practice"]["version"] + 1,
    "sdkVersion": "0",
    "title": "Loop a Passage",
    "description": "Loop a passage of a YouTube, TikTok or Facebook video, or of your own recording. Count clean reps, climb a speed ladder or speed up a little each pass, mark the phrases, and find the notes on a keyboard and the chords in a chart that follows the music.",
    "category": "Play-along",
    "permissions": ["video", "media"],
    "instructions": "Pick Online video or My recording at the top. Online video: paste a YouTube, TikTok or Facebook link and it loads above. No link yet? Type a song or artist and press Search YouTube, then paste a video's link here. Set the passage with Mark start and Mark end under the video and press Clean rep (or Space) each time you get it right; on YouTube the speed ladder under Advanced moves you up after a few clean reps. My recording: open a song, solo or lesson from your device, drag across the passage (or add a marker at each phrase) and press Play to loop it slowed down; Speed up each pass gets a little faster every time. Find the notes on the keyboard, or Find the chords for a chart that follows the music. Each keeps its own settings.",
}

settings_for = settings_block({
    "video": "{ link: v.link, start: v.start, end: v.end, gap: v.gap, goal: v.goal, rate: v.rate, repsPerStep: v.repsPerStep }",
    "recording": "{ speed: v.speed, trainer: v.trainer, from: v.from, to: v.to, step: v.step, gap: v.recordingGap, focus: v.focus, transpose: v.transpose }",
})

# Leaving a mode takes its player down (the harness stops sound, the clock and the microphone, not panels).
HIDE_VIDEO = """    __mode.stop = () => {
      lab.video.hide().catch(() => {});
    };"""
HIDE_MEDIA = """    __mode.stop = () => {
      lab.media.hide().catch(() => {});
    };"""
# The waveform's ResizeObserver goes with the mode, as MutationObservers do.
RESIZE = (
    "new ResizeObserver(draw).observe(canvas);",
    "const resized = new ResizeObserver(draw);\n__mode.observers.push(resized);\nresized.observe(canvas);",
)

build(
    out="video-loop-practice",
    rev=REV,
    manifest=manifest,
    settings=settings,
    attr="source",
    switch_label="Loop",
    legacy="video",
    settings_for=settings_for,
    modes=[
        {"name": "video", "file": "video-loop-practice", "label": "Online video", "tail": HIDE_VIDEO,
         "until": "12 December 2026"},
        {"name": "recording", "file": "transcribe-helper", "label": "My recording", "tail": HIDE_MEDIA,
         "swaps": [RESIZE], "until": "12 December 2026"},
    ],
)
print(json.dumps({"settings": len(settings)}))
