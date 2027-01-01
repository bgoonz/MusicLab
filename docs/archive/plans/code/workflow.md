# Multi-agent workflow

> **Archived 29 December 2026.** Finished. How checks, browser runs and landings work now is in [rules](../../../rules.md) and [testing](../../../code-architecture/10-testing.md).

Status (17 December 2026) — Merged (`2faa86b6`). Clean commits reuse a matching check, each browser run has its own servers, and `npm run status` has a short view. The pacing trial stays opt-in. Not deployed.

## Work in parallel

- Start with `npm run status`. The normal view groups claims by owner and intent and retains every claimed path. Use `-- --brief` for monitoring, `-- --full` for exact checkout paths, older copies and warnings. Different handoffs with identical timestamps need reconciliation. A claim here covers this clone on this computer only.
- Agree who owns each shared decision before splitting a feature. Give each coder a separate worktree and install with pnpm. Plan independent tests and review the committed diff while verification runs. Keep edits to shared indexes short. Preserve the task's own log, resume and feature documentation.
- Follow [the release rules](../../../rules.md#deploying). One owner verifies and ships each candidate. Other agents can continue on branches. Use a clean, detached worktree at the candidate commit outside the main repository. Keep required review, rules tests, rollback row, live checks, deployment locks and golden path. Compare any later commit, including a rollback row, to the tested revision. Reverify the actual candidate before shipping. Never assume docs are irrelevant to a build.

## Verification commands

| Command | What it does |
| --- | --- |
| `npm run checks` | Runs four checks concurrently. Dirty worktrees always run without caching. Clean worktrees on this computer can reuse a matching pass on the exact commit. macOS serializes matching requests before allocating heavy slots. |
| `npm run checks -- --force` | Bypasses reuse. Use after a machine or environment change that the cache cannot see. |
| `npm run e2e:changed -- --list` | Shows the mapping without running browsers. After a merge use `--base <pre-merge-sha>`. |
| `npm run e2e:changed` | Runs the full suite for broad changes. For large focused sets, edited specs run first, then the rest even after failures. A zero-match code change exits 2. Inspect unmatched files manually. |
| `npm run e2e:changed -- --focused` | Early feedback on a broad change. This cannot establish release coverage. |
| `npm run test:e2e -- tests/e2e/community.spec.ts` | Uses isolated local servers. Omit the spec for the whole suite. Failed traces stay under the printed run ID in test-results. Direct Playwright commands refuse occupied ports. |
| `npm run checks -- release` | Standard checks followed by a fresh, unfiltered browser suite on the same clean commit. Refuses filters, dirty checkouts or a changed commit. No publishing. |
| `node scripts/checks.mjs list <revision>` | Shows local results. Only browser-full names the dedicated unfiltered run. Custom names cannot replace it or the four standard results. |

The shared cache stores atomic per-check files in the Git common directory. Its key includes command arguments, runtime, installed tool versions and selected test settings. It cannot detect arbitrary external changes. Use fresh checks for live dependencies. An interrupted recheck invalidates the prior pass. Neither the cache nor the timing log authorizes a deploy.

## Measure before tuning

Run `node scripts/workflow-metrics.mjs` for the latest 100 heavy jobs on this computer. Times are seconds. Waiting for a slot is separate from running inside it. The log records job category, queued commit, start time, wait, duration, slot and exit code. It excludes raw arguments, environment values and test output. An interrupted process may leave no completion entry. Time spent waiting for an identical check before entering the heavy queue is outside these measurements.

Try `PRACTICE_LAB_HEAVY_PACED=1 npm run test:e2e` during contention. For up to a minute the job leaves the last slot free for checks, then competes for all slots. All limits on memory and slots still apply. Omit the variable to return to normal scheduling. Do not raise concurrency while testing this.

Compare at least ten similar runs with and without pacing, using the same worker count, machine and load. Separate full from focused runs using the launch log. Compare median and p90 queue and run time, first-attempt failures and completed candidates per hour. Aim for a 20% reduction in time from ready to verified. Reject regressions in coverage, first-run reliability, memory pressure or throughput. Keep any future sharding experiment separate and compare test IDs, projects and skip reasons.

## Initial evidence

At `5b03f5b7` the old cache could skip dirty edits. Full browser runs took about 26 minutes. Fourteen of 15 local claim refusals involved documentation. Replaying 160 commits against 145 browser specs flagged 65 broad changes. A translation commit selected 113 files. The brief status sample after implementation was 4,281 bytes versus 50,294 bytes for the full report. These are output sizes, not billed token counts. No end-to-end time saving has been established yet.
