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

- **Live** (20 Dec, 01:34 UTC): app, sandbox and Worker `0822a9e0` (guitar chord shapes); golden path 21 of 21.
  `npm run status` reads the live markers. Every deploy has a row in [docs/rollback.md](docs/rollback.md).
- **On main, not deployed yet:** nothing but notes.
- **Who is on what** (one line each; add yours before you start, remove it when you stop):
  - Claude (Fable, with subagents): Song Studio transcription plan, phases 0-3 (SDK song score, MIDI,
    Song Studio template, offline model trials). Branch `claude/song-transcription`, worktree `~/Developer/pl-transcription`.
  - Claude: new look and shorter pages (Home, Your tools, Templates, Community, Guides, `standard-metronome.html`),
    drawn tool pictures. Branch `claude/sunburst-ui-refactoring-501f96`. Releases after the chord shapes are live.
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). Top of mind: E31, E30 and C26
  (Song Studio), C22 and C25 (phone checks), A25 and A32 (build quality).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

## Recent

- 20 Dec UTC: Codex wrote the [Song Studio transcription plan](docs/plans/song-studio-transcription.md); no code, nothing deployed.
- 20 Dec UTC — Song Studio Stop works during lead-sheet sample loading, live on app `17dddc29`.
  Phone build 42 is pending. Test details and prior open items are in `36fccdbb`.
- 19 Dec: Song Studio release B live on `ef0219b3` (T3 Code): one chord namer for the SDK, one instrument written
  as held chords, Play plays the page. [Feature note](docs/features/song-studio.md),
  [note-model research](docs/proposals/note-models.md).
- 19 Dec — Codex checked the live release `ebb83871` (startup priority for the tool, selected click samples,
  one Library query: 705–857 ms sooner on a first visit). Next there: a smaller app shell for practice links.
- 19 Dec — Cursor shipped the Polyrhythm Trainer microphone default on phones and fixed the Tuner hold test.
  Timing Trainer and Groove Pads still mention Space on phones. Rhythm Reading and Trade Fours open on tap.
- 19 Dec: one handoff and short rules; U8 and the Android guest preview merged. Git has the detail.
- 19 Dec, earlier: orchestrator era. Many parallel sessions, claims, resume files and `docs/status.md`. Its
  last state is in [docs/status.md](docs/status.md) and [docs/resume/](docs/resume/README.md) (both retired).

## Latest

### 19 December 2026 — New look, shorter pages, drawn tool pictures (Claude)

Bryan approved the Sunburst mockups page by page; this builds them. Branch `claude/sunburst-ui-refactoring-501f96`.

- **Drawings** (`apps/web/src/art/`): one line-art set in ink and marigold, as SVG in code, for Home, Templates,
  Community, Lessons, YouTube, Pricing and Guides. [Design system](docs/design-system.md).
- **Home** is Build and Start practicing, nothing else. Continue, routines, setups, your tools and Recently deleted
  are on **Your tools**, now in the sidebar. The phone app's home keeps its lists (`AppHome`).
- **New tool** page is gone from view: an empty `/new` goes to Home. `/new?code` (Paste code on Your tools) is the
  Workshop with the code editor open. Tests that need a blank Workshop use it.
- **Less text:** explanations are in folds or behind "?"; empty lists hide. Standard Metronome is version 11
  (marigold Play and slider, lighter than the mockup).
- **Guides** show how things fit together with what the person has on. **Test beta features** turns all of them on.
- **Every page and tool** (Bryan, 19 December: "apply this across everything"): the main button is marigold in the app
  and in the tools (shared SDK styles, `--lab-highlight`), and every page header has a drawing. **Phones show no
  drawings or tool pictures**, on the web or in the apps (`art.css`).
- **Tool pictures** ([note](docs/features/tool-pictures.md)): a new AI tool's screenshot goes to GPT Image 2.6
  Sunburst, which draws its card. With credits it is part of the build's one cost (about 7 of them, never shown apart); free AI and
  own-key builds are ours, up to **$4 a month** (`PICTURES_MONTHLY_USD`, Bryan). The Worker reads who paid from
  `run_results`.
- **After the deploy:** check one real picture and its cost, then Admin › Moderation › **Draw N missing pictures** for
  the Community tools that have none (Bryan said to do them all, at his cost; about $0.05 each).

**Deploy order:** rules, sandbox, Worker (migration 0023 first; the deploy script applies it), then app. The old rules refuse a `drawing` field.

### 20 December 2026 UTC — Guitar chord shapes people can play (Claude)

Bryan found some guitar voicings unplayable, and they were. Live on `0822a9e0`
(sandbox, Worker, app).

`lab.voicings.guitar` now takes standard guitar and ukulele shapes from a checked list
(`packages/sdk/src/chord-shapes.ts`, built from chords-db, MIT, by `scripts/build-chord-shapes.ts`). chords-db has
its own mistakes, so the script screens every shape for wrong or missing notes, unisons and grips no hand holds.
Other tunings and rarer chords are still worked out, now with a model of the hand (`fretting.ts`): fingers in
order, real barres, stretches in millimetres. Shapes carry `fingers`, and `<lab-fretboard>`'s `mark` takes a
`label`, so Chord Play-Along (v11) and Chord-Change Minute (v11) show finger numbers. Smooth voice leading counts
how far the hand travels. Fretboard Shapes and AI-built tools get the same shapes with no change of their own.

**Cost** — about 15 KB more compressed JavaScript in every tool.

**Tested:** the full release run on `32e67da0` (the live code; only notes and the rollback row came after) passed
1,134 and failed three: `friction-intonation:215` (then 3 of 3 alone) and `listening-latency:381` wired and
bluetooth-250. The two latency benches then failed once each in three reruns beside other heavy work, and passed
10 of 10 side by side with the old live code, also 10 of 10: the bench's known load problem. The first live check
was 20 of 21 (the metronome never got ready in Firefox); the second, 21 of 21. Seen live: C x32010, Bm as a
barre with fingers 1-3-4-2-1.

**Next** — Bryan tries the shapes on a guitar. One that feels wrong: `USUAL` or `EXTRAS` in
`scripts/build-chord-shapes.ts`, then rebuild the list. The branch is merged: tag and remove it when tidying.
