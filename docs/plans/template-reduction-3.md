# Template reduction, round 3 (12 December 2026)

Status: **built, for the orchestrator to review, merge and deploy** on `claude/template-reduction-3` (worktree `.claude/worktrees/template-reduction-3`),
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
- [x] Task 3: chord shapes in Chord Play-Along
- [x] Task 4: retire Spaced-Repetition Theory Quiz
- [x] Task 5: pictures, docs, full checks, handoff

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

### Task 3: chord shapes in Chord Play-Along (done)

- Not a side-by-side merge: an option of Chord Play-Along (version 5), as the review proposed. Under
  Advanced, a "Chord shapes" group: **Show the chord shapes on** Nothing · Guitar · Ukulele · Keyboard
  (setting `shapes`, default off) and **Smooth voice leading** (`smooth`, default on). 18 settings.
- When on, a card under the bars (so Play stays on the first screen) shows Chord Voicing Lab's shape view:
  the chord's name and position, ◀ and ▶ for other shapes ("2 of 7"), Hear it, the neck or keys, the
  chord spelled out (screen readers only on a phone), one card per chord with its shape and notes, and the
  voices' total movement. The chords are the chart's, in the key being played: through the keys, the
  shapes are made again in each key. Smooth voice leading runs over the chart's changes, each chord taking
  the shape it gets where it first comes. A shape chosen with the arrows stays for that chord until the
  instrument or the voice leading changes. While the band plays, the shape shown and the tinted card are
  the chord sounding (the same per-bar hook as the scale).
- Voicing Lab's code is carried over with its ids renamed (`shape-*`; Chord Play-Along already had a
  `#next`), its CSS under `#shape-card`. Chord Play-Along is 67,500 bytes (was 50,100).
- `RETIRED_PRESETS`: `chord-voicing-lab` `{ shapes: "guitar", progression: "Dm7 G7 Cmaj7 A7", bpm: 80 }`
  (its old defaults; a routine's own values win), `RETIRED_KEYS` `{ instrument: "shapes" }`. Its old
  address opens Chord Play-Along that way.
- **What changed, small:** Voicing Lab's own playback (the shape strummed once a bar over a click) is the
  band now; Hear it and a tap on a card still play the shape. Voicing Lab saved only its last progression,
  instrument and tempo (no scores); those don't come across.
- The AI builder: Chord Play-Along is a curated example, so its version before this change is kept in
  `packages/generator/examples/` (the curated prompt doesn't grow); Voicing Lab's one-tool version is a
  `RETIRED_EXAMPLES` entry for the lean prompt's candidates (`lab.voicings` requests). Prompt and candidates
  are the same as on `main`.
- Public page: Chord Play-Along's description, "trains", example and search details now carry Voicing
  Lab's (950 characters); its 4 search words moved.
- Nothing lost: every control of Chord Voicing Lab (progression, instrument, smooth voice leading, the
  cards, ◀ ▶, Hear it, the neck or keys, the spelled shape, the movement line, tempo) is in Chord
  Play-Along. Tests moved: `templates.spec` (voices smoothly, spells the shape), `friction-chords` (the
  first screen with the shapes on, and on a phone; the shape follows the band). New in
  `merge-round-3.spec.ts`: off by default and on from Advanced, an arrow's shape kept while the band plays,
  the old address, the shapes following the key through the keys; `routines.test.ts`.

### Task 4: Spaced-Repetition Theory Quiz retired (done)

- Retired into Key Signatures (`RETIRED_TEMPLATES`: `spaced-repetition-quiz` → `key-signature-reader`, no
  preset): a routine drill or link that names the quiz opens Key Signatures, whose deck was the quiz's
  default. Its page `/practice/music-theory-flashcards` and `/templates/…` addresses redirect there.
- **Lost, as agreed:** the quiz's four decks as a Library tool, its scale-degree deck (nowhere else), and
  its day-by-day schedule. Its saved cards stay in storage (`lab.carried` offers them to Key Signatures,
  which doesn't use them).
- It stays an AI builder example: a curated one, so it is a `RETIRED_EXAMPLES` entry with its copy in
  `packages/generator/examples/` (the only example of `lab.spaced`); the archive has it too. The bench's
  `p-spaced-random` repair starts from that copy (`fixtureBases` in `scripts/bench-plan.ts` finds a
  retired example's copy).
- Tests kept, run against the kept copy in the workshop (`runTool`), since the builder still shows it:
  `templates.spec`'s FSRS schedule, `friction-reading`'s two flashcard tests (the first screen's "in the
  window" check is dropped: the workshop puts the code above it). `theory-hints` no longer lists it (no
  page to open). `review.test.ts`'s stand-in "other tool" is Staff Writer.

### Task 5: finish

- Pictures: not re-shot. Each picture is its tool's own area with a headline (`scripts/template-images.ts`),
  and the surviving tools open as before (Loop a Passage on the video, Tuner and Drone on the tuner, Chord
  Play-Along with the shapes off), so `chromatic-tuner`, `loop-tiktok-instagram-video` and
  `chord-progression-play-along` still show what a visitor sees. The four retired tools' pictures and
  thumbnails left with them (`retire.py`).
- Docs: `templates/README.md` rows, `docs/README.md`, the repository map, the professional tool plan's daily
  five, the tool ideas' first paragraph, round 1's Task 11 and the chord chart plan point at the new homes.
  History, the rollback log and Bryan's iPhone checklists for build 34 (which still has the old tools) keep
  the old names.
- Checks (12 December, on `6690ebd6`'s parent, then the fixes): typecheck and lint clean; `npx vitest run
  --maxWorkers=4` 2,618 passed; the Worker's vitest 286 passed; `npx playwright test --workers=2` 811 passed,
  5 skipped, 10 failed. Six of the ten were tests still opening the quiz's or the drone's old pages, and one
  was My recording's speed trainer test pressing Play while Advanced opened (2 of 4 alone; 4 of 4 on `main`);
  all seven fixed in `6690ebd6`, and those four spec files then passed in full. The other three pass alone:
  `friction-rhythm` "offers to measure the microphone's timing", `notation` "<lab-tab> wraps bars", and
  `friction-intonation` "one Start runs the microphone and the drone together" (the SDK/app microphone stop
  race under Task 2; flaky on `main` too). In the reruns, `templates.spec` "the live chord checker" (Chord-
  Change Minute, untouched here) failed 1 of 4 alone at a click right after its frame grows; 3 of 3 on
  `main`. Not changed.
- AI builder, measured against `main`: the curated prompt is 684,812 characters on both, and the lean prompt
  chooses from the same 29 files (1,220,911 characters). `npm run bench -- --dry` builds all 24 calls, $0.00.
- Deploy: the app and the Worker (templates, `packages/generator`, its examples). No change to
  `packages/sdk`, `packages/protocol`, `apps/sandbox`, `apps/worker` code or `firestore.rules`, so no sandbox
  or rules deploy. The iPhone app picks the templates up in its next TestFlight build (no Swift change).
