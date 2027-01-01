# A branch's own browser tests on GitHub

Asked for on 29 December 2026: chats queue for one Mac before they can land. This is the step after
[the trial](release-tests-on-github.md#the-trial). **Status: built 29 December, not yet run on GitHub.** The full suite before a
release stays on the Mac.

## How a chat uses it

A `claude/...` branch that has the workflow gets the browser specs its changes reach run on each push. Wait for the answer in the
background, on the Mac or in the cloud:

```bash
node scripts/checks/github/github-browser.mjs answer
```

It reads the answer for the commit you're on: exit 0 passed, 1 failed or not tested, 2 no answer, 3 nothing was run.
Only 0 is a pass: 3 means that nothing reaches a browser test, or only the Mac can run what does. `gh run view <run id>` shows the
same text under Annotations. Expect about 4 minutes for a small change and about 10 for everything.

- **It names what it didn't run:** tests that skip themselves (Song Studio's separating tests do, unless
  `E2E_FREE_API` is set), WebKit specs, and what GitHub's machines can't judge, each with why (`scripts/checks/github/github-browser-limits.json`): Song Studio, the Looper and
  clapping into the microphone. A test goes on that list only when it fails there twice and passes on the Mac, for a reason in
  the machine and not in the app; a whole spec, when that reason holds for all it tests.
- **Known faults of the site** (`scripts/checks/github/github-browser-known-faults.json`) still run, and are named in the answer when they fail. Only
  the exact failure on the list is let through; a different error in the same test fails the branch. The fix for a fault takes it off
  the list, which is empty today.
- **It decides nothing about a release.** The release checks on the Mac still decide what goes live.

## What the Mac spends on it (measured)

From `heavy.jsonl`: finished browser runs that went through `heavy.sh`, releases included.

| Day | Browser runs | Hours running | Hours queued | Longest queue |
|---|---|---|---|---|
| 20 December | 190 | 18.1 | 2.0 | 32 min |
| 21 December | 44 | 5.6 | 0.4 | 6 min |
| 28 December | 30 | 3.4 | 0.1 | 1 min |
| 29 December, to 17:00 | 108 | 10.3 | 1.2 | 12 min |

The queue itself is short. The larger cost is suites running side by side: each gets fewer browsers and slows the others.

## What a push does

`.github/workflows/branch-browser.yml`, on a push to `claude/**`, with `scripts/checks/github/github-browser.mjs`:

1. **Plan** (one machine, no browser): `e2e:changed`'s map against `origin/main` picks the specs. WebKit specs and the listed tests
   are left for the Mac. The rest are dealt out by how long they take on GitHub, about 10 minutes of test time to a machine
   that runs two at once, nine machines at most.
2. **Run:** each machine runs its share, reruns failures alone, and fails if it ran fewer tests than it was dealt.
3. **Result:** one answer for the commit, with the failures, what passed only when rerun, and what was left for the Mac.

- **Limits.** A Free account runs 20 machines at once, so two branches that run everything fit, or many small ones. More wait their
  turn. A newer push to a branch stops its older run.
- **Cost.** None: standard machines on a public repository. The workflow names no larger machine, uploads nothing and keeps no cache.
- **Safety.** It runs on a push only, never on a pull request from someone else's copy. It can only read the code, and has no secrets.
- **What it can't tell us.** GitHub tests the branch as pushed. The release checks still test the merged result on the Mac.

## Branches made on the Mac

No push rule changes. Claude on the Mac stays refused, and must not have a cloud chat push for it either.

1. **Start in the cloud.** The [cloud-first rule](../../cloud-sessions.md#which-work-goes-where) already sends new work there, and that chat pushes its own branch.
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
- **C changes more than it gains.** `admin/docs/docs.ts` picks 42 specs because they contain the word "docs", and would pick 3. But
  `services/recordings/takes.ts` goes from 44 to 2, and nobody has checked that the other 42 don't need it. **Not yet.**
- **The rest is real.** The other 20 change `global.css`, `App.tsx`, the protocol, or SDK code the tools load. Narrowing those means
  knowing which tool uses which part of the SDK, and a gap there would hide a real fault. For these, GitHub's machines are the better answer.

A and B change only `e2e:changed`. The release's own map (`release-select.mjs`) already skips unit tests, and keeps `package.json` as a reason for a full run.

## Next

1. The first run on GitHub, from a push of the branch that built this.
2. A and B above, with unit tests, once agreed.
3. Letting a release use GitHub's result for its Chromium tests: Bryan's decision, with the trial's three runs.
