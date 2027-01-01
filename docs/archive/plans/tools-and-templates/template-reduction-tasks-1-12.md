> Archived 11 December 2026. Tasks 1–10 and 12, live on 11 December (`85a64405`). Task 11 finished on 16 December; the write-up is in [history](template-reduction.md). Not a task list.

# Template reduction (10 December 2026)

Status: **done.** Tasks 1–10 and 12 merged and went live on 11 December (`85a64405`). Task 11 shipped on 16 December ([history](template-reduction.md)). The steps below are the record of that work, one task at a time. Written for a session on a cheaper model. Each task says what to change, where, and how to check it. Tick the task's box
in [Progress](#progress) when its commit is made.

- **Branch:** planned on `claude/templates-chat-reduction-5e1661`; the work is on `claude/objective-bhabha-0a7bc8` (same worktree)
- **Worktree:** `/Users/bryan/Developer/Music Tool/.claude/worktrees/admin-template-hide-b28871`
  (`npm ci` has been run; `.env` and `apps/web/.env.local` are copied in. Never open those two files.)
- **In flight line:** already in the handoff. Leave it until the last task.

## What Bryan asked for

His words, 10 December, tidied only for spelling:

1. Cut **Metric Modulation Metronome**.
2. Cut **Improv Jam Tracks in 12 Keys**. "This functionality should still be possible but we don't need
   it as a template."
3. **Score Player** stays, but its text should say you can click a stave to select just that one.
4. **Rhythm Reading** should give a better way of knowing when to start. It should not tell you not to
   tap along with the trial where you hear the rhythm. You should already be tapping when the quiz part
   starts.
5. **Trade Fours** should let you tap the rhythm, and also have a mode where it listens to the notes
   you play and scores how you played them back. Scoring should be pretty liberal. In this mode it
   always starts on the same note, so you know where to start.
6. Cut **Echo a Phrase**, **Functional Ear Trainer** and **Note Ear Trainer**.
7. **Transcribe by Ear** is mostly meant to take a recording of you playing and give an accurate chord
   progression back. Make it airtight: it must succeed on decent-length recordings and give a chord
   chart. Use the most accurate open source library for detailed transcription you can find.
8. Delete **Focused Practice Timer**.
9. **Intonation Drone** should be able to play instrument sounds, not just sine or sawtooth.
10. On a phone, **Tab Riff Trainer** must keep the bar being played focused and centered.
11. Get rid of **Vibrato and Range Coach**.
12. Combine **Chord Reader, Interval Reader and Note Reader** into one tool with a mode for each. The
    mode must not be hidden in settings.
13. Get rid of **Sight-Reading Placement Test** and **Accidental Helper**.
14. Combine **Key Signature Reader and Key Signature Writer** into one tool with a mode switch that is
    not hidden in settings.
15. Delete **Keyboard Note Finder**.
16. **Random Chord Progression and Rhythm:** the progressions must still sound good by following the
    rules of harmony, even when they include chords from outside the key.
17. Get rid of **Roman Numeral Decoder**.
18. Rename **Staff Paper** to **Print Blank Staff Paper**.

## Rules for whoever does this

Read [rules.md](../../../rules.md) first. The ones that matter most here:

- Work only in the worktree above. Never `cd` to the main checkout to edit. Never switch branches.
- Commit after every task. Stage files **by name** (`git add path/one path/two`). Never `git add -A`,
  `git add .` or `git commit -a`. Don't push.
- Commit messages end with a `Co-Authored-By:` line for the model that did the work.
- Tests must make no sound. Use the existing Playwright config (it mutes audio). Never run a headed
  browser.
- Heavy runs go through `scripts/heavy.sh` (full vitest, full Playwright, `npm run build`). One spec
  file or `npm run typecheck` doesn't need it. Never run more than one subagent at a time.
- Don't spend money. `npm run bench -- --dry` is free; plain `npm run bench` is not. Don't run it.
- Don't change live data, secrets, or `firestore.rules`.
- **A template's `version` goes up by 1 whenever its file changes.** It is the number in the manifest
  at the top of the `.html` file.
- **If a step doesn't match what you find in the code, stop and write what you found under
  [Notes from the work](#notes-from-the-work). Don't guess.** Then go on to the next task.
- Writing for musicians: plain words, short sentences, no em dashes, no "simply" or "just".

### Checks to run before every commit

```bash
npm run typecheck
npx vitest run templates apps/web/src/library apps/web/src/services apps/web/src/sandbox packages/generator
```

Plus the Playwright specs named in the task, on spare ports so another session's server isn't reused:

```bash
E2E_APP_PORT=5391 E2E_SANDBOX_PORT=5392 npx playwright test tests/e2e/<spec>.ts --output /tmp/tr-e2e
```

A spec that fails: run it alone again. Passing alone twice means it was a flake. Anything else is a
real failure; fix it or write it under Notes.

## Words used below

- **File:** a template's file name without `.html`, e.g. `note-reader`. It is also the manifest `id`.
- **Slug:** the public practice address, `/practice/<slug>`. The file → slug table is
  `apps/web/src/library/practice-routes.ts`.
- **Removed:** the template is gone and nothing replaces it. Its file goes in `REMOVED_TEMPLATES`.
- **Retired:** the template is gone and another one (the **survivor**) does its job. Its file goes in
  `RETIRED_TEMPLATES`, pointing at the survivor. Saved routines and old links then open the survivor.
- Both lists are in `apps/web/src/library/templates.ts`.

## The checklist for taking one template out

Every cut, removal or merge below uses this same checklist. `<file>` is the template leaving,
`<slug>` its slug, `<dest>` the address old links go to (given per template in each task).

0. Keep a copy first: `cp templates/<file>.html docs/archive/retired-templates/` and add its row to that
   folder's README ([rules.md](../../../rules.md#retiring-a-template); added 11 December, Bryan).
1. `git rm templates/<file>.html` (and `templates/<file>.test.ts` if there is one).
2. `apps/web/src/library/templates.ts`: add `"<file>"` to `REMOVED_TEMPLATES` (with a
   `// 10 December 2026, Bryan` comment), **or** add `"<file>": "<survivor>"` to `RETIRED_TEMPLATES`.
   The task says which.
3. `apps/web/src/library/practice-routes.ts`: delete the `"<file>": "<slug>"` line.
4. `apps/web/src/library/seo.ts`: delete the whole `{ ...practiceRoute("<file>"), … }` object.
5. `apps/web/src/library/search-details.ts`: delete the `"<file>":` entry.
6. `apps/web/src/library/template-match.ts`: delete the `"<file>": [ … ]` entry if there is one. When
   the template is **retired**, move its search words into the survivor's list instead of dropping them.
7. `scripts/template-images.ts`: delete every entry keyed `"<file>"` (there can be two: the crop near
   the top and a "prepare" function lower down).
8. Pictures: `git rm apps/web/public/social/<slug>.jpg apps/web/public/social/thumbs/<slug>.webp`
   (skip one that doesn't exist).
9. `firebase.json`, in the `redirects` list, next to the other template redirects, add three entries:

   ```json
   { "source": "/practice/<slug>", "destination": "<dest>", "type": 301 },
   { "source": "/templates/<file>", "destination": "<dest>", "type": 301 },
   { "source": "/templates/<file>/edit", "destination": "<dest-edit>", "type": 301 },
   ```

   `<dest-edit>` is `/templates/<survivor>/edit` for a retired template and `/templates` for a removed one.
10. `templates/README.md`: delete the template's table row.
11. Search for anything left: `grep -rn "<file>" apps packages scripts tests templates firebase.json
    --exclude-dir=node_modules --exclude-dir=dist`. The only hits allowed are the two lists in
    `templates.ts`, the new `firebase.json` redirects, and tests that deliberately check a retired
    file. Fix every other hit. The known ones are listed in each task.
12. Tests that open the template: delete that test (or that row of a table of templates). If a test is
    about shared behaviour and only used this template as its example, point it at another template
    that has the same feature instead of deleting it.

Don't touch `docs/history/`, `docs/archive/` or old dated plans: they record the past. The one exception is adding the retired copy to `docs/archive/retired-templates/` (step 0).

---

## Task 1: remove ten templates that nothing replaces

Model: cheap is fine. Mechanical.

Run [the checklist](#the-checklist-for-taking-one-template-out) for each row. All ten go in
`REMOVED_TEMPLATES`. For all ten, `<dest-edit>` is `/templates`.

| File | Slug | `<dest>` for old links |
| --- | --- | --- |
| `metric-modulation-metronome` | `metric-modulation-metronome` | `/practice/online-metronome` |
| `echo-phrase` | `echo-a-phrase-by-ear` | `/practice/sing-back-intervals-melodies` |
| `functional-ear` | `functional-ear-training` | `/practice/interval-ear-training` |
| `note-ear` | `note-ear-training` | `/practice/interval-ear-training` |
| `practice-timer` | `music-practice-timer` | `/templates` |
| `vibrato-range-coach` | `vibrato-and-vocal-range-test` | `/practice/vocal-warm-ups-in-your-range` |
| `sight-reading-placement` | `sight-reading-level-test` | `/practice/sight-reading-practice` |
| `accidental-helper` | `accidental-practice` | `/templates` |
| `keyboard-note-finder` | `piano-keyboard-notes` | `/practice/piano-interval-chord-identification` |
| `roman-numeral-decoder` | `roman-numeral-practice` | `/templates` |

Known places besides the checklist's files:

- `apps/web/src/sandbox/tuner-offer.ts`: remove `"vibrato-range-coach"` from `NO_TUNER`.
  `tuner-offer.test.ts` uses `sight-reading-placement` as an example: change it to another template
  that asks for the microphone (e.g. `sing-back`) and check the expected value still holds.
- `templates/mic-audio-session.test.ts`: delete the rows for `sight-reading-placement` and
  `vibrato-range-coach`.
- `packages/generator/src/prompt-variants.ts`, `CURATED_EXAMPLES_V1`: replace `"functional-ear.html"`
  with `"interval-ear.html"` and keep the list in alphabetical order. Update the comment above the
  list to say it was changed on 10 December 2026 and why. Fix `prompt-variants.test.ts` if it names
  the old file.
- `packages/generator/src/example-picker.test.ts` expects `sight-reading-placement.html` for some
  request: read the test, and change the expected file to the template that now matches best
  (probably `sight-reading-listen.html`); run it to confirm.
- `tests/acceptance/corpus.json` has `{ "case": "numerals-memory", "template": "roman-numeral-decoder",
  "verdict": "pass" }`. Before deleting the template, copy it to
  `tests/acceptance/fixtures/numerals-good.html` and change that line to
  `"file": "fixtures/numerals-good.html"` (the same shape as the lines around it).
- e2e specs with rows or tests for these files: `friction-timing.spec.ts`, `metronomes.spec.ts`,
  `friction-ear.spec.ts`, `friction-intonation.spec.ts`, `friction-reading.spec.ts`,
  `friction-theory.spec.ts`, `phone-fit.spec.ts`, `shapes-and-ear.spec.ts`, `theory-hints.spec.ts`,
  `ux-batch-2.spec.ts`, `competitor-templates.spec.ts`, `writing-and-analysis.spec.ts`. In each one
  remove only the parts about these ten files.
- `templates/standard-metronome.html` mentions other metronomes in its instructions. If it names
  Metric Modulation, remove that mention (and raise its `version`).
- Any other template whose text points the musician to one of the ten by name: grep the titles
  ("Echo a Phrase", "Functional Ear", "Note Ear", "Practice Timer", "Vibrato", "Placement",
  "Accidental Helper", "Keyboard Note Finder", "Roman Numeral Decoder", "Metric Modulation") in
  `templates/` and `apps/web/src/`, and remove or reword each mention.

**Saved routines.** A routine can have a step that opens one of these ten. Find out what happens
when that step's template no longer exists: in `apps/web/src/services/routines.ts` and the routine
player under `apps/web/src/practice/`, follow a drill whose `source.kind` is `"template"` and whose
file is not in `TEMPLATES`. The Tone Row Matrix removal (commit `c289bd6f`) left this as it was, so
there may be no special handling. If the step shows a blank or broken page, make it show "This tool
was removed from Practice Lab." with the routine's usual Next button, and add a test. If it already
copes, write what it does under Notes.

Add a unit test in `apps/web/src/library/templates.test.ts` (create it beside `templates.ts` if there
is none; otherwise add to the closest existing test) that every one of the ten is in `TEMPLATE_IDS`
and none is in `TEMPLATES`.

Check: the standard checks, then the e2e specs you edited.

Commit: `Remove ten templates: Metric Modulation, Echo a Phrase, Functional Ear, Note Ear, Practice
Timer, Vibrato and Range Coach, Sight-Reading Placement, Accidental Helper, Keyboard Note Finder,
Roman Numeral Decoder (Bryan, 10 December)`.

**Note for Bryan (already decided here, say so in the final report):** metric modulation is no longer
in any template. Someone who wants it asks the AI builder. If Bryan wants it kept inside Standard
Metronome instead, that is a follow-up.

## Task 2: Improv Jam Tracks → Chord Play-Along

Model: mid. Read both files fully first.

Bryan wants the jam-track practice to stay possible. Chord Play-Along (`templates/chord-play-along.html`)
uses the same band and already has grooves and "Through the keys". It is missing three things. Add
them, **then** retire `improv-jam-tracks`. Do the adding first, while `templates/improv-jam-tracks.html`
is still there to copy from.

Add to Chord Play-Along:

1. **The scale to improvise with.** A new setting `scale`, label "Show the scale on", options
   `none` ("Nothing"), `keyboard` ("Keyboard"), `fretboard` ("Guitar fretboard"), default `none`. And a
   boolean setting `pentatonic`, label "Simpler scale (pentatonic)", default `false`. When `scale` is
   not `none`, show the scale that fits the **current chord** (and follows the key as "Through the
   keys" moves) with the root marked, under the chord display. Copy how Jam Tracks works out and draws
   its scale (search that file for `show`, `pentatonic`, `lab-keyboard`, `lab-fretboard`). Put the two
   controls in Chord Play-Along's Advanced section, with the other options.
2. **Random key order.** Add an option to the existing `keys` setting: `{ "value": "random", "label":
   "A random key each time" }`. Each time through, pick a key that isn't the current one (use
   `lab.random.pickNew` as other templates do).
3. **The vamps as Examples.** In the `<select id="examples">`, add an `<optgroup label="Vamps to
   improvise over">` with one option for each Jam Tracks vamp that isn't already an example. Take the
   chords from the `vamp` table in `improv-jam-tracks.html` (written in C), and give each the
   `data-groove` and `data-bass` that suit it: Dorian vamp (i7–IV7), Rock (I–♭VII–IV–I), Minor
   (i–♭VI–♭VII–i), Fusion (i9–IV13), ii–V–I in C. If a Jam Tracks feel has no matching option in the
   `drums` setting, use the closest one that exists. Don't add new grooves.

Then:

- Raise Chord Play-Along's `version` by 1. Add one sentence to its `description` and `instructions`
  saying you can show the scale to improvise with and take a vamp through all twelve keys.
- Run [the checklist](#the-checklist-for-taking-one-template-out) for `improv-jam-tracks` (slug
  `jam-tracks-all-12-keys`) as **retired** to `chord-play-along`. `<dest>` is
  `/practice/chord-progression-play-along`, `<dest-edit>` is `/templates/chord-play-along/edit`.
- In `templates.ts`, add to `RETIRED_PRESETS`:
  `"improv-jam-tracks": { progression: "Dm7 G7 Cmaj7 Cmaj7", drums: "swing", bass: "walking", keys: "5", scale: "keyboard" }`
  and to `RETIRED_KEYS`: `"improv-jam-tracks": { show: "scale" }` (Jam Tracks' `show` used the same
  three values).
- Add a case to `apps/web/src/services/routines.test.ts`, copying the `song-chord-map` case, that a
  drill from `improv-jam-tracks` with `{ show: "fretboard", bpm: 120 }` gets
  `{ …the presets, scale: "fretboard", bpm: 120 }`.
- In `seo.ts`, update the `chord-play-along` page's `description`, `trains` and `example` so someone
  searching "jam tracks in all 12 keys" still finds what they need. Add Jam Tracks' search words to
  Chord Play-Along's entry in `template-match.ts` and one sentence to its `search-details.ts` entry.
- Tests that open `improv-jam-tracks`: `generate.spec.ts:208`, `jam-clicks.spec.ts`,
  `clock-start-webkit.spec.ts`, `friction-playalong.spec.ts`. Each tests shared behaviour (the band,
  the clock, editing a template). Point them at `chord-play-along`, changing selectors as needed.
  If one can't be moved because it tests a Jam Tracks-only control, delete that one test and say so in
  Notes.
- Add an e2e test to `friction-playalong.spec.ts`: open Chord Play-Along, set "Show the scale on" to
  Keyboard, press Play, and expect the keyboard to be visible with at least one highlighted key.

Check: standard checks; `friction-playalong`, `jam-clicks`, `clock-start-webkit`, `generate` specs.

Commit: `Chord Play-Along shows the scale, random keys and vamp examples; Improv Jam Tracks retired
into it (Bryan, 10 December)`.

## Task 3: one reader for notes, intervals and chords

Model: **strong** recommended. Three files of 700–1,150 lines become one.

- **Survivor:** `note-reader` (keeps its file, id and slug `note-reading-practice`).
- **Retired into it:** `interval-reader` (slug `interval-identification-practice`) and `chord-reader`
  (slug `chord-identification-practice`).
- **Leave `scale-reader` alone.** Bryan didn't name it.
- New title: **"Note, Interval and Chord Reader"**.

How:

1. Read all three files. List each one's settings (key, type, default, options) in Notes before
   changing anything.
2. Add a setting `read`, label "Read", options `notes` (default), `intervals`, `chords`. Note Reader
   already has a `mode` setting (it includes `race`), so don't reuse that key.
3. **The mode must be on screen, not in Settings or Advanced.** Put a three-button switch at the very
   top of the tool, above the staff: "Notes", "Intervals", "Chords". Use the same markup other
   templates use for an on-screen choice (look for `lab-segmented`, `role="radiogroup"` or a
   `.lab-tabs` row in `templates/`, and copy that pattern). Pressing a button sets `read` with
   `lab.settings.set` and starts a fresh question. The chosen button must show as selected
   (`aria-pressed` or `aria-checked`).
4. Keep each mode's behaviour as it is today: the question, the answer buttons, typing answers, MIDI
   or microphone answers, hints, the review of missed items, challenge or race, and stats. The
   simplest safe structure is three sections in one file, each holding one old tool's markup and
   script almost unchanged, with only the chosen one shown and running. Wrap each old script in its
   own function (`function notesMode() { … }`) so their variables don't collide, and give ids a prefix
   where two tools used the same id. Share only the clef and other settings that mean the same thing
   in all three.
5. Settings that only apply to one mode: keep them. The manifest has no way to hide a setting by
   mode, so prefix the label with the mode ("Intervals: largest interval"). If two tools used the
   same key for different things, rename one and record it in `RETIRED_KEYS` (step 9).
6. Stats and "review" data are stored per tool. Check how each file names what it stores
   (`lab.storage`, `lab.memory`, `lab.spaced`) and make sure the three modes don't overwrite each
   other: use a separate key per mode.
7. Raise `note-reader`'s `version` by 1. Rewrite `description` and `instructions` to cover the three
   modes in a few sentences.
8. Run [the checklist](#the-checklist-for-taking-one-template-out) for `interval-reader` and
   `chord-reader` as **retired** to `note-reader`. `<dest>` is `/practice/note-reading-practice`,
   `<dest-edit>` is `/templates/note-reader/edit`.
9. `templates.ts`: `RETIRED_PRESETS` gets `"interval-reader": { read: "intervals" }` and
   `"chord-reader": { read: "chords" }`. If either old tool had a setting whose key now has a prefix
   or new name, add it to `RETIRED_KEYS`. Add `routines.test.ts` cases for both.
10. `seo.ts`: update the `note-reader` page (title "Note, Interval and Chord Reading Practice",
    description, trains, example) to cover all three. Merge the search words and details.
11. Tests: `staff-reading.spec.ts`, `theory-hints.spec.ts`, `merge-note-reader.spec.ts`,
    `settings.spec.ts`, `packages/sdk/src/hints.test.ts` (it names `chord-reader`). Move the interval
    and chord tests to open `note-reader`, press the mode button, then do what they did. Add one new
    test: all three mode buttons are visible without opening Settings, and pressing each shows that
    mode's question.
12. Check at phone width (375 px): the three buttons fit on one row.

Check: standard checks; `staff-reading`, `theory-hints`, `merge-note-reader`, `settings`, `phone-fit`.

Commit: `Note, Interval and Chord Reader: three readers in one tool with the mode on screen (Bryan,
10 December)`.

## Task 4: one tool for key signatures

Model: mid.

- **Survivor:** `key-signature-reader` (slug `key-signature-identification`).
- **Retired into it:** `key-signature-writer` (slug `key-signature-practice`), which is only 334 lines.
- New title: **"Key Signatures: Read and Write"**.

How: the same method as Task 3, with two modes.

1. Setting `task`, label "Practise", options `read` (default, "Name the key") and `write` ("Write the
   signature"). An on-screen two-button switch at the top, same pattern as Task 3.
2. Write mode is Key Signature Writer's markup and script (it uses `<lab-staff-input>`), in its own
   function. Share the clef setting.
3. Separate stored stats and review data per mode.
4. Raise the version, rewrite description and instructions.
5. Checklist for `key-signature-writer`, **retired** to `key-signature-reader`. `<dest>` is
   `/practice/key-signature-identification`, `<dest-edit>` `/templates/key-signature-reader/edit`.
   `RETIRED_PRESETS`: `"key-signature-writer": { task: "write" }`. Add a `routines.test.ts` case.
6. `packages/generator/src/prompt-variants.ts`, `CURATED_EXAMPLES_V1`: replace
   `"key-signature-writer.html"` with `"key-signature-reader.html"` (it now shows `<lab-staff-input>`).
   Keep alphabetical order; update the comment.
7. `key-signature-reader.html` mentions `key-signature-writer` somewhere (a link or a note): remove it.
8. Tests: `friction-theory.spec.ts` (four mentions of the writer), `theory-hints.spec.ts`,
   `staff-reading.spec.ts`, `phone-fit.spec.ts`. Move the writer's tests to the survivor with the mode
   button pressed. Add a test that both buttons are visible without opening Settings.

Check: standard checks; those four specs.

Commit: `Key Signatures: Read and Write in one tool with the mode on screen (Bryan, 10 December)`.

## Task 5: Score Player hint and the Staff Paper name

Model: cheap.

**Score Player** (`templates/score-player.html`). The instructions already explain tapping a stave,
but instructions are behind a button. Add a line the musician sees:

- Under the score, shown only when the open score has **two or more staves** and none is shown alone:
  "Click a stave to show just that one. Every part still plays."
- When one stave is shown alone, the line reads: "Showing one stave. Click it again, or Show all
  staves, to bring the rest back."
- Use a `<p class="lab-muted">`. Find where the file knows how many parts there are (`info.parts`) and
  where it shows a stave alone (search "stave shown alone") and update the line in both places.
- Raise `version`. Add a test to the existing Score Player spec (`grep -ln score-player tests/e2e`):
  open the sample score and expect the first sentence to be visible.

**Staff Paper** (`templates/staff-paper.html`): change the manifest `title` to
`"Print Blank Staff Paper"` and raise `version`. Keep the file, id and slug. Then
`grep -rn "Staff Paper" apps/web/src templates tests scripts packages` and update every place that
shows or expects the old title, **except** "Staff Paper" inside other words' meaning (e.g. the
`seo.ts` page title may keep "Printable Staff Paper" since people search for that; only make sure the
card title and the tool's own heading say "Print Blank Staff Paper").

Check: standard checks; the Score Player spec; `print-and-rows.spec.ts` if it names Staff Paper.

Commit: `Score Player says a stave can be shown alone; Staff Paper is now Print Blank Staff Paper
(Bryan, 10 December)`.

## Task 6: Rhythm Reading, tap along from the start

Model: mid.

File: `templates/rhythm-reading.html`. Today a round is: one bar of count-in, one bar where the rhythm
plays ("Listen…", `LISTEN_BAR`), then four bars you tap (`TAP_BARS`). Taps during the listening bar
are ignored and the tool says "Not yet: listen to this bar first." (around line 965). The on-screen
text says "Press play, listen once, then tap."

Change it to:

1. **Tapping during the listening bar is welcome.** Remove the "Not yet: listen to this bar first."
   message. Taps in that bar still don't count toward the score (keep the comment near line 738 true),
   but they get the same pad flash and sound as any tap, and no telling-off.
2. **Say when scoring starts.** During the listening bar the phase line reads
   "Listen and tap along. Scoring starts in 4…" and counts down each beat ("…3", "…2", "…1"). Use the
   bar's real number of beats, not a fixed 4. On the first scored beat it changes to the existing
   "Your turn: bar 1 of 4".
3. **Show it as well as say it.** The rhythm's bar on screen gets a visible state for "warm-up" (a
   muted outline) and "counting" (the accent colour) so the change is seen at a glance. Use existing
   `--lab-*` colours. Announce the change once with `lab.announce("Scoring now")`.
4. Change the idle text from "Press play, listen once, then tap." to
   "Press play and tap along. The first bar is a warm-up." (two places, around lines 486 and 848).
5. Update the manifest `instructions` to match: "Press Play: after a bar of count-in the rhythm plays
   once as a warm-up. Tap along with it, then keep tapping for four bars, which are scored." Keep the
   rest of that text.
6. One-take sight-reading mode (`oneTake()`) and imported passages are **not** changed.
7. Raise `version`.

Tests: find the spec (`grep -ln rhythm-reading tests/e2e`). Add: press Play, tap during the listening
bar, expect no "Not yet" text and expect the phase text to contain "Scoring starts in". Fix any test
that expected the old wording.

Commit: `Rhythm Reading: tap along through the warm-up bar, with a countdown to scoring (Bryan,
10 December)`.

## Task 7: Trade Fours, a mode that hears your notes

Model: **strong** recommended (new scoring logic).

File: `templates/trade-fours.html`. Today: the bandmate plays a rhythm phrase, you tap or clap it
back, and timing is scored. Modes are `echo` and `answer`. Keep both exactly as they are.

Add a third option to the `mode` setting: `{ "value": "notes", "label": "Echo the notes (it listens)" }`.

In `notes` mode:

1. The bandmate plays a short **melody** (pitches and rhythm) instead of a rhythm on one sound. Build
   it with `lab.randomizer.seeded(seed).melody({ key, mode, range, motion: "step", rhythm,
   endOnTonic: false })` (see "lab.randomizer" in `packages/sdk/REFERENCE.md`), using the rhythm the
   tool already rolls for the level.
2. **Every phrase starts on the same note.** Add a setting `startNote`, label "Starting note",
   options C, D, E, F, G, A, B♭ (default C). The first note of every phrase is that note (in the
   octave nearest the middle of the range). The key is that note's major key. Show "Starts on C" on
   screen beside the phrase counter the whole time. If the rolled melody doesn't start there, replace
   its first note.
3. The musician plays it back on their instrument. Listen with the microphone as Sing-Back does
   (`templates/sing-back.html`: `lab.mic.start()`, `lab.mic.onPitch`) and also accept a MIDI keyboard
   if the template that Sing-Back copies does. Turn pitch readings into played notes: a new note is a
   pitch that stays within 60 cents of one semitone for at least 80 ms.
4. **Liberal scoring.** For each note of the phrase, in order, find a played note that matches:
   - pitch: same note name **in any octave**, or within one semitone of it;
   - timing: within **a quarter of a beat plus 120 ms** of where it was in the phrase (shifted by the
     trade length), after the tool's latency offset.
   Extra notes cost nothing. The score for the trade is matched notes ÷ phrase notes. Words:
   80% or more "Got it", 50–79% "Close", under 50% "Have another go". Never show a red "wrong".
   After a trade, show the phrase's note names with a tick on each matched one.
5. Mode switch on screen: Trade Fours has its mode in Settings today. Leave `echo`/`answer` where
   they are, and add a visible two-button row at the top: "Tap the rhythm" and "Play the notes".
   "Tap the rhythm" uses whichever of echo or answer is set; "Play the notes" sets `mode: notes`.
6. The bandmate's sound in notes mode: use the `call` setting's instrument, but not `drums` (fall back
   to vibraphone).
7. Put the matching in a small pure function at the top of the script
   (`matchPhrase(phrase, played, { beat })` returning `{ matched: boolean[], score }`), and unit-test
   it in a new `templates/trade-fours.test.ts`, the way `templates/polyrhythm-trainer.test.ts` tests
   its template's function. Cases: exact; all an octave low; one semitone off; late by a quarter
   beat; half the notes missing; extra notes ignored.
8. Raise `version`; update description and instructions (one sentence each for the new mode).
9. `apps/web/src/sandbox/tuner-offer.ts` lists `trade-fours` in `NO_TUNER` because it only heard
   rhythm. Now it hears pitch: remove it from that set and fix the test.

Tests: the unit test above, and an e2e test that the two mode buttons are visible, pressing "Play the
notes" shows "Starts on C", and Start runs without an error in the console.

Commit: `Trade Fours: play the notes back, scored generously, always from the same starting note
(Bryan, 10 December)`.

## Task 8: Intonation Drone with instrument sounds

Model: mid.

File: `templates/intonation-drone.html`. The **Tone** select (`<select id="wave">`, around line 314)
offers sine, triangle and sawtooth, played by `lab.sound.drone(pitch, { waveform, volume, fade })`.

1. Find what sustained instrument sounds the SDK has. Read "lab.sound" in `packages/sdk/REFERENCE.md`
   and `packages/sdk/src/sound-catalog.ts`. Chord Play-Along's "Chord sound" setting lists some
   (`organ`, `strings`, `electric-piano`). You want sounds that can hold a note for a long time:
   organ, strings, cello, and any wind or voice pad the catalog has.
2. **First choice:** if `lab.sound.drone` (in `packages/sdk/src/sound.ts`, around line 961) can take
   an instrument, use it. **If it can't**, add an `instrument` option to `drone()`: when given, the
   drone plays that instrument's sample for the pitch, looped with a short crossfade so it never runs
   out, and `setPitch`, `setVolume` and `stop` keep working. Sounds that decay (piano, guitar, vibes)
   are not offered. Add a unit test beside the SDK's other sound tests, and document the option in
   `REFERENCE.md` (there is a test, `reference-coverage.test.ts`, that checks the reference lists
   every call).
   **An SDK change is a bigger step: if looping a sample cleanly takes more than about an hour, stop,
   write what you found in Notes, and leave this task for a stronger model.**
3. In the template, add the instruments to the Tone select under an `<optgroup label="Instruments">`,
   keeping the three waveforms under `<optgroup label="Plain tones">`. Default stays triangle.
4. The added notes (fifth, third, octave, chord) use the same sound as the root.
5. The pure-interval tuning must still be exact: the instrument sample is re-pitched to the exact
   frequency the tool asks for, not to the nearest equal-tempered note. Check by reading how the
   sample's playback rate is set.
6. Raise `version`; mention instrument sounds in the description.

Tests: in `friction-intonation.spec.ts`, add: choose an instrument tone, press play, expect no console
error and the play button to show it's playing. (Sound stays muted.)

Commit: `Intonation Drone: organ, strings and other instrument sounds for the drone (Bryan,
10 December)`.

## Task 9: Tab Riff Trainer keeps the current bar centered on a phone

Model: mid.

File: `templates/tab-riff-trainer.html`. Around line 1534 the tab scrolls to the current note with
`tab.noteElement(index)?.scrollIntoView({ block: "nearest" })`. `nearest` only scrolls when the note
has left the box, so on a phone the bar being played sits at the edge or half hidden.

1. Make the scroll follow the **bar**, not the note: when the bar being played changes, scroll so
   that bar's line of tab is centered in the tab's scrolling box, vertically, and (if the tab scrolls
   sideways) horizontally too. Use `scrollIntoView({ block: "center", inline: "center", behavior:
   "smooth" })` on the element for the bar's first note, or set `scrollTop`/`scrollLeft` on the
   scrolling box yourself if `scrollIntoView` also moves the whole page (it must not: the page itself
   stays still, only the tab's box scrolls). Honour `prefers-reduced-motion` (no smooth scrolling).
2. Mark the current bar so it stands out: a soft background band (`var(--lab-surface-2)`) behind the
   bar being played. If `<lab-tab>` has an attribute or part for this, use it (check
   `packages/sdk/REFERENCE.md`, "lab-tab"); otherwise position a highlight element behind it.
3. On phones (`@media (max-width: 520px)`), make sure the tab box is tall enough to show the whole
   current line plus part of the next one, and that Play and the tab are on screen together at
   375 × 667.
4. Don't scroll while the musician is dragging the tab themselves: skip auto-scroll for 3 seconds
   after a touch or wheel on the tab box.
5. Looping a section: when the loop jumps back, the first bar of the loop is centered again.
6. Raise `version`.

Tests: there is a Tab Riff spec (`grep -ln tab-riff-trainer tests/e2e`). Add a phone-sized test
(375 × 667, `hasTouch: true`): load the built-in riff, press Play, wait for bar 3, and check the
current note's bounding box is inside the tab box and its vertical centre is within 30% of the box's
centre.

Commit: `Tab Riff Trainer: the bar being played stays centered and highlighted on a phone (Bryan,
10 December)`.

## Task 10: random progressions that follow the rules of harmony

Model: **strong** recommended (music theory judgement).

Code: `packages/sdk/src/randomizer.ts` (893 lines) and its tests `randomizer.test.ts`. The template
is `templates/practice-randomizer.html` ("Random Chord Progression and Rhythm"). Level `color`
("A few from outside the key") swaps in secondary dominants and borrowed chords (`applyColor`, around
line 639; chord functions around lines 300–450).

Bryan's rule: a progression must sound good, with outside chords too. Make these rules true for
**every** level, and prove each with a test that rolls 500 seeds:

1. A **secondary dominant** (V/x or V7/x) is always followed by its target x (or by x's seventh
   chord). Never by anything else, never at the very end of the progression, and never before a
   locked chord that isn't its target.
2. A **borrowed iv** (minor iv in major) goes to I or to V. A **borrowed ♭VII** goes to I or to IV.
   A **borrowed ♭VI** (if used) goes to ♭VII or V. In minor, a borrowed major **IV** goes to V or i.
3. **V** (or V7) goes to I, vi (deceptive), or stays dominant (V → V7). It doesn't go to ii or IV,
   except the blues-style V–IV–I in the `simple` level, which stays allowed.
4. **vii°** goes to I (or i). **ii** goes to V or vii°. **IV** goes to V, I, ii or vii°.
5. The progression starts on the tonic (it does today) and the **last chord leads back to the
   first**: it is V, V7, IV, ♭VII or a secondary dominant's target that is itself one of those.
6. No more than **one outside chord in any two neighbouring chords**, and at most one outside chord
   per four chords. Two outside chords never sit side by side unless the first is the secondary
   dominant of the second.
7. No chord twice in a row (true today). The same root with a different quality twice in a row
   (IV then iv) is allowed only as IV → iv → I.
8. Locked chords are never changed. When the locks make a rule impossible, the rule gives way to the
   lock, and only at that spot.
9. The same seed and options still give the same roll (it is "seeded"). Existing tests that pin exact
   output for a seed may need new expected values **only** where a rule above changed the roll. Don't
   loosen any other test.

How: write the rules as one function `followsHarmony(chords, { mode, level, locked })` that returns
the list of broken rules (empty when fine). Use it in the tests. In `applyColor` and wherever chords
are picked, check a candidate swap with it before accepting; when no swap passes, keep the diatonic
chord.

Also in the template: under the chords, the "why" line (if there is one showing each chord's
function) should name an outside chord's job in plain words: "V7 of ii: pulls to Dm", "borrowed from
C minor". If there is no such line, add one small muted line. Raise the template's `version`.

`packages/sdk/REFERENCE.md`, the `progression(…)` row: add one sentence listing the guarantees.

Tests: `npx vitest run packages/sdk/src/randomizer.test.ts`, then the standard checks and the spec
that opens `practice-randomizer`.

Commit: `Random progressions: outside chords resolve the way harmony expects, checked over 500 rolls
per level (Bryan, 10 December)`.

## Task 11: Transcribe by Ear gives a dependable chord chart

Model: **strong only.** This is research plus engineering. Don't give it to a cheap model. It can run
after everything else has shipped; it must not hold up tasks 1–10.

What Bryan wants: record yourself playing (or open a recording), and get an accurate chord chart
back, on recordings of a decent length, every time.

Today: `templates/transcribe-helper.html` has **Find the chords**. It sends up to 90 seconds to
`lab.media.transcribe` (Spotify's Basic Pitch, in a Web Worker in `apps/web/src/sandbox/`), then
`lab.theory.chordTimeline` (`packages/sdk/src/chord-timeline.ts`) scores chord shapes on the notes and
smooths with Viterbi. An earlier plan for making this sturdier is
[song-chord-map-robust.md](../../../plans/songs-and-scores/song-chord-map-robust.md): read it first, its steps 1–6 still apply.

Limits that are already decided:

- It runs **in the browser**. There is no audio server. No model over a few tens of MB (Bryan,
  9 December: no multi-GB models in users' browsers): nothing in the hundreds of MB or GB.
- **Licence must allow a paid product.** Essentia.js is AGPL: don't use it without Bryan's OK.
  madmom's trained models are non-commercial: don't use them. Check the licence of the code **and**
  of the trained weights for anything you pick, and write both in the plan.
- The music engine fails soft: if analysis fails, the tool still works as a player and says why.

Steps:

1. **Research (write it up before coding)** in a new section at the end of
   `song-chord-map-robust.md`: the open-source chord recognisers and transcribers that could run in a
   browser (as ONNX or TF.js), with size, licence, published accuracy (MIREX-style weighted chord
   symbol recall on majmin and sevenths), and whether it handles solo guitar or piano recorded on a
   phone. Candidates to look at: Basic Pitch (what we have), the BTC chord transformer, crema's chord
   model, Chordino/NNLS-Chroma (algorithmic, check licence), autochord, ChordMini's models, Omnizart.
   Recommend one of: a small chord model run with onnxruntime-web, or a better feature front end
   (chroma + bass + beats) feeding our own `chordTimeline`. Say what "most accurate that fits our
   limits" is, with numbers.
2. **Build a test set first:** at least 12 short recordings with the chords written by hand (solo
   guitar strummed, fingerpicked, piano, guitar and voice; clean and phone-quality; one in a detuned
   tuning; 30 s to 5 min). Use recordings we may keep in the repo (make them with the app's own
   instruments via `lab.render`, plus Bryan's own if he gives some). Put them in
   `tests/fixtures/chords/` with a JSON answer file each.
3. **Measure today's accuracy** on the set (share of time with the right root and quality), in a
   script under `scripts/`. This is the baseline.
4. **Implement** the recommended approach behind `lab.media.transcribe` / `lab.theory.chordTimeline`
   so the template's code barely changes. Requirements:
   - Works on recordings up to **6 minutes**: analyse in windows with overlap, in the worker, with a
     progress bar and a Cancel button. Memory stays flat (don't hold the whole analysis in one array).
   - Beats found first; one chord per beat or half bar; changes land on beats.
   - Tuning offset estimated, so a guitar tuned a little flat still names the right chords.
   - Every failure has a plain message and a way forward: too quiet, too short (under 4 s), no clear
     chords, unsupported file, ran out of memory, cancelled. No spinner that never ends: a time limit
     with a message.
   - The result is a **chord chart**: bars in rows of four, a chord per bar or half bar, the key
     ("Key: G major, likely"), and tempo. "Copy chart" as text, and "Open in Chord Play-Along" (the
     chart text goes into its `progression` setting through `lab.openLink` or the way templates link
     to each other today).
   - Low-confidence spots show the two best guesses ("C or Am7?") instead of a blank.
5. **Record → chart in one go.** The tool's first screen offers "Record yourself" beside "Open a
   recording". After you stop recording, it finds the chords without another press.
6. **Measure again.** Ship only if accuracy on the set went up and every recording produced a chart.
   Put the before and after numbers in the plan doc.
7. Update the description, instructions, `seo.ts` page and `search-details.ts` so the tool's first
   promise is "play it, get the chords". Raise `version`.
8. e2e: a test that opens a fixture recording, finds the chords, and checks the chart has the right
   number of bars and at least 80% of the hand-written chords. A second that a 4-minute file finishes
   and can be cancelled.

Commit in steps (research; test set and baseline; engine; template; tests).

## Task 12: finish

Model: cheap for the lists; the orchestrator reviews and deploys.

1. **Pictures.** `scripts/template-images.ts` makes the practice-page pictures. For every template
   whose screen changed (Chord Play-Along, Note Reader, Key Signature Reader, Trade Fours, Rhythm
   Reading, Print Blank Staff Paper if its heading shows), update its entry if the selectors moved and
   re-shoot only those (read the top of the script for how to run it for chosen files; run it through
   `scripts/heavy.sh`). Commit the changed `.jpg` and `.webp` files by name.
2. **AI builder examples.** Run `npm run bench -- --dry` (free, no AI calls). It prints which SDK
   features the curated examples no longer show, and the prompt size. Paste the output under Notes. If
   a feature that used to be covered is now missing, tell the orchestrator; don't add templates to the
   list on your own.
3. **Docs.**
   - `templates/README.md`: the table matches the files in `templates/` (rows removed, merged tools
     described, new title).
   - `docs/code-architecture/02-repository-map.md`: fix the template count if it gives one.
   - `docs/plans/app-store-listing.md` and `docs/proposals/templates-and-tool-ideas.md`: if they name
     a removed template as something the app has, fix the sentence.
   - `docs/features/`: `grep -rln` each removed title; fix what describes the present.
   - This file: set Status to done, tick the boxes, keep the Notes.
   - `docs/README.md`: add this plan to the plans list.
4. **Count.** `ls templates/*.html | wc -l` should be **37** after tasks 1–4
   (51 before: 10 removed in Task 1, 1 in Task 2, 2 in Task 3, 1 in Task 4). If it isn't, say so in
   Notes and give the real numbers.
5. **Full checks**, each through `scripts/heavy.sh`: `npm run typecheck`, `npx vitest run
   --maxWorkers=4`, `cd apps/worker && npx vitest run`, `npx playwright test --workers=2`.
6. **Handoff.** In `docs/session-handoff.md`: remove the In flight line, add a Log entry (what
   changed, commits, what wasn't checked), update Current state's template facts, and list Task 11 in
   Open tasks if it isn't done.
7. Tell the orchestrator the branch is ready. The orchestrator reviews
   `git diff main...claude/templates-chat-reduction-5e1661`, merges, tests and deploys per
   [rules.md](../../../rules.md#deploying). **Parts to deploy:** app (templates, redirects, pages),
   **Worker** (its AI builder bundles the templates and the curated list), and **sandbox** if
   `packages/sdk` changed (tasks 8, 10, 11 change it). Remind Bryan about the paid-key limit when
   deploying the Worker, as CLAUDE.md asks.

## Progress

- [x] Task 1: remove ten templates
- [x] Task 2: Jam Tracks into Chord Play-Along
- [x] Task 3: one reader (notes, intervals, chords)
- [x] Task 4: one key signature tool
- [x] Task 5: Score Player hint, Staff Paper name
- [x] Task 6: Rhythm Reading warm-up bar
- [x] Task 7: Trade Fours notes mode
- [x] Task 8: Intonation Drone instruments
- [x] Task 9: Tab Riff Trainer phone centering
- [x] Task 10: harmony rules for random progressions
- [ ] Task 11: Transcribe by Ear chord chart (strong model; may ship later)
- [x] Task 12: pictures, docs, full checks, handoff

## Who should do which task

| Tasks | Model | Why |
| --- | --- | --- |
| 1, 5, 12 | cheapest | Mechanical: a checklist and text changes. |
| 2, 4, 6, 8, 9 | mid | One template each, clear steps, some judgement. |
| 3, 7, 10 | strong, or mid with a strong review | Big merge, new scoring logic, music theory. |
| 11 | strong only | Research, model choice, licences, accuracy measured. |

All tasks touch shared files (`templates.ts`, `seo.ts`, `practice-routes.ts`, `firebase.json`,
`template-images.ts`), so **one worker at a time, in the order above, on this one branch.** Don't
run two of them in parallel. Tasks 1–10 and 12 can ship without Task 11.

## Decisions made while planning (Bryan can overrule)

- **Metric modulation** is not kept in any template (he named Jam Tracks' function as the one to
  keep; the AI builder can make a metric modulation tool on request).
- **Removed, not merged:** the ten in Task 1. Their old addresses go to the nearest remaining tool,
  or to `/templates`. Saved copies people made keep working. What a saved routine step does when
  its template is gone is checked in Task 1.
- **Scale Reader** stays its own tool (not named in the request).
- **Survivors:** `note-reader` and `key-signature-reader` keep their addresses; the others redirect.
- **Keyboard note naming** no longer has a template once Keyboard Note Finder goes (Keyboard Shapes
  covers intervals and chords only).
- **Staff Paper** keeps its file, id and address; only the title changes.

## Notes from the work

_Write here: anything that didn't match the plan, tests deleted and why, the settings lists from
Tasks 3 and 4, the `bench --dry` output, and what wasn't checked._

Worked on branch `claude/objective-bhabha-0a7bc8` (worktree `admin-template-hide-b28871`), not the
branch named at the top; it started from `claude/templates-chat-reduction-5e1661` merged into `main`.

### Task 1

- **Saved routines already coped.** A drill whose template is gone loaded `null`, and the player showed
  "This drill's tool couldn't be found. Skip it, or fix the routine." with the usual Skip and Next drill
  buttons. Now `missingDrillMessage` (`services/routines.ts`) says "This tool was removed from Practice
  Lab. Skip it, or take it out of the routine." when the file is in `REMOVED_TEMPLATES`; unit-tested in
  `routines.test.ts`.
- **`lab.voicings` is no longer in any curated example.** `functional-ear.html` was the only curated
  template using it; `interval-ear.html` (its replacement in `CURATED_EXAMPLES_V1`) doesn't.
  `prompt-variants.test.ts` now lists it with the ones left to the reference. **For the orchestrator:**
  decide whether a template that shows it (`chord-change-minute`, `chord-voicing-lab` or
  `fretboard-shapes`) should join the list.
- `example-picker.test.ts`: the sight-reading request now picks `practice-randomizer.html` (run, not
  guessed), not `sight-reading-listen.html` as the plan expected.
- Tests deleted beyond the plan's list: in `templates.spec.ts` seven tests that open tools **by title**
  (Keyboard Note Finder ×2, Accidental Helper, Echo a Phrase ×2, Focused Practice Timer, Functional Ear
  Trainer), and in `friction-reading.spec.ts` "the sight-reading level test opens on Start…" (by slug).
  `ux-batch-2.spec.ts` lost its Functional Ear phone row. `friction-intonation`'s phone-fit loop keeps
  Intonation Drone only.
- e2e: port 5391 was another session's Python server here; ran on 5487/5488. 12 edited specs plus
  `templates.spec.ts`: everything passed except tests of Jam Tracks (Task 2 was underway) and the
  placement test above (deleted). Five failed only under load and passed alone (two offbeat metronome
  tests, two theory-hints 1280 px rows, ux-batch-2 count-in).

### Task 2

- **The manifest allows at most 16 settings, and Chord Play-Along already had 16** (and a description
  of at most 300 characters). So `scale` is a setting (it has to be, for `RETIRED_PRESETS` and
  `RETIRED_KEYS`), but **"Simpler scale (pentatonic)" is not**: it is on screen under Advanced and saved
  by the tool, not presettable. To make room for `scale`, **"Chord sound" (`sound`) left the manifest**:
  it is still on screen and still saved, but a routine or lesson can no longer preset it (the starter
  routine's `sound: "piano"` was dropped; piano is the default). **For Bryan:** fine, or would he rather
  another setting gave way?
- The scale follows **each chord** (the plan's words), not the key: m7 → Dorian, 7 → Mixolydian, maj →
  major, m → Aeolian, m7♭5 → Locrian, dim → diminished, aug → whole tone, mMaj7 → melodic minor; the
  pentatonic swaps major-type scales for major pentatonic and minor-type for minor pentatonic. So over
  the Rock vamp's B♭ it shows B♭ major, and over the Minor vamp's A♭ it shows A♭ major. That is a common
  chord-scale reading but not the only one (B♭ Lydian would match the key's E).
- Not carried over from Jam Tracks: its fourteen feels (Chord Play-Along's own nine grooves stay), the
  cycle of fifths and Starting key orders, and "Each key: once, twice, four times" (one time around the
  progression per key; type the vamp twice for two). Vamp grooves: Dorian and Fusion use Funk, Minor
  uses Pop (Jam Tracks' hip-hop has no match), Fusion's bass is Roots.
- Tests: `generate.spec.ts`, `jam-clicks.spec.ts` and `clock-start-webkit.spec.ts` point at
  `chord-play-along` with no other change; `ux-batch-2`'s tempo-after-reload row uses its slug. In
  `friction-playalong.spec.ts` the Jam first-screen test was deleted (it checked Jam-only controls:
  vamp, feel, order, times); the keys test became a Chord Play-Along test (vamp example, up a 4th,
  scale line per chord, fretboard, random keys never repeat), plus the plan's keyboard test.
- Checks: typecheck, the standard vitest set (820), and friction-playalong, jam-clicks,
  clock-start-webkit, generate, ux-batch-2, phone-fit: 116 passed (the pentatonic tick missed once as
  the frame grew; it now presses Space, two runs clean).


### Task 3

Settings of the three readers before the merge (key: type, default; options):

- **note-reader** (version 3): `clef` select, treble (treble, bass, alto); `accidentals` boolean, false;
  `mode` select, practice (practice, race); `range` select, one (staff, one, ledger); `race` select, 20
  (20, 60s); `input` select, keys (keys, midi, mic); `octave` select, any (any, exact).
- **interval-reader** (version 2): `clef` select, treble (12 clefs); `numbers` text, "2 3 4 5 6 7 8";
  `compound` boolean, false; `qualities` select, basic (basic, all); `direction` select, up (up, down,
  melodic, harmonic, any); `keysig` boolean, false; `keyMost` number, 4 (1 to 7); `answer` select, auto
  (auto, single, split); `mode` select, practice (practice, challenge); `challenge` select, 60s (60s, 20q).
- **chord-reader** (version 2): `clef` select, treble (12 clefs); `types` select, triads (triads,
  major-minor, sevenths, common, suspended, all; the screen also offers custom); `inversions` boolean,
  false; `figures` boolean, false; `keysig` boolean, false; `keyMost` number, 4; `voicing` select, close
  (close, spread, mixed); `names` select, letter (letter, german, solfege, solfege-ti); `mode` select,
  practice (practice, challenge); `challenge` select, 60s (60s, 20q).

What was done, and what differs from the plan:

- **There is no `lab.settings.set`.** The mode buttons start the chosen mode and remember it in the
  tool's saved data (`read`), so the tool opens where you left it. A routine or lesson opens the mode its
  `read` setting names.
- **16 settings at most, 21 wanted.** The manifest has `read`, `clef`, `mode`, `race`, four `Notes:`
  settings (`accidentals`, `range`, `input`, `octave`), four `Intervals:` ones (`numbers`, `compound`,
  `qualities`, `direction`), three `Chords:` ones (`types`, `inversions`, `figures`) and `keysig`.
  **Left the manifest** (still on screen under Advanced and saved per mode): "Most sharps or flats in
  the key" (`keyMost`), interval "Answer with" (`answer`), chord "Grand staff voicing" (`voicing`) and
  "Note names" (`names`). A routine that set them for the old tools now gets the defaults.
- **One timed-length setting.** The readers' `challenge` (60s, 20q) and Notes' `race` (20, 60s) are one
  setting, `race` ("Race or challenge": 20 questions or 60 seconds, default 20). `RETIRED_KEYS` maps
  the old tools' `challenge` to `race`; "20q" isn't an option, so it falls back to the default "20",
  which means the same. **Change:** Intervals and Chords now start at 20 questions, not 60 seconds,
  for someone with no saved choice. `mode` keeps practice, race and challenge; anything but practice
  starts timed.
- **Clefs.** `clef` has the 12 clefs; Notes has only treble, bass and alto, so it uses alto for tenor
  and baritone C, bass for baritone F and sub-bass, and treble for the rest.
- **Structure.** Each old tool's markup is in a `<template>` and is put on the page only while its mode
  runs, so ids stay as they were (no prefixes needed, and the tests' selectors still work). Each old
  script runs in its own function with a `lab` of its own: saved data in its own slot
  (`{ read, notes, intervals, chords }`), the settings it understands, and its listeners, timers and
  microphone dropped when another mode starts. Each mode's CSS applies only while it shows. Note
  Reader's saved data from before (no `read`/`notes` keys) is read as the Notes slot.
- **Saved progress of Interval Reader and Chord Reader is not carried over** (best streaks, challenge
  bests, per-interval accuracy, custom chord set): it is stored under the old tool ids, and a tool can
  read only its own. Review items from recent sessions are per tool too.
- The session result (`lab.result`) is the current mode's: switching modes starts a new count.
- `seo.ts`: title "Note, Interval and Chord Reading Practice", description, trains and example rewritten.
  Search details gained the intervals and chords sentence; template-match gained interval and chord words.
- **Where the switch sits.** On a phone it is a row of its own at the top. On a wider screen it sits at the
  start of each mode's own top row (beside Race or Challenge and the counts): as a row of its own it
  pushed Note Reader's keyboard 28 px below the first screen at 1280 × 800 (`merge-note-reader` checks
  that the keys are on the first screen).
- Tests: `staff-reading`'s interval and chord tests open Note Reader and press the mode button; two new
  tests (the three buttons on screen, each shows its own question; the buttons fit one row at 375 px).
  `theory-hints` checks Note Reader's Intervals and Chords in place of the old tools.
  `merge-note-reader` reads the Notes slot of the saved data. `hints.test.ts` reads chord symbols from
  `note-reader.html`.
- Checks: typecheck; the standard vitest set (713 in the run of `templates`, `library`, `services`, the
  SDK hints and the protocol); `staff-reading`, `theory-hints`, `merge-note-reader`, `settings` and
  `phone-fit`: 126 passed (after the switch moved into the top row; `staff-reading`, `merge-note-reader`
  and the Note Reader rows of the others run again after that change).

### Task 4

Settings before the merge:

- **key-signature-reader** (version 2): `clef` select, treble (treble, bass, alto, tenor, grand,
  treble-8); `kinds` select, both (sharps, flats, both); `modes` select, major (major, minor, both,
  pair); `most` number, 7 (1 to 7); `none` boolean, true; `names` select, letter (letter, german,
  solfege, solfege-ti); `mode` select, practice (practice, challenge); `challenge` select, 60s (60s, 20q).
- **key-signature-writer** (version 3): `clef` select, treble (treble, bass, alto, tenor); `kinds`
  select, both; `modes` select, major (major, minor, both); `most` number, 4 (1 to 7).

What was done, and what differs from the plan:

- Same structure as Task 3 (the builder was reused): Read and Write are `<template>`s, each script in
  its own function with its own saved slot (`{ task, read, write }`; the reader's earlier data is the
  Read slot). The switch ("Name the key", "Write the signature") is a row of its own above the mode,
  in both modes and on every screen size: Write has no top row to put it in.
- Settings: `task` added; `clef`, `kinds` and `modes` are shared. Write has no grand staff or guitar
  clef (it writes in treble then) and no "pair" (it asks major or minor then). The two tools' `most`
  had different defaults (7 to read, 4 to write), so Write has its own **`writeMost`**, and
  `RETIRED_KEYS` maps the writer's `most` to it. Read's own settings got a "Read:" prefix.
- **The writer's saved best streak and choices are not carried over** (stored under its old id).
- `prompt-variants.ts`: `key-signature-reader.html` replaces the writer in `CURATED_EXAMPLES_V1`.
  **For the orchestrator:** the writer was 334 lines; the merged file is about 1,700, so the AI
  builder's prompt grows (see the `bench --dry` output under Task 12).
- `seo.ts`: the page is now "Key Signature Practice – Read and Write Them"; search details no longer
  call the writer a separate tool.
- Tests: the writer's two `friction-theory` tests and its `templates.spec.ts` test open the merged tool
  and press "Write the signature"; the first-screen check runs in Write; `theory-hints` checks Write.
  New test: both buttons visible without opening Settings, and each shows its own question.
  `window.current` can be set as well as read, as the old writer's tests did.
- **Phones.** The switch's row pushed Read's hardest screen (grand staff, both keys named, a wrong answer's
  four-line explanation) up to 26 px past one iPhone screen in `phone-fit`. To pay for it, on phones only:
  Read's parts sit 4 px apart (was 8), the grand staff is drawn at 0.95 (was 1.1), the switch's buttons
  are 36 px tall with 2 px under them. **For Bryan:** a slightly smaller grand staff on phones; say if
  he'd rather the switch went somewhere else there.
- Checks: typecheck; the standard vitest set (787 in `templates`, `library`, `services`, `generator`,
  `protocol`, SDK hints); `friction-theory`, `theory-hints`, `staff-reading`, `phone-fit` and
  `templates.spec` rows for key signatures: 22 passed, and the grand-staff phone test passed three
  runs in a row.

### Task 5

- Score Player (version 6): the line is `#staveHint` under `<lab-sheet>`. It counts staves from
  `info.staves` (a piano part has two staves, so "two or more staves" is staves, not parts) and
  reads `sheet.isolated` on load and on the isolate event.
- The new check sits in the sample-score test in `friction-media.spec.ts` (where the sample score is
  opened), not a separate Score Player test.
- Staff Paper (version 2): only its card and heading say "Print Blank Staff Paper". `seo.ts` keeps
  "Printable Staff Paper". `print-and-rows.spec.ts` and `tests/live/template-admin.spec.ts` expect the
  new title.
- Checks: `friction-media`, `print-and-rows`, `score-player` and `phone-fit` passed in one run of 152
  tests (with Tasks 6 and 7).

### Task 6

- Rhythm Reading (version 3). Warm-up taps flash the pad and sound, and still don't count. The
  phase line counts down from the bar's real beats. The rhythm card gets `.warmup` (a dashed
  `--lab-line` outline) in the listening bar and `.counting` (an accent outline) from the first
  scored bar, with `lab.announce("Scoring now")` once.
- One-take mode keeps "Not yet: wait for bar 1." as the plan says (it has no warm-up bar).
- `seo.ts` example and `search-details.ts` said "listen once": both now say tap along through the
  warm-up.
- Checks: `friction-rhythm` (with the new test), `ux-batch-2`, `phone-fit` passed. The polyrhythm
  trainer test in `friction-rhythm` failed once under load and passed alone (not this task's file).

### Task 7

- Trade Fours (version 4): mode `notes` "Echo the notes (it listens)", setting `startNote` (C D E F G
  A B♭, default C), and an on-screen "Tap the rhythm" / "Play the notes" row. "Starts on C" sits in
  the turn card the whole time in notes mode.
- The melody comes from `lab.randomizer.seeded(seed).melody(...)` with the level's rolled rhythm, in
  MIDI 57–74; its first note is moved to the starting note nearest the middle of that range.
- Notes are heard with `lab.mic.onPitch`: a new note is a pitch held within 60 cents for 80 ms (the
  same note again after 150 ms of silence).
- `matchPhrase` is pure, between `/* phrase-math:start */` and `/* phrase-math:end */`;
  `templates/trade-fours.test.ts` runs it (8 cases, the plan's six plus "a beat late scores 0" and
  "one played note counts once").
- **No MIDI input:** Sing-Back has none, so per the plan none was added. The manifest asks only for
  the microphone.
- `tuner-offer.ts`: Trade Fours left `NO_TUNER`, so the app now offers a tuner there.
- Checks: the unit test; `friction-timing` (new test: both buttons, "Starts on C", a phrase played
  back an octave low scores "Got it", no console errors from the tool) and `phone-fit` passed.

### Task 8

- `lab.sound.drone` could not take an instrument, so it now has an `instrument` option. Only
  instruments rendered as sustaining (`sustain: true` in `sound-catalog.ts`: organ, the strings, choir,
  winds and brass) are allowed; any other name throws, as an unknown instrument does for `note`.
- How it loops (`packages/sdk/src/drone-loop.ts`, pure, with `drone-loop.test.ts`): copies of the
  sample's steady middle (from 0.6 s, stopping 1 s before the end, so no attack or release), each
  fading in over 0.5 s while the one before fades out. A timer on Tone's context schedules copies
  1.5 s ahead. The waveform plays until the samples load, then fades out (and stays if they can't
  load: the drone never goes silent).
- Exact tuning: the nearest rendered note is played at `playbackRate = frequency ÷ that note's
  frequency`, so 330 Hz is 330 Hz, not E4. `setPitch` ramps every copy's rate the same way.
- Intonation Drone (version 5): Tone has "Plain tones" (default triangle) and "Instruments": organ,
  strings, cello, viola, double bass, choir, flute, clarinet, French horn. The added notes use the
  same sound. The description lost "and let it step through the keys" to stay under 300 characters.
- **Not heard by anyone yet** (tests are muted). **For Bryan:** listen once for a seam every ~2.7 s
  where the copies cross; if one is audible, a longer overlap is a one-number change in `loopPlan`.
- Checks: typecheck; vitest `packages/sdk` and `templates` (821 passed); `friction-intonation` with the
  new test (it failed once on the first run after the SDK change, then passed 7 times in a row,
  alone and with the whole spec).

### Task 9

- `<lab-tab>` had no way to mark a bar, so it gained `.playing(bar)` (a soft `--lab-surface-2` band
  drawn under the loop's shading) and `.barElement(bar)` (that band). Documented in `REFERENCE.md`.
- Tab Riff Trainer (version 6) follows the bar, not the note. When the tab scrolls in its own box (a
  phone), the bar's band is centered with `scrollTo` on the box (not `scrollIntoView`, so the page
  never moves), smooth unless reduced motion is on. Wider screens, where the tab doesn't scroll in
  a box, keep the old "nearest" behaviour. A touch, wheel or press on the tab pauses this for 3 s.
  A loop jumping back changes the bar, so its first bar is centered again.
- The phone box stays 180 px: at 375 × 667 Start and the tab are both on screen and the current
  line shows whole.
- **Mismatch:** the plan's test waits for bar 3, but the built-in riff has two bars (one per line on a
  phone). The new `tests/e2e/tab-riff-phone.spec.ts` waits for bar 2, on the second line.
- Checks: typecheck; reference coverage; the new test 5 runs in a row; Tab Riff rows of
  `friction-chords`, `excerpts`, `excerpts-mobile`, `quick-wins`, `phone-fit` (11 passed).

### Task 10

- The rules are `followsHarmony(chords, { mode, level, locked })` in a new
  `packages/sdk/src/harmony-rules.ts` (not in `randomizer.ts`, to keep that file readable). It returns
  each broken rule with the chords it is about.
- How the roll keeps them: common patterns whose own steps break a rule in this level are skipped;
  the fill-in for locked phrases weighs only chords that flow; then a mending pass (no random draws,
  so seeds still repeat) swaps unlocked chords, never the first, for the diatonic chord that breaks
  the fewest rules; color's swaps go in only if they add no broken rule.
- Readings the plan left open, decided here:
  - Rule 4's "IV" is major's IV. Minor's own iv has no rule (i–iv–VI–V stays).
  - Rule 3's "vi" includes minor's VI (i–V–VI–iv stays).
  - Rule 6: "at most one outside chord in any four in a row"; a secondary dominant's target is
    diatonic, so "two outside chords side by side" never happens.
  - Rule 5: the last chord is V, V7, IV, IVmaj7, iv, iv7 or ♭VII. vii° no longer ends a progression
    (it must go home, so it can't be last).
  - Rules apply inside the progression; the loop back to the first chord is only rule 5.
- Four common major patterns now roll only where they fit: I–IV–V–IV and I–V–IV–V (V–IV, "simple"
  only), I–ii–IV–V (ii–IV) and I–IV–vi–V (IV–vi). Two were added to keep the variety:
  I–vi–iii–IV and I–iii–ii–V. **For Bryan:** say if he'd rather those four stayed.
- No pinned-seed test needed new values.
- When locks leave no way to follow every rule (I, locked ii, then two chords), the roll breaks the
  fewest it can: one, next to the lock.
- Template (version 3): an outside chord's small line says "Pulls to Dm" (secondary dominant) or
  "From C minor" (borrowed) instead of "Secondary dominant" / "Borrowed". No new e2e test for it:
  which chords come out depends on the roll.
- Checks: typecheck; `randomizer.test.ts` and the new `harmony-rules.test.ts` (31: one test per rule
  over 500 rolls per level and mode, lock cases, and the checker catching each wrong turn); reference
  coverage; `friction-reading`, `computer-keys`, `phone-fit` rows for the randomizer (4 passed).

### Task 12

- **Pictures** re-shot (headless, muted) for Chord Play-Along, Note Reader, Key Signatures, Trade
  Fours, Rhythm Reading, Score Player and Tab Riff Trainer, with their thumbnails. Staff Paper's
  picture came out the same (its heading isn't in the crop). New headlines: "Read notes, intervals and
  chords" and "Read and write key signatures".
- **`npm run bench -- --dry`** (at `0ec90ec0`):

  ```
  full        37 examples  1,514,335 UTF-16 units  ~379k–505k tokens
  curated-v1  13 examples    712,991 UTF-16 units  ~178k–238k tokens  52.9% smaller
  full        recall 100.0%  fully covered 12/12
  curated-v1  recall 97.0%   fully covered 11/12  missing: lab.randomizer (c-randomizer)
  ```

  At the branch's start (`3a286faa`) curated-v1 was 657,506 units: **+55,485 (+8.4%, about 14k
  tokens)**, mostly the merged key signature tool replacing the 334-line writer. **For the
  orchestrator:** `lab.randomizer` is missing from curated-v1, but it was before this branch too
  (neither swapped example used it). `lab.voicings` has no curated example since Functional Ear went.
- **Count:** `ls templates/*.html | wc -l` is 37, as planned.
- **Docs:** `templates/README.md` matches the 37 files; `docs/code-architecture` gives no count;
  `app-store-listing.md` and `docs/features/` name no removed template; the tool ideas proposal now
  says what the reduction removed; `docs/README.md` lists this plan as done except Task 11.
- **Full checks** (each through `heavy.sh`): typecheck clean. Vitest: 2,339 passed, 1 failed:
  `scripts/bench-plan.test.ts` expects curated-v1 under 40% of the full prompt. It is about 47% now:
  the full arm lost 14 templates and two curated examples grew (Key Signatures +21k characters, Chord
  Play-Along +7k). I raised the line to 50% with a comment. **For the orchestrator:** keep that, or
  revert it and trim the curated list. Worker vitest passed. Playwright: 774 passed, 5 skipped,
  3 failed under load (Polyrhythm 3 against 2, spaced-repetition quiz, Looper Pause/Play). All three
  are templates this branch didn't change and pass when re-run alone; the Looper spec passed 22 of 22
  after. The Looper test also passed with main's `sound.ts` and `samples.ts` swapped in, so the drone
  change isn't the cause.
- **Handoff:** In flight line removed, Work in progress row and Open tasks updated (Task 11 open),
  Log entry added.
