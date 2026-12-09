# Practice SDK reference (v0)

Tools are single HTML files that run in a sandboxed iframe with a global `lab` object. This
reference is written for both people and the AI that will generate tools, so keep it accurate
when the SDK changes.

## What the SDK gives you

Everything below is available as `lab.*` in every tool. Pick from this list before writing your
own: the SDK pieces share one clock, one audio engine and one look, and they work in routines.

| Need                                                                                                                                                                                                                  | Use                                                                                     | Permission                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------ |
| Musical time, tempo, count-ins, looping bars, tempo ramps                                                                                                                                                             | `lab.clock`                                                                             | —                                          |
| Clicks, notes, chords, drums, drones, sampled instruments                                                                                                                                                             | `lab.sound`                                                                             | —                                          |
| Rhythms, grooves, comping and melodies; backing parts and a band that plays like players (styles, voicings, bass lines, fills, swing, chord charts with per-section styles); arrangements as data                     | `lab.patterns`, `lab.parts`, `lab.band`, `lab.music`, `lab.charts`                      | —                                          |
| Scales, chords, intervals, keys; Roman numeral analysis (figures, secondary chords, N6, augmented sixths); note names in any system (solfège, German, scale degrees…); twelve-tone rows; guitar and keyboard voicings | `lab.theory`, `lab.voicings`                                                            | —                                          |
| Staff notation, an interactive score, random exercises, a rolled progression or rhythm                                                                                                                                | `lab.notation`, `<lab-score>`, `lab.random`, `lab.randomizer`                           | —                                          |
| Hearing the player: pitch, note attacks, level; MIDI keyboards                                                                                                                                                        | `lab.mic`, `lab.midi`                                                                   | `"microphone"`, `"midi"`                   |
| Scoring timing and pitch; drift while the click is silent                                                                                                                                                             | `lab.score`                                                                             | —                                          |
| Reference pitch, temperaments, transposing instruments, solfège, instrument tunings                                                                                                                                   | `lab.tuning`                                                                            | —                                          |
| Pitch over time: steadiness, vibrato, range, and a drawn trace                                                                                                                                                        | `lab.analysis`, `<lab-pitch-trace>`                                                     | `"microphone"` for `pitchTrace` and `live` |
| A passage of real music the musician imported                                                                                                                                                                         | `lab.excerpt`                                                                           | `"excerpt": true`                          |
| **A YouTube, TikTok, Facebook or Instagram video** to watch and loop                                                                                                                                                  | `lab.video`                                                                             | `"video"`                                  |
| **The musician's own audio or video file** (MP3, M4A, WAV, MP4, MOV…) to slow down, loop, transpose                                                                                                                   | `lab.media`                                                                             | `"media"`                                  |
| **Recording the musician** and playing the take back, lined up with the click or a recording                                                                                                                          | `lab.takes`                                                                             | `"record"`                                 |
| **A looper pedal**: record a loop, overdub layers, mute, undo, half speed, reverse, save a WAV                                                                                                                        | `lab.looper`                                                                            | `"record"`                                 |
| Presets from a routine, results, bringing back missed items, flashcard scheduling, accuracy per answer (asking weak ones more)                                                                                        | `lab.settings`, `lab.result`, `lab.review`, `lab.spaced`, `lab.tally`, `<lab-accuracy>` | —                                          |
| Saving progress                                                                                                                                                                                                       | `lab.save`, `lab.load`                                                                  | —                                          |
| **Keeping things the musician makes or opens** (saved riffs, scores, logs, their files), kept between visits and listed for them                                                                                      | `lab.memory`, `<lab-shelf>`                                                             | —                                          |
| **Giving the musician a file**: MIDI, WAV audio of a passage, MusicXML, ABC, SVG, PNG, a PDF to print, CSV, text                                                                                                      | `lab.export`, `lab.notation.toMidi`, `lab.render.wav`, `lab.pdf`                        | `"export"`                                 |
| Ready-made controls: play button, tempo, beats, pads, keyboard, fretboard, staff, score, tuner, pitch trace                                                                                                           | `<lab-*>` elements                                                                      | —                                          |
| A musician's own MusicXML score (from MuseScore, Sibelius, Finale, Dorico) that draws whole and plays with a cursor                                                                                                   | `<lab-sheet>`                                                                           | —                                          |
| Showing the tool over the whole window (phones too), with the app's Exit bar on top                                                                                                                                   | `lab.view`                                                                              | —                                          |

Tools never fetch, download or embed media themselves (no network, no `<iframe>`): the app shows
videos and files for them through `lab.video` and `lab.media`. `lab.youtube` and `lab.audio` are
older, smaller versions of these two; they still work, but new tools use `lab.video` and
`lab.media`.

## Tool file format

```html
<script type="application/lab-manifest">
  {
    "id": "gap-click-ramp",          // lowercase letters, digits, dashes
    "version": 1,
    "sdkVersion": "0",
    "title": "Gap Click Ramp",
    "description": "One or two sentences.",
    "category": "Metronome",          // Metronome | Play-along | Rhythm | Ear training | Technique | Sight-reading | Theory
    "instructions": "Optional: how to practice with it.",
    "permissions": [],                // optional: "microphone", "midi", "video", "media", "export", "record"
    "excerpt": true,                  // optional: the tool can use a passage of real music (lab.excerpt)
    "settings": [                     // optional: what a routine can preset (see lab.settings)
      { "key": "bpm", "label": "Tempo", "type": "number", "default": 80, "min": 40, "max": 200, "unit": "BPM" }
    ]
  }
</script>

<style>
  /* your CSS */
</style>
<div><!-- your markup --></div>
<script>
  /* your code; `lab` is ready */
</script>
```

## What a tool can and can't do

- It can do anything the browser can do inside the page: DOM, canvas, SVG, CSS animation,
  Web Audio, keyboard and pointer input.
- It has no network access: `fetch`, XHR, WebSocket and loading remote images, fonts or scripts
  are all blocked. Everything it needs must be inline or come from the SDK.
- No `localStorage`, cookies or IndexedDB. Use `lab.save` / `lab.load` for progress and settings,
  and `lab.memory` for things the musician keeps (riffs, scores, files).
- No `alert`, `confirm`, `prompt`, popups, forms that submit, or navigation. Show messages in
  the page instead. The one exception: `lab.openLink` asks the app to open a YouTube or TikTok
  search or video in a new tab (below).
- No `eval` or `new Function`.
- Audio starts after the first click or key press. Start sounds from a button.
- It can't load videos or open files itself. Offer a video link with `lab.video` or ask the
  musician to open a file with `lab.media`; the app plays them beside the tool.

## `lab.video`: YouTube, TikTok, Facebook and Instagram videos

Needs `"video"` in the manifest `permissions`. The app shows the video in the site's own embedded
player beside the tool; nothing is downloaded, and nothing connects to the site until the musician
clicks Load. Under the video the app draws practice controls (start, end, Mark start/end, Repeat,
a gap between repeats, speed where the site allows it, and a pass count). The tool can drive the
same controls and hears what the player is doing.

Sites allow different things, so check `capabilities` and adapt the tool:

| Site      | Links it reads                                                      | `control` (play, pause, seek) | `loop` (passage, repeat, gap) | `rate` (speed)                                     | `state`       |
| --------- | ------------------------------------------------------------------- | ----------------------------- | ----------------------------- | -------------------------------------------------- | ------------- |
| YouTube   | watch, youtu.be, Shorts, live, embed, or an 11-character ID         | yes                           | yes                           | yes, the speeds YouTube offers (rounded toward 1×) | yes           |
| TikTok    | `tiktok.com/@name/video/…`, embed and player links                  | yes                           | yes                           | **no**                                             | yes           |
| Facebook  | `facebook.com/…/videos/…`, `/watch/?v=…`, `/reel/…` (public videos) | yes                           | yes                           | **no**                                             | yes           |
| Instagram | `instagram.com/p/…`, `/reel/…`, `/reels/…`                          | **no**                        | **no**                        | **no**                                             | only `loaded` |

**TikTok needs one tap first.** TikTok's player obeys nothing until the musician has pressed ▶
inside it once; the app's player says so, and `state.loaded` stays `false` until then. Until
`loaded` is `true`, show a line like "Press ▶ in the TikTok video once" rather than a broken button.

Short links (`vm.tiktok.com`, `fb.watch`, `facebook.com/share/…`) can't be read without opening
them; `read` and `show` say so in plain words. For slowing down a TikTok, Facebook or Instagram
clip, suggest the musician use a file they're allowed to use with `lab.media` instead.

| API                                                                                   |                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lab.video.read(link)`                                                                | Check a link without showing anything: `{ ok: true, provider, name, capabilities, source }` or `{ ok: false, error }` (a sentence to show the musician).                                                                |
| `await lab.video.show(link, { start?, end?, loop?, rate?, gap? })`                    | Offer the video, optionally with a passage (seconds), repeat, starting speed (0.25–2) and a gap of 0–10 s before each repeat. Resolves to the same info as `read`; throws a `TypeError` with the reason for a bad link. |
| `await lab.video.hide()`                                                              | Remove it.                                                                                                                                                                                                              |
| `play()`, `pause()`, `seek(seconds)`                                                  | Control playback (needs `control`). `play()` starts from the passage start when outside it. Commands sent before the musician loads the player are ignored.                                                             |
| `setRange(start, end \| null)`, `setLoop(on)`, `setGap(seconds)`, `setRate(0.25–2)`   | The passage (null end = to the end of the video), repeat, the gap, and speed (YouTube only).                                                                                                                            |
| `set({ start?, end?, loop?, rate?, gap?, markers? })`                                 | Several of those in one request. Prefer it when changing more than one: a tool may make about ten requests a second. `markers` replaces every marker on the video.                                                      |
| `markers`, `addMarker(…)`, `removeMarker(…)`, `renameMarker(…)`, `loopBetween(a, b?)` | Markers and named loops, the same as on `lab.media` below, saved per video (site and id). Kept even before the player loads; `loopBetween` needs `loop`.                                                                |
| `state`                                                                               | `{ provider, loaded, playing, time, duration, rate, start, end, loop, gap, passes, markers, error? }`. `passes` counts finished passages, for reps and `lab.result`.                                                    |
| `provider`                                                                            | The site of the video currently offered, or `null`.                                                                                                                                                                     |
| `capabilities`                                                                        | The table above as data: `lab.video.capabilities.tiktok.rate === false`.                                                                                                                                                |
| `onChange(listener)`                                                                  | Called when the player loads, plays or pauses, the passage changes, a pass finishes, and a few times a second while playing. Returns an unsubscribe function.                                                           |

```js
const info = lab.video.read(linkInput.value);
if (!info.ok) {
  message.textContent = info.error;
  return;
}
await lab.video.show(linkInput.value, {
  start: 12,
  end: 20,
  loop: true,
  gap: 1,
});
speedRow.hidden = !info.capabilities.rate;
lab.video.onChange((s) => {
  if (!s.loaded)
    status.textContent =
      info.provider === "tiktok"
        ? `Press "Load TikTok video" above, then ▶ in the video once.`
        : `Press "Load ${info.name} video" above to start.`;
  else status.textContent = `${s.passes} reps · ${s.time.toFixed(1)} s`;
  lab.result({
    summary: `${s.passes} reps of the passage`,
    attempts: s.passes,
  });
});
```

## `lab.media`: the musician's own audio and video

Needs `"media"` in the manifest `permissions`. The app shows its own player above the tool, where
the musician opens (or drops) a file from their device: MP3, M4A, AAC, WAV, OGG, FLAC, MP4, MOV,
WebM. It plays there and is never uploaded or given to the tool. The player has the practice
controls musicians expect from slow-downer apps, and the tool can set all of them:

- **Speed** 0.25–2 with the pitch kept.
- **Transpose** −12 to +12 semitones without changing the speed (to match a tuning or a capo, or to
  play along in another key).
- **Hear** one part of the sound: `"full"`, `"low"` (bass and kick), `"mid"` (voices, guitar, keys,
  horns) or `"high"` (cymbals, picking, the top of chords).
- **A–B loop** with Mark A / Mark B, a **gap** of 0–10 s before each repeat, and a pass count.
- A **speed trainer**: start slow and speed up by `step` after each finished pass until `to`.
- **Mirror** a video left to right, so a teacher facing the camera plays on the same side as you.
- A clickable waveform.
- **Markers** ("Intro", "Verse 2", "Solo") on the waveform, with buttons to add one, jump to one and
  loop from one to the next. Markers belong to the recording, not the tool: the app saves them on
  this device with the file (by its name, size and length), so every tool that opens the same file
  sees them, and the musician's own markers are there when your tool starts.

| API                                                                                                        |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `await offer({ kind?, prompt?, start?, end?, loop?, rate?, transpose?, focus?, gap?, trainer?, mirror? })` | Show the player. `kind` is `"audio"`, `"video"` or `"any"` (default); `prompt` (≤ 200 characters) says what to open. The rest are starting settings, applied once a file is open.                                                                                                                                                                                                                                                                                                                           |
| `await hide()`                                                                                             | Remove the player.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `play()`, `pause()`, `seek(seconds)`                                                                       | Control playback. `play()` starts from the loop start when outside it, and may need the musician to press Play once first.                                                                                                                                                                                                                                                                                                                                                                                  |
| `setRange(start, end)`, `setLoop(on)`, `setGap(0–10)`                                                      | The passage in seconds, whether it repeats, and the pause before each repeat.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `setRate(0.25–2)`, `setTranspose(−12…12)`, `setFocus("full" \| "low" \| "mid" \| "high")`, `setMirror(on)` | Speed, key, which part to hear, mirroring.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `setTrainer({ from, to, step } \| null)`                                                                   | The speed trainer: rates 0.25–2, `to ≥ from`, `step` 0.01–0.5 per pass. Setting it jumps to `from`.                                                                                                                                                                                                                                                                                                                                                                                                         |
| `set({ start?, end?, loop?, rate?, transpose?, focus?, gap?, trainer?, mirror?, markers? })`               | Several settings in one request. Prefer it when changing more than one: a tool may make about ten requests a second, and each `set…` call is one. `markers: [{ time, name, id? }]` replaces every marker at once (ids are made up when left out); use it to set up many sections, not one `addMarker` each.                                                                                                                                                                                                 |
| `markers`                                                                                                  | The markers on the open file: `[{ id, time, name }]` in time order (at most 100; names 1–60 characters). Also `state.markers`.                                                                                                                                                                                                                                                                                                                                                                              |
| `await addMarker(name?, time?)`                                                                            | Add a marker at `time` (seconds; default: where it's playing) named `name` (default "Marker N"); also `addMarker({ name, time })`. Resolves to the new `{ id, time, name }`.                                                                                                                                                                                                                                                                                                                                |
| `removeMarker(marker)`, `renameMarker(marker, name)`                                                       | A marker is the marker itself, its id or its name.                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `loopBetween(a, b?)`                                                                                       | Loop the passage between two markers (or ids, names or times in seconds), in either order; leave out `b` to loop up to the next marker (or the end). Turns looping on and jumps to the start, in one request.                                                                                                                                                                                                                                                                                               |
| `state`                                                                                                    | `{ loaded, kind: "none" \| "audio" \| "video", name, duration, time, playing, rate, start, end, loop, gap, transpose, focus, trainer, mirror, passes, markers }`.                                                                                                                                                                                                                                                                                                                                           |
| `peaks`                                                                                                    | Loudest level (0–1) in each of up to 400 slices of the file, for drawing your own waveform (empty for very large files).                                                                                                                                                                                                                                                                                                                                                                                    |
| `await transcribe({ from?, to? })`                                                                         | The notes the app hears in the open file: `{ notes: [{ midi, time, duration, velocity }], seconds, truncated }`, several at once (chords too; Spotify's Basic Pitch). Leave out `from` and `to` for the passage the player loops. Times are seconds in the file. At most 90 s per call (it rejects a whole long file with no loop); the first call loads the model (a few seconds, once). Not exact on a full band mix: treat it as a guess to check by ear. Name chords with `lab.theory.chordsIn(notes)`. |
| `onChange(listener)`                                                                                       | Called when a file opens, playback starts or stops, any setting changes, a pass finishes, and about ten times a second while playing. Returns an unsubscribe function.                                                                                                                                                                                                                                                                                                                                      |

```js
await lab.media.offer({
  prompt: "Open the solo you're learning",
  loop: true,
  gap: 1,
  trainer: { from: 0.6, to: 1, step: 0.05 },
});
lab.media.onChange((s) => {
  if (!s.loaded) return;
  status.textContent = `${s.name}: pass ${s.passes + 1} at ${Math.round(s.rate * 100)}%`;
  lab.result({
    summary: `${s.passes} passes, up to ${Math.round(s.rate * 100)}%`,
    attempts: s.passes,
    measurements: { "top speed %": Math.round(s.rate * 100) },
  });
});
bassButton.onclick = () => lab.media.setFocus("low");
startButton.onclick = async () => {
  await lab.media.set({
    start: 31.5,
    end: 36,
    loop: true,
    trainer: { from: 0.7, to: 1, step: 0.05 },
  });
  await lab.media.play();
};
```

Sections from markers: list the musician's markers and loop the one they pick.

```js
markButton.onclick = () => lab.media.addMarker(nameInput.value || undefined);
lab.media.onChange((s) => {
  sectionList.replaceChildren(
    ...s.markers.map((m) => {
      const button = document.createElement("button");
      button.textContent = `${m.name} (${m.time.toFixed(1)} s)`;
      button.onclick = async () => {
        await lab.media.loopBetween(m);
        await lab.media.play();
      };
      return button;
    }),
  );
});
```

## `lab.takes`: recording takes and listening back

Needs `"record"` in the manifest `permissions`. The app records the musician (the browser asks for
the microphone the first time), keeps each take **on this device**, shows a red "Recording a take"
sign with a Stop button over the tool while it records, and lists the tool's takes underneath, where
the musician can play, rename, save or delete them. The tool never gets the sound: it gets each
take's details, a rough waveform and the player's position.

```js
// From a button the musician presses (the app refuses to start a take otherwise).
recordButton.onclick = async () => {
  const { id, at } = await lab.takes.record({ countIn: 4, bpm: 90 }); // 4 clicks, then the take begins at `at`
};
stopButton.onclick = async () => {
  const take = await lab.takes.stop(); // the new take: { id, name, duration, … }, or null if too short
  await lab.takes.setData(take, { scores }); // keep your own results with it (JSON, ≤ 50 KB)
};
// Hear it back: from 2 s into the take, starting with a phrase the tool plays itself.
const t = lab.clock.now() + 0.1;
lab.sound.sequence(["C4", "E4", "G4"], { time: t, gap: 0.5 });
await lab.takes.play(take, { at: t + 1.5 });
```

- `record(options)` → `{ id, at }`. Options: `countIn` (0–8 clicks; at `bpm` if given, otherwise at the tempo as played: practice speed included, in the meter's own beats, so 6/8 counts eighths, like `lab.looper`),
  `at` (a `lab.clock`/`lab.sound` time when the take's music begins, e.g. a downbeat from `onBeat`;
  at most 30 s ahead), `name`, `startBar`, `bpm` (kept with the take), `maxSeconds` (default 300, at most
  600), `withReference: true` (also starts `lab.media`'s recording from its loop start, so the take is
  lined up with it). The count-in is in the audio but skipped on replay; so is this device's measured
  microphone delay. **Call it in a click or key handler**: use `at` to begin later.
- `stop()` stops recording (→ the new take) or playing (→ `null`).
- `play(take, { from, at, withReference, volume })`: `from` is seconds into the take's music, `at` a clock
  time to start, `withReference` plays `lab.media`'s recording along from the same point at the speed
  it was recorded with. For A/B, play the reference (or another take) and then this one from the same
  `from`.
- `list()` → this tool's takes, oldest first: `{ id, name, note, createdAt, duration, startBar, bpm,
rate, refStart, tool, mine }`. `list({ all: true })` adds the musician's takes from other tools
  (`mine: false`; not for community tools, which only ever see their own).
- `get(take)` → the summary with `data`; `peaks(take)` → 200 levels 0–1 for drawing it.
- `transcribe(take, { from, to })` → `{ notes: [{ midi, time, duration, velocity }], seconds, truncated }`:
  the notes the app hears in the take (several at once, so chords too; Spotify's Basic Pitch). Times are
  seconds of the take's music, as `play` takes them. At most 90 s per call; the first call loads the
  model (a few seconds, once). The tool still never gets the audio. Name chords with
  `lab.theory.chordsIn(notes)`.
- `listen({ seconds })` → the same `{ notes, seconds, truncated }` for `seconds` (0.5–10) of the
  microphone, right now, with times from the start of listening. **Nothing is kept**: no take, no audio.
  **Call it in a click or key handler**; the app shows its recording sign ("Listening (not kept)") and
  `state` is `"recording"` with `take: null` meanwhile, and `stop()` ends it early. For "play this chord"
  checks: `lab.theory.chordsIn(notes)` names what was heard, and comparing pitch classes with
  `lab.theory.chordNotes(target)` says whether it was the right chord.
- `rename(take, name)`, `note(take, text)`, `setData(take, data)`: this tool's own takes only.
- `remove(take)` → `true` if deleted, and `save(take)` → `{ saved, name }` (a `.webm` or `.m4a`
  file): the app asks the musician first, one question at a time, and pauses after a Cancel.
- `state` and `onChange(listener)`: `{ status: "idle" | "waiting" | "recording" | "playing", take, time,
count }`; `time` is seconds into the take (negative while counting in); `finished` carries a take that
  just ended (including one the musician stopped with the app's Stop), `stopped` says why it stopped by
  itself (time limit, size limit).

Limits: 60 takes and 300 MB on the device, 10 minutes and 25 MB each; one recording at a time, at
least a second apart. Takes aren't uploaded or synced.

## `lab.looper`: a looper pedal

Needs `"record"` in the manifest `permissions`, like `lab.takes`. The app records each layer from a
microphone (a chosen audio input, such as an interface), a MIDI keyboard, or an audio file, and plays
every layer looped on its own audio clock, so layers stay sample-aligned and never drift. It shows a
red "Looper recording" sign with a Stop button over the tool while a layer is recording, and a Loop
strip under the tool (length, layers, Stop loop, Clear loop) while a loop exists. The tool presses
the pedal and gets the state and waveforms, never the sound. Ask the musician to wear headphones, or
each overdub records the loop again.

```js
// The first layer: from a press, 4 clicks of count-in, then 2 bars of 4 at 90 BPM.
recordButton.onclick = async () => {
  const { id, at } = await lab.looper.record({
    bars: 2,
    bpm: 90,
    beatsPerBar: 4,
    countIn: 4,
  });
};
// Later presses: an overdub over the playing loop (one pass, or `passes`), or finish() for a free loop.
overdubButton.onclick = () => lab.looper.record({ passes: 1 });
lab.looper.onChange((state) => {
  if (state.finished) lab.announce(`Layer ${state.finished.number} recorded.`);
  drawLayers(state.layers); // [{ id, number, muted, volume, peak }]
});
```

- `record(options)` → `{ id, at }` (the layer's id and the `lab.clock` time it begins). **Call it in a
  click or key handler** (the app refuses otherwise). The first layer sets the loop: `bars` (1–32) at
  `bpm` and `beatsPerBar` (default `lab.clock`'s tempo and meter), or leave `bars` out for a free loop
  that `finish()` closes, rounded to whole beats (`quantize: "beat"`, the default), `"bar"` or `"none"`.
  Later calls overdub while the loop plays (starting it from the top if it was stopped) and stop by
  themselves after `passes` (1–8, default 1). `at` is a clock time, `"bar"` (the clock's next
  downbeat), `"loop"` (the loop's next start) or `"now"`; without `at`, `countIn` (0–8) clicks first.
  `at: "sound"` (first layer only, no count-in) waits until the musician starts playing and begins
  there, keeping the 30 ms before the first loud sound, so nobody has to press and play at once: the
  status is `"waiting"` with `recording.sound: true` until then, and it gives up after 30 s of quiet.
  For a free loop played to no click, pass `quantize: "none"` so its length isn't rounded to a beat.
  This device's measured microphone delay is taken off, so a layer lands where it was played. To keep
  a click going with the loop, start `lab.clock` and pass bar 1's downbeat time as `at`, as
  `templates/looper.html` does.
- `finish()` ends the recording now and keeps playing (closes a free loop). `stop()` stops playing; a
  recording in progress is kept. `play({ at })` plays from the loop's start (`at`: a clock time or
  `"bar"`).
- `mute(layer, muted = true)`, `volume(layer, 0–1)`, `remove(layer)` (gone for good); `layer` is a
  layer or its id.
- `undo()` takes away the last layer (or throws away the one being recorded); `redo()` brings it back.
  A new layer empties the redo list. `clear()` removes every layer.
- `setSpeed(0.5 | 1)` (half speed is an octave down), `setReverse(boolean)`, `setVolume(0–1)` for the
  whole loop. Overdubs only record at normal speed, forwards.
- `peaks(layer)` → 120 levels 0–1 across the loop, for drawing it (kept per layer).
- `transcribe(layer?)` → `{ notes: [{ midi, time, duration, velocity }], seconds, truncated }`: the notes
  in one layer, or in the loop as it sounds (unmuted layers, forwards, normal speed) without one; times
  from the loop's start. As `lab.takes.transcribe`.
- `save({ name, passes })` → `{ saved, name }`: the mix as heard (mutes, volumes, speed, direction) as
  a WAV, `passes` times through (1–8); the app asks the musician first.
- `keep({ name, layers })` → `{ ids }`: keeps the mix, and with `layers: true` each layer, as takes on
  this device (they appear in `lab.takes.list()` and the takes list under the tool). From a press.
- `sources({ ask })` → `{ permission, devices: [{ id, label }], midi, source, deviceId }`. `permission`
  is `"granted"`, `"prompt"`, `"denied"` or `"unknown"`. `ask: true` (from a press) opens the browser's
  microphone prompt so the input names can be shown. `devices` are the microphones and audio interfaces.
- `pedal(options)` is one footswitch, as on a pedal: from a press it records the first layer when the
  looper is empty (`options` as for `record()`), finishes a recording or overdub, cancels a count-in,
  and otherwise overdubs (playing a stopped loop first). Resolves to `"recorded"`, `"finished"`,
  `"cancelled"` or `"overdubbed"`. Pair it with `play()` and `stop()` buttons for a full transport.
- `setInput({ source, deviceId, label, channel })` chooses the next recording: `"microphone"` (leave
  `deviceId` out, or `""`, for the browser's default) or `"midi"` (notes are rendered into the layer).
  `channel` picks one input of an audio interface: `0` (default) mixes all its channels, so a guitar on
  any input is heard; `1`–`8` records only that input. `state.input.channels` says how many channels
  the input delivered when it was last opened (0 before then); a channel it doesn't have is mixed.
- `monitor(on = true)` checks the input before recording: from a press, the app opens it and reports
  its level in `state.level` with `state.monitoring: true` (and shows its own sign), until
  `monitor(false)`, a recording starts, the input changes, or a minute passes. Use it for a level
  meter so the musician can set the interface's gain.
- `loadFile()` (from a press) asks for an audio file and adds it as a layer. The first file sets the
  loop; a later one is mixed in for one pass. Resolves to `null` if they cancel, or `{ id, trimmed }`
  (`trimmed` when only the first minute was kept).
- `position()` → seconds into the loop as heard; `nextLoopStart()` → the clock time of its next start
  (to line `lab.sound` up with it), or `null`.
- `state` and `onChange(listener)`: `{ status: "empty" | "waiting" | "recording" | "overdubbing" |
"playing" | "stopped", length, bars, bpm, beatsPerBar, layers, redo, position, pass, speed, reverse,
volume, recording: { id, endsAt } | null, level, monitoring, input: { source, deviceId, label,
permission, channel, channels } }`, about 20 times a second while it plays, records or checks the input.
  `finished` carries a layer that just finished recording; `stopped` says why something stopped by
  itself.

Limits: 8 layers (undone ones count), loops of 0.25–60 seconds (32 bars at most), 30 recordings a
minute. A loop lives only while the tool is open; `keep()` or `save()` it to hold on to it.

## `lab.youtube` (older: use `lab.video`)

Still works for existing tools; new tools use `lab.video`, which also reads TikTok, Facebook and
Instagram links and lets the tool control the player. Declare `"permissions": ["youtube"]` to offer a video alongside the tool. The app displays a
Load YouTube video button and connects to YouTube only after the musician clicks it.

- `lab.youtube.videoId(source)` returns the video ID or `null`. Pass an ID or an HTTPS YouTube
  watch, short-link, embed, Shorts, or live link. Link timestamps and playlist parameters are ignored.
- `await lab.youtube.show(source, { start, end, loop, rate })` offers one video. Set `start` and
  `end` in seconds from the beginning of the video (fractions accepted, 0–86400, end > start).
  Set `loop: true` to repeat the passage or whole video. `rate` suggests the initial speed (1×
  is normal). YouTube limits playback to the rates it offers for each video and rounds an
  unsupported speed toward 1×. The promise resolves when the app accepts the offer.
- `await lab.youtube.hide()` dismisses the offer or closes the player.

```js
await lab.youtube.show("https://youtu.be/M7lc1UVf-VE", {
  start: 12.5,
  end: 28,
  loop: true,
  rate: 0.75,
});
```

Use the musician’s link when available, or ask them to paste one. YouTube must allow embedding
the video. Treat clip boundaries as practice cues rather than sample-accurate timings.
See [YouTube’s player parameters](https://developers.google.com/youtube/player_parameters).

## `lab.audio` (older: use `lab.media`)

Still works for existing tools, for audio files only; new tools use `lab.media`, which adds video,
transposing, focus, a gap, a speed trainer and pass counts.

Needs `"audio"` in the manifest `permissions`. The app plays a recording the musician opens from
their device, in its own panel above the tool, with pitch kept when slowed down. The tool never gets
the file: it controls the player and hears its state.

| API                                                      |                                                                                                                                                              |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `await offer({ start?, end?, rate?, loop?, prompt? })`   | Show the player, asking the musician to open a file (`prompt` says what for). `start`/`end` set a loop in seconds once a file is open.                       |
| `await hide()`                                           | Remove the player.                                                                                                                                           |
| `play()`, `pause()`, `seek(seconds)`                     | Control playback. `play()` may need the musician to press Play once first.                                                                                   |
| `setRange(start, end)`, `setLoop(on)`, `setRate(0.25–2)` | The passage, whether it repeats, and the speed.                                                                                                              |
| `state`                                                  | `{ loaded, name, duration, time, playing, rate, start, end, loop }`.                                                                                         |
| `peaks`                                                  | Loudest level (0–1) in each of up to 400 slices of the file, for drawing a waveform.                                                                         |
| `onChange(listener)`                                     | Called when a file loads, playback starts or stops, the range or speed changes, and about ten times a second while playing. Returns an unsubscribe function. |

```js
await lab.audio.offer({
  prompt: "Open the recording your teacher sent",
  loop: true,
});
lab.audio.onChange((s) => {
  if (s.loaded)
    status.textContent = `${s.name}: ${s.time.toFixed(1)} s of ${s.duration.toFixed(0)}`;
});
slowButton.onclick = () => lab.audio.setRate(0.75);
```

## `lab.clock`: musical time

Sample-accurate scheduling on the audio clock (Tone.js Transport). Always schedule sound with
the `time` you are given, and do visual updates inside `ui()`.

| API                                                                                                   |                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lab.clock.bpm`                                                                                       | Get/set the written tempo (20–400). The clock plays it times `speed`, and changing `speed` never changes it.                                                                                                                  |
| `lab.clock.speed`                                                                                     | Practice speed 0.25–2 (default 1): `0.7` plays every written tempo (bpm, tempo map, a range's tempo plan) at 70%. Show the player the effective BPM.                                                                          |
| `lab.clock.setTempoMap([{ bar, beat?, bpm?, meter? }, …])` / `.tempoAt(bar, beat?)` / `.meterAt(bar)` | Written tempo and time-signature changes through a piece, landing exactly on their beat (bars from 0). `meter` (`[3, 4]` or `{ beats, unit }`) starts a bar. `null` removes it. Loops replay the marks in their range. Below. |
| `lab.clock.setBpm(bpm, time?)`                                                                        | Set tempo; with `time` the change lands exactly on that beat.                                                                                                                                                                 |
| `lab.clock.rampTo(bpm, seconds)`                                                                      | Glide the tempo.                                                                                                                                                                                                              |
| `lab.clock.setMeter(beats, unit = 4)` / `.meter`                                                      | Time signature, e.g. `setMeter(3)`, `setMeter(6, 8)`; with meter marks in the tempo map, the meter before the first one.                                                                                                      |
| `lab.clock.swing` / `.setSwing(amount, "8n" \| "16n")`                                                | Swing 0–1.                                                                                                                                                                                                                    |
| `await lab.clock.start({ countIn })`                                                                  | Start, optionally with N bars of count-in clicks.                                                                                                                                                                             |
| `lab.clock.stop()` / `.pause()` / `.toggle()` / `.running`                                            | Transport control.                                                                                                                                                                                                            |
| `lab.clock.onBeat(cb, { duringCountIn })`                                                             | Call back on every beat of the bar's meter. Returns a cancel function.                                                                                                                                                        |
| `lab.clock.every(interval, cb)`                                                                       | Call back every `"8n"`, `"16n"`, `"8t"`, `"1m"` (each bar, in its own meter), …                                                                                                                                               |
| `lab.clock.on("start" \| "stop" \| "tempo" \| "meter", fn)`                                           | Events. Returns an unsubscribe function.                                                                                                                                                                                      |
| `lab.clock.position()` / `.now()`                                                                     | Current position and the scheduler's audio time (runs slightly ahead of what is heard).                                                                                                                                       |
| `lab.clock.inputTime()`                                                                               | Audio time of what the listener hears right now. Compare taps or key presses against callback `time` values to score timing.                                                                                                  |
| `lab.clock.setRange({ from, bars, repeat, tempo })` / `.range`                                        | Play or loop a range of bars instead of from bar 0 (below). `setRange(null)` goes back to the whole piece.                                                                                                                    |

The callback receives `{ time, bar, beat, step, bpm, writtenBpm, meter, countingIn, isDownbeat, pass, passStart, ui }`
(`meter` is this bar's `{ beats, unit }`).
`bpm` is what's being played (use it for timing maths: `60 / bpm` seconds per beat);
`writtenBpm` is the written tempo before the practice speed.
`bar` is negative during a count-in. `step` is the subdivision index within the bar (0–15 for
`"16n"` in 4/4). `pass` and `passStart` belong to ranges (below); without one, `pass` is 0.

```js
lab.clock.onBeat(({ time, beat, ui }) => {
  lab.sound.click(time, { accent: beat === 0 });
  ui(() => beats.highlight(beat));
});
```

### Meter changes

A tempo map can change the time signature as well as the tempo, so a passage in 4/4 with a bar of 3/4
counts, clicks and plays each bar in its own meter:

```js
lab.clock.setTempoMap([
  { bar: 0, bpm: 96 },
  { bar: 8, meter: [3, 4] }, // bar 8 on is in 3/4
  { bar: 10, meter: [4, 4], bpm: 104 }, // back to 4/4, a little faster
]);
lab.clock.onBeat(({ time, beat, meter }) =>
  lab.sound.click(time, { accent: beat === 0 }),
);
lab.clock.meterAt(9); // { beats: 3, unit: 4 }
```

A meter mark always starts a bar (a `beat` other than 0 is an error); a mark may have `bpm`, `meter` or
both. `onBeat`, `every("1m")`, ranges (`from`, `bars`), the count-in (in the first bar's meter),
`nextDownbeat()` and `lab.band` all follow the changes, and `"meter"` fires as each one is heard.
Other `every` intervals keep counting from bar 0. `lab.excerpt.tempoMap()` includes the excerpt's
meter changes.

### Ranges and loops: `lab.clock.setRange`

Start somewhere other than bar 0, or loop a few bars, on the same clock everything else uses:

```js
lab.clock.setRange({
  from: 4, // bar 4 (bars count from 0; show people bar + 1). Or { bar: 4, beat: 2 }.
  bars: 2, // length of one pass (or `beats: 6`); leave out to play on from `from`
  repeat: 4, // passes, then the clock stops itself (default: until stopped)
  tempo: { step: 4, to: 120 }, // +4 BPM at each pass boundary, held at 120 (or { start, step, to },
  // or { passes: [80, 90, 100] }); negative steps slow down
});
await lab.clock.start({ countIn: 1 }); // the count-in plays once, before the first pass
```

- Callbacks get the musical `bar`/`beat` inside the range, so code like
  `chords[bar % chords.length]` plays the right chord. `pass` counts passes from 0 and
  `passStart` is true on the first step of each one.
- `time` keeps increasing through every pass (the clock never jumps back), so collect expected
  notes from callbacks with their `pass` and `lab.score.match` scores across the whole loop,
  with `result.passes` giving each pass's tally.
- Tempo changes land exactly on the pass boundary; the first callback of a pass already sees
  the new `bpm`. The count-in plays at the first pass's tempo. When play stops, a range that
  changed the tempo puts back the tempo play was pressed at.
- Set the range before starting. Calling `setRange` while running restarts from the count-in,
  so only call it when the range really changes. It throws a readable error for a bad range.

Scoring a tap against the beat:

```js
const expected = [];
lab.clock.onBeat(({ time }) => expected.push(time));
document.addEventListener("keydown", () => {
  const now = lab.clock.inputTime();
  const nearest = expected.reduce((a, b) =>
    Math.abs(b - now) < Math.abs(a - now) ? b : a,
  );
  console.log(`${Math.round((now - nearest) * 1000)} ms`); // negative = early
});
```

## `lab.sound`: instruments

Pitches are note names (`"C4"`, `"F#3"`, `"Bb"`), MIDI numbers (0–127) or frequencies (≥ 128 Hz).
Durations are Tone times (`"8n"`, `"2n"`) or seconds. `time` defaults to now.

| API                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `click(time?, { accent, volume, sound })`                               | Metronome click. `sound`: `"beep"` (default) or `"wood"` (synthesized), `"woodblock"`, `"claves"`, `"rim"` (sampled).                                                                                                                                                                                                                                                                                                                                                                                                          |
| `note(pitch, duration?, time?, { instrument, velocity, glide, muted })` | One note. The default instrument is `"piano"`. Pitch is a note name (`"A4"`), a MIDI number, a frequency of 128 or more, or a frequency written `"82.4Hz"` (a bare number below 128 is a MIDI note, so a bass string at a reference other than 440 is written with `Hz`). `glide: { to, after?, over? }` slides the pitch to `to` (a bend, slide or slur), starting `after` seconds into the note (default 0) and taking `over` seconds (default 0.08). `muted: true` plays a dead note: a short scratch with a hint of pitch. |
| `notes(pitches, duration?, time?, opts)`                                | Several notes at once (`muted` works here too; `glide` is for `note` only).                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `hold(pitch, { instrument, velocity })`                                 | A note that sounds until you call the function it returns (a key held down; `<lab-keyboard sound>` uses it for computer keys). Stop releases it too.                                                                                                                                                                                                                                                                                                                                                                           |
| `chord("Cmaj7" \| pitches, duration?, time?, { octave, instrument })`   | A chord from a symbol, voiced upward.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `sequence(items, { gap, duration, time, instrument })`                  | Melody or arpeggio; `null` is a rest, a nested array is a chord. Returns the end time.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `drum(name, time?, { velocity })`                                       | A hit from the sampled drum kit (names below). A closed hi-hat cuts off an open one.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `await load(...names)`                                                  | Load sampled instruments and/or `"drums"` ahead of time. Call it when the tool starts or when the user picks an instrument.                                                                                                                                                                                                                                                                                                                                                                                                    |
| `isLoaded(name)`                                                        | Whether a sampled instrument or `"drums"` is ready.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `instruments` / `drums`                                                 | The available names.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `drone(pitch, { waveform, volume, fade })`                              | A synthesized sustained tone that never runs out. Returns `{ setPitch, setVolume, stop }`.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `volume`                                                                | Master volume 0–1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `cancelScheduled()`                                                     | Silence the music now: drop notes queued ahead, release playing ones, fade tails and echoes. Drones carry on. `lab.clock`'s stop and pause call it.                                                                                                                                                                                                                                                                                                                                                                            |
| `stopAll()`                                                             | Silence everything: `cancelScheduled()` and stop every drone.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

**Sampled instruments** (real recordings from MuseScore's SoundFont): `piano`, `electric-piano`,
`organ`, `vibraphone`, `marimba`, `nylon-guitar`, `steel-guitar`, `electric-guitar`,
`acoustic-bass`, `electric-bass`, `violin`, `cello`, `strings`, `choir`, `trumpet`, `trombone`,
`alto-sax`, `clarinet`, `flute`, `piccolo`, `oboe`, `bassoon`, `soprano-sax`, `tenor-sax`,
`baritone-sax`, `french-horn`, `tuba`, `viola`, `contrabass` (bowed double bass) and `banjo`. Each plays at
sounding pitch; for a transposing instrument's written notes see `lab.tuning`. Notes are held for up to about four seconds; for longer
reference tones use `drone`.

**Synthesized instruments**, always instant: `keys`, `synth`, `bass`, `pad`.

**Drums:** `kick`, `snare`, `rim`, `clap`, `hat`, `pedal-hat`, `openhat`, `tom-low`, `tom-mid`,
`tom-high`, `crash`, `ride`, `ride-bell`, `tambourine`, `cowbell`, `shaker`, `claves`,
`woodblock-high`, `woodblock-low`.

Samples download on first use (piano on the first click), and until they arrive a synth plays
instead. Call `lab.sound.load(...)` for every sampled instrument the tool uses, at startup or when
the user picks one: `lab.sound.load("cello", "drums")`.

## `lab.patterns`: reusable rhythms, grooves and melodies

Beat-relative events you build once and reuse: transpose, retempo, join, play on the clock,
and score. Events are `{ beat, duration?, velocity?, pitch?, drum?, chord? }` (beats from 0).

| Make                                                                                                                                                                                                                                                   |                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rhythm("x.x.X--.", { step, pitch?, drum?, chord? })`                                                                                                                                                                                                  | `x` note, `X` accent, `g` ghost note, `.` rest, `-` holds what came before (a note, or a rest after `.`); each character is `step` beats (default 0.25).                                                                |
| `drums({ kick: "x...x...", snare: "..x...x." }, { step: 0.5 })`                                                                                                                                                                                        | A groove, one grid per drum.                                                                                                                                                                                            |
| `melody(["C4", "E4", null, "G4"], { step: 0.5 })`                                                                                                                                                                                                      | Notes in a row; `null` is a rest.                                                                                                                                                                                       |
| `pattern(events, { beats })`                                                                                                                                                                                                                           | Anything else. `chord: true` means "the current chord" (comping).                                                                                                                                                       |
| `grooves.rock` … `pop`, `ballad`, `swing`, `bossa`, `funk`, `"hip-hop"`, `samba`, `reggae`, `train`, `shuffle`, `"afro 6/8"`, `waltz`, `gospel`, `"12/8 blues"`, `motown`, `disco`, `"cha-cha"`, `"jazz waltz"`, `country`, `fusion`                   | One bar of drums: 4/4, except `waltz` and `"jazz waltz"` (3 beats, for `setMeter(3)`); `shuffle`, `"afro 6/8"`, `gospel` and `"12/8 blues"` are in triplets.                                                            |
| `comping.sustain` … `pulse`, `charleston`, `"half notes"`, `anticipation`, `skank`, `bossa`, `shuffle`, `waltz`, `gospel`, `"12/8 blues"`, `offbeats`, `"cha-cha"`, `"jazz waltz"`, `country`, `funk`, `fusion`                                        | One bar of chord rhythm (`skank`: 2 and 4; `country`: 2, 4 and a push; `funk`: sixteenth stabs; `waltz`: beats 2 and 3, 3/4; `"jazz waltz"`: 1 and the off-beat of 2).                                                  |
| `styles["medium swing"]` … `"jazz waltz"`, `bossa`, `samba`, `"cha-cha"`, `"afro 6/8"`, `gospel`, `"slow blues"`, `shuffle`, `rock`, `pop`, `ballad`, `funk`, `"hip-hop"`, `motown`, `disco`, `reggae`, `country`, `train`, `waltz`, `fusion`, `blues` | `{ groove, comping, bass, beats }` that go together, for `lab.band({ style })`.                                                                                                                                         |
| `readStyle("medium swing, comping=pulse")`                                                                                                                                                                                                             | A style as text, as in a chart's `[B: …]`: a style name, then `groove=`, `comping=`, `bass=` (`roots`, `walking`, `two-beat`, `off`) changes. Returns `{ style?, groove?, comping?, bass? }`; throws for unknown names. |
| `rhythms.tresillo` … `quarters`, `eighths`, `"son clave"`, `"rumba clave"`, `backbeat`, `offbeats`                                                                                                                                                     | Rhythm cells.                                                                                                                                                                                                           |
| `transposeChord("Dm7", 2)`                                                                                                                                                                                                                             | `"Em7"` (keeps quality and slash bass).                                                                                                                                                                                 |

A pattern has `events`, `beats`, and returns new patterns from `transpose(semitones)`,
`stretch(factor)` (2 = half speed), `shift(beats)`, `then(other)`, `repeat(n)`,
`slice(from, to)`, `filter(fn)`. `at(time, bpm)` gives events with audio `time` and `duration`
in seconds; `expected({ start, bpm, bar, beatsPerBar, pass })` gives notes for
`lab.score.match` (each `id` is the event index). Call and response: play a phrase, then
expect it back one phrase later:

```js
const call = lab.patterns.rhythm("x.x.xx.x", { step: 0.5, drum: "rim" });
lab.clock.onBeat(({ time, bar, beat, bpm }) => {
  if (beat !== 0) return;
  if (bar % 2 === 0)
    lab.parts.create("call").play(call, time, bpm); // bandmate plays
  else expected.push(...call.expected({ start: time, bpm, bar })); // you answer
});
```

## `lab.parts` and `lab.band`: backing parts

`lab.parts.create(name, { volume, instrument })` makes a named layer with the same calls as
`lab.sound` (`note`, `notes`, `chord`, `drum`, `click`) plus `play(pattern, time, bpm,
{ chord, instrument })`. Each part has `mute(on = true)`, `unmute()`, `solo(on = true)`,
`volume` (0–1, scales velocity), `muted`, `soloed` and `audible(time)`. While any part is soloed
only soloed parts play. **While the clock runs, mute and solo land on the next downbeat** (or the
start of the next pass in a range), so the band drops out and comes back in time; pass
`{ now: true }` to change at once. `lab.parts.muteAll(on)`, `lab.parts.unsolo()`,
`lab.parts.get(name)`, `lab.parts.all`.

**Effects:** `part.effects({ eq, reverb, delay, drive })` puts EQ, reverb, delay and drive on a whole
part (one chain for all its notes, built only when an effect is first turned on). `eq: { low, mid,
high }` in dB (−24 to +12); `reverb` 0–1 (send to one shared short room); `delay: { time, feedback,
wet }` (`time` a Tone time like `"8n"` or seconds up to 1.5, set from the tempo when given; `feedback`
0–0.9) or just a wet level 0–1 (`"8n"`, feedback 0.3); `drive` 0–1. Anything left out stays as it
was; `null` or `0` turns that effect off. Returns the part's effects; `part.effects()` reads them.
`band.effects(...)` does the same for the band's chords, bass and drums together (a band part given
its own effects uses those). Clicks stay dry. The reverb takes a moment to build: until then notes
play dry, and `await part.effectsReady()` waits for it.

```js
const lead = lab.parts.create("lead", { instrument: "electric-guitar" });
lead.effects({
  drive: 0.4,
  delay: { time: "8n.", feedback: 0.35, wet: 0.25 },
  reverb: 0.2,
});
const band = lab.band({ chords: ["Am7", "D7"], style: "bossa" });
band.effects({ reverb: 0.25, eq: { high: -3 } });
reverbSlider.oninput = () =>
  band.effects({ reverb: Number(reverbSlider.value) });
```

`lab.clock.nextDownbeat()` gives the audio time of that next downbeat (null when stopped).

`lab.band(options)` is a ready backing band on the clock, made of the parts `"chords"`,
`"bass"`, `"drums"` and `"click"`:

```js
const band = lab.band({
  chords: ["Dm7", "G7", "Cmaj7", "Cmaj7"],
  barsPerChord: 1,
  style: "medium swing", // a name from lab.patterns.styles: groove, comping and bass together
  groove: "swing", // a name from lab.patterns.grooves, a pattern, or "off" (wins over the style)
  comping: "charleston", // a name from lab.patterns.comping, a pattern, or "off"
  bass: true,
  click: false,
  instrument: "piano",
  bassInstrument: "acoustic-bass",
  crash: true,
});
band.set({ groove: "bossa" }); // change anything; applies from the next beat
band.parts.drums.mute(); // the drums drop out at the next downbeat
band.chordAt(bar, beat); // the chord at a bar (and beat)
band.sectionAt(bar);
band.styleAt(bar); // the chart section, and what plays there
band.remove(); // take the band off the clock
```

**The band plays like a band** (`feel: "human"`, the default). It doesn't just repeat the
patterns: the pianist voices each chord the way the style does (rootless voicings in jazz and bossa,
shells in blues, triad inversions in pop, power chords in rock, drop-2 in ballads, fourths in
fusion) and moves to the nearest voicing of the next chord; varies the comping rhythm bar to bar and
sometimes pushes the next chord in early; the bassist plays the style's line (pop, rock, funk with dead
notes, bossa, Motown, boogie, reggae, disco, walking…) with approach notes into each change; the
drummer plays dynamics, ghost notes and a fill at the end of every 4- and 8-bar phrase, with a crash
on the next downbeat. Off-beats swing in swing styles (or by `lab.clock.setSwing`), each player sits a
little ahead of or behind the beat, and the band gets a little room reverb. It's repeatable: the same
bar always plays the same way.

- **Use `feel: "strict"` when timing must be exact** (a rhythm-accuracy drill that plays the band as
  the reference): every part exactly on the grid, the written comping every bar, chords in root position.
  `humanize: 0.5` keeps the arrangement but halves the timing and dynamics feel; `room: 0` is dry.
  Grading the _player_ never depends on the band's feel: score against your own expected notes.
- **Don't write your own synth, comping or bass logic for a backing track:** give `lab.band` the
  chords and a style; set `instrument` (`"piano"`, `"electric-piano"`, `"organ"`,
  `"electric-guitar"`, `"nylon-guitar"`…) and `bassInstrument` (`"acoustic-bass"` for jazz).
- If the arranger ever fails, the band plays that bar the plain way, so a tool never goes silent.

`bass: "walking"` plays a walking line, one note a beat: the root, then a way through the chord's
tones, its scale (Dorian on minor chords, Mixolydian on dominants, …) or chromatic steps, and an
approach into the next chord from a half step below or above, or from its fifth (`true` or `"roots"`
plays the style's own line, roots on 1 and 3 with `feel: "strict"`; `"two-beat"` plays the root on 1 and the fifth below on 3, as in country; or name a line: `"pop"`, `"rock"`, `"funk"`, `"bossa"`, `"latin"`, `"reggae"`, `"motown"`, `"ballad"`, `"disco"`, `"boogie"`, `"hip-hop"`). The line changes shape from bar to bar. Instead of
`chords`, give a **chord chart** with several chords in a bar, repeats and endings, and change the
style per **section** (by the chart's `[A]` names):

```js
lab.band({
  chart:
    "[A] |: Dm7 | G7 | 1. Cmaj7 | A7 :| 2. Cmaj7 / / C7 | [B] Fmaj7 | Bb7 | Em7 | A7 |",
  style: "medium swing",
  sections: { B: { style: "bossa" } }, // anything a section leaves out comes from the band's own
});
```

The chart can name a section's style itself: `"[A: bossa] | Cmaj7 | A7 | [B: medium swing] | Em7 | A7 |"`
(every `[A]` then plays bossa). The tool's `sections` win over the chart's, setting by setting. A
section's settings (`style`, `groove`, `comping`, `bass`, `instrument`, `bassInstrument`) apply from
its first bar until the next `[mark]`, with a crash where the style changes. A part turned off on the
band (`groove` or `comping: "off"`, `bass: false`) stays off in every section, so a player can take it over. A section name the chart
doesn't have throws a RangeError naming the ones it has; `set({ chart })` checks them again (pass
`sections: null` to drop them). With meter changes in the tempo map, the band plays each bar in its
meter and fits a chart bar's chords to it; a chart with time signatures gives those changes as
`chart.meterMap`: `lab.clock.setTempoMap([...chart.meterMap, { bar: 0, bpm: 120 }])`.

## `lab.music`: the music engine (arrangements as data)

What `lab.band` plays, as plain data, for tools that draw, export or play it themselves. Pure and
repeatable (`seed`).

| Call                                                                    | Returns                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `arrange({ chords, style, barsPerChord, bars, beats, humanize, seed })` | Events `{ bar, beat, nudge, duration, velocity, role, drum? , notes?, chord?, muted?, strum? }`: `role` is `"drums"`, `"bass"` or `"comp"`; `beat` is swung, from the bar's start; `nudge` is seconds of feel; `duration` in beats; `notes` MIDI numbers.                                                                                                                                                                                   |
| `toTracks(events, { bpm, beatsPerBar, instrument, bassInstrument })`    | Three tracks for `lab.notation.toMidi({ bpm, tracks })`.                                                                                                                                                                                                                                                                                                                                                                                    |
| `voice("G7", { style, range, previous })`                               | One voicing as MIDI notes, nearest `previous`. `style`: `"rootless"`, `"shell"`, `"triads"`, `"close"`, `"open"` (drop-2), `"power"`, `"quartal"`. `range` `[low, high]` MIDI (default 48–79).                                                                                                                                                                                                                                              |
| `voiceProgression(["Dm7", "G7", "Cmaj7"], { style, range })`            | A voice-led voicing per chord.                                                                                                                                                                                                                                                                                                                                                                                                              |
| `bassLine(style, chord, nextChord, { beats, bar, previous })`           | `{ beat, midi, duration, velocity, muted? }` for one chord.                                                                                                                                                                                                                                                                                                                                                                                 |
| `phrase({ chords, bars, scale, beatsPerBar, range, density, seed })`    | A melodic exercise over the chords: a motif and its answer (same rhythm, opposite direction), chord tones on strong beats, steps through `scale` between them, ending on the last chord's root. `{ notes: [{ beat, duration, midi, note, chord, chordTone }], motifBars, bars }`. `density`: `"sparse"` (default) or `"busy"`; `range` default 60–79. Use it for play-back, sing-back or sight-reading lines instead of random scale notes. |
| `feels`, `feelFor(style)`                                               | Each style's swing, timing, voicing, bass and fill settings.                                                                                                                                                                                                                                                                                                                                                                                |

```js
// Your own comping part, voiced like a pianist and moving smoothly.
let last = null;
lab.clock.onBeat(({ time, beat, bar }) => {
  if (beat !== 0) return;
  last = lab.music.voice(chords[bar % chords.length], {
    style: "rootless",
    previous: last,
  });
  comp.notes(last, "2n", time);
});
// Save the backing as a MIDI file (from a button; needs "export" in the manifest).
const events = lab.music.arrange({
  chords: ["Am7", "D7"],
  style: "bossa",
  bars: 8,
});
await lab.export({
  name: "Bossa backing",
  type: "midi",
  data: lab.notation.toMidi({
    bpm: 120,
    tracks: lab.music.toTracks(events, { bpm: 120 }),
  }),
});
// A four-bar line to play back: chord tones on the beat, answered in bars 3–4.
const line = lab.music.phrase({
  chords: ["Dm7", "G7", "Cmaj7", "Cmaj7"],
  seed: round,
}); // a new line each round
```

## `lab.charts`: chord charts

`lab.charts.parse(text, { beatsPerBar = 4 })` reads a chart as musicians write it. `|` separates
bars; chords in a bar share it evenly (`| C G |`); `/` holds the previous chord one more share
(`| C / / G7 |` is three beats of C); `%` repeats the bar; `N.C.` is no chord; `[A]` names a section
and `[B: bossa]` (or `[B: medium swing, comping=pulse]`, as `lab.patterns.readStyle` reads) gives it a
style; `|: … :|` plays the bars twice; `1.` and `2.` start first and second endings; a time signature at
the start of a bar (`| 3/4 Am / G |`, `| 6/8 C |`) changes the meter from there. It returns
`{ bars: [{ chords: [{ symbol, beat, beats }], section?, style?, meter? }], beatsPerBar,
sections: [{ name, bar, style? }], chordAt(bar, beat), styleAt(bar), meterAt(bar), meterMap }` with
repeats written out (bars in playing order; `chordAt` loops). `styleAt` is the style written for the
bar's section (or null); `meterMap` is the time-signature changes as `lab.clock.setTempoMap` marks
(empty when the meter never changes). Anything it
can't read throws a RangeError naming the bar, e.g. `bar 2: "Q7" isn't a chord symbol`: show it.

## `lab.theory`: music theory

All of [tonal](https://github.com/tonaljs/tonal) (`Note`, `Chord`, `Scale`, `Interval`, `Key`,
`Progression`, `RomanNumeral`, …) plus:

- `chordNotes("Dm7", 3)` gives `["D3","F3","A3","C4"]`
- `scaleNotes("A minor pentatonic", 3, octaves = 1)` gives `["A3","C4","D4","E4","G4","A4"]`
- `intervalName(7)` gives `"perfect 5th"`
- `noteName(61, { flats: true, octave: false })` gives `"Db"`
- `chordTimeline(notes)` estimates the chords in Basic Pitch transcriptions: triads, 7, maj7, m7, m7b5, dim, dim7, aug, sus2, sus4, 7sus4, 6, m6 and add9, with the bass for slash chords (`C/E`, `C/B`), smoothed over time so a chord holds through a passing note. Returns `[{ time, end, text, root, quality, bass }]` (`root` and `bass` are pitch classes, `bass` is null when it's the root), ready for a media lane; respell `root`/`bass` to transpose. Rests and uncertain harmony leave gaps.
- `chordsIn(notes, { window = 0.12, minVelocity = 0.25 })` groups transcribed notes that start together
  and names them: `[{ time, midi: [60, 64, 67], names: ["CM", …] }]` (`names` is `[]` for a single
  note). Quiet notes, usually overtones, are left out.

### Note names in any system

- `noteLabel(note, { names = "letter", key = "C", octave, middleC = 4 })` names a note the way a
  musician reads it. `note` is a name (`"F#4"`, `"Bb3"`, `"C##5"`, or a pitch class like `"Eb"`),
  kept as spelled, or a MIDI number, spelled as the key spells it (its scale and, in minor, the
  raised 6th and 7th; other notes with sharps, or flats in a flat key). `key`: `"G"`, `"Eb"`, `"Em"`,
  `"c"` (lowercase = minor), `"C minor"`. Throws `RangeError` on a bad note, key or option.

| `names`           | `"C#4"`        | `"Bb3"`           | Notes                                                                                                                                                                                                                 |
| ----------------- | -------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"letter"`        | `C♯4`          | `B♭3`             | Double sharps and flats are `𝄪` and `𝄫`.                                                                                                                                                                              |
| `"german"`        | `Cis4`         | `B3`              | H = B, B = B♭; Es, As, Heses, Asas, Fisis.                                                                                                                                                                            |
| `"solfege"`       | `Do♯4`         | `Si♭3`            | Fixed do, Si.                                                                                                                                                                                                         |
| `"solfege-ti"`    | `Do♯4`         | `Ti♭3`            | Fixed do, Ti.                                                                                                                                                                                                         |
| `"ut"`            | `Ut♯4`         | `Si♭3`            | Ut for Do.                                                                                                                                                                                                            |
| `"movable-do"`    | `Di` (in C)    | `Li` (in C)       | Do = the tonic. One syllable per pitch, spelling ignored: the key's notes plain, others raised (Di Ri Fi Si Li). Minor is Do-based: Do Re Me Fa Sol Le Te, raised 7th Ti.                                             |
| `"movable-do-la"` | `Di` (in a)    | `Li` (in a)       | As `movable-do`, but a minor key's tonic is La (Do = the relative major's tonic); the raised 7th is Si.                                                                                                               |
| `"chromatic-do"`  | `Di` (in C)    | `Te` (in C)       | Follows the spelling: raised Di Ri Fi Si Li, lowered Ra Me Se Le Te, measured from the tonic's major scale (so E♭ in c is Me). Others get a sign: `Mi♯`. MIDI numbers: the key's notes, else sharps.                  |
| `"degree"`        | `♯1` (in C)    | `♭7` (in C)       | `"1"`…`"7"` against the key's major or natural minor scale.                                                                                                                                                           |
| `"degree-name"`   | `raised tonic` | `subtonic` (in C) | tonic, supertonic, mediant, subdominant, dominant, submediant; the 7th is `leading tone` a half step below the tonic (major, or raised in minor) and `subtonic` a whole step below. Others: `raised …` / `lowered …`. |
| `"integer"`       | `1`            | `t`               | C = 0 always; 10 = `t`, 11 = `e`.                                                                                                                                                                                     |

- `octave`: `"scientific"` (`C♯4`), `"helmholtz"` (C2 → `C`, C1 → `C,`, C0 → `C,,`, C3 → `c`,
  C4 → `c′`, C5 → `c″`, C6 → `c‴`; letters and German only, other fixed systems write the scientific
  number instead) or `"none"`. Default: scientific when the note has an octave (MIDI numbers do), else
  none. The relative systems (`movable-do`, `movable-do-la`, `chromatic-do`) add one only with
  `octave: "scientific"`; `degree`, `degree-name` and `integer` never do. `middleC: 3` names middle C
  `C3` (Yamaha), `5` names it `C5`; it moves only the scientific number.
- `octaveName("A2")` gives `"great"`: `subcontra`, `contra`, `great`, `small`, `one-line` (middle C),
  `two-line` … `five-line` for octaves 0–8. Takes a name with an octave or a MIDI number.
- `namingSystems`: `[{ id, label, example }]` for a settings menu, e.g.
  `{ id: "german", label: "German (H for B)", example: "C D E Fis B H" }`.

```js
const names = lab.settings.get("names"); // one of lab.theory.namingSystems' ids
label.textContent = lab.theory.noteLabel(note, { names, key: "G" });
```

### Roman numerals

- `numeral(symbol, key, { octave = 3 })` spells a Roman numeral in a key:
  `numeral("V65/V", "C")` gives `{ symbol: "V65/V", key: "C major", root: "D", bass: "F#", quality: "7",
chord: "D7/F#", notes: ["F#","A","C","D"], pitches: ["F#3","A3","C4","D4"], inversion: 1, figure: "65",
kind: "secondary" }`. `notes` are spelled pitch classes, bass first, then upward in close position;
  `pitches` put the bass in `octave`. `quality` is a tonal chord type (`""`, `"m"`, `"dim"`, `"aug"`,
  `"7"`, `"maj7"`, `"m7"`, `"m7b5"`, `"dim7"`, `"mMaj7"`). `kind`: `"diatonic"`, `"secondary"`,
  `"borrowed"` (an accidental prefix, or notes from outside the key), `"neapolitan"` or
  `"augmented-sixth"`. `key`: `"C"` (major), `"c"`, `"Cm"` or `"C minor"`. Throws `RangeError` with a
  hint when it can't read the symbol.
  - Case gives major or minor; `o`/`°` diminished, `ø` half-diminished, `+` augmented.
  - Figures: none (or `53`), `6` (`63`), `64`, `7`, `65`, `43`, `42` (`2`); `6/5` style works too.
  - Sevenths: `o7` is fully diminished, `ø7` half-diminished, `M7`/`maj7` a major seventh. Otherwise a
    major triad on V, on a secondary target or with an accidental prefix gets a dominant 7th, and the
    rest the key's own seventh (`I7` in C is Cmaj7, `IV7` is Fmaj7). A chord from outside the key gets
    its usual seventh (`iv7` in C is Fm7).
  - Minor uses natural minor, with the raised leading tone for `V` and `vii°` (`viio7` in c is
    B D F A♭); `VII` is B♭.
  - `b`/`♭`/`#`/`♯` prefixes are measured from the tonic's major scale: `bVII` in C is B♭ D F, `#ivo7`
    is F♯ A C E♭.
  - Secondary chords: `V/V`, `V7/ii`, `viio7/V`, `viiø7/V`, `IV/IV`, `V65/V`; the target's case picks a
    major or minor key (`V/ii` in C is A C♯ E).
  - `N`, `N6`: the Neapolitan (♭II, `N6` in C is F A♭ D♭).
  - Augmented sixths, ♭6 in the bass: `It6` (`It+6`), `Fr43` (`Fr6`, `Fr+6`), `Ger65` (`Gr6`, `Ger+6`,
    `Gr+6`), `Sw43` (`Sw6`, `Swiss`). In C: A♭ C F♯; A♭ C D F♯; A♭ C E♭ F♯; A♭ C D♯ F♯. Their `chord`
    and `quality` are the label (`"Ger+6"`), `root` is the bass.
  - `symbol` comes back written one way: `°`, `ø`, `♭`, `♯`, and the canonical augmented-sixth name
    (`"viio7"` → `"vii°7"`, `"Gr+6"` → `"Ger65"`).
- `analyze(notes, key)` names the numeral of some notes, lowest first, or `null`:
  `analyze(["F3","Ab3","Db4"], "C")` gives `{ numeral: "N6", chord: "Db/F", inversion: 1, kind: "neapolitan" }`.
  Names are compared by spelling (so A♭ C E♭ F♯ is `Ger65`, not A♭7); MIDI numbers by pitch class
  (the lowest is the bass), so an enharmonic chord gets the first match below. Doubled notes are fine;
  a chord missing a note isn't matched.
- `numerals(key, { sevenths = true, inversions = true, kinds })` lists every numeral `analyze` can
  return in that key, in the order it tries them: diatonic triads and sevenths, secondary `V`, `V7`,
  `vii°`, `vii°7`, `viiø7` of each major or minor triad in the key (not I/i), borrowed chords
  (major: `i ii° ♭III iv v ♭VI ♭VII iiø7 iv7 vii°7 ♭VII7`; minor: `I ii IV ii7 IV7 viiø7`), `N`, `N6`,
  `It6`, `Fr43`, `Ger65`, `Sw43`. A numeral that spells the same notes as an earlier one is left out
  (`V/IV` in C is `I`). Diatonic major sevenths are written `IM7`, `IVM7` (minor: `IIIM7`, `VIM7`).
  `inversions: false` keeps root positions (and `N6`); `kinds: ["diatonic"]` keeps only those.

```js
const key = lab.random.pick(["C", "G", "F", "a", "d"]);
const symbol = lab.random.pick(
  lab.theory.numerals(key, { kinds: ["diatonic", "secondary"] }),
);
lab.sound.notes(lab.theory.numeral(symbol, key).pitches); // ask: which numeral was that?
```

### Twelve-tone rows

- `toneRow(row, { labels = "relative", flats })`: `row` is 12 different pitch classes, as names
  (`"Bb"`) or numbers 0–11 (`"t"` and `"e"` work, so does one string `"0 e 7 8 3 1 2 t 6 5 4 9"`);
  anything else throws `RangeError`. Returns `{ row, matrix, names, labels, forms }`: `matrix` is
  12×12 numbers (C = 0) with the row across the top and its inversion down the left; `names` the same
  spelled (sharps, or flats with `flats: true`); `labels.rows` (`"P0"`, …), `labels.retrogrades`
  (`"R0"`, each row read right to left), `labels.columns` (`"I0"`, …) and
  `labels.retrogradeInversions` (`"RI0"`, each column read bottom to top); `forms` every one of the 48
  by label (`forms.RI5`). `labels: "relative"` numbers from the row's first note (P0 is the row as
  given); `"fixed"` from C (a row starting on G is P7).

## `lab.voicings`: chord shapes for real instruments

| API                                                             |                                                                                                                                                                                                                                                |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `keyboard("Cmaj7", { inversion, octave, range })`               | Close-position voicing, e.g. inversion 1 → `["E4","G4","B4","C5"]`. Slash chords put the bass lowest. `range` (default `["C3","C6"]`) moves it by octaves to fit.                                                                              |
| `keyboardVoicings(symbol, { range })`                           | Every inversion that fits the range, lowest first.                                                                                                                                                                                             |
| `guitar("Bm", { tuning, maxFret, maxSpan, rootInBass, limit })` | Playable shapes, easiest first: `{ frets: [null,2,4,4,3,2], notes, position, span }` (lowest string first, `null` = not played, 0 = open). Any fretted instrument via `tuning`, e.g. ukulele `["G4","C4","E4","A4"]` with `rootInBass: false`. |
| `voiceLead(["Dm7","G7","Cmaj7"], { range })`                    | Keyboard voicings for a progression with the least total movement. `{ instrument: "guitar", ...guitarOptions }` returns shapes.                                                                                                                |
| `nearest(previous, candidates)` / `movement(a, b)`              | The candidate closest to the previous voicing; semitones moved.                                                                                                                                                                                |
| `chordParts(symbol)`                                            | `{ root, bass, tones, fifth }` as pitch classes 0–11.                                                                                                                                                                                          |

Show shapes with `<lab-fretboard>` (`mark({ string, fret })`, string 0 = lowest) and voicings
with `<lab-keyboard>` (`highlight(notes)`); play them with `lab.sound.notes(voicing)`.

## `lab.random`

`next()`, `int(min, max)`, `float(min, max)`, `chance(p)`, `pick(list)`, `pickNew(list, previous)`,
`shuffle(list)`, `sample(list, n)`.

`lab.random.seeded(seed)` returns the same helpers driven by a seed (text or number), so an
exercise can be repeated exactly: a benchmark, an assignment, a drill a teacher shares. Offer a
"seed" or "passage number" setting and generate from it:

```js
const rng = lab.random.seeded(`${level}-${lab.settings.get("passage")}`);
const bar = Array.from({ length: 4 }, () => rng.pick(cells)); // same passage every time
```

## `lab.randomizer`: progressions, rhythms and licks

Rolls that still move like music, for the kind of practice a chord randomizer or rhythm dice gives
you. The same seed and options always return the same roll. Make a new seeded randomizer for each
roll; a second call on the same object continues the sequence.

```js
const roll = lab.randomizer.seeded(lab.settings.get("passage")).prompt({
  key: "G", // omit to pick a common key
  mode: "major", // or "minor"
  level: "diatonic", // "simple" (I–IV–V), "diatonic", "sevenths", "color"
  bars: 4,
  subdivision: "eighth", // "eighth", "sixteenth" or "triplet"
  density: "medium", // "sparse", "medium" or "busy"
});
// roll.progression.chords: [{ numeral: "I", symbol: "G", function: "tonic", degree: 0 }, …]
// roll.rhythm.grid is a lab.patterns.rhythm grid ("x" hit, "-" hold, "." rest)
// roll.melody.staff is staff tokens ("B4:1/2", "z:1/4") for <lab-staff> or <lab-score>
```

| Call                                                             | Returns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `progression({ key, mode, level, bars, locked, seed })`          | Chords in one key, built from common progressions picked at random by weight (I–V–vi–IV, I–vi–IV–V, I–vi–ii–V, I–IV–I–V, i–VI–iv–V, i–iv–VI–V…), four chords to a phrase (5 is 3 + 2). Each phrase starts on the tonic and ends on V or IV, so it resolves (V–I or IV–I) into the next phrase and back to the start; no chord comes twice in a row. A phrase whose locks no common progression fits is filled by tonic–predominant–dominant pull instead, still ending on a chord that leads on. `locked: ["I", null, "V"]` keeps those numerals and rolls the rest. "simple" is only I, IV and V (i, iv and a major V in minor). "sevenths" uses the diatonic sevenths. "color" starts from triads and may replace a chord with `V7` of the next chord, a borrowed `iv` or `bVII` in major, or a borrowed major `IV` in minor. |
| `rhythm({ beats, subdivision, density, rests, ties, seed })`     | One bar. `cells` are `{ beat, duration, rest }`. `grid` plays with `lab.patterns.rhythm(grid, { step })` — `step` is 1/2, 1/4 or 1/3. `ties: false` keeps each note inside one beat.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `melody({ key, mode, range, motion, rhythm, endOnTonic, seed })` | A scale lick. Major uses the major scale, minor the natural minor. `motion` is "step", "mixed" or "leap". `range` is MIDI notes, default 60–72. Rests follow `rhythm`. The last note is the tonic when the range has one.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `prompt({ ...progression, ...rhythm, motion, range })`           | All three. The lick uses the rolled key and the one-bar rhythm, so you can repeat it over the changes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `seeded(seed)`                                                   | A randomizer whose sequence starts at `seed` (text or a number).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

`bars` is clamped to 1–16 and `beats` to 1–12. An unknown key, level or numeral throws `RangeError`.
Minor V and vii° use the harmonic minor, so the dominant is major. A locked numeral can be a triad
(`"IV"`), a seventh (`"ii7"`, `"im7"`), a secondary dominant (`"V7/ii"`) or a borrowed chord
(`"iv"`, `"bVII"`, `"bVI"`, or `"IV"` in minor).

## `lab.notation`: staff notation

- `await lab.notation.staff(el, ["C4", ["E4","G4"], null, "|", "D4"], { clef, key, meter, length, labels, split })`.
  Clefs (`lab.notation.clefs`): `treble`, `bass`, `alto`, `tenor`, `treble-8` (guitar, an octave
  down), `percussion`, the C clefs `soprano` (line 1), `mezzo-soprano` (line 2) and `baritone-c`
  (line 5), the F clefs `baritone` (line 3) and `sub-bass` (line 5), `french-violin` (G clef on
  line 1), and `grand`; the same names work in `<lab-staff clef>`, `<lab-staff-input clef>` and
  `<lab-score clef>` (every one but `grand`). `lab.notation.clefTopLine(clef)` gives the note on a
  clef's top line (`"D5"` for soprano), handy for placing notes on the staff.
  **Key signatures** draw in the right place on `treble`, `treble-8`, `bass`, `alto`, `tenor` and
  `grand` only. On the six rarer clefs abcjs puts the sharps or flats where treble or alto clef would,
  so there leave `key` off and let each note carry its own accidental (the staff readers do this).
- **Grand staff:** `clef: "grand"` draws a treble and a bass staff joined by a brace, as piano music is
  written. Each note goes on the treble staff from `split` (default `"C4"`, middle C) up and on the
  bass staff below it; a chord can sit on both. Each staff spells its own accidentals. Tab doesn't go
  under a grand staff. `<lab-score>` follows one staff, so use two of them (one per hand) instead.
- **Labels under notes:** `labels: ["I", "V6/5", null, "^top"]` writes text under each note, chord or rest
  in order (bar lines don't count): Roman numerals, figures, scale degrees, interval numbers. `null`,
  `""` or `"-"` skips one; a label starting with `^` goes above the staff. On the grand staff labels sit
  under the bass staff (or above the treble one with `^`). `<lab-staff labels="I IV V6/5 I">` and
  `<lab-score labels>` take them as words (`-` for none, `_` for a space), and `staff.show(notes, labels)`
  sets both.
- `await lab.notation.render(el, abcString)` renders any [ABC notation](https://abcnotation.com/).
- `lab.notation.notesToAbc(items, options)` and `noteToAbc("C#4")` (gives `"^C"`)
- **Notes sound as written, whatever the key.** `notesToAbc`, `lab.notation.staff`, `<lab-staff notes>`
  and `<lab-score notes>` spell each note against the key signature the way it's written on paper:
  with `key="G"`, `F4` is F natural (drawn with a natural sign) and `F#4` is drawn with no sign; with
  `key="F"`, `B4` gets a natural and `Bb4` none. A sign lasts until the bar line, so a later note in the
  bar is spelled against it (`F#4 F4` in C draws a natural on the second). Keys are what ABC's `K:`
  takes: `G`, `Bb`, `Em`, `F#m`, `D dor`, `Amix`. `lab.notation.keySignature("D")` gives
  `{ F: "#", C: "#", … }`. Raw `abc` is drawn as given.
- Lengths: a note, chord or rest can carry a length after a colon, in beats (quarter notes, or
  units of `length`): `"E4:2"` is a half note, `"z:1/2"` an eighth rest, `["C4","E4","G4:3/2"]` a
  dotted-quarter chord. The same works in `<lab-staff notes>` and `<lab-score notes>`
  (`"C4+E4+G4:3/2"`), and it's what `<lab-staff-input>` writes.
- **Guitar and bass tab** under the staff: `lab.notation.staff(el, items, { tab: "guitar", tuning,
capo })`, or `tab="guitar"` / `tab="bass"` (with `tuning="D2 A2 D3 G3 B3 E4"` and `capo="2"`) on
  `<lab-staff>` and `<lab-score>`. The tuning is in sounding pitch, lowest string first, as
  `<lab-fretboard tuning>` takes it; the music is written an octave above where it sounds, as guitar
  and bass music is (guitar's open low E is written `E3`, bass's `E2`). Each note goes on the highest
  string that can play it (open position), and in `<lab-score>` the fret numbers take the same
  marks, playhead and `hide` as their notes. To choose the string and fret, or show tab without
  the staff, or to draw bends, slides, hammer-ons and pull-offs, use `<lab-tab>` (below). `lab.notation.tablature(tab, { tuning, capo })` gives the raw abcjs option for
  `lab.notation.render`.
- **MIDI files:** `lab.notation.toMidi(notes, { bpm, meter, instrument, title })` gives the bytes of
  a Standard MIDI File to save with `lab.export`. See [`lab.export`](#labexport-saving-files).

## `lab.mic`: hearing the player

Needs `"permissions": ["microphone"]` in the manifest. The app listens on the tool's behalf and
sends only musical events (pitch, attacks, level), never raw audio. Call `start()` from a click;
the browser asks the user the first time. The app shows a "Listening" indicator with a Stop
button while it's on.

| API                                                                    |                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `await lab.mic.start()` / `lab.mic.stop()` / `lab.mic.active`          | Start or stop listening. `start` throws a readable error if the user refuses, and waits up to a minute for the browser's prompt. `stop()` always turns the microphone off, even if `active` is false (say, after a `start` that failed).                                                                                                            |
| `await lab.mic.start({ chords: true })` / `lab.mic.onChordPitches(cb)` | Start in polyphonic mode to receive simultaneous MIDI pitches roughly every 80 ms, including an empty array during silence. This mode runs until stopped, sends pitches only, and replaces the single-pitch, level and onset readings for that session. Stop before changing modes.                                                                 |
| `lab.mic.onPitch(cb)`                                                  | ~40 times a second while a clear pitch sounds: `{ hz, note, midi, cents, clarity, time }`. `cents` is from the nearest note (−50…+50) at A4 = 440, equal temperament; after `lab.tuning.set(…)` they follow that tuning and readings also carry `name` (written pitch, named as asked) and `written` (MIDI). `note` and `midi` stay sounding pitch. |
| `lab.mic.onOnset(cb)`                                                  | Each attack (clap, pluck, tongued or struck note): `{ time, level }`.                                                                                                                                                                                                                                                                               |
| `lab.mic.pitch` / `lab.mic.level`                                      | The latest pitch (or `null` when silent) and loudness 0–1.                                                                                                                                                                                                                                                                                          |
| `lab.mic.onChange(cb)`                                                 | Listening started (`true`) or stopped (`false`), including by the user.                                                                                                                                                                                                                                                                             |
| `lab.mic.latency`                                                      | Seconds subtracted from mic times to correct this device's delay. Starts at the musician's measured value (0 if never measured). Don't set it yourself unless you offer a manual nudge.                                                                                                                                                             |
| `await lab.mic.calibrate()`                                            | Measure this device's latency: the app plays 8 clicks through the speakers and listens (~7 s). Resolves `{ ok: true, latencyMs, spreadMs, heard, clicks }` or `{ ok: false, reason: "not-heard" \| "inconsistent", message, heard, clicks }`. A good result is saved for every tool on the device and applied at once.                              |

`time` values are on the same clock as clock callbacks, so a clap can be compared directly with
the `time` of the beat it was meant for. Mic times already have the device's measured latency
taken off, so don't add your own correction.

**Microphone timing.** Every device takes some milliseconds to hear a sound. The app measures it for
you: above every tool with the `"microphone"` permission it offers to measure once per device (8
clicks, about 7 seconds), and after that shows the result with a Recalibrate link. Every tool gets
the value, and a new measurement reaches a running tool at once (`lab.mic.latency` updates), so you
don't need your own calibration screen. If a tool wants one anyway (for example right before a timed
test), call `calibrate()` from a click with the clock stopped, tell the player to use speakers, not
headphones, in a quiet room, and show `message` when `ok` is false:

````js
const ms = Math.round(lab.mic.latency * 1000);
status.textContent = ms ? `Mic timing corrected by ${ms} ms.` : "Mic timing not measured on this device.";
measureButton.addEventListener("click", async () => {
  lab.clock.stop();
  status.textContent = "Speakers on, no headphones, stay quiet: listening for 8 clicks…";
  const result = await lab.mic.calibrate();
  status.textContent = result.ok ? `Measured ${result.latencyMs} ms.` : result.message;
});
``` Pitch detection works on sustained notes (voice, winds,
strings, guitar); chords and noisy sounds give no pitch. Ask players to wear headphones in tools
that play sound while listening, or the microphone hears the speakers too.

## `lab.midi`: MIDI keyboards

Needs `"permissions": ["midi"]`. Call `await lab.midi.start()` from a click; `await lab.midi.stop()`
always stops receiving notes, even if `lab.midi.active` is false.

| API | |
|---|---|
| `lab.midi.onNote(cb)` | Every key press and release: `{ type: "note-on" \| "note-off", midi, note, velocity, channel, input, time }`. |
| `lab.midi.held` | MIDI numbers of keys held now (for chords). |
| `lab.midi.inputs` | Names of connected devices; `onChange(cb)` when they change. |

## `lab.tuning`: reference pitch, temperaments, transposing instruments

Tuning options, taken by `lab.score.pitch`, `lab.score.cents`, these helpers and `<lab-tuner>`:
`{ reference = 440 (A4 in Hz, 400–499), temperament = "equal" | "just" | "pythagorean" | [12 cent
offsets, tonic first], key = "C" (concert pitch; the tonic for the temperament and movable do),
transpose = 0 | "Bb" | "Eb" | "F" (written vs sounding: a B♭ trumpet's written D sounds C), names = "letter" | "solfege" (fixed do: Re4) | "movable-do" (Do = the key) | any other
`lab.theory.noteLabel` system (`"german"`, `"solfege-ti"`, `"ut"`, `"movable-do-la"`, `"chromatic-do"`,
`"degree"`, `"degree-name"`, `"integer"`) }`. The other systems name written pitch in the written key
(a B♭ trumpet in concert E♭ reads F major: sounding B♭ is `"5"` in `degree`); fixed ones keep the
octave, relative ones drop it. An unknown `names` throws `RangeError`.

- `lab.tuning.frequency(midi, options)`: the frequency of a (sounding) note.
- `lab.tuning.name(midi, options)`: its name as the player reads it.
- `lab.tuning.temperaments`: the cent offsets for each named temperament.
- `lab.tuning.instruments`: tunings for a chromatic tuner, `{ id, label, group, courses: [{ name, midi }], transpose? }`. `courses` are sounding MIDI notes in string order (empty for chromatic, and for B♭, E♭ and F winds, which set `transpose`). `lab.tuning.instrument(id)` is one of them, or null.
- `lab.tuning.course(hz, id, heldName?)`: the nearest open string, `{ name, midi, note, cents }` with whole cents, or null for a chromatic instrument. Pass the previous `name` as `heldName` so it stays put until another string is clearly closer.
- `lab.tuning.set(options)`: make these the tool's own tuning (throws `RangeError` on bad ones).
  From then on `lab.mic` readings (`note`, `midi`, `cents`, plus `name` and `written`),
  `lab.analysis.pitchTrace` and `<lab-pitch-trace live>` (against the reference), every
  `<lab-tuner>` (its own attributes still win) and `frequency`/`name` called without options follow
  it. `lab.tuning.set(null)` goes back to the default; `lab.tuning.current` is the setting or `null`.
  Without `set`, nothing changes: A4 = 440, equal temperament, letter names.

```js
lab.tuning.set({ reference: 442, transpose: "Bb", names: "solfege" });
lab.mic.onPitch(({ name, cents }) => show(`${name} ${cents > 0 ? "+" : ""}${cents}`)); // "Re4 +3": written pitch
````

Just intonation keeps the key's tonic equal-tempered and tunes the other notes pure against it, so
an equal-tempered E reads 14 cents sharp in C.

## `lab.analysis`: pitch over time

For singing and long-tone tools. Points are `{ time, pitch, clarity? }`, where `pitch` is a
fractional MIDI number (69.12 = A4, 12 cents sharp).

- `lab.analysis.pitchTrace({ seconds = 10 })` keeps the last seconds of `lab.mic` readings:
  `.points(last?)`, `.clear()`, `.stop()`. Needs `"microphone"` and `lab.mic.start()`.
- `stability(points)`: `{ mean, note, offsetCents, deviationCents, spreadCents, seconds }`, or null
  under three readings. Lower `deviationCents` is steadier.
- `vibrato(points, { minExtentCents = 8 })`: `{ rateHz, extentCents }`, or null for a straight or
  short (< 0.5 s) tone.
- `range(points, { minSeconds = 0.3 })`: `{ low, high }` MIDI notes held at least that long.

```js
const trace = lab.analysis.pitchTrace({ seconds: 4 });
setInterval(() => {
  const held = lab.analysis.stability(trace.points(2));
  if (held)
    show(
      `${held.deviationCents} cents wobble, ${held.offsetCents > 0 ? "sharp" : "flat"} by ${Math.abs(held.offsetCents)}`,
    );
}, 500);
```

To draw it, use `<lab-pitch-trace live targets="A4">` (below): it follows `lab.mic` by itself, so the
tool only starts the mic. Without `live`, feed it with `.show(trace.points())` or `.add(point)`.

## `lab.score`: judging what was played

- `lab.score.timing(expectedTimes, playedTimes, window = 0.1)` matches each played time to the
  nearest expected one: `{ hits: [{ expected, played, error }], missed, extra, meanAbsError,
meanError }` (seconds; positive error = late).
- `lab.score.match(expected, played, options)`: performance matching (below). Prefer it to
  `timing` for anything with more than one note.
- `lab.score.cents(hz, targetMidi, tuning?)`: how far a frequency is from a note (positive = sharp).
- `lab.score.pitch(hz, tuning?)`: `{ note, midi, cents }` for a frequency. With tuning options (see
  `lab.tuning`) it also gives `name` (written pitch, named as asked) and `written` (MIDI).
- `lab.score.drift(beats, played, { windowMs = 200, steadyMs = 10 })`: how the player's time moved
  while the click was silent. `beats` are `{ time, silent? }` (audio times; mark the muted ones),
  `played` the player's times (taps, `lab.mic` onsets, MIDI notes). Returns `{ beats: [{ time,
silent, offsetMs }], silent: { meanMs, msPerBeat, played, total }, returnMs, tendency }`:
  `msPerBeat` is how much earlier (−) or later (+) they got each silent beat, `returnMs` where they
  were on the first beat after the silence, and `tendency` `"rushing"`, `"dragging"` or `"steady"`.

```js
const beats = [];
lab.clock.onBeat(({ time }) => {
  beats.push(time);
  lab.sound.click(time);
});
lab.mic.onOnset(({ time }) => {
  const { meanError } = lab.score.timing(beats, [time]);
  if (meanError !== null) show(`${Math.round(meanError * 1000)} ms`);
});
```

### `lab.score.match`: early, late, missed, extra

Compare what the player was meant to play with what they played. Each played event pairs with at
most one written note, in order, choosing the pairing with the most matches and the smallest
errors (and right pitches over wrong ones). Call it again whenever input arrives; it's fast.

- **`expected`**: `[{ time } | { beat }, …]`, each optionally with `pitch` (`"E4"` or MIDI
  number), `bar`, `pass` (from a looped range), and `id` (anything; it comes back on the result). `beat` counts from
  `options.start` at `options.bpm`; bars are worked out from beats (`beatsPerBar`, default 4).
- **`played`**: audio times (`lab.clock.inputTime()` for taps), mic onsets or pitches
  (`{ time, midi }`), MIDI notes (note-offs are ignored), or `{ time, pitch }`.
- **`options`**: `goodMs` (35), `okMs` (75), `missMs` (150): within `missMs` a note is matched,
  beyond it the note is missed and the input is extra. Keep `missMs` under half the shortest gap
  between notes, e.g. `Math.min(150, secondsPerBeat * 200)`. `latencyMs` subtracts extra latency
  (mic times are already corrected, so leave it 0 for them). `pitch`: `"exact"` (default),
  `"pitch-class"` or `"ignore"`. `now`: while the player is still going, pass
  `lab.clock.inputTime()` so notes still to come are `"pending"` rather than missed.

Returns `{ results, extras, bars, notes, matched, good, ok, off, missed, extra, wrongPitch,
meanOffsetMs, meanAbsOffsetMs, score, tendency, pending }`:

- `results[i]` (same order as `expected`): `{ index, time, bar, pitch, id, rating:
"good" | "ok" | "off" | "missed" | "pending", offsetMs, pitchOk, played }`. `offsetMs` is
  negative when early, positive when late, `null` when missed.
- `extras`: `{ index, time, pitch, bar }` for input that matched nothing.
- `bars`: the same tallies per bar, each with its own `score`.
- `passes`: per pass through a loop (`{ pass, score, missed, …, bars }`), when notes have a
  `pass`; otherwise a single pass 0.
- `score` is 0–100 (good 1, ok 0.75, off 0.4, wrong pitch halves, each extra costs 0.5).
  `tendency` is `"early"`, `"late"` or `"centered"`. `lab.score.windows` has the defaults.

```js
const expected = []; // filled from the clock: { time, bar, id }
const played = [];
lab.clock.onBeat(({ time, bar, beat }) => {
  if (bar >= 1) expected.push({ time, bar, id: beat });
});
function onInput(time) {
  played.push(time);
  const result = lab.score.match(expected, played, {
    now: lab.clock.inputTime(),
  });
  const note = result.results.find(
    (r) => r.played?.index === played.length - 1,
  );
  show(
    note
      ? `${Math.abs(Math.round(note.offsetMs))} ms ${note.offsetMs < 0 ? "early" : "late"}`
      : "extra note",
  );
}
document.addEventListener("keydown", () => onInput(lab.clock.inputTime()));
lab.mic.onOnset(({ time }) => onInput(time));
lab.clock.on("stop", () => {
  const { score, bars, tendency } = lab.score.match(expected, played); // final: unplayed notes are missed
  lab.result({
    summary: `Score ${score}, ${tendency}`,
    measurements: { score },
  });
});
```

## `lab.excerpt`: a passage of real music

Musicians import a score in the app's passage picker, above the tool, choose a part (or one hand of
a piano part) and bars, and pick that passage for a tool. The picker reads:

- MusicXML (`.musicxml`, `.xml`, compressed `.mxl`) exported from MuseScore, Sibelius, Finale or Dorico;
- Guitar Pro (`.gp3`, `.gp4`, `.gp5`, `.gpx`, `.gp` from Guitar Pro 7/8, `.gtp`), one part per track
  (drum tracks are left out);
- plain text tab (`.txt`, `.tab`), or text tab pasted straight into the picker.

Guitar Pro and text tab always fill `notes[i].frets`, `tuning` and `capo` (when there is one);
MusicXML fills them when the file has tab data. Text tab has no rhythm of its own, so its notes are
placed by column on a 16th (or triplet) grid, in 4/4 unless the text names a meter.

Declare `"excerpt": true` in the manifest to be offered one. `lab.excerpt` is then the chosen
passage, or `null` when there is none: **always keep the tool's own material for that case.**

Positions and lengths are in quarter notes ("quarters"), the unit `lab.clock.bpm` counts, from
the start of the passage. Ties are already joined; notes that start together are one chord.

|                                            |                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `title`, `part`, `clef`                    | e.g. `"Minuet, bars 1–8"`, `"Violin"`, `"treble"` / `"bass"` / `"alto"` / `"tenor"` / `"percussion"`                                                                                                                                                                                                                                                                                                                                       |
| `meter`, `key`, `tempo`                    | At the start: `{ beats: 3, unit: 4 }`, `"G"` / `"Em"` / `null`, quarter-note BPM or `null`                                                                                                                                                                                                                                                                                                                                                 |
| `measures`                                 | `[{ number, start, length, meter, key }]`: `number` as printed ("12"); a pickup is shorter than its meter                                                                                                                                                                                                                                                                                                                                  |
| `notes`                                    | `[{ start, length, measure, pitches, frets?, fingers? }]`: `measure` indexes `measures`; `pitches` are MIDI numbers, lowest first. `frets` (only when the file has tab data) has one entry per pitch, in the same order: `{ string, fret, bend?, hammer?, pull?, slide?, vibrato?, mute?, palmMute?, harmonic? }` or `null` (`mute` is a dead note). `fingers` (only when fingering is marked): one number or `null` per pitch (see below) |
| `tempoMarks`                               | Tempo changes inside the passage: `[{ start, bpm }]`                                                                                                                                                                                                                                                                                                                                                                                       |
| `bars`, `length`                           | Number of measures; total length in quarters                                                                                                                                                                                                                                                                                                                                                                                               |
| `toAbc({ rhythmOnly, from, to, clef })`    | ABC for `<lab-score abc>` or `lab.notation.render`: one ABC note per excerpt note, so `<lab-score>` note indexes match `notes` indexes. `rhythmOnly` puts every note on one line                                                                                                                                                                                                                                                           |
| `expected({ start, bpm, from, to, pass })` | Expected notes for `lab.score.match` (`id` = index in `notes`, `bar` = measure index, `pitch` = top note)                                                                                                                                                                                                                                                                                                                                  |
| `tempoMap()`                               | The marked tempos, and any time-signature changes, for `lab.clock.setTempoMap(...)`                                                                                                                                                                                                                                                                                                                                                        |
| `hasTab`, `tuning`, `capo`                 | `true` when the file says which string and fret to play. `tuning`: open strings as MIDI numbers, lowest first (string 1, the highest, is last); `capo`: its fret. Both left out when the file doesn't say                                                                                                                                                                                                                                  |
| `toTab({ from, to })`                      | The passage as `<lab-tab>` text with the file's strings, frets and techniques: `{ notes, tuning, capo, indexes }` (`tuning` as `<lab-tab tuning>` takes it; `indexes[i]` is excerpt note `i`'s index in `<lab-tab>`'s `.notes`, which counts rests). `null` when there's no tab data                                                                                                                                                       |

**Tab data** comes from MusicXML `<technical>` marks (tab staves exported from Guitar Pro,
MuseScore, Sibelius and others): strings are numbered as players number them (1 is the highest),
`fret` counts from the capo, `bend` is in semitones (2 is a whole step), and `hammer`, `pull` and `slide` are on the note the
move starts from: it goes to the next note on that string. **Fingering** (`<fingering>`, any
instrument) is the number as printed: 1–5 from the thumb on a keyboard, 1–4 from the index finger
on fretted strings (0 an open string). Passages saved before these fields, and scores without
them, have no `frets`, `fingers`, `tuning` or `capo`: check `lab.excerpt.hasTab` and `note.fingers?.[i]`.

```js
if (lab.excerpt) {
  lab.clock.setMeter(lab.excerpt.meter.beats, lab.excerpt.meter.unit);
  if (lab.excerpt.tempo) lab.clock.bpm = lab.excerpt.tempo;
  score.setAttribute("abc", lab.excerpt.toAbc());
  const tab = lab.excerpt.toTab(); // null without tab data
  if (tab) {
    const el = document.querySelector("lab-tab");
    el.setAttribute("tuning", tab.tuning);
    el.setAttribute("capo", String(tab.capo));
    el.show(tab.notes);
  }
}
lab.clock.onBeat(({ time, bar, beat, bpm }) => {
  if (lab.excerpt && bar === 0 && beat === 0)
    expected = lab.excerpt.expected({ start: time, bpm });
});
lab.clock.on("stop", () => score.mark(lab.score.match(expected, played)));
```

The clock keeps one meter, so in passages that change time signature the clicks keep the first
meter while the notes keep their real timing.

## `lab.save(data)` / `lab.load()`

Persist JSON (≤ 100 KB) per tool and per user. `save` replaces what was there, and `load`
resolves to the saved value or `null`. Save at meaningful moments (a new best score, a
changed setting), not on every frame. More than 10 calls per second are rejected.

## `lab.memory`: things kept between visits

When the musician makes or opens things they'll want next time (riffs they wrote, scores they
opened, a practice log), keep each one as an item on a named **shelf**. Use `lab.save` for the
tool's own state (settings, best score); use `lab.memory` for a list of the musician's things.

```js
const riffs = lab.memory("riffs");                      // a shelf: lower-case letters, digits, dashes
const item = await riffs.add({ name: "Blues in A", data: { tab, bpm: 90 } });
await riffs.list();            // [{ id, name, createdAt, updatedAt, size, file }], last changed first
const kept = await riffs.get(item);       // { …item, data } or null
await riffs.update(item, { name: "Blues in A (slow)", data: { tab, bpm: 70 } });
await riffs.put("Warm-up", data);         // updates the item called "Warm-up", or adds it
await riffs.remove(item);                 // true if it was there
await riffs.clear();
riffs.onChange((items) => …);             // after this tool adds, changes or removes items
```

- An item is a `name` (≤ 120 characters), `data` (any JSON, ≤ 100 KB) and, optionally, one
  `file` (≤ 10 MB): a `File` from `<input type="file">`, a `Blob`, bytes (`Uint8Array`,
  `ArrayBuffer`) or text, with `fileName` / `fileType` when it isn't a `File`.
  `await riffs.file(item)` gives it back as a `File` (or `null`).
- Pass an item or its `id` anywhere an item is asked for.
- **Where it lives is the app's choice.** Signed in, names and data follow the musician's account
  to every device; as a guest they stay on this device and move into the account when they sign
  in. **Files stay on the device they were added on**: elsewhere `item.file.here` is `false` and
  `file()` is `null`, so say "Open the file here to keep it on this device too."
- A tool sees only its own items (a published community tool has its own, separate from yours).
  Each tool keeps up to 200 items, 5 MB of data and 50 MB of files.
  `await lab.memory.usage()` → `{ items, dataBytes, fileBytes, synced, limits }`.
- The musician can see and delete what each tool keeps in Settings. The app's Reset doesn't
  remove it.
- Every call returns a promise; mistakes (a bad shelf name, too much data) throw with a message.
  Requests the app is too busy for are tried again by themselves.

`<lab-shelf shelf="riffs">` lists a shelf for the musician, with Open, Rename and Delete (Delete
asks again), and keeps itself up to date. It fires `open` with `{ item }`; load it with `get` or
`file`. A shelf isn't part of a round, so on phones mark its card `data-lab-settings` and it goes into
the Settings panel with the other settings; one kept on screen (`data-lab-inline`) shows about three items
and scrolls in its own box:

```html
<section class="lab-card" data-lab-settings>
  <h2 class="lab-label">My riffs</h2>
  <lab-shelf
    id="mine"
    shelf="riffs"
    empty="Riffs you save show up here."
  ></lab-shelf>
</section>
<script>
  const riffs = lab.memory("riffs");
  const mine = document.getElementById("mine");
  document.getElementById("save").addEventListener("click", async () => {
    const item = await riffs.add({
      name: nameField.value || "My riff",
      data: { tab: editor.notes },
    });
    mine.current = item.id; // highlight the one that's open
  });
  mine.addEventListener("open", async (event) => {
    const item = await riffs.get(event.detail.item);
    if (item) editor.notes = item.data.tab;
  });
</script>
```

## `lab.export`: saving files

A tool can hand the musician a file it made: a MIDI file of a groove, a WAV of a backing track, a
chart, a practice log. Declare `"export"` in the manifest `permissions`. The app asks "Save
_Groove 3.mid_?" every time, so call it from a button the musician pressed, never on load or in a
loop (after a Cancel the app waits a little longer before it will ask again).

```js
const { saved, name } = await lab.export({
  name: "Groove 3",
  type: "midi",
  data: lab.notation.toMidi(groove, { bpm: 96 }),
});
status.textContent = saved ? `Saved ${name}.` : "Not saved.";
```

| `type`                                           | `data`                           | Saved as                                    |
| ------------------------------------------------ | -------------------------------- | ------------------------------------------- |
| `"midi"`                                         | bytes from `lab.notation.toMidi` | `.mid`                                      |
| `"wav"`                                          | bytes from `lab.render.wav`      | `.wav`                                      |
| `"png"`                                          | PNG bytes (`Uint8Array`)         | `.png`                                      |
| `"pdf"`                                          | bytes from `lab.pdf`             | `.pdf`                                      |
| `"musicxml"`, `"abc"`, `"svg"`, `"csv"`, `"txt"` | text (or UTF-8 bytes)            | `.musicxml`, `.abc`, `.svg`, `.csv`, `.txt` |

- At most 24 MB. Binary types are checked (a MIDI file starts with `MThd`, a WAV with `RIFF…WAVE`),
  and SVG can't contain scripts or event handlers.
  A PDF must start with `%PDF-` and end with `%%EOF`, and can't contain scripts, links, forms,
  attachments or encryption (`lab.pdf` never writes them).
- `name` is a suggestion: the app removes folders and odd characters and always adds the type's own
  extension, so `"Groove 3"` becomes `Groove 3.mid`. `name` in the result is what it was saved as.
- One question at a time; `saved` is `false` when the musician cancels. Errors (a wrong type, an
  empty or oversized file) reject with a message you can show.

### `lab.notation.toMidi(notes, options)`

`notes` is a pattern (`lab.patterns.*`), pattern events (`{ beat, duration?, pitch | drum | chord,
velocity? }`) or the same items as `lab.notation.staff` (`["C4", "E4:2", ["C4","E4","G4"], null]`).
Options: `bpm` (default 120), `meter` (`"4/4"`), `instrument` (an SDK instrument name or a General
MIDI program, default piano), `title`, and `length` for staff items. Drum events go to channel 10
with General MIDI drum notes. For several tracks:

```js
lab.notation.toMidi({
  bpm: 100,
  tracks: [
    { notes: lab.patterns.grooves.rock.repeat(4) },
    { notes: bassLine, instrument: "electric-bass", name: "Bass" },
  ],
});
```

### `lab.render.wav(options, play)`: a passage as audio

Plays a passage into a file instead of the speakers, faster than real time, with the same
instruments as `lab.sound`. The callback gets its own sound engine and a `passage` helper, and
schedules everything from time 0; it must not wait on anything (timers, clicks, the clock).

```js
const groove = lab.patterns.grooves.funk.repeat(4);
const wav = await lab.render.wav(
  { seconds: 11, bpm: 92, instruments: ["drums", "electric-bass"] },
  (sound, passage) => {
    passage.play(groove); // a pattern from beat 0 (or { beat: 4 })
    sound.note("E2", "2n", passage.beat(0), { instrument: "electric-bass" });
  },
);
await lab.export({ name: "Funk at 92", type: "wav", data: wav });
```

Options: `seconds` (at most `lab.render.maxSeconds`, 120), `bpm` (for `passage.beat(n)` and
`passage.play`), `instruments` (sampled instruments or `"drums"` to load first; ones the tool
already loaded are included, others use their synth stand-in) and `sampleRate` (44100). One render
at a time. The result is 16-bit stereo PCM.

### `lab.pdf(options)`: a page to print

Tools can't print, but they can save a PDF the musician prints: staff paper, a worksheet, a
progress report. Draw the pages, then save them with `lab.export`.

```js
const doc = lab.pdf({ size: "letter", title: "Staff paper" }); // or size: "a4", landscape: true
doc.text(doc.width / 2, 54, "C♯ minor drills", {
  size: 18,
  bold: true,
  align: "center",
});
for (let staff = 0; staff < 10; staff++) {
  const top = 100 + staff * 66;
  for (let line = 0; line < 5; line++)
    doc.line(36, top + line * 7, doc.width - 36, top + line * 7, {
      width: 0.6,
    });
}
doc.page(); // a second page
doc.svg(scoreElement.querySelector("svg"), {
  x: 36,
  y: 72,
  width: doc.width - 72,
});
await lab.export({ name: "Staff paper", type: "pdf", data: doc.bytes() });
```

Coordinates are points (72 to an inch) from the page's top-left corner, y down. `doc.width` and
`doc.height` are the page size (612 × 792 for Letter, 595 × 842 for A4). Drawing goes to the
newest page; the first page already exists.

| Method                                           | Draws                                                                                        |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `line(x1, y1, x2, y2, { width, color })`         | a line (default 1 point, black)                                                              |
| `rect(x, y, w, h, { fill, stroke, width })`      | a rectangle                                                                                  |
| `circle(x, y, r, { fill, stroke, width })`       | a circle                                                                                     |
| `path(d, { fill, stroke, width })`               | SVG path data (`"M10 10 h50 v20 Z"`)                                                         |
| `text(x, y, text, { size, bold, align, color })` | text with its baseline at `y`; `align` is `"left"`, `"center"` or `"right"` of `x`           |
| `textWidth(text, { size, bold })`                | nothing: returns the width in points, for layout                                             |
| `svg(svg, { x, y, width })`                      | an `<svg>` element or SVG markup, scaled to `width`; returns `{ width, height }` on the page |
| `page()`                                         | starts a new page                                                                            |
| `bytes()`                                        | returns the file, for `lab.export`                                                           |

- A shape with neither `fill` nor `stroke` is outlined in black. Colours are `"#rgb"`,
  `"#rrggbb"` or a name (`"black"`, `"gray"`, `"red"`, `"blue"`…).
- Text uses Helvetica (12 points by default). Western European letters print; ♯ ♭ ♮ print as `#`
  `b` `n`, and other characters as `?`.
- `svg()` draws notation as abcjs renders it: groups, transforms, paths, lines, shapes and text,
  with their colours. It skips images, `<use>`, gradients, clip paths, opacity and CSS classes.
- `pageCount` says how many pages there are.

## `lab.settings`: presets from a routine

Musicians save drills in routines ("Today's Practice") with exact settings. Declare the settings a
musician would want to preset in the manifest's `"settings"` array (up to 16), and the app shows
them as a form and passes chosen values back when it opens the tool.

| Field type  | Keys                                                                     |
| ----------- | ------------------------------------------------------------------------ |
| `"number"`  | `key`, `label`, `default`, optional `min`, `max`, `step`, `unit`, `help` |
| `"select"`  | `key`, `label`, `default`, `options`: strings or `{ "value", "label" }`  |
| `"text"`    | `key`, `label`, `default`, optional `maxLength` (≤ 200)                  |
| `"boolean"` | `key`, `label`, `default`                                                |

Keys are letters, digits and `_`. Use the same keys as the matching controls in the tool.

The same form is behind **Link with settings** on a tool's page: a teacher picks values and copies a
link (`?settings=…`) that opens the tool with them, as musictheory.net's exercise customizer does.
The tool sees them exactly as a routine's values, so declaring settings is all it takes.

|                         |                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `lab.settings.values`   | Every declared setting: the routine's values when opened from one, otherwise the defaults. Already validated and clamped. |
| `lab.settings.preset`   | `true` when a routine, or a shared link, opened the tool with values.                                                     |
| `lab.settings.get(key)` | One value.                                                                                                                |

Apply them at startup, preferring the routine's values over what the tool saved for itself:

```js
lab.load().then((saved) => {
  const start = lab.settings.preset
    ? lab.settings.values
    : { ...lab.settings.values, ...saved };
  lab.clock.bpm = start.bpm;
  levelSelect.value = start.level;
});
```

## `lab.result(result)`: what happened this session

Report how the session is going so the routine's recap and the practice history can show it.
Call it whenever the tally changes (after an answer, when the clock stops); each call replaces
the previous report. Every field is optional:

```js
lab.result({
  summary: "18 of 20 intervals, best streak 9", // one line for the recap (≤ 200 chars)
  attempts: 20,
  correct: 18, // for accuracy
  reps: 6, // clean reps, cycles or runs
  measurements: { "average ms off": 23, "top BPM": 112 }, // up to 10 named numbers
  missed: ["minor 6th ascending", "F#"], // items to review later (≤ 30)
  correctItems: ["major 3rd ascending", "Bb"], // items answered right (≤ 60): they move up a review box
});
```

Keep results separate from `lab.save`: results describe this session, saved data is what the
tool restores next time.

## `lab.announce(text)`: tell screen readers what happened

Results people need to hear go through one polite status line: a scored answer ("Correct, major
third"), a permission problem, a finished session ("Time's up: 10 minutes, 4 reps"). Never announce
individual beats, count-ins, or anything that changes several times a second. A visible result
line can instead carry `role="status"` itself; don't do both for the same text.

```js
lab.announce(right ? "Correct!" : `That was a ${answer}.`);
```

Keep answer text on screen until the player moves on (Next), and mark answers with more than
color: buttons with class `lab-correct` or `lab-wrong` show ✓ or ✗ and are read as "Correct" or
"Wrong".

## `lab.review`: bring back what was missed

Quiz-like tools (intervals, chords, notes) should help the player with what they keep missing. Set
`"review": true` in the manifest, report misses with `lab.result({ missed: [...] })` and what the
player got right with `lab.result({ correctItems: [...] })`, using labels you can parse again, and
read `lab.review`: the items due for review, in your own words. It's empty unless a routine asks for
review. Ask those items more often, for example half the time:

```js
const REVIEW = INTERVALS.filter((i) => lab.review.includes(i.name));
function next() {
  current =
    REVIEW.length && lab.random.chance(0.5)
      ? lab.random.pick(REVIEW)
      : lab.random.pick(pool);
}
```

**Spaced repetition** (FSRS, the schedule Anki uses) comes with no extra code once a tool reports
`correctItems`: each session that reports an item counts as one review of it. A miss puts it in box 1,
due again straight away; an item that keeps coming back right waits longer each time, by how well it
seems to be known (whole days, at most a year). The box from 1 to 5 says how long it waits: box 2 up to
two days, box 3 up to a week, box 4 up to a month, box 5 longer. `lab.review` lists the items due now,
lowest box first (at most 12). Report an item in `missed` or in `correctItems`, not both; if it's in
both, the miss counts.

`lab.review.items` has the same items with their state: `{ item, box, due, seen, misses }` (`due`
and `seen` are milliseconds since 1970, as `Date.now()`), for example to say "Box 2" on a card.
Tools that report only `missed` get what they missed most in their last five sessions, all in box 1.

## `lab.spaced`: spaced repetition for a tool's own cards

`lab.review` schedules across sessions in a routine. A flashcard tool that keeps its own cards
(answered many times a session, saved with `lab.save`) schedules each card with `lab.spaced`, the
same FSRS schedule:

```js
const saved = cards[card.id]; // { box, due, memory } or undefined
const step = lab.spaced.review(saved?.memory, right); // right: true or false
cards[card.id] = { box: step.box, due: step.due, memory: step.memory };
lab.save({ cards });
// step.days: whole days it waits (0 after a miss: due now); step.due: ms since 1970.
```

- `review(memory, right, now?)` → `{ memory, due, days, box }`. Pass `null` for a new card. `memory` is
  plain numbers; keep it as it is and pass it back next time.
- `recall(memory, now?)` → the chance, 0 to 1, that the card is still remembered.
- `fromBox(box, seen)` → memory for a card from an older box system (1–5, last seen at `seen`).
- `box(days)` → the box for a wait of `days` days.

A card is due when `Date.now() >= due`. Ask due cards lowest box first, then a few new ones.

## `lab.tally`: accuracy per item, and practising the weak ones

A quiz with a fixed set of answers (intervals, chord qualities, scale degrees, strings) keeps how each
one is going across sessions with `lab.tally`, saved in the tool's own data, shows it with
`<lab-accuracy>`, and asks the weak ones more often:

```js
const saved = await lab.load();
const tally = lab.tally(saved?.tally); // each item keeps its last 20 answers
const pool = INTERVALS.filter(allowed);
current = tally.pick(pool, (i) => i.name, current); // missed lately → asked more; not the same twice
// after an answer:
tally.add(current.name, right);
$("accuracy").show(tally.entries(pool.map((i) => i.name)));
lab.save({ ...preferences, tally: tally.toJSON() }); // { "minor 3rd": "1101…" }: small
```

- `lab.tally(saved?, { keep = 20, random })`: `saved` is a previous `toJSON()` (anything else starts empty).
- `add(item, right)`; `stats(item)` → `{ item, right, total, accuracy }` (`accuracy` null until asked);
  `entries(items?)` → those for `items` in order (default every item seen).
- `pick(items, key?, previous?)`: an item answered wrong every time is about four times as likely as
  one always right, one never asked about three times. `key` names an object item (default `String`).
- `weakest(n = 3, items?, min = 3)` → up to `n` names answered at least `min` times, lowest accuracy
  first (only those below 100%), e.g. for "Work on: minor 6th, tritone".
- `weight(item)`, `reset(item?)`, `toJSON()`.

Use it alongside `lab.review` (which brings items back across a routine's sessions), not instead: report
`missed` and `correctItems` with `lab.result` as before.

## UI components

**Shortcut keys, built in.** K starts and stops (the first visible `<lab-play-button>`, else the first
visible `button.lab-primary`); Space does the same when no control has focus. 1–9 answer in `.lab-choices`.
They also work when pressed on the app's page around the tool. A tool that uses one of these keys itself
(Space to tap the beat) listens on `document` and calls `event.preventDefault()`; the built-in shortcut
then leaves that key alone.

**Every `<lab-keyboard>` plays from the computer keyboard, built in.** Musicians without a MIDI keyboard
play it the way DAWs do (Ableton, Logic's Musical Typing): the home row A S D F G H J K L ; ' plays the
white keys from C, W E T Y U O P the black keys above them, and Z / X move an octave down / up. Keys are
matched by position, so the layout is the same on AZERTY or QWERTZ. Each key held sounds until it's let go
(with `sound`), chords work, and a held key doesn't retrigger. Every press fires the same `note` event as a
click (`source: "keys"`) and every release a `note-off`; `.held` lists the keys down right now. Don't map
letters to notes yourself, and don't add a "use your computer keyboard" mode: it's already there.

- **Which keyboard plays:** the one last clicked or tabbed into, else the first one on screen (one with
  `sound` before one without). Hidden keyboards, ones outside an open `<dialog>` and ones with
  `computer-keys="off"` never play. Give a keyboard that is only a picture (a chord diagram, notes lit
  while a score plays) `computer-keys="off"`.
- **What it shows:** on a device with a mouse or trackpad (or once a hardware key is pressed, as on a
  tablet), the keyboard that plays shows a faint letter on each key it reaches and a line under it with
  the range and Z / X; **Hide letters** there turns the letters off (remembered on the device). Phones
  show neither.
- **What it leaves alone:** keys typed in an `input`, `textarea`, `select` or contenteditable (and in
  `<lab-staff-input>`), keys with Ctrl / Cmd / Alt, and any key your own handler already took: a tool that
  uses a letter itself (say R to roll) listens on `document` and calls `event.preventDefault()`. Space,
  digits, arrows and Enter are never piano keys. K plays C while a keyboard is on screen (Space still
  starts and stops); with no keyboard K is Start/Stop as before.
- The keys also work when pressed on the app's page around the tool, before the tool has been clicked.

The base stylesheet styles plain `button`, `input`, `select` and headings, and adds helper
classes: `lab-card`, `lab-row`, `lab-stack`, `lab-center`, `lab-grid`, `lab-big`, `lab-label`,
`lab-muted`, `lab-good`, `lab-bad`, and `button.lab-primary`, `.lab-correct`, `.lab-wrong`.
Theme colours are CSS variables (`--lab-accent`, `--lab-ink`, `--lab-surface`, …) that follow
light/dark mode.

Use these for the parts most tools share, instead of styling your own; keep only layout that's truly yours:

**Phones.** A tool must fit one phone screen: about 520px of height at 390px wide, with no scrolling to use
it, before or after Start. The SDK's classes and components take a size down under 520px wide (type,
spacing, cards, `.lab-stats`, `.lab-choices`, `.lab-tiles`, `<lab-play-button>`, `<lab-tempo>`,
`<lab-fretboard>`, `<lab-keyboard>`), which is one more reason to use them rather than your own sizes.
Settings don't take that screen: on a phone the SDK moves every `.lab-settings` grid, the
`<details id="advanced">` card and any element marked `data-lab-settings` into a Settings panel. The app's
Settings button above the tool opens it; it slides in from the left with those controls, one to a row at the
panel's width, and the manifest's `instructions` as "How to use". They are the same elements, so ids and
listeners keep working, and they move back on a wider screen. A bare `select` or `input` marked
`data-lab-settings` needs an `aria-label`: the panel shows it as the field's name. Mark a `.lab-settings`
that belongs on screen `data-lab-inline`. Keep on screen only what a round needs (the main button, what's
asked, the answers, the feedback), scores in one row, answers three or four to a row, and room kept for
feedback so nothing grows while it runs.

- `.lab-settings`: a grid of `<label>`s, each the label text then its `select`/`input` (checkbox labels sit inline; `.lab-wide` spans the row; `--lab-settings-min` sets the column width).
- `<details class="lab-card" id="advanced"><summary>Advanced</summary>…</details>`: the folded settings card; the summary is styled and spaced for you. On a phone it goes into the Settings panel, open.
- `.lab-feedback`: the line that says right or wrong, centred and bold, keeping its height while empty (add `lab-good`/`lab-bad` for colour; `lab-feedback-start` aligns it left inside a left-aligned card; `lab-quiet` makes it a plain muted status line).
- `.lab-stats`: a row of numbers, each `<div><span class="lab-label">Streak</span><strong>4</strong></div>`.
- `.lab-readout`: one big note, numeral or time (`.lab-readout-md`, `.lab-readout-sm` or `--lab-readout-size` for smaller).
- `.lab-choices`: a grid of answer buttons, four to a row on a phone, each at least 72px wide (`--lab-choice-min` and `--lab-choice-min-phone` set the column width). Keys 1–9 press the n-th visible answer, and with a mouse each shows its number; keep answers as direct `<button>` children (hide unused ones with `hidden`).
- `.lab-pad`: one big tap target (tap along, "I played it"); `.hit` or `aria-pressed="true"` lights it.
- `.lab-chips`: toggles that stay on, `button[aria-pressed]` or `<label>` around a checkbox or radio; `.lab-segmented` for one of a few.
- `.lab-progress`: a bar that fills, `<div class="lab-progress"><span style="width: 40%"></span></div>` (or set `--lab-progress`).
- `.lab-tiles`: a strip of steps (chords, bars, levels), each child a tile with a `strong` and a `small`; `.now` is filled, `.next` outlined.
- `.lab-num`: numbers that don't jiggle as they change (tabular figures).
- `.lab-sr-only`: text for screen readers only. Anything `hidden` stays hidden, whatever its display.

Theme sizes match the site: `--lab-space-1`…`-12` (4px steps), `--lab-radius-xs/-sm/-/-lg/-xl/-pill` (xs for small marks inside charts)
(8, 12, 16, 20 px, round), `--lab-text-xs`…`-3xl` (12 to 28 px), `--lab-shadow-sm/-/-pop`, fonts
`--lab-font`, `--lab-display` (headings, readouts) and `--lab-mono` (labels). Colours add
`--lab-line-strong`, `--lab-subtle`, `--lab-sunken`, `--lab-warn`, `--lab-accent-hover`, and
`--lab-good-ink`/`--lab-bad-ink`/`--lab-warn-ink` for text on a good, bad or warn fill. `--lab-key-lit`/`--lab-key-lit-ink`
are the colour of a lit piano key (keys stay white and black in both themes), handy for a legend.

| Element                                                                                                                                                                            | Attributes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | API / events                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `<lab-play-button clock count-in="1" play-label="Start drone" stop-label="Stop drone">`                                                                                            | `clock` controls `lab.clock`; otherwise emits `toggle`. Labels name the button in each state (default Play / Stop); the label is the state, so it has no `aria-pressed`. During a count-in the button shows the beat number (1 2 3 4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `.playing`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `<lab-tempo clock min max value>`                                                                                                                                                  | `clock` binds to `lab.clock.bpm`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `.value`; `change` → `{ bpm }`. The number can be typed (Enter to set, Escape to undo); − and + repeat while held; tap tempo counts on press and averages up to 8 taps.                                                                                                                                                                                                                                                                                                                                                                                |
| `<lab-slider label min max step value unit>`                                                                                                                                       |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `.value` (number); native `input`/`change`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `<lab-beats clock beats editable levels="X..-">`                                                                                                                                   | `clock` lights beats automatically; during a count-in the lit dot shows its number. Each beat has a level: accent (big dot), normal, or silent (dashed ring); beat 1 is the accent by default, and `levels` sets them, one character a beat (`X` accent, `.` normal, `-` silent). With `editable` each dot is a button: tapping it goes normal → accent → silent, as on a metronome app                                                                                                                                                                                                                                                                                                                                                                                  | `.highlight(i, { dim })`, `.clear()`, `.levels` (array of 2/1/0, one per beat; set it to restore saved ones), `.level(beat)` (wraps); `change` → `{ levels, beat }`. Play the click from it: `const level = beats.level(beat); if (level) lab.sound.click(time, { accent: level === 2 })`                                                                                                                                                                                                                                                              |
| `<lab-pads rows="Kick,Snare" steps="16" pattern="x...\|..X.">`                                                                                                                     | `x` on, `X` accent                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `.value` (rows × steps of 0/1/2), `.highlight(step)`, `.clear()`; `change`. A pad keeps focus as it cycles, and screen readers hear "accent"                                                                                                                                                                                                                                                                                                                                                                                                           |
| `<lab-keyboard from="C4" to="B5" sound instrument="piano" labels="c\|all\|none" names key middle-c midi computer-keys="off">`                                                      | `sound` plays pressed keys; `midi` also takes keys from a MIDI keyboard (after `lab.midi.start()`). `names` labels the keys in a naming system from `lab.theory.namingSystems` (`solfege`, `movable-do` with `key`, `german`, `integer`…); `middle-c="3"` or `"5"` numbers octaves the other common way                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `.highlight(notes, "active"\|"good"\|"bad"\|"hint")`, `.clear(mark?)`, `.held` (MIDI numbers down now); `note` → `{ note, midi, pitchClass, source: "pointer" \| "midi" \| "keys" }`, `note-off` → the same when a key is let go. Plays from the computer keyboard (A–' and W E T Y U O P, Z/X octave; see Shortcut keys); `computer-keys="off"` for a keyboard that's only a picture                                                                                                                                                                  |
| `<lab-fretboard tuning="E2 A2 D3 G3 B3 E4" frets="12" starts sound labels names key>`                                                                                              | string 0 = lowest (players call the highest string 1; the board's labels do). Inlays, fret numbers and arrow-key play are built in. `starts` gives each string's first fret, for a banjo's short fifth string: `tuning="G4 D3 G3 B3 D4" starts="5 0 0 0 0"` (its open G sounds at fret 5, and fret 7 on it is A4). `names`/`key` label notes as on `<lab-keyboard>`. Set the attributes before it's added to the page; to change them, make a new one                                                                                                                                                                                                                                                                                                                    | `.mark({ string, fret } \| "A" \| "A3", mark)`, `.clear(mark?)`; `note` → `{ string, fret, note, midi, pitchClass }`                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `<lab-staff notes="C4 E4+G4 \| z" clef key meter scale tab tuning capo labels split>`                                                                                              | `+` joins a chord, `z` is a rest, `:2` after one makes it two beats long. `clef="grand"` for the piano's two staves (`split` sets the dividing note), `labels` for text under the notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `.show(notes, labels?)`, `.labels`; or set `abc` for raw ABC                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `<lab-staff-input value="E4 G4:2" clef key meter rhythm split>`                                                                                                                    | The musician writes notes (below); `clef="grand"` gives both staves, a tap writing on the staff it lands on                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `.value` (text as `<lab-staff notes>` takes), `.notes` → `[{ pitches, midi, beats, rest }]`, `.clear()`; `change` → `{ value, notes }`                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `<lab-staff-input key-signature value="F# C#" clef>`                                                                                                                               | The musician writes a key signature (below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `.value` (`"F# C# G#"`, in the order written), `.signature` → `{ accidentals, sharps, flats, inOrder, key, minor }`, `.clear()`; `change` → `{ value, signature }`                                                                                                                                                                                                                                                                                                                                                                                     |
| `<lab-tab notes="3@6 G3@4 \| C3@5+E3+G3:2 z 5@3h 7@3" tab="guitar" tuning capo written scale bars-per-line numbers>`                                                               | Guitar or bass tab on its own, each note on the string given, with bends, slides, hammer-ons, pull-offs, vibrato, dead notes, palm mutes and harmonics, wrapped into numbered lines (below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `.show(notes)`, `.notes` → `[{ positions: [{ string, fret, midi, bend?, hammer?, pull?, slide?, vibrato?, mute?, palmMute?, harmonic? }], midi, beats, rest, bar }]`, `.bars`, `.lines`, `.highlight(i, mark)`, `.clear()`, `.loop(from, to)`, `.cursor(i, string)`, `.room(px)`, `.roomTop`, `.noteElement(i)`, `pick` event                                                                                                                                                                                                                          |
| `<lab-score abc="…" clock start-bar="0" selectable hide="current" layout="line" tab="guitar">` (or `notes`, `clef`, `key`, `meter`, `length`, `tuning`, `capo` like `<lab-staff>`) | Interactive score (below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `.notes`, `.expected()`, `.mark(result)`, `.highlight()`, `.clear()`, `.select()`, `.selection`, `.measureBox(m)`; `select` → `{ from, to }`, `render`                                                                                                                                                                                                                                                                                                                                                                                                 |
| `<lab-sheet controls picker wait instrument="piano">`                                                                                                                              | A whole MusicXML score from a notation program (several parts, pages, repeats), drawn properly and played with a cursor (below). For short generated passages use `<lab-score>`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `await .load(text \| File \| bytes)` → `{ title, bars, parts, bpm }`, `.play({ from, to, loop, countIn, click, rate, ramp, rampTo })`, `.stop()`, `.configure(options)`, `.options`, `.wait({ from, to, loop, parts })`, `.expected`, `.mute(part, on)`, `.zoom`, `.layout`, `.setFullPage(on)`, `.fullPage`, `.info`, `.xml`, `.fileName`, `.playing`; `load`, `layout`, `move` → `{ bar, pass, rate, notes }`, `played` → `{ midi, result }`, `stop` → `{ right, wrong }` after wait mode                                                            |
| `<lab-lanes source="media" seconds="8" editable>` (`source` is `media`, `video` or `clock`; without one, set `.time`)                                                              | Timed chords, lyrics or cues in named lanes, sliding past a playhead a quarter of the way in; what's sounding is highlighted (`aria-current`). Tapping an item seeks the player there. With `editable`, a focused item moves with ← → (Shift: a second) and Delete removes it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `.show([{ name, items: [{ time, end?, text, words? }] }])` (seconds; an item lasts until the next unless it has `end`; a lyric line can add `words: [{ time, text }]`, each word's start in seconds, and the word being sung lights up karaoke-style, `.lab-lane-word-current`, with those already sung `.lab-lane-word-sung`; screen readers hear the line, not each word), `.place(lane, text, time = now)` to tap chords in while listening, `.seek(s)`, `.time`, `.lanes`; `seek` → `{ time }`, `change` → `{ lanes }` (save them with `lab.save`) |
| `<lab-note-highway for="keys" lead="3">` (or `from`/`to` like `<lab-keyboard>`)                                                                                                    | Notes fall onto a line and land when they should be played, Synthesia-style. Put it right above a `<lab-keyboard id="keys">`: with `for`, each note falls over its own key (and follows the keyboard's octave window on a phone). Or put it right above a `<lab-fretboard id="neck">` with `for="neck"`: each note falls onto its fret, shows the fret number (and the string number in its corner) and is coloured by string; give `{ string, fret }` (string 0 is the lowest, as `<lab-fretboard>`'s `mark` takes it) or just a pitch, which goes on the highest string that reaches it (notes off the neck are left out). Moves while `lab.clock` runs; screen readers hear the next note ("G2, string 6 fret 3")                                                     | `.show([{ time, pitch, duration?, id?, string?, fret? }])` (audio-clock times, as `score.expected()` and clock callbacks give), `.mark(result)` colours by `lab.score.match` id, `.clear()`, `.notes`                                                                                                                                                                                                                                                                                                                                                  |
| `<lab-pitch-trace live seconds="6" targets="A4 C5" tolerance="20" from="G3" to="D5">`                                                                                              | Pitch over time, newest at the right: a line on every semitone, target notes with a shaded band of ± `tolerance` cents, the trace green where it sits on a target. `live` follows `lab.mic` (needs the microphone permission and `lab.mic.start()`); `from`/`to` fix the range (otherwise it fits the targets and what was heard). Screen readers hear the last note and how far off it was                                                                                                                                                                                                                                                                                                                                                                              | `.add({ time, pitch, clarity? })` (pitch as fractional MIDI, as in `lab.analysis`), `.show(points)`, `.clear()`, `.points`                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `<lab-shelf shelf="riffs" empty="Nothing kept yet" current="mem-…" no-rename no-delete>`                                                                                           | One `lab.memory` shelf for the musician, last changed first: each item's name, date and file size (or "file on another device"), with Rename (Enter saves, Escape cancels) and Delete (asks again). The open item (`current`) is highlighted. Updates itself when the tool changes the shelf                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `open` → `{ item }`, `delete` → `{ item }`, `change` → `{ items }`; `.items`, `.current` (id), `.refresh()`                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `<lab-accuracy empty="No answers yet">`                                                                                                                                            | How often each item was answered right: one row per item with its name, a bar and a percentage, coloured good (85% and up), fair (60–84%) or weak (below 60%); an item not asked yet shows –. Screen readers hear "minor 3rd: 7 of 10 right". Before any rows it shows the `empty` text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `.show(entries)` with `[{ item, label?, right, total }]`, which `lab.tally`'s `entries(items)` gives (add `label` for a friendlier name), `.entries`, `.clear()`                                                                                                                                                                                                                                                                                                                                                                                       |
| `<lab-tuner target="A4" tolerance="10" reference="442" temperament="just" key="D" transpose="Bb" names="solfege" history="4" instrument="guitar">`                                 | Needs the microphone permission. Shows the note, whole cents (as hardware tuners do) and an in-tune zone; has its own Start listening button. The needle eases over about a quarter of a second so a held note doesn't flicker, and jumps when the note actually changes. Tuning attributes as in `lab.tuning` (on top of `lab.tuning.set`); `target` is written pitch and wins over `instrument`. `instrument` is an id from `lab.tuning.instruments`: open strings, or written pitch for a wind. `history` adds a small strip of the last 4 seconds of cents (`history="8"`: 2–30 s) with the in-tune zone shaded; the line breaks at silences and note changes, and screen readers hear a summary (time in tune, average sharp or flat, wobble) at most once a second | `pitch` → `{ note, name, written, hz, cents, inTune, string }`; `cents` is whole cents; `string` is the course name, or null. `.clearHistory()`                                                                                                                                                                                                                                                                                                                                                                                                        |

### `<lab-staff-input>`: writing notes on a staff

For staff construction, dictation and writing exercises. The musician taps the staff to add a note
(on a line or space, in the key: F is F sharp in G major), taps between notes to add one there, and
taps a note to select it. A toolbar sets the length (whole to sixteenth, dotted), adds rests and bar
lines, sharpens, flattens or naturals the selected note, builds chords and deletes.

By keyboard: letters A–G add a note near the last one; ↑ ↓ move it a step in the key (Shift: an
octave); ← → Home End select; 6 5 4 3 2 set whole, half, quarter, eighth, sixteenth and `.` dots it
(for the next note, or for one the musician selected); `#` `-` `=` sharp, flat, natural; Shift and a
letter adds to the chord; 0 adds a rest, `|` a bar line; Backspace deletes. Each change is
announced to screen readers ("Added F sharp 4, quarter note"). Signs are drawn against the key and
last to the bar line, as on paper.

`rhythm` gives one line and no pitches (Space or a tap adds a note) for rhythm dictation. Compare
`.notes` with the answer: `midi` for pitch, `beats` for rhythm.

```js
const entry = document.querySelector("lab-staff-input");
entry.addEventListener("change", ({ detail }) => {
  check.disabled = detail.notes.length !== answer.length;
});
check.onclick = () => {
  const right = entry.notes.every(
    (n, i) => n.midi[0] === answer[i].midi && n.beats === answer[i].beats,
  );
};
```

`key-signature` asks for a key signature instead of notes. The musician taps a line or space to put
a sharp or flat there (♯ Sharps and ♭ Flats choose which), or types its letter (`#` sharps, `-`
flats, Backspace takes the last off). Signs are drawn in the order written, each in its usual place
for the clef. `.signature.key` is the major key (`"A"`) and `.minor` the relative minor (`"F#m"`),
or both are null when the signs are out of order or mix sharps and flats. Nothing is announced
about the key, only the signs, so it doesn't give the answer away.

```js
const entry = document.querySelector("lab-staff-input[key-signature]");
check.onclick = () => {
  const right = entry.signature.key === asked; // asked = "Eb"
};
```

### `<lab-tab>`: tab on its own

Guitar or bass tab without a staff, for riffs, fingerings and scale positions. Strings are numbered
as players number them: 1 is the highest. Each word of `notes` is one of:

- `3@6`: fret 3 on string 6.
- `G3@4`: G3 on string 4 (here fret 5).
- `G3`: G3 on the highest string that can play it, as `<lab-staff tab>` places notes.
- `+` joins a chord (`3@5+2@4+0@3`), `z` is a rest, `|` a bar line, and `:2` after any of them
  makes it two beats long (lengths only space the numbers out; tab has no rhythm).

Letters after the string mark how a note is played (the same names as `lab.excerpt`'s `frets`):

- `7@2b`: bent up a whole step, drawn as an arrow marked "full". `7@2b1` a half step ("½"),
  `b3` a step and a half, `b0.5` a quarter step (up to `b5`, in semitones).
- `5@3h`: hammer-on to the next note on string 3; `7@3p` a pull-off. Drawn as a slur marked H or P.
- `5@3s`: slide to the next note on string 3, drawn as a line rising or falling with the frets.
- `5@3v`: vibrato, drawn as a wave above the note.
- `x@5` (or `0@5x`): a dead note, drawn as `x` and left out of `midi` (it has no pitch).
- `0@6m`: palm muted, drawn as `P.M.` above the note.
- `12@3n`: a natural harmonic, drawn as `<12>`.

A hammer-on, pull-off or slide lands on the next note on the same string, across bar lines but
not across a rest. Letters can combine (`7@2bs`) and work in chords (`5@3h+5@2`); they need the
string, so `G3h` is left out (write `G3@4h`).

Pitches are in sounding pitch, as `<lab-fretboard>` takes them (guitar's open low E is `E2`); add
`written` to give them as guitar music is written, an octave higher, as `<lab-staff tab>` takes them.
`tab="bass"` gives four bass strings; `tuning="D2 A2 D3 G3 B3 E4"` any tuning, lowest string first.
Frets count from `capo`. A word that can't be played on these strings is left out. Screen readers
hear each note as "string 6 fret 3", with its technique: "string 2 fret 7, bent up a whole step",
"string 3 fret 5, hammer-on to fret 7", "string 3 fret 7, slide down to fret 5".

**Lines and bars.** Tab wraps onto new lines as a line fills its width (it redraws when the width
changes), never splitting a bar unless one bar is wider than a line. `bars-per-line="4"` puts
exactly that many bars on each line. With more than one line, each line starts with its bar
number (`numbers="false"` hides them). `.bars` is the number of bars, `.lines` how many lines are
drawn now, and each of `.notes` has its `bar` (from 0). `.notes` is the same array until the notes
change, so reading `tab.notes[i]` in a loop is cheap; copy a note before changing it.

**Practice and editing.** `.loop(from, to)` shades bars `from`–`to` (from 0) as a loop; `.loop(null)`
clears it. `.cursor(index, string)` draws an editing cursor on note `index`, string `string`, and
scrolls it into view; `.cursor(null)` hides it. Tapping the tab fires `pick` with
`{ index, bar, string }`: the nearest note, its bar and the string tapped. `.noteElement(index)` is
a note's drawn group, e.g. to scroll the playing note into view. Give it `tabindex="0"` to take
keys for an editor. `.room(px)` leaves `px` of empty space under the line with the cursor (the lines
below move down, and the space follows the cursor to its line); `.roomTop` is where that space
starts, in px from the element's top (or `null`). Put an editing palette there so it always sits
under the note being edited:

```js
palette.style.position = "absolute"; // in a position: relative wrapper with the tab
function place() {
  tab.room(palette.offsetHeight + 12);
  palette.style.top = `${tab.offsetTop + tab.roomTop}px`;
}
tab.cursor(index, string);
place();
```

```js
const riff = document.querySelector("lab-tab");
riff.show("0@6 3@6 5@6 | 0@6 3@6 6@6 5@6:2");
const now = lab.clock.now() + 0.1;
riff.notes.forEach((note, i) => {
  if (!note.rest)
    lab.sound.notes(note.midi, "8n", now + i * 0.5, {
      instrument: "nylon-guitar",
    });
});
riff.highlight(2); // "active"; or riff.highlight(2, "good")
riff.show("5@3h 7@3p 5@3 7@2b:2 | 5@3s 9@3:2"); // a lick with a hammer-on, pull-off, bend and slide
// A bend heard as one note gliding up to its target; a dead note as a scratch:
lab.sound.note(64, 1, now, {
  instrument: "nylon-guitar",
  glide: { to: 66, after: 0.1, over: 0.2 },
});
lab.sound.note(40, 0.05, now + 1, { instrument: "nylon-guitar", muted: true });
riff.addEventListener("pick", ({ detail }) => riff.loop(detail.bar)); // tap a bar to loop it
```

### `<lab-score>`: interactive score

Shows ABC notation (or `notes` like `<lab-staff>`) and links it to the clock and to scoring:

- `.notes`: every note and chord `{ index, measure, beat, beats, pitches }` (measures and beats
  from 0 in the score, rests skipped, `pitches` as MIDI numbers).
- With `clock`, a playhead lights the note being played. `start-bar` is the clock bar where the
  score's first measure plays (e.g. `1` after a one-bar listen).
- `.expected({ start, bpm, pass?, measures? })` gives expected notes for `lab.score.match`
  (`id` = note index, `bar` = clock bar). `.mark(result)` then colours each note good / ok / bad
  (with "12 ms late" on hover), so timing results sit on the music.
- `.highlight(indexes, "active" | "good" | "ok" | "bad" | "hint", title?)`, `.clear(mark?)`.
- With `selectable`, clicking a measure selects it and clicking another extends the selection;
  `select` fires with `{ from, to }` (measures from 0), `.selection` reads it and `.select(from, to)`
  sets it. Use it to pick bars to loop: `lab.clock.setRange({ from: startBar + from, bars: to - from + 1 })`.
- Measure anchors: `.measureBox(measure)` gives `{ x, y, width, height }` relative to the element
  for placing notes or feedback next to a measure. The score lays itself out again when its
  width changes, keeping marks and selection, and fires `render`: place annotations again then.
- `hide="current"` (with `clock`) blanks the measure being played, so the reader has to look
  ahead; `hide="played"` blanks it and every measure before it. Staff and bar lines stay, and
  everything shows again when the clock stops. Changing `hide` keeps marks.
- `layout="line"` draws the whole score on one line that scrolls sideways (handy on a phone), and
  with `clock` scrolls along with the playhead. Lyrics lines are joined too; a score with several
  voices (`V:`) keeps its own lines.
- Narrower than 520px (a phone), a score too crowded for one line goes on two or three lines of a
  few bars each, drawn a little smaller (8 bars: usually 4 + 4, or 3 + 3 + 2). Wider screens keep
  the music's own lines, and lyrics or several voices are never re-wrapped. Leave room for three
  lines under a long passage, or use `layout="line"` where there isn't any.

```js
const score = document.querySelector("lab-score");
lab.clock.onBeat(({ time, bar, beat, bpm }) => {
  if (bar === score.startBar && beat === 0)
    expected = score.expected({ start: time, bpm });
});
lab.clock.on("stop", () => score.mark(lab.score.match(expected, played)));
```

### `<lab-sheet>`: a whole score that plays

For the music a musician already has: a MusicXML file exported from MuseScore, Sibelius, Finale or
Dorico (`.musicxml`, `.xml` or compressed `.mxl`). OpenSheetMusicDisplay draws it (loaded the first
time, about a megabyte), and it plays through `lab.sound` with a cursor on the notes. Repeats and
endings play in order. Bars count from 1.

- `picker` adds an Open a score button: the musician chooses the file, nothing is uploaded.
- `controls` adds Play, Bars from–to, Loop, Speed (25–200%), Count-in, Click, a box per part to mute
  it (when there are several), zoom, Pages and Full page. Without it, drive it from the tool with `.play()`
  and `.stop()`. On a phone the bars, loop and speed controls fold under Practice options.
- It fits the width: notes are drawn smaller on a phone so a line holds a couple of bars. `layout="pages"`
  (or `.layout = "pages"`) shows printed pages (A4) shrunk to the width instead; `layout` fires when the
  Pages button changes it.
- Full page: the Full page button (or `await .setFullPage(true)` from a click) asks the app to cover the
  window with the tool. The score then fills the screen and scrolls with the cursor; `.fullPage` says
  whether it's on. See `lab.view`.
- `instrument` is any `lab.sound` instrument; default `"piano"`. All parts use it.
- Speed trainer: with `loop`, `ramp: 0.05` plays each pass 5% faster, up to `rampTo` (default 1). The
  controls have a Speed up each pass box for it.
- Wait mode (MIDI keyboard; needs `"permissions": ["midi"]`): `wait` adds a Wait for me box to the
  controls, or call `await .wait({ from, to, loop, parts })` from a click. The cursor stops on each
  note until it's played; chords wait for every note. It waits for the parts unticked in the controls
  (or `parts`), or for all of them. `.expected` lists the notes still to play; `played` reports each
  key as `"right"`, `"next"`, `"wrong"` or `"end"`; `stop` then carries `{ right, wrong }`.
- `move` fires as the cursor moves: `{ bar, pass, rate, notes }`, where `notes` are the MIDI notes
  starting there, so `<lab-keyboard>.highlight(notes)` can light them.
- Set the controls from settings with `.configure({ from, to, loop, countIn, click, rate })` before or
  after loading; `.options` reads them back.
- Keep the scores a musician opens with `lab.memory`: the file (gzip `.xml` with `CompressionStream`
  to save room) and that score's `.options` as data, listed with `<lab-shelf>`. The Score Player
  template does this.
- Pitches follow the written notes; a transposing part (B♭ clarinet, horn) plays as written.
- In a tool file exported to run on its own, the sheet says it only works inside Practice Lab.

```html
<lab-sheet id="sheet" controls picker></lab-sheet>
<script>
  const sheet = document.getElementById("sheet");
  sheet.configure({ rate: 0.75, loop: true });
  sheet.addEventListener("load", (e) =>
    lab.log(`${e.detail.title}: ${e.detail.bars} bars`),
  );
  sheet.addEventListener("move", (e) => {
    if (e.detail.pass >= 4) sheet.stop();
  });
</script>
```

## `lab.view`: full page

`await lab.view.setFullPage(true)`, called from a click, asks the app to show the tool over the whole
window: on a phone too, where pages can't make an element full screen. The app keeps its own Exit full
page bar on top, so the musician can always get back; Escape also leaves. It resolves with whether the
tool is now full page (false without a click, or in a tool file run on its own).

- `lab.view.fullPage`: true while it's on.
- `lab.view.onChange((on) => …)` hears every change, including the app's Exit bar. Returns a function
  that stops listening.
- While it's on, `<html>` has the `data-lab-full-page` attribute, so the tool can lay itself out to fill
  the window: `html[data-lab-full-page] .stage { height: 100dvh; }`.

```js
fullButton.addEventListener("click", () =>
  lab.view.setFullPage(!lab.view.fullPage),
);
lab.view.onChange((on) => {
  fullButton.textContent = on ? "Exit full page" : "Full page";
});
```

## `lab.openLink(url)`: a video search in a new tab

For tools with `"video"` (or `"youtube"`, for YouTube links) in their `permissions`. Called from a
click, `await lab.openLink(url)` asks the app to open the link in a new tab (in the iPhone and
Android apps, the system browser). Only these links work, anything else throws:

- a YouTube search: `https://www.youtube.com/results?search_query=…`
- a YouTube video: watch, youtu.be or Shorts links
- a TikTok search (`https://www.tiktok.com/search?q=…`) or video (`tiktok.com/@name/video/…`)

It resolves `true` when the app opened it, `false` without a click just before. A browser's pop-up
blocker can still stop the tab, so keep the link on the page to copy as well.

```js
const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query + " guitar lesson")}`;
link.value = url;
openButton.addEventListener("click", () => lab.openLink(url));
```

## `lab.tool`

The running tool's manifest (read-only).
