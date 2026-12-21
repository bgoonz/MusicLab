# Handoff

The one running note for whoever works on Practice Lab next (1 to 3 agents at a time). Read it top to bottom
before you start.

**How to update it** when you finish a stretch of work, in the same commit as the work:

1. Fix anything under **Now** that your work changed.
2. Squeeze the entry under **Latest** into one or two lines at the top of **Recent**. Git has the detail.
3. Write your own **Latest**: what changed and why, what is live, what is left, and the exact next step.
   This is the only part written in full detail.

Two agents finishing at once each add their own **Latest** heading; the next one squeezes both. Keep the file
under about 150 lines: drop the oldest **Recent** lines past 30.

## Now

- **Live** (21 Dec, 00:30 UTC) — App `d58ae3d7` includes the admin directory. Worker and sandbox are on My files (`a6219ac0`). See [rollback](docs/rollback.md).
- **Who is on what** (one line each; add yours before you start, remove it when you stop). All paused on 19 Dec,
  about 22:20 local, when Bryan switched Claude accounts. State and order are in
  [Pick up here](#pick-up-here-19-december-2026-2220-local).
  - Orchestrator (Claude Opus, main chat, 20 Dec): everything finished is live (`62f462fd`). The Song Studio stems stack was merged by the Song Studio session (`0f163762`) and is live on `7145e705`.
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). E30, E31, A32 and most of section E
  were decided on 20 Dec (see Latest). Still open: E14 (admin panel), E29 (translation), C26, C22 and C25 (phone checks).
- **My files sync** (Bryan, 21 Dec): through the musician's own Google Drive or Dropbox, website and apps; not scheduled. [Plan](docs/plans/my-files-sync.md).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

## Pick up here (19 December 2026, 22:20 local)

In this order. From 21 Dec, finished work goes on main and live only through `npm run land -- <parts|none>
"<what>"` in its own worktree: one landing at a time, checked on the exact commit, then deployed
([Deploying](docs/rules.md#deploying)). Never merge into main by hand.

1. **Card fix:** live on app `486194e8` (20 Dec 03:30 UTC), Community cards checked. Done.
2. **Page-reload fix:** live on app `85eb20da` (20 Dec 03:59 UTC); full suite passed on `779be262`. Branch tagged `archive/claude/hopeful-albattani-e8e00c`. Done.
3. **Your tools link** (`8b12503e`, T3 Code): a link beside Build on the Library in place of the sidebar entry. Its
   test state isn't known here; ask T3 Code or run the suite.
4. **Song Studio transcription:** live on sandbox and app `a5b347ad` (20 Dec 04:33 UTC), golden path 21 of 21; Bryan OK'd it. Done.
5. **Template refactor:** release A (the metronome) live on `cfd2e22e`; release B ready on `claude/template-refactor-511756`, handed to the orchestrator to merge and deploy (sandbox, app). See Latest.

**Bryan decided on 19 December:** tool pictures on at $4 a month; people who build with credits pay for the picture
inside the one build cost, with no separate line, and the totals shown must include it.

**Waiting on Bryan:** E30 and E31; phone checks C22 and C25 on TestFlight build 41; releasing
iOS 1.0.2 (38) once Apple approves it. Build 42 waits until these releases are out.

**Known test faults**, on old code too: a scripted click lost just after a page scrolls (see Latest);
`listening-latency` and `settings.spec.ts:20` under load. The release checks rerun failures alone themselves.

**Leftovers:** a dev server on port 5293, running since 16 December from a deleted worktree (pid 36331), needs
Bryan's OK to stop. Archived and done: guitar chord shapes (live on `0822a9e0`). Archive the Sunburst chat once
item 1 is live.

## Recent

- 21 Dec — Page shimmer (`PageShimmer.tsx`): a faint band across bare page background on open and every 5 min, none on pages with an iframe; wide-screen fix landed. Nothing left.
- 21 Dec — `land` merge train (`land.mjs`, `land-queue.mjs`, `land-merge.mjs`): waiting branches land as one release run; HANDOFF.md/rollback.md conflicts keep both sides. Next: watch `land.jsonl` for `train` lines.
- 21 Dec — Song Studio: a separated song's band written part by part (`takes=`, keys F1 0.63 → 0.80), landed; Modal notes redeployed. Next: check a separated song writes its band part by part.
- 21 Dec — Song Studio separation is BS-RoFormer on Modal (`practice-lab-stems` v8, seven parts), Demucs removed. Next: Bryan separates a real song on the live site.
- 20 Dec — My files: the account remembers the website's folder (`UserSettings.filesFolder`, "Choose Documents again"); app gaps: New folder, Add to calendar. Next: Bryan's report after a cache clear.

- 20 Dec — About page wider on desktop: from 861px up /about is 1120px wide (hero beside a bigger drawing, cards in rows of three), CSS only in global.css (`.about-wide`), landed with the app part. Nothing left.
- 21 Dec — Agensi developer skills (Codex, `codex/agensi-docs`): three free developer skills submitted for review; next, check Creator Studio after moderation.
- 20 Dec — Song Studio: separate first, then notes? Measured on the eight band songs (bass and drums out is best; keys F1 0.63 → 0.80); Bryan decides whether to build it, after BS-RoFormer goes live. See tests/bench/band/README.md.
- 21 Dec — Admin directory and navigation live on app `d58ae3d7` (merged `49352163`). Next signed-in check is the workspace in Modal → Usage and billing. Details in `d865cd55`.
- 21 Dec — My files as the hub, the matching-file chooser and `lab.files` (`357a8d6e`). Desktop folder and Safari checks in `a6219ac0`.

- 20 Dec — Subtle page glow (`PageHeader glow=…`, `.page-glow` in `global.css`) on the main pages, live (app, `a737e870`). Next: a real-iPhone look in dark mode. Detail in the commit before `a737e870`.
- 20 Dec — Test-trim tool bugs (Timing Trainer listener leak, Loop a Passage keyboard resize loop, Rhythm Reading 1 px) and Polyrhythm Tap / Staff Reader phone fit, live on `7145e705`. Next: Song Studio's test cut. Detail in `c47090dd`.
- 20 Dec — Song Studio: Notes by MuScriptor live on `7145e705` (merged `0f163762`; Modal `practice-lab-notes`, free with caps, off switch `NOTES_MONTHLY_MAX`). Waiting for Bryan's live test; BS-RoFormer separation left uncommitted on `claude/muscriptor-local`. Detail in `9ea7e802`.
- 20 Dec — Bryan's decisions on section E of the task list, written under each item in
  [docs/human-tasks.md](docs/human-tasks.md); eight items queued for their own branches. Detail in `4e040510`.
- 21 Dec — Land queue, landed as `4ae8851f`: `npm run land -- <parts|none> "<what>"` is the only way onto main (one
  landing at a time, release checks once on the landed commit, counted from the last passing release; one release
  suite at a time). On a branch run only `npm run checks` and `npm run e2e:changed`. Watch `land.jsonl` and
  `checks/flaky.log`; a full suite alone on a quiet Mac hasn't been timed yet (expected about 15 min).
- 20 Dec — Codex's [Aria sheet-music plan](docs/plans/aria-sheet-music.md): 34 decisions by reach, the last
  seven studies; no product change. Next for Bryan is [E32](docs/human-tasks.md#e32).
- 20 Dec — Test trim round 2 merged as `ba9b26ee`, full release checks passed. Song Studio test trim remains.
  The tool issues it found were addressed in `ea2311f8` and merged in `a0a7d4b2`. Prior detail in `33d9915b`.

- 20 Dec — Template round 4 (releases A and B) live on `62f462fd`: seven tools off the list, reworked templates, automatic sound check, every tool fits a phone. Left: Polyrhythm Trainer in Tap mode and Staff Reader after a wrong interval run ~56/~65 px past a phone screen; Key Signatures' grand-staff answers want a real-phone look. Detail in `80ae5c5f`.
- 20 Dec UTC — Test throughput merged (`c8085aeb`): heavy.sh load gate, suites size themselves (2–6 workers), failures rerun alone; watch `checks/flaky.log`. Detail in `f5cdc45f`.
- 20 Dec — Song Studio: Stems screen, MuScriptor (private, CC BY-NC weights), ringing notes on three branches in `~/Developer/pl-stems-view` (`claude/song-sustain` → `claude/stems-view` → `claude/muscriptor-local`), not merged; Modal service not deployed (E31.3). Detail in `793781b9`.
- 20 Dec UTC — Test trim merged (`claude/trim-tests`): smaller bench runs in the suites, no unit timeouts, five duplicate browser tests gone; larger cuts wait for the template refactor ([report](docs/proposals/test-trim.md)).
- 20 Dec — Mic on every AI prompt and Customize with AI in the tool bar (`claude/voice-input`), released in the 20 Dec Library merge (`8beb70bd`). Not yet tried with a real voice in Safari or on an iPhone. Detail in `5068f61c`.
- 20 Dec UTC — Release checks run only the browser specs a change can reach (`scripts/release-select.mjs`); full suite when the map can't be trusted. Branch `claude/release-affected-tests-ef24d3` (since merged, `8acaa9f5`). Detail in `667e0297`.
- 19 Dec — New look, shorter pages, drawn tool pictures, live on `55b65ec5`; Community card fix `68a93b42` was
  waiting for its app deploy. Detail in `f7aa7357`.
- 20 Dec UTC — Codex's [live-band rhythm research](docs/proposals/live-band-rhythm.md) (report only).
- 20 Dec UTC — Guitar and ukulele chord shapes live on `0822a9e0`, golden path 21/21. Bryan's guitar check
  and the latency test notes are in `5925f75b`.
- 20 Dec UTC — Codex wrote [the Song Studio plan](docs/plans/song-studio-transcription.md). Local fixes first,
  no spending or model distribution. The two timing probes are in `032c4cbe`.
- 20 Dec UTC — Song Studio Stop works during lead-sheet sample loading, live on app `17dddc29`.
  Phone build 42 is pending. Test details and prior open items are in `36fccdbb`.
- 19 Dec: Song Studio release B live on `ef0219b3` (T3 Code): one chord namer for the SDK, one instrument written
  as held chords, Play plays the page. [Feature note](docs/features/song-studio.md),
  [note-model research](docs/proposals/note-models.md).
- 19 Dec — Codex checked the live release `ebb83871` (startup priority for the tool, selected click samples,
  one Library query: 705–857 ms sooner on a first visit). Next there: a smaller app shell for practice links.
- 19 Dec — Cursor shipped the Polyrhythm Trainer microphone default on phones and fixed the Tuner hold test.
  Timing Trainer and Groove Pads still mention Space on phones. Rhythm Reading and Trade Fours open on tap.

## Latest

### 21 December 2026 — Song Studio: separating is free with daily limits, no credits (Claude Opus, side session)

Bryan (voice call, 21 Dec): no Song Studio feature is paywalled any more. Same branch as the Stems solo change
below, its own commit; parts worker and app.

- **Worker** (`apps/worker/src/stems.ts`, `app.ts`, `config.ts`): a use is one song separated (a ticket, the step
  that costs Modal time); notes written on the device don't count. Per UTC day: signed out 2 per browser id and 2
  per network (IPv4 or IPv6 /56), so clearing localStorage on the same network doesn't start over; signed in 10 per
  account; everyone together 50 (failed songs too), refused with "Free separations are used up for today. Try
  again tomorrow." Each check is one `INSERT … SELECT … WHERE` so two requests can't both pass. A failure reported
  by the service gives the person's try back; an unreported ticket after 10 minutes. Nothing is charged: an old
  app's `expect: "credits"` is ignored, and a song paid for before the change gets its held credit back on its
  report. Settings `STEMS_VISITOR_PER_DAY`, `STEMS_ACCOUNT_PER_DAY`, `STEMS_ALL_DAILY` (new names, so an old
  `STEMS_*` value can't change meaning). No D1 migration, no Firestore change. `/free/offer` stems is now
  `{ perDay: 10, visitorPerDay: 2 }`.
- **App:** the player says "N of M free separations left today (without an account)"; the credit price, "Separate
  for 5 cents" and Buy credits are gone (`MediaPanel.tsx`, `stems.ts`, translations in five languages).
- **Docs:** feature doc's limits table, the plan's old rule marked replaced, spend.md, human-tasks A33.
- Tests: worker "Song Studio stems: free a day at a time, no credits" (14: the 2 and 10 a day, clearing the id,
  midnight UTC, the 50 for everyone, failures, old paid holds given back, the public offer), `stems.test.ts`, the
  Song Studio e2e mocks.

**Next step:** after it is live, separate a song signed out on the live site and read the count.

### 21 December 2026 — Song Studio: solo any combination of stems (Claude Opus, side session)

Bryan (voice call, 21 Dec) wanted drums and bass together with everything else silent. Solo was exclusive
(one `alone` string). Branch `claude/distracted-brattain-3702d0`, app only.

- **Solo adds up, as on a mixer** (`templates/song-studio.html`): `soloed` is a set; Solo adds a track,
  pressed again takes it out; with none soloed everything not muted plays. Solo on a muted track unmutes it;
  Mute on a soloed track ends its solo. The status line says "Playing only the drums and the bass."; one
  soloed is still "Playing the bass alone." (its own file, no mixing). `chosenLevels` keeps "other" at full
  when guitar/piano/rest are shown and turns each piece on or off. No new buttons (no Drums + Bass preset),
  so the height is unchanged.
- **Mid-song changes** (`MediaPanel.tsx`, `fadeVolume` in `stems.ts`): a new mix still swaps the player's
  file at the same place, but the element's volume now dips out over 30 ms first and back in over 40 ms
  after, so no click and no restart. A newer fade cancels an older one; the volume before the dip is kept
  in `mixVolume`. An iPhone ignores element volume, so there it is the plain swap as before (a short gap).
  Truly gapless changes would need the stems played in Web Audio with a gain each, not built.
- Tests: `song-studio.spec.ts` solos bass then drums while playing (both pressed, vocals and other silent,
  a mix file, playback carries on from where it was at full volume), un-solos one at a time. Unit tests
  for `fadeVolume`.

**Next step:** Bryan tries drums + bass on the live site.


### 21 December 2026 — Chord Play-Along: Next chord, extension buttons, Random progressions (Claude Opus)

Bryan's notes from a voice call, all done on `claude/chord-playalong-picker` (template version 13), app only:

- **Picker:** a note adds a chord and the picker keeps shaping it (another note changes its root) until
  **Next chord**; a chord pressed in the chart ends with **Done**. While a chord is shaped, Remove and Next
  chord take Clear and Type's place in the head row, so the tool still fits one phone screen (phone-fit).
  Before, notes pressed in a row added a chord each; now it's note, Next chord, note.
- **Extensions** are a row of buttons named as the chords they make (Dm, Dm6, Dm7 …), one row that scrolls
  sideways so the height never changes; the bass note menu sits at its end. On a phone the head shows only
  the chord's name (`.what` hidden).
- **Ready-made** shows the one playing ("Your own chords" once edited, no "Choose…"); order Ready-made,
  Show, Band, with Band beside Show on a phone (the shared odd-last-field stretch is overridden).
- **Random progressions** (Settings › Each time through, `switch` + `switchEvery` 2/4/8): the written
  progression, then a new one every N times through, same bars and chord rate, made by
  `lab.randomizer.progression` in the same key or a close one (relative, 4th or 5th up), sevenths when the
  written one mostly has them. Versions are keyed "progression:semitones" (`chartFor`, `versionAt`), so it
  works with Change key and Loop bars. Unit tests cut `progression-switch` out of the template.

Checks and the 155 browser tests this change reaches passed on the branch; landing as "Chord Play-Along:
Next chord, extension buttons, Ready-made shows its pick, Random progressions" (app).

**Next step:** Bryan tries it on his phone. Not done: the AI builder's one-tool copy
(`packages/generator/examples/chord-play-along.html`) is still the old picker, as before.
