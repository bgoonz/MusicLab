# 5. The Practice SDK (`window.lab`)

> [`packages/sdk/REFERENCE.md`](../../packages/sdk/REFERENCE.md) is the complete, authoritative API
> documentation, written for both humans and the AI, and fed verbatim into the system
> prompt. This document explains **how the package is organised** and the design decisions behind
> it. When they disagree, REFERENCE.md wins.

## How it is assembled

`installLab(host)` in `packages/sdk/src/index.ts` is called once by the sandbox bootstrap, before
any tool code runs. It:

1. builds `sound` → `clock` (which needs sound for the click) → `parts` → `band` (needs both);
2. resolves the tool's declared settings against the host's presets/defaults and freezes them;
3. assembles the `lab` object, freezing each namespace;
4. defines `window.lab` as non-writable, non-configurable;
5. installs the base stylesheet (`ui/styles.ts`) and defines the fourteen `<lab-*>` custom elements;
6. registers capture-phase `pointerdown` and `keydown` listeners that call `sound.unlock()`,
   because browsers only start audio after a user gesture.

What the SDK needs from its embedder is the small `LabHost` interface — manifest, `request()`,
`onInput()`, optional settings/defaults/review/excerpt/latency, and `report()` and `activity()` callbacks. That is
the entire coupling between the SDK and the sandbox, which is why the SDK's pure modules can be
unit-tested in plain Node.

## The `lab` surface

| Namespace                  | What it is for                                                                                                                                                                                                                                            |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lab.version`, `lab.tool`  | The SDK version and the running tool's frozen manifest                                                                                                                                                                                                    |
| `lab.clock`                | Musical time on Tone.Transport                                                                                                                                                                                                                            |
| `lab.sound`                | Clicks, notes, chords, sequences, drums, drones, master volume                                                                                                                                                                                            |
| `lab.patterns`             | Beat-relative rhythms, grooves, comping, melodies — composable                                                                                                                                                                                            |
| `lab.voicings`             | Keyboard inversions, guitar shapes, voice leading                                                                                                                                                                                                         |
| `lab.parts`, `lab.band`    | Named backing layers with mute/solo/volume; a ready-made band                                                                                                                                                                                             |
| `lab.theory`               | Scales, chords, intervals (built on `tonal`); note names in any naming system (`noteLabel`), Roman numerals in a key both ways (`numeral`, `analyze`, `numerals`: figures, secondary chords, mixture, N6, augmented sixths), twelve-tone rows (`toneRow`) |
| `lab.notation`             | Staff notation (lazy-loads `abcjs`): 13 clefs including the grand staff, labels under notes                                                                                                                                                               |
| `lab.random`               | Pickers, shuffles, `seeded()` for repeatable exercises                                                                                                                                                                                                    |
| `lab.randomizer`           | Chord progressions, one-bar rhythms and scale licks, seeded so a roll can be repeated                                                                                                                                                                     |
| `lab.mic`, `lab.midi`      | Input the host listens for, forwarded as musical events                                                                                                                                                                                                   |
| `lab.score`                | `match`, `timing`, `drift`, `cents`, `pitch`, `windows`                                                                                                                                                                                                   |
| `lab.tuning`               | Reference pitch, temperaments, transposing instruments, solfège                                                                                                                                                                                           |
| `lab.analysis`             | Pitch trace, stability, vibrato, range                                                                                                                                                                                                                    |
| `lab.charts`               | Chord charts parsed from text, for `lab.band`                                                                                                                                                                                                             |
| `lab.excerpt`              | A passage of real music the musician imported                                                                                                                                                                                                             |
| `lab.video`                | A YouTube, TikTok, Facebook or Instagram video in the site's own player beside the tool: passage, repeat, gap, speed (YouTube only), pass count; `capabilities` per site                                                                                  |
| `lab.media`                | The musician's own audio/video file in the app's player: speed with pitch kept, transpose, focus filter, A–B loop, gap, speed trainer, mirror                                                                                                             |
| `lab.takes`                | Takes the app records (`"record"`): start on a press, count-in or a clock time, stop, list, play back lined up with the clock or `lab.media`, rename, note, tool data, delete and save (both asked)                                                       |
| `lab.looper`               | A looper pedal the app records and plays (`"record"`): a first layer in bars or free, overdubs, mute, volume, undo/redo, half speed, reverse, save as WAV (asked), keep as takes                                                                          |
| `lab.youtube`, `lab.audio` | Older single-purpose versions of the two above, kept for existing tools                                                                                                                                                                                   |
| `lab.settings`             | Values a routine preset, or the musician's preferences                                                                                                                                                                                                    |
| `lab.review`               | Items due for review (FSRS from `missed` and `correctItems`); `.items` has box and due date                                                                                                                                                               |
| `lab.spaced`               | FSRS for a tool's own cards: `review(memory, right)`, `recall`, `fromBox`, `box`                                                                                                                                                                          |
| `lab.result(...)`          | Report the session tally for the recap and history                                                                                                                                                                                                        |
| `lab.announce(...)`        | A polite screen-reader status line                                                                                                                                                                                                                        |
| `lab.save` / `lab.load`    | Per-tool JSON storage, ≤ 100 KB                                                                                                                                                                                                                           |
| `lab.pdf(...)`             | Build a PDF (lines, shapes, text, SVG) to hand over with `lab.export({ type: "pdf" })`                                                                                                                                                                    |

## Design decisions worth knowing

### One tuning for the whole tool

`lab.tuning.set(options)` (`tuning.ts`, `createToolTuning`) stores a tuning that `lab.mic` readings
(which then also carry `name` and `written`), `lab.analysis.pitchTrace`, `<lab-pitch-trace live>`,
`<lab-tuner>` and `lab.tuning.frequency`/`name` without options all follow. `set(null)` goes back to
A440; `lab.tuning.current` reads it. Bad options throw `RangeError`. It lives in the SDK only: the
host still reports pitch in Hz.

### The host hears when music plays

When the host asks (`LabHost.activity`), `installLab` reports the clock starting and stopping and
wraps the sounding `lab.sound` methods (`activity.ts`). Tools do nothing for it; see
[tool activity](03-runtime-architecture.md#flow-1-running-a-tool).

### One audio engine, never two

`new AudioContext()` is a lint error. Every tool shares the SDK's Tone.js context, so the clock,
samples, parts and drones all agree on one timeline. This is what makes the `time` value from a
clock callback meaningful across every other API.

### Videos and files play in the app, not in the tool

`lab.video` and `lab.media` (`packages/sdk/src/video.ts`, `media.ts`) never give the tool the
media itself. A tool asks the app to show a player (`video.player` / `media.player`), sends
controls (`video.control` / `media.control`, with a batched `set` because requests are limited to
10 a second), and hears state as `input` events. Videos play in the site's own embed on a sandbox
player page (see [chapter 4](04-sandbox-and-protocol.md#the-player-pages)); files play in the app's
`MediaPanel` and are never uploaded. Sites allow different things, so the SDK exposes
`VIDEO_CAPABILITIES` and tools adapt: only YouTube changes speed, Instagram can only be shown, and
TikTok obeys only after the musician presses ▶ inside its player once (`state.loaded` stays false
until then). The builder prompt (`packages/generator/src/prompt.ts`) tells models all of this.

### Takes are recorded and kept by the app

`lab.takes` (`packages/sdk/src/takes.ts`, protocol `takes.ts`) sends one request method, `takes`,
with an `action`. The app's `TakeHost` (`apps/web/src/sandbox/takes.ts`) opens its own microphone
stream, records with `MediaRecorder` and keeps each take in IndexedDB (`services/tool-takes.ts`,
database `practice-lab-tool-takes`, apart from the `/audio` page's takes); `ToolFrame` shows the red
recording sign and `TakesPanel` lists the tool's takes. Times cross the boundary as wall-clock ms:
the SDK turns a `lab.clock` time into one (`audioTimeToWallClock`), and the app starts recording at
once, storing where in the audio the take's music begins (`offset`: count-in plus measured mic delay),
so replay skips it. A recording starts only while the page has transient user activation **and**
focus is in the tool's frame (the musician pressed something in the tool, not the app). Delete and
save from a tool go through the app's confirm dialog with a back-off after Cancel. Takes are the
musician's: the recording tool (by storage key) may rename, note and delete them; others may list and
play them, except community tools.

### The looper records and mixes in the app

`lab.looper` (`packages/sdk/src/looper.ts`, protocol `looper.ts`) sends one request method, `looper`,
with an `action`, behind the same `"record"` permission and press check as takes. The app's
`LooperHost` (`apps/web/src/sandbox/looper.ts`) runs its own `AudioContext`: an `AudioWorklet` hands
over the microphone in blocks stamped with their context frame, and each sample is written straight
into the layer at its heard position (the frame minus output, input and measured mic latency), so
there is no `MediaRecorder` and no guessing where a recording began. Every layer plays as a looping
`AudioBufferSourceNode` started at the same context time through its own gain node, which keeps
layers sample-aligned; a first layer starts looping just before its recording ends (a preview),
then the finished buffer takes over. Overdubs add into a buffer the loop's length, wrapping at the
loop start. Half speed is `playbackRate` 0.5 and reverse a reversed copy of each buffer. Start times
cross the boundary as wall-clock ms like takes; the state (`LooperState`) goes to the tool every 50 ms
while it plays or records, carrying the loop's heard start so the SDK can report `position()` and
`nextLoopStart()`. `save` and `keep` mix in the app (16-bit WAV) and go through the export gate or the
takes store. `ToolFrame` draws the red sign (`LooperRecordingIndicator`) and the Loop strip
(`LooperPanel`); the strip's Clear asks first. The loop is not stored; it goes when the tool closes.

### Written tempo vs played tempo

`lab.clock.bpm` is the **written** tempo. `lab.clock.speed` (0.25–2) multiplies it. Tempo maps and
range tempo plans also hold written tempos. Every callback receives both:

```ts
{
  (time,
    bar,
    beat,
    step,
    bpm,
    writtenBpm,
    countingIn,
    isDownbeat,
    pass,
    passStart,
    ui);
}
```

`bpm` is what is actually being played — use it for timing maths (`60 / bpm` seconds per beat).
`writtenBpm` is what the score says. Callbacks schedule sound with `time` and do visual work inside
`ui(() => …)`, which Tone's `Draw` runs when the sound is _heard_ rather than when it was
scheduled.

### Three clocks, explicitly converted

| Clock                                                     | Where it lives                            | Bridged by                           |
| --------------------------------------------------------- | ----------------------------------------- | ------------------------------------ |
| Audio clock                                               | Inside the sandbox (Tone)                 | —                                    |
| Wall clock (`performance.timeOrigin + performance.now()`) | `InputEvent.at`, crossing the iframe      | `input/time.ts`                      |
| Scheduler lookahead                                       | `clock.now()` runs ahead of what is heard | `clock.inputTime()` = "now" as heard |

Input events cross the boundary in wall-clock milliseconds because that is the only timeline both
documents share. The SDK converts them to its own audio clock and subtracts the device's measured
microphone latency, so a tool comparing `onset.time` with a callback's `time` is comparing like
with like.

### Ranges replace manual bar counting

`lab.clock.setRange({ from, bars, repeat, tempo })` handles count-in, looping a few bars and
ramping tempo per pass. Callbacks still report the musical `bar`/`beat` _inside_ the range while
`time` increases monotonically, so `chords[bar % chords.length]` keeps working and
`lab.score.match` can score across every pass (`result.passes` gives each pass's tally).
`position.ts` holds all of this as pure, unit-tested functions.

### Samples degrade gracefully

Sampled instruments are MP3s at every third semitone, committed under
`apps/sandbox/public/sounds/ms-basic/` and rendered by `npm run sounds` from MuseScore's MS Basic
SoundFont (MIT — the licence file must stay with them). Until samples arrive, a synth stand-in
plays (`STAND_IN` / `DRUM_STAND_IN` in `sound.ts`), so a tool is never silent on first click.
`samples.ts` trims the ~25 ms of leading silence MP3 encoders add, otherwise every sampled note
would be late.

### Pure modules are unit-tested, impure ones are e2e-tested

Pure, with Vitest suites: `position`, `patterns`, `voicings`, `excerpt`, `charts`, `bass`, `tuning`,
`note-names`, `numerals`, `tone-row`, `pdf`,
`activity`, `effects` (part and band effects buses, with fake audio nodes), `input/analysis`, `input/match`, `input/drift`, `input/trace` and the `ui/` layout modules. Anything touching Tone.js, the DOM or custom elements is covered by Playwright
against real Chromium instead.

`input/analysis.ts`'s `OnsetDetector` is pure enough that the **app** stringifies it
(`OnsetDetector.toString()`) into an AudioWorklet source — the same tested code runs on the audio
thread.

## UI components

Fourteen custom elements, one file each in `ui/elements/` (shared base class and helpers in
`ui/elements/shared.ts`). Each file exports a factory that takes the SDK services the element uses
(clock, sound, notation, mic, midi, media, video) and returns its class; `defineComponents` in `ui/components.ts`
calls them and registers each tag:

`<lab-play-button>` · `<lab-tempo>` · `<lab-slider>` · `<lab-beats>` · `<lab-pads>` ·
`<lab-keyboard>` · `<lab-fretboard>` · `<lab-staff>` · `<lab-staff-input>` · `<lab-score>` ·
`<lab-tuner>` · `<lab-pitch-trace>` · `<lab-note-highway>` · `<lab-lanes>` · `<lab-tab>`

They exist so every tool — hand-written, templated or AI-generated — looks like one product and
behaves accessibly **without the author thinking about it**. Accessibility is built into the
components rather than requested in the prompt: instruments are a single Tab stop with arrow-key
movement, Enter/Space plays a fret or key, fretboards have standard inlays at 3/5/7/9/12/15/17/
19/21/24, strings are numbered the way players number them (high E is string 1), and sliders are
named with their units.

`<lab-score>` is the most capable. It renders ABC, follows the clock with a playhead, produces
`expected()` notes for scoring, accepts `mark(result)` to colour each note by how early or late it
was, supports measure selection for choosing a loop range, and re-lays-out on resize while keeping
its marks and selection. Its display options: `hide="current"|"played"` blanks bars as they play,
`layout="line"` puts the score on one scrolling line that follows the playhead, and `tab` (with
`tuning` and `capo`, also on `<lab-staff>`) draws guitar or bass tab through abcjs, pairing the fret
numbers with their notes itself (abcjs gives them no position classes).

The other elements built for listening and playing along:

| Element                                        | What it does                                                                                                                                                                                                               |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<lab-tuner>`                                  | Note and cents (to a tenth) from the mic, eased over about a quarter of a second; `instrument` locks to an open-string tuning; `history` (4 s, or `history="8"`) adds a strip of recent cents with a screen-reader summary |
| `<lab-pitch-trace>`                            | Pitch over time against target notes with a tolerance band; `live` follows `lab.mic`                                                                                                                                       |
| `<lab-staff-input>`                            | Takes an answer: notes written by tap or keyboard, with lengths, rests, chords, a `rhythm` mode or a `key-signature` mode, announced as they change                                                                        |
| `<lab-tab notes="3@6 G3@4">`                   | Tab without a staff, drawn as its own SVG (abcjs can't choose strings or leave out the staff); the parsing is in `ui/tab-model.ts`                                                                                         |
| `<lab-note-highway for="…">`                   | Notes fall onto a `<lab-keyboard>`'s keys or a `<lab-fretboard>`'s frets (fret number, a colour per string), measuring the target, coloured by `mark(result)`                                                              |
| `<lab-lanes source="media"\|"video"\|"clock">` | Timed chords and lyrics past a playhead; tap to seek, `editable` for placing them                                                                                                                                          |

Their arithmetic is in DOM-free modules (`ui/score-layout.ts`, `trace-layout.ts`, `highway-layout.ts`,
`lanes-layout.ts`, `staff-input-model.ts`), so it is unit-tested in Node.

Styling is CSS variables (`--lab-accent`, `--lab-ink`, `--lab-surface`, …) plus helper classes
(`lab-card`, `lab-row`, `lab-stack`, `lab-big`, `lab-good`, `lab-bad`, …), so light and dark themes
work without any tool handling them. The host sends `{ type: "theme" }` when the musician switches.

## Settings, results and review — the routine contract

These three are what make a tool usable as a _drill_ rather than just a toy. All three are
optional, and all three are checked for every template by `templates.test.ts`.

```jsonc
// in the manifest
"settings": [
  { "key": "bpm", "label": "Tempo", "type": "number", "default": 80, "min": 40, "max": 200, "unit": "BPM" }
],
"review": true
```

```js
// at startup
if (lab.settings.preset) applySettings(lab.settings.values); // a routine chose these

// whenever the tally changes (each call replaces the previous report)
lab.result({
  summary: "18 of 20 intervals, best streak 9",
  attempts: 20,
  correct: 18,
  measurements: { "average ms off": 23 },
  missed: ["minor 6th ascending"],
});

// when choosing the next question
const bringBack = lab.review; // what this drill missed in recent sessions
```

Setting field types: `number` (with `min`/`max`/`step`/`unit`), `select` (with options),
`text`, `boolean`. Keys match `/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/`, maximum 16 per tool, keys unique.

Precedence for a value (`resolveSettings` in `protocol/src/settings.ts`):

```
routine preset  →  musician preference defaults (bpm, clef, sound)  →  the field's own default
```

Unknown keys are dropped, out-of-range numbers are clamped, invalid values fall back to the
default. **A tool can never receive a setting value it did not declare**, and the check runs on
both the host side (`SandboxController`) and the SDK side.

`lab.review` is only populated when the manifest says `"review": true`, is capped at 30 items of
60 characters, and uses the tool's own wording from `lab.result({ missed, correctItems })` — so the
loop closes without any shared vocabulary between the app and the tool.
