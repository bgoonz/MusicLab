# SDK: media and recording

> **11 December 2026.** Built and live: takes (`lab.takes`), the looper, markers, on-device chord detection and `lab.media.transcribe`, effects on parts and the band. Still open: one saved-audio library, bars on a recording, beat/tempo/key of the musician's file, effects on `lab.media`, video takes. A line below that says "not merged" or "not deployed" is out of date; this note wins.


Proposals for recordings, videos and the musician's own takes. Today `lab.video` shows YouTube,
TikTok, Facebook and Instagram videos with passage looping where the site allows it, and `lab.media`
plays the musician's own audio or video in a host player with pitch-kept speed, transpose, a low, mid
or high band focus, one A–B loop, markers and named loops, a gap, a speed trainer, mirroring and waveform peaks. The host's
hidden `/audio` page (roadmap phase 16) already records takes and saves named sections. Tools record with `lab.takes` and `lab.looper` (live). They still can't pick a file from `/audio`.
**The page was [retired](../../archive/retired-pages/README.md) on 25 December;** read `/audio` below as history.

As with the microphone, **the file and any recording stay with the host**: tools get control and
derived data, never the audio itself.

Sources: [practice tools survey](../../archive/ideation/reports/Music%20practice%20tools%20survey.md) (S),
[SDK expansion](../../archive/ideation/sdk-expansion.md) (X), [custom tool ideas](../../archive/ideation/custom-tool-ideas.md) (C),
[roadmap phase 16](../../archive/records/roadmap.md#phase-16--personal-recordings-and-takes),
[Apple design report, bet 3](../../archive/ideation/reports/Apple%20intuitive%20design%20principles.md).
Status: **Open** unless marked.

## From the practice tools survey (December 2026)

### 1. Take recording and replay (23 surveyed tools: the most common missing capability)

Modacity, Andante, Practice Bird, Intonia, TonalEnergy, Tunable, Vocal Pitch Monitor, Smule, Sight
Reading Factory, SmartMusic, Flat, Noteflight and others record a take so the musician can listen
back. This is also X10 and C11, and phase 16's host page already does it.

- **Proposal:** `lab.takes` behind a `"record"` permission.
  - `await lab.takes.record({ countIn, withReference })` starts a host recording on the clock (or
    from the loop start of `lab.media`), stored with its start position, speed and latency.
  - `lab.takes.list()` gives `{ id, name, createdAt, duration, startBar, rate, note }`, never audio.
  - `play(id, { at, withReference })`, `stop()`, `peaks(id)`, `rename`, `note(id, text)`, `remove`.
  - A take can carry the tool's own data (a pitch trace or match result) so the tool can draw it
    over the replay.
- **Storage:** on the device by default, like Practice Bird. Synced takes are the proposed Pro plan
  feature ([billing and plans](../ai-and-money/billing-and-plans.md)). Takes belong to the musician, not the tool, so
  another tool can open them.
- **Layer:** host (recording exists in `/audio`) plus SDK.
- **Built 4 December and live** (merged `f01720d`): `lab.takes`
  with `record({ countIn, at, withReference, … })`, `stop`, `play(id, { from, at, withReference })`,
  `list({ all })`, `get`, `peaks`, `rename`, `note`, `setData`, `remove` and `save` (both asked in the
  app), behind `"record"`. The app records only after a press in the tool, shows a red Recording sign
  with Stop, keeps takes in IndexedDB (60 takes, 300 MB; 10 minutes and 25 MB each) and lists them
  under the tool. Sing-Back records each answer. **Still open:** takes from `/audio` and tools in one
  library (3), synced takes (Pro), video takes (8).

### 2. Markers and named loops (Transcribe!, Amazing Slow Downer; Apple report bet 3)

When this was proposed, `lab.media` had one A–B loop only. Slow-downer users mark the intro, verse and solo and jump between them.

- **Proposal:** `lab.media.markers` (`[{ id, time, name }]`), `addMarker`, `removeMarker`,
  `loopBetween(markerA, markerB)`, and named sections that are saved **with the recording**, as phase
  16 decided, so they follow it into any tool. The same for `lab.video` (saved per video).
- **Shipped 3 December** (`ec388cc`, deployed in `a2f6250`; real video embeds and phones unverified): `markers`, `addMarker`, `removeMarker`, `renameMarker`,
  `loopBetween(a, b?)` and `set({ markers })` on both. Saved on the device: a file by its name, size and
  length, a video by its site and id. The app's media panel shows them on the waveform and the video panel
  lists them, with add, jump and loop buttons. Transcribe by Ear uses them for its phrases. **Still open:**
  carrying them into the saved audio library (3) when it's built.
- **Layer:** host player plus SDK.

### 3. A saved audio library (roadmap phase 16)

Decided 1 December: before `/audio` is switched on, a musician adds a recording once and every tool
picks it from a library, instead of opening the file again.

- **Proposal:** the `lab.media.offer()` picker lists the library first, with "Open a new file" as one
  choice. Library entries carry their sections, markers and takes.
- **Layer:** host.
- **4 December:** a survey of open-source browser DAWs concluded that none of them should be
  embedded here. The library stays the plan; a few lanes (reference, takes, saved looper layers)
  are the part of a DAW worth building. See [A browser DAW](../tools/browser-daw.md).

### 4. Timed lanes over media: chords, lyrics and notes (9 surveyed tools)

Chordify, Capo and Chord AI show chords along the song; Anytune and Moises show lyrics; Smule and
Simply Sing scroll lyrics karaoke-style.

- **Proposal:** a `<lab-lanes>` component bound to `lab.media`, `lab.video` or the clock, drawing
  lanes of timed items (`{ time, end?, text }`) with a playhead, click-to-seek and editing (tap to
  place a chord at the current time). Data comes from the musician (typed in, or tapped while
  listening) and is saved by the tool. No detection needed.
- **Shipped 3 December** (`815636c`, deployed in `f63e6ab`): `<lab-lanes source="media" | "video" | "clock">` with named lanes,
  a playhead, tap to seek, `place()` to tap items in at the current time, and keyboard editing (move,
  delete) with a `change` event. **Word-by-word highlighting shipped 3 December** (task 31, `b154e99`, deployed in `a2f6250`; unverified with a real song): a
  lyric item can carry `words: [{ time, text }]`; the word being sung is lit and those sung are bold, by
  class only (no per-word announcement; the line is the item's label), with no transition under reduced
  motion. Moving a line moves its words, and `.lanes` returns them for saving.
- **Layer:** SDK/UI only.

### 5. Bars on a recording (Soundslice syncpoints, Flowkey, Tomplay)

Soundslice links each bar of a score to a time in the recording, so selecting bars loops the audio.

- **Proposal:** `lab.media.setBeatMap([{ bar, beat, time }])` and a "tap the downbeats" helper. Once
  mapped, `lab.media.setRange` accepts bars, `<lab-score clock>` follows the recording, and a tempo
  map can be derived for the backing band.
- **Layer:** host player plus SDK.

### 6. Analysis of the musician's own file (Moises, Chordify, Chord AI, Capo, Transcribe!)

- **Beat, downbeat, tempo and key** can run on the device without ML: `lab.media.analysis`
  `{ bpm, beats: [time], downbeats: [time], key, confidence }`, computed by the host. It feeds proposal 5
  automatically.
- **Chord detection** needs a model (Chord AI and Capo run theirs on the device). Evaluate an on-device
  model; never send the file to a server without the musician asking.
- **Stem separation** (Moises, Drumeo's drumless songs, Jamzone; 4 tools) needs a large model. Options:
  a WebGPU on-device model (slow on phones), or an opt-in server job paid with credits. Decide on
  licensing and privacy before building. The band focus stays as the free approximation.
- **YouTube and the other embeds can never be analysed:** the audio stays inside the site's player.
- **Layer:** host (DSP), then ML.

### 7. Effects on media and backing (Theta Music Trainer, Guitar Pro)

Theta's EQ-matching games and Guitar Pro's amp effects need EQ, reverb, delay and distortion.

- **Proposal:** an `effects` setting on `lab.parts` and `lab.media` (`{ eq: [low, mid, high], reverb,
delay, drive }`) applied in the host or SDK audio graph. Allows ear-training games on frequency and
  effect recognition with the SDK's own sounds.
- **Parts and band built 6 December** (SDK wave 1, `e4d987e`, live 6 December, app `07a2013`): `part.effects({ eq:
{ low, mid, high }, reverb, delay, drive })`, `band.effects(...)`, `lab.sound.effects(bus, ...)`
  and `effectsReady()`, through Tone.js: one chain per part or bus, one shared reverb, nodes built
  only when an effect is on, notes dry until the reverb's impulse is ready. Not yet listened to or
  measured on a phone. **Still open:** effects on `lab.media` (host), and a template that uses them
  (an EQ or effect-recognition ear game).
- **Layer:** SDK for parts; host for media.

### 8. Video recording and side-by-side (VoceVista Video, TonalEnergy)

Watching your own posture or bow arm next to a teacher's video. Camera access raises the same
consent questions as live lessons.

- **Proposal (later):** extend `lab.takes` with `{ video: true }` once audio takes ship, shown in the
  host player with mirroring, never handed to the tool.
- **Layer:** host.

## Carried over from earlier proposals

- **User-selected audio** (X9, C10): **shipped** as `lab.media` (and the older `lab.audio`).
- **Video passage practice:** **shipped** as `lab.video` (YouTube, TikTok, Facebook, Instagram). TikTok
  control still doesn't work from localhost (see the media SDK log entry in the
  the retired session handoff).
- **Take capture and aligned playback** (X10, C11): proposal 1 above.
- **A Learn-to-Play looper** (Apple report bet 3): section markers (proposal 2), one-tap section loops,
  a count-in before each repeat, and "Add this section to a routine", which saves the loop and speed
  as preset settings.
