# Template reduction, round 3 (12 December 2026)

Status: **in progress** on `claude/template-reduction-3` (worktree `.claude/worktrees/template-reduction-3`),
started 12 December at Bryan's request ("Do you think there are any templates we could combine and still
retain our full functionality and an easy to understand interface? … any … useless and should be
deleted?", then "implement this plan"). For the orchestrator to review, merge and deploy when done.

Round 1 ([archive](../archive/archive-template-reduction.md)) took the templates from 51 to 37, round 2
([template-reduction-2.md](template-reduction-2.md)) from 37 to 29. This round takes them from 29 to **25**.
It follows round 2's rule: **no exercise, option or saved result is lost**, except where written below.

## What changes

| Task | Tools today | Becomes | Templates saved |
| ---- | ----------- | ------- | --------------- |
| 1 | Video Loop Practice, Transcribe by Ear | **Loop a Passage** with Online video · My recording (round 2's Task 7) | 1 |
| 2 | Chromatic Tuner, Intonation Drone | **Tuner and Drone** with Tuner · Drone | 1 |
| 3 | Chord Voicing Lab | Chord Play-Along shows the chord shapes (an option) | 1 |
| 4 | Spaced-Repetition Theory Quiz | Retired; its routines open Key Signatures | 1 |

29 − 4 = **25 templates**.

Why these (the review, 12 December):

- **Loop a Passage** is the daily five's "Loop a passage", already one slot with two tools.
- **Tuner and Drone** is the daily five's "Tuner and drone", also one slot with two tools. Both already
  show a tuner needle and each has its own long-tone trainer (Hold a note, Measure my notes). The
  professional tool plan's wish for the slot is "the tuner beside a running click or drone", and
  TonalEnergy, the rival it names, is a tuner and drone on one screen.
- **Chord Voicing Lab** is Chord Play-Along without the band but with the shapes: both take a typed
  progression and play it. Its four settings become an option of Chord Play-Along.
- **Spaced-Repetition Theory Quiz** is plain-text flashcards whose decks the staff tools teach better (Key
  Signatures, Staff Reader, Staff Writer), in the most crowded group (Theory, 9 of 29).

Not merged, and why: Keyboard Shapes and Fretboard Shapes (a pianist wants the keys, a guitarist the
neck; merged it passes 24 settings with three layers of switches), Staff Reader and Writer (Bryan chose a
linked pair in round 2), Sing-Back (into the Ear Trainer it would mix what you hear with how you answer),
Score Player and Play It as Written (different notation engines), Random Chord Progression (its rhythm and
lick are its own; a searched phrase), Staff Paper and Theory Calculator (useful, and they bring searches).

## What is lost, known now

| Loss | How big |
| ---- | ------- |
| Spaced-Repetition Theory Quiz leaves the Library. Its **scale-degree deck** and its day-by-day schedule exist nowhere else. Bryan agreed by asking for the plan to be built (12 December). | Small. The other three decks are taught on the staff by Key Signatures, Staff Reader and Staff Writer. The file is kept in the archive and stays an AI example. |
| Four public practice pages become redirects (Transcribe by Ear, Intonation Drone, Chord Voicing Lab, the quiz); the merged pages' text covers them. | Small. |
| Switching Loop a Passage from My recording to Online video closes the open recording (each mode puts up its own player). Its markers and notes are kept with the file; open it again to go on. | Small. |

## How it is built

- Tasks 1 and 2 are round 2's side-by-side merges, built by committed specs in `scripts/merges/` with
  `merge_template.py` (each old tool whole as a mode, its own saved slot, its old saved data carried) and
  retired with `retire.py`, which now takes a `plan` for its comments.
- Each retired file is first copied to `docs/archive/retired-templates/` with a row in its README.
- A curated AI example whose template leaves the list is kept as its one-tool version in
  `packages/generator/examples/` and named in `RETIRED_EXAMPLES` (`packages/generator/src/prompt-variants.ts`):
  the curated arms and the lean prompt's candidates show it exactly as before (`exampleCandidates`).
- Checks before each commit: typecheck; the unit tests of `templates`, `apps/web/src/library`,
  `apps/web/src/services`, `apps/web/src/sandbox`, `packages/generator`, `packages/protocol` and the scripts;
  the Playwright specs that open the touched tools, `phone-fit.spec.ts` and `settings.spec.ts`.

## Progress

- [x] Task 1: Loop a Passage
- [x] Task 2: Tuner and Drone
- [ ] Task 3: chord shapes in Chord Play-Along
- [ ] Task 4: retire Spaced-Repetition Theory Quiz
- [ ] Task 5: pictures, docs, full checks, handoff

## Notes from the work

### Task 1: Loop a Passage (done)

- Built by `scripts/merges/loop_a_passage.py`. Title "Loop a Passage" (round 2's decision 6). Switch
  **Online video · My recording**, setting `source`, default `video`. The survivor is
  `video-loop-practice` (its id, saved data, links and the measured landing page
  `/practice/loop-tiktok-instagram-video` stay); round 2 left the other way round open, and this way keeps
  the page that `practice_begin` / `practice_qualified` measure.
- **The video panel is never on screen in My recording.** The app shows it only when a tool calls
  `lab.video.show` and takes it down on `lab.video.hide()`; leaving Online video calls `hide()`, and leaving
  My recording calls `lab.media.hide()`, so each screen is as it was. Tested both ways.
- Settings, 16: `source`; Online video's 7 (`link`, `start`, `end`, `gap`, `goal`, `rate`, `repsPerStep`);
  My recording's 8, its pause as `recordingGap` (the plan shared one `gap`: the two go to different players,
  so each keeps its own). Labels start with the mode. Permissions `video` and `media`.
- `RETIRED_PRESETS`: `transcribe-helper` `{ source: "recording" }`, and the two tools merged into
  Transcribe by Ear before (`song-chord-map` `{ source: "recording", speed: 100 }`, `media-speed-trainer`
  `{ source: "recording" }`). `RETIRED_KEYS`: `{ gap: "recordingGap" }` for `transcribe-helper` and
  `media-speed-trainer`. The redirects of all three old addresses open My recording.
- Size: 75,800 bytes. The waveform's ResizeObserver now goes with the mode.
- Public page: title "Loop a Video Lick or Transcribe by Ear", search title "Loop a Video or Transcribe by
  Ear"; the search details carry Transcribe by Ear's text (987 characters), and its 13 search words moved.
- The after-deploy check (`scripts/daily-five.ts`) opens both modes: Online video at the page's address, My
  recording at the same address with `?settings=` naming it, as the old address now redirects.
- The AI builder: Transcribe by Ear is a curated example, and Video Loop Practice is too. Both one-tool
  versions are in `packages/generator/examples/`; Transcribe by Ear's is a `RETIRED_EXAMPLES` entry, so the
  prompt is the same as before the merge. The bench's `p-transcribe-media` repair starts from the merged
  file (its first `lab.media` is My recording's).
- Nothing lost: every control of Transcribe by Ear (Open a recording, Open another, the waveform, Play,
  Speed up each pass, Add marker, the phrases, Speed/Passes/Best, the keyboard, Guess the notes, Add to my
  notes, Find the chords and its chart, the notes, Speed up to, Speed-up per pass) is the same markup in My
  recording. Tests moved: `friction-media`, `media` (Song Chord Map's old address too) and
  `merge-transcribe-helper`; `friction-media`'s two saved-data reads now read the video's slot. New in
  `merge-round-3.spec.ts`: both one press away, each player only in its mode, carried settings, the old
  address; `phone-fit` checks My recording.
- **For round 1's Task 11** (the chord chart): its code is now My recording's function in
  `templates/video-loop-practice.html`. Change it there; `loop_a_passage.py` rebuilds only from the files as
  they were before the merge.

### Task 2: Tuner and Drone (done)

- Built by `scripts/merges/tuner_and_drone.py`. Title "Tuner and Drone". Switch **Tuner · Drone**, setting
  `tool`, default `tuner`. The survivor is `chromatic-tuner`: its page `/practice/chromatic-tuner` (on the
  home page's Popular tools), its saved data, the tuner popup other tools open (`TunerDialog`) and the
  iPhone's Tuner home-screen shortcut (`Info.plist`, `native/shortcuts.ts`) all keep the id.
- **It always opens on the Tuner** unless a routine or link names the Drone. Round 2's merged tools open
  the last mode used; here that would have opened the popup and the Tuner shortcut on the Drone. A new
  `remember=False` option of `merge_template.py` does it (round 2's files rebuild unchanged with it).
- Settings, 19: `tool`; the A4 reference, shared (the same setting in both, 415–466 Hz, default 440); the
  Tuner's other 5; the Drone's other 12, its long tone as `droneHold` (the Tuner's `hold` is the long-tone
  switch). Labels start with the mode.
- `RETIRED_PRESETS`: `intonation-drone` `{ tool: "drone" }`; `intonation-long-tones` (merged into the
  drone before) `{ tool: "drone", measure: true, root: "Bb", droneHold: 4 }`. `RETIRED_KEYS`: `{ hold:
  "droneHold" }` for both (plus Long Tones' old `key` and `temperament`). The drone's old addresses open the
  Drone.
- Size: 64,500 bytes. Test globals for the Drone: `pitches`, `drones`, `lastStep`.
- Public page: title "Chromatic Tuner and Tuning Drone", search title "Chromatic Tuner and Drone"; its text
  carries the drone's (986 characters), and the drone's 6 search words moved.
- The tuner offer (`sandbox/tuner-offer.ts`) no longer lists `intonation-drone` as tuning practice: the
  Tuner is a press away in the Drone. The after-deploy check opens both modes.
- The AI builder: Intonation Drone is a curated example, now a `RETIRED_EXAMPLES` entry; the Chromatic
  Tuner's one-tool version is kept too, since the lean prompt and the picked arm (`pickedExamplesFor`, which
  now uses `exampleCandidates` like the others) choose among all templates. The prompt and the lean
  candidates are the same as on `main` (684,812 characters; 29 candidates, 1,220,911 characters).
- **One fix came with it.** Stop, or Measure my notes turned off, while the microphone was still opening
  (on a phone, while it asks) left it on once it opened. The Drone now closes it again (a swap in the spec).
- **Not fixed, for the orchestrator:** `friction-intonation`'s "one Start runs the microphone and the drone
  together" fails when another test ran just before it in the same browser (and fails or passes on `main`
  too). A log of the run: the Drone calls `lab.mic.stop()` while the microphone is on, but the SDK's stop
  awaits the app's `input.stop` answer, which never comes right after a start, so `active` stays true and
  the app keeps listening. That is in the app's microphone handling (`sandbox/controller.ts` input
  requests) or `packages/sdk/src/input/mic.ts`, outside this round. Alone it passes (4 of 4).
- `scripts/sound-review.test.ts` reads the Drone's sound picker from `chromatic-tuner.html` now.
  `scripts/sound-review/clips.ts` (the sound fixes session's) still names `intonation-drone.html` in a
  comment.
- **Merge specs and later hand fixes:** rebuilding Play It as Written from `play_as_written.py` gives its
  version 5, without the settings layout fix of 12 December (version 6), which was made in the merged file.
  Don't re-run a round 2 spec without carrying such fixes into it.
- Nothing lost: every control of Intonation Drone (Note, Octave, Add, the orb and Start drone, Long tone,
  the long-tone timer, Measure my notes and its map, the Drone switch, Tuning, Move through the keys, Change
  note every, Instrument, Note names, sound and volume) is the same markup in the Drone. Tests moved:
  `friction-intonation`, `competitor-templates`, `ux-decisions`; `mic-audio-session.test.ts` lists Tuner and
  Drone. New in `merge-round-3.spec.ts`: both one press away, leaving the Drone while it plays stops it,
  it opens on the Tuner whichever was last, the old address opens the Drone, carried settings, and the
  tuner popup in Trade Fours opens the Tuner; `phone-fit` checks the Drone.
