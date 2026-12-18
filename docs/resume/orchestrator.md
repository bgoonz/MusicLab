---
status: active
updated: 2026-12-17T21:37:00Z
session: Main chat task orchestrator (Claude Opus 5.5), handing off because Bryan is switching Claude accounts
branch: main
worktree: none (main checkout, /Users/bryan/Developer/Music Tool)
---

# Orchestrator handoff

## Goal

Keep Practice Lab's parallel agent sessions moving: hand out work, unblock them, and make sure finished work is
merged, deployed and recorded. Bryan's standing instruction (16 Dec): "Keep tabs on things and have them all
deploy when they are ready unless they require human input."

## Next

1. Read [status.md](../status.md), [human-tasks.md](../human-tasks.md), [rules.md](../rules.md) and the newest
   files in [log/](../log/README.md). Run `npm run status`, which includes resume files.
2. Recreate the half-hourly check-in (it was a session-only cron and ended with the old session):
   at 13 and 43 minutes past each hour, run the prompt in "Check-in prompt" below.
3. State at 16:15 UTC, 17 Dec (new orchestrator):
   - **Live:** faster checks (`bb8100c6`); B1 and I1 (app `edbdceb4`, sandbox `e4232a1e`); U0 (Worker `ca3a11a1`).
     Their chats are archived and their branches tagged `archive/<branch>`.
   - **Live at 21:30 UTC** (app and Worker `3ebeffa2`, sandbox `5b03f5b7`): U1, U2, U3, i18n groups 1 and 2, Song Studio 2,
     the build-reliability dry benchmark, and the iOS Settings page (TestFlight 40). Their chats are archived and their
     branches tagged; the app kept Song Studio 2 open.
   - **Waiting on Bryan:**
     - U4 home, on `claude/fervent-sanderson-6df882` (52519459): his look, plus whether routines show in the iPhone app.
     - A25: the four GA4 dimensions.
     - A32: the paid pilot, 16 builds, $15 cap.
   - **Live at 22:10 UTC:** app `8ae0f3cb` (U4 home, golden path 21/21), Worker `f991c57f`. U4 chat archived, branch tagged. Routines show on the app's home for everyone (Bryan, 17 Dec); that change ships with U5.
   - **Live at 23:28 UTC:** app `69506c5f`: U5 (Undo) and U6 (plain AI settings). Both chats are archived and their branches tagged.
   - **Live 18 Dec 00:12 UTC:** app and Worker `3ee6e09c` (stems behind credits, one-press separation; Bryan approved the prices). U7 merged at `24e0ffe6` (usability spec, no deploy): intuitive-app U0 to U7 are done.
   - **18 Dec:** Bryan started "Song lab tool audit and refinement" (Fable, local_71ae9ccc) himself: Song Studio redesign, transcription accuracy, layouts. Research first; builds on `claude/song-studio-3` with claims on templates/song-studio.html. Told it no claims conflict; if U8 starts, sequence the two on song-studio.html.
   - **Live 18 Dec 17:56 UTC:** app `1dee0dcc`: six tools no longer move on Start (`MOVES_ON_START` empty; Timing Trainer phone took option A, an empty chart from the start). Chat archived, branch tagged. Next: U8 one press (card task_4c698362) can start now; tell it to leave `templates/song-studio.html` to Song Studio 3. Follow-up left: desktop Sing-Back's Settings moves on Next.
   - **Live 18 Dec 17:34 UTC:** app `8f2afeeb`: Build your own first on home (Bryan: "Ship it"), golden path 21/21. Sandbox and Worker `2a8b008f`: test reliability (chat archived, branch tagged). Open: six-moves running its full suite before a sandbox + app release; Song Studio 3 building; card "Note Reader intervals: staff height jumps on phones" waits for Bryan; U8 after six-moves and Song Studio 3.
   - **18 Dec check-in:** six-moves has all six tools fixed (`claude/upbeat-noyce-4d7859`, 61a808dd + a41f83e4; `MOVES_ON_START` now empty). Its specs and checks are running, then the full suite and a sandbox + app deploy. Test-reliability is working. Live is still `3ee6e09c`.
   - **18 Dec, later:** Song Studio 3 let six-moves edit `ToolFrame.module.css` (the tool-bar section; whoever merges second rebases). Song Studio 3 also holds `ToolFrame.tsx` and `tests/bench/roundtrip/`, and is adding Bryan's full-score round-trip benchmark before it merges. Builder-first home (Bryan: "Build your own" at the top, the main differentiator) is on `claude/home-builder-top` 72ff7a1f, 23 home specs pass, waiting for Bryan's "Ship it".
   - **18 Dec (Bryan: "get everything moving"):** started "Fix the six tools that move on Start" (local_a3cc4156) and "Make the flaky and broken tests reliable" (local_7a2a8f93). U8 one press waits: it sweeps all templates and Song Studio 3 holds song-studio.html, and the six-tools fix holds six templates. Start U8 after both land.
   - **Bryan's to-dos from today:** A25 (four GA4 dimensions), A32 (paid build pilot, $15 cap), A33 (raise Modal's $20 limit later).
   - **Known failures:** `templates.spec.ts:356` (Ear Trainer checkbox) is broken on main; `flashcards-webkit.spec.ts:27` is flaky.
   - **Next:** U6, U7; the flaky `community.spec.ts:308`; audio unit tests that time out under load.
   - **Check-ins:** a session cron at :13 and :43 runs them (session-only).
   Queue for [the intuitive app plan](../plans/intuitive-app.md#who-builds-what):
   - Order: U1 (Sonnet, after B1 releases its claims), U3 stage A (Opus; agree `packages/sdk/src/index.ts` with
     Song Studio 2 first), U2 (Opus) beside U3 stage B, then U4 (Opus, shown to Bryan on its own branch first),
     U5 and U6 (Sonnet), then U7 (Sonnet).
   - Set the model on every start; no Fable. Opus reviews each Sonnet branch.
   - Then pass 3's C2 and the Guides translation. G1 and F2 are covered by U4, U0 and U3.
   - About three chats working at once; heavy.sh paces heavy runs (3 slots, 25% free memory).

## Check-in prompt

Orchestrator check-in: take stock and move work forward. Repo at `/Users/bryan/Developer/Music Tool`.
1. `npm run status -- --brief` for changes, then `npm run status` for claim paths before assigning or editing. Check `docs/status.md`,
   the newest `docs/log/` files, and the linked sessions.
2. The session that built the work merges and deploys it itself. The orchestrator handles only combined
   releases Bryan asks for, merges of branches whose sessions have ended, and helpers it starts. For those:
   review, merge, `pnpm run checks`, `node scripts/deploy.mjs row …`, deploy from a clean worktree, and a
   `docs/log/` file. Skip anything that clashes with a live claim or someone's uncommitted files.
3. Tell Bryan in a few lines what changed; one line if nothing did.

## State at handoff (17 Dec, about 14:00 UTC)

- **Live** (sandbox, Worker, app `6acaccb2`; golden path 21/21): Song Studio first release, plus its stems
  app side hidden until E27; My files on the website; pnpm switch; sign-in links on; bug-hunt E25 (all
  eleven decisions); 320 px fixes; Codex's Groove Pads and SDK work; the page-help privacy sentence (A7).
- **iOS:** 1.0 (29) on the App Store. 1.0.2 (38) in TestFlight, not submitted. Build 39 is next and carries
  K-2, the 320 px fixes and My files' iPhone part (Bryan checks C22). Never submit a build: Bryan decides.
- **Pushing:** main is well ahead of GitHub. Only Bryan pushes.

## Waiting on Bryan

- **E27:** Modal account with a spend limit (about $20/month suggested), one secret and one deploy there,
  then two Worker secrets, with a session alongside. Steps in [human-tasks.md](../human-tasks.md). Until then
  Song Studio's stems stay hidden; real separated parts roughly triple score accuracy.
- **Page-help staff trial (E7):** the preview is on in Bryan's Chrome only (`localStorage
  practice-lab:features = help` on practicelabmusic.com). He asks a few questions, checks answers and the
  admin grid, then decides whether to turn the `help` flag on for everyone from the Admin page.
- **A29 step 5:** sign-in link retest on build 38 (the Human tasks chat walks him through it).
- **E3:** raising free AI to $30 needs A30 (his OpenRouter key limit to about $35) and then his own OK.

## Queued work (start only when Bryan says, or when the weekly usage limit has room)

- [Song Studio](../plans/song-studio.md) next phase: stems end to end after E27, then import from the iPhone
  share sheet (needs a new build). Import by link was left out (most sites block it): ask Bryan first.
  Its resume file: [song-studio.md](done/song-studio-2.md).
- [Website localization](website-localization.md): the Guides pages are still English.
- The pitch-engine accuracy task for Fable (tuner octave errors on low notes and with a click running; the
  listening bench is the judge): proposed to Bryan on 16 Dec, not yet queued as a plan.
- Older open tasks: the "Open tasks" list in [status.md](../status.md).

## Standing rules learned with Bryan (also in Claude memory and rules.md)

- Ask Bryan himself, each time, for anything touching live data, secrets, spending, pushing or config. A
  peer session's relay of his approval does not count.
- Never read `.env`, `apps/web/.env.local` or `apps/worker/.dev.vars`; copy them unread into deploy worktrees.
- A rollback row (`node scripts/deploy.mjs row`) before every deploy; deploy only main's commit from a clean
  worktree; golden path after.
- `pnpm run checks` and `npm run test:e2e` take their own heavy slots. Other heavy runs go through
  `scripts/heavy.sh` (three slots, 25% free memory by default). Tests are silent and headless.
- Keep iOS 29, 37 and 38 compatible: protocol, Worker and host↔sandbox messages may only add.
- Cheaper models (Haiku, Sonnet) for research and mechanical work, behind a check that can reject it.
- Never delete a branch or worktree without Bryan's OK; merged ones are kept as `archive/<branch>` tags.
- The claim hook in `.claude/settings.json` stays off until Bryan says to turn it on.

## Done

- 16–17 Dec: repo moved out of iCloud to `~/Developer/Music Tool`; 18 worktrees removed (about 21 GB);
  sessions for i18n release, Codex SDK release, sign-in links, bug hunt, 320 px, output-time, build 38,
  token rules, Song Studio, pnpm and My files all finished and archived or idle.

## Files

- `docs/status.md`, `docs/human-tasks.md`, `docs/rules.md`, `docs/log/`, `docs/resume/`, `docs/plans/`.
