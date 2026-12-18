# Song Studio 3: handoff (search term: SONG-STUDIO-3-HANDOFF)

Written 18 December 2026 when the account ran out of usage, for the next session on the other account.
Bryan's request and his three follow-ups are quoted in [the plan](../plans/song-studio-3.md).

**Where the work is.** Worktree `.claude/worktrees/song-studio-3`, branch `claude/song-studio-3`. Work only in
that worktree.

**Bryan's last word on it:** "Isn't 55% not good enough?" The benchmark score must keep going up; do not
call the transcription done at the current number, and do not loosen the grade to raise it.

## State right now (18 December, second session, Claude Opus 5.5)

- Resumed from the handoff. Done since: the hi-hat line (`3658c2b7`, separated band score 60 to 66, held-out
  hat F 90 to 96), main merged in (`3ad2eb43`), the bench decodes a whole band as the app does and the docs carry
  the new numbers (`5bc5f0c1`). Song Studio's human task E29 is now **E30** (E29 was taken on main).
- Tested on `5bc5f0c1`'s code: tsc; unit tests for sdk, protocol, templates, sandbox, bench (1,646 passed; a
  randomizer timeout passed alone); `song-studio`, `media-open`, `usability` browser tests (79 passed, 2 skipped).
- **Open:** (a) a Fable 5.2 subagent is reviewing `git diff main...claude/song-studio-3`; fix what it finds.
  (b) `apps/web/src/i18n` fails until the new description and instructions are translated: the five languages
  are written in the orchestrator's shared notes folder as `song-studio-3-i18n.json`; the i18n session holds
  `apps/web/src/i18n/` and was asked (18 Dec) whether to apply it here with `npx tsx scripts/i18n.ts apply`.
  (c) Then ship (step 7 below). `ToolFrame.tsx` and `packages/sdk/REFERENCE.md` claims were released to U8
  (one press does it), which edits other lines of both: whichever merges second merges main in.
- Claims are held by this worktree (label "… Song Studio 3").

## Next, in order

1. **Note fitting is finished** (`fitToSound` in `apps/web/src/sandbox/note-lines.ts`, commit after the
   WIP one): the experiment lines are gone and two unit tests cover it. One instrument alone: a note
   ends where its sound falls away; a struck or plucked note starts where its sound jumps (the model
   hears a bass 27 to 53 ms late); a bowed or blown note keeps the model's start. Band bench,
   separated: 55.0 to **59.1** (Maybe 59 to 72, its bass 53 to 86). Round-trip report unchanged in its
   headline (53/58/44 exact, 55/58/48 human), onset-and-offset F up (human 65 to 69). Moving every
   start, with no struck test, lowered onset F on the solo clips (83.5 to 81.2), so it was dropped.
   The round-trip sets are 6 to 18 clips and one bar-line flip moves a set by 7 points: judge a change
   there by the continuous columns (Onset F, Onset+offset F, Length, Place), not the headline alone.
   Nothing to do here; start at 2.
2. **Hi-hat line** (`apps/web/src/sandbox/drum-hits.ts`), the next largest loss. Found: far too many hats
   are heard (355 against 116 true in Maybe, 596 against 217 in the Battle Theme). Two causes. A
   cymbal's ring wobbles and each wobble counts as a hit; and a kick or snare alone also rises in the
   7 to 10.5 kHz band, so a hat is written under most of them. The Battle Theme's hat is an open hat on
   every beat whose sample swells for 90 ms, so its hits are heard a sixteenth late and never on the
   beat (hat F 2 %). Idea not yet tried: count a hat only by how far the band rises out of the dip
   before it (as `rises()` in note-lines.ts does), and place it where the rise begins. Check against
   `apps/web/src/sandbox/drum-hits.test.ts` and `npx tsx tests/bench/song/drums-check.ts`.
3. **Drum placement is done**: each hit is written on its nearest sixteenth (`drumPart` in
   `packages/sdk/src/song/score.ts`, with a test). Band bench, separated: 59.1 to **59.9**.
4. **Other leads**, smaller or harder: Overture's bass (only 84 of 173 notes heard within 90 ms); the
   tune from the "other" stem (pitch and place 49 to 65 %: octaves, accompaniment written in rests,
   repeated notes merged); the unseparated mix (Maybe read as 6/8, the Battle Theme at half tempo).
   The bench decodes the melody and bass lines with `rise` and the app's worker does not
   (`tests/bench/roundtrip/pipeline.ts` against `transcribe-worker.ts`): make the bench match the app.
5. **Test.** `npx tsc -p tsconfig.json --noEmit`; `npx vitest run packages/sdk packages/protocol templates
   apps/web/src/sandbox tests/bench`; `npm run test:e2e -- tests/e2e/song-studio.spec.ts
   tests/e2e/media-open.spec.ts tests/e2e/usability.spec.ts` (run `caffeinate -u -d -t 900` beside it);
   `npm run checks`; the full Playwright suite before a deploy. Do not edit source while a browser run
   is going: two of four failures in one run were edits landing under it.
6. **Docs.** Bring the numbers in [the plan](../plans/song-studio-3.md) and
   [the feature doc](../features/song-studio.md) up to date (re-run
   `scripts/heavy.sh npx tsx tests/bench/roundtrip/band-report.ts`); write
   `docs/log/2026-12-18-song-studio-3.md`; replace the Song Studio lines of `docs/status.md`; add the
   headless-WebKit gotcha below to `docs/gotchas/testing.md` (another session held that file).
7. **Ship** under the standing OK if no issues: review `git diff main...claude/song-studio-3`, merge into
   `main` (the six-moves session also changed `ToolFrame.module.css`; human-task ids E30 and C25 may
   collide), `npm run checks`, `node scripts/deploy.mjs row …`, then
   `node scripts/deploy.mjs release sandbox,worker,app` (the protocol and host changed, and the SDK).
   Phones get the new template only with a new app build. Tell the "Main Chat" orchestrator at the
   merge and at the end. `node scripts/claim.mjs clear`.

## Done (all in the WIP commit)

- **The tool, version 4** (`templates/song-studio.html`): one card, one view at a time (Chords, Lead
  sheet, Full score, Instruments), its own Play and waveform, Fix timing and Save as panels that open on
  a press, everything else in Settings. The app's player is tucked away (`compact`, add-only in
  `packages/protocol/src/media.ts`; `MediaPanel.tsx`, `ToolFrame.tsx`).
- **The benchmark Bryan asked for**: four CC0 full scores with drums (`tests/bench/roundtrip/scores/`),
  played to audio, heard by the app's own code, graded against the score (`band.ts`, `band-report.ts`,
  `tests/bench/band.test.ts`). Score before today's last change: mix as opened 17 %, separated 55 %.
- **Drums set the bars** (`rhythm.ts`: kick, snare and backbeat evidence, set by hand; `score.ts`: the kit
  counts whether or not its part is written). Separated score went from 32 to 55.
- **Bar count**: a last chord ringing on is not another bar (`soundingBars` in `score.ts`).
- **An independent review's findings, fixed**: the quick Play (Safari) no longer falls back when video
  commands share the counter; Half and Double tempo are off when the other timing fixes are; the weight
  learner keeps the hand-set drum weights; the tucked player shows Close on an error; a loop stays on
  the same stretch of the recording when the bars move; a slow score draw can't land over a newer one;
  nothing is saved before last time's settings arrive; the bar count is the same without a drum part.
- **Browser test failures, fixed**: a save refused as "Too many requests" goes again by itself; the
  staves are named above the full score ("Staves, top to bottom: …").

## Not done, known

- Review item left: "Another song", then the same file again before it was ever played, leaves the start
  card up ("Back to the song" still works). No signal from the player tells the two apart.
- The last Song Studio browser run had one failure, a test-only locator (`Full score` now `exact`); the
  fix has not been run. Nothing has been run since `fitToSound` went in except tsc, the note-line, song
  and bench unit tests (all passed) and the two benches.
- `lab.export` could retry a refused request in the SDK itself, as `lab.save` and `lab.memory` do, so
  every tool gains it; only Song Studio does it now.

## Tried and dropped

Drum hits from the unseparated mix (the detector fires on guitars and pianos); a higher `chart` weight
(breaks Maybe); the band-melody decoder on the "other" stem (flipped Movin' On's bar line); trimming only
silent rows at a note's end (the note's last rows are the next note's attack, so nothing was trimmed).

## Needs Bryan

- **E30** in [human-tasks](../human-tasks.md): run the benchmark through the real separation service
  (spends Modal credit), and whether to try Beat This! for beats (a download, measure only is advised).
  All numbers so far use perfect stems, so they are a ceiling for real songs.
- **C25**: press Song Studio's Play on a real iPhone, in Safari and in the app. Headless WebKit ends a
  `<video>` playing an MP3 at once, so no test here can show it.

## Leave alone

The stems limits and prices; the main checkout's branch; `.env` files; pushing. Tests make no sound.
Scratch scripts and logs were in a session folder that does not survive; nothing needed is only there.
