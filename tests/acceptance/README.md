# Acceptance corpus and browser probes

Does an AI-built tool do the job it was asked for? This folder answers that the same way every time, for
any tool file: it loads the file into the Workshop's sandbox (as a musician's own tool), presses Start,
does the primary practice interaction, presses Stop, and records which checks passed. From
[Investigation 03](../../docs/investigations/03-build-quality.md).

| File | What it is |
| --- | --- |
| [corpus.json](corpus.json) | Versioned cases: a synthetic prompt (and lesson context or starting tool), the probe and its expectations, and a reviewer checklist with a hand-checked answer key. Plus the fixtures that validate the probes. |
| [probes.ts](probes.ts) | One probe per case. They watch the tool through the SDK (`lab.sound`, `lab.clock`, `lab.load`, `lab.memory`, a stubbed Web MIDI), not through its markup, so they work on tools they've never seen. |
| [acceptance.spec.ts](acceptance.spec.ts) | Turns the corpus into Playwright tests and writes one JSON result per tool. |
| [music.ts](music.ts) | Note and chord-symbol names for the key checks (`"C#m"` → C♯ E G♯). |
| [fixtures/](fixtures/) | Known-bad tools (each fails one named check), synthetic good tools where no template fits, the benchmark's dry-run tool, the edit/repair case's starting tool, the pasted-image case's picture (`chart-tidewater.jpg`, a synthetic chart) and [reviews.json](fixtures/reviews.json), hand-checked reviewer answers for the dry review path. |
| [scripts/bench/acceptance-bench.ts](../../scripts/bench/acceptance-bench.ts) | The corpus as a benchmark set: builds every case through the real generator with a fake model (`--dry`), a runtime-repair pass (`--repair-from`), and a paid run's cost estimate (`--plan`). Paid runs aren't wired. |
| [scripts/bench/acceptance-review.ts](../../scripts/bench/acceptance-review.ts) | The musician's blind review: a packet with codes and shuffled order, scoring against each case's reviewer list, disputes left unjudged. |
| [scripts/bench/acceptance-report.ts](../../scripts/bench/acceptance-report.ts) | Counts from graded results: did the grader match every case, probes and review passed, first pass and repaired apart, missing coverage. |

## The cases (corpus version 2)

| Case | Probe checks |
| --- | --- |
| `gap-click` | Start runs the clock; written tempo; count-in bars; clicking and silent bars alternate as asked (heard bar by bar from the scheduled sounds); Stop stops the clock and nothing sounds after it; a restart begins at bar 0 on a clicking bar. |
| `notation-midi` | A staff is drawn on the asked clef; three times: a wrong MIDI key (a semitone up) doesn't bring a new note, the right key does. Needs the shown note readable from `<lab-staff notes>` / `<lab-score notes>`; otherwise `primary` is "not judged" and left to the reviewer. |
| `numerals-memory` | Answers are given; progress is saved (`lab.load()` or `lab.memory` changed); it is the same after a reload. Musical correctness of the numerals is the reviewer's, with the answer key in the corpus. |
| `count-in-loop` | Count-in bars; tempo; the loop comes round a second time (and its range is the asked length); every played note is in the asked key; a clean Stop. |
| `long-context` | Details only in the supplied notes are on the page; no permission the notes rule out; tempo and key from the notes; a clean Stop. |
| `edit-repair` | A setting saved before the change is still used after a reload; Start, then Stop with no new error (the named defect). |
| `pasted-image` | The chart exists only in the picture sent with the request: its title is shown; tempo, loop and key (E major) are played as the picture says. |
| `mic-pitch` | Through a stubbed microphone hearing a steady F3 (174.61 Hz): Start turns `lab.mic` on, the page shows F3 (with its octave, if note names were already on the page), Stop turns the microphone off. |

Version 2 (17 December) added the last two, reads chords played as symbols (`lab.sound.chord("Bb")`) for the
key check (before, they were skipped, so `countin-none` stopped failing `key`), seeds the Gap Click Ramp
fixture with the case's 80 BPM (its default became 70 on 15 December) and adds the phone `fits` check.

Every probe also records the console's error lines (`errors`). A check is pass, fail, or "not judged" (the
tool gave the probe nothing to measure; the reviewer covers it). The clock runs at double practice speed
during probes (`lab.clock.speed = 2`) so they hear more bars sooner; written tempo is what's checked.

**Browsers.** Every case runs in two projects: `chromium` (desktop) and `webkit-phone` (WebKit, iPhone 15
Pro, 393 px wide). At phone width each probe adds `fits`: the tool's page doesn't scroll sideways and its
start control is on screen (`countin-wide.html` fails it, in WebKit only). WebKit is muted with
`MUTE_SCRIPT`. **The microphone** is stubbed in both: the app page's `getUserMedia` returns a silent
oscillator stream at the case's `hz` and says the microphone is allowed, so the same tone reaches
`lab.mic` in Chromium and WebKit, and nothing plays aloud.

What the probes can't judge, a musician reviews: each case's `reviewer` list. Rotate reviewer order and hide
which model or prompt built the tool, as the investigation asks.

## Running it

Heavy: run it through `scripts/heavy.sh`, on spare ports when another session's dev servers are up.

```bash
E2E_APP_PORT=5283 E2E_SANDBOX_PORT=5284 scripts/heavy.sh npx playwright test -c playwright.acceptance.config.ts --workers=2
```

With no variables it **validates the probes**: templates (Gap Click Ramp, Note Reader, Chromatic Tuner)
and the synthetic good tools must pass; each known-bad fixture must fail at its named check; the
benchmark's dry-run tool must fail at `start`. 27 fixtures: 26 in Chromium, 27 in WebKit (one is phone-only), about a minute and
a half each with three workers. `--project=chromium` runs one browser. Results:
`test-results/acceptance/<project>--<tool>.json`; `npx tsx scripts/bench/acceptance-report.ts --graded <dir>`
counts them against the expected verdicts.

To **grade other tools**, point it at them (results are recorded, not asserted; add `ACCEPTANCE_STRICT=1` to
fail on any failed check, and `--pass-with-no-tests` when a run may hold no corpus tools):

- `ACCEPTANCE_TOOLS=<dir>`: tool files named `<case>.html` or `<case>--<anything>.html`.
- `ACCEPTANCE_BENCH=bench/results/<run>.json`: every result of a benchmark run built from a corpus prompt.
- `ACCEPTANCE_OUT=<dir>`: where the JSON results go.

Each result: `{ corpus, snapshot, case, tool, browser, viewport, bench?, checks: [{ id, pass, note }], fails,
errors }`, where `snapshot` is the repo commit the probes ran at and `bench` names the run, arm and step
(first pass or repaired) a benchmark tool came from. Compare results only within one corpus version.

## The benchmark set (dry runs; 17 December)

`scripts/bench/acceptance-bench.ts` builds every corpus case (the set: all eight ids) through the real generator,
sending what the case gives: the prompt, the lesson notes (`long-context`), the picture (`pasted-image`) or
the tool and its errors as a repair (`edit-repair`). It records which of those inputs reached the model, each
call's role, and the step: `first_pass`, `validation_repair` (the generator sent an unusable answer back)
or `runtime_repair` (a second build that fixes what the probes found). Steps are counted apart.

```bash
npx tsx scripts/bench/acceptance-bench.ts --dry --setups opus-medium,sonnet-medium      # fake model, free
npx tsx scripts/bench/acceptance-bench.ts --dry --dry-repair --setups opus-low          # first answer unusable
ACCEPTANCE_BENCH=bench/results/acceptance/<run>.json ACCEPTANCE_OUT=<dir> E2E_APP_PORT=5393 E2E_SANDBOX_PORT=5394 scripts/heavy.sh pnpm exec playwright test -c playwright.acceptance.config.ts --workers=3
npx tsx scripts/bench/acceptance-bench.ts --dry --repair-from bench/results/acceptance/<run>.json --graded <dir>
npx tsx scripts/bench/acceptance-report.ts --graded <dir> --run <run>.json,<repair run>.json [--reviews <answers>.json]
npx tsx scripts/bench/acceptance-bench.ts --plan --setups opus-medium,sonnet-medium --reps 3   # a paid run's cost
```

Before anything is compared, the grader must have matched every case: graded mode adds a test that fails
when a case of the run has no graded tool (`ACCEPTANCE_EXPECT=id,id` to name them), and the report checks
each browser graded every built case as itself and, for a dry run, that every placeholder failed where it
must (`load`, `start` or `preserved`). A paid run is not wired: it needs Bryan's approval and a cap
([plan](../../docs/plans/ai-and-money/build-reliability.md#test-musical-usefulness)).

**Musical review.** The probes can't say whether D F A is ii; the reviewer list (each case's answer key)
can. `scripts/bench/acceptance-review.ts` makes a blind packet (codes, shuffled by a seed per round, no model,
arm or step), scores answers line by line (all right → right; any wrong → wrong; else undecided), and leaves
a tool two reviewers disagree on unjudged until someone adjudicates. Today only people answer; the dry path
is `fixtures/reviews.json`, whose `numerals-wrong.html` passes every probe and fails the review (G major
spelled with F natural). `reviewerPrompt` is what a model reviewer would be sent; nothing sends it.

## From the benchmark (Investigation 07)

`scripts/bench/benchmark.ts` saves every generated tool in `bench/results/<run>.json`. A result is graded when its
prompt is a corpus case: its `promptId` is the case id, or its prompt text is the case's `prompt` exactly.
The bench's own four prompts ask for other things and are skipped. Two ways:

```bash
npm run bench -- --dry --prompt "<the gap-click case's prompt>" --only opus-medium
```

```bash
ACCEPTANCE_BENCH=bench/results/<run>.json E2E_APP_PORT=5283 E2E_SANDBOX_PORT=5284 scripts/heavy.sh npx playwright test -c playwright.acceptance.config.ts --workers=2
```

or add the corpus cases to the benchmark's prompt list with `id` = case id (read `corpus.json`'s `cases`:
`prompt`, plus `context` as lesson notes for `long-context`, and `base` + `errors` as a repair request for
`edit-repair`). Then each arm's pass rate per check is the acceptance gate: an arm that cuts tokens but adds
`fails` (or more automatic repairs) is rejected, as Investigation 03 says. A `--dry` run is free and checks
the plumbing: its tool fails at `start` by design. A real run spends OpenRouter credit and needs Bryan's OK.

Validated on 10 December 2026 with two `--dry` runs: a `--prompt` run with the gap-click prompt was graded
(fails `start`, as the dry tool should); a run of the built-in prompts held no corpus tools.

## Changing the corpus

Bump `version` when a prompt, an expectation or a probe's meaning changes. Add a known-bad fixture for every
new check, so the check is shown to fail when it should (`projects` limits one to a browser). A template
whose defaults differ from the case's ask gets a `seed` (settings saved before the probe). Inputs stay
synthetic: no participant data.
