# Status

**Read before editing.** Questions, research and subagents can skip it. Keep this file under 10 KB
(`scripts/coordination.test.ts`). Replace stale lines. Run `npm run status` for live commits, worktrees, claims and locks.
[MusicLab wiki](https://github.com/bgoonz/MusicLab/wiki) for musicians and developers.
Who is changing what: `node scripts/claim.mjs`, or watch it live with `npm run board` (http://127.0.0.1:5799). How to work: [rules.md](rules.md). Gotchas by area:
[gotchas/](gotchas/README.md). What happened: [log/](log/README.md).

## Current state

- **Orchestrator handoff** (17 Dec, for a new account or session): [resume/orchestrator.md](resume/orchestrator.md).

- **Live** (18 Dec): sandbox and Worker `015a15e5`, app `c52e224e`, **Song Studio 5** ([log](log/2026-12-18-song-lab-audit.md)); before it `a4ca7aec` (Looper one Free mode, MediaPanel translated), app `34240fbb` (panels translated), `e177b24c` (Song Studio 3), `e6d658d6` ([log](log/2026-12-18-orchestrator-release.md)).
  Earlier on 17–18 Dec: Build your own first on home, stems on credits, intuitive-app U2–U7, E27 stems, Song
  Studio 2, My files, Song Studio. Each deploy and what it replaced: [rollback.md](rollback.md#deploys); the
  stories are in [log/](log/README.md). My files' iPhone part is in TestFlight build 39 (Bryan checks [C22](human-tasks.md#c22)).
- **Security headers (I1, 17 Dec, live).** HSTS a year with includeSubDomains on the app and the sandbox; GA's
  hosts in the CSP. The report-only CSP sweeps clean (`scripts/csp-sweep.ts`); enforcing it is W3. [log](log/2026-12-17-i1-security.md)
- **GitHub scanning (17 Dec).** [log](log/2026-12-17-security-alerts.md). Test key shortened; CodeQL fixes.
- **Tooling.** pnpm installs the repository (17 Dec): `pnpm install` in every worktree; `npm run`/`npx` still
  work. [Setup](setup.md) · [rules](rules.md#the-shared-checkout-and-worktrees)
- **iOS.** 1.0 (29) is on the App Store. [**1.0.2 (38) submitted for App Review**](log/2026-12-18-ios-1-0-2-submitted.md)
  (18 Dec, "Waiting for Review", manual release after approval). [**TestFlight 1.0.2 (41)**](log/2026-12-19-ios-build-41.md)
  (uploaded 19 Dec, from `6755f89c`) adds the [Looper fixes](log/2026-12-18-looper-countin-phone-mic.md) (count-in,
  the phone's mic with headphones, one Free mode at 3 s), [tool navigation and phone swipes](log/2026-12-18-tool-navigation.md)
  and Song Studio 3 to [build 40](log/2026-12-17-ios-build-40.md) (Settings › Practice Lab) and
  [39](log/2026-12-17-ios-build-39.md) (My files); they stay in TestFlight until Bryan tests and asks. Phone checks:
  [C25](human-tasks.md#c25), [C22](human-tasks.md#c22), [C23](human-tasks.md#c23), C21, [A29](human-tasks.md#a29) step 5.
- **Builder and billing.** Signed-in accounts get two free builds (two repairs each) and ten assists; Auto
  picks the model, free requests included. Free AI: $15 for the launch period, then $15/month. The paid key:
  $300 lifetime, expires 31 May 2027 (`/health-check` tracks both). [Generation](code-architecture/08-ai-generation.md) · [Credits](features/credits.md)
- **Practice.** Score catalog, sight reading by ear, the Looper's current flow and the band's recorded players
  are live. Default tempos are 70 BPM or less (16 Dec).
  **Adaptive practice** (19 Dec, `18c052e2`, awaits the app deploy): Play It as Written and Score Player loop
  weak bars slower, faster after clean takes ([log](log/2026-12-19-adaptive-practice.md)).
  **Score Player notes** (19 Dec, `f4726369`, awaits the sandbox deploy and TestFlight 42): the notes playing
  turn blue instead of a box, no stray lines with one stave shown ([log](log/2026-12-19-score-player-notes.md)).
- **Operations.** Alerts on; Ads paused 10 Dec. Spend: [spend.md](spend.md). [Admin alerts](features/admin-alerts.md)

## Work in progress

Unmerged branches that need more than `npm run status` says. Remove a row when its branch is merged; never
delete a branch or worktree outside the [tidy rule](rules.md#the-shared-checkout-and-worktrees).

| Branch | State and next step |
| --- | --- |
| `codex/android-start` | [Android guest preview](../apps/mobile/README.md#android-guest-preview), local only. Rerun standard checks before merging. |
| `claude/human-tasks-814129` | Human tasks session, active. |
| claude/i18n-pass3 | **i18n**: groups 1–6 done (group 5 live in app `34240fbb`; MediaPanel and the Play/Bass/Treble context fix merged for deploy); groups 7 and 8 wait for [E29](human-tasks.md). [Resume file](resume/i18n-pass2.md). |
| `claude/phone-m1-version-check`, `claude/phone-m3-version-line`, `tmp/phone-wave1-check` | Superseded second M1 (11 Dec). Ideas worth taking: fixtures with an init for every template's manifest, `scripts/record-host-messages.ts`. Remove once Bryan says so. |
| `claude/looper-echo-cancel-experiment`, `claude/overdub-test-hardening`, `claude/zen-shannon-e63314` | Compare with the shipped Looper before resuming. |
| `wip/phone-fit-wave2a-squeeze` | Superseded phone layout experiment. (The stale 7-day rules refactor is kept as tag `archive/worktree-agent-aa82337c611d2da8e`.) |

[Archived branches](archive/archived-branches-2026-12-16.md) · [Restore a branch](archive/README.md#archived-branches) · [Remaining worktrees](plans/remaining-worktrees.md)

## Open tasks

Claim work before editing and [record longer tasks](resume/README.md). Bryan’s ranked list is in [human-tasks.md](human-tasks.md).

- **Intuitive app (planned 17 Dec):** [8 work packages](plans/intuitive-app.md) for the orchestrator to hand out. Bryan
  said yes to all five decisions; Opus 5.5 and Sonnet 5.5 build it, no Fable. U0 is live (17 Dec): the
  [interaction standard](interaction-standard.md) and `templates/interaction-standard.test.ts` (21 templates excepted).
  U3 stage A is live (17 Dec): `<lab-settings-section>`, `<lab-mode-switch>`, `<lab-progress-row>`,
  `<lab-play-button kind>`, `lab.answer`, Enter for Next ([log](log/2026-12-17-u3-stage-a.md)). Stage B is live in
  `9af795d5` (17 Dec): Settings everywhere, "Correct"/"Not quite. It's X.", Start then Stop with its own Next, Start
  on the first screen and moving 0 px; U0's exceptions are only named cases ([log](log/2026-12-17-u3-stage-b.md)).
  U1 is live; U2 (one tool page) is live in app `3ebeffa2` ([log](log/2026-12-17-u2-one-tool-page.md)); U4 (home) in app `8ae0f3cb`.
  U5 and U6 are live. **U7 done** (17 Dec, tests only): `tests/e2e/usability.spec.ts` checks one bright button, Start on the first screen, nothing moving on Start and the tool's top edge ([log](log/2026-12-17-u7-keep-it-that-way.md)). U0 to U7 are complete; U8 (one press does it) is left. Since 18 Dec no tool moves on Start ([log](log/2026-12-18-six-moves-on-start.md)).
- **Professionalization pass 3:** [17 work packages](plans/professionalization-pass-3.md) for the orchestrator to hand
  out. B1 (one way to load, fail and act) is live ([log](log/2026-12-17-b1-load-fail.md)). G1, H1 and F2 wait for Bryan's decisions at the report's end (D2, D5, D6 and H1's plan).
  D-1 to D-3 merged 19 Dec ([log](log/2026-12-19-recovery.md)).
- **Professional phone app:** [plan](plans/professional-phone-app.md). 1.0 (29) can never be told to update, so
  host↔sandbox messages, the Worker and the rules stay compatible with it. Wave 2 continues one task at a time
  (M6 to M11). W1 (the 247 files Prettier would change) is next for the repository; tell the orchestrator first.
- **[Professional tool](plans/professional-tool.md):** no new template until the daily five pass. Outreach and ads stay paused. [Practice improvements](plans/practice-improvements.md): rhythm input and [setups](features/setups.md) merged.
- **[Build quality](plans/build-reliability.md)** waits on [A25](human-tasks.md#a25), [A32](human-tasks.md#a32); **[credits](plans/credit-reconciliation.md)** ([D12](human-tasks.md#d12)).
- **[Phone checks](plans/mobile-offline.md#physical-device-checks)** with the next build, then [first practice](plans/first-practice-and-retention.md) before outreach. [Growth inputs](human-tasks.md#growth-inputs-ai-needs-from-bryan).
- **Cheaper AI builds:** watch Build usage for a week, then step 5 ([plan](plans/ai-build-cost-and-speed.md#status-11-december)).
- **Auto's cost and speed figures** for Sonnet and Haiku are estimates (`pick-model.ts`); replace when `npm run bench` measures them.
- **Refactor plan:** [plan](plans/refactor-plan.md). The looper move waits on the echo-cancel experiment; B after the iPhone submission. C0 measured 17 Dec ([faster loading](plans/performance-next.md#measurements-17-december-2026)): homepage 372.7 KiB, `run-*.js` 226.5 KiB Brotli. C1–C3 still open. New client libraries were turned down ([dependencies](code-architecture/16-dependencies.md)).
- **Song Studio 5 (live 18 Dec):** one page; Instruments, Fix timing and Save are screens; the full score opens
  by itself; Solo and Mute for separated parts; notes for songs of any length (about one in sixteen got none).
  Benchmark: separated **66 %**, unseparated 18 % (32 % after Fix timing); the tune is the weak line
  ([next](plans/song-studio-3.md#accuracy-what-was-done-and-what-comes-next)). Separating stays one press.
  Bryan: [E30](human-tasks.md#e30), [C26](human-tasks.md#c26). [Feature](features/song-studio.md) · [log](log/2026-12-18-song-lab-audit.md)
- [Faster checks and deploys](log/2026-12-17-faster-checks.md) landed 17 Dec.
- [Agent workflow](log/2026-12-17-workflow.md) landed 17 Dec: check reuse, isolated browser runs, shorter status. Not deployed.
- **Code reuse:** [report](plans/code-reuse-2026-12-15.md), worth a session when someone is free.
- **Agent coordination:** [plan](plans/agent-coordination.md). Edit-time claim hooks for Claude, then Cursor and Codex,
  and an optional phone alert; waits for Bryan's OK ([E26](human-tasks.md#e26)).
- **Bug hunts:** E25's eleven decisions built and live ([log](log/2026-12-16-bug-hunt-e25.md)); the [unassigned list](plans/bug-hunt-2026-12-15.md) remains;
  five older ones in [E1](human-tasks.md#e1).
- **For other owners** (template quality, 16 Dec): Looper's 1 px overflow at 320 px (the other three tools fit since
  16 Dec, `narrow-320.spec.ts`). Template quality's real-phone and real-instrument checks:
  [plan](plans/template-quality.md#left-for-later).
- Everything else: the [plans](README.md#plans) (each plan's status is its first line; `npm run plans` lists them).
