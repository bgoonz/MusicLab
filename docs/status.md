# Status

What is live, what is unfinished, and what is next. **Read this before editing; a question, research or a
subagent can skip it.** Keep it under 10 KB (`scripts/docs-layout.test.ts` fails past that): replace a stale
line, don't add to it. Live commits, worktrees, claims and locks come from `npm run status`, not from here.
Who is changing what: `node scripts/claim.mjs`, or watch it live with `npm run board` (http://127.0.0.1:5799). How to work: [rules.md](rules.md). Gotchas by area:
[gotchas/](gotchas/README.md). What happened: [log/](log/README.md).

## Current state

- **Orchestrator handoff** (17 Dec, for a new account or session): [resume/orchestrator.md](resume/orchestrator.md).

- **Live** (17 Dec): app, sandbox and Worker `9af795d5` (U3 stage B: the tools on the shared parts, [log](log/2026-12-17-u3-stage-b.md); with U1 and i18n pass 2 group 1); before them app `edbdceb4` (B1 load and error screens, I1 headers), sandbox and Worker `4a8bd5f2` (U3 stage A: shared SDK tool parts, [log](log/2026-12-17-u3-stage-a.md)); before them sandbox `e4232a1e`, Worker `ca3a11a1` (U0 standard in the builder); before them `6acaccb2` (**Song Studio**, [feature](features/song-studio.md); before it **My files**: every save goes into one organized folder, a folder picked on
  disk in Chrome and Edge, `/files`, save toast; [feature](features/my-files.md)).
  The iPhone part of My files (FileLibraryPlugin, the app's Documents folder) is in TestFlight build 39; Bryan checks [C22](human-tasks.md#c22). Each deploy and what it replaced: [rollback.md](rollback.md#deploys). `npm run status` reads the live markers.
- **Security headers (I1, 17 Dec, live).** HSTS a year with includeSubDomains on the app and the sandbox; GA's
  hosts in the CSP. The report-only CSP sweeps clean (`scripts/csp-sweep.ts`); enforcing it is W3. [log](log/2026-12-17-i1-security.md)
- **Tooling.** pnpm installs the repository (17 Dec): `pnpm install` in every worktree; `npm run`/`npx` still
  work. [Setup](setup.md) · [rules](rules.md#the-shared-checkout-and-worktrees)
- **iOS.** 1.0 (29) is on the App Store. [**TestFlight 1.0.2 (40)**](log/2026-12-17-ios-build-40.md) (uploaded 17 Dec, from `f7442e93`) adds
  [Settings › Practice Lab](features/ios-settings.md) (Language row, the app's settings, synced both ways) to
  [build 39](log/2026-12-17-ios-build-39.md) (My files, Song Studio). No review submission until Bryan tests and
  asks. Phone checks: [C23](human-tasks.md#c23), [C22](human-tasks.md#c22), [C20](human-tasks.md#c20), C21,
  [A29](human-tasks.md#a29) step 5.
- **Builder and billing.** Signed-in accounts get two free builds (two repairs each) and ten assists; Auto
  picks the model, free requests included. Free AI: $15 for the launch period, then $15/month. The paid key:
  $300 lifetime, expires 31 May 2027 (`/health-check` tracks both). [Generation](code-architecture/08-ai-generation.md) · [Credits](features/credits.md)
- **Practice.** Score catalog, sight reading by ear, the Looper's current flow and the band's recorded players
  are live. Default tempos are 70 BPM or less (16 Dec).
- **Operations.** Daily admin alerts are on; Google Ads paused by Bryan since 10 Dec. [Admin alerts](features/admin-alerts.md)
- **Images.** ImgBot #20 merged; GitHub `main` is `a4ec6474` (local `main` is ahead; pushing is Bryan's call).

## Work in progress

Unmerged branches that need more than `npm run status` says. Remove a row when its branch is merged; never
delete a branch or worktree outside the [tidy rule](rules.md#the-shared-checkout-and-worktrees).

| Branch | State and next step |
| --- | --- |
| `codex/android-start` | [Android guest preview](../apps/mobile/README.md#android-guest-preview), local only. Rerun standard checks before merging. |
| `claude/human-tasks-814129` | Human tasks session, active. |
| `claude/song-studio-2` | **Paused 17 Dec** (worktree `.claude/worktrees/song-studio-2`, `c5c4c7ff`). Resume from [song-studio.md](resume/song-studio.md); two failing tests and the template rewrite left before it can merge. |
| `claude/i18n-pass2` | **i18n second pass**, local only. Group 1 (template descriptions and badges, five languages) committed, waiting for review and deploy; then the tool-page chrome. [Resume file](resume/i18n-pass2.md). |
| (none: main) | **Website localization, Guides pages not yet translated.** The `claude/i18n` work is merged and live (tag `archive/claude/i18n`); start the rest from main with [its resume file](resume/website-localization.md). |
| `claude/phone-m1-version-check`, `claude/phone-m3-version-line`, `tmp/phone-wave1-check` | Superseded second M1 (11 Dec). Ideas worth taking: fixtures with an init for every template's manifest, `scripts/record-host-messages.ts`. Remove once Bryan says so. |
| `claude/looper-echo-cancel-experiment`, `claude/overdub-test-hardening`, `claude/zen-shannon-e63314` | Compare with the shipped Looper before resuming. |
| `claude/music-gen-c13cb4` | Parked; Bryan turned down the generated-track trial (10 Dec). |
| `wip/phone-fit-wave2a-squeeze` | Superseded phone layout experiment. (The stale 7-day rules refactor is kept as tag `archive/worktree-agent-aa82337c611d2da8e`.) |

143 merged branches were archived on 16 Dec as `archive/<branch>` tags ([list](archive/archived-branches-2026-12-16.md));
restore with `git branch <branch> archive/<branch>`. What each remaining worktree holds: [remaining worktrees](plans/remaining-worktrees.md).

## Open tasks

Claim one (`node scripts/claim.mjs add …`, and a [resume file](resume/README.md) for anything longer than a
sitting) before starting it. Bryan's own list, ranked: [human-tasks.md](human-tasks.md).

- **Intuitive app (planned 17 Dec):** [8 work packages](plans/intuitive-app.md) for the orchestrator to hand out. Bryan
  said yes to all five decisions; Opus 5.5 and Sonnet 5.5 build it, no Fable. U0 is live (17 Dec): the
  [interaction standard](interaction-standard.md) and `templates/interaction-standard.test.ts` (21 templates excepted).
  U3 stage A is live (17 Dec): `<lab-settings-section>`, `<lab-mode-switch>`, `<lab-progress-row>`,
  `<lab-play-button kind>`, `lab.answer`, Enter for Next ([log](log/2026-12-17-u3-stage-a.md)). Stage B is live in
  `9af795d5` (17 Dec): Settings everywhere, "Correct"/"Not quite. It's X.", Start then Stop with its own Next, Start
  on the first screen and moving 0 px; U0's exceptions are only named cases ([log](log/2026-12-17-u3-stage-b.md)).
  Left: mode switches and score rows in the merged tools, and Loop a Passage (waits for Song Studio 2).
  U1 (quick fixes) is live in app `3bb50c5f` (17 Dec, Opus-reviewed; [log](log/2026-12-17-u1-quick-fixes.md)).
- **Professionalization pass 3:** [17 work packages](plans/professionalization-pass-3.md) for the orchestrator to hand
  out. B1 (one way to load, fail and act) is live ([log](log/2026-12-17-b1-load-fail.md)). G1, H1 and F2 wait for Bryan's decisions at the report's end (D2, D5, D6 and H1's plan).
- **Professional phone app:** [plan](plans/professional-phone-app.md). 1.0 (29) can never be told to update, so
  host↔sandbox messages, the Worker and the rules stay compatible with it. Wave 2 continues one task at a time
  (M6 to M11). W1 (the 247 files Prettier would change) is next for the repository; tell the orchestrator first.
- **Professional tool:** [plan](plans/professional-tool.md), in phase order. No new template until the daily five
  pass their bar; ads and outreach stay off until a few weeks after the app is greatly improved.
- **Growth and reliability:** the [measurement and reliability queue](plans/exposure-plan.md#phased-execution), waiting
  on [aggregate figures from Bryan](human-tasks.md#growth-inputs-ai-needs-from-bryan). No new spend or posting.
- **Cheaper AI builds:** watch Build usage for a week, then step 5 ([plan](plans/ai-build-cost-and-speed.md#status-11-december)).
- **Build reliability check:** compare failures since 7 Dec with the [baseline](plans/build-reliability.md); waits for
  Bryan's OK on the D1 read ([A11](human-tasks.md#a11)).
- **Auto's cost and speed figures** for Sonnet and Haiku are estimates (`pick-model.ts`); replace when `npm run bench` measures them.
- **Refactor plan:** [plan](plans/refactor-plan.md). The looper move waits on the echo-cancel experiment; B after the iPhone submission. C0 measured 17 Dec ([faster loading](plans/performance-next.md#measurements-17-december-2026)): homepage 372.7 KiB, `run-*.js` 226.5 KiB Brotli. C1–C3 still open. New client libraries were turned down ([dependencies](code-architecture/16-dependencies.md)).
- **Song Studio (live 17 Dec):** key, tempo, sections, chords and a melody-and-bass score from a song. Stems
  (Instruments, a score from each part with a drum part) are live but hidden until Bryan sets the service up
  ([E27](human-tasks.md#e27)). [Resume](resume/song-studio.md) · [log](log/2026-12-17-song-studio.md)
- **Song Studio 2 (paused 17 Dec to save usage, not merged or deployed):** one-press open, saved recordings, YouTube links
  (off), a jazz chart PDF and a much better score writer are committed on `claude/song-studio-2` (worktree
  `.claude/worktrees/song-studio-2`). Left: finish the writer (2 tests fail), wire it up, rewrite the template, ship.
  Start with the [resume file](resume/song-studio.md).
- **Faster checks and deploys (done, 17 Dec):** `npm run checks` 52 s → 40 s (side by side in one lock),
  `npm run e2e:changed` for the specs a change reaches, `deploy.mjs release sandbox,app` with one golden path:
  [log](log/2026-12-17-faster-checks.md).
- **Code reuse:** [report](plans/code-reuse-2026-12-15.md), worth a session when someone is free.
- **Agent coordination:** [plan](plans/agent-coordination.md). Edit-time claim hooks for Claude, then Cursor and Codex,
  and an optional phone alert; waits for Bryan's OK ([E26](human-tasks.md#e26)).
- **Multi-agent token strategy:** [investigation 09](investigations/09-multi-agent-token-economics.md). Its parts that fit
  this workflow are one bullet in [rules](rules.md#the-shared-checkout-and-worktrees) (16 Dec). Nothing else queued.
- **Bug hunts:** E25's eleven decisions built and live ([log](log/2026-12-16-bug-hunt-e25.md)); the [unassigned list](plans/bug-hunt-2026-12-15.md) remains;
  five older ones in [E1](human-tasks.md#e1).
- **For other owners** (template quality, 16 Dec): Looper's 1 px overflow at 320 px (the other three tools fit since
  16 Dec, `narrow-320.spec.ts`). Template quality's real-phone and real-instrument checks:
  [plan](plans/template-quality.md#left-for-later).
- Everything else: the [plans](README.md#plans) (each plan's status is its first line; `npm run plans` lists them).
