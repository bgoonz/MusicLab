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
| [fixtures/](fixtures/) | Known-bad tools (each fails one named check), synthetic good tools where no template fits, the benchmark's dry-run tool, and the edit/repair case's starting tool. |

## The cases (corpus version 1)

| Case | Probe checks |
| --- | --- |
| `gap-click` | Start runs the clock; written tempo; count-in bars; clicking and silent bars alternate as asked (heard bar by bar from the scheduled sounds); Stop stops the clock and nothing sounds after it; a restart begins at bar 0 on a clicking bar. |
| `notation-midi` | A staff is drawn on the asked clef; three times: a wrong MIDI key (a semitone up) doesn't bring a new note, the right key does. Needs the shown note readable from `<lab-staff notes>` / `<lab-score notes>`; otherwise `primary` is "not judged" and left to the reviewer. |
| `numerals-memory` | Answers are given; progress is saved (`lab.load()` or `lab.memory` changed); it is the same after a reload. Musical correctness of the numerals is the reviewer's, with the answer key in the corpus. |
| `count-in-loop` | Count-in bars; tempo; the loop comes round a second time (and its range is the asked length); every played note is in the asked key; a clean Stop. |
| `long-context` | Details only in the supplied notes are on the page; no permission the notes rule out; tempo and key from the notes; a clean Stop. |
| `edit-repair` | A setting saved before the change is still used after a reload; Start, then Stop with no new error (the named defect). |

Every probe also records the console's error lines (`errors`). A check is pass, fail, or "not judged" (the
tool gave the probe nothing to measure; the reviewer covers it). The clock runs at double practice speed
during probes (`lab.clock.speed = 2`) so they hear more bars sooner; written tempo is what's checked.

What the probes can't judge, a musician reviews: each case's `reviewer` list. Rotate reviewer order and hide
which model or prompt built the tool, as the investigation asks.

## Running it

Heavy: run it through `scripts/heavy.sh`, on spare ports when another session's dev servers are up.

```bash
E2E_APP_PORT=5283 E2E_SANDBOX_PORT=5284 scripts/heavy.sh npx playwright test -c playwright.acceptance.config.ts --workers=2
```

With no variables it **validates the probes**: templates (Gap Click Ramp, Note Reader, Roman Numeral
Decoder) and the synthetic good tools must pass; each known-bad fixture must fail at its named check; the
benchmark's dry-run tool must fail at `start`. 17 tests, about a minute. Results: `test-results/acceptance/*.json`.

To **grade other tools**, point it at them (results are recorded, not asserted; add `ACCEPTANCE_STRICT=1` to
fail on any failed check, and `--pass-with-no-tests` when a run may hold no corpus tools):

- `ACCEPTANCE_TOOLS=<dir>`: tool files named `<case>.html` or `<case>--<anything>.html`.
- `ACCEPTANCE_BENCH=bench/results/<run>.json`: every result of a benchmark run built from a corpus prompt.
- `ACCEPTANCE_OUT=<dir>`: where the JSON results go.

Each result: `{ corpus, snapshot, case, tool, checks: [{ id, pass, note }], fails, errors }`, where
`snapshot` is the repo commit the probes ran at. Compare results only within one corpus version.

## From the benchmark (Investigation 07)

`scripts/benchmark.ts` saves every generated tool in `bench/results/<run>.json`. A result is graded when its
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
new check, so the check is shown to fail when it should. Inputs stay synthetic: no participant data.
