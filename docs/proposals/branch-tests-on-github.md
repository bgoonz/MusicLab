# A branch's own browser tests on GitHub

Asked for on 29 December 2026: chats queue for one Mac before they can land. This is the step after
the trial on `claude/release-tests-on-github-e588e2` (its plan is `docs/proposals/release-tests-on-github.md` there). **Status: a design, nothing built.** The full suite before a release stays on the Mac.

**Short answer.** Every push of a `claude/...` branch runs `e2e:changed` on up to six of GitHub's free machines, and the Mac
runs only what they can't. Cloud chats already push their own branch, so it works for them without a new rule. A Mac branch still
needs Bryan's push, or the Mac. Separately, a safe fix to how `e2e:changed` picks its specs stops 5 of the 25 branches that ran everything from doing so.

## What the Mac spends on it (measured)

From `heavy.jsonl`: finished browser runs that went through `heavy.sh`, releases included.

| Day | Browser runs | Hours running | Hours queued | Longest queue |
|---|---|---|---|---|
| 20 December | 190 | 18.1 | 2.0 | 32 min |
| 21 December | 44 | 5.6 | 0.4 | 6 min |
| 28 December | 30 | 3.4 | 0.1 | 1 min |
| 29 December, to 17:00 | 108 | 10.3 | 1.2 | 12 min |

The queue itself is short. The larger cost is suites running side by side: each gets fewer browsers and slows the others.

## What a push would do

One workflow, `branch-browser.yml`, on a push to `claude/**`:

1. **Plan** (one machine, no browser): `e2e:changed` against `origin/main` picks the specs. WebKit specs and any spec the trial didn't
   clear go on a "for the Mac" list. The rest are dealt out by length, about 5 minutes of test time to a machine, six machines at most.
2. **Run**: each machine runs its share with `scripts/github-browser.mjs`, which already reruns failures alone and fails a share that
   ran fewer tests than it was dealt.
3. **Result**: one line on the run's page: passed or failed for this commit, and the list left for the Mac.

On the Mac, `npm run e2e:changed` would look for a finished result for the exact commit, with a clean worktree, and run only the
"for the Mac" list. No result, a failed one, or no network: it runs everything, as now. `land` never reads it.

- **Limits.** A Free account runs 20 machines at once, so three branches fit. A newer push to a branch stops its older run.
- **Cost.** None: standard machines on a public repository. The workflow names no larger machine, uploads nothing and keeps no cache.
- **Safety.** It runs on a push only, never on a pull request from someone else's copy. It can only read the code, and has no secrets.
- **What it can't tell us.** GitHub tests the branch as pushed. The release checks still test the merged result on the Mac.

## Branches made on the Mac

No push rule changes. Claude on the Mac stays refused, and must not have a cloud chat push for it either.

1. **Start in the cloud.** The [cloud-first rule](../cloud-sessions.md#which-work-goes-where) already sends new work there, and that chat pushes its own branch.
2. **Bryan pushes a batch** when it suits: one command can name several branches,
   `git push origin claude/one claude/two`. The chats collect the names; nothing waits for it.
3. **Otherwise the Mac runs it,** as today.

A push makes the work public, so an unfixed security hole stays on the Mac.

## What makes `e2e:changed` run nearly everything

What it would pick for the 45 branches since 20 December that reach any browser spec (merged ones, and open ones from the last two
days), with today's map and spec list. Test time is from the release of 29 December, 15:58: 80 minutes in all, before it is split over browsers.

| Picks | Branches |
|---|---|
| Everything, because a file is on the "reaches every page" list | 25 |
| 100 specs or more | 3 |
| Fewer than 45 | 17 |

| Change to the picker | Branches still running everything | Average test time per branch |
|---|---|---|
| Today | 25 | 53.0 min |
| A. Unit tests and `.md` files in the SDK, protocol and sandbox reach no spec | 21 | 47.7 min |
| B. And `package.json` counts only when something besides its scripts changed | 20 | 45.9 min |
| C. And an ordinary word (`move`, `docs`, `files`) matches a spec's file name, not its text | 20 | 44.3 min |

- **A is a mistake in the code.** The "reaches everything" list is checked before the "reaches nothing" list. Four branches ran everything
  for one unit test, `recorded.test.ts`; they would have run 29 to 39 specs. A browser never loads these files. **Do it.**
- **B is safe if the browser-test script itself still counts.** Adding `npm run who` made its branch run all 157 specs instead of none. **Do it.**
- **C changes more than it gains.** `admin/docs.ts` picks 42 specs because they contain the word "docs", and would pick 3. But
  `services/takes.ts` goes from 44 to 2, and nobody has checked that the other 42 don't need it. **Not yet.**
- **The rest is real.** The other 20 change `global.css`, `App.tsx`, the protocol, or SDK code the tools load. Narrowing those means
  knowing which tool uses which part of the SDK, and a gap there would hide a real fault. For these, GitHub's machines are the better answer.

A and B change only `e2e:changed`. The release's own map (`release-select.mjs`) already skips unit tests, and keeps `package.json` as a reason for a full run.

## Order

1. A and B, with unit tests, on their own branch.
2. The trial's three runs, which say which specs GitHub can be trusted with.
3. This workflow, for the trusted specs only. For its first ten branches the Mac still runs everything, and the two are compared.
4. Then the Mac runs only its own list.
