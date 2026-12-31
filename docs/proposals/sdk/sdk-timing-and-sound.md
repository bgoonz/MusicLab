# SDK: timing, sound and devices

> **11 December 2026.** Built and live: the backing-style extras (merged `b5ac5f3`) and effects on parts and the band. The bass and comping players shipped later ([band sound](../../features/tools/band-sound.md)). Still open: a clock that follows the player, more comping voicings, fills and endings, MIDI output, a haptic or visual pulse, pedals. A line below that says "not merged" or "not deployed" is out of date; this note wins.


Proposals for the clock, the instruments and backing parts, and the devices a tool plays to. Today the
SDK has a sample-accurate clock (tempo, meter, swing, count-ins, tempo maps with meter changes,
practice speed, looped bar ranges with per-pass tempo plans), sampled instruments and drums, drones, patterns, named backing
parts with mute and solo, and a ready band.

Sources: [practice tools survey](../../archive/ideation/reports/Music%20practice%20tools%20survey.md) (S),
[SDK expansion](../../archive/ideation/sdk-expansion.md) (X), [custom tool ideas](../../archive/ideation/custom-tool-ideas.md) (C).
Status: **Open** unless marked.

## From the practice tools survey (December 2026)

### 1. A clock that follows the player (Cadenza, Metronaut/Antescofo, Newzik, Soundslice wait mode)

Accompanist apps listen and speed up or slow down with the soloist. The clock can pause (enough for
"wait mode") but can't follow.

- **Proposal:** `lab.clock.follow(source, { mode: "loose" | "tight", maxChange })`, where `source`
  is a stream of matched notes (from `lab.score.match` with `now`). The clock nudges its tempo toward
  the player's, as Antescofo's loose and tight modes do. Add `lab.clock.hold()` / `release()` for
  fermatas (Appcompanist's fermata button) and `lab.clock.waitFor(notes)` as a documented wait mode.
- **Layer:** SDK (hard: needs careful smoothing). Time-stretching a recorded accompaniment to follow
  would be host work in `lab.media`.

### 2. Richer backing styles (iReal Pro, Band-in-a-Box)

**Shipped (SDK, 3 December; the first set deployed in `7b035f1`, the rest, `5fc03fa`, in `a2f6250`; nobody has listened to the new grooves, comping or bass):** grooves
`hip-hop`, `samba`, `reggae`, `train`, `shuffle`, `afro 6/8`, `waltz`, then `gospel`, `12/8 blues`,
`motown`, `disco`, `cha-cha`, `jazz waltz`; comping `skank`, `bossa`, `shuffle`, `waltz`, then
`gospel`, `12/8 blues`, `offbeats`, `cha-cha`, `jazz waltz`; ghost notes (`g`) in rhythm grids; 19
named styles (`lab.patterns.styles`, `lab.band({ style })`); `lab.charts.parse` with `%`, `/`, N.C.,
sections, repeats and endings, played by `lab.band({ chart })`, with per-section styles
(`lab.band({ sections: { B: { style: "bossa" } } })`); `bass: "walking"` walking through chord tones,
the chord's scale and chromatic steps, approaching the next chord from a half step or its fifth.
**Extras merged** (`b5ac5f3`, live): styles written in the chart
(`[B: bossa]`, `lab.patterns.readStyle`), time signatures in charts (`| 3/4 C |`, `chart.meterMap`),
`bass: "two-beat"` (bossa and country now use it), `country` groove and comping, `funk` comping, and a part
turned off on the band staying off in every section.
Still open: guitar-style comping voicings, fills and endings, and more of iReal Pro's ~50 styles.

When this was proposed, `lab.band` covered six grooves and a few comping rhythms. iReal Pro has about 50 styles, with walking
bass, piano and guitar comping and style changes per section.

- **Proposal:** more `lab.patterns.grooves` and comping (waltz, 12/8 blues, shuffle, samba, reggae,
  afro-cuban 6/8, gospel, country train), a walking-bass generator for `lab.band({ bass: "walking" })`,
  a chord-chart reader (`lab.charts.parse("| Dm7 | G7 | Cmaj7 % |")` with repeats, endings and
  sections), and per-section style changes. Instrument sounds already exist.
- **Layer:** SDK only.

### 3. Effects on parts

See [media and recording, proposal 7](sdk-media-and-recording.md#7-effects-on-media-and-backing-theta-music-trainer-guitar-pro):
EQ, reverb, delay and distortion on parts and the band. **Built 6 December** for parts and the band
(SDK wave 1, `e4d987e`, live 6 December); media effects stay open there.

### 4. MIDI output (Flowkey lighting Clavinova keys; external synths)

- **Proposal:** `lab.midi.send(note, { velocity, duration, channel, output })` and
  `lab.midi.outputs`, behind the existing `"midi"` permission, sent by the host. Uses: lighting
  guide keys on keyboards that support it, playing backing parts through a real synth or a digital
  piano's own sound.
- **Layer:** host plus SDK. Rate-limit it like other messages.

### 5. Haptic and visual pulse (Soundbrenner wearables, Pro Metronome flash)

Drummers and players in loud rooms feel or see the beat.

- **Proposal:** `lab.pulse({ vibrate, flash })` on beats: the host vibrates the phone where the browser
  allows it (Android; iOS Safari has no Vibration API) and can flash the whole screen edge, outside
  the tool, so it works even when the tool is small. Wearables would need a native app; leave them out.
- **Layer:** host plus SDK.

### 6. Sync and remote control (Ableton Link, Bluetooth pedals, setlists)

- **Pedals:** most Bluetooth page-turn pedals type keys (arrows, Space, Page Down). Document which
  keys reach a focused tool, and add `lab.keys.onAction("next" | "previous" | "toggle")` so the host
  can pass pedal presses to a tool even when focus is elsewhere on the page.
- **MIDI clock in and out:** start, stop and tempo from a drum machine or DAW, or sending clock to
  them, through Web MIDI.
- **Ableton Link** needs a native bridge; leave it out of the web app.
- **Layer:** host plus SDK.

## Carried over from earlier proposals

- **Musical ranges and loops** (X1): **shipped** (`lab.clock.setRange`).
- **Backing tracks with independent parts** (X2): **shipped** (`lab.parts`, `lab.band`).
- **Reusable musical patterns** (X6): **shipped** (`lab.patterns`).
- **Tempo maps with a practice-speed multiplier** (X, Aria): **shipped** (`setTempoMap`, `speed`).
- **Meter changes inside an excerpt:** **shipped** (3 December, SDK, deployed in `a2f6250`): tempo-map marks take a `meter`,
  and every beat and bar callback, range, count-in and `lab.band` follows it; `lab.excerpt.tempoMap()`
  carries the excerpt's changes.
