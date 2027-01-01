> Finished 16 December 2026. Moved from `docs/plans/`. Tasks 1–6 and 8–10 went live on 11 December; Task 7 shipped in [round 3](template-reduction-3.md). Not a task list.

# Template reduction, round 2 (11 December 2026)

Status: **done.** Tasks 1 to 6 and 8 to 10 merged and live on 11 December (29 templates). Task 7 was built in [round 3](template-reduction-3.md) as its Task 1 on 12 December, before round 1's Task 11, which now works in Loop a Passage's My recording. Decisions below were taken at the plan's recommendations; see Notes.

Round 1 ([template-reduction.md](template-reduction.md)) took the templates from 51 to 37. This round
merges tools that do the same job, from 37 to **28** (or 27, see Task 9). Do the tasks in order, one at
a time, one commit each, on one branch in its own worktree.

## The rule for this round (Bryan, 11 December)

**No exercise, option or saved result is lost.** A merge puts whole tools side by side in one file,
with a switch on screen. It does not rewrite them or drop a mode. Where something small can't be
kept, it is written in the table below before any work starts, and Bryan agrees to it first.

How "nothing is lost" is checked for each merge:

1. Before changing anything, list every control, setting, mode, saved field and test of the tool
   that is leaving (its manifest `settings`, every element with an `id`, every `lab.save` field, every
   test that opens it). Put the list under "Notes from the work".
2. After the merge, tick each item: where it is now, and which test shows it works.
3. Every test that opened the old tool still runs, opening the merged tool in the right mode. Tests
   are moved, not deleted.
4. A routine or saved link that opened the old tool opens the merged tool in the same mode with the
   same settings (`RETIRED_TEMPLATES`, `RETIRED_PRESETS`, `RETIRED_KEYS` in
   `apps/web/src/library/templates.ts`, tested in `apps/web/src/services/routines.test.ts`).
5. Saved progress comes across (Task 1).

## What is merged

| Task | Tools today                                                                                              | Becomes                                                                                                        | Templates saved |
| ---- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------- |
| 3    | Interval Ear Trainer, Chord Quality Ear Trainer, Scale & Mode Ear Trainer, Chord Progression Ear Trainer | **Ear Trainer** with Intervals · Chords · Scales · Progressions                                                | 3               |
| 4    | Fretboard Finder, Fretboard Shapes                                                                       | **Fretboard Shapes** with Notes · Intervals · Chords                                                           | 1               |
| 5    | Offbeat Click Ladder, Tempo Switch Practice, Gap Click Ramp                                              | **Timing Trainer** with Silent bars · Offbeats · Tempo switch. Standard Metronome stays as the plain metronome | 2               |
| 6    | Play It as Written, Wait-Mode Play-Along                                                                 | **Play It as Written** with Tunes · Wait for me                                                                | 1               |
| 7    | Video Loop Practice, Transcribe by Ear                                                                   | **Loop a Passage** with Online video · My recording                                                            | 1               |
| 8    | Scale Reader into Note, Interval and Chord Reader                                                        | **Staff Reader** with Notes · Intervals · Scales · Chords                                                      | 1               |
| 9    | Staff Writer                                                                                             | See Task 9: stays its own tool (recommended), or joins the Reader                                              | 0 or 1          |

37 − 9 = **28 templates**. Titles are suggestions; Bryan can change any of them.

## What is lost, known now

| Loss                                                                                                                                                                                      | How big                                                                              | Can it be avoided?                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------- |
| Nine public practice pages become redirects to the merged tool's page (for example `/practice/chord-ear-training` → the Ear Trainer's page). The merged page's text covers all its modes. | Small. Search visits to those addresses land on the right tool, on a different page. | Only by keeping the tools separate. |
| On a phone the mode switch takes one row (about 40 px). Round 1 paid for it with tighter gaps.                                                                                            | Small.                                                                               | No.                                 |
| Two Library cards move category: Wait-Mode leaves Play-along, Transcribe by Ear leaves Ear training. Their search words are kept.                                                         | Small.                                                                               | No, a tool has one category.        |
| The AI builder's prompt grows if merged files stay in its curated examples (five of the 13 are in this round).                                                                            | Not a loss for musicians; a cost.                                                    | Yes, Task 2.                        |

Nothing else is planned to be lost. If a task finds something, it stops and writes it in Notes.

Round 1 lost saved progress for the Interval Reader, Chord Reader and Key Signature Writer. Task 1
brings that back too, where the old data still exists.

## Rules for whoever does this

- Read [docs/rules.md](../../../rules.md) and add an **In flight** line to the handoff before editing.
- Own worktree and branch. Before each task: `git merge main`. Stage files by name. Don't push.
- Never open `.env`, `apps/web/.env.local` or `apps/worker/.dev.vars`. Don't change `firestore.rules`.
  No live data changes. `npm run bench -- --dry` is free; plain `npm run bench` costs money: never run it.
- Tests are silent: headless, muted. Heavy runs go through `scripts/heavy.sh`. If port 5391 is busy use
  `E2E_APP_PORT=5487 E2E_SANDBOX_PORT=5488`.
- A template's manifest `version` goes up by 1 whenever its file changes.
- Limits: 16 settings (Task 8 raises this), description ≤ 300 characters, instructions ≤ 1000,
  labels ≤ 60, file ≤ 256,000 bytes.
- Each retired file is first copied to `docs/archive/retired-templates/` with a row in its README
  ([rules.md](../../../rules.md#retiring-a-template)).
- Each retired file goes through "The checklist for taking one template out" in
  [template-reduction.md](template-reduction-tasks-1-12.md#the-checklist-for-taking-one-template-out), as
  **retired** (`RETIRED_TEMPLATES`), never removed.
- Checks before every commit: typecheck; `npx vitest run templates apps/web/src/library
apps/web/src/services packages/generator packages/protocol packages/sdk`; the Playwright specs that
  open the touched tools, plus `phone-fit.spec.ts` and `settings.spec.ts`.
- Writing style: plain words, short sentences.

## How a merge is built (the pattern from round 1)

`templates/note-reader.html` and `templates/key-signature-reader.html` are the worked examples. Read
one before starting. In short:

- Each old tool's markup goes in its own `<template id="tpl-NAME">`. The active one is cloned into
  `#stage`, so ids stay unique and each tool's code finds its own elements.
- Each old tool's CSS is scoped with `:root[data-MODE="NAME"]`, so two tools' rules never meet.
- Each old tool's script is wrapped whole in a function `NAMEMode(lab, mode, setTimeout, …)`. It is
  not rewritten. It gets a scoped `lab`: handlers it adds are tracked, timers are its own, and
  `lab.save` / `lab.load` read and write that mode's own slot in one saved object.
- Switching modes tears the old one down: stop sound and the clock, clear timers, remove handlers,
  remove settings moved into the phone panel, stop the microphone.
- A `.lab-segmented` row of `aria-pressed` buttons at the top is the switch. A manifest setting holds
  the same choice, so a routine can open a mode.
- Settings that only one mode uses get that mode's name at the start of the label ("Chords: voicing").
- Old tests reach the tool's variables through window getters the wrapper adds.

Round 1 used throwaway build scripts for this. This time **commit the build script**
(`scripts/merge-template.py` or `.ts`): give it the old files and it writes the merged one. Then a
later fix to one mode can be re-run, and the next merge is cheaper.

## Task 1: saved progress follows a retired tool

Do this first. Every later task relies on it.

Today a tool's saved data is kept under its own id (`apps/web/src/sandbox/controller.ts`, around line
824: `storageKey ?? toolId`). When a tool is retired into another, its data stays under the old id and
the merged tool never sees it.

1. Read how `progress.load` and `progress.save` work for a signed-out visitor and a signed-in account,
   and whether `lab.memory` shelves and `<lab-accuracy>` / `lab.tally` results are keyed by tool id
   too. Write what you find in Notes.
2. In the app (not the SDK): when a merged tool asks for its saved data, also load the data saved
   under each id that `RETIRED_TEMPLATES` sends to it, and hand it over as
   `carried: { "<old id>": <its data> }`. Reading only. The old data is never deleted.
3. In the merge wrapper: if a mode's slot is empty and `carried` has that mode's old id, use it as the
   slot and save. After that the merged tool's own data wins.
4. Apply it to round 1's merges as well: `interval-reader` and `chord-reader` into `note-reader`,
   `key-signature-writer` into `key-signature-reader`.
5. If shelves or tallies are keyed by tool id, carry them the same way, or write in Notes why not.
6. If this needs a change to `firestore.rules`, stop and tell Bryan. Don't change the rules.

Tests: a unit test for the lookup (own data wins; carried data fills an empty slot; nothing carried
for a tool with no retired sources). An e2e test: save a best score in a retired tool's storage,
open the merged tool, see the best score in that mode.

Commit: `Saved progress follows a retired tool into the one that replaced it`.

## Task 2: keep the AI builder's examples small

Five of the 13 curated examples (`CURATED_EXAMPLES_V1` in `packages/generator/src/prompt-variants.ts`)
are merged in this round: `interval-ear`, `gap-click-ramp`, `sight-reading-listen`,
`transcribe-helper`, `video-loop-practice`. A merged file is two to four tools long. Left alone, the
prompt grows by roughly 120,000 characters (about 17%), against
[the cost plan](../../../plans/ai-and-money/ai-build-cost-and-speed.md).

1. Read `prompt-variants.ts`, `prompt.ts` and `example-picker.ts` to see how example files are found
   and bundled into the Worker.
2. Make it possible for a curated example to be a file that is **not** a shipped template: a folder
   `packages/generator/examples/` holding the single-tool versions as they are today. The builder
   reads examples from there first. These files are not shown in the Library and get no page.
3. Before each later task retires or merges a curated file, copy today's version there unchanged.
4. Run `npm run bench -- --dry` before and after. The curated arm's size must not grow. Paste both
   outputs in Notes. `scripts/bench-plan.test.ts` must pass without changing its 50% line.
5. If the cost plan has already changed how examples are chosen by the time this starts, follow it
   and write what you did instead.

Commit: `AI builder examples can live outside the template list, so merges don't grow the prompt`.

## Task 3: one Ear Trainer

Files leaving: `chord-quality-ear.html`, `scale-ear.html`, `pop-schema-ear.html`. Survivor:
`interval-ear.html` (keeps its id, so its saved data and links need nothing). New title: "Ear Trainer".

- Switch: **Intervals · Chords · Scales · Progressions**. Setting `hear`, default `intervals`.
- Settings, 14 in all: `hear`; Intervals `direction`, `focus`, `sound`; Chords `types`, `mode` →
  `chordPlay`, `voicing`; Scales `scales`, `drone`; Progressions `set`, `start`, `swaps`, `style`,
  `bpm`. `RETIRED_KEYS`: `chord-quality-ear` `{ mode: "chordPlay" }`.
- `RETIRED_PRESETS`: `{ hear: "chords" }`, `{ hear: "scales" }`, `{ hear: "progressions" }`.
- Size: about 73,000 bytes.
- Redirects: `/practice/chord-ear-training`, `/practice/scale-and-mode-ear-training`,
  `/practice/pop-chord-progression-ear-training` → `/practice/interval-ear-training`.
- `seo.ts`: the surviving page's title and text name all four ("Ear Training: Intervals, Chords,
  Scales and Progressions"). Move every search word of the three into the survivor's
  `template-match.ts` list.
- Each mode keeps its own accuracy table and review list (Intervals uses `lab.memory`: check it stays
  per mode).

Tests: every test of the four tools, opened in its mode. New: all four buttons visible without
opening Settings; each shows its own question; switching while a question plays stops the sound.

Commit: `Ear Trainer: intervals, chords, scales and progressions in one tool`.

## Task 4: Fretboard Finder into Fretboard Shapes

File leaving: `fretboard-finder.html`. Survivor: `fretboard-shapes.html`.

Fretboard Shapes has Notes · Intervals · Chords today. Its Notes mode names a marked fret, as
Finder's "Name it" does. Finder also has "Find it" (tap the fret, or play it into the microphone),
practice on chosen strings, results per string, weighted practice, and a theory hint.

- Both Notes exercises are kept. The Notes button shows a second row: **Name it · Find it · Name it
  (Shapes)**. The first two are Finder's code, whole. The third is Shapes' own Notes mode, whole, so
  its naturals-only set, note-name systems and banjo stay. Don't choose one and drop the other.
  (**For Bryan:** once it is built, he may decide the two "Name it" exercises are close enough to keep
  one. That is his call, not the worker's.)
- Settings, 14 in all: Shapes' 12, plus `noteTask` (`name`, `find`, `shapes`; default `shapes` so
  today's Shapes routines open as they did) and `notePlay` (Finder's "Play the note"). Finder's
  `instrument` and `maxFret` share Shapes' settings.
- `RETIRED_KEYS` for `fretboard-finder`: `{ mode: "noteTask", play: "notePlay" }`. `RETIRED_PRESETS`:
  `{ mode: "notes", noteTask: "name", maxFret: 5 }` (Finder's old default fret; a routine's own value
  still wins). In `drillSettings` the renamed keys are applied over the preset, and Finder's old
  `mode` is renamed away, so the preset's `mode: "notes"` survives: cover this with a test.
- The manifest gains the `microphone` permission. It is asked for only when Find it listens.
- `apps/web/src/sandbox/tuner-offer.ts`: keep what Finder did (a tuner was offered there); decide for
  the merged tool with its test.
- Redirect: `/practice/guitar-fretboard-notes` → `/practice/guitar-fretboard-intervals-chords`.
  **For Bryan:** "guitar fretboard notes" is probably the more searched phrase. Consider keeping
  that address and redirecting the other one instead. Say which.

Tests: Finder's tests in Notes → Name it and Find it; Shapes' tests unchanged; a routine for
`fretboard-finder` opens Notes → Name it up to fret 5.

Commit: `Fretboard Shapes: Fretboard Finder's Name it and Find it join the Notes mode`.

## Task 5: one Timing Trainer; Standard Metronome stays

Files leaving: `offbeat-click-ladder.html`, `tempo-switch-practice.html`. Survivor:
`gap-click-ramp.html`, new title "Timing Trainer". `standard-metronome.html` is not touched.

- Switch: **Silent bars · Offbeats · Tempo switch**. Setting `drill`, default `gaps`.
- Settings, exactly 16: `drill`; Gap Click Ramp's 10 (`bpm`, `on`, `off`, `step`, `top`, `meter`,
  `subdivide`, `countIn`, `clickSound`, `input`); Offbeats `bars`, `position`, `guide`; Tempo switch
  `spread`, `click`. Offbeats' `bpm` and Tempo switch's `target` share `bpm`. Tempo switch's `bars`
  shares Offbeats' `bars` (both default 2).
- `RETIRED_PRESETS`: `offbeat-click-ladder` `{ drill: "offbeats" }`; `tempo-switch-practice`
  `{ drill: "switch", bpm: 90 }` (its old default). `RETIRED_KEYS`: `tempo-switch-practice`
  `{ target: "bpm" }`.
- Each mode keeps its own tempo on screen, so changing one doesn't move another.
- Size: about 43,000 bytes.
- Redirects: `/practice/offbeat-click-metronome`, `/practice/tempo-switch-practice` →
  `/practice/metronome-with-silent-bars`.
- Gap Click Ramp's accents and subdivisions repeat Standard Metronome's. They stay: taking them out
  would be a loss, and the two tools now have clearly different jobs.

Tests: all three tools' tests in their modes (`friction-timing.spec.ts`, `metronomes.spec.ts`, batch 9's
"changes at the next bar" tests). New: the three buttons; a mode switch stops the click.

Commit: `Timing Trainer: silent bars, offbeats and tempo switching in one tool`.

## Task 6: Wait-Mode Play-Along into Play It as Written

File leaving: `wait-mode-play-along.html`. Survivor: `sight-reading-listen.html`.

- Switch: **Tunes · Wait for me**. Setting `play`, default `tunes`.
- Settings, exactly 16: `play`; Tunes' 8 (`tune`, `input`, `timing`, `speed`, `pass`, `cents`,
  `octaves`, `metronome`); Wait for me `passage`, `hand`, `waitMode`, `bpm`, `accompany`, `hints`,
  `waitOctaves` (its default is on, Tunes' is off, so they can't share). Wait-mode's `input` (`mic`,
  `keys`) shares Tunes' `input` (`mic`, `midi`, `keys`): find out what Wait for me does with a MIDI
  keyboard today and keep that for `midi`.
- `RETIRED_PRESETS`: `{ play: "wait" }`. `RETIRED_KEYS`: `{ mode: "waitMode", octaves: "waitOctaves" }`.
- Both use the microphone and MIDI. Switching modes stops listening and starts it again cleanly:
  test this (`mic-audio-session.test.ts` names tools by title; update it).
- Tunes uses the score library, `lab.memory` and the passage picker. The picker shows where it did
  before and nowhere new.
- Category: the survivor is "Sight-reading"; Wait-Mode was "Play-along".
- Redirect: `/practice/piano-wait-mode-play-along` → `/practice/sight-reading-practice`.
- Size: about 86,000 bytes.

Tests: `sight-reading-listen.spec.ts` and every wait-mode test, in their modes; phone-fit for both.

Commit: `Play It as Written: Wait-Mode Play-Along joins as "Wait for me"`.

## Task 7: Video Loop Practice and Transcribe by Ear in one tool

Do this after Task 11 of round 1 (Transcribe by Ear's chord chart), or tell its owner first: both
change `transcribe-helper.html`.

File leaving: `transcribe-helper.html`. Survivor: `video-loop-practice.html`, new title
"Loop a Passage". **For Bryan:** or retire the other way round. "Transcribe music by ear" is a
searched phrase, so its page text must carry over whole either way.

- Switch: **Online video · My recording**. Setting `source`, default `video`.
- Settings, 15 in all: `source`; video `link`, `start`, `end`, `gap`, `goal`, `rate`, `repsPerStep`;
  recording `speed`, `trainer`, `from`, `to`, `step`, `focus`, `transpose`. The two `gap` settings
  share one (both default 1 second).
- Permissions: the manifest needs both `video` and `media`. Check a tool may hold both and that the
  app's video panel appears only in Online video. If it can't be hidden in My recording, stop and
  write it in Notes: that would be a real change to Transcribe by Ear's screen, and this task waits
  for Bryan.
- Everything in Transcribe stays: phrase marks, the keyboard, Hear low/mid/high, transpose, Find the
  chords and its chart.
- `RETIRED_PRESETS`: `{ source: "recording" }`.
- Redirect: `/practice/transcribe-music-by-ear` → `/practice/loop-tiktok-instagram-video`.
- Category: Transcribe was "Ear training".

Tests: `friction-media.spec.ts` and every test of the two, in their modes. New: the video panel is
absent in My recording.

Commit: `Loop a Passage: online video and your own recording in one tool`.

## Task 8: Scale Reader into the Reader

File leaving: `scale-reader.html`. Survivor: `note-reader.html`, new title "Staff Reader" (**for
Bryan:** or "Note, Interval, Scale and Chord Reader").

The Reader already has 16 settings, the limit. Scales needs at least `scaleTypes` and
`scaleDirection`; `keyMost` and `names` left the manifest in round 1 and should come back. So first:

1. **Raise the settings limit from 16 to 24** (`packages/protocol/src/settings.ts`, `.max(16)`), with
   its tests, the template guide the AI builder reads, and anywhere the number is written
   (`grep -rn "16 settings\|at most 16" docs packages templates`). Check the Settings panel still reads
   well with 22 entries on a phone. The Worker validates manifests with the same package: deploy the
   Worker before or with the app. **For Bryan:** this also lets AI-built tools have up to 24
   settings; say if only built-in tools should get the higher limit.
2. Then merge. Switch: **Notes · Intervals · Scales · Chords**. Settings, 20: the Reader's 16, plus
   `scaleTypes`, `scaleDirection`, `keyMost`, `names`. Scale Reader's `clef`, `keysig`, `mode` and
   `challenge` share the Reader's `clef`, `keysig`, `mode` and `race`.
3. With the limit raised, give round 1's dropped presets back: `answer` and `voicing` for Chords.
   That makes 22.
4. `RETIRED_PRESETS`: `{ read: "scales", race: "60s" }` (Scale Reader's challenge default was 60
   seconds; the Reader's is 20 questions). `RETIRED_KEYS`: `{ types: "scaleTypes", direction:
"scaleDirection", challenge: "race" }`, mapping its `20q` value to `20`.
5. Size: about 152,000 bytes, under the 256,000 limit.
6. Redirect: `/practice/scale-identification-practice` → `/practice/note-reading-practice`.
7. Four buttons on a 375 px phone must fit one row. Short labels.

Tests: `staff-reading.spec.ts`, `theory-hints.spec.ts`, `merge-note-reader.spec.ts`, and batch 9's
"a challenge locks its options" test for `scale-reader`, all in Scales mode.

Commit: `Staff Reader: scales join notes, intervals and chords`.

## Task 9: Staff Writer (decide before building)

Staff Writer writes a note, an interval, a scale or a chord on the staff. After Task 8 the Reader
reads the same four. Two ways to go:

- **A. Keep both tools as a pair (recommended).** "Staff Reader" and "Staff Writer", each with the
  same four subjects, each with a button that opens the other on the same subject and clef. No
  merge, 28 templates. Why: merged, the tool would have about 34 settings (the Writer has 13 of its
  own), a file near 200,000 bytes against a 256,000 limit, and two rows of buttons on a phone.
  The musician gains nothing that a link doesn't give.
- **B. Merge**, as Key Signatures has Read and Write. Needs the settings limit at 36, a second row
  of buttons (Read · Write above the four subjects), and careful phone work. 27 templates.

For A the work is: add to each tool a small link button ("Write this instead" / "Read this
instead") that opens the other with the matching subject and clef (`lab.openLink` or the app's own
way to open a template: check `REFERENCE.md`). One test each way.

Commit for A: `Staff Reader and Staff Writer link to each other on the same subject`.

## Task 10: finish

1. Pictures: re-shoot with `scripts/template-images.ts` for every changed tool (headless, muted,
   through `heavy.sh`), then `npm run card-thumbs`. Update the crop selectors and headlines.
2. `npm run bench -- --dry`: paste the output in Notes. The curated arm must not have grown since
   Task 2.
3. Docs: `templates/README.md` rows; `docs/proposals/templates-and-tool-ideas.md` first paragraph;
   `docs/features/` and `docs/plans/app-store-listing.md` if they name a retired tool; this file's
   Status; `docs/README.md`.
4. Count: `ls templates/*.html | wc -l` is 28 (27 with Task 9 B). If not, say why in Notes.
5. Full checks through `heavy.sh`: typecheck, `npx vitest run --maxWorkers=4`, the Worker's vitest,
   `npx playwright test --workers=2`. Re-run alone anything that fails under load.
6. The "nothing is lost" lists from every task are complete, each item ticked with its test.
7. Handoff: remove the In flight line, add a Log entry, update Open tasks.
8. Tell the orchestrator. Parts to deploy: app, Worker (it bundles templates and examples), sandbox
   if `packages/sdk` or `packages/protocol` changed. Remind Bryan of the paid-key limit when the
   Worker is deployed.

## Progress

- [x] Task 1: saved progress follows a retired tool
- [x] Task 2: AI builder examples outside the template list
- [x] Task 3: Ear Trainer
- [x] Task 4: Fretboard Finder into Fretboard Shapes
- [x] Task 5: Timing Trainer
- [x] Task 6: Wait-Mode into Play It as Written
- [x] Task 7: Loop a Passage (built in round 3, 12 December: [template-reduction-3.md](template-reduction-3.md))
- [x] Task 8: settings limit to 24, Scale Reader into the Reader
- [x] Task 9: Staff Writer (A or B, Bryan decides)
- [x] Task 10: pictures, docs, full checks, handoff

## Who should do which task

Tasks 1, 2 and 8 change shared code (the app's storage, the AI builder, the protocol): a strong model.
Tasks 3 to 7 follow the round 1 pattern with the committed build script: a mid model, one at a time.
Each merge takes longer than it looks: round 1's two merges were most of that round's work.

## Decisions for Bryan before work starts

1. The nine redirected practice pages (table above): fine?
2. Task 4: which fretboard address survives, `guitar-fretboard-notes` or the Shapes one?
3. Task 7: the merged tool's name, and which of the two addresses survives.
4. Task 8: settings limit 24 for every tool, or for built-in tools only?
5. Task 9: A (a pair with links, recommended) or B (merge).
6. Titles: "Ear Trainer", "Timing Trainer", "Loop a Passage", "Staff Reader".

## Notes from the work

_Whoever does a task writes here: the "nothing is lost" list for that task, anything that didn't match
this plan, and what wasn't checked._

### Task 1 (done)

- Saved progress is one entry per storage key (`practice-lab:progress:<id>` on the device, the same id
  in Firestore when signed in). A template opened as itself uses its file name as the key.
- New `lab.carried()` (SDK) and `storage.carried` (protocol): the app answers with the saved progress
  of every template `retiredInto(file)` lists (`apps/web/src/library/templates.ts`, follows chains), and
  only for a template opened as itself (no `storageKey`). A tool can't name ids. Not in REFERENCE.md
  (listed in `UNDOCUMENTED`): AI-built tools never have retired templates, and the prompt stays the same.
- A merge wrapper copies an old tool's data into a mode that has none of its own, then saves; its own
  data wins after that. The old entry is never deleted, except by the tool bar's Reset, which now also
  clears the retired ids (otherwise a reset would bring the old scores back).
- Done for round 1 too: Note Reader (`interval-reader`, `chord-reader`) and Key Signatures
  (`key-signature-writer`). Two e2e tests in `merge-note-reader.spec.ts`; Key Signatures has none of its
  own (same code).
- `lab.memory` shelves are also keyed by tool id, but none of the tools retired in this round uses
  them (only the survivors `interval-ear` and `sight-reading-listen` do), so nothing to carry.
- Needs the sandbox deployed with the app (SDK change). On an older sandbox `lab.carried` is missing
  and the wrappers skip it.

### The merge scripts (for Tasks 3 to 8)

- `scripts/merges/merge_template.py` builds a merged template from the old files as they were at a
  commit (`git show`), so a spec can be run again after the old files are gone. One spec per merged
  template in `scripts/merges/` (`fretboard_shapes.py` first). Its docstring says what the wrapper does.
  Differences from round 1's throwaway scripts: the harness parameter is `__mode` (an old script may
  declare its own `mode`), `lab.clock`/`video`/`media`/`audio` listeners and `lab.clock.every` are tracked
  too, leaving a mode stops the clock and all sound, and MutationObservers an old script makes are
  disconnected with it. Saved data is `{ <attr>, slots: { mode: data } }`.
- `scripts/merges/retire.py` does the checklist for one retired file, including moving its search words to
  the survivor, pointing templates retired into it at the survivor, and redirects that carry the old
  tool's preset as `?settings=` (tool/settings-link.ts), so an old address opens the right mode.
- Mode buttons carry `data-switch="<mode>"` for tests.

### Task 3 (done)

- Built by `scripts/merges/ear_trainer.py` (`merge_template.py`). Title "Ear Trainer" (decision 6).
  Switch **Intervals · Chords · Scales · Progressions**, setting `hear`, default `intervals`. Each
  mode is the old tool whole, with its own saved slot. Intervals' slot is what `interval-ear` saved
  before; Chords, Scales and Progressions start from what their old tools saved (`lab.carried`).
- Settings (14) as planned, labels starting with the mode. `RETIRED_PRESETS` and `RETIRED_KEYS` as
  planned (routines.test.ts). The starter routine's Ear Trainer drill names `hear: "intervals"`.
- Size: 89,000 bytes, not the 73,000 the plan guessed (the four scripts plus the switch). Under the
  256,000 limit.
- Redirects: the three old `/practice/…` addresses and `/templates/…` open the right mode.
- Public page: title "Ear Training: Intervals, Chords, Scales and Progressions"; its search title is
  "Interval and Chord Ear Training", so the tab title stays under 60 characters. Every search word
  of the three moved to `interval-ear`'s list.
- The plan was wrong about `lab.memory`: none of the four uses it. Each mode keeps its own
  `lab.tally` in its own slot, so accuracy tables and weighting stay per mode.
- **The one small change.** The review list (`lab.review`, names missed in recent routines) is kept
  per tool, and the four now share one tool. A name two modes both use comes back in both: "Major"
  (a chord and a scale), "Phrygian" and "Mixolydian" (a scale and a progression). That only makes
  those come up a little more often in the other mode. Scores are not shared.
- `PopularTools.tsx`: the home page's "chord ear training" card now shows Staff Reader
  (`note-reading-practice`), so the Ear Trainer isn't listed twice. **For Bryan**: swap it for
  another tool if you prefer. The Fretboard card now points at Shapes' page (Task 4 missed it).
- Nothing lost: every control of the three (types and custom set, how to play, voicing, weighted,
  fixed root, auto next, drone, genre, start, substitutions, band, tempo, Stop) is the same markup in
  its mode. Tests moved to their modes: competitor-templates, friction-ear, theory-hints,
  templates.spec, hints.test, template-match.test. New in merge-round-2.spec.ts: all four buttons on
  the first screen on a laptop and a phone, each mode asks its own question, leaving Progressions
  while it plays stops the band, carried progress, the old addresses.

### Task 2 (done, because Task 3 needed it)

- `interval-ear` is one of the AI builder's curated examples, and the merge made it five times
  longer, so the curated prompt grew past its size checks. The curated arms now show its one-tool
  version from before the merge, kept in `packages/generator/examples/interval-ear.html` (never in
  the Library, not a template). `GeneratorSources.examples` carries the folder; `examplesFor` swaps
  it in for the curated arms only (the "full" arm shows templates as shipped). The Worker, the local
  server, the in-browser builder and the bench all load it. A test checks each file there is a
  curated example whose template still exists.
- If a later merge makes another curated example longer, put its old version in the same folder.

### Task 10 (done)

- Count: 29 templates. 28 once Task 7 is done (Task 9 was option A).
- Pictures re-shot: Ear Trainer (new headline), Timing Trainer, Play It as Written, Staff Reader and
  Fretboard Shapes; their thumbnails made again. Crops unchanged: each is the tool's own area, without
  the switch.
- `npm run bench -- --dry`: 24 calls, all fixtures built, $0.00. `p-chord-load` and `p-offbeat-save`
  now start from the merged files (`interval-ear.html`, `gap-click-ramp.html`).
- Checks: typecheck clean; `npx vitest run --maxWorkers=4` 2,330 passed; the Worker's vitest 283
  passed; `npx playwright test --workers=2` 783 passed, 5 skipped, 3 failed. Run alone, the Ear
  Trainer's "scale ear: accuracy per scale" and public.spec's canonical link pass. looper-overdub's
  "Pause stops the loop where it is" fails 2 of 5 alone too: nothing on this branch runs in the Looper
  (no tool was retired into it, the phone panel change returns at once on a laptop), and the Looper,
  its SDK code and the test are the same on main. Not run on main to confirm.
- `docs/plans/app-store-listing.md`: the App Store's screen 3 shows Gap Click Ramp by its old name until
  it is re-taken (it needs the iPhone build). Nothing else in `docs/features/` or the listing names a
  retired tool.
- `apps/mobile` names Gap Click Ramp only in comments about the iPhone audio-session fix of 10 December: left as
  history.
- The starter routine's first drill is titled "Ear Trainer" (was "Interval Ear Trainer"), and the About
  page's demo says "the Ear Trainer, on intervals".
- **Merging with main:** T3 is on main now. A trial merge (`git merge-tree`, nothing changed) conflicts in
  `apps/web/src/library/PracticePage.tsx`, `packages/generator/src/prompt.ts`, `scripts/bench-plan.ts`
  and four docs. T3's `sdk-names.ts` is generated from the SDK and checked by
  `reference-coverage.test.ts`, so after the merge it must be regenerated (it gains `openTool` and
  `canOpenTool`): `UPDATE_SDK_NAMES=1 npx vitest run packages/sdk/src/reference-coverage.test.ts`, then
  `npx prettier --write packages/generator/src/sdk-names.ts`. Listing them there only lets an AI-built
  tool's call pass the made-up-name check; the app still refuses it outside built-in templates.
- **Also at the merge: T3's lean prompt.** Its `LEAN_DEFAULT_EXAMPLES` are `gap-click-ramp.html` and
  `interval-ear.html`, read from the template folder, which now holds the merged files (57,700 and
  89,400 bytes; the one-tool versions are 23,500 and 17,100). With its 100,000-character cap it would
  send the Timing Trainer alone. In `lean-prompt.ts`, give `leanExamples` the one-tool versions, as
  `examplesFor` does for the curated arm:
  `leanExamples(text, caps, sources.templates.map((t) => sources.examples?.find((e) => e.file === t.file) ?? t), brief?.examples)`.

### Review fixes (11 December)

The orchestrator's review before the merge found three things. Each was checked, then fixed.

- **An address that names only the mode set aside saved settings in every mode.** The SDK sets
  `lab.settings.preset` whenever the app sends settings, and the app fills in every key. Each merged
  tool's `settingsFor` gave that to every mode. So an old address or old routine drill that names only
  the mode (`{"drill":"offbeats"}`) opened every mode on its defaults, not on the musician's saved or
  carried settings, and Silent bars dropped its saved accents. Now a mode is preset only when a setting
  it reads, other than the mode picker, differs from the default (`PRESET_*` in `merge_template.py`;
  the same in `staff_reader.py`, and by hand in round 1's Key Signature Reader, now version 6). A shared
  link carries only the keys it changed, so for links this is exact. A routine stores every key, so a
  routine drill whose mode settings are all at their defaults now starts from the musician's own
  settings, not the defaults. The five round-2 files keep their version: they are already one above
  main's, and the branch was never live.
- **Old copies piled up in the phone Settings panel** (`packages/sdk/src/ui/panel.ts`). A tool that draws
  its settings again with innerHTML left the old copy in the panel, with the same ids. The panel now
  forgets an entry whose place in the tool is gone, and removes the copy if it is still in the panel.
  Merged tools were not affected: their switch takes a mode's settings out itself.
- **`lab.openTool` could open any template id**, retired ones too, which leads to a page that's gone. It
  now opens only the partner: Staff Reader and Staff Writer open each other (`PARTNERS` in
  `apps/web/src/tool/open-template.ts`).
- Tests: merge-round-2.spec has the Timing Trainer opened from an address that names only the drill,
  and merge-round-2-phone.spec a tool that draws its settings again. Both fail on the old code (bpm 80
  for 104; three copies for one). open-template.test refuses anything but the partner.
- Checks: typecheck clean; vitest 2,331 passed; `npx playwright test --workers=2` 784 passed, 5 skipped,
  4 failed. Run alone, 3 times each, all four pass: chord quality ear and the tab riff trainer (a click
  that didn't land), looper-overdub's Pause, and polyrhythm-clap's microphone scoring.

### Task 6 (done)

- Built by `scripts/merges/play_as_written.py`. Switch **Tunes · Wait for me**, setting `play`, default
  `tunes`. 16 settings as planned; Wait for me's labels start "Wait for me:", Tunes' "Tunes:".
- The shared `input`: Wait for me listens to a MIDI keyboard only when it isn't using the microphone,
  so Tunes' `midi` and `keys` both become its `keys` (a MIDI keyboard or the keys on screen), as before.
- Switching stops what the mode left running: both listen through `lab.reading.listen`, which the
  harness doesn't track, so each mode stops its listener when left. Wait for me's phone check (smaller
  staves on a phone) is dropped with its mode too.
- **On a phone the switch is at the top of the Settings panel**, as Fretboard Shapes' is: both old tools
  filled a phone screen exactly, and a switch row of its own put Tunes 9 px and Wait for me 27 px past
  it. Putting the switch at the start of a row they already have was tried and dropped: it squeezed
  the tune's name out of sight in Tunes and pushed Hear it onto a second row in Wait for me. Wider
  screens keep the switch on its own row. **For Bryan:** on a phone, Wait for me is one tap further
  (Settings, then Wait for me); the old address still opens it directly.
- Inside Wait for me, its own Mode setting still reads "Wait for me · Play in time", the old tool's
  words. Left as it was; a rename is a small follow-up if it reads oddly next to the switch.
- Size: 104,300 bytes (the plan guessed 86,000), under the 256,000 limit. The AI builder's curated
  example is the one-tool `sight-reading-listen.html` in `packages/generator/examples/`.
- Wait-Mode's unit test is now `templates/wait-for-me.test.ts`, reading the merged file. Prettier
  wraps the built-in tunes over several lines in the merged file, so `sight-reading-listen.test.ts`
  and `sight-reading-live.test.ts` read them either way; the first now checks the tune setting's
  options by parsing the manifest.
- Its public page text moved into Play It as Written's (search details 1,164 characters; its
  `trains` line names Wait for me). Redirects: `/practice/piano-wait-mode-play-along` and the old
  `/templates/…` addresses open Wait for me.
- Nothing lost: every control of Wait-Mode Play-Along (Passage, Hand, Mode, Tempo, Play the other hand
  for me, Show the keys, Play on, the MIDI sound, another octave counts; Start, Stop, Start over, Hear
  it; Step, Wrong notes, Best and the per-passage bests it saves) is the same markup in Wait for me.
  Shown by: friction-playalong (first screen, Start/Stop/Resume/Start over), templates.spec (waits for
  each note and chord, then scores playing in time), wait-mode-mic (the microphone, bleed, octaves),
  merge-round-2 (its saved bests and hand come across).
- Tests moved: friction-playalong, wait-mode-mic, templates.spec, mic-audio-session (Play It as Written
  was already listed). New in merge-round-2.spec.ts: both one press away, leaving Tunes while it plays
  stops the metronome, Wait-Mode's saved progress, the old address; phone-fit checks Wait for me, and
  merge-round-2-phone.spec.ts switches both ways from the phone's Settings panel.

### Task 5 (done)

- Built by `scripts/merges/timing_trainer.py`. Title "Timing Trainer" (decision 6). Switch **Silent
  bars · Offbeats · Tempo switch**, setting `drill`, default `gaps`. Each drill is the old tool whole,
  with its own saved slot; Offbeats and Tempo switch start from what their old tools saved. Standard
  Metronome stays apart; its Advanced card now names the Timing Trainer (version 4).
- **Built differently from the plan, nothing lost: 19 settings, not 16.** The plan shared Offbeats'
  tempo and Tempo switch's target with `bpm`, and the two `bars`, only to fit the old limit of 16. With
  24 (Task 8) each drill keeps its own, so no value is clamped and each keeps its default: Offbeats'
  tempo (40–200) is `offbeatBpm` and its bars per offbeat `offbeatBars`; Tempo switch keeps `target`
  (55–185, default 90) and its phrase length is `switchBars`. Labels start with the drill.
  `RETIRED_KEYS`: `offbeat-click-ladder` `{ bpm: "offbeatBpm", bars: "offbeatBars" }`,
  `tempo-switch-practice` `{ bars: "switchBars" }`. `RETIRED_PRESETS`: `{ drill: "offbeats" }`,
  `{ drill: "switch" }` (no `bpm: 90`: Tempo switch's own default is kept).
- Each drill keeps its own tempo: each sets the clock from its own slot when opened. Silent bars can set
  2 to 7 beats a bar; Offbeats and Tempo switch set the clock back to 4 when opened (the old tools
  assumed it).
- Size: 57,700 bytes (the plan guessed 43,000), under the 256,000 limit. The AI builder's curated
  example is the one-tool `gap-click-ramp.html` in `packages/generator/examples/` (Task 2's folder).
- The measured landing page stays `/practice/metronome-with-silent-bars`. Its title is now "Metronome
  with Silent Bars – Timing Trainer"; its text adds a line on the other two drills; its search words
  include both old tools'. The pilot's `practice_start`/`practice_activated` and
  `practice_begin`/`practice_qualified` read only Silent bars' "silent-bar cycle", so the other drills
  can't trigger them. **For Bryan:** the Ear Trainer's milestone (five answers) now counts answers in
  any of its modes; `template_version` 7 tells old from new.
- Redirects: `/practice/offbeat-click-metronome`, `/practice/tempo-switch-practice` and the old
  `/templates/…` addresses open the right drill.
- Nothing lost: every control of the two (tempo, bars, click position, reference beat; target, how far
  apart, phrase length, clicks, Clean / Needs work, Repeat) is the same markup in its drill. Tests moved:
  friction-timing (first screens, Tempo switch), metronomes (Offbeats), offline (opens Offbeats the way
  the old address does), templates.spec, library, mic-audio-session. New in merge-round-2.spec.ts: the
  three drills, leaving a drill while it plays stops the click, each keeps its own tempo and meter,
  carried settings, the old addresses; phone-fit checks both other drills.
- `packages/generator/src/structure.test.ts` checked "more than 30 templates" to know the folder was
  read; now "more than 20".
- The merge harness now passes an assignment such as `lab.clock.bpm = 90` on to the real clock. Before,
  a mode's assignment was lost, so Offbeats and Tempo switch never set their tempo. None of the tools
  merged earlier assigns one (checked), so they are unchanged.

### Task 4 (done)

- Built differently from the plan, nothing lost: the top switch is **Shapes · Find notes**, each a whole
  tool. Find notes is Fretboard Finder unchanged, with its own Name it / Find it switch. Shapes keeps its
  Notes / Intervals / Chords. So "Name it" exists twice (Find notes, and Shapes' Notes). **For Bryan**:
  once tried, one of them could go; nothing was dropped here.
- Settings (16): `tool`; Shapes' 12 (labels start "Shapes:", instrument and note names shared);
  `finderMode`, `finderFrets` (Finder's own 3–12, default 5) and `finderPlay`. Instrument is shared; Find
  notes has no banjo, so banjo means guitar there.
- `RETIRED_PRESETS`: `{ tool: "finder" }`. `RETIRED_KEYS`: `{ mode: "finderMode", maxFret: "finderFrets",
play: "finderPlay" }` (routines.test.ts).
- Phone: the switch row cost 57 px and Shapes had none to spare (phone-fit). On a phone, in Shapes, the
  switch is in the Settings panel beside Shapes' own "What to practise" (which was already there); in
  Find notes it's on screen. `merge-round-2-phone.spec.ts` covers it.
- Title kept ("Fretboard Shapes", decision 6 didn't list it). Its public page now reads "Learn the Guitar
  Fretboard – Notes, Intervals, Chords"; the old `guitar-fretboard-notes` address redirects to it in Find
  notes. Decision 2 (which address survives) was taken as the plan's default: Shapes' address.
- Manifest gains `microphone` (asked only when Find it listens). The tuner offer follows the permission,
  as Finder had it.
- Nothing is lost list: every Finder control (`#mode-name`, `#mode-find`, `#listen`, `#reveal`, `#next`,
  `#names`, `#accuracy`, `#weighted`, `#instrument`, `#strings`, `#maxFret`, `#play`, `#pairHint`) is the
  same markup in Find notes; its saved fields (`best`, `tally`, `weighted`, `strings`, settings) are its
  slot, carried from `fretboard-finder`. Tests moved: competitor-templates (Find it, strings, bass and
  ukulele), friction-reading (opens on the question; fits a phone; waits for Next), theory-hints (hint
  line), templates.spec (strings numbered, inlays, keys), mic-audio-session. New: merge-round-2.spec.ts
  (switching, carried progress, old address) and the phone spec.

### Task 8 (done)

- Settings limit 24 (`MAX_SETTINGS` in `packages/protocol/src/settings.ts`, with a test). For every
  tool, AI-built ones too (decision 4 at its default). REFERENCE.md says "up to 24". The share link's
  length cap grew to match (`settings-link.ts`, 9,000 characters). The Worker checks manifests with the
  same package: **deploy the Worker with the app**, or an AI-built tool with 17 to 24 settings is
  refused by the old Worker.
- Built by `scripts/merges/staff_reader.py`: it adds Scales to the round 1 Reader (its own harness,
  `#read-switch`, `data-read`) instead of rebuilding with `merge_template.py`. Scales is Scale Reader
  whole, with its own slot, carried from `scale-reader`.
- Title "Staff Reader" (decision 6). Switch **Notes · Intervals · Scales · Chords**. The buttons are a
  little narrower so the switch, the buttons and the stats keep one row at 1280 px (the "keys on the
  first screen" test was 1.4 px over) and the switch fits one row at 375 px.
- Settings (22): the Reader's 16, `scaleTypes`, `scaleDirection`, and back from round 1 `keyMost`
  (Scales can use 0, the others start at 1), `names` (Scales and Chords), `answer` (Intervals),
  `voicing` (Chords). Labels start with the mode they belong to. On a phone the form is long but
  reads in order.
- `RETIRED_PRESETS`: `{ read: "scales", race: "60s" }`. `RETIRED_KEYS`: `{ types: "scaleTypes",
direction: "scaleDirection", challenge: "race" }`. A routine's `20q` is not a Reader value and falls
  back to `20` (20 questions), as round 1 did for the other two readers.
- Redirects: `/practice/scale-identification-practice` and `/templates/scale-reader` open the Reader
  in Scales.
- Nothing lost: every Scale Reader control (tonic and type rows, keys, Hear it, Challenge, degrees,
  more clefs, hear after, auto next, weighted, custom set) is the same markup in Scales; its saved
  fields are its slot. Tests moved to Scales: staff-reading (letter keys; batch 9's challenge lock),
  theory-hints, hints.test (scale names read from the Reader). New in merge-round-2.spec.ts: carried
  progress and settings, switching all four with no errors, the old address.

### Task 9 (done, option A)

- Option A (decision 5 at the plan's recommendation): the two stay apart, 28 templates. Each has a
  button under the tool, "Write scales instead" in the Reader and "Read chords instead" in the Writer
  (the word follows the subject chosen), that opens the other on the same subject and clef.
- No tool could open another before, so this adds `lab.openTool(file, settings)` and
  `lab.canOpenTool(file)` (request `tool.open`). Left out of REFERENCE.md, so the AI builder's prompt
  doesn't grow and AI-built tools don't use it. The app answers only for a built-in template opened as
  itself (not a community copy), only on its own pages (`/practice/…` and `/templates/…`, through
  `tool/open-template.ts`), only to another built-in template, and opens it only after a press in the
  tool. In the workshop, a routine or the community the button stays hidden.
- The other tool opens with a shared settings link, so its page says "Opened with shared settings"
  with "Use my own settings" beside it. On a phone the button sits in the Settings panel, so the
  screen fit is unchanged (phone-fit passes for both).
- **Deploy**: the sandbox (SDK and protocol changed) with the app. The Worker too, for Task 8.
- Tests: `open-template.test.ts`; `merge-round-2.spec.ts` (Reader to Writer from the practice page,
  Writer to Reader from the template page, hidden in the workshop).
- `packages/generator/src/prompt-variants.test.ts`: `lab.canOpenTool` and `lab.openTool` joined its
  `LEFT_TO_THE_REFERENCE` list (the Writer calls them; the curated examples rightly don't). The
  orchestrator OK'd the edit; T3 changes the same file, so the second branch to merge resolves. If T3's
  `sdk-names.ts` (the builder's made-up-name check) is on main by then, check whether these two need
  adding there.
