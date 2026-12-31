# Release browser tests on GitHub's machines

Asked for by Bryan on 29 December 2026 ("Yes, try it then"). **Status: first run done, two re-runs going.** What came of
it for branches is [built](branch-tests-on-github.md). Nothing here changes how `npm run land` decides a release passed.

**Short answer.** GitHub alone won't do it if every sound and timing test stays on the Mac: that moves 12 of the 77
minutes of test time and saves about 2 minutes. It pays only if most of the sound tests also pass on GitHub, which the
trial finds out. The 37-to-44-minute releases had another cause, on the Mac, fixed separately on 29 December.

## Where the time goes (measured)

From the release logs, `land.jsonl`, `heavy.jsonl` and the check records. The reference is today's Looper release, `b223a25c`,
12:09 local time on 29 December: 1,100 tests, 5 browsers, nothing else heavy running, after the Mac's audio service was restarted.

| Part of that release | Time |
|---|---|
| Typecheck, lint, unit and Worker tests, side by side | about 1 min |
| Browser tests | 18.5 min |
| Deploy | about 4 min |

- **The browser count decides the length.** A suite picks it once, at the start, from the load at that moment. Full runs
  with 5 browsers took 17.3, 18.5 and 22.9 minutes. Runs that began beside other heavy runs got 2 and took 34.8
  to 40.7 minutes, and kept 2 even after the others finished. Of the nine full release runs since 28 December, four took over 37
  minutes; the three of those with a log all had 2 browsers.
- **WebKit goes last.** Its 132 tests wait for the other 968, then run two at a time while three browsers' worth
  of the Mac sits idle: about 4 minutes.
- **A few tests are long.** The 77 minutes of test time are mostly short tests (half take under 2.2 s), but
  `song-studio.spec.ts` alone is 12 minutes in 28 tests, and one test is 2 min 24 s. The ten slowest tests are
  14% of everything.
- **Fixed waits are small.** 168 written waits add up to about 3 minutes, or 40 seconds over 5 browsers. Several prove
  that nothing happens, so they have to wait.

**Last night's numbers.** The audio service was overloaded until 11:30 on 29 December. The 22.9-minute run (00:52) may be
inflated by it; the 17.3-minute run (00:34) was no slower than today's. The total test time was no lower after the
restart, so the browser count, not the audio service, explains the slow releases.

## Which tests can go

`node scripts/checks/github/github-browser.mjs sort` prints every spec, its group and the word that put it there. The rule is one
pattern in that script, and it leans towards the Mac: one such word anywhere in a file keeps it there. A sound spec
that uses none of the words would slip into `plain`; the trial would show it as a failure or a rerun.

| Group | Rule | Specs | Test time on the Mac |
|---|---|---|---|
| `webkit` | opens WebKit: stays on the Mac, since WebKit on Linux isn't Safari's | 11 | 7.4 min |
| `sound` | names audio, the clock, the microphone, a timer or the looper: stays until the trial says otherwise | 77 | 57.8 min |
| `plain` | everything else | 67 | 12.0 min |

Counts are for `b223a25c`. With `main` at `729d0164` merged in they are 13, 77 and 67 specs, and 147, 683 and 288 tests: all 1,118, each
dealt out exactly once. No env file or secret is needed: that release ran from a worktree without `.env.local`, and
passed with 12 tests skipped. Seven of those are Song Studio's separating tests, which need `E2E_FREE_API` set to a
stand-in address, so releases don't run them today.

## What GitHub gives

Read from GitHub's documentation on 29 December 2026:
[runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners),
[billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions),
[limits](https://docs.github.com/en/actions/reference/limits).

- **Cost: nothing** for standard machines on a public repository, with no limit on minutes. Larger machines are always billed,
  so the workflow never names one.
- **Machine:** 4 cores and 16 GB on Linux. Macs have 3 cores and 7 GB.
- **At once:** 20 jobs on a Free account, 40 on Pro; at most 5 Macs on either. Bryan's plan wasn't readable, so this assumes 20.
- **Storage** for uploaded files has a limit (500 MB on Free), and the documentation doesn't say whether public repositories
  count towards it. So the workflow uploads none: errors go on the run page, and there are no traces.
- **Start by hand:** the "Run workflow" button works only once the file is on `main`. Until then a push of the branch starts it.

## The trial

`browser-trial.yml` (commit `ae487c13`, replaced since by the branch workflow) started 13 machines with two browsers each: 3 for `plain`, 10
for `sound`. `scripts/checks/github/github-browser.mjs` deals the tests out by length, checks that each share ran exactly what it was
dealt, and reruns failures alone, as the Mac does. Each machine writes its failures and their errors on the run's page.

**First run** ([52623381250](https://github.com/bgoonz/MusicLab/actions/runs/52623381250), 29 December): 11 min 25 s from push to last
result, `plain` in 5 min 33 s. A test takes a median 1.8 times as long as on the Mac, Song Studio's 3 to 5 times.

| Group | Ran | Passed first time | Passed only alone | Failed twice |
|---|---|---|---|---|
| `plain` | 283 | 281 | 1 | 1: a race in the test `delete-restore:225`, fixed since |
| `sound` | 676 | 671 | 2, too slow | 3: `song-studio:1237` too slow, `polyrhythm-clap:158` microphone delay, `/about` layout shift |

1. **Bryan pushed the branch,** and "Re-run all jobs" gives the second and third runs, on the same commit.
2. **The Mac's side** is the release of 29 December, 15:58 (`677d3880`): 1,118 tests, 6 browsers, 16.4 minutes, none flaky. The
   trial's app, tools and tests are the same, apart from three test titles.
3. **Compare test by test:** time, failures, tests that pass only alone, and tests skipped on one side only.

**What counts as good:** three GitHub runs in which `plain` never fails; a list of `sound` specs that never needed a
rerun; and a time from push to last result under 10 minutes.

## What to expect

The Mac rows are simulated from the reference run's test times. The same simulation gives 17.5 minutes for the real
18.5, so read them as about a minute short.

| Browser stage | Mac | GitHub | How sure |
|---|---|---|---|
| Today, alone on the Mac | 17.5 min | | measured: 18.5 |
| WebKit first (one line in `playwright.config.ts`) | 15.8 min | | simulated |
| WebKit first, 8 browsers | 10.1 min or more | | a guess: assumes tests don't slow down |
| `plain` on GitHub | 15.1 min | 5 to 7 min | the GitHub time is a guess |
| `plain` on GitHub, and WebKit first | 13.4 min | 5 to 7 min | the same |
| `plain` and `sound` on GitHub | 3.9 min | 6 to 9 min | a guess: needs the sound tests to pass there |

The GitHub times assume a test takes 1.5 to 2.5 times as long as on this Mac, plus about 2 minutes to set the machine up.
Checkout and install take 17 seconds today; installing Chromium there hasn't been timed.

## Recommendation

1. **Done, without GitHub:** a release waits for room for its browsers, and other browser suites wait for it (on `main` since
   `5f410e9d`). WebKit first was left out: it would put WebKit beside three more browsers than now.
2. **Run the trial** for the `sound` answer.
3. **Only if it's good, propose the switch,** as its own decision for Bryan.

**Risks of the switch.** Every release would be uploaded, and public, before it is tested, which needs Bryan's standing
OK. A GitHub outage or queue would hold releases up, so the Mac must still be able to run everything. A test that passes on
Linux can still fail on a Mac, so a full Mac run would stay, say once a day.

## What the trial found: three runs

Run 52623381250, attempts 1 to 3, commit `ae487c13`, 29 December 2026: 959 Chromium tests a run on 13 machines. The Mac's side is release
`677d3880` (15:58). Nothing has been switched: a release is still decided on the Mac.

| | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Start to last result | 11 min 25 s | about 11 min | 10 min 49 s |
| Failed twice | 4 | 5 | 5 |
| Passed only when rerun alone | 3 | 5 | 6 |

17 tests failed at least once; 942 never did.

| Test | Runs 1, 2, 3 (F failed twice, a passed alone, - passed) | Why |
|---|---|---|
| layout-shift:226 /about | F F F | a real fault of the site; its fix is a branch of its own |
| polyrhythm-clap:158 | F F F | microphone delay 64-65 ms, limit 60 |
| song-studio:1237, 1431, 229, 507 | F a F, - F -, a a a, a a a | too slow writing the song down |
| song-studio:819 | - F - | tempo not back after Half tempo; cause unknown |
| song-studio:349 | - a - | not looked into |
| looper-overdub:667, 423 | - F F, - - F | a checkbox click is lost (the fault HANDOFF.md already lists) |
| looper-bleed:82 | - - a | status text late |
| delete-restore:225 | F - - | race in the test, fixed since |
| staff-reading:142, :59, settings:20, offline:200, stop-silence:150 | one `a` each | passed alone |

### If Song Studio, Looper and polyrhythm-clap stay on the Mac (66 tests, plus WebKit's 147)

- GitHub would take 893 of 1,106. In all three runs, everything else passed or passed alone, except delete-restore (fixed) and /about.
  That choice was made after seeing the failures, so it needs fresh runs to confirm it.
- Mac browser time: about 6 min (simulated 4.7, times 1.24, the gap between simulation and the real 16.4 today).
- GitHub: 3 to 5 min of tests by simulation on 13 or 9 machines, plus setup and reruns: about 6 to 8 min. An estimate.
- So the browser stage goes from 16.4 min on a quiet Mac to about 6 to 8.

### What it would take

1. The exact commit being released must be on GitHub before it's tested. Today only Bryan pushes. Nothing works without a decision here.
2. `land` must wait for the answer for that exact commit, and refuse on anything but a pass.
3. If GitHub is down or slow, the Mac runs everything, as now.
4. A full Mac run now and then, since Chromium on Linux isn't Chromium on a Mac.
5. The known faults list must be empty for a release: a release never lets a known failure through.
