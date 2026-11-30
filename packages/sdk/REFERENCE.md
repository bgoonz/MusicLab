# Practice SDK reference (v0)

Tools are single HTML files that run in a sandboxed iframe with a global `lab` object. This
reference is written for both people and the AI that will generate tools, so keep it accurate
when the SDK changes.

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
  "permissions": [],                // optional: "microphone", "midi"
  "settings": [                     // optional: what a routine can preset (see lab.settings)
    { "key": "bpm", "label": "Tempo", "type": "number", "default": 80, "min": 40, "max": 200, "unit": "BPM" }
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
- No `localStorage`, cookies or IndexedDB. Use `lab.save` / `lab.load`.
- No `alert`, `confirm`, `prompt`, popups, forms that submit, or navigation. Show messages in
  the page instead.
- No `eval` or `new Function`.
- Audio starts after the first click or key press. Start sounds from a button.

## `lab.clock`: musical time

Sample-accurate scheduling on the audio clock (Tone.js Transport). Always schedule sound with
the `time` you are given, and do visual updates inside `ui()`.

| API | |
|---|---|
| `lab.clock.bpm` | Get/set tempo (20–400). |
| `lab.clock.setBpm(bpm, time?)` | Set tempo; with `time` the change lands exactly on that beat. |
| `lab.clock.rampTo(bpm, seconds)` | Glide the tempo. |
| `lab.clock.setMeter(beats, unit = 4)` / `.meter` | Time signature, e.g. `setMeter(3)`, `setMeter(6, 8)`. |
| `lab.clock.swing` / `.setSwing(amount, "8n" \| "16n")` | Swing 0–1. |
| `await lab.clock.start({ countIn })` | Start, optionally with N bars of count-in clicks. |
| `lab.clock.stop()` / `.pause()` / `.toggle()` / `.running` | Transport control. |
| `lab.clock.onBeat(cb, { duringCountIn })` | Call back on every beat. Returns a cancel function. |
| `lab.clock.every(interval, cb)` | Call back every `"8n"`, `"16n"`, `"8t"`, `"1m"`, … |
| `lab.clock.speed` | Practice speed, 0.25–2 (default 1): `0.7` plays at 70% of every written tempo, ramps included. `lab.clock.bpm` stays the written tempo; `lab.clock.effectiveBpm` is what is heard. |
| `lab.clock.loop({ from, to, repeats, then, ramp })` | Loop bars `from`–`to` (inclusive, from 0). Set it before `start()` and the music starts at `from`, after any count-in. `repeats` passes (omit to loop until stopped), then `"stop"` (default) or `"continue"` past the loop. `ramp: { start, target, step = 4, every = 1 }` changes the tempo between passes up (or down) to `target`. `loop(null)` ends it. |
| `lab.clock.looping` | `{ from, to, pass, repeats }` while a loop is set (`pass` counts finished passes), else `null`. |
| `lab.clock.on("start" \| "stop" \| "tempo" \| "meter" \| "loop", fn)` | Events (`"loop"` at each new pass). Returns an unsubscribe function. |
| `lab.clock.position()` / `.now()` | Current position and the scheduler's audio time (runs slightly ahead of what is heard). |
| `lab.clock.barsHeard()` | Where the listener is now in bars, with the fraction (1.5 = halfway through bar 1); negative during a count-in, `null` when stopped. For a playhead or anything drawn every frame. |
| `lab.clock.inputTime()` | Audio time of what the listener hears right now. Compare taps or key presses against callback `time` values to score timing. |

The callback receives `{ time, bar, beat, step, bpm, speed, countingIn, isDownbeat, ui }`. `bar` is
negative during a count-in. `step` is the subdivision index within the bar (0–15 for `"16n"`
in 4/4).

```js
lab.clock.onBeat(({ time, beat, ui }) => {
  lab.sound.click(time, { accent: beat === 0 });
  ui(() => beats.highlight(beat));
});
```

Loop the hard part, working up to performance tempo (bars 8–11, four beats a bar):

```js
lab.clock.loop({ from: 8, to: 11, ramp: { start: 60, target: 92, step: 4 } });
lab.clock.on("loop", () => show(`Pass ${lab.clock.looping.pass + 1} at ${lab.clock.bpm} BPM`));
await lab.clock.start({ countIn: 1 });
```

Scoring a tap against the beat:

```js
const expected = [];
lab.clock.onBeat(({ time }) => expected.push(time));
document.addEventListener("keydown", () => {
  const now = lab.clock.inputTime();
  const nearest = expected.reduce((a, b) => (Math.abs(b - now) < Math.abs(a - now) ? b : a));
  console.log(`${Math.round((now - nearest) * 1000)} ms`); // negative = early
});
```

## `lab.sound`: instruments

Pitches are note names (`"C4"`, `"F#3"`, `"Bb"`), MIDI numbers (0–127) or frequencies (≥ 128 Hz).
Durations are Tone times (`"8n"`, `"2n"`) or seconds. `time` defaults to now.

| API | |
|---|---|
| `click(time?, { accent, volume, sound, part })` | Metronome click. `sound`: `"beep"` (default) or `"wood"` (synthesized), `"woodblock"`, `"claves"`, `"rim"` (sampled). |
| `note(pitch, duration?, time?, { instrument, velocity, part })` | One note. The default instrument is `"piano"`. `part` names its backing part (see `lab.parts`); every sound takes it. |
| `notes(pitches, duration?, time?, opts)` | Several notes at once. |
| `chord("Cmaj7" \| pitches, duration?, time?, { octave, instrument })` | A chord from a symbol, voiced upward. |
| `sequence(items, { gap, duration, time, instrument })` | Melody or arpeggio; `null` is a rest, a nested array is a chord. Returns the end time. |
| `drum(name, time?, { velocity, part })` | A hit from the sampled drum kit (names below). A closed hi-hat cuts off an open one. |
| `await load(...names)` | Load sampled instruments and/or `"drums"` ahead of time. Call it when the tool starts or when the user picks an instrument. |
| `isLoaded(name)` | Whether a sampled instrument or `"drums"` is ready. |
| `instruments` / `drums` | The available names. |
| `drone(pitch, { waveform, volume, fade })` | A synthesized sustained tone that never runs out. Returns `{ setPitch, setVolume, stop }`. |
| `volume` | Master volume 0–1. |
| `stopAll()` | Silence everything. |

**Sampled instruments** (real recordings from MuseScore's SoundFont): `piano`, `electric-piano`,
`organ`, `vibraphone`, `marimba`, `nylon-guitar`, `steel-guitar`, `electric-guitar`,
`acoustic-bass`, `electric-bass`, `violin`, `cello`, `strings`, `choir`, `trumpet`, `trombone`,
`alto-sax`, `clarinet`, `flute`. Notes are held for up to about four seconds; for longer
reference tones use `drone`.

**Synthesized instruments**, always instant: `keys`, `synth`, `bass`, `pad`.

**Drums:** `kick`, `snare`, `rim`, `clap`, `hat`, `pedal-hat`, `openhat`, `tom-low`, `tom-mid`,
`tom-high`, `crash`, `ride`, `ride-bell`, `tambourine`, `cowbell`, `shaker`, `claves`,
`woodblock-high`, `woodblock-low`.

Samples download on first use (piano on the first click), and until they arrive a synth plays
instead. Call `lab.sound.load(...)` for every sampled instrument the tool uses, at startup or when
the user picks one: `lab.sound.load("cello", "drums")`.

## `lab.theory`: music theory

All of [tonal](https://github.com/tonaljs/tonal) (`Note`, `Chord`, `Scale`, `Interval`, `Key`,
`Progression`, `RomanNumeral`, …) plus:

- `chordNotes("Dm7", 3)` gives `["D3","F3","A3","C4"]`
- `scaleNotes("A minor pentatonic", 3, octaves = 1)` gives `["A3","C4","D4","E4","G4","A4"]`
- `intervalName(7)` gives `"perfect 5th"`
- `noteName(61, { flats: true, octave: false })` gives `"Db"`
- `voicing("Cmaj7", { style, inversion, octave })` gives one keyboard voicing, low to high:
  `style` is `"close"` (default, `["C4","E4","G4","B4"]`), `"drop2"` (`["G3","C4","E4","B4"]`),
  `"shell"` (root, 3rd, 7th: `["C3","E3","B3"]`) or `"spread"` (root, then the rest an octave
  up); `inversion: 1` puts the 3rd lowest. Slash chords put their bass below (`"C/E"`).
- `voiceLead(["Dm7","G7","Cmaj7"], { style, start: "C4", low: "C3", high: "C6" })` voices a
  progression so each chord moves as little as possible from the last (common tones held):
  `[["A3","C4","D4","F4"],["G3","B3","D4","F4"],["G3","B3","C4","E4"]]`. Play a voicing with
  `lab.sound.notes(voicing, "2n", time)`.
- `guitarShapes("C", { tuning, maxFret: 12, span: 4, inversions: false })` gives playable guitar
  shapes, lowest position first: `{ frets: [null,3,2,0,1,0], notes: ["C3","E3","G3","C4","E4"],
  position: 0, barre: null }`, strings lowest first, `null` muted. Each has the root in the bass,
  the 3rd and 7th, one hand span and at most four fingers. Mark one with
  `fretboard.mark({ string, fret })` for each string that isn't `null`.
- `guitarLead(["C","Am","F","G"], { start: 0 })` picks a shape per chord that keeps the hand close.
- `romanToChord("V7/V", "C")` gives `"D7"`: upper case is major, lower case minor, `°` (or `o`)
  diminished, `ø7` half-diminished, `+` augmented, `b`/`#` alter the degree, and `X/Y` is read in
  the key of Y. Keys are names like `"C"`, `"Eb major"`, `"F#m"` or `"A minor"`; in minor, `vii°`
  sits on the raised leading tone (`"G#dim"` in A minor). Throws on anything it can't read.
- `chordToRoman("Bm7b5", "C")` gives `"viiø7"`, `chordToRoman("Bb", "C")` gives `"bVII"`, or
  `null` for a chord type with no usual numeral.
- `diatonicNumerals("D", { sevenths: true })` gives the key's chords as
  `[{ numeral: "Imaj7", chord: "Dmaj7" }, { numeral: "ii7", chord: "Em7" }, …]`.

## `lab.random`

`int(min, max)`, `float(min, max)`, `chance(p)`, `pick(list)`, `pickNew(list, previous)`,
`shuffle(list)`, `sample(list, n)`.

`lab.random.seeded(seed)` returns a generator with the same methods that always gives the same
sequence for the same seed (a string or number), so an exercise can be repeated exactly: a
benchmark, a teacher's assignment, a drill shared by link. `lab.random.makeSeed()` makes a short
readable seed like `"k7q2mx"`. Show the seed and offer a "same exercise again" button:

```js
let seed = lab.settings.get("seed") || lab.random.makeSeed();
function newExercise() {
  const r = lab.random.seeded(seed);
  return Array.from({ length: 8 }, () => r.pick(["C4", "D4", "E4", "F4", "G4"]));
}
```

## `lab.notation`: staff notation

- `await lab.notation.staff(el, ["C4", ["E4","G4"], null, "|", "D4"], { clef, key, meter, length })`
- `await lab.notation.render(el, abcString)` renders any [ABC notation](https://abcnotation.com/).
- `lab.notation.notesToAbc(items, options)` and `noteToAbc("C#4")` (gives `"^C"`)

## `lab.mic`: hearing the player

Needs `"permissions": ["microphone"]` in the manifest. The app listens on the tool's behalf and
sends only musical events (pitch, attacks, level), never raw audio. Call `start()` from a click;
the browser asks the user the first time. The app shows a "Listening" indicator with a Stop
button while it's on.

| API | |
|---|---|
| `await lab.mic.start()` / `lab.mic.stop()` / `lab.mic.active` | Start or stop listening. `start` throws a readable error if the user refuses. |
| `lab.mic.onPitch(cb)` | ~40 times a second while a clear pitch sounds: `{ hz, note, midi, cents, clarity, time }`. `cents` is from the nearest note (−50…+50). |
| `lab.mic.onOnset(cb)` | Each attack (clap, pluck, tongued or struck note): `{ time, level }`. |
| `lab.mic.pitch` / `lab.mic.level` | The latest pitch (or `null` when silent) and loudness 0–1. |
| `lab.mic.onChange(cb)` | Listening started (`true`) or stopped (`false`), including by the user. |
| `lab.mic.latency` | Extra seconds subtracted from mic times, for a calibration step. Default 0. |

`time` values are on the same clock as clock callbacks, so a clap can be compared directly with
the `time` of the beat it was meant for. Pitch detection works on sustained notes (voice, winds,
strings, guitar); chords and noisy sounds give no pitch. Ask players to wear headphones in tools
that play sound while listening, or the microphone hears the speakers too.

## `lab.midi`: MIDI keyboards

Needs `"permissions": ["midi"]`. Call `await lab.midi.start()` from a click.

| API | |
|---|---|
| `lab.midi.onNote(cb)` | Every key press and release: `{ type: "note-on" \| "note-off", midi, note, velocity, channel, input, time }`. |
| `lab.midi.held` | MIDI numbers of keys held now (for chords). |
| `lab.midi.inputs` | Names of connected devices; `onChange(cb)` when they change. |

## `lab.score`: judging what was played

- `lab.score.timing(expectedTimes, playedTimes, window = 0.1)` matches each played time to the
  nearest expected one: `{ hits: [{ expected, played, error }], missed, extra, meanAbsError,
  meanError }` (seconds; positive error = late).
- `lab.score.performance(expected, played, { window = 0.15, onTime = 0.03, latency = 0 })`
  judges a whole passage. `expected` is a list of times or `{ time, bar, label }`; `played` a list
  of times or `{ time }` (MIDI notes and mic onsets work as they are). It returns
  `{ events, extra, bars, summary }`: every expected event with `verdict` (`"on time"`,
  `"early"`, `"late"` or `"missed"`), `error` and the matched `played` time; a per-bar summary
  (`{ bar, events, onTime, early, late, missed, meanError }`) for "which bar needs work"; and
  `summary.meanError` (rushing < 0 < dragging), `meanAbsError`, `spread` (how steady) and
  `accuracy` (share on time). `latency` is subtracted from played times first.
- `lab.score.cents(hz, targetMidi)`: how far a frequency is from a note (positive = sharp).
- `lab.score.pitch(hz)`: `{ note, midi, cents }` for a frequency.

```js
const beats = [];
lab.clock.onBeat(({ time }) => { beats.push(time); lab.sound.click(time); });
lab.mic.onOnset(({ time }) => {
  const { meanError } = lab.score.timing(beats, [time]);
  if (meanError !== null) show(`${Math.round(meanError * 1000)} ms`);
});
```

## `lab.save(data)` / `lab.load()`

Persist JSON (≤ 100 KB) per tool and per user. `save` replaces what was there, and `load`
resolves to the saved value or `null`. Save at meaningful moments (a new best score, a
changed setting), not on every frame. More than 10 calls per second are rejected.

## `lab.settings`: presets from a routine

Musicians save drills in routines ("Today's Practice") with exact settings. Declare the settings a
musician would want to preset in the manifest's `"settings"` array (up to 16), and the app shows
them as a form and passes chosen values back when it opens the tool.

| Field type | Keys |
|---|---|
| `"number"` | `key`, `label`, `default`, optional `min`, `max`, `step`, `unit`, `help` |
| `"select"` | `key`, `label`, `default`, `options`: strings or `{ "value", "label" }` |
| `"text"` | `key`, `label`, `default`, optional `maxLength` (≤ 200) |
| `"boolean"` | `key`, `label`, `default` |

Keys are letters, digits and `_`. Use the same keys as the matching controls in the tool.

| | |
|---|---|
| `lab.settings.values` | Every declared setting: the routine's values when opened from one, otherwise the defaults. Already validated and clamped. |
| `lab.settings.preset` | `true` when a routine opened the tool with values. |
| `lab.settings.get(key)` | One value. |

Apply them at startup, preferring the routine's values over what the tool saved for itself:

```js
lab.load().then((saved) => {
  const start = lab.settings.preset ? lab.settings.values : { ...lab.settings.values, ...saved };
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
  summary: "18 of 20 intervals, best streak 9",   // one line for the recap (≤ 200 chars)
  attempts: 20, correct: 18,                       // for accuracy
  reps: 6,                                         // clean reps, cycles or runs
  measurements: { "average ms off": 23, "top BPM": 112 }, // up to 10 named numbers
  missed: ["minor 6th ascending", "F#"],          // items to review later (≤ 30)
});
```

Keep results separate from `lab.save`: results describe this session, saved data is what the
tool restores next time.

## `lab.review`: bring back what was missed

Quiz-like tools (intervals, chords, notes) should help the player with what they keep missing. Set
`"review": true` in the manifest, report misses with `lab.result({ missed: [...] })` using labels
you can parse again, and read `lab.review`: the items this drill missed in recent sessions, most
missed first, in your own words. It's empty unless a routine asks for review. Ask those items more
often, for example half the time:

```js
const REVIEW = INTERVALS.filter((i) => lab.review.includes(i.name));
function next() {
  current = REVIEW.length && lab.random.chance(0.5) ? lab.random.pick(REVIEW) : lab.random.pick(pool);
}
```

## `lab.parts`: backing parts

Name the lines of a backing track (`part: "bass"` on any sound) and each gets its own volume, mute
and solo. A change can wait for the next downbeat so the band doesn't drop out mid-bar.

| API | |
|---|---|
| `lab.parts.set(name, { volume, mute, solo }, { at })` | Change a part. `at`: `"now"` (default), `"bar"` (the next downbeat while the clock plays, else now) or an audio time. Returns the time it takes effect. |
| `lab.parts.get(name)` | `{ volume, mute, solo }`, including a change still waiting for its downbeat. |
| `lab.parts.gain(name, time?)` | How loud the part plays then, 0–1 (0 when muted, or when another part is soloed). |
| `lab.parts.define(...names)` / `.names()` | List parts before they play, so a mixer can show them. |
| `lab.parts.onChange(fn)` | Called on any change. Returns an unsubscribe function. |

At most 16 parts. Sounds with no `part` always play.

```js
lab.parts.set("click", { mute: true });
lab.clock.onBeat(({ time, beat }) => {
  lab.sound.chord("Am7", "4n", time, { part: "chords" });
  if (beat === 0) lab.sound.note("A2", "4n", time, { instrument: "bass", part: "bass" });
});
// <lab-mixer parts="chords bass click" at="bar"> gives the player the faders.
```

## `lab.patterns`: grooves, comping and bass lines

Patterns are hits on a step grid within one bar, shared by every tool so a backing track, a
call-and-response phrase and a drill can use the same playback code. `play` runs one on the clock,
so tempo, swing, practice speed and `lab.parts` all apply.

| API | |
|---|---|
| `lab.patterns.drums.rock` / `.pop` / `.ballad` / `.swing` / `.bossa` / `.funk` / `.halftime` / `.light` | Drum grooves (`.swing` wants `lab.clock.setSwing(0.5, "8n")`). |
| `lab.patterns.comping.sustain` / `.pulse` / `.charleston` / `.push` | Chord rhythms. |
| `lab.patterns.bass.root` / `["root-fifth"]` / `.octaves` | Bass lines from each bar's chord. |
| `lab.patterns.grid(rows, { kind, every, name, velocity })` | Your own: one row per sound, `X` accent, `x` normal, `o` ghost, `-` holds the note a step longer, `.` rest. `kind` is `"drums"` (rows are drum names), `"comping"` (one row, `chord`) or `"bass"` (rows `root`, `third`, `fifth`, `octave`). `every` is the step (`"8n"` default, `"16n"`, `"8t"`, `"4n"`); `velocity` scales whole rows. |
| `lab.patterns.play(pattern, { part, instrument, chord, octave, velocity, when })` | Run it until the returned function is called. Comping and bass need `chord`: a symbol or `(bar, info) => symbol`. `when(bar, info)` can mute bars. |
| `lab.patterns.hitsAt(pattern, step)` / `.beatsOf(pattern)` | Hits on one step (inside your own `lab.clock.every(pattern.every, …)`), or every hit with `beat` and `beats` in quarter notes, for drawing or scoring. |
| `lab.patterns.only(pattern, ...sounds)` / `.scaled(pattern, factor)` | New patterns: some sounds only, or louder/softer. |

```js
lab.sound.load("drums");
lab.patterns.play(lab.patterns.drums.rock, { part: "drums" });
lab.patterns.play(lab.patterns.bass["root-fifth"], { part: "bass", chord: (bar) => chords[bar % chords.length] });
const call = lab.patterns.grid({ rim: "X.x.xx.." }, { name: "call" });
// Every other bar: the band plays the call, the player answers in the bars between.
lab.patterns.play(call, { when: (bar) => bar % 2 === 0 });
```

## UI components

The base stylesheet styles plain `button`, `input`, `select` and headings, and adds helper
classes: `lab-card`, `lab-row`, `lab-stack`, `lab-center`, `lab-grid`, `lab-big`, `lab-label`,
`lab-muted`, `lab-good`, `lab-bad`, and `button.lab-primary`, `.lab-correct`, `.lab-wrong`.
Theme colours are CSS variables (`--lab-accent`, `--lab-ink`, `--lab-surface`, …) that follow
light/dark mode.

| Element | Attributes | API / events |
|---|---|---|
| `<lab-play-button clock count-in="1">` | `clock` controls `lab.clock`; otherwise emits `toggle` | `.playing` |
| `<lab-tempo clock min max value>` | `clock` binds to `lab.clock.bpm` | `.value`; `change` → `{ bpm }`. Includes tap tempo. |
| `<lab-slider label min max step value unit>` | | `.value` (number); native `input`/`change` |
| `<lab-beats clock beats>` | `clock` lights beats automatically | `.highlight(i, { dim })`, `.clear()` |
| `<lab-pads rows="Kick,Snare" steps="16" pattern="x...\|..X.">` | `x` on, `X` accent | `.value` (rows × steps of 0/1/2), `.highlight(step)`, `.clear()`; `change` |
| `<lab-keyboard from="C4" to="B5" sound instrument="piano" labels="c\|all\|none" midi>` | `sound` plays pressed keys; `midi` also takes keys from a MIDI keyboard (after `lab.midi.start()`) | `.highlight(notes, "active"\|"good"\|"bad"\|"hint")`, `.clear(mark?)`; `note` → `{ note, midi, pitchClass, source: "pointer" \| "midi" }` |
| `<lab-fretboard tuning="E2 A2 D3 G3 B3 E4" frets="12" sound labels>` | string 0 = lowest | `.mark({ string, fret } \| "A" \| "A3", mark)`, `.clear(mark?)`; `note` → `{ string, fret, note, midi, pitchClass }` |
| `<lab-staff notes="C4 E4+G4 \| z" clef key meter scale follow>` | `+` joins a chord, `z` is a rest; `follow` (or `follow="2"`, the clock bar the score starts at) runs a playhead with the clock, wrapping round the score | `.show(notes)`; or set `abc` for raw ABC. `await .ready`, then `.events` (`{ index, bar, at, length, rest }` per note, chord and rest), `.bars`, `.mark(indexes, "good"\|"bad"\|"active"\|"hint")`, `.markBar(bar, mark)`, `.clear(mark?)`, `.playhead(bars \| null)`; `render` event when redrawn |
| `<lab-mixer parts="chords bass drums" at="bar">` | A row per part with mute, solo and volume; `at="bar"` makes changes land on the next downbeat. Without `parts` it lists every part in use. | `change` → `{ part, volume, mute, solo }` |
| `<lab-tuner target="A4" tolerance="10">` | Needs the microphone permission. Shows note, cents needle and in-tune zone; has its own Start listening button | `pitch` → `{ note, hz, cents, inTune }` |

## `lab.tool`

The running tool's manifest (read-only).
