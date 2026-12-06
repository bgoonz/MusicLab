# Score Player: interactive notation synced to playback and recordings

A plan, written 5 December 2026.

**Status (5 December 2026, evening):** the playing parts of phases 1, 2, 4 and 5 are built as the SDK
element `<lab-sheet>` (`packages/sdk/src/sheet.ts`, `ui/elements/sheet.ts`) and used in two places:
the **Score Player** template (open a file, play, loop, speed, speed trainer, count-in, click, mute
parts, keyboard view, wait mode on MIDI, kept gzipped in `lab.save` when it fits) and the lesson
Scores section (same engine on the sandbox's `score.html`, with a small built-in synth). Not built:
the score library page, recording sync (phase 3), tab and fretboard views, per-bar timing reports,
the microphone in wait mode, and sharing (phase 6).

The person asked for Soundslice's functionality. Soundslice is the comparison: notation that plays,
loops and slows down, synced to a real recording, with tab, fretboard and keyboard views. We build our
own version from our own pieces, with our own name and look. We do not copy Soundslice's interface,
artwork or wording, and we host no commercial transcriptions: musicians bring their own files
(MusicXML from their notation program, their own recording, a YouTube link).

Working name: **Score Player**.

## What it does, in one paragraph

Open a MusicXML score. It plays with a cursor that moves through the notes. Choose bars to loop, slow
them down, mute or solo parts, and add a count-in and click. Link a recording (an audio or video file,
or a YouTube link) by tapping the downbeats once; after that the cursor follows the recording, and
choosing bars loops the recording too. Switch the view between standard notation, tab, a fretboard and
a keyboard. Teachers attach it to a lesson or routine; students practise with wait mode (the score
waits for the right note on MIDI or the microphone) and get a per-bar timing report.

## Starting point (already built)

| Piece | Where | What it gives the Score Player |
|---|---|---|
| MusicXML reading, .mxl unzipping, parts, measures, tempo marks | `apps/web/src/excerpts/musicxml.ts`, `zip.ts` | Note times in beats per part, measure boundaries, tempo |
| Full-score display (OSMD 3.0, BSD-3) on the sandbox site | `apps/sandbox/score.html`, `src/score.ts`; lessons' Scores section (`2679d3a`) | Engraving, zoom, page layout, a cursor API |
| Sampled instruments, sample-accurate clock, count-in, tempo maps, ranges | `lab.sound`, `lab.clock` | Playback and looping of the score itself |
| Recording player: speed 0.25–2 with pitch kept, transpose, A–B loop, gap, speed trainer, markers | `lab.media` (host) | Slow-down and loop of a real recording |
| YouTube/TikTok/Facebook players with play, seek, loop and speed | `lab.video`, sandbox player pages | The same for links |
| Judging a performance: early, late, missed, extra; mic latency | `lab.score.match`, `lab.mic`, `lab.midi` | Wait mode and per-bar reports |
| Falling-note view, fretboard highway, `<lab-tab>`, `<lab-keyboard>` | `packages/sdk/src/ui` | Instrument views |
| Timed lanes (chords, lyrics) over media | `lab.media` lanes | Chord and lyric strips under the recording |

The large missing pieces are: one timeline that ties score positions to playback times, the beat map
for recordings, and a home for the feature (a page, not a single tool).

## Where it lives

A **host page**, `/scores/:id`, not a template. Reasons: it needs the musician's files (scores and
recordings), several players at once, and state a tool can't hold (sync maps, practice history). The
score drawing stays on the sandbox site (`score.html`), as it is now, because the file is outside
data. Lessons and routines link to a score instead of embedding their own copy.

Tools still benefit: once a score has a beat map, `lab.excerpt` can carry the recording's times, and
`<lab-score clock>` can follow the recording (Media proposal 5).

## Phases

Each phase ships on its own and is useful without the next.

### Phase 1: a score library and the player page (medium)

- Move scores out of lessons into their own store (`scores` on the device, as now), with a Scores
  page listing them; a lesson or routine holds score ids. Keep the lesson section as a shortcut.
- `/scores/:id`: the OSMD frame, full width, with a transport bar in the app (play, stop, tempo,
  count-in, click, loop on/off).
- **Playback:** the app builds a note list from `parseMusicXml` (all parts) and plays it through the
  sound engine. Simplest home: a small hidden tool frame running the SDK (it already has the clock,
  samples and count-in), driven by messages, so no second audio engine appears in the app.
- **Cursor:** the score page moves OSMD's cursor to a (measure, beat) the app sends each beat. The
  mapping is measure index plus beat offset, which both OSMD's iterator and our parser know.
  **Risk:** repeats and voltas. Our parser and OSMD must unroll them the same way; write a test
  against `trio.musicxml` plus a fixture with repeats and endings first.

### Phase 2: practice controls (small to medium)

- **Choose bars to loop** by dragging over the score (the score page reports the bar under the
  pointer). Loop with a gap and a pass count, as `lab.media` does.
- **Speed trainer:** start slow, speed up each clean pass.
- **Parts:** mute, solo and volume per part; "play my part" mutes one part and keeps the band.
- **Hide the bar being played** (already a `<lab-score>` option) for reading ahead.
- **Transpose** the playback and redraw (OSMD can transpose a sheet).

### Phase 3: sync to a recording (medium to large)

- **Beat map:** `[{ bar, beat, time }]` saved with the score and recording pair. Made by tapping the
  downbeats (or every beat) while the recording plays, then nudging any point by dragging. Media
  proposal 6's beat tracker (on-device DSP, no ML) can suggest the taps for a file; YouTube can't be
  analysed, so links are tap-only.
- **Following:** while the recording plays, the time maps to (bar, beat) through the beat map, which
  drives the cursor. Choosing bars sets the recording's A–B loop from the map. Slowing the recording
  keeps the map, since it's in recording time.
- **Switching** between the synth and the recording keeps the cursor and the loop.
- **Risk:** latency between the media player and the cursor in the app (the players live in other
  frames). Drive the cursor from the player's reported time with interpolation, as the lanes do.

### Phase 4: instrument views (medium)

- Under or beside the score: **keyboard** (`<lab-keyboard>` lighting the sounding notes),
  **fretboard** (the highway or a static neck), **tab** (`<lab-tab>`; or alphaTab, MPL-2.0, if
  MusicXML tab from Guitar Pro files matters, see [open-source inspiration 2](../proposals/open-source-inspiration.md#2-alphatab-for-tab-scores-and-guitar-pro-files)).
- Fingerings come from the file when it has them, otherwise from `lab.voicings`.

### Phase 5: practising against it (medium)

- **Wait mode** on MIDI and the microphone: the cursor waits for the right note (Wait-Mode
  Play-Along already does this for its own material).
- **Per-bar report** from `lab.score.match`: early, late, missed, extra, saved as a session so it
  joins the practice calendar and streaks.
- Missed bars come back through `lab.review`.

### Sight-read mode (planned 6 December; builds on phases 2 and 5)

Soundslice helps you learn a piece; it doesn't train reading. The Sight-Reading Placement template
already plays a passage once, scores it at sight and stops when accuracy drops. Joined with the
Score Player, on the musician's own music:

- **Read it once.** Open a song; the cursor shows only the next bar or two (the rest is greyed or
  hidden) and does not stop. Play it through once with a count-in.
- **A mark per bar** from `lab.score.match` (early, late, missed, extra), shown as a colour on each bar.
- **Then learn what you missed.** One button loops just the missed bars, slowed, with the speed trainer
  bringing them back up to tempo.
- **Misses come back later.** Missed bars go to `lab.review`, so they return on later days.
- **Limits:** judging is best with MIDI. On a microphone, single notes are reliable; chords and fast
  passages are rougher (`lab.takes.listen` is new).

## Build order (6 December)

1. ~~**Guitar Pro import**~~ built 6 December (not deployed), with text tab and Paste tab ([alphatab-spike.md](../history/plans/alphatab-spike.md)). Power Tab (`.ptb`) and TuxGuitar (`.tg`) are not read: no maintained JavaScript reader.
2. ~~**Page layout, full-page view and iPhone**~~ done 6 December (not deployed): fits the width, a Pages layout, Full page through `lab.view`, a toolbar that fits a phone.
3. **Tab view** under the score with `<lab-tab>`, fed string and fret from the file (part of phase 4).
   The data is in (SDK wave 1, 6 December, not deployed): `lab.excerpt.notes[].frets`, `tuning`,
   `capo` and `toTab()` from MusicXML `<technical>`, and `<lab-tab>` draws bends, slides,
   hammer-ons and pull-offs. Still to do: the view in `<lab-sheet>`.
4. **Sight-read mode**, above.
5. **Recording sync** (phase 3), the largest piece and the one Soundslice is known for.

### Phase 6: sharing with students (large; needs decisions)

- Scores and recordings are on one device today. Sharing needs file storage (Firebase Storage, with
  rules, size limits and a cost line) and a decision on who may see what. A routine share link would
  then carry its score and beat map.
- Teacher annotations (text on a bar, circled notes) belong here too.

**Not planned:** a notation editor (MuseScore and Dorico do this well; we read their files), a store
of licensed transcriptions, and stem separation (Media proposal 6 keeps that separate).

## Decisions for the person

1. **Phase 6 storage:** is cloud storage for scores and recordings worth its cost and rules work, and
   should it be a paid (Pro or Teacher) feature?
2. **Free or paid:** phases 1–5 run on the device and cost nothing to serve. Free for everyone, or the
   recording sync behind Pro?
3. ~~**Tab engine:**~~ decided 6 December: our own `<lab-tab>` draws tab; alphaTab only reads Guitar Pro
   files in the host ([alphatab-spike.md](../history/plans/alphatab-spike.md)).

## Estimate

Phases 1–2 are about two to three focused sessions. Phase 3 is two to three more, most of it the beat
map editor and testing sync on real recordings. Phases 4–5 are one to two each, as they reuse existing
components. Phase 6 waits on the decisions above.

## Tests to write first

- A repeats-and-voltas fixture: the parser's unrolled measure order matches OSMD's cursor order.
- Beat map interpolation: time → (bar, beat) and back, with tempo changes and a fermata (a long gap).
- A Playwright run of the player page with the fake microphone and MIDI, as the template tests do.
