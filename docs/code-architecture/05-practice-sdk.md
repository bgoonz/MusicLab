# 5. The Practice SDK (`window.lab`)

`window.lab` is the only API a tool is supposed to use. It is put together in `packages/sdk/src/lab.ts` and installed before the tool's scripts run, then frozen. The complete method list, with the examples the AI copies, is [REFERENCE.md](../../packages/sdk/REFERENCE.md). This chapter is how the object is put together and the decisions that are easy to break.

The SDK is TypeScript imported straight from `src/`. The sandbox bundle compiles it. There is no separate SDK package build.

## How it is assembled

`installLab(host)` receives a small host adapter from `apps/sandbox/src/run.ts`: `request()` posts a message and waits for the matching reply, `onInput` subscribes to events the app pushes in, and the manifest's permissions are already on the tool. Each `lab.*` module closes over that adapter. A method that needs a permission checks the manifest and, if it is missing, refuses before any message is sent. The app checks again.

`installStyles` injects the tool stylesheet and the theme variables. `defineElements` (`optional.ts`) registers the `<lab-*>` elements. Shortcuts (Space to start and stop, and the piano keys when a keyboard is on screen) are installed last.

### Parts loaded only for the site's own templates

Everything before a tool can be played is downloaded on a first visit, so for a template the sandbox loads the smaller half of the SDK (`lean.ts`) and then only what it uses. `optional.ts` lists the parts: theory, notation, voicings, the band, PDF, each larger `<lab-*>` element and so on. A template finds the same `lab` as ever.

- **Any other tool gets the whole SDK before its first line**: one made with AI, imported, remixed, edited or from the
  community. What a tool uses can't always be read off its source, and a part it finds missing throws. So less has to be
  asked for: a page passes `template={templateSource(tool)}` to `ToolFrame`, which is undefined for all but the very tool
  `loadTemplate()` made of its file. An app from before this asks for nothing, and gets everything.
- **`source.ts` reads a template's parts** by name, and `source.test.ts` lists what each one loads. Changed a template and that
  test fails? Check that it uses nothing it doesn't list, then update the list.
- **What a template never named arrives a moment after it starts.** Until then a stand-in (`stand-in.ts`) of the same type is there.
- **The parts are in the frame's address** (`run.html#parts=theory,lab-tuner`, `sandboxAddress`), so they download beside the
  runtime. The sandbox takes them out of the address before any tool code runs, and says `ready` when they are there.
- **A page that never says ready is loaded once more, with the whole SDK** (`#retryStart` in `controller.ts`). It has to be
  another address before the `#`-part, or the browser only jumps within the page. In Safari this is all that helps
  when a file a part imports was missing: it remembers that for as long as the page lives.
- **The sandbox build makes two runtimes** (`apps/sandbox/parts-plugin.ts`): `run-….js`, with the parts in files of their own, and
  `run-whole-….js`, with all of them inside. A script in `run.html` picks by the address. Some forty files took 0.2 s
  longer than one on a slow phone connection, which is what someone's own tool had to wait. Keep that script ahead of the
  stylesheet: a script after it waits for it, 0.17 s on every tool.
- **`index.ts` has it all at once**, for downloaded tool files and the tests.

A new part is one line in `optional.ts` and `PART_NAMES` in `source.ts`, and in `index.ts`; the types ask for each. If core code imports it, it is in every first visit again: `npm run speed:check` fails when that is a lot.

Tone.js is loaded, but `tone-stand-in.ts` keeps it from creating an audio context until the first press. A tool that constructs its own `AudioContext` fails the linter. One engine, started by a gesture, is the whole audio policy.

## The `lab` surface

Grouped by job. Names match the properties on the frozen object.

| Job | Members | Where the work runs |
|---|---|---|
| Time | `clock`, `timing` | In the sandbox. Tempo, meter, swing, count-in, loops, ranges |
| Sound | `sound`, `render` | In the sandbox. Notes, drums, drones, and an offline WAV render |
| Pitch and harmony | `theory`, `tuning`, `charts`, `patterns`, `voicings`, `parts`, `band`, `music`, `random`, `randomizer` | Pure functions plus the band, which schedules `sound` on `clock` |
| Notation | `notation`, `pdf`, `excerpt`, `reading`, `library` | ABC and MIDI in the sandbox. `reading` listens through `mic`. `library` fetches the bundled scores |
| Listening | `mic`, `midi`, `analysis`, `score` | The device is opened by the app. Scoring maths stays in the sandbox |
| The musician's media | `youtube`, `video`, `audio`, `media`, `openLink`, `takes`, `looper`, `view` | The app plays, records and shows full page. The tool sends intents |
| Memory of practice | `settings`, `save`, `load`, `carried`, `memory`, `review`, `result`, `spaced`, `tally` | The app stores. The tool sees JSON |
| Page | `announce`, `keys`, `remote`, `canOpenTool`, `openTool`, `version`, `tool` | Small helpers. `openTool` only opens a built-in template |

`lab.youtube` and `lab.audio` are the older players. New tools use `lab.video` and `lab.media`. Both still work, because saved tools and the AI's older examples call them.

## Design decisions worth knowing

### One audio engine

`lab.sound` and `lab.clock` share one Tone context. Stop fades the music bus. Events scheduled far ahead are handed to Web Audio only just before they are due (`packages/sdk/src/timing/cancelable.ts`), so Stop can cancel them. Code that schedules audio some other way will not be cut by Stop. `lab.render.wav` uses `Tone.Offline`, a second context that never touches the speakers, and returns bytes for `lab.export`.

### Videos, files, takes and the looper stay in the app

The sandbox cannot hold the musician's recording or a third-party player: its CSP would have to open up, and the bytes would sit in untrusted code. `lab.video`, `lab.media`, `lab.takes` and `lab.looper` are facades. They post a request. `apps/web/src/sandbox/` owns the panels, the recorders and the looper DSP. The tool receives state (position, markers, layer names) and never the audio.

`record` is the permission for both takes and the looper. The runbook for the looper is [looper flow](../features/tools/looper-flow.md). Takes recorded for tools live in the `practice-lab-tool-takes` database, separate from the Your audio page.

### The host hears when music plays

`activity.ts` posts when the clock or the sound engine starts and stops. A routine's drill timer and free-play timing both wait for that, so a tool sitting on screen with the clock stopped does not count. A clock stop is delayed briefly so a restart is not two sessions.

### One tuning for the whole tool

`lab.tuning.set` stores reference pitch, temperament, transposition and note names for this tool. `lab.sound`, the tuner and `lab.score` read it. A tool that mixes `Note.fromMidi` (flats, from `tonal`) with `lab.theory.noteName` (sharps by default) will spell the same pitch two ways. Prefer `noteName`.

### Three clocks

The audio clock (`lab.clock.now`, seconds on the Tone context), the wall clock (`performance.timeOrigin + performance.now()`), and the times the host stamps on input events. `packages/sdk/src/input/time.ts` converts. Microphone latency is subtracted when events enter the sandbox. Tools that compare a tap to a click compare audio times, not `Date.now()`.

`lab.timing` measures the output path (speakers or headphones) so a tool can show that delay. The device's saved latency lives in the app (`services/sound/latency.ts`), not in the tool.

### Written tempo and played tempo

`lab.clock.bpm` is the written tempo. `lab.clock.speed` is a practice multiplier. Parts that must match what the musician hears, including the looper's bar length, multiply by speed and by the meter's beat unit. A 6/8 bar counts eight-notes, not quarter notes. Getting this wrong makes a loop drift. The host's looper and the SDK's looper both use that formula.

### Ranges replace hand-rolled bar counts

`lab.clock.setRange` loops a span of bars or beats, with an optional count-in and a tempo ramp per pass. Tools that instead schedule "for i in bars" fall out of time when the musician jumps. Charts can hand their meter changes to `setTempoMap`.

### The band is data plus the clock

`lab.band` builds drums, bass, chords and a click as `lab.parts` layers, muted and soloed on the next downbeat. `lab.music` is the engine under it: arrangements, voicings, bass lines, feels. `lab.voicings.guitar` gives the shapes players know from a checked list (`chord-shapes.ts`) and works out the rest with a model of the hand (`fretting.ts`). `lab.charts.parse` turns a chord chart in the usual bar-line notation into the data `band` plays. Grooves and comping patterns ship as data (`lab.patterns.grooves`, `comping`, `styles`), built by `npm run sounds:band`. Sources and licences are in [band sound](../features/tools/band-sound.md).

### Samples degrade

MP3s load lazily from `{sandbox}/sounds/` (`samples.ts`). A missing or blocked file falls back to a synth for that instrument, and the host is told. Tools should not assume a particular sample loaded. The catalog of names is `sound-catalog.ts`.

### Memory, shelves and review

`lab.save` / `lab.load` is one JSON blob per tool, under the byte cap. `lab.memory` is a named shelf of items (riffs, scores, files) with a larger file store that stays on the device. The app-side contract is [tool memory](../features/tools/tool-memory.md). `<lab-shelf>` is the element.

`lab.spaced` is FSRS for a tool's own cards. `lab.tally` is per-item accuracy across sessions. `lab.review` is the routine contract: items the tool reported as missed, which the app can hand back next time. A template that sets `"review": true` must actually call it. The test checks.

### The score library

`lab.library` lists the free-licensed MusicXML, Guitar Pro, text tab, MIDI and ABC files shipped under the sandbox's `/scores/` path. `lab.excerpt` is one passage the musician imported, handed in through `init` when the manifest sets `excerpt: true`. `lab.reading` lines up sung or played notes with written ones. The product behavior is the score plans; the API is REFERENCE.md.

### Pure modules are unit-tested

Bar and beat maths (`position.ts`), patterns, voicings, charts, tuning, scoring and the element layout functions have Vitest suites and do not touch the DOM or Tone. Scheduling, the microphone and the elements' real rendering are covered by Playwright, because they need a browser. Follow that split when adding a module.

## UI components

`defineElements` in `optional.ts` registers one custom element per file in `ui/elements/`:

`lab-play-button`, `lab-tempo`, `lab-slider`, `lab-beats`, `lab-pads`, `lab-keyboard`, `lab-fretboard`, `lab-staff`, `lab-score`, `lab-tuner`, `lab-pitch-trace`, `lab-staff-input`, `lab-tab`, `lab-note-highway`, `lab-lanes`, `lab-sheet`, `lab-accuracy`, `lab-shelf`, `lab-timing`.

Shared base classes live in `ui/elements/shared.ts`. Layout maths that can be tested without a browser lives in `ui/*-layout.ts`. The base stylesheet is `ui/styles.ts`. Old class names stay, because tools people already saved use them.

`hidden` does not override a `display` the stylesheet set. Templates that hide an element add `[hidden] { display: none !important; }`.

A `<lab-keyboard>` on screen takes the letter keys, including K, so the global start/stop shortcut does not also play a note. Space still starts and stops. A picture of a keyboard sets `computer-keys="off"`.

## Settings, results and review

The routine contract, which every template satisfies:

- Declared `settings` can be preset. The tool reads `lab.settings` when `preset` is true, instead of its own saved preferences.
- The tool calls `lab.result(...)` with what the sitting achieved.
- If it sets `review: true`, it consults `lab.review` for items to bring back.

`settingDefaultsFromPreferences()` maps the musician's usual tempo, clef and sound onto the well-known setting keys, so a preference reaches any tool that has those settings. The two sides do not import each other.
