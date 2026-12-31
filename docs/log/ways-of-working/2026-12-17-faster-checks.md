# Faster checks and deploys (17 December 2026)

Session: faster-checks (Claude Opus 5.5, desktop app), branch `claude/faster-checks-f49799`. Plan:
[faster-checks.md](../../archive/plans/code/faster-checks.md). Nothing deployed: only scripts and docs changed, and nothing
in them runs on the live site.

## Timings (this Mac, M-series, 12 cores, measured)

| What | Before | After |
| --- | --- | --- |
| `npm run checks --force` (all four) | 51.8 s, one after another | 39.8 s, side by side |
| `pnpm run lint` | 2.3 s | 0.27 s warm cache (2.3 s cold) |
| Browser tests while working | full suite 1530–1648 s (recorded 16 Dec, `--workers=2`) | `e2e:changed` for a typical change: 21 s (3 specs, 15 tests) |
| Two-part deploy (sandbox + app) | two golden paths, 129.5 s each | one golden path: 129.5 s saved |

Before the change the four checks took typecheck 2 s, lint 3 s, Worker 5 s and unit 40 s: unit is now the
whole wait.

## What changed

1. **`scripts/checks.mjs`**: the standard checks still skip what passed on the same tree, and the rest run side
   by side with their output held and printed whole as each ends. The whole run takes one `heavy.sh` lock
   (it re-runs itself through heavy.sh), so it never runs beside another heavy run; unit no longer has its own
   heavy.sh. **`scripts/heavy.sh`** exports `PRACTICE_LAB_HEAVY_HELD=1`, and a heavy.sh started inside a heavy
   run goes straight on instead of waiting two hours on its own parent.
   **Dropped: skipping a package whose files didn't change.** The slow checks read the whole repository: unit
   tests read `docs/` (the log names, `docs/status.md` size, the docs library's picture budget) and the Worker
   bundles every doc, so no narrower key than the tree is safe, and the tree-level skip already exists. Only
   lint and typecheck could be narrowed, and they finish inside the unit run anyway.
2. **Lint**: `eslint --cache --cache-strategy content` (in `node_modules/.cache/eslint/`). A probe file with a
   conditional `useState` still failed the cached lint. **Dropped: oxlint.** Lint runs beside the 40 s unit run,
   so a faster linter saves nothing in `checks`, and it would add a dependency whose React hooks rules don't
   match ESLint's exactly.
3. **`npm run e2e:changed`** (`scripts/e2e-changed.mjs`): changed specs, specs importing a changed helper, and
   specs whose name or text mentions a changed file (template slug, file stem, kebab-case and its feature
   prefix; app folder and first word against spec names). Broad changes (SDK, protocol, sandbox source,
   shared helpers, configs, lockfile) are flagged with the full-suite command. Four or more specs go through
   heavy.sh. On the last 60 commits on main it found specs for most code changes; i18n locale files and a few
   `ui/` widgets map to none. Not Playwright's `--only-changed`: specs drive a browser and don't import app code,
   so its import graph only sees spec edits.
4. **`node scripts/deploy.mjs release <part,part...>`** (`scripts/deploy-release.mjs`): each part is the normal
   `deploy.mjs <part>` (preflight, lock, build, publish), in the order rules → sandbox → Worker → app, stopping
   at the first failure. Earlier checked parts get `GOLDEN_PATH_LATER=<last>` and skip their own check; if the
   release stops after such a part went live, that part is checked then. A single part is unchanged.

`docs/rules.md` and `AGENTS.md` name the new commands. Every safety check before a deploy still runs.
