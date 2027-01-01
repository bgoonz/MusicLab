# SDK: tool data and the bridge to the app

> **11 December 2026.** `lab.spaced` (FSRS) and `lab.randomizer` exist, and whole-tool export shipped. Still open: sharing a tool's state by link, progress across tools, and a host-drawn knob strip. The intro below that lists only `lab.review` is out of date.


Proposals for what passes between a tool and the app around it: saved data, settings, results,
progress, files the musician takes away, and signals the app uses. Today a tool has `lab.save` /
`lab.load` (100 KB of private JSON), `lab.settings` (presets from routines), `lab.result` (this
session's report), `lab.review` (what's due for review), and `lab.announce`. It has no network, and
since 3 December can hand the musician a file only through the confirmed `lab.export`.

Sources: [practice tools survey](../../archive/ideation/reports/Music%20practice%20tools%20survey.md) (S),
[SDK expansion](../../archive/ideation/sdk-expansion.md) (X),
[Apple design report](../../archive/ideation/reports/Apple%20intuitive%20design%20principles.md) (A).
Status: **Open** unless marked.

## From the practice tools survey (December 2026)

### 1. Saving and exporting files (9 surveyed tools)

Groove Scribe exports MIDI and PDF, Hookpad exports MIDI, audio and stems, iReal Pro and Guitar Pro
export charts and audio, Andante exports its practice log. When this was proposed, the sandbox couldn't hand a file to the
musician.

- **Proposal:** `await lab.export({ name, type, data })` for a small set of types (MIDI, MusicXML,
  ABC, SVG or PNG of the score, CSV, and audio rendered by the SDK's own sounds). The host shows
  "Save _Groove 3.mid_?" and the musician confirms, so a tool can't push files unasked. Add
  `lab.notation.toMidi(...)` and an offline render of a clock passage to WAV so tools have
  something to export. Printing (worksheets, staff paper) goes through the same path as PDF.
- **Layer:** host plus SDK.
- **Status: shipped** (task 27, 3 December, `1400052`, deployed in `7196b9b`; saving on a real phone and
  in Firefox unverified): `lab.export` with the `"export"` permission and the app's own "Save …?" dialog,
  `lab.notation.toMidi`, `lab.render.wav`; Groove Pads saves MIDI and audio. **Still open:** PDF and
  printing.

### 2. Sharing a tool's state by link (Groove Scribe, Note Rush, iReal Pro charts)

Groove Scribe shares a groove as a URL; Note Rush shares levels by QR code. Teacher links share a
routine's settings, not a tool's own content.

- **Proposal:** `lab.share({ title, data })` (≤ 8 KB) creates a link through the host that opens this
  tool with `lab.shared` set to that data. The host shows what is being shared and asks first. Settings
  still go through routines; this is for content (a groove, a chart, a level).
- **Layer:** host (storage for the link) plus SDK.

### 3. Progress across tools (ToneGym, Modacity, Soundbrenner)

Many apps show total practice time, streaks, levels or XP across exercises. Results are per session
today, and saved data is private to each tool.

- **Proposal:** keep progress in the host, not in tools: total time and streaks from session records
  (see [practice planning and progress](../practice-and-lessons/practice-planning-and-progress.md)), plus an optional
  `lab.result({ skill: "intervals", level: 4 })` so the app can show levels by skill across tools.
- **Layer:** host plus a small SDK field.

### 4. Spaced repetition on top of `lab.review` (an opening)

No surveyed ear-training or theory app claims spaced repetition: they use levels, stars and weak-area
lists. When this was proposed, `lab.review` returned recent misses, most missed first.

- **Proposal:** let `lab.review` return items with a due date and box (Leitner), and accept
  `lab.result({ correctItems: [...] })` so items move up a box when answered correctly. Quizzes then
  get real spaced repetition with no extra tool code.
- **Layer:** host plus SDK.
- **Status: shipped** (task 29, 3 December, `0aef79f`, deployed in `7196b9b`): boxes worked out from the
  session history (`services/practice/review.ts`), `lab.review.items`, `lab.result({ correctItems })`; Interval Ear and the
  Spaced-Repetition Quiz report `correctItems`. **Upgraded to FSRS** (5 December 2026, `ts-fsrs`): the same
  history now drives an FSRS schedule, and tools get `lab.spaced` for their own cards. See
  [open-source inspiration 1](../operations/open-source-inspiration.md#1-ts-fsrs-for-spaced-repetition).

### 5. Leaderboards and scores between people (20 tools share something between users)

Complete Rhythm Trainer, ToneGym, Theta Music Trainer and others rank players. This needs the network
and accounts, so it belongs to the host and the community, not tools. A seeded exercise
(`lab.random.seeded`) gives a fair shared challenge. See [community and social](../practice-and-lessons/community-and-social.md).

## Earlier proposals

- **Session results** (X11): **shipped** (`lab.result`).
- **Configurable tool presets** (X12): **shipped** (`lab.settings`, manifest `settings`).
- **Tell the app when practice starts** (A, fix 6): **shipped 3 December** (`d139444`, first deployed in `3d6c85a`). The SDK sends
  `{ type: "activity", source: "clock" | "sound", active }` when `lab.clock` starts or stops (a stop after
  a 0.75 s grace) and at most once a second when `lab.sound` plays. The host adds what it already knows:
  the mic or MIDI it listens to and the media or video player. A routine drill shows "Ready" and waits;
  the timer starts when the tool plays, holds while it's stopped, and a **Start drill** button covers
  tools that never play. The message only reports. Not done: the button doesn't start the tool itself
  (a click in the app can't unlock audio inside the sandbox).
- **Main knobs** (A, bet 2): a tool marks two or three settings (difficulty, tempo, busy ↔ sparse) as
  main knobs; the app draws them in the same strip beside every tool, outside the sandbox, and passes
  changes in live (`lab.settings.onChange`). Every tool then adjusts the same way, and changing a knob
  costs no AI request.
- **A New exercise button** (A, bet 2): a host button that tells drill tools to generate a new item
  (`lab.on("new-exercise")`).
- **Shared song or key context** (A, bet 2 later): a routine carries a key, chord chart or excerpt that
  every tool in it reads (`lab.context`), so the play-along, fretboard finder and ear trainer follow
  one chart.
- **Reopen as it was left** (A, bet 6): tools restore tempo, key and loop. Add guidance to the SDK
  reference and the builder prompt; most templates already do it with `lab.save`.
