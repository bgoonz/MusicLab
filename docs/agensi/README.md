# Agensi developer skills

These standalone skills help developers build music practice software. Each includes a **Song Lab** example with TypeScript and acceptance checks. Song Lab is a sample project inspired by [Practice Lab](https://practicelabmusic.com/). Its interfaces are illustrative.

| Skill | Song Lab example |
| --- | --- |
| [Build a Music Practice App from a Product Brief](music-practice-app-architecture.md) | Save a loop, record an attempt and reopen it. Add a rhythm exercise without duplicating the player. |
| [Build a Web Audio Engine for Music Practice Apps](web-audio-practice-engine.md) | Keep the score and backing track together when a two-bar 6/8 loop drops to half speed. |
| [Build an AI Exercise Generator for Music Lessons](build-music-exercise-generator.md) | Validate a teacher’s instruction about bars 9–12 and preview it before playback. |

## Listing settings

All three are free in Frontend & Web Apps. Use the Practice Lab icon. Agensi allows a website on the creator profile and rejected external links in listing copy. Use the plain product name in the demo. The skill itself includes attribution. No paid tools or service connections are needed.

### Build a Music Practice App from a Product Brief

Turn a music practice app idea into a buildable first release. Define a reusable exercise interface, playback ownership, saved progress and tests for the complete practice session.

A player, a lesson editor and a results screen can all work separately and still lose someone’s place when they switch views. This skill helps developers decide which state belongs to the session and which belongs to an exercise.

Bring a product brief, target devices and any existing interfaces. Get a first feature you can ship, typed boundaries, a small implementation and a test plan. The Song Lab example shows how a song becomes a reusable exercise without tying the whole app to a particular transcription engine.

- Map a musician’s goal to a working session from start to replay
- Separate the shared player and storage from individual exercises
- Specify recovery paths and tests for interrupted sessions

Tags include music software, app architecture, typescript, web audio, music education.

### Build a Web Audio Engine for Music Practice Apps

Design or debug browser playback for music learning apps. Map beats to audio time, synchronize notation, change speed without losing position and cancel scheduled sounds reliably.

A metronome stays steady until the score scrolls. A backing track stops, then one more note sounds. The same timing mistakes show up across music learning apps.

Give the skill your transport code or describe the symptom. Get a timing model, a scheduling or cancellation fix and silent tests to check it. The example uses a fixed tempo. The workflow also covers recorded beat maps, compound meter and device interruptions.

- Convert meter, tempo and speed into a shared playback timeline
- Schedule clicks and note events independently of animation frames
- Test loop boundaries, late callbacks and rapid Stop and Play sequences

Tags include web audio, audio programming, music software, typescript, playback.

### Build an AI Exercise Generator for Music Lessons

Build a feature that converts lesson notes into editable, playable exercises. Design a schema, validate generated suggestions and map them to trusted app components with a manual fallback.

“Repeat bars 9–12 at 72” sounds precise until the app encounters a pickup, a missing tempo unit or a score that ends at bar ten. This skill helps developers translate lesson text into data that a music app can check and a teacher can correct.

Bring sample notes and your player’s capabilities. Get an extraction contract, a validator, a preview flow and failure cases. It works with a model, a rules-based parser or an ordinary form.

- Separate teacher instructions from AI suggestions and missing values
- Validate musical ranges and timing before starting a player
- Render reviewed exercises through components you control

Tags include structured output, music education, typescript, ai development, validation.

## Rebuild the uploads

The files here are ordinary Markdown outside the agent skill directories. Keep the original filenames and do not register them as project skills. Each upload contains only the corresponding document at `<name>/SKILL.md`. The **Worked example** blockquote is the demo request and the answer ends before **About the example**.

Run this from the repository root to create a new set of ZIPs outside the checkout.

```sh
python3 - <<'PY'
from pathlib import Path
from tempfile import mkdtemp
from zipfile import ZipFile, ZIP_DEFLATED

out = Path(mkdtemp(prefix="agensi-"))
for name in ("music-practice-app-architecture", "web-audio-practice-engine", "build-music-exercise-generator"):
    source = Path("docs/agensi", name + ".md")
    with ZipFile(out / (name + ".zip"), "x", ZIP_DEFLATED) as archive:
        archive.write(source, name + "/SKILL.md")
print(out)
PY
```

See the [Agensi creator checklist](https://www.agensi.io/learn/skill-md-creator-checklist) for packaging guidance.
