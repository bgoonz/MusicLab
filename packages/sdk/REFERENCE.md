# Practice SDK reference (v0)

Tools are single HTML files that run in a sandboxed iframe with a global `lab` object. This
reference is written for both people and the AI that will generate tools, so keep it accurate
when the SDK changes.

## What the SDK gives you

Everything below is available as `lab.*` in every tool. Pick from this list before writing your
own: the SDK pieces share one clock, one audio engine and one look, and they work in routines.

| Need | Use | Permission |
|---|---|---|
| Musical time, tempo, count-ins, looping bars, tempo ramps | `lab.clock` | — |
| Clicks, notes, chords, drums (velocity picks a real drum layer), drones, sampled instruments | `lab.sound` | — |
| Rhythms, grooves, comping and melodies; backing parts and a band that plays like players (styles, voicings, bass lines, fills, swing, chord charts with per-section styles); arrangements as data | `lab.patterns`, `lab.parts`, `lab.band`, `lab.music`, `lab.charts` | — |
| Scales, chords, intervals, keys; Roman numeral analysis (figures, secondary chords, N6, augmented sixths); note names in any system (solfège, German, scale degrees…); twelve-tone rows; guitar and keyboard voicings | `lab.theory`, `lab.voicings` | — |
| Staff notation in any clef or on a grand staff, an interactive score, staff and tab the musician writes, random exercises, a rolled progression, rhythm or lick | `lab.notation`, `<lab-staff>`, `<lab-score>`, `<lab-staff-input>`, `<lab-tab>`, `lab.random`, `lab.randomizer` | — |
| Hearing the player: pitch, note attacks, level, the notes of a chord; MIDI keyboards | `lab.mic`, `lab.midi` | `"microphone"`, `"midi"` |
| **The notes in a recording** (chords too): a take, the loop, the musician's file, or a few seconds of the microphone; naming the chords | `transcribe` on `lab.takes`, `lab.looper`, `lab.media`; `lab.takes.listen`; `lab.theory.chordsIn`, `lab.theory.chordTimeline`; a song's chord chart: `lab.media.analyze`, `lab.theory.chordChart` | `"record"` or `"media"` |
| Scoring timing and pitch; drift while the click is silent; allowing for headphones that play late, and how strictly to judge | `lab.score`, `lab.timing`, `<lab-timing>` | — |
| Did they play what's written (any instrument or voice, a tolerance for pitch, timing and slips); opening MIDI, ABC or MusicXML as a melody | `lab.reading` | `"microphone"` to listen |
| Free scores and tabs to offer as examples or defaults (MusicXML, Guitar Pro, text tab, MIDI, ABC; public domain or CC BY, with credits) | `lab.library` | — |
| Reference pitch, temperaments, transposing instruments, solfège, instrument tunings | `lab.tuning` | — |
| Pitch over time: steadiness, vibrato, range, and a drawn trace | `lab.analysis`, `<lab-pitch-trace>` | `"microphone"` for `pitchTrace` and `live` |
| A passage of real music the musician imported | `lab.excerpt` | `"excerpt": true` |
| **A YouTube, TikTok, Facebook or Instagram video** to watch and loop | `lab.video` | `"video"` |
| **The musician's own audio or video file** (MP3, M4A, WAV, MP4, MOV…) to slow down, loop, transpose | `lab.media` | `"media"` |
| **Recording the musician** and playing the take back, lined up with the click or a recording | `lab.takes` | `"record"` |
| **A looper pedal**: record a loop, overdub layers, mute, undo, half speed, reverse, save a WAV | `lab.looper` | `"record"` |
| Presets from a routine, results, bringing back missed items, flashcard scheduling, accuracy per answer (asking weak ones more) | `lab.settings`, `lab.result`, `lab.review`, `lab.spaced`, `lab.tally`, `<lab-accuracy>` | — |
| Saving progress | `lab.save`, `lab.load` | — |
| **Keeping things the musician makes or opens** (saved riffs, scores, logs, their files), kept between visits and listed for them | `lab.memory`, `<lab-shelf>` | — |
| **Giving the musician a file**: MIDI, WAV audio of a passage, MusicXML, ABC, SVG, PNG, a PDF to print, CSV, text | `lab.export`, `lab.notation.toMidi`, `lab.render.wav`, `lab.pdf` | `"export"` |
| **Opening one of the musician's files** (a score, a tab, a MIDI file, a CSV) from My files or this device | `lab.files.pick`, or a plain `<input type="file" accept>` | — |
| Ready-made controls: play button, tempo, slider, beats, pads, keyboard, fretboard, staff, score, tuner, pitch trace, falling notes over a keyboard or fretboard, timed lanes of chords or lyrics | `<lab-*>` elements, `<lab-note-highway>`, `<lab-lanes>` | — |
| A musician's own MusicXML score (from MuseScore, Sibelius, Finale, Dorico) that draws whole and plays with a cursor | `<lab-sheet>` | — |
| Showing the tool over the whole window (phones too), with the app's Exit bar on top | `lab.view` | — |
| Keyboard keys and the "?" list of them; Play and Stop from a headset, Bluetooth remote, foot switch or the lock screen | `lab.keys`, `lab.remote` | — |
| Telling screen readers what happened; opening a YouTube, TikTok or Instagram search in a new tab | `lab.announce`, `lab.openLink` | `"video"` for `openLink` |
| **The parts every tool has** (use them, don't hand-write them): the Start button with words, the mode switch, the Settings section, the Score / Streak / Best row, the answer words | `<lab-play-button kind>`, `<lab-mode-switch>`, `<lab-settings-section>`, `<lab-progress-row>`, `lab.answer` | — |

Tools never fetch, download or embed media themselves (no network, no `<iframe>`): the app shows
videos and files for them through `lab.video` and `lab.media` (`lab.youtube` and `lab.audio` are their
older, smaller versions: not for new tools).

## Combining capabilities

Most good tools join two or three of the pieces above on one clock. Patterns that work (the sections
below give each call in full):

- **Sing or play it back:** play the target with `lab.sound.note`/`sequence` (`sequence` returns its end
  time) and show it on `<lab-staff notes clef>` (`clef="grand"` for piano); from the same Start press,
  `lab.mic.start()`, then grade each `lab.mic.onPitch` reading with `lab.score.cents(hz, targetMidi)`,
  draw it with `<lab-pitch-trace live targets>`, and judge a held note with
  `lab.analysis.stability(trace.points(1))` on a `lab.analysis.pitchTrace()`. Ask for headphones, or the mic hears the speakers.
- **Sight-reading in time:** roll a passage with `lab.randomizer.seeded(seed).prompt({ … }).melody.staff`
  (or use `lab.excerpt`) into `<lab-score clock notes>`; `lab.clock.start({ countIn: 1 })`; gather
  `lab.mic.onOnset`/`onPitch`, `lab.midi.onNote` or taps at `lab.clock.inputTime()`; then
  `score.mark(lab.score.match(score.expected({ start, bpm }), played, { now: lab.clock.inputTime() }))`
  colours each note. `hide="current"` makes the reader look ahead.
- **Play-along:** `await lab.sound.load("cello", "drums")` at start; backing from
  `lab.band({ chart: lab.charts.parse("| Dm7 | G7 |"), style })`, or your own part scheduled in
  `lab.clock.onBeat`/`every` with `lab.sound.note(p, d, time, { instrument })` and
  `lab.sound.drum(name, time, { velocity })` (about 0.3 ghost, 0.9 accent). `<lab-play-button clock
  count-in="1">`, `<lab-tempo clock>`, `lab.clock.speed` for slow practice and
  `lab.clock.setRange({ from, bars, repeat })` to loop hard bars. Falling notes:
  `<lab-note-highway for="keys">` over `<lab-keyboard id="keys" midi sound>`.
- **Quiz that remembers:** build questions with `lab.theory` (`numeral("V7/V", key)`, `chordNotes`,
  `scaleNotes`, `intervalName`), play them with `lab.sound.chord`/`notes`, answer in `.lab-choices`.
  `lab.tally(saved?.tally).pick(pool, key, previous)` asks weak items more and `<lab-accuracy>` shows
  them; a deck kept for days schedules each card with `lab.spaced.review(memory, right)`; keep both with
  `lab.save`. Report `lab.result({ missed, correctItems })` and set `"review": true` so routines bring
  items back through `lab.review`; `lab.announce` each answer.
- **Call and response:** in one click, play the call (`lab.sound.sequence` or `lab.band`) and
  `lab.takes.record({ at: callEnd })`; `lab.takes.play(take, { at })` right after a replay of the call
  compares them, and `lab.takes.transcribe(take)` gives notes to check with `lab.score.match`
  (`pitch: "pitch-class"`, expected times from the take's start). "Play this chord" with nothing kept:
  `lab.takes.listen({ seconds: 4 })` → `lab.theory.chordsIn(notes)` against `lab.theory.chordNotes(target)`.
- **Learn from a recording:** `lab.media` or `lab.video` with markers and `loopBetween`, `setRate` or
  `setTrainer` to speed up each pass; `lab.media.transcribe({ from, to })` →
  `lab.theory.chordTimeline(notes)` → `<lab-lanes source="media">`; a whole song's chord chart:
  `if (lab.media.canAnalyze) lab.theory.chordChart(await lab.media.analyze({ onProgress }))`; `lab.takes.record({ withReference:
  true })` and `play(take, { withReference: true })` to hear yourself over it.
- **Take it home or keep it:** `lab.notation.toMidi`, `lab.render.wav` (reuse the playback scheduling
  code) or `lab.pdf` with `doc.svg(staff svg)`, each through `lab.export` from a click; things the
  musician makes and reopens (riffs, transcriptions, setlists) go on a `lab.memory("riffs")` shelf shown
  by `<lab-shelf>`.
- **Ready for routines:** manifest `settings` read with `lab.settings.get(key)` (start from them when
  `lab.settings.preset`), `lab.result` whenever the tally changes, settings in `.lab-settings`.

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
    { "key": "bpm", "label": "Tempo", "type": "number", "default": 70, "min": 40, "max": 200, "unit": "BPM" }
  ]
}
</script>

<style> /* your CSS */ </style>
<div> <!-- your markup --> </div>
<script> /* your code; `lab` is ready */ </script>
```

## What a tool can and can't do

- It can do anything the browser can do inside the page: DOM, canvas, SVG, CSS animation,
  Web Audio, keyboard and pointer input.
- It has no network access: `fetch`, XHR, WebSocket and loading remote images, fonts or scripts
  are all blocked. Everything it needs must be inline or come from the SDK.
- No `localStorage`, cookies or IndexedDB. Use `lab.save` / `lab.load` for progress and settings,
  and `lab.memory` for things the musician keeps (riffs, scores, files).
- No `alert`, `confirm`, `prompt`, popups, forms that submit, or navigation. Show messages in
  the page instead. The one exception: `lab.openLink` asks the app to open a YouTube, TikTok or
  Instagram search or video in a new tab (below).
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

| Site | Links it reads | `control` (play, pause, seek) | `loop` (passage, repeat, gap) | `rate` (speed) | `state` |
|---|---|---|---|---|---|
| YouTube | watch, youtu.be, Shorts, live, embed, or an 11-character ID | yes | yes | yes, the speeds YouTube offers (rounded toward 1×) | yes |
| TikTok | `tiktok.com/@name/video/…`, embed and player links | yes | yes | **no** | yes |
| Facebook | `facebook.com/…/videos/…`, `/watch/?v=…`, `/reel/…` (public videos) | yes | yes | **no** | yes |
| Instagram | `instagram.com/p/…`, `/reel/…`, `/reels/…` | **no** | **no** | **no** | only `loaded` |

**TikTok needs one tap first.** TikTok's player obeys nothing until the musician has pressed ▶
inside it once; the app's player says so, and `state.loaded` stays `false` until then. Until
`loaded` is `true`, show a line like "Press ▶ in the TikTok video once" rather than a broken button.

Short links (`vm.tiktok.com`, `fb.watch`, `facebook.com/share/…`) can't be read without opening
them; `read` and `show` say so in plain words. For slowing down a TikTok, Facebook or Instagram
clip, suggest the musician use a file they're allowed to use with `lab.media` instead.

| API | |
|---|---|
| `lab.video.read(link)` | Check a link without showing anything: `{ ok: true, provider, name, capabilities, source }` or `{ ok: false, error }` (a sentence to show the musician). |
| `await lab.video.show(link, { start?, end?, loop?, rate?, gap?, load? })` | Offer the video, optionally with a passage (seconds), repeat, starting speed (0.25–2) and a gap of 0–10 s before each repeat. Resolves to the same info as `read`, plus `loading` (true when the app is loading the player now); throws a `TypeError` with the reason for a bad link. `load: true` loads the player at once, with no "Load … video" press: use it when the musician has just pasted or typed the link (the app only allows it right after typing or a press in the tool; otherwise its Load button shows as usual). |
| `await lab.video.hide()` | Remove it. |
| `play()`, `pause()`, `seek(seconds)` | Control playback (needs `control`). `play()` starts from the passage start when outside it. Commands sent before the musician loads the player are ignored; between Load and `loaded`, the passage, loop, gap and rate are kept. |
| `setRange(start, end \| null)`, `setLoop(on)`, `setGap(seconds)`, `setRate(0.25–2)` | The passage (null end = to the end of the video), repeat, the gap, and speed (YouTube only). |
| `set({ start?, end?, loop?, rate?, gap?, markers? })` | Several of those in one request. Prefer it when changing more than one: a tool may make about ten requests a second. `markers` replaces every marker on the video. |
| `markers`, `addMarker(…)`, `removeMarker(…)`, `renameMarker(…)`, `loopBetween(a, b?)` | Markers and named loops, the same as on `lab.media` below, saved per video (site and id). Kept even before the player loads; `loopBetween` needs `loop`. |
| `state` | `{ provider, loaded, playing, time, duration, rate, start, end, loop, gap, passes, markers, error? }`. `passes` counts finished passages, for reps and `lab.result`. |
| `provider` | The site of the video currently offered, or `null`. |
| `capabilities` | The table above as data: `lab.video.capabilities.tiktok.rate === false`. |
| `onChange(listener)` | Called when the player loads, plays or pauses, the passage changes, a pass finishes, and a few times a second while playing. Returns an unsubscribe function. |

A pasted link should load by itself, with no Load button: listen for `input` (a paste is one), wait about
350 ms after typing stops, and show with `load: true`. Every YouTube form is read: `watch?v=`, `youtu.be/`,
`/shorts/`, `/live/`, `/embed/`, `m.` and `music.` links, with `t=`, `si=` or any other parameters.

```js
let timer = 0;
linkInput.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    if (lab.video.read(linkInput.value).ok)
      await lab.video.show(linkInput.value, { loop: true, load: true });
  }, 350);
});
```

```js
const info = lab.video.read(linkInput.value);
if (!info.ok) { message.textContent = info.error; return; }
await lab.video.show(linkInput.value, { start: 12, end: 20, loop: true, gap: 1 });
speedRow.hidden = !info.capabilities.rate;
lab.video.onChange((s) => {
  if (!s.loaded) status.textContent = info.provider === "tiktok"
    ? `Press "Load TikTok video" above, then ▶ in the video once.`
    : `Press "Load ${info.name} video" above to start.`;
  else status.textContent = `${s.passes} reps · ${s.time.toFixed(1)} s`;
  lab.result({ summary: `${s.passes} reps of the passage`, attempts: s.passes });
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

| API | |
|---|---|
| `await offer({ open?, link?, kind?, prompt?, start?, end?, loop?, rate?, transpose?, focus?, gap?, trainer?, mirror?, record?, stems?, compact? })` | Show the player. `kind` is `"audio"`, `"video"` or `"any"` (default); `prompt` (≤ 200 characters) says what to open. The rest are starting settings, applied once a file is open. Call it from a press in the tool and `open` happens at once, with no second button: `"file"` opens the file chooser (again, with a file already open), `"record"` starts recording the microphone (the browser asks first) and opens the recording, `"saved"` lists the musician's saved recordings (takes, Looper loops, Audio Practice takes, audio in My files; the tool never sees the list), `"link"` with `link` (a YouTube link, ≤ 300 characters) records the video's sound while YouTube's player plays it (only where `canOpenLink`). Without `open`, a press opens the file chooser when no file is open and `record` isn't set. An offer made without a press (as the tool loads) just shows the player. `compact: true` is for a tool with its own Play, position and Open buttons (`play()`, `seek()`, `state`, `peaks`): once a file is open the player takes no room on the page, and comes back by itself for what only it can show (a video's picture, the question before a song is separated, an error, a Play the browser wants pressed on the page). Offer again without it to show every control. Older apps show the whole player. |
| `canOpen`, `canOpenLink` | Whether this app does `open` (false in apps from before it: they ignore it and show the player, whose own buttons open a file) and `open: "link"` (a computer's Chrome or Edge, with the feature on; elsewhere offer `"record"` instead). |
| `await stopRecording()` | Stop the recording running in the player (`state.recording` not null); it opens in the player. Resolves false when nothing was recording or in apps from before it. |
| `await hide()` | Remove the player. |
| `play()`, `pause()`, `seek(seconds)` | Control playback. `play()` starts from the loop start when outside it, and may need the musician to press Play once first. |
| `setRange(start, end)`, `setLoop(on)`, `setGap(0–10)` | The passage in seconds, whether it repeats, and the pause before each repeat. |
| `setRate(0.25–2)`, `setTranspose(−12…12)`, `setFocus("full" \| "low" \| "mid" \| "high")`, `setMirror(on)` | Speed, key, which part to hear, mirroring. |
| `stems`, `await separate()`, `setStems({ vocals?, drums?, bass?, other?, guitar?, piano?, rest? })` | A song separated into its parts. Offer it with `offer({ stems: true })`. `stems` is `{ status, message?, levels, parts? }`: `status` is `"off"` (this app or song can't; always in older apps), `"ready-to-ask"`, `"asking"`, `"working"` or `"ready"`. `separate()` has the player ask the musician (the song leaves the device only when they agree there) and resolves false where it can't. Once `"ready"`, `parts` is `[{ name, level? }]`: `"vocals"`, `"drums"`, `"bass"`, `"other"` (everything else; the four make the whole song), and for a song separated since December 2026 also `"guitar"`, `"piano"` and `"rest"`, the pieces of `"other"`; `level` as below, once the app has measured it. Older apps leave `parts` out (four parts, no `stemPeaks` or `saveStem`). `setStems` sets how loud each part plays, 0–1; guitar, piano and rest play at `other` × their own level, so `{ guitar: 0 }` is the song without its guitar. Once `"ready"`, `transcribe({ stem })` and `analyze({ stem })` listen to one part: `"vocals"`, `"drums"`, `"bass"`, `"other"` or `"no-drums"`, and answer `level` too: how loud that part is against the whole recording (1 as loud; under about 0.03 the part is empty, so a song with no voice and no drums is one instrument and is better written whole with `layout: "chords"`); `analyze({ stem: "drums" })` also answers `drums: [{ drum: "kick" \| "snare" \| "hat", time, strength }]`. |
| `stemPeaks(part)`, `await saveStem(part)` | For a separated song whose `stems.parts` is there: one part's waveform, shaped like `peaks` (empty until the app has drawn it), and saving one part to the musician's device as an audio file named for the song and the part. Call `saveStem` from the musician's press (a Save button); it needs `"export"` in the manifest permissions and resolves false when it can't (no press, no such part, an older app). |
| `setTrainer({ from, to, step } \| null)` | The speed trainer: rates 0.25–2, `to ≥ from`, `step` 0.01–0.5 per pass. Setting it jumps to `from`. |
| `set({ start?, end?, loop?, rate?, transpose?, focus?, gap?, trainer?, mirror?, markers? })` | Several settings in one request. Prefer it when changing more than one: a tool may make about ten requests a second, and each `set…` call is one. `markers: [{ time, name, id? }]` replaces every marker at once (ids are made up when left out); use it to set up many sections, not one `addMarker` each. |
| `markers` | The markers on the open file: `[{ id, time, name }]` in time order (at most 100; names 1–60 characters). Also `state.markers`. |
| `await addMarker(name?, time?)` | Add a marker at `time` (seconds; default: where it's playing) named `name` (default "Marker N"); also `addMarker({ name, time })`. Resolves to the new `{ id, time, name }`. |
| `removeMarker(marker)`, `renameMarker(marker, name)` | A marker is the marker itself, its id or its name. |
| `loopBetween(a, b?)` | Loop the passage between two markers (or ids, names or times in seconds), in either order; leave out `b` to loop up to the next marker (or the end). Turns looping on and jumps to the start, in one request. |
| `state` | `{ loaded, kind: "none" \| "audio" \| "video", name, duration, time, playing, rate, start, end, loop, gap, transpose, focus, trainer, mirror, passes, markers, recorded?, source?, recording? }`. `recording` is `{ seconds, source: "microphone" \| "video" }` while the player records (null otherwise), so the tool can show its own state; `source` is where the open file came from: `"file"`, `"recorded"`, `"saved"` or `"link"`. A `"link"` recording is kept in memory only: the app never saves, separates or exports it, so hide your own saving and sharing for it. |
| `peaks` | Loudest level (0–1) in each of up to 400 slices of the file, for drawing your own waveform (empty for very large files). |
| `await transcribe({ from?, to?, lines?, onProgress? })` | The notes the app hears in the open file: `{ notes: [{ midi, time, duration, velocity }], seconds, truncated }`, several at once (chords too; Spotify's Basic Pitch). Leave out `from` and `to` for the passage the player loops. Times are seconds in the file. At most 90 s per call (it rejects a whole long file with no loop, and hears the start of a longer passage: `truncated`); the first call loads the model (a few seconds, once). Not exact on a full band mix: treat it as a guess to check by ear. Name chords with `lab.theory.chordsIn(notes)`. With `lines: true` it hears up to 6 minutes in one call and adds `lines: { solo, melody, bass, struck? }`, the same sound decoded one note at a time (`solo` for one instrument alone, `melody` and `bass` for a band), which holds long notes and hears repeated ones better: give them to `lab.notation.songScore`. `struck` is everything heard, but only the notes whose attacks are sure (fewer, and few that were never played): `songScore` writes each strum of one instrument's chords from it. Older apps leave `lines`, and apps from before `struck` leave `struck`, out. From a separated song each note also has `loudness`: how loud it was in its own part (1: as loud as the whole recording usually is). `songScore` plays its notes back by it. `onProgress(0–1)` follows the work. |
| `onChange(listener)` | Called when a file opens, playback starts or stops, any setting changes, a pass finishes, and about ten times a second while playing. Returns an unsubscribe function. |

```js
// One press: the file chooser opens at once (Record and Saved the same way).
openButton.onclick = () => lab.media.offer({ open: "file", prompt: "Open the solo you're learning" });
recordButton.onclick = () => lab.media.offer({ open: "record", record: true });
savedButton.hidden = !lab.media.canOpen;
savedButton.onclick = () => lab.media.offer({ open: "saved" });
if (lab.media.canOpenLink)
  linkButton.onclick = () => lab.media.offer({ open: "link", link: linkInput.value });
lab.media.onChange((s) => {
  stopButton.hidden = !s.recording;
  stopButton.onclick = () => lab.media.stopRecording();
});

await lab.media.offer({ prompt: "Open the solo you're learning", loop: true, gap: 1,
  trainer: { from: 0.6, to: 1, step: 0.05 } });
lab.media.onChange((s) => {
  if (!s.loaded) return;
  status.textContent = `${s.name}: pass ${s.passes + 1} at ${Math.round(s.rate * 100)}%`;
  lab.result({ summary: `${s.passes} passes, up to ${Math.round(s.rate * 100)}%`, attempts: s.passes,
    measurements: { "top speed %": Math.round(s.rate * 100) } });
});
bassButton.onclick = () => lab.media.setFocus("low");
startButton.onclick = async () => {
  await lab.media.set({ start: 31.5, end: 36, loop: true, trainer: { from: 0.7, to: 1, step: 0.05 } });
  await lab.media.play();
};
```

Sections from markers: list the musician's markers and loop the one they pick.

```js
markButton.onclick = () => lab.media.addMarker(nameInput.value || undefined);
let shown = "";
lab.media.onChange((s) => {
  // Called ten times a second while playing: redraw only a changed list, or a button goes mid-press.
  const list = JSON.stringify(s.markers);
  if (list === shown) return;
  shown = list;
  sectionList.replaceChildren(...s.markers.map((m) => {
    const button = document.createElement("button");
    button.textContent = `${m.name} (${m.time.toFixed(1)} s)`;
    button.onclick = async () => { await lab.media.loopBetween(m); await lab.media.play(); };
    return button;
  }));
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
  const take = await lab.takes.stop();          // the new take: { id, name, duration, … }, or null if too short
  await lab.takes.setData(take, { scores });    // keep your own results with it (JSON, ≤ 50 KB)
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
  microphone delay. The `at` it gives is later than asked when the microphone opened late: line up with that one.
  **Call it in a click or key handler**: use `at` to begin later.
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
each overdub records the loop again. The app says so under the tool; to say it
yourself, show `state.headphonesTip` (in the app's language) and call `lab.looper.headphones(on, { shown: true })`.

```js
// The first layer: from a press, 4 clicks of count-in, then 2 bars of 4 at 90 BPM.
recordButton.onclick = async () => {
  const { id, at } = await lab.looper.record({ bars: 2, bpm: 90, beatsPerBar: 4, countIn: 4 });
};
// Later presses: an overdub over the playing loop (one pass, or `passes`), or finish() for a free loop.
overdubButton.onclick = () => lab.looper.record({ passes: 1 });
lab.looper.onChange((state) => {
  if (state.finished) lab.announce(`Layer ${state.finished.number} recorded.`);
  drawLayers(state.layers);          // [{ id, number, muted, volume, peak }]
});
```

- `record(options)` → `{ id, at }` (the layer's id and the `lab.clock` time it begins). **Call it in a
  click or key handler** (the app refuses otherwise). The first layer sets the loop: `bars` (1–32) at
  `bpm` and `beatsPerBar` (default `lab.clock`'s tempo and meter), or leave `bars` out for a free loop
  that `finish()` closes, rounded to whole beats (`quantize: "beat"`, the default), `"bar"` or `"none"`.
  Later calls overdub while the loop plays (starting it from the top if it was stopped) and stop by
  themselves after `passes` (1–8, default 1), or go on until `finish()` (or a `pedal()` press) with
  `passes: null`. `at` is a clock time, `"bar"` (the clock's next
  downbeat), `"loop"` (the loop's next start) or `"now"`; without `at`, `countIn` (0–8) clicks first.
  `at: "sound"` (first layer only, no count-in) waits until the musician starts playing and begins
  there, keeping the 30 ms before the first loud sound, so nobody has to press and play at once: the
  status is `"waiting"` with `recording.sound: true` until then, and it gives up after 30 s of quiet.
  For a free loop played to no click, pass `quantize: "none"` so its length isn't rounded to a beat.
  `playAfter: false` (first layer) stops when the loop closes, so the musician presses Play to hear it;
  `quietFrom` (overdubs, a clock time) silences the loop from there until the layer begins, so a count-in
  is heard with the click alone.
  With `at: "sound"`, `stopOn: "silence"` also closes the loop by itself when the musician stops: the
  input quiet (judged against the room heard while waiting) for `silenceSeconds` (default 2), just
  after the last note's ring, rounded by `quantize` (leaning short, so a ringing last note isn't
  another bar). `trim` (default true) silences the quiet before a take's first note and after its
  last, keeping its length and place in the loop; a free loop with no rounding (`quantize: "none"`
  or no `bpm`) closed by `finish()` is also cut to the playing, so it comes round straight after the
  last note's ring (and, begun at the press, starts at the first note). For overdubs on a speaker: `louder` (1–4) plays the
  loop that many times louder while the layer records (where its peaks leave room; its quiet parts more), and
  `cancelBleed: true` takes the loop's own sound back out of the take and moves the take into time with
  where that sound was, when the app clearly finds it (otherwise the take stays as recorded); a layer it did so for has `bleedDb` in its summary, and `trimmed: true`
  when its ends were silenced. Every overdub that tried has `bleed` in its summary: `outcome`
  ("cancelled", "unsure" or "unclear"), `delayMs` (how late the loop's sound reached the microphone), `movedMs` (how much earlier the layer was moved for it)
  and what each stage took out. `systemCancel: true` opens the overdub's microphone with the device's
  own echo cancelling (an iPhone's voice processing), noise suppression and gain control still off.
  This device's measured microphone delay is taken off, so a layer lands where it was played. A first
  layer with no `at` begins when the microphone first sends sound (a phone can take a moment to open
  it); a take whose place was set keeps it, and when the microphone was over 20 ms late its summary
  has `lateSeconds` (its start is missing). A microphone layer's summary has `inputPeak`, the input's
  loudest moment before the app's make-up gain (under 0.005: almost silent; 0.98 or more: it reached
  full level). To keep
  a click going with the loop, start `lab.clock` and pass bar 1's downbeat time as `at`, as
  `templates/looper.html` does.
- `finish({ at })` ends the recording now and keeps playing (closes a free loop). `at` is when the
  musician pressed, on the audio clock (e.g. from a `pointerdown`'s time, so the loop ends where the
  finger landed rather than when it lifted); the app uses it when it is within the last half second.
  `stop()` stops playing; a
  recording in progress is kept. `play({ at, from })` plays from the loop's start, or `from` seconds
  into it to carry on after a pause (`at`: a clock time or `"bar"`).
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
  a WAV, `passes` times through (1–8); the app asks the musician first. `save({ check: true })` saves
  the last overdub whose bleed was cancelled instead: a stereo WAV of the take as recorded (left) and
  what the speaker played (right), for checking the clean-up.
- `keep({ name, layers })` → `{ ids }`: keeps the mix, and with `layers: true` each layer, as takes on
  this device (they appear in `lab.takes.list()` and the takes list under the tool). From a press.
- `sources({ ask })` → `{ permission, devices: [{ id, label }], midi, source, deviceId }`. `permission`
  is `"granted"`, `"prompt"`, `"denied"` or `"unknown"`. `ask: true` (from a press) opens the browser's
  microphone prompt so the input names can be shown. `devices` are the microphones and audio interfaces.
- `pedal(options)` is one footswitch, as on a pedal: from a press it records the first layer when the
  looper is empty (`options` as for `record()`), finishes a recording or overdub (at `options.at`
  when it is a time: the press's own), cancels a count-in,
  and otherwise overdubs (playing a stopped loop first; of `options`, an overdub uses only `passes`
  and `at`). Resolves to `"recorded"`, `"finished"`,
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

Limits: 8 layers (undone ones don't count), loops of 0.25–60 seconds (32 bars at most), 30 recordings a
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
await lab.youtube.show("https://youtu.be/M7lc1UVf-VE", { start: 12.5, end: 28, loop: true, rate: 0.75 });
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

| API | |
|---|---|
| `await offer({ start?, end?, rate?, loop?, prompt? })` | Show the player, asking the musician to open a file (`prompt` says what for). `start`/`end` set a loop in seconds once a file is open. |
| `await hide()` | Remove the player. |
| `play()`, `pause()`, `seek(seconds)` | Control playback. `play()` may need the musician to press Play once first. |
| `setRange(start, end)`, `setLoop(on)`, `setRate(0.25–2)` | The passage, whether it repeats, and the speed. |
| `state` | `{ loaded, name, duration, time, playing, rate, start, end, loop }`. |
| `peaks` | Loudest level (0–1) in each of up to 400 slices of the file, for drawing a waveform. |
| `onChange(listener)` | Called when a file loads, playback starts or stops, the range or speed changes, and about ten times a second while playing. Returns an unsubscribe function. |

```js
await lab.audio.offer({ prompt: "Open the recording your teacher sent", loop: true });
lab.audio.onChange((s) => {
  if (s.loaded) status.textContent = `${s.name}: ${s.time.toFixed(1)} s of ${s.duration.toFixed(0)}`;
});
slowButton.onclick = () => lab.audio.setRate(0.75);
```

## `lab.clock`: musical time

Sample-accurate scheduling on the audio clock (Tone.js Transport). Always schedule sound with
the `time` you are given, and do visual updates inside `ui()`: it runs them when the sound is heard,
allowing for the output's delay (`lab.timing`), so a beat light lands on the click even over Bluetooth.

| API | |
|---|---|
| `lab.clock.bpm` | Get/set the written tempo (20–400). The clock plays it times `speed`, and changing `speed` never changes it. |
| `lab.clock.speed` | Practice speed 0.25–2 (default 1): `0.7` plays every written tempo (bpm, tempo map, a range's tempo plan) at 70%. Show the player the effective BPM. |
| `lab.clock.setTempoMap([{ bar, beat?, bpm?, meter? }, …])` / `.tempoAt(bar, beat?)` / `.meterAt(bar)` | Written tempo and time-signature changes through a piece, landing exactly on their beat (bars from 0). `meter` (`[3, 4]` or `{ beats, unit }`) starts a bar. `null` removes it. Loops replay the marks in their range. Marks with only a `meter` leave the tempo to the player. Below. |
| `lab.clock.setBpm(bpm, time?)` | Set tempo; with `time` the change lands exactly on that beat. |
| `lab.clock.rampTo(bpm, seconds)` | Glide the tempo. |
| `lab.clock.setMeter(beats, unit = 4)` / `.meter` | Time signature, e.g. `setMeter(3)`, `setMeter(6, 8)`; with meter marks in the tempo map, the meter before the first one. |
| `lab.clock.swing` / `.setSwing(amount, "8n" \| "16n")` | Swing 0–1. |
| `await lab.clock.start({ countIn })` | Start, optionally with N bars of count-in clicks. |
| `lab.clock.countInClick = { sound, volume }` | The count-in's click. Set it to what the tool passes to `lab.sound.click` (e.g. `{ sound: "wood", volume: 0.4 }`) whenever the tool's click isn't the default beep, so the count-in and the beat sound alike. `start({ countIn, click })` sets it for one start. |
| `lab.clock.stop()` / `.pause()` / `.toggle()` / `.running` | Transport control. |
| `lab.clock.onBeat(cb, { duringCountIn })` | Call back on every beat of the bar's meter. Returns a cancel function. |
| `lab.clock.every(interval, cb)` | Call back every `"8n"`, `"16n"`, `"8t"`, `"1m"` (each bar, in its own meter), … |
| `lab.clock.on("start" \| "stop" \| "tempo" \| "meter" \| "loading", fn)` | Events (`"loading"`: `start()` is waiting for samples, see `lab.sound.whenLoaded`). Returns an unsubscribe function. |
| `lab.clock.position()` / `.now()` | Current position and the scheduler's audio time (runs slightly ahead of what is heard). |
| `lab.clock.inputTime()` | Audio time of what the listener hears right now. Compare taps or key presses against callback `time` values to score timing. It allows for the output's delay: measured for these speakers or headphones (`lab.timing`), else what the browser reports. |
| `lab.clock.setRange({ from, bars, repeat, tempo })` / `.range` | Play or loop a range of bars instead of from bar 0 (below). `setRange(null)` goes back to the whole piece. |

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
  { bar: 8, meter: [3, 4] },            // bar 8 on is in 3/4
  { bar: 10, meter: [4, 4], bpm: 104 }, // back to 4/4, a little faster
]);
lab.clock.onBeat(({ time, beat, meter }) => lab.sound.click(time, { accent: beat === 0 }));
lab.clock.meterAt(9);                   // { beats: 3, unit: 4 }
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
  from: 4,                        // bar 4 (bars count from 0; show people bar + 1). Or { bar: 4, beat: 2 }.
  bars: 2,                        // length of one pass (or `beats: 6`); leave out to play on from `from`
  repeat: 4,                      // passes, then the clock stops itself (default: until stopped)
  tempo: { step: 4, to: 120 },    // +4 BPM at each pass boundary, held at 120 (or { start, step, to },
                                  // or { passes: [80, 90, 100] }); negative steps slow down
});
await lab.clock.start({ countIn: 1 });  // the count-in plays once, before the first pass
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
- To jump while playing (a bar clicked mid-song), pass `setRange(range, { countIn: 0 })`: play
  moves there at once with no count-in (or that many bars of one), and no `stop`/`start` event fires.
- A range set while paused plays from its start at the next `start()`.

To judge taps against the beat, use `lab.score.match` with `lab.clock.inputTime()` (its example below).

## `lab.timing`: how late the sound reaches the musician

Every output plays late: a speaker or wired headphones by a few tens of ms, Bluetooth headphones
often by 150 to 250 ms, and Safari doesn't say how much. `lab.clock` allows for it in `ui()` and
`inputTime()`, and `lab.mic` times are corrected too. The app measures it by itself, with nothing for the
musician to time: it plays a few chirps and finds them in what the microphone hears. That runs the first time
a tool that judges timing starts listening (below, "Microphone timing"); until then the browser's figure is
used. The app keeps one measurement per output and gives every tool the right one. A tool that judges taps
without ever listening can put `<lab-timing>` in its Settings; `strictness` there adds a "How strict" choice.

| API | |
|---|---|
| `lab.timing.offset` | Seconds between the audio clock and the musician hearing it on this output: measured, else the browser's figure. |
| `lab.timing.measured` / `.kind` | Whether `offset` was measured; what the sound comes out of: `"speaker"`, `"wired"`, `"bluetooth"` or `"unknown"`. |
| `await lab.timing.measure()` | Run the app's sound check now, from a press. Resolves with the result, or `null` if it was skipped or the microphone is off. `<lab-timing>` has the button for it. (An exported tool has no app to do it: there it opens a dialog and the musician taps along.) |
| `lab.timing.begin({ kind, onClick })` / `.measuring` | Only for a tool with its own measuring screen: starts the clicks and returns `{ tap(), cancel(), done, clicks, leadIn }`. Call `tap()` on every press (pointerdown or keydown); `done` gives `{ ok: true, latencyMs }` or `{ ok: false, message }`, already applied. |
| `lab.timing.onChange(fn)` | The output or its measurement changed. Returns an unsubscribe function. |
| `lab.timing.forget()` | Back to the browser's figure until the tool is closed. |
| `lab.timing.scale(strictness)` / `.strictnessLevels` | `"lenient"` 1.5, `"moderate"` 1, `"strict"` 0.6: what to multiply your own timing window by. |

```html
<button class="lab-pad" id="pad">Tap</button>
<lab-settings-section plain><lab-timing strictness></lab-timing></lab-settings-section>
<script>
const beats = [], judge = document.querySelector("lab-timing");
lab.clock.onBeat(({ time }) => { beats.push(time); lab.sound.click(time); });
pad.addEventListener("pointerdown", () => pad.textContent = lab.score.timing(beats, [lab.clock.inputTime()], 0.08 * judge.scale).hits.length ? "On time" : "Off");
</script>
```

## `lab.sound`: instruments

Pitches are note names (`"C4"`, `"F#3"`, `"Bb"`), MIDI numbers (0–127) or frequencies (≥ 128 Hz).
Durations are Tone times (`"8n"`, `"2n"`) or seconds. `time` defaults to now.

| API | |
|---|---|
| `click(time?, { accent, volume, sound })` | Metronome click. `sound`: `"beep"` (default) or `"wood"` (synthesized), `"woodblock"`, `"claves"`, `"rim"` (sampled). |
| `note(pitch, duration?, time?, { instrument, velocity, glide, muted })` | One note. The default instrument is `"piano"`. Pitch is a note name (`"A4"`), a MIDI number, a frequency of 128 or more, or a frequency written `"82.4Hz"` (a bare number below 128 is a MIDI note, so a bass string at a reference other than 440 is written with `Hz`). `glide: { to, after?, over? }` slides the pitch to `to` (a bend, slide or slur), starting `after` seconds into the note (default 0) and taking `over` seconds (default 0.08). `muted: true` plays a dead note: a short scratch with a hint of pitch. |
| `notes(pitches, duration?, time?, opts)` | Several notes at once (`muted` works here too; `glide` is for `note` only). |
| `hold(pitch, { instrument, velocity })` | A note that sounds until you call the function it returns (a key held down; `<lab-keyboard sound>` uses it for computer keys). Stop releases it too. |
| `chord("Cmaj7" \| pitches, duration?, time?, { octave, instrument })` | A chord from a symbol, voiced upward. |
| `sequence(items, { gap, duration, time, instrument })` | Melody or arpeggio; `null` is a rest, a nested array is a chord. Returns the end time. |
| `drum(name, time?, { velocity })` | A hit from the sampled drum kit (names below). A closed hi-hat cuts off an open one. |
| `await load(...names)` | Load sampled instruments and/or `"drums"` ahead of time. Call it when the tool starts or when the user picks an instrument. |
| `await loadNotes(instrument, pitches)` | Load only the samples these pitches play from (each sampled note covers its neighbours), not the whole instrument: a reference note, a chart's chords. Other notes still play, stretched from the nearest loaded sample, and load as they're played. `lab.band` does this for its chart itself. |
| `await loadDrums(names)` | Load only these drums from the kit. |
| `loading` / `await whenLoaded(timeoutMs?)` | Whether samples asked for with `loadNotes`/`loadDrums` are on their way; resolves when they've arrived (`false` after the timeout, default 10 s). `lab.clock.start()` waits for them (up to 8 s), and `<lab-play-button>` shows "Loading sounds…" meanwhile. |
| `isLoaded(name)` | Whether a sampled instrument or `"drums"` is ready. |
| `instruments` / `drums` | The available names. |
| `drone(pitch, { waveform, instrument, volume, fade })` | A sustained tone that never runs out. Returns `{ setPitch, setVolume, stop }`. With `instrument` (one that holds a note: `organ`, `strings`, `violin`, `viola`, `cello`, `contrabass`, `choir`, a wind or a brass instrument) it loops that instrument's sample with a crossfade, re-pitched to the exact frequency asked for (pure intervals stay pure); the waveform plays until the samples load. |
| `volume` | Master volume 0–1. |
| `cancelScheduled()` | Silence the music now: drop notes queued ahead, release playing ones, fade tails and echoes. Drones carry on. `lab.clock`'s stop and pause call it. |
| `stopAll()` | Silence everything: `cancelScheduled()` and stop every drone. |

**Sampled instruments** (real recordings: the Salamander Grand Piano, VSCO 2's orchestra, guitars and basses from free libraries, the rest MuseScore's SoundFont): `piano`, `electric-piano`,
`organ`, `vibraphone`, `marimba`, `nylon-guitar`, `steel-guitar`, `electric-guitar`,
`acoustic-bass`, `electric-bass`, `violin`, `cello`, `strings`, `choir`, `trumpet`, `trombone`,
`alto-sax`, `clarinet`, `flute`, `piccolo`, `oboe`, `bassoon`, `soprano-sax`, `tenor-sax`,
`baritone-sax`, `french-horn`, `tuba`, `viola`, `contrabass` (bowed double bass) and `banjo`. Each plays at
sounding pitch; for a transposing instrument's written notes see `lab.tuning`. Notes are held for up to about four seconds; for longer
reference tones use `drone`.

**Synthesized instruments**, always instant: `keys`, `synth`, `bass`. (`pad` was retired; a tool that names it gets `strings`.)

**Drums** (kick, snare, hats, ride, crash and toms have three velocity layers, so `velocity` changes the sound, not just the level): `kick`, `snare`, `rim`, `clap`, `hat`, `pedal-hat`, `openhat`, `tom-low`, `tom-mid`,
`tom-high`, `crash`, `ride`, `ride-bell`, `tambourine`, `cowbell`, `shaker`, `claves`,
`woodblock-high`, `woodblock-low`.

Samples download on first use (the middle of the piano a second after the first click, if the tool
hasn't asked for any sound by then), and until they arrive a synth plays instead. Call
`lab.sound.load(...)` for every sampled instrument the tool uses, at startup or when the user picks one:
`lab.sound.load("cello", "drums")`; for a few known notes, `lab.sound.loadNotes("strings", ["A4"])`
loads far less.

## `lab.patterns`: reusable rhythms, grooves and melodies

Beat-relative events you build once and reuse: transpose, retempo, join, play on the clock,
and score. Events are `{ beat, duration?, velocity?, pitch?, drum?, chord? }` (beats from 0).

| Make | |
|---|---|
| `rhythm("x.x.X--.", { step, pitch?, drum?, chord? })` | `x` note, `X` accent, `g` ghost note, `.` rest, `-` holds what came before (a note, or a rest after `.`); each character is `step` beats (default 0.25). |
| `drums({ kick: "x...x...", snare: "..x...x." }, { step: 0.5 })` | A groove, one grid per drum. |
| `melody(["C4", "E4", null, "G4"], { step: 0.5 })` | Notes in a row; `null` is a rest. |
| `pattern(events, { beats })` | Anything else. `chord: true` means "the current chord" (comping). |
| `grooves.rock` … `pop`, `ballad`, `swing`, `bossa`, `funk`, `"hip-hop"`, `samba`, `reggae`, `train`, `shuffle`, `"afro 6/8"`, `waltz`, `gospel`, `"12/8 blues"`, `motown`, `disco`, `"cha-cha"`, `"jazz waltz"`, `country`, `fusion` | One bar of drums: 4/4, except `waltz` and `"jazz waltz"` (3 beats, for `setMeter(3)`); `shuffle`, `"afro 6/8"`, `gospel` and `"12/8 blues"` are in triplets. |
| `comping.sustain` … `pulse`, `charleston`, `"half notes"`, `anticipation`, `skank`, `bossa`, `shuffle`, `waltz`, `gospel`, `"12/8 blues"`, `offbeats`, `"cha-cha"`, `"jazz waltz"`, `country`, `funk`, `fusion`, `"hip-hop"`, `ballad` | One bar of chord rhythm (`skank`: 2 and 4; `country`: 2, 4 and a push; `funk`: sixteenth stabs; `waltz`: beats 2 and 3, 3/4; `"jazz waltz"`: 1 and the off-beat of 2). |
| `styles["medium swing"]` … `"jazz waltz"`, `bossa`, `samba`, `"cha-cha"`, `"afro 6/8"`, `gospel`, `"slow blues"`, `shuffle`, `rock`, `pop`, `ballad`, `funk`, `"hip-hop"`, `motown`, `disco`, `reggae`, `country`, `train`, `waltz`, `fusion`, `blues` | `{ groove, comping, bass, beats }` that go together, for `lab.band({ style })`. |
| `readStyle("medium swing, comping=pulse")` | A style as text, as in a chart's `[B: …]`: a style name, then `groove=`, `comping=`, `bass=` (`roots`, `walking`, `two-beat`, `off`) changes. Returns `{ style?, groove?, comping?, bass? }`; throws for unknown names. |
| `rhythms.tresillo` … `quarters`, `eighths`, `"son clave"`, `"rumba clave"`, `backbeat`, `offbeats` | Rhythm cells. |
| `transposeChord("Dm7", 2)` | `"Em7"` (keeps quality and slash bass). For a whole chart add the key it is in now, and the names follow the key it moves to: `transposeChord("Cm7", 1, "Bb")` is `"C#m7"` (B major), not `"Dbm7"`. |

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
  if (bar % 2 === 0) lab.parts.create("call").play(call, time, bpm);      // bandmate plays
  else expected.push(...call.expected({ start: time, bpm, bar }));        // you answer
});
```

## `lab.parts` and `lab.band`: backing parts

`lab.parts.create(name, { volume, instrument })` makes a named layer with the same calls as
`lab.sound` (`note`, `notes`, `chord`, `drum`, `click`) plus `play(pattern, time, bpm,
{ chord, instrument })`. Each part has `mute(on = true)`, `unmute()`, `solo(on = true)`,
`volume` (0–1, scales velocity), `muted`, `soloed` and `audible(time)`. While any part is soloed
only soloed parts play. **While the clock runs, mute and solo land on the next downbeat** (or the
start of the next pass in a range), so the band drops out and comes back in time; pass
`{ now: true }` to change at once. A band with its default feel plays a bar as a whole, so there `{ now: true }`
and a new `volume` are heard from the next bar (with `feel: "strict"`, from the next beat). `lab.parts.muteAll(on)`, `lab.parts.unsolo()`,
`lab.parts.get(name)`, `lab.parts.all`.

**Effects:** `part.effects({ eq, reverb, delay, drive })` puts EQ, reverb, delay and drive on a whole
part (one chain for all its notes, built only when an effect is first turned on). `eq: { low, mid,
high }` in dB (−24 to +12); `reverb` 0–1 (send to one shared short room); `delay: { time, feedback,
wet }` (`time` a Tone time like `"8n"` or seconds up to 1.5, set from the tempo when given; `feedback`
0–0.9) or just a wet level 0–1 (`"8n"`, feedback 0.3); `drive` 0–1. Anything left out stays as it
was; `null` turns an effect off (`0` too for `reverb`, `delay` and `drive`; for `eq`, `null` or all
three bands at 0). Returns the part's effects; `part.effects()` reads them.
`band.effects(...)` does the same for the band's chords, bass and drums together (a band part given
its own effects uses those). Clicks stay dry. The reverb takes a moment to build: until then notes
play dry, and `await part.effectsReady()` waits for it.

```js
const lead = lab.parts.create("lead", { instrument: "electric-guitar" });
lead.effects({ drive: 0.4, delay: { time: "8n.", feedback: 0.35, wet: 0.25 }, reverb: 0.2 });
const band = lab.band({ chords: ["Am7", "D7"], style: "bossa" });
band.effects({ reverb: 0.25, eq: { high: -3 } });
reverbSlider.oninput = () => band.effects({ reverb: Number(reverbSlider.value) });
```

`lab.clock.nextDownbeat()` gives the audio time of that next downbeat (null when stopped).

`lab.band(options)` is a ready backing band on the clock, made of the parts `"chords"`,
`"bass"`, `"drums"` and `"click"`:

```js
const band = lab.band({
  chords: ["Dm7", "G7", "Cmaj7", "Cmaj7"], barsPerChord: 1,
  style: "medium swing",      // a name from lab.patterns.styles: groove, comping and bass together
  groove: "swing",            // a name from lab.patterns.grooves, a pattern, or "off" (wins over the style)
  comping: "charleston",      // a name from lab.patterns.comping, a pattern, or "off"
  bass: true, click: false, instrument: "piano", bassInstrument: "acoustic-bass", crash: true,
});
band.set({ groove: "bossa" });            // change anything; applies from the next bar (next beat with feel: "strict")
band.parts.drums.mute();                  // the drums drop out at the next downbeat
band.chordAt(bar, beat);                  // the chord at a bar (and beat)
band.sectionAt(bar); band.styleAt(bar);   // the chart section, and what plays there
band.remove();                            // take the band off the clock
```

**The band plays like a band** (`feel: "human"`, the default). It doesn't just repeat the
patterns: the pianist voices each chord the way the style does (rootless voicings in jazz and bossa,
shells in blues, triad inversions in pop, power chords in rock, drop-2 in ballads, fourths in
fusion) and moves to the nearest voicing of the next chord; varies the comping rhythm bar to bar and
sometimes pushes the next chord in early; the bassist plays the style's line (pop, rock, funk with dead
notes, bossa, Motown, boogie, reggae, disco, walking…) with approach notes into each change; the
drummer plays dynamics, ghost notes and a fill at the end of every 4- and 8-bar phrase, with a crash
on the next downbeat (in 4/4 the rock, pop, ballad, funk, fusion, hip-hop, shuffle, 12/8 blues, gospel,
disco and samba grooves are a real drummer's recorded bars and fills; `drummer: "pattern"` plays the
groove exactly as written instead). The players choose as they go: where a real drummer plays, the pop,
ballad, funk, hip-hop and Motown bass plays on the drummer's kick; walking lines, bass patterns and
comping rhythms are picked bar by bar and not twice running; a swing band's first time through a chart
of 8 bars or more is in two; a guitar strums a real guitarist's rhythm (rock, pop, ballad, bossa,
swing, funk; keys take the bossa one); a walking bass plays real recorded walking and two-feel
phrases (JJazzLab's, LGPL 2.1) matched to the chart's chords, walking by rule where none fits; and the
band opens up each time round. `players: "written"`
plays one written pattern per bar instead. Off-beats swing in swing styles (or by `lab.clock.setSwing`), each player sits a
little ahead of or behind the beat, and the band gets a little room reverb. It's repeatable: the same
bar always plays the same way.

- **Use `feel: "strict"` when timing must be exact** (a rhythm-accuracy drill that plays the band as
  the reference): every part exactly on the grid, the written comping every bar, chords in root position.
  `humanize: 0.5` keeps the arrangement but halves the timing and dynamics feel; `room: 0` is dry.
  Grading the *player* never depends on the band's feel: score against your own expected notes.
- **Don't write your own synth, comping or bass logic for a backing track:** give `lab.band` the
  chords and a style; set `instrument` (`"piano"`, `"electric-piano"`, `"organ"`,
  `"electric-guitar"`, `"nylon-guitar"`…) and `bassInstrument` (`"acoustic-bass"` for jazz). With no
  `instrument`, `reggae` and `blues` play the electric guitar and `country` the steel-string guitar; once
  a tool names an instrument, the band keeps it whatever style follows.
- If the arranger ever fails, the band plays that bar the plain way, so a tool never goes silent.

`bass: "walking"` plays a walking line, one note a beat: the root, then a way through the chord's
tones, its scale (Dorian on minor chords, Mixolydian on dominants, …) or chromatic steps, and an
approach into the next chord from a half step below or above, or from its fifth (`true` or `"roots"`
plays the style's own line, roots on 1 and 3 with `feel: "strict"`; `"two-beat"` plays the root on 1 and the fifth below on 3, as in country; or name a line: `"pop"`, `"rock"`, `"funk"`, `"bossa"`, `"latin"`, `"reggae"`, `"motown"`, `"ballad"`, `"disco"`, `"boogie"`, `"hip-hop"`). The line changes shape from bar to bar. Instead of
`chords`, give a **chord chart** with several chords in a bar, repeats and endings, and change the
style per **section** (by the chart's `[A]` names):

```js
lab.band({
  chart: "[A] |: Dm7 | G7 | 1. Cmaj7 | A7 :| 2. Cmaj7 / / C7 | [B] Fmaj7 | Bb7 | Em7 | A7 |",
  style: "medium swing",
  sections: { B: { style: "bossa" } },    // anything a section leaves out comes from the band's own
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

At a loop's last bar the band leads into the loop's first. When the next time through will be another chart
(a new key), say so a bar or two before with `band.set({ nextChart })`, then `set({ chart })` it at the start.
`set({ chords })` takes over from a chart; `""` in `chords` is a bar with no chord.

## `lab.music`: the music engine (arrangements as data)

What `lab.band` plays, as plain data, for tools that draw, export or play it themselves. Pure and
repeatable (`seed`).

| Call | Returns |
|---|---|
| `arrange({ chords, style, barsPerChord, bars, beats, humanize, seed })` | Events `{ bar, beat, nudge, duration, velocity, role, drum? , notes?, chord?, muted?, strum? }`: `role` is `"drums"`, `"bass"` or `"comp"`; `beat` is swung, from the bar's start; `nudge` is seconds of feel; `duration` in beats; `notes` MIDI numbers. |
| `toTracks(events, { bpm, beatsPerBar, instrument, bassInstrument })` | Three tracks for `lab.notation.toMidi({ bpm, meter, tracks })`. In 3/4 (a waltz) pass `beatsPerBar: 3` here (it is 4 otherwise) and `meter: "3/4"` there. |
| `voice("G7", { style, range, previous })` | One voicing as MIDI notes, nearest `previous`. `style`: `"rootless"`, `"shell"`, `"triads"`, `"close"`, `"open"` (drop-2), `"power"`, `"quartal"`. `range` `[low, high]` MIDI (default 48–79). |
| `voiceProgression(["Dm7", "G7", "Cmaj7"], { style, range })` | A voice-led voicing per chord. |
| `bassLine(style, chord, nextChord, { beats, bar, previous })` | `{ beat, midi, duration, velocity, muted? }` for one chord. |
| `phrase({ chords, bars, scale, beatsPerBar, range, density, seed })` | A melodic exercise over the chords: a motif and its answer (same rhythm, opposite direction), chord tones on strong beats, steps through `scale` between them, ending on the last chord's root. `{ notes: [{ beat, duration, midi, note, chord, chordTone }], motifBars, bars }`. `density`: `"sparse"` (default) or `"busy"`; `range` default 60–79. Use it for play-back, sing-back or sight-reading lines instead of random scale notes. |
| `feels`, `feelFor(style)` | Each style's swing, timing, voicing, bass and fill settings. |

```js
// Your own comping part, voiced like a pianist and moving smoothly.
let last = null;
lab.clock.onBeat(({ time, beat, bar }) => {
  if (beat !== 0) return;
  last = lab.music.voice(chords[bar % chords.length], { style: "rootless", previous: last });
  comp.notes(last, "2n", time);
});
// Save the backing as a MIDI file (from a button; needs "export" in the manifest).
const events = lab.music.arrange({ chords: ["Am7", "D7"], style: "bossa", bars: 8 });
await lab.export({ name: "Bossa backing", type: "midi", data: lab.notation.toMidi({ bpm: 120, tracks: lab.music.toTracks(events, { bpm: 120 }) }) });
// A four-bar line to play back: chord tones on the beat, answered in bars 3–4.
const line = lab.music.phrase({ chords: ["Dm7", "G7", "Cmaj7", "Cmaj7"], seed: round }); // a new line each round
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
bar's section (or null); `meterMap` is the time-signature changes, once through, as `lab.clock.setTempoMap` marks
(empty when the meter never changes; add `bars.length` to each `bar` for the next time round). Anything it
can't read throws a RangeError naming the bar, e.g. `bar 2: "Q7" isn't a chord symbol`: show it.

## `lab.theory`: music theory

All of [tonal](https://github.com/tonaljs/tonal) (`Note`, `Chord`, `Scale`, `Interval`, `Key`,
`Progression`, `RomanNumeral`, …) plus:

- `chordNotes("Dm7", 3)` gives `["D3","F3","A3","C4"]`
- `scaleNotes("A minor pentatonic", 3, octaves = 1)` gives `["A3","C4","D4","E4","G4","A4"]`
- `intervalName(7)` gives `"perfect 5th"`
- `noteName(61, { flats: true, octave: false })` gives `"Db"`
- `chordTimeline(notes)` estimates the chords in Basic Pitch transcriptions: triads, 7, maj7, m7, m7b5, dim, dim7, aug, sus2, sus4, 7sus4, 6, m6 and add9, with the bass for slash chords (`C/E`, `C/B`), smoothed over time so a chord holds through a passing note. Returns `[{ time, end, text, root, quality, bass }]` (`root` and `bass` are pitch classes, `bass` is null when it's the root), ready for a media lane; `chordTimeline(notes, { key })` spells them in a `chordKey`, and `chordSymbol(item.root, item.quality, { bass: item.bass, transpose })` writes one in another key. Rests and uncertain harmony leave gaps.
- `chordTimeline(analysis)` with `lab.media.analyze()`'s result instead (the dependable way for a song): one chord a beat, changes on beats, each item also has `beat`, `beats`, `confidence` (0–1) and `alternative` (the runner-up's symbol when it was close, else null). `quality` is `""`, `m`, `7`, `maj7`, `m7`, `m7b5`, `dim`, `sus4` or `sus2`, and, where a sixth, a ninth or a seventh rings through the chord with nothing else beside it, `6`, `m6`, `add9`, `m(add9)`, `9`, `m9`, `maj9`, `dim7`, `7sus4` or `aug` (these need the analysis's `middle`, which apps from before 19 December 2026 leave out). Roots are spelled as the key writes them (`F#dim7` in G minor, `C#m` in E major). `chordChart(analysis, { transpose })` → `{ key, tempo, beatsPerBar, bars: [{ time, chords: [{ text, alternative }] }], text }`: bars of four from the bar line, one chord a bar or two on the half bar, `text` four bars a line (`| C | G | Am | F G |`). `chordKey(analysis)` → `{ tonic, mode, name: "G major", confidence }` or null. `lab.media.analyze({ from, to, onProgress })` covers up to 6 minutes (the loop, or the whole file), rejects with a sentence to show (too short, too quiet, unreadable, out of memory, too long, cancelled), and `lab.media.cancelAnalysis()` stops it (and a `transcribe` with `lines`). Check `lab.media.canAnalyze` first: apps from before it can't, so use `transcribe` there. `lab.media.offer({ record: true })` adds "Record yourself" to the player (the app records; the state then has `recorded: true`).
- `songMap(analysis, { transpose })` turns `lab.media.analyze()`'s result into the song's map: `{ key, tempo, beatsPerBar, bars, sections: [{ label, letter, start, end, bar, bars, loop, repeats, text, numerals }], form, progression: { loop, text, numerals, bars }, text }`. `sections` are the Intro, Verse, Chorus, Bridge and Outro it finds (seconds in the file; sections with the same `letter` have the same music), each with its repeating chord `loop` (one entry a bar), `text` (`| Am | F | C | G | ×2`) and Roman `numerals` (`vi | IV | I | V`); `form` is `"Intro Verse Chorus Verse Chorus Outro"`; `progression` is the loop heard in the most bars. Set the sections up as markers with `lab.media.set({ markers })`. `romanNumeral("Am", key)` names one chord in a `chordKey`.
- `lab.notation.songScore(notes, analysis, map, options)` writes a score from `lab.media.transcribe({ lines: true })`'s notes; `analysis` and its `songMap` add chords and sections, or pass `null` for both (a hummed tune still gives a score). Options: `title`; `melody` and `bass` (which lines, default both); `layout` `"auto"`, `"line"` (one instrument alone), `"chords"` or `"piano"` (one instrument playing chords: everything heard on two staves, named "Upper staff" and "Lower staff" or "Right hand" and "Left hand"; `strums: true` with `"chords"` writes the chord again each time it is struck, with its rests, instead of once, held) or `"band"` (`"auto"` picks a line or a band: it can't tell one chord instrument from a band by its notes); `melodyNotes` and `bassNotes` (the transcription's `lines`: `solo` as `melodyNotes` with `"line"`, or each line heard in its own stem of a separated song); `otherNotes` (a separated song's other instruments, when the melody came from the voice: a line named "Instruments" between the melody and the bass); `instruments` (`[{ id, notes, with? }]`, one staff for each, with rests when its `notes` are empty; `with` names the instruments whose notes can't be told from these, and the staff is named for all of them; `"drums"` keeps an empty drum staff); `drums` (a separated song's `lab.media.analyze({ stem: "drums" }).drums`: written as a drum part, and the kick and snare say where the bars are and how fast the beat is; `drumPart: false` leaves the part out and keeps that); `piano: { beats, downbeats }` (with `layout: "piano"`, for a piano playing alone whose every attack was heard: Song Studio's notes service. The arrays are the beats and bar lines heard in the sound, seconds, or empty; the beat then follows the player's own tempo, each hand keeps its notes, and the key is the one with the fewest accidentals; the score has `unsure: true` when the time signature is a guess); `heard` (`{ beats, downbeats }`, a transcription's `grid`: where its beats are the page's own, its bar lines say which beat starts a bar, and whether there are three to it); and the musician's corrections, `meter: { beats, beatType }`, `tempo` and `shift` (bar lines that many beats later). Answers `{ title, key, tempo, meter, pickup, bars, parts: [{ name, clef, notes: [{ start, length, midi, time?, duration?, velocity?, loudness? }] }], chords: [{ start, text }] (`"N.C."` where they stop), sections, swing?, timeOf(tick), tickAt(time) }` with positions in ticks from the first bar line, 12 to a quarter note (a triplet eighth is 4); `time`, `duration` (seconds) and `velocity` are how the note was played, `loudness` (0–1) is how loud it plays beside the others when the notes given have one (`toMusicXML` writes it as each note's `dynamics`, which `<lab-sheet>` plays by in a score written here; the page looks the same), `timeOf(tick)` the second a tick sounds and `tickAt(time)` the tick (a fraction) of a second. The tempo, meter and bar line are estimates (half or double tempo is the usual miss), so let the musician correct them. `lab.notation.toMusicXML(score)` gives MusicXML text for `<lab-sheet>.load()` or `lab.export({ type: "musicxml" })`, with the chord symbols over the melody, and, for a swung score, the "Swing" words and the standard `<sound><swing>` direction (eighths 2:1) that `<lab-sheet>` plays as swung eighths in x/4 meters (a beat of triplets or anything finer plays as written); `lab.notation.toMidiTracks(score)` gives `tracks` for `lab.notation.toMidi({ bpm: score.tempo, tracks })`; `lab.notation.toMidiSong(score, { performance? })` gives the whole `{ bpm, meter, title, tracks }` (with `tempos` in performance mode) for `lab.notation.toMidi(...)`: the notes where the page has them, the meter right (3/4, 6/8) and a bar of lead before a pickup, or with `performance: true` each note when it was played (a swung eighth late, a strum ahead of the beat), as long and as loud as it was, over a tempo that follows the player beat by beat. On a full band mix the notes are a draft to correct by ear.
- `lab.notation.songPerformance(score, options)` → how a score from `songScore` was played in the recording, for `<lab-sheet>.play({ performance })`: each note and drum hit at its own moment and as long as it was held; `null` for a score with no recording behind it. `held: true` makes none shorter than it is written, for a model that hears a held note's end early.
- `lab.notation.beatsFromTaps(taps)` turns a musician's taps along with a recording (seconds of the recording, not the wall clock; at least four) into smoothed beats: `{ beats, period }`, one beat for every pulse from the first tap to the last, a missed tap filled and each beat read off a straight line through the taps around it, which takes out most of the jitter. It answers `null` for fewer than four taps or taps too ragged to read. Give them to `songScore` as `grid: { beats, loose: 0.045, downbeats? }`: the beats are then known, not guessed (no half or double tempo; `tempo` is not passed), each may move up to `loose` seconds (at most 0.08) toward the notes, they are carried on across the rest of the song by following the notes, and a `downbeats` time (seconds, nearest beat) says where a bar starts (one alone leaves the meter to be read; `meter` and `shift` still apply). Taps of several stretches of one song: give the beats of each stretch to `grid.beats` together.
- `await lab.notation.songChart(score, { view, size?, composer?, style?, transpose?, barsPerLine?, chordStyle? })` draws that score as a printed jazz page: `view: "chart"` (chord symbols over slashes, four bars a line) or `"lead"` (the melody with chords above); `size` `"letter"` or `"a4"`; `chordStyle` `"jazz"` (C△7, C-7) or `"text"` (Cmaj7, Cm7). Answers `{ pages, width, height, svg(page), pdf() }`: show `svg(0)` as a preview (an SVG document as text) and save `pdf()` with `lab.export({ name, type: "pdf", data })`.
- `chordsIn(notes, { window = 0.12, minVelocity = 0.25, key })` groups transcribed notes that start together
  and names them: `[{ time, midi: [60, 64, 67], symbol: "C", names: ["CM", …] }]`. **Show `symbol`**: the
  chord as the rest of the SDK writes it (`"C"`, `"Am7"`, `"C/E"`, `"Gm6"`), spelled in `key` when you pass
  one (a `chordKey`), or `null` when the notes are no chord it names (a single note, an interval): then show
  the notes, `g.symbol ?? g.midi.map((m) => lab.theory.noteName(m)).join("+")`. `names` are tonal's own
  guesses in tonal's spelling (`"CM"` for C major; `[]` for a single note), kept for tools that compare
  them. Quiet notes, usually overtones, are left out.
- **One way to write a chord.** `chordSymbol(root, quality, { key, bass, transpose })` writes a symbol from
  its parts, exactly as `chordChart`, `chordTimeline` and `chordsIn` do: `chordSymbol(7, "m6")` → `"Gm6"`,
  `chordSymbol(6, "dim7", { key })` → `"F#dim7"` in G minor (`"Gbdim7"` would be wrong there),
  `chordSymbol(2, "", { bass: 6 })` → `"D/F#"`. `root` and `bass` are pitch classes (0 = C), `key` a
  `chordKey` or a chart's `key` (none: plain names), `transpose` moves it by semitones first. Use it to
  show a `chordTimeline` item in another key, `chordSymbol(item.root, item.quality, { bass: item.bass,
  transpose })`: don't keep a table of note names in the tool. `chordTypes` lists every type these know,
  `[{ suffix: "m7", tones: [0, 3, 7, 10] }, …]`: `""`, `m`, `7`, `maj7`, `m7`, `6`, `m6`, `m7b5`, `dim`,
  `dim7`, `aug`, `sus4`, `sus2`, `7sus4`, `add9`, `m(add9)`, `9`, `maj9`, `m9`.

### Note names in any system

- `noteLabel(note, { names = "letter", key = "C", octave, middleC = 4 })` names a note the way a
  musician reads it. `note` is a name (`"F#4"`, `"Bb3"`, `"C##5"`, or a pitch class like `"Eb"`),
  kept as spelled, or a MIDI number, spelled as the key spells it (its scale and, in minor, the
  raised 6th and 7th; other notes with sharps, or flats in a flat key). `key`: `"G"`, `"Eb"`, `"Em"`,
  `"c"` (lowercase = minor), `"C minor"`. Throws `RangeError` on a bad note, key or option.

| `names` | `"C#4"` | `"Bb3"` | Notes |
|---|---|---|---|
| `"letter"` | `C♯4` | `B♭3` | Double sharps and flats are `𝄪` and `𝄫`. |
| `"german"` | `Cis4` | `B3` | H = B, B = B♭; Es, As, Heses, Asas, Fisis. |
| `"solfege"` | `Do♯4` | `Si♭3` | Fixed do, Si. |
| `"solfege-ti"` | `Do♯4` | `Ti♭3` | Fixed do, Ti. |
| `"ut"` | `Ut♯4` | `Si♭3` | Ut for Do. |
| `"movable-do"` | `Di` (in C) | `Li` (in C) | Do = the tonic. One syllable per pitch, spelling ignored: the key's notes plain, others raised (Di Ri Fi Si Li). Minor is Do-based: Do Re Me Fa Sol Le Te, raised 7th Ti. |
| `"movable-do-la"` | `Di` (in a) | `Li` (in a) | As `movable-do`, but a minor key's tonic is La (Do = the relative major's tonic); the raised 7th is Si. |
| `"chromatic-do"` | `Di` (in C) | `Te` (in C) | Follows the spelling: raised Di Ri Fi Si Li, lowered Ra Me Se Le Te, measured from the tonic's major scale (so E♭ in c is Me). Others get a sign: `Mi♯`. MIDI numbers: the key's notes, else sharps. |
| `"degree"` | `♯1` (in C) | `♭7` (in C) | `"1"`…`"7"` against the key's major or natural minor scale. |
| `"degree-name"` | `raised tonic` | `subtonic` (in C) | tonic, supertonic, mediant, subdominant, dominant, submediant; the 7th is `leading tone` a half step below the tonic (major, or raised in minor) and `subtonic` a whole step below. Others: `raised …` / `lowered …`. |
| `"integer"` | `1` | `t` | C = 0 always; 10 = `t`, 11 = `e`. |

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
const names = lab.settings.get("names");           // one of lab.theory.namingSystems' ids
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
  return in that key, in the order it tries them: diatonic triads and sevenths (in minor, harmonic
  minor's `III+`, `iM7` and `III+M7` too), secondary `V`, `V7`,
  `vii°`, `vii°7`, `viiø7` of each major or minor triad in the key (not I/i), borrowed chords
  (major: `i ii° ♭III iv v ♭VI ♭VII iiø7 iv7 vii°7 ♭VII7`; minor: `I ii IV ii7 IV7 viiø7`), `N`, `N6`,
  `It6`, `Fr43`, `Ger65`, `Sw43`. A numeral that spells the same notes as an earlier one is left out
  (`V/IV` in C is `I`). Diatonic major sevenths are written `IM7`, `IVM7` (minor: `IIIM7`, `VIM7`).
  `inversions: false` keeps root positions (and `N6`); `kinds: ["diatonic"]` keeps only those.

```js
const key = lab.random.pick(["C", "G", "F", "a", "d"]);
const symbol = lab.random.pick(lab.theory.numerals(key, { kinds: ["diatonic", "secondary"] }));
lab.sound.notes(lab.theory.numeral(symbol, key).pitches);      // ask: which numeral was that?
```

### Hints after a wrong answer

`lab.theory.hint` makes the one line a quiz shows under its "That was X" feedback: what separates the
pick from the right answer. Each function takes `(right, pick)` and returns a sentence, or `""` when
they're the same answer. An answer with several parts (root, quality and inversion; tonic and scale
type) gets a sentence for each part that's wrong. Notes come back with ♯ ♭ 𝄪 𝄫. Every pair the
built-in quizzes can produce is tested; an input it can't read throws `RangeError`, so wrap it.

| Call | Gives |
|---|---|
| `interval("M3", "m3")` (or semitones `4, 3`, or names `"major 3rd"`, `"tritone"`) | `A half step wider: major 3rd, not minor 3rd.` Spelled intervals add the letter count (`It spans 3 letter names, not 4.`); `("A4", "d5")` gives `Same sound, spelled differently: …` |
| `quality("", "m")` (tonal chord-type suffixes) | `Only the 3rd differs: major has a major 3rd, minor a minor 3rd.` / `Major 7th adds a major 7th to major.` |
| `chord("G7/B", "G7")`, or `{ root, quality, inversion }` each | `The 3rd (B) is in the bass: 1st inversion, not root position.` plus a root and a quality sentence when those differ |
| `scale("dorian", "minor")`, or with tonics `"E lydian"` | `Only the 6th differs: dorian has 6, natural minor ♭6.` / `Blues adds ♭5 to minor pentatonic.`; a wrong tonic first: `The tonic, the note it starts and ends on, is E, not F.` |
| `key("Eb", "Bb")` (`"c"`, `"C minor"`, `"Am"`) | `E♭ major has 3 flats; B♭ major has 2 flats, one step away on the circle of 5ths.` (also relative, parallel, enharmonic) |
| `signature(-3, -2)` (sharps positive, flats negative) | `3 flats (B♭ E♭ A♭) is E♭ major; 2 flats is B♭ major.` |
| `numeral("V", "IV", "C")` | `V is G major (G B D); IV is F major (F A C).` Same root: the quality, then the bass; same notes: `Same sound, spelled differently: …` |
| `degree("♭3", "3", { mode: "minor" })` | `♭3 (me) is a half step lower than 3 (mi); ♭3 is a stable note.` With a mode, where it leans or that it's outside the scale |
| `progression(["I","vi","IV","V"], ["I","V","vi","IV"])` | `Same chords in another order: …`, a rotation, or `Chord 3 is IV, not ii.` |
| `note("E", "D")`, `note("E4", 62)` | `E is one letter name above D, a whole step higher.` With octaves, staff steps; `Same pitch, other name`; `Right letter, wrong octave` |
| `keyboard(62, 60)` (MIDI or names) | `D is 2 keys to the right of C (a whole step higher), counting black keys.` |
| `fretboard({ string, fret }, { string, fret }, { tuning, names })` | `2 frets higher: A is fret 5, G fret 3.` (`tuning`: open-string MIDI numbers; `names`: what to call each string) |
| `spelling(["F#","A","C","D"], ["Gb","A","C","D"])` | `Same sound, spelled differently: F♯, not G♭.` |
| `accidental("natural", "none", { note: "F", key: "G" })` (`"sharp"`, `"flat"`, `"natural"`, `"none"`) | `No sign gives F♯ from the key signature; you want F.` |
| `noteInKey("E", "D", "C")` | `E is the 3rd of C major; D is the 2nd.` (`"F#", "F", "G"`: `…; F is a half step too low.`) |

Put the line in a `<p class="lab-hint">` after the quiz's last control (the answers and the Start/Next row,
or the keyboard or neck when that comes last), never between the feedback and a button: it appears and
disappears, and nothing a player presses may move when it does. Muted, centred, gone while empty.

```js
// after a wrong pick
$("feedback").textContent = `That was a ${right.name}.`;
try {
  $("hint").textContent = lab.theory.hint.interval(right.semitones, picked.semitones);
} catch {
  $("hint").textContent = "";
}
// <p class="lab-hint" id="hint" role="status"></p> after the answers and Next; clear it with the next question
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

| API | |
|---|---|
| `keyboard("Cmaj7", { inversion, octave, range })` | Close-position voicing, e.g. inversion 1 → `["E4","G4","B4","C5"]`. Slash chords put the bass lowest. `range` (default `["C3","C6"]`) moves it by octaves to fit. |
| `keyboardVoicings(symbol, { range })` | Every inversion that fits the range, lowest first. |
| `guitar("Bm", { tuning, maxFret, maxSpan, rootInBass, limit })` | Shapes a hand can hold, the usual one first: `{ frets: [null,2,4,4,3,2], fingers: [null,1,3,4,2,1], notes, position, span }` (lowest string first, `null` = not played, 0 = open; fingers 1 = index … 4 = little). Standard guitar and ukulele give the shapes chord charts print; other tunings are worked out. Any fretted instrument via `tuning`, e.g. ukulele `["G4","C4","E4","A4"]` with `rootInBass: false`. |
| `voiceLead(["Dm7","G7","Cmaj7"], { range })` | Keyboard voicings for a progression with the least total movement. `{ instrument: "guitar", ...guitarOptions }` returns shapes. |
| `nearest(previous, candidates)` / `movement(a, b)` | The candidate closest to the previous voicing; semitones moved. |
| `chordParts(symbol)` | `{ root, bass, tones, fifth }` as pitch classes 0–11. |

Show shapes with `<lab-fretboard>` (`mark({ string, fret, label: fingers[string] || "" })`, string 0 = lowest; `label` shows in the dot) and voicings
with `<lab-keyboard>` (`highlight(notes)`); play them with `lab.sound.notes(voicing)`.

## `lab.random`

`next()`, `int(min, max)`, `float(min, max)`, `chance(p)`, `pick(list)`, `pickNew(list, previous)`,
`shuffle(list)`, `sample(list, n)`, and `pickOther(list, previous, same?)`: as `pickNew`, but undefined when
there is no other.

`lab.random.seeded(seed)` returns the same helpers driven by a seed (text or number), so an
exercise can be repeated exactly: a benchmark, an assignment, a drill a teacher shares. Offer a
"seed" or "passage number" setting and generate from it:

```js
const rng = lab.random.seeded(`${level}-${lab.settings.get("passage")}`);
const bar = Array.from({ length: 4 }, () => rng.pick(cells));   // same passage every time
```

## `lab.randomizer`: progressions, rhythms and licks

Rolls that still move like music, for the kind of practice a chord randomizer or rhythm dice gives
you. The same seed and options always return the same roll. Make a new seeded randomizer for each
roll; a second call on the same object continues the sequence.

```js
const roll = lab.randomizer.seeded(lab.settings.get("passage")).prompt({
  key: "G",            // omit to pick a common key
  mode: "major",       // or "minor"
  level: "diatonic",   // "simple" (I–IV–V), "diatonic", "sevenths", "color"
  bars: 4,
  subdivision: "eighth", // "eighth", "sixteenth" or "triplet"
  density: "medium",   // "sparse", "medium" or "busy"
});
// roll.progression.chords: [{ numeral: "I", symbol: "G", function: "tonic", degree: 0 }, …]
// roll.rhythm.grid is a lab.patterns.rhythm grid ("x" hit, "-" hold, "." rest)
// roll.melody.staff is staff tokens ("B4:1/2", "z:1/4") for <lab-staff> or <lab-score>
```

| Call | Returns |
|---|---|
| `progression({ key, mode, level, bars, locked, seed })` | Chords in one key, built from common progressions picked at random by weight (I–V–vi–IV, I–vi–IV–V, I–vi–ii–V, I–IV–I–V, i–VI–iv–V, i–iv–VI–V…), four chords to a phrase (5 is 3 + 2). Each phrase starts on the tonic and ends on V or IV, so it resolves (V–I or IV–I) into the next phrase and back to the start; no chord comes twice in a row. A phrase whose locks no common progression fits is filled by tonic–predominant–dominant pull instead, still ending on a chord that leads on. `locked: ["I", null, "V"]` keeps those numerals and rolls the rest. "simple" is only I, IV and V (i, iv and a major V in minor). "sevenths" uses the diatonic sevenths. "color" starts from triads and may replace a chord with `V7` of the next chord, a borrowed `iv` or `bVII` in major, or a borrowed major `IV` in minor. Every roll follows the rules of harmony (checked over 500 rolls per level): a secondary dominant goes to its target and never ends the progression; borrowed `iv` goes to I or V, `bVII` to I or IV, minor's `IV` to V or i; V goes to I, vi or V7 (V–IV only in "simple"); vii° goes home, ii to V or vii°, IV to V, I, ii or vii°; the last chord is V, IV, iv or `bVII`; at most one outside chord in any four, never two side by side; the same root twice only as IV–iv–I. Where locked chords make a rule impossible, it gives way there only. |
| `rhythm({ beats, subdivision, density, rests, ties, seed })` | One bar. `cells` are `{ beat, duration, rest }`. `grid` plays with `lab.patterns.rhythm(grid, { step })` — `step` is 1/2, 1/4 or 1/3. `ties: false` keeps each note inside one beat; with ties (the default) a note lasts at most two beats (a whole bar when `density: "sparse"`). |
| `melody({ key, mode, range, motion, rhythm, endOnTonic, seed })` | A scale lick. Major uses the major scale, minor the natural minor. `motion` is "step", "mixed" or "leap". `range` is MIDI notes, default 60–72. Rests follow `rhythm`. The last note is the tonic when the range has one. |
| `prompt({ ...progression, ...rhythm, motion, range })` | All three. The lick uses the rolled key and the one-bar rhythm, so you can repeat it over the changes. |
| `seeded(seed)` | A randomizer whose sequence starts at `seed` (text or a number). |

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

| API | |
|---|---|
| `await lab.mic.start()` / `lab.mic.stop()` / `lab.mic.active` | Start or stop listening. `start` throws a readable error if the user refuses, and waits up to a minute for the browser's prompt. `stop()` always turns the microphone off, even if `active` is false (say, after a `start` that failed). |
| `await lab.mic.start({ chords: true })` / `lab.mic.onChordPitches(cb)` | Start in polyphonic mode to receive simultaneous MIDI pitches roughly every 80 ms, including an empty array during silence. This mode runs until stopped, sends pitches only, and replaces the single-pitch, level and onset readings for that session. Stop before changing modes. |
| `lab.mic.onPitch(cb)` | ~40 times a second while a clear pitch sounds: `{ hz, note, midi, cents, clarity, time }`. `cents` is from the nearest note (−50…+50) at A4 = 440, equal temperament; after `lab.tuning.set(…)` they follow that tuning and readings also carry `name` (written pitch, named as asked) and `written` (MIDI). `note` and `midi` stay sounding pitch. |
| `lab.mic.onOnset(cb)` | Each attack (clap, pluck, tongued or struck note): `{ time, level, bright }`; `bright` 0–1 is how much of it is above about 1 kHz (a clap is bright, a marimba or piano note dull; missing from an older app). |
| `lab.mic.pitch` / `lab.mic.level` | The latest pitch (or `null` when silent) and loudness 0–1. |
| `lab.mic.onChange(cb)` | Listening started (`true`) or stopped (`false`), including by the user or an unplugged microphone: end a run scored by microphone then, unscored, and say so. |
| `lab.mic.latency` | Seconds subtracted from mic times to correct this device's delay. Starts at what the app's sound check found (0 until it has run). Don't set it yourself unless you offer a manual nudge. |
| `await lab.mic.calibrate()` | Run the app's sound check again (about 4 s). You rarely need it: it runs by itself. Resolves `{ ok: true, latencyMs, spreadMs, heard, clicks }` or `{ ok: false, reason: "not-heard", message, heard, clicks }`. A good result is saved for every tool on the device and applied at once. |

`time` values are on the same clock as clock callbacks, so a clap can be compared directly with
the `time` of the beat it was meant for. Mic times already have the device's measured latency
taken off, so don't add your own correction.

**Microphone timing.** Every device takes some milliseconds to hear a sound, and headphones play late. The
app sorts this out by itself: the first time a tool that uses `onOnset` or `lab.score.match` starts listening on
these speakers or headphones, `lab.mic.start()` waits a few seconds while the app plays chirps, hears them and
covers the tool with "Checking your sound". Nobody taps along. Then it resolves, and every tool gets the value
(`lab.mic.latency` updates at once). So don't build a calibration screen or button. Do this instead:
**await `lab.mic.start()` before you start the clock**, or the count-in plays over the check.

```js
async function start() {
  if (input.value === "mic") await lab.mic.start(); // asks for the microphone, then checks the sound once
  await lab.clock.start({ countIn: 1 });
}
```

Pitch detection works on sustained notes (voice, winds,
strings, guitar); chords and noisy sounds give no pitch. Ask players to wear headphones in tools
that play sound while listening, or the microphone hears the speakers too.

## `lab.midi`: MIDI keyboards

Needs `"permissions": ["midi"]`. Call `await lab.midi.start()` from a click; `await lab.midi.stop()`
always stops receiving notes, even if `lab.midi.active` is false.

| API | |
|---|---|
| `lab.midi.onNote(cb)` | Every key press and release: `{ type: "note-on" \| "note-off", midi, note, velocity, channel, input, time }`. |
| `lab.midi.held` | MIDI numbers of keys held now (for chords). With the sustain pedal down, a released key stays held (and its `note-off` waits) until the pedal comes up, as it sounds on the instrument; "all notes off" from the keyboard ends every held note. |
| `lab.midi.inputs` | Names of connected devices; `onChange(cb)` when they change. |

## `lab.tuning`: reference pitch, temperaments, transposing instruments

Tuning options, taken by `lab.score.pitch`, `lab.score.cents`, these helpers and `<lab-tuner>`:
`{ reference = 440 (A4 in Hz, 400–499), temperament = "equal" | "just" | "pythagorean" | [12 cent
offsets, tonic first], key = "C" (concert pitch; the tonic for the temperament and movable do),
transpose = 0 | "Bb" | "Eb" | "F" | semitones (written vs sounding: a B♭ trumpet's written D sounds C; tenor sax 14, baritone sax 21), accidentals = "key" | "sharp" | "flat" (**set `accidentals: "key"` for any name a musician reads**: real ♯ and ♭ signs, spelled as the written key spells them, or C♯ E♭ F♯ A♭ B♭ with no `key`; left out, letter names are plain-text sharps like "A#4", for comparing in code), names = "letter" | "solfege" (fixed do: Re4) | "movable-do" (Do = the key) | any other
`lab.theory.noteLabel` system (`"german"`, `"solfege-ti"`, `"ut"`, `"movable-do-la"`, `"chromatic-do"`,
`"degree"`, `"degree-name"`, `"integer"`) }`. The other systems name written pitch in the written key
(a B♭ trumpet in concert E♭ reads F major: sounding B♭ is `"5"` in `degree`); fixed ones keep the
octave, relative ones drop it. An unknown `names` throws `RangeError`.

- `lab.tuning.frequency(midi, options)`: the frequency of a (sounding) note.
- `lab.tuning.name(midi, options)`: its name as the player reads it.
- `lab.tuning.temperaments`: the cent offsets for each named temperament.
- `lab.tuning.instruments`: tunings for a chromatic tuner, `{ id, label, group, courses: [{ name, midi }], transpose? }`. `courses` are sounding MIDI notes in string order (empty for chromatic and for winds, which set `transpose`). `lab.tuning.instrument(id)` is one of them, or null.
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
```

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
  if (held) show(`${held.deviationCents} cents wobble, ${held.offsetCents > 0 ? "sharp" : "flat"} by ${Math.abs(held.offsetCents)}`);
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
- `lab.score.words(offsetMs, goodMs = 35)`: one note's timing in words. Within `goodMs` it is `"You got it"`;
  further off, `"42 ms late"` or `"42 ms early"`. Use it for every early/late message, with the `goodMs` you give
  `match`: a note close to its target gets praise, never a millisecond figure. On a chart, circle the
  target in green (`--lab-good`) for a good note and show an offset only for the others.
- `lab.score.cents(hz, targetMidi, tuning?)`: how far a frequency is from a note (positive = sharp).
- `lab.score.pitch(hz, tuning?)`: `{ note, midi, cents }` for a frequency. With tuning options (see
  `lab.tuning`) it also gives `name` (written pitch, named as asked) and `written` (MIDI).
- `lab.score.drift(beats, played, { windowMs = 200, steadyMs = 10 })`: how the player's time moved
  while the click was silent. `beats` are `{ time, silent? }` (audio times; mark the muted ones),
  `played` the player's times (taps, `lab.mic` onsets, MIDI notes). Returns `{ beats: [{ time,
  silent, offsetMs }], silent: { meanMs, msPerBeat, played, total }, returnMs, tendency }`:
  `msPerBeat` is how much earlier (−) or later (+) they got each silent beat, `returnMs` where they
  were on the first beat after the silence, and `tendency` `"rushing"`, `"dragging"` or `"steady"`.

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
const expected = [];   // filled from the clock: { time, bar, id }
const played = [];
lab.clock.onBeat(({ time, bar, beat }) => { if (bar >= 1) expected.push({ time, bar, id: beat }); });
function onInput(time) {
  played.push(time);
  const result = lab.score.match(expected, played, { now: lab.clock.inputTime() });
  const note = result.results.find((r) => r.played?.index === played.length - 1);
  show(note ? lab.score.words(note.offsetMs) : "extra note");   // "You got it", or "42 ms late" when well off
}
document.addEventListener("keydown", (event) => {
  if (event.code !== "Space" || event.repeat || !lab.clock.running) return;
  event.preventDefault();   // or Space stops the clock
  onInput(lab.clock.inputTime());
});
lab.mic.onOnset(({ time }) => onInput(time));
lab.clock.on("start", () => { expected.length = played.length = 0; });   // each run is judged on its own
lab.clock.on("stop", () => {
  const { score, bars, tendency } = lab.score.match(expected, played);   // final: unplayed notes are missed
  lab.result({ summary: `Score ${score}, ${tendency}`, measurements: { score } });
});
```

## `lab.reading`: did they play what's written?

For sight reading on any instrument or voice, at the player's own pace or with the beat. Where
`lab.score.match` judges timing in milliseconds, this judges the notes the way a teacher listens: a
wrong note in place of a written one is one wrong note, a stray note is an extra, a steady tuning
offset and a performance that's steadily a little late are allowed for.

- `lab.reading.listen({ ignoreOnset, ignorePitch })` → a note list built from `lab.mic` (needs `"microphone"` and
  `await lab.mic.start()` in a click). A note starts when the pitch settles on a new value (about 50 ms
  at least 0.6 semitone from the last) or at an attack, and ends at a silence or a new attack on the same
  pitch (repeated notes). Its pitch is the median of its readings, so vibrato and a scoop don't move it,
  and stray readings or an octave slip at the start don't make notes. `.notes(now?)` → `[{ time, pitch,
  duration }]` (`pitch` as fractional MIDI, 69.2 = A4 20 cents sharp; `now` ends a note that has gone
  quiet), `.flush()` ends the one sounding, `.clear()`, `.onNote(cb)`, `.stop()`. `ignoreOnset(time, { level, bright })`
  returns true for attacks that aren't the player's (the tool's own click: compare `level` with the
  click's echo heard during the count-in, so a real attack on the beat still counts), and
  `ignorePitch(time, pitch)` for pitch readings that aren't (the click ringing just after it sounds).
  Sight-Reading Practice (`sight-reading-listen`) shows both with a metronome that plays throughout.
- `lab.reading.match(written, heard, options)` lines the two up (Needleman–Wunsch) and judges each
  written note. `written`: `[{ pitch, start?, id? }]` (MIDI; `start` in quarters from the first beat).
  `heard`: `[{ time, pitch }]` from `listen`, MIDI note-ons or `<lab-keyboard>` (`lab.clock.inputTime()`).
  Options: `cents` (50), `octaves` (false: an octave off is marked `"octave"`), `start` and `bpm` (the
  clock time of quarter 0 and the quarter-note BPM played; with both, timing counts), `window` (0.5
  quarters either side), `tune` (true: take off a steady offset up to 40 cents), `shift` (true: line up a
  performance steadily early or late by up to 1½ beats), `pass` (85), `maxExtra` (one per eight notes,
  at least 2). Returns `{ results: [{ index, id, verdict, heard, cents, offset }], extras, total, right,
  wrong, octave, missed, extra, early, late, percent, passed, tuningCents, shift, timed }`; `verdict` is
  `"right"`, `"wrong"`, `"octave"`, `"early"`, `"late"` or `"missed"`; `percent` counts early, late and
  octave as half. Without `start`/`bpm` only the order of notes matters.
- `await lab.reading.open(file)` reads a score file the musician chose (`<input type="file">`): MusicXML
  (`.musicxml`, `.xml`, `.mxl`), MIDI (`.mid`) or ABC text. It gives a **melody** with the same fields and
  helpers as `lab.excerpt` (`title`, `clef`, `meter`, `key`, `tempo`, `measures`, `notes`, `toAbc()`,
  `expected()`…), plus `composer`, `kind` and `dropped`: what a melody leaves out, to tell the musician
  (chords keep their top note; first part, staff and voice; repeats played once; grace notes, chord
  symbols and lyrics skipped; MIDI rounded to sixteenths). Errors are readable. For several parts or a
  choice of bars, `"excerpt": true` and the app's passage picker read the whole score.
- `await lab.reading.pickPassage(file)` (with `"excerpt": true`) gives a file the musician chose or dropped in
  the tool to that picker, which also reads Guitar Pro and text tab. A short file with one part is used at once;
  otherwise the picker above the tool asks for the part and bars. The tool then starts again with it as
  `lab.excerpt`. It rejects with words to show when the file can't be read. Show the button only where
  `lab.reading.canPickPassage` is true.
- `lab.reading.abc(text)` does the same for ABC written into the tool (built-in tunes);
  `lab.reading.passage({ title, meter: { beats, unit }, key, clef, tempo, notes: [{ start, length, midi }] })`
  for a melody written as data.

```js
const listener = lab.reading.listen();
const tune = lab.reading.abc("T:Lightly Row\nM:4/4\nL:1/4\nK:G\nd B B2 | c A A2 | G A B c | d d d2 |]");
score.setAttribute("abc", tune.toAbc());              // <lab-score>: note i is tune.notes[i]
const written = tune.notes.map((n, i) => ({ pitch: n.pitches.at(-1), start: n.start, id: i }));
let first = 0, bpm = 0;
lab.clock.on("start", () => listener.clear());         // each try is judged on its own
lab.clock.onBeat(({ time, bar, beat, bpm: played }) => { if (bar === 0 && beat === 0) [first, bpm] = [time, played]; });
lab.clock.on("stop", () => setTimeout(() => {
  listener.flush();
  const result = lab.reading.match(written, listener.notes(), { start: first, bpm });
  score.highlight(result.results.filter((r) => r.verdict === "right").map((r) => r.id), "good");
  score.highlight(result.results.filter((r) => r.verdict !== "right").map((r) => r.id), "bad");
  if (!result.passed) playItForThem();                 // then let them try again
}, 600));
```

## `lab.library`: free scores and tabs that come with Practice Lab

A small library of playable, correctly notated pieces, all public domain, CC0 or CC BY: guitar studies
and tunes (Guitar Pro, text tab, MIDI), bass lines, piano pieces, songs for voice and piano (MusicXML),
fiddle tunes, cello and viola lines in bass and alto clef, a string quartet opening, and simple
melodies in ABC. Offer it wherever a tool lets the musician open a score, next to "Open a file".

- `await lab.library.list({ format, instrument, level })` → entries, each filter one value or a list:
  `format` `"musicxml"`, `"guitar-pro"`, `"text-tab"`, `"midi"` or `"abc"`; `instrument` `"guitar"`,
  `"bass"`, `"piano"`, `"voice"`, `"melody"`, `"violin"`, `"viola"`, `"cello"` or `"strings"`; `level`
  `"easy"`, `"medium"` or `"hard"`. An entry has `id`, `title`, `composer`, `instrument`, `level`,
  `clef`, `format`, `license`, `licenseUrl`, `credit`, `source` and `sourceUrl`. **`[]` when the library
  can't be reached** (offline, a downloaded copy): then just don't offer it.
- `await lab.library.open(entryOrId)` → a `File`, for `lab.reading.open(file)` or `<lab-sheet>.load(file)`.
- `lab.library.url(entry)` → the file's address (a download link).
- `lab.library.creditLine(entry)` → "Title — Composer. Credit (licence)." Show it with the piece: CC BY
  files must be credited.
- `<lab-sheet picker>` already offers the library's MusicXML scores, and the app's passage picker
  (`"excerpt": true`) offers its MusicXML, Guitar Pro and tab files.

```js
const tunes = await lab.library.list({ format: ["musicxml", "midi", "abc"], level: "easy" });
for (const t of tunes) $("tune").append(new Option(`${t.title} (${t.composer})`, t.id));
$("tune").addEventListener("change", async () => {
  const entry = tunes.find((t) => t.id === $("tune").value);
  const melody = await lab.reading.open(await lab.library.open(entry));
  $("credit").textContent = lab.library.creditLine(entry);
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

| | |
|---|---|
| `title`, `part`, `clef` | e.g. `"Minuet, bars 1–8"`, `"Violin"`, `"treble"` / `"bass"` / `"alto"` / `"tenor"` / `"percussion"` |
| `meter`, `key`, `tempo` | At the start: `{ beats: 3, unit: 4 }`, `"G"` / `"Em"` / `null`, quarter-note BPM or `null` |
| `measures` | `[{ number, start, length, meter, key }]`: `number` as printed ("12"); a pickup is shorter than its meter |
| `notes` | `[{ start, length, measure, pitches, frets?, fingers? }]`: `measure` indexes `measures`; `pitches` are MIDI numbers, lowest first. `frets` (only when the file has tab data) has one entry per pitch, in the same order: `{ string, fret, bend?, hammer?, pull?, slide?, vibrato?, mute?, palmMute?, harmonic? }` or `null` (`mute` is a dead note). `fingers` (only when fingering is marked): one number or `null` per pitch (see below) |
| `tempoMarks` | Tempo changes inside the passage: `[{ start, bpm }]` |
| `bars`, `length` | Number of measures; total length in quarters |
| `toAbc({ rhythmOnly, from, to, clef })` | ABC for `<lab-score abc>` or `lab.notation.render`: one ABC note per excerpt note, so `<lab-score>` note indexes match `notes` indexes; with `from` they start at 0, so take the first shown note's index off `expected`'s `id`s before `score.mark`. `rhythmOnly` puts every note on one line |
| `expected({ start, bpm, from, to, pass })` | Expected notes for `lab.score.match` (`id` = index in the whole `notes`, `bar` counts from `from`, `pitch` = top note as written: add `transpose` for what is heard) |
| `tempoMap()` | The marked tempos, and any time-signature changes, for `lab.clock.setTempoMap(...)` |
| `hasTab`, `tuning`, `capo` | `true` when the file says which string and fret to play. `tuning`: open strings as MIDI numbers, lowest first (string 1, the highest, is last); `capo`: its fret. Both left out when the file doesn't say |
| `transpose` | A transposing part (MusicXML `<transpose>`): semitones from the written `pitches` to the sound, e.g. `-2` for a B♭ clarinet, `-9` for an E♭ alto sax, `-12` for a guitar. `pitches` stay as written, what the player reads: play `pitch + transpose` for the sound. Left out at concert pitch |
| `toTab({ from, to })` | The passage as `<lab-tab>` text with the file's strings, frets and techniques: `{ notes, tuning, capo, indexes }` (`tuning` as `<lab-tab tuning>` takes it; `indexes[i]` is excerpt note `i`'s index in `<lab-tab>`'s `.notes`, which counts rests). `null` when there's no tab data |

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
  // Time-signature changes, so the clicks stay on the bar lines.
  const changes = lab.excerpt.tempoMap().filter((mark) => mark.meter);
  lab.clock.setTempoMap(changes.map(({ bar, meter }) => ({ bar, meter })));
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
  if (!lab.excerpt || bar !== 0 || beat !== 0) return;
  // As it sounds, which is what the microphone and MIDI give.
  const up = lab.excerpt.transpose ?? 0;
  expected = lab.excerpt.expected({ start: time, bpm }).map((n) => ({ ...n, pitch: n.pitch + up }));
});
lab.clock.on("stop", () => score.mark(lab.score.match(expected, played)));
```

`expected` counts at one tempo, so the example leaves the map's tempo changes out. To only play the
passage, give the clock the whole `tempoMap()`.

## `lab.save(data)` / `lab.load()`

Persist JSON (≤ 100 KB) per tool and per user. `save` replaces what was there, and `load`
resolves to the saved value or `null`. Save at meaningful moments (a new best score, a
changed setting), not on every frame. Saves close together (every step of a slider) are merged:
the newest data is sent, at most a few times a second, and anything waiting is sent when the page
is hidden. Call `load` once at startup: a save made before it answers is sent only if nothing was saved. A failed save never shows as an uncaught error; `await` it to know it landed or to catch
the failure. The app tells the musician once when the device can't keep it. Data over 100 KB isn't saved
at all, and only the tool can say why: if its list can grow, `catch` that and ask the musician to delete something.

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

`<lab-shelf shelf="riffs">` lists a shelf for the musician, with Open, Rename and Delete (at
once, with Undo for 8 seconds), and keeps itself up to date. It fires `open` with `{ item }`; load it with `get` or
`file`. A shelf isn't part of a round, so on phones mark its card `data-lab-settings` and it goes into
the Settings panel with the other settings; one kept on screen (`data-lab-inline`) shows about three items
and scrolls in its own box:

```html
<section class="lab-card" data-lab-settings><h2 class="lab-label">My riffs</h2>
  <lab-shelf id="mine" shelf="riffs" empty="Riffs you save show up here."></lab-shelf></section>
<script>
  const riffs = lab.memory("riffs");
  const mine = document.getElementById("mine");
  document.getElementById("save").addEventListener("click", async () => {
    const item = await riffs.add({ name: nameField.value || "My riff", data: { tab: editor.notes } });
    mine.current = item.id;           // highlight the one that's open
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
*Groove 3.mid*?" every time, so call it from a button the musician pressed, never on load or in a
loop (after a Cancel the app waits a little longer before it will ask again). The app's own built-in
templates, on their own pages, save at once on that press instead; every other tool, yours included,
gets the question.

```js
const { saved, name } = await lab.export({ name: "Groove 3", type: "midi", data: lab.notation.toMidi(groove, { bpm: 96 }) });
status.textContent = saved ? `Saved ${name}.` : "Not saved.";
```

| `type` | `data` | Saved as |
|---|---|---|
| `"midi"` | bytes from `lab.notation.toMidi` | `.mid` |
| `"wav"` | bytes from `lab.render.wav` | `.wav` |
| `"png"` | PNG bytes (`Uint8Array`) | `.png` |
| `"pdf"` | bytes from `lab.pdf` | `.pdf` |
| `"musicxml"`, `"abc"`, `"svg"`, `"csv"`, `"txt"` | text (or UTF-8 bytes) | `.musicxml`, `.abc`, `.svg`, `.csv`, `.txt` |

- At most 24 MB. Binary types are checked (a MIDI file starts with `MThd`, a WAV with `RIFF…WAVE`),
  and SVG can't contain scripts or event handlers.
  A PDF must start with `%PDF-` and end with `%%EOF`, and can't contain scripts, links, forms,
  attachments or encryption (`lab.pdf` never writes them).
- `name` is a suggestion: the app removes folders and odd characters and always adds the type's own
  extension, so `"Groove 3"` becomes `Groove 3.mid`. `name` in the result is what it was saved as.
- One question at a time; `saved` is `false` when the musician cancels. Errors (a wrong type, an
  empty or oversized file) reject with a message you can show.
- Where the musician keeps My files (a folder they picked on the website, or the phone app's), the file
  lands there, in the folder for its type (MIDI and scores in Sheet music & MIDI, WAV in Recordings,
  CSV and text in Notes & data), inside a folder named after the tool. Otherwise it is a download.
  `lab.files.save` is the same call.

### `lab.notation.toMidi(notes, options)`

`notes` is a pattern (`lab.patterns.*`), pattern events (`{ beat, duration?, pitch | drum | chord,
velocity? }`) or the same items as `lab.notation.staff` (`["C4", "E4:2", ["C4","E4","G4"], null]`).
Options: `bpm` (default 120), `meter` (`"4/4"`), `instrument` (an SDK instrument name or a General
MIDI program, default piano), `title`, `tempos` (`[{ beat, bpm }]`: the tempo from that beat on, so
the file follows a played performance; `bpm` is the tempo before the first, and one at beat 0 replaces
it) and `length` for staff items. Drum events go to channel 10 with General MIDI drum notes. For
several tracks:

```js
lab.notation.toMidi({ bpm: 100, tracks: [
  { notes: lab.patterns.grooves.rock.repeat(4) },
  { notes: bassLine, instrument: "electric-bass", name: "Bass" },
] });
```

### `lab.render.wav(options, play)`: a passage as audio

Plays a passage into a file instead of the speakers, faster than real time, with the same
instruments as `lab.sound`. The callback gets its own sound engine and a `passage` helper, and
schedules everything from time 0; it must not wait on anything (timers, clicks, the clock).

```js
const groove = lab.patterns.grooves.funk.repeat(4);
const wav = await lab.render.wav({ seconds: 11, bpm: 92, instruments: ["drums", "electric-bass"] }, (sound, passage) => {
  passage.play(groove);                                         // a pattern from beat 0 (or { beat: 4 })
  sound.note("E2", "2n", passage.beat(0), { instrument: "electric-bass" });
});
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
const doc = lab.pdf({ size: "letter", title: "Staff paper" });   // or size: "a4", landscape: true
doc.text(doc.width / 2, 54, "C♯ minor drills", { size: 18, bold: true, align: "center" });
for (let staff = 0; staff < 10; staff++) {
  const top = 100 + staff * 66;
  for (let line = 0; line < 5; line++) doc.line(36, top + line * 7, doc.width - 36, top + line * 7, { width: 0.6 });
}
doc.page();                                                        // a second page
doc.svg(scoreElement.querySelector("svg"), { x: 36, y: 72, width: doc.width - 72 });
await lab.export({ name: "Staff paper", type: "pdf", data: doc.bytes() });
```

Coordinates are points (72 to an inch) from the page's top-left corner, y down. `doc.width` and
`doc.height` are the page size (612 × 792 for Letter, 595 × 842 for A4). Drawing goes to the
newest page; the first page already exists.

| Method | Draws |
|---|---|
| `line(x1, y1, x2, y2, { width, color })` | a line (default 1 point, black) |
| `rect(x, y, w, h, { fill, stroke, width })` | a rectangle |
| `circle(x, y, r, { fill, stroke, width })` | a circle |
| `path(d, { fill, stroke, width })` | SVG path data (`"M10 10 h50 v20 Z"`) |
| `text(x, y, text, { size, bold, align, color })` | text with its baseline at `y`; `align` is `"left"`, `"center"` or `"right"` of `x` |
| `textWidth(text, { size, bold })` | nothing: returns the width in points, for layout |
| `svg(svg, { x, y, width })` | an `<svg>` element or SVG markup, scaled to `width`; returns `{ width, height }` on the page |
| `defineShape(d)`, `useShape(id, [a, b, c, d, e, f], { fill })` | a filled shape kept once (SVG path data) and drawn many times through a matrix: a music glyph, a letter |
| `page()` | starts a new page |
| `bytes()` | returns the file, for `lab.export` |

- A shape with neither `fill` nor `stroke` is outlined in black. Colours are `"#rgb"`,
  `"#rrggbb"` or a name (`"black"`, `"gray"`, `"red"`, `"blue"`…).
- Text uses Helvetica (12 points by default). Western European letters print; ♯ ♭ ♮ print as `#`
  `b` `n`, and other characters as `?`.
- `svg()` draws notation as abcjs renders it: groups, transforms, paths, lines, shapes and text,
  with their colours. It skips images, `<use>`, gradients, clip paths, opacity and CSS classes.
- `pageCount` says how many pages there are.

## `lab.files`: opening the musician's files

A tool that reads a file the musician has (a MusicXML score, a Guitar Pro or text tab, a MIDI file, a
CSV) asks for one with `lab.files.pick`, from a button they press. Say what it opens in `accept`, as an
`<input type="file">` would: extensions (`.mxl`) and media types (`audio/*`, `text/plain`). The app shows
its own chooser: **From My files**, listing only the files `accept` takes (a file of any other kind
never shows), and **From this device**. The tool gets the one file picked, never the folder or the
list. No permission needed.

```js
openButton.addEventListener("click", async () => {
  const file = await lab.files.pick({ accept: ".musicxml,.mxl,.mid,.midi" });
  if (!file) return; // they picked nothing
  const opened = await lab.reading.open(file);
});
```

- Resolves to a `File` (`name`, `type`, `size`, `text()`, `arrayBuffer()`), or `null`. It can reject when it
  wasn't called from a press.
- A plain `<input type="file" accept="…">` in the tool gets the same chooser by itself: clicking it (or
  its label, or calling `input.click()` from a button) opens the app's chooser, and the file picked
  arrives as the input's `files` with `input` and `change` events, as from the browser. So **always give a
  file input an `accept`**, or every file shows. `data-lab-device-only` on an input keeps the browser's
  own chooser.
- `lab.files.available` is `true` while My files can be chosen from (Chrome or Edge on a computer, with
  a folder picked). Elsewhere `pick` opens the browser's own chooser, with the same `accept`.
- `"audio/*"` doesn't match MIDI files: MIDI is notes, not sound a player can play. Name `.mid` too.
- To save, use `lab.export` (or `lab.files.save`, the same): the file goes into My files.

## `lab.settings`: presets from a routine

Musicians save drills in routines ("Today's Practice") with exact settings. Declare the settings a
musician would want to preset in the manifest's `"settings"` array (up to 24), and the app shows
them as a form and passes chosen values back when it opens the tool.

| Field type | Keys |
|---|---|
| `"number"` | `key`, `label`, `default`, optional `min`, `max`, `step`, `unit`, `help` |
| `"select"` | `key`, `label`, `default`, `options`: strings or `{ "value", "label" }` |
| `"text"` | `key`, `label`, `default`, optional `maxLength` (≤ 200) |
| `"boolean"` | `key`, `label`, `default` |

Keys are letters, digits and `_`. Use the same keys as the matching controls in the tool.

**Link with settings** on a tool's page uses the same form: a teacher copies a link that opens the tool
with chosen values, which the tool sees exactly as a routine's.

| | |
|---|---|
| `lab.settings.values` | Every declared setting: the routine's values when opened from one, otherwise the defaults. Already validated and clamped. |
| `lab.settings.preset` | `true` when a routine, or a shared link, opened the tool with values. |
| `lab.settings.get(key)` | One value. |

Apply them at startup, preferring the routine's values over what the tool saved for itself. A routine's
values never replace the musician's own: with a preset, save only progress over what was there.

```js
let kept = null, best = 0;
lab.load().then((saved) => {
  kept = saved;
  best = saved?.best ?? 0;
  const start = lab.settings.preset ? lab.settings.values : { ...lab.settings.values, ...saved };
  lab.clock.bpm = start.bpm;
  levelSelect.value = start.level;
});
const save = () => lab.save(lab.settings.preset
  ? { ...kept, best } : { best, bpm: lab.clock.bpm, level: levelSelect.value });
```

## `lab.result(result)`: what happened this session

Report how the session is going so the routine's recap and the practice history can show it.
Call it whenever the tally changes (after an answer, at each bar, not only when the clock stops);
each call replaces the previous report. Every field is optional:

```js
lab.result({
  summary: "18 of 20 intervals, best streak 9",   // one line for the recap (≤ 200 chars)
  attempts: 20, correct: 18,                       // for accuracy
  reps: 6,                                         // clean reps, cycles or runs
  measurements: { "average ms off": 23, "top BPM": 112 }, // up to 10 named numbers
  missed: ["minor 6th ascending", "F#"],          // items to review later (the first 30 are kept)
  correctItems: ["major 3rd ascending", "Bb"],    // answered right (the last 60 are kept): they move up a review box
});
```

A tool with several modes that each count from nothing passes `lab.result(result, { part })`, with a new value (an object
or a number) each time a mode is opened: what the modes before it reported stays in the report.

Keep results separate from `lab.save`: results describe this session, saved data is what the
tool restores next time.

## `lab.announce(text)`: tell screen readers what happened

Results people need to hear go through one polite status line: a scored answer ("Correct, major
third"), a permission problem, a finished session ("Time's up: 10 minutes, 4 reps"). Never announce
individual beats, count-ins, or anything that changes several times a second. A visible result
line can instead carry `role="status"` itself; don't do both for the same text.

```js
lab.announce(right ? "Correct" : `Not quite. It's ${answer}.`);
```

## `lab.answer`: the answer words

Every tool answers in the same words: "Correct", or "Not quite. It's X."; never "Wrong" or "Incorrect".

| API | |
|---|---|
| `lab.answer.show(element, correct, answer?)` | Writes the words into a `.lab-feedback` line, colours it (`lab-good` / `lab-bad`) and tells screen readers. Returns the words. |
| `lab.answer.text(correct, answer?)` | Just the words: `"Correct"`, `"Not quite. It's a minor 3rd."`, or `"Not quite."` with no answer. |
| `lab.answer.result(right, total)` | A finished run: `"8 of 10 correct."`. Then the Start button says Start again (set `.playing = false`), or a button says `lab.answer.words.again`. |
| `lab.answer.words` | `{ correct: "Correct", notQuite: "Not quite.", next: "Next", again: "Again" }`. |

```js
const ok = choice === question.answer;
lab.answer.show(feedback, ok, question.answer); // "Not quite. It's G."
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
  // Never the one just asked.
  const due = lab.random.chance(0.5) ? lab.random.pickOther(REVIEW, current) : undefined;
  current = due ?? lab.random.pickNew(pool, current);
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
const saved = cards[card.id];                          // { box, due, memory } or undefined
const step = lab.spaced.review(saved?.memory, right);  // right: true or false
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
const tally = lab.tally(saved?.tally);                // each item keeps its last 20 answers
const pool = INTERVALS.filter(allowed);
current = tally.pick(pool, (i) => i.name, current);   // missed lately → asked more; not the same twice
// after an answer:
tally.add(current.name, right);
$("accuracy").show(tally.entries(pool.map((i) => i.name)));
lab.save({ ...preferences, tally: tally.toJSON() });  // { "minor 3rd": "1101…" }: small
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

## How a tool behaves

Every Practice Lab tool works the same way, so a musician learns it once. The full rules are the app's
[interaction standard](../../docs/interaction-standard.md); in a tool they come to this, top to bottom:

- **Mode switch** first, if there is one: `<lab-mode-switch label="Hear" modes="Intervals, Chords">`, a
  segmented control, never a menu.
- **One Start**, the only bright button, visible without scrolling: `<lab-play-button kind="…">`, the icon
  with its words. `kind="play"` (Play / Stop) when the tool makes the music; `kind="start"` (Start / Stop)
  when it tests or listens to the musician; `kind="record"` (Record / Stop) only when a recording is kept.
  It becomes Stop in the same spot and never becomes Next, and its Stop silences every note at once (stop
  your own drones too). Don't hand-write a Start button.
- **Next** is its own `<button class="lab-next">Next</button>`, shown after an answer. A wrong answer waits
  for it. Enter presses it.
- **Tempo:** `<lab-tempo>` beside Start.
- **Settings on screen:** one phone page (iPhone Safari shows 393 × 659, the tool about 580 of it) is the test. What a musician changes
  between two goes stays in view above or beside Start, in a container with `data-lab-inline`, as long as
  the whole tool still fits that page. Only what doesn't fit goes in `<lab-settings-section>`, the one closed
  section named **Settings** (it moves into the phone's Settings panel). Leave out a setting few would
  change. Never "Advanced", "Options" or "Practice options".
- **Progress:** `<lab-progress-row>` (Score, Streak, Best in one row); anything more goes inside it, and it
  shows that in a closed section named **Your progress**.
- **Answers** come from `lab.answer`: "Correct" and "Not quite. It's X."; a finished run shows the result
  (`lab.answer.result(8, 10)`), then "Again".
- **Keys:** Space is Start/Stop and Enter is Next, built in. A tool that taps with Space while running gives
  its button `escape-stops`, and Escape stops it.
- **Start with nothing changed** makes sound or asks the first question. The microphone is asked for by Start
  or by choosing it as the input, never on load.

### The shared parts, in one quiz

```html
<lab-mode-switch label="Hear" modes="Intervals, Chords"></lab-mode-switch>
<lab-progress-row></lab-progress-row>
<p class="lab-readout" id="question">–</p>
<div class="lab-choices" id="answers"></div>
<p class="lab-feedback" id="feedback"></p>
<div class="lab-row lab-center">
  <lab-play-button kind="start" id="start"></lab-play-button>
  <button class="lab-next" id="next" hidden>Next</button>
</div>
<lab-settings-section>
  <label>Direction <select id="direction"><option>Up</option><option>Down</option></select></label>
</lab-settings-section>
<script>
  const row = document.querySelector("lab-progress-row");
  const start = document.getElementById("start");
  document.querySelector("lab-mode-switch").addEventListener("change", (e) => setMode(e.detail.mode));
  start.addEventListener("toggle", (e) => (e.detail.playing ? (row.reset(), ask()) : stop()));
  function answered(ok, rightAnswer) {
    row.answer(ok);
    lab.answer.show(document.getElementById("feedback"), ok, rightAnswer);
    document.getElementById("next").hidden = false; // Enter presses it
  }
  function finished() {
    start.playing = false; // back to Start
    document.getElementById("feedback").textContent = lab.answer.result(row.right, row.total);
  }
</script>
```

| Part | Attributes | API / events |
|---|---|---|
| `<lab-mode-switch label="Hear" modes="Intervals, Chords" value="chords" disabled>` | `modes` is a comma list of labels, or `value:Label` pairs (`"int:Intervals, chords:Chords"`); a label alone gets its value in lowercase with dashes ("Call and response" → `call-and-response`). Or put `<button value="…">` children in it instead of `modes`. The first mode is chosen unless `value` says otherwise. A segmented control with `aria-pressed`; `label` names the group for screen readers | `.value` (setting it shows a mode without an event), `.modes` → `[{ value, label }]`, `.disabled`; `change` → `{ mode }` when the musician picks another mode |
| `<lab-settings-section open plain>` | Its children (`<label>`s with a control, as in `.lab-settings`) go in one closed card named **Settings** (`details#advanced`), laid out as a `.lab-settings` grid; `plain` keeps your own layout. On a phone the card goes into the Settings panel, as any `details#advanced` does | `.open`, `.details` (the card) |
| `<lab-progress-row stats="score streak best" best="4">` | One `.lab-stats` row: Score as "right / total", Streak, Best (the best streak). Name others in `stats` and set them yourself. Its children (a `<lab-accuracy>`, a history list) go in a closed section named **Your progress** under the row. `best` brings back a saved best | `.answer(correct)` counts one answer (returns true for a new best), `.reset()` starts a run (the best stays), `.set(name, value)` for your own stats, `.right`, `.total`, `.streak`, `.best` (settable), `.values`, `.section`; `change` → `{ right, total, streak, best, newBest }`. Save `best` with `lab.save` if it should last |

## UI components

**Shortcut keys, built in.** K starts and stops (the first visible `<lab-play-button>`, else the first
visible `button.lab-primary`); Space does the same when no button, box, list or tick box has focus. 1–9 answer in `.lab-choices`.
Enter presses the visible `button.lab-next` (also straight after an answer button was clicked), and Escape
stops a running `<lab-play-button escape-stops>`.
They also work when pressed on the app's page around the tool. A tool that uses one of these keys itself
(Space to tap the beat) listens on `document` and calls `event.preventDefault()`; the built-in shortcut
then leaves that key alone. **?** opens a list of every key the tool offers; name your own keys there
with `lab.keys.add` or `aria-keyshortcuts` (see [`lab.keys`](#labkeys-and-labremote-hands-free)).
A headset's or remote's Play/Pause and the lock screen press the same Start/Stop (`lab.remote`).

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
- **What it leaves alone:** keys typed in a text or number box, a `select` or contenteditable (and in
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

**Settings stay live while the tool runs.** A setting changed mid-run applies at the next question, bar
or cycle, without stopping the clock or clearing the score: don't call `lab.clock.stop()` from a setting's
listener. Only a setting that defines the run (a timed challenge's length, a seeded passage being scored,
what a best is filed under) is disabled while it runs, with a muted "Stop to change these." beside it.

- `.lab-settings`: a grid of `<label>`s, each the label text then its `select`/`input` (checkbox labels sit inline; `.lab-wide` spans the row; `--lab-settings-min` sets the column width). A hint goes after the control as `<span class="lab-muted">`: it sits under the field (under a checkbox's words), and that field takes a row of its own, as a `<p>` does.
- `<lab-settings-section>` (above) is the folded settings card. Older tools write it by hand as `<details class="lab-card" id="advanced"><summary>Settings</summary>…</details>`, which still works; the summary is styled and spaced for you. On a phone it goes into the Settings panel, open.
- `.lab-feedback`: the line that says right or wrong, centred and bold, keeping its height while empty (add `lab-good`/`lab-bad` for colour; `lab-feedback-start` aligns it left inside a left-aligned card; `lab-quiet` makes it a plain muted status line).
- `.lab-hint`: a muted line for `lab.theory.hint` after a wrong answer, placed after the quiz's last control so no button moves when it shows; hidden while empty.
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

`<lab-fretboard>` reads its attributes once, when it is added to the page: to change one later, replace the
element with a new one. `<lab-beats>`, `<lab-pads>`, `<lab-slider>`, `<lab-tempo>` and `<lab-keyboard>` follow a
changed attribute, with no `change` event.
`<lab-beats clock>` without `beats` follows the clock's meter by itself.

| Element | Attributes | API / events |
|---|---|---|
| `<lab-play-button clock kind="start" count-in="1" play-label="Start drone" stop-label="Stop drone" words escape-stops>` | `clock` controls `lab.clock`; otherwise emits `toggle` (a quiz sets `.playing = false` when its run ends). `kind` (`play`, `start` or `record`) shows the standard's words beside the icon: Play / Start / Record, then Stop; `words` shows the labels beside the icon without a kind. Without either it is the round icon button, as before. Labels name the button in each state (default Play / Stop); the label is the state, so it has no `aria-pressed`. During a count-in the button shows the beat number (1 2 3 4). `escape-stops`: Escape stops it while it runs (for a tool that taps with Space) | `.playing`; `toggle` → `{ playing }` |
| `<lab-tempo clock min max value>` | `clock` binds to `lab.clock.bpm`. `min` and `max` are 30 and 240 unless set, and a clock tempo outside them is moved inside | `.value`; `change` → `{ bpm }`. The number can be typed (Enter to set, Escape to undo); − and + repeat while held; tap tempo counts on press, shows a tempo from the second tap, reads down to 20 BPM, leaves one stumbled tap out and follows a change of speed. |
| `<lab-slider label min max step value unit>` | | `.value` (number); native `input`/`change` |
| `<lab-beats clock beats editable levels="X..-">` | `clock` lights beats automatically; during a count-in the lit dot shows its number. Each beat has a level: accent (big dot), normal, or silent (dashed ring); beat 1 is the accent by default, and `levels` sets them, one character a beat (`X` accent, `.` normal, `-` silent). With `editable` each dot is a button: tapping it goes normal → accent → silent, as on a metronome app | `.highlight(i, { dim })`, `.clear()`, `.levels` (array of 2/1/0, one per beat; set it to restore saved ones), `.level(beat)` (wraps); `change` → `{ levels, beat }`. Play the click from it: `const level = beats.level(beat); if (level) lab.sound.click(time, { accent: level === 2 })` |
| `<lab-pads rows="Kick,Snare" steps="16" pattern="x...\|..X.">` | `x` on, `X` accent | `.value` (rows × steps of 0/1/2), `.highlight(step)`, `.clear()`; `change`. A pad keeps focus as it cycles, and screen readers hear "accent" |
| `<lab-keyboard from="C4" to="B5" sound instrument="piano" labels="c\|all\|none" names key middle-c midi fill computer-keys="off">` | `sound` plays pressed keys; `midi` also takes keys from a MIDI keyboard (after `lab.midi.start()`). `names` labels the keys in a naming system from `lab.theory.namingSystems` (`solfege`, `movable-do` with `key`, `german`, `integer`…); `middle-c="3"` or `"5"` numbers octaves the other common way | `.highlight(notes, "active"\|"good"\|"bad"\|"hint")`, `.clear(mark?)`, `.held` (MIDI numbers down now); `note` → `{ note, midi, pitchClass, source: "pointer" \| "midi" \| "keys" }`, `note-off` → the same when a key is let go. Plays from the computer keyboard (A–' and W E T Y U O P, Z/X octave; see Shortcut keys); `computer-keys="off"` for a keyboard that's only a picture. A keyboard wider than the screen shows whole octaves with Lower / Higher buttons; `fill` shows as many keys as fit instead (ten on a phone), so a chord across two octaves stays in view |
| `<lab-fretboard tuning="E2 A2 D3 G3 B3 E4" frets="12" starts sound labels names key>` | string 0 = lowest (players call the highest string 1; the board's labels do). Inlays, fret numbers and arrow-key play are built in. `starts` gives each string's first fret, for a banjo's short fifth string: `tuning="G4 D3 G3 B3 D4" starts="5 0 0 0 0"` (its open G sounds at fret 5, and fret 7 on it is A4). `names`/`key` label notes as on `<lab-keyboard>`. `strings` names the open strings at the nut, without naming every fret | `.mark({ string, fret, label? } \| "A" \| "A3", mark)`, `.clear(mark?)`; `note` → `{ string, fret, note, midi, pitchClass }` |
| `<lab-staff notes="C4 E4+G4 \| z" clef key meter scale tab tuning capo labels split>` | `+` joins a chord, `z` is a rest, `:2` after one makes it two beats long. `clef="grand"` for the piano's two staves (`split` sets the dividing note), `labels` for text under the notes | `.show(notes, labels?)`, `.labels`; or set `abc` for raw ABC |
| `<lab-staff-input value="E4 G4:2" clef key meter rhythm split>` | The musician writes notes (below); `clef="grand"` gives both staves, a tap writing on the staff it lands on; `names="german"` takes typed H as B natural and B as B flat | `.value` (text as `<lab-staff notes>` takes), `.notes` → `[{ pitches, midi, beats, rest }]`, `.clear()`; `change` → `{ value, notes }` |
| `<lab-staff-input key-signature value="F# C#" clef>` | The musician writes a key signature (below) | `.value` (`"F# C# G#"`, in the order written), `.signature` → `{ accidentals, sharps, flats, inOrder, key, minor }`, `.clear()`; `change` → `{ value, signature }` |
| `<lab-tab notes="3@6 G3@4 \| C3@5+E3+G3:2 z 5@3h 7@3" tab="guitar" tuning capo written scale bars-per-line numbers rhythm open>` | Guitar or bass tab on its own, each note on the string given, with bends, slides, hammer-ons, pull-offs, vibrato, dead notes, palm mutes and harmonics, wrapped into numbered lines (below) | `.show(notes)`, `.notes` → `[{ positions: [{ string, fret, midi, bend?, hammer?, pull?, slide?, vibrato?, mute?, palmMute?, harmonic? }], midi, beats, rest, held?, bar }]`, `.bars`, `.lines`, `.highlight(i, mark)`, `.clear()`, `.loop(from, to)`, `.playing(bar)` (soft shading on the bar being played; `null` clears), `.barElement(bar)` (that shading, to scroll to), `.cursor(i, string)`, `.room(px)`, `.roomTop`, `.noteElement(i)`, `pick` event |
| `<lab-score abc="…" clock start-bar="0" selectable hide="current" layout="line" tab="guitar">` (or `notes`, `clef`, `key`, `meter`, `length`, `tuning`, `capo` like `<lab-staff>`) | Interactive score (below) | `.notes`, `.expected()`, `.mark(result)`, `.highlight()`, `.clear()`, `.select()`, `.selection`, `.measureBox(m)`; `select` → `{ from, to }`, `render` |
| `<lab-sheet controls picker wait scrolls look-ahead tap="bars" no-title instrument="piano">` | A whole MusicXML score from a notation program (several parts, pages, repeats), drawn properly and played with a cursor (below). For short generated passages use `<lab-score>` | `await .load(text \| File \| bytes)` → `{ title, bars, parts, staves, bpm }`, `.play({ from, to, loop, countIn, click, rate, ramp, rampTo })`, `.stop()`, `.configure(options)`, `.options`, `.wait({ from, to, loop, parts, staves })`, `.expected`, `.adjust({ rate, click, loop, ramp })`, `.mute(part, on, staff)`, `.showBar(bar)`, `.lineBox(bar)` → `{ top, bottom }`, `.bpmAt(bar)`, `.following`, `.markBars({ from, to } | null)`, `.textOf(file)`, `.isolate({ part, staff } | null)`, `.isolated`, `.zoom`, `.layout`, `.setFullPage(on)`, `.fullPage`, `.info`, `.xml`, `.fileName`, `.playing`; `load`, `layout`, `move` → `{ bar, pass, rate, bpm, notes }`, `follow` → `{ following }`, `played` → `{ midi, result }`, `isolate` → `{ isolated, name }`, `bar` → `{ bar, to }` with `tap="bars"`, `stop` → `{ right, wrong }` after wait mode |
| `<lab-lanes source="media" seconds="8" editable>` (`source` is `media`, `video` or `clock`, whose time is the seconds played since the count-in; without one, set `.time`) | Timed chords, lyrics or cues in named lanes, sliding past a playhead a quarter of the way in; what's sounding is highlighted (`aria-current`). Tapping an item seeks the player there. With `editable`, a focused item moves with ← → (Shift: a second) and Delete removes it | `.show([{ name, items: [{ time, end?, text, words? }] }])` (seconds; an item lasts until the next unless it has `end`; a lyric line can add `words: [{ time, text }]`, each word's start in seconds, and the word being sung lights up karaoke-style, `.lab-lane-word-current`, with those already sung `.lab-lane-word-sung`; screen readers hear the line, not each word), `.place(lane, text, time = now)` to tap chords in while listening, `.seek(s)`, `.time`, `.lanes`; `seek` → `{ time }` (`preventDefault()`: the player stays put), `change` → `{ lanes }` (save them with `lab.save`) |
| `<lab-note-highway for="keys" lead="3">` (or `from`/`to` like `<lab-keyboard>`) | Notes fall onto a line and land when they should be played, Synthesia-style. Put it right above a `<lab-keyboard id="keys">`: with `for`, each note falls over its own key (and follows the keyboard's octave window on a phone). Or put it right above a `<lab-fretboard id="neck">` with `for="neck"`: each note falls onto its fret, shows the fret number (and the string number in its corner) and is coloured by string; give `{ string, fret }` (string 0 is the lowest, as `<lab-fretboard>`'s `mark` takes it) or just a pitch, which goes on the highest string that reaches it (notes off the neck are left out). Moves while `lab.clock` runs; screen readers hear the next note ("G2, string 6 fret 3") | `.show([{ time, pitch, duration?, id?, string?, fret? }])` (audio-clock times, as `score.expected()` and clock callbacks give), `.mark(result)` colours by `lab.score.match` id, `.clear()`, `.notes` |
| `<lab-pitch-trace live seconds="6" targets="A4 C5" tolerance="20" from="G3" to="D5">` | Pitch over time, newest at the right: a line on every semitone, target notes with a shaded band of ± `tolerance` cents, the trace green for each breath (a line without a gap) that is on a target at least half the time. `live` follows `lab.mic` (needs the microphone permission and `lab.mic.start()`); `from`/`to` fix the range (otherwise it fits the targets and what was heard). Screen readers hear the last note and how far off it was | `.add({ time, pitch, clarity? })` (pitch as fractional MIDI, as in `lab.analysis`), `.show(points)`, `.clear()`, `.points` |
| `<lab-shelf shelf="riffs" empty="Nothing kept yet" current="mem-…" no-rename no-delete no-size>` | One `lab.memory` shelf for the musician, last changed first: each item's name, date and file size (`no-size` leaves the size out; or "file on another device"), with Rename (Enter saves, Escape cancels) and Delete (at once, with Undo for 8 seconds; it asks first only when the file is on another device and couldn't come back). The open item (`current`) is highlighted. Updates itself when the tool changes the shelf | `open` → `{ item }`, `delete` → `{ item }`, `change` → `{ items }`; `.items`, `.current` (id), `.refresh()` |
| `<lab-timing strictness="moderate">` | This output's timing for the Settings: one status line ("sound arrives 180 ms late on Bluetooth headphones") and a Check timing button (`lab.timing.measure`). A tool that listens doesn't need it: the app checks by itself. With `strictness` (`lenient`, `moderate`, `strict`) it adds a "How strict" select | `.strictness`, `.scale` (multiply your timing window by it); `change` → `{ strictness }` |
| `<lab-accuracy empty="No answers yet">` | How often each item was answered right: one row per item with its name, a bar and a percentage, coloured good (85% and up), fair (60–84%) or weak (below 60%); an item not asked yet shows –. Screen readers hear "minor 3rd: 7 of 10 right". Before any rows it shows the `empty` text | `.show(entries)` with `[{ item, label?, right, total }]`, which `lab.tally`'s `entries(items)` gives (add `label` for a friendlier name), `.entries`, `.clear()` |
| `<lab-tuner target="A4" tolerance="10" reference="442" temperament="just" key="D" transpose="Bb" names="solfege" history="4" instrument="guitar">` | Needs the microphone permission. Shows the note, whole cents (as hardware tuners do) and an in-tune zone; has its own Start listening button. The needle eases over about a quarter of a second so a held note doesn't flicker, and jumps when the note actually changes. Tuning attributes as in `lab.tuning` (on top of `lab.tuning.set`); `target` is written pitch and wins over `instrument`. `instrument` is an id from `lab.tuning.instruments`: open strings, or written pitch for a wind. `history` adds a small strip of the last 4 seconds of cents (`history="8"`: 2–30 s) with the in-tune zone shaded; the line breaks at silences and note changes, and screen readers hear a summary (time in tune, average sharp or flat, wobble) at most once a second | `pitch` → `{ note, name, written, hz, cents, inTune, string }`; `cents` is whole cents; `string` is the course name, or null. `.clearHistory()` |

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
  const right = entry.notes.every((n, i) => n.midi[0] === answer[i].midi && n.beats === answer[i].beats);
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
- `+` joins a chord (`3@5+2@4+0@3`), `z` is a rest, `-` holds the note before it (tied over a bar line:
  `3@6:4 | -:2`), `|` a bar line, and `:2` after any of them makes it two beats long. Lengths only
  space the numbers out, unless `rhythm` draws them.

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
Frets count from `capo`. A word that can't be played on these strings is left out
(a chord of pitches keeps the notes that fit). Screen readers
hear each note as "string 6 fret 3", with its technique: "string 2 fret 7, bent up a whole step",
"string 3 fret 5, hammer-on to fret 7", "string 3 fret 7, slide down to fret 5".

**Lines and bars.** Tab wraps onto new lines as a line fills its width (it redraws when the width
changes), never splitting a bar unless one bar is wider than a line. `bars-per-line="4"` puts
exactly that many bars on each line. With more than one line, each line starts with its bar
number (`numbers="false"` hides them). `.bars` is the number of bars, `.lines` how many lines are
drawn now, and each of `.notes` has its `bar` (from 0). `.notes` is the same array until the notes
change, so reading `tab.notes[i]` in a loop is cheap; copy a note before changing it.

**Rhythm.** Add `rhythm` to draw the lengths under the strings: stems, beams for eighths and sixteenths within a
beat, dots, a 3 for triplets, and rests on the strings. Screen readers then hear each length too.

**Writing.** Add `open` while the musician writes: the tab ends with an empty place for the next note, which
`.cursor(tab.notes.length, string)` marks (a press there fires `pick` with that index). `.text(notes, { bar })`
turns `[{ positions: [{ string, fret, … }], beats }]` (as `.notes` gives; no positions is a rest, or with `held` the note before going on) back into `notes`
text, adding a bar line every `bar` beats, so a writer only ever adds, changes or removes notes:

```js
const notes = tab.notes.slice();
board.addEventListener("note", ({ detail }) => {
  notes.push({ positions: [{ string: 6 - detail.string, fret: detail.fret }], beats: 0.5 }); // the neck counts from 0 = lowest
  tab.show(tab.text(notes, { bar: 4 }));
  tab.cursor(notes.length, 6 - detail.string);
});
```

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
function place() { tab.room(palette.offsetHeight + 12); palette.style.top = `${tab.offsetTop + tab.roomTop}px`; }
tab.cursor(index, string); place();
```

```js
const riff = document.querySelector("lab-tab");
riff.show("0@6 3@6 5@6 | 0@6 3@6 6@6 5@6:2");
const now = lab.clock.now() + 0.1;
riff.notes.forEach((note, i) => { if (!note.rest) lab.sound.notes(note.midi, "8n", now + i * 0.5, { instrument: "nylon-guitar" }); });
riff.highlight(2); // "active"; or riff.highlight(2, "good")
riff.show("5@3h 7@3p 5@3 7@2b:2 | 5@3s 9@3:2"); // a lick with a hammer-on, pull-off, bend and slide
// A bend heard as one note gliding up to its target; a dead note as a scratch:
lab.sound.note(64, 1, now, { instrument: "nylon-guitar", glide: { to: 66, after: 0.1, over: 0.2 } });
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
  if (bar === score.startBar && beat === 0) expected = score.expected({ start: time, bpm });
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
  it (when there are several), zoom, Pages and Full screen. Without it, drive it from the tool with `.play()`
  and `.stop()`. On a phone the bars, loop and speed controls fold under Practice options.
- It fits the width: notes are drawn smaller on a phone so a line holds a couple of bars. `layout="pages"`
  (or `.layout = "pages"`) shows printed pages (A4) shrunk to the width instead; `layout` fires when the
  Pages button changes it.
- Full page: the Full screen button (or `await .setFullPage(true)` from a click) asks the app to cover the
  window with the tool. The score then fills the screen and scrolls with the cursor; `.fullPage` says
  whether it's on. See `lab.view`.
- `instrument` is any `lab.sound` instrument, and every pitched part plays on it. Without it each part plays on its
  own instrument, as the score names it (drums on the kit).
- Every stave has its instrument's name on every line, in its short form (`<part-abbreviation>`) after the first.
- One stave on its own: in a score with several staves, pressing a stave's clef (or its name) draws only it, and
  every part still plays; the cursor, loop and speed carry on. The clef again, the Show all staves
  button over the score, or the Show list under Practice options brings the rest back. From the tool:
  `.isolate({ part })` (a whole part), `.isolate({ part, staff })` (one stave of it, from 0: a piano's
  upper staff is 0, lower 1; a guitar's notation 0, tab 1), `.isolate(null)` (all); `.isolated` reads
  it; `isolate` fires with `{ isolated, name }`. `.info.staves` lists `{ part, staff, name }`. A new score
  shows all its staves; keep the choice with the score's data (the Score Player does).
- Speed trainer: with `loop`, `ramp: 0.05` plays each pass 5% faster, up to `rampTo` (default 1). The
  controls have a Speed up each pass box for it.
- Your own controls under a long score: `scrolls` keeps the music in its own box (`--lab-sheet-height`, default
  440px) that follows the line being played and shows the next one too, so Play right under it stays in
  reach. `.showBar(bar)` brings a bar into view; `.lineBox(bar)` is where its line is in the window, for a page that scrolls the score itself. `no-title` leaves out the drawn title when the tool shows it.
  `.adjust({ rate, click, loop, ramp, rampTo })` changes how it plays without starting again: the speed and
  the click from the next bar line, the rest at the end of the pass.
- As it was played: `.play({ performance: { times, notes } })` follows a recording's own timing instead of the
  printed tempo. `times` is `[whole notes from the start, seconds]` pairs, `notes` is `{ at, midi?, part?, time, seconds?, loudness? }`
  (`at` in whole notes, `part` from 0; without `midi`, everything that part has there): each is heard when, and for
  as long as, it was played. The cursor, loop, `rate` and muted parts work as usual. `lab.notation.songPerformance` makes it.
- Looking ahead: with `scrolls look-ahead`, scrolling the music by hand while it plays stops the view following it
  (the notes go on lighting) and shows a Back to playing button over the music. `.following` reads or sets it;
  `follow` fires with `{ following }`. Playing and stopping set it back to true.
- A bar pressed on the music: the playing goes there at once (`.goTo(bar)`), or, stopped, the next Play starts there. Each
  press fires `bar` with `{ bar, to }` (`to` is later only for a joined rest); `event.preventDefault()`, or `tap="bars"`
  for every press, leaves it to the tool, to choose a loop's bars say. `.seek(bar)` moves the playing there without starting
  again, and answers false when it isn't playing or the bar is outside what plays. `.markBars({ from, to })` shades a
  passage, `null` clears it.
- One hand: `.mute(part, true, staff)` silences one stave of a part (a piano's left hand is staff 1), and
  `.wait({ staves: [{ part, staff }] })` waits for it.
- `.textOf(file)` reads the MusicXML text of a file (`.mxl` too) without drawing it.
- `.stop()` ends the playing and the count-in, also while the sounds still load (`.playing` is true from the
  press on). Notes already ringing die
  away by themselves; for silence at once call `lab.sound.cancelScheduled()` with it (`<lab-play-button>`'s
  Stop does that itself).
- Wait mode (MIDI keyboard; needs `"permissions": ["midi"]`): `wait` adds a Wait for me box to the
  controls, or call `await .wait({ from, to, loop, parts })` from a click. The cursor stops on each
  note until it's played; chords wait for every note. It waits for the parts unticked in the controls
  (or `parts`), or for all of them. `.expected` lists the notes still to play; `played` reports each
  key as `"right"`, `"next"`, `"wrong"` or `"end"`; `stop` then carries `{ right, wrong }`, also when
  another score, `.play()` or `.wait()` ends the run.
- `move` fires as the cursor moves: `{ bar, pass, rate, bpm, notes }`, where `notes` are the MIDI notes
  starting there, so `<lab-keyboard>.highlight(notes)` can light them. `bpm` is the tempo written there, so
  `bpm * rate` is the one heard (both 0 in wait mode); `.bpmAt(bar)` is the one written where a bar starts.
- A 2:1 swing direction (`<swing>`) for eighths or sixteenths plays swung in x/4 meters.
- Set the controls from settings with `.configure({ from, to, loop, countIn, click, rate })` before or
  after loading; `.options` reads them back. While it plays, changing the speed or the click in the controls applies
  from the next bar line, the loop and speed trainer at the end of the pass; the bars and Wait for me
  start it again.
- Keep the scores a musician opens with `lab.memory`: the file (gzip `.xml` with `CompressionStream`
  to save room) and that score's `.options` as data, listed with `<lab-shelf>`. The Score Player
  template does this.
- Pitches follow the written notes; a transposing part (B♭ clarinet, horn) plays as it sounds.
- In a tool file exported to run on its own, the sheet says it only works inside Practice Lab.

```html
<lab-sheet id="sheet" controls picker></lab-sheet>
<script>
  const sheet = document.getElementById("sheet");
  sheet.configure({ rate: 0.75, loop: true });
  sheet.addEventListener("load", (e) => (status.textContent = `${e.detail.title}: ${e.detail.bars} bars`));
  sheet.addEventListener("move", (e) => { if (e.detail.pass >= 4) sheet.stop(); });
</script>
```

## `lab.keys` and `lab.remote`: hands-free

Musicians' hands are on the instrument. Two things are built in; most tools need no code for either.

**"?" lists every key.** Pressing ? (on the tool or the app's page around it) opens a list of the keys
that work right now: K and Space for the Start/Stop button, 1–9 for answers, the computer-keyboard piano
when a `<lab-keyboard>` plays, Escape out of full page, and the tool's own keys. Escape, ? or Close shuts
it, and keys pressed while it is open never reach the tool. A tool names its own keys in one of two ways:

- `aria-keyshortcuts` on the control the key presses (good for screen readers too); the list uses the
  control's label: `<button id="clean" aria-keyshortcuts="Space">Clean rep</button>`.
- `lab.keys.add(keys, label)` for a key with no button of its own; returns a function that removes it.
  `lab.keys.add(["1", "2", "3", "4"], "Mute or unmute layer 1–4")`, `lab.keys.add("T", "Tap the tempo")`.

A key the tool names replaces the built-in line for that key (a Space that is a looper's pedal is not
listed as Start/Stop). `lab.keys.show()` and `lab.keys.hide()` open and close the list (a "Keys" button
in a help panel); `lab.keys.list()` returns its lines, `[{ keys: ["K", "Space"], label }]`. Naming a key
doesn't handle it: listen for it on `document` as before.

**Headset, remote and lock-screen buttons.** In a browser, the Play/Pause button on headphones or
AirPods, a Bluetooth remote or foot switch that sends media keys, a keyboard's media keys, and the
lock screen's or the browser's media controls start and stop the tool (Media Session). Play presses
the tool's Start/Stop button (what K presses); Pause presses it only when it reads as Stop (a playing
`<lab-play-button>`, `aria-pressed="true"`, or a label starting "Stop" or "Pause"), and otherwise stops
`lab.clock`, every sound and drone, `lab.looper`'s loop and `lab.media`. The tool's title shows on the
lock screen. In the phone app the app's own lock-screen controls do this instead.

- `lab.remote.handle({ play, pause })`: the tool's own Play and Stop for those buttons, when it has no
  Start/Stop button or needs more than a press (a looper's play-from-where-it-paused). Returns a function
  that goes back to the built-in ones.
- `lab.remote.active`: whether these buttons reach the tool here (a browser; false in the phone app).
- `lab.remote.playing`: whether the SDK counts the tool as playing (the clock, a drone, a note in the
  last 3 seconds, the Looper, `lab.media`), which is what the lock screen shows.

## `lab.view`: full page

`await lab.view.setFullPage(true)`, called from a click, asks the app to show the tool over the whole
window: on a phone too, where pages can't make an element full screen. The app keeps its own Exit full
screen bar on top, so the musician can always get back; Escape also leaves. It resolves with whether the
tool is now full page (false without a click, or in a tool file run on its own).

- `lab.view.fullPage`: true while it's on.
- `lab.view.onChange((on) => …)` hears every change, including the app's Exit bar. Returns a function
  that stops listening.
- While it's on, `<html>` has the `data-lab-full-page` attribute, so the tool can lay itself out to fill
  the window: `html[data-lab-full-page] .stage { height: 100dvh; }`.

```js
fullButton.addEventListener("click", () => lab.view.setFullPage(!lab.view.fullPage));
lab.view.onChange((on) => { fullButton.textContent = on ? "Exit full screen" : "Full screen"; });
```

## `lab.openLink(url)`: a video search in a new tab

For tools with `"video"` (or `"youtube"`, for YouTube links) in their `permissions`. Called from a
click, `await lab.openLink(url)` asks the app to open the link in a new tab. In the iPhone and
Android apps the app hands it to the phone itself: the site's own app opens when it's installed (else
the browser), and the iPhone shows "◀ Practice Lab" at the top left to come back. Only these links
work, anything else throws:

- a YouTube search: `https://www.youtube.com/results?search_query=…`
- a YouTube video: watch, youtu.be or Shorts links
- a TikTok search (`https://www.tiktok.com/search?q=…`) or video (`tiktok.com/@name/video/…`)
- an Instagram search (`https://www.instagram.com/explore/search/keyword/?q=…`), hashtag
  (`instagram.com/explore/tags/…`) or video (`/reel/…`, `/p/…`)

It resolves `true` when the app opened it, `false` without a click just before (or in an older app).
Make the search one press: a search box and one "Search YouTube" button that opens it. Show the link
to copy only when `openLink` resolved `false`, not as extra steps on the main screen.

```js
searchButton.addEventListener("click", async () => {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query.value + " guitar lesson")}`;
  if (!(await lab.openLink(url))) { copyRow.hidden = false; copyField.value = url; }
});
```

## `lab.tool`

The running tool's manifest (read-only).
