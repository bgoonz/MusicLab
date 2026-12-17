# Status

What is live, what is unfinished, and what is next. **Read this before editing; a question, research or a
subagent can skip it.** Keep it under 10 KB (`scripts/docs-layout.test.ts` fails past that): replace a stale
line, don't add to it. Live commits, worktrees, claims and locks come from `npm run status`, not from here.
Who is changing what: `node scripts/claim.mjs`, or watch it live with `npm run board` (http://127.0.0.1:5799). How to work: [rules.md](rules.md). Gotchas by area:
[gotchas/](gotchas/README.md). What happened: [log/](log/README.md).

## Current state

- **Live** (17 Dec): app, sandbox and Worker `76015fed` (the pnpm switch, no user-facing change, and the A7
  page-help privacy sentence). Each deploy and what it replaced: [rollback.md](rollback.md#deploys). `npm run status` reads the live markers.
- **Tooling.** pnpm installs the repository (17 Dec): `pnpm install` in every worktree; `npm run`/`npx` still
  work. [Setup](setup.md) · [rules](rules.md#the-shared-checkout-and-worktrees)
- **iOS.** 1.0 (29) is released on the App Store (16 Dec, 174 countries). **TestFlight 1.0.2 (38)** from `9cb26480`
  (uploaded 16 Dec 16:47 local, processed by 17:05, in the internal group "Me"; **not submitted for review**
  until Bryan has tested it and says "submit"). It carries the Looper Overdub and Free trim fixes, Metronome
  flash off, the website's five languages (the app follows the phone's language; `Info.plist` declares them)
  and the app's part of app-to-web sign-in. **Not in 38:** bug-hunt K-2 and that batch (merged just after);
  they go in 39, the next build. Bryan's checks on 38: [C20](human-tasks.md#c20), [A29](human-tasks.md#a29)
  step 5, a language check; iPad check (C16) done in the Simulator ([log](log/2026-12-16-ios-build-38.md)).
  1.0.1 (37) is superseded. An upload failing with "App Store Connect access … is required" is Bryan's Xcode
  sign-in ([A27](human-tasks.md#a27)). Phone check waiting: C21.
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
| `claude/my-files` (worktree `my-files`, local only) | **My files** (Bryan, 16 Dec): every save goes into one organized folder, the app's own (also in the iPhone Files app) or one picked on the website (Chrome, Edge); `/files` page, save toast, Library and Settings rows. Built and tested, **not merged or deployed**. Next: review, merge, app deploy; the iPhone part needs a TestFlight build and Bryan's [C22](human-tasks.md#c22) (on the branch). [Resume](resume/my-files.md) and [plan](plans/my-files.md) on the branch; [log](log/2026-12-16-my-files.md). |
| `codex/template-sdk-easy-wins` (local only) | Groove Pads undo and two SDK rendering improvements in a [local comparison](http://localhost:5293/.cache/template-sdk-comparison.html?view=groove). [Resume](resume/template-sdk-easy-wins.md) and [audit](log/2026-12-16-template-sdk-easy-wins.md). |
| `claude/i18n` (worktree `i18n`) | **Website localization**, with Claude since 16 Dec. Foundation and batch 1 on the branch. Next: `docs/resume/website-localization.md` on the branch; Codex's draft is in the worktree's `.cache/i18n-codex-draft/`. |
| `claude/laughing-jackson-34bb04` (worktree `gifted-pasteur-f1c728`) | **App-to-web sign-in**, merged and live behind `SIGN_IN_HANDOFF = "false"`. [Plan](plans/app-to-web-sign-in.md). The app's JavaScript part is in TestFlight 38. Left: Bryan's [A29](human-tasks.md#a29) steps 4 and 5. |
| `claude/human-tasks-814129` | Human tasks session, active. |
| `claude/phone-m1-version-check`, `claude/phone-m3-version-line`, `tmp/phone-wave1-check` | Superseded second M1 (11 Dec). Ideas worth taking: fixtures with an init for every template's manifest, `scripts/record-host-messages.ts`. Remove once Bryan says so. |
| `claude/looper-echo-cancel-experiment`, `claude/overdub-test-hardening`, `claude/zen-shannon-e63314` | Compare with the shipped Looper before resuming. |
| `claude/music-gen-c13cb4` | Parked; Bryan turned down the generated-track trial (10 Dec). |
| `worktree-agent-aa82337c611d2da8e`, `wip/phone-fit-wave2a-squeeze` | Unmerged rules refactor (review with its owner); superseded phone layout experiment. |
| Detached `ux-decisions-893fcf` | iPhone release checkout. Its `CapApp-SPM/Package.swift` change comes from `cap sync`; don't commit it. |

143 merged branches were archived on 16 Dec as `archive/<branch>` tags ([list](archive/archived-branches-2026-12-16.md));
restore with `git branch <branch> archive/<branch>`. What each remaining worktree holds: [remaining worktrees](plans/remaining-worktrees.md).

## Open tasks

Claim one (`node scripts/claim.mjs add …`, and a [resume file](resume/README.md) for anything longer than a
sitting) before starting it. Bryan's own list, ranked: [human-tasks.md](human-tasks.md).

- **Professionalization pass 3:** [17 work packages](plans/professionalization-pass-3.md) for the orchestrator to hand
  out. G1, H1 and F2 wait for Bryan's decisions at the report's end (D2, D5, D6 and H1's plan).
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
- **Refactor plan:** [plan](plans/refactor-plan.md). The looper move waits on the echo-cancel experiment; B after the iPhone submission; C0 unassigned.
- **Song Studio (queued, 16 Dec):** a template matching or beating Moises (stems, chords, key, tempo, practice). For a
  Fable session only when Bryan says go: [plan](plans/song-studio.md).
- **Faster checks and deploys (queued, 16 Dec):** parallel, cached checks; faster lint; only affected browser tests
  during work; one golden path per release. After the pnpm switch merges: [plan](plans/faster-checks.md).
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
