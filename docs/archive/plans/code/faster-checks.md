# Faster checks and deploys (queued 16 December 2026)

Status: **done, 17 December 2026** ([log](../../../log/ways-of-working/2026-12-17-faster-checks.md)). Built: 1 (parallel, not the
per-package skip), 2 (ESLint cache, not oxlint), 3 and 4. One session did all four. Measure each step
before and after, and keep a change only if it saves real time with the same safety.

Why: every session runs `npm run checks`, browser tests and deploys many times a day, so minutes saved on each run add up.
The savings below are estimates, not measurements.

## The four changes, biggest saving first

1. **Run the four checks at once, and skip what hasn't changed.** `scripts/checks.mjs` runs typecheck, lint, unit
   tests and Worker tests one after another, with no memory of the last run. Run them side by side, and skip a
   package whose files haven't changed since a passing run (Turborepo, or a small content-hash cache in
   `checks.mjs`). Keep the heavy lock: run in parallel inside it, not beside other heavy runs.
2. **Faster lint.** At least turn on ESLint's built-in cache (`--cache`). Then try oxlint for most rules, keeping
   ESLint only for the rules oxlint lacks. The lint must still catch everything it catches today.
3. **Only the affected browser tests during work.** Use Playwright's `--only-changed` (or a map of changed files
   to specs) as a fast everyday command. The full suite (139 spec files) still runs before every deploy, and the
   rules say which to use when.
4. **One golden path per release.** `scripts/deploy.mjs` runs the three-browser golden path after the sandbox and
   again after the app. When several parts go out together, run it once after the last part. A single-part deploy
   still runs it.

## Done when

- The before and after times for `checks`, a typical e2e run and a two-part deploy are in a `docs/log/` entry.
- `docs/rules.md` and `AGENTS.md` name the new everyday commands.
- Every safety check still runs before a deploy.
