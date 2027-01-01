# Score Player: interactive notation synced to playback and recordings

[Completed work](../../archive/plans/songs-and-scores/score-player.md)

For the smaller improvements and feasibility studies, see [Sheet music and practice ideas from Aria](aria-sheet-music.md).

## Where it lives

The proposed **host page**, `/scores/:id`, would sit alongside the current Score Player template and [bundled repertoire](../../features/tools/score-library.md). It would manage the musician's files (scores and
recordings), several players at once, and state a tool can't hold (sync maps, practice history). The
score drawing stays on the sandbox site (`score.html`), as it is now, because the file is outside
data. Lessons and routines would link to a score by ID.

Tools still benefit: once a score has a beat map, `lab.excerpt` can carry the recording's times, and
`<lab-score clock>` can follow the recording (Media proposal 5).

## The template today (redesigned 19 December 2026)

Bryan: start with just Open a score and your scores, samples apart from them, Play near the score, fewer and
roomier controls. So:

- **First screen:** Open a score (press or drop), Try a sample, Your scores. A sample opened isn't kept unless
  the musician presses Keep; the ones earlier versions kept go back to the samples once (only exact copies).
- **An open score:** the music scrolls in its own box with Play, the bar slider, the speed and Loop bars under it
  (tap the first and the last bar), then a switch for each part, or for each hand of a piano. A stave's clef
  shows it alone, and a press anywhere else on the music goes to that bar, playing or not (Bryan, 31 December; until
  then a tap on a stave showed it alone). While Loop bars is on, a press on the music chooses the loop.
- **Under the music, since 25 December:** Play once while Loop bars is on, and
  Back to playing after scrolling ahead; Pick start bar until 31 December ([the Aria rows built](aria-sheet-music.md#built-first-wave)).
- **Settings:** count-in (Off, 1 or 2 bars), click, a little faster each loop and where it stops, Wait for me, the keyboard, note size, show one stave.
- **Cut:** printed pages, the instrument choice, a second Full screen button, zoom buttons.
- **One phone page** (393 × 659): the music's box gives way to what shows under it (`--room` in the template).

## Phases

Each phase ships on its own and is useful without the next.

### Phase 1: a score library and the player page (medium)

- Move scores out of lessons into their own store (`scores` on the device, as now), with a Scores
  page listing them; a lesson or routine holds score ids. Keep the lesson section as a shortcut.
- `/scores/:id`: the OSMD frame, full width, with a transport bar in the app (play, stop, tempo,
  count-in, click, loop on/off).
- Verify repeat and volta handling when integrating playback into the host page.

### Phase 2: practice controls (small to medium)

- Add loop gaps and pass counts, plus any missing part controls such as solo and volume.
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

- Under or beside the score: **fretboard** (the highway or a static neck), **tab** (`<lab-tab>`; or alphaTab, MPL-2.0, if
  MusicXML tab from Guitar Pro files matters, see [open-source inspiration 2](../../proposals/operations/open-source-inspiration.md#2-alphatab-for-tab-scores-and-guitar-pro-files)).
- Fingerings come from the file when it has them, otherwise from `lab.voicings`.

### Phase 5: practising against it (medium)

- **Wait mode** on the microphone: the cursor waits for the right note (Wait-Mode
  Play-Along already does this for its own material).
- **Per-bar report** from `lab.score.match`: early, late, missed, extra, saved as a session so it
  joins the practice calendar and streaks.
- Missed bars come back through `lab.review`.
- **Loop the weakest bars slower** (live in Play It as Written, 19 December 2026: [how it
  works](../../features/tools/play-it-as-written.md#loop-the-weakest-bars-19-december-2026)). In Score Player (19 December, MIDI
  only): after a Wait for me run with wrong notes, **Loop bar N, waiting for you** loops the bar with the most
  wrong notes (and its worse neighbour) in Wait for me; two clean passes in a row play it in time from 70% of the
  chosen speed, 5% faster each pass up to it, then one pass at that speed and back to the whole piece. The
  musician's own speed and loop are left as they were. Template-only (`drill-math` block, `templates/score-player.test.ts`,
  `tests/e2e/tools/scores/score-player-loop.spec.ts`).
- **Follow-up: Tab Riff Trainer** (its own task, agreed with the orchestrator 19 December; start after rank 1,
  Codex's microphone detector, lands). The trainer doesn't listen to the player at all, so first it needs to
  listen to and score guitar and bass takes (microphone and MIDI, against the tab's notes and frets, with fast
  notes and chords in mind). Then the same weak-bar loop: the worst bar slower, faster after clean takes, back
  to the whole riff, using its existing bar loop and Speed up.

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

## Estimate

Phases 1–2 are about two to three focused sessions. Phase 3 is two to three more, most of it the beat
map editor and testing sync on real recordings. Phases 4–5 are one to two each, as they reuse existing
components. Phase 6 waits on the decisions above.

## Tests to write first

- A repeats-and-voltas fixture: the parser's unrolled measure order matches OSMD's cursor order.
- Beat map interpolation: time → (bar, beat) and back, with tempo changes and a fermata (a long gap).
- A Playwright run of the player page with the fake microphone and MIDI, as the template tests do.
