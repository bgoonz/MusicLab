# 17 December 2026: the repository moves from npm to pnpm

Claude Opus 5.5 (session "pnpm switch", started by the orchestrator). Bryan asked: "can you switch this
entire repo to pnpm instead of npm?", then "merge into main, deploy, update consumers".

## What changed (`02b891a7`, merged into `main`)

- **pnpm 12.29.0** (Homebrew; `packageManager` in `package.json`). `pnpm-workspace.yaml` holds the workspaces,
  the security `overrides` (`@grpc/grpc-js`, `ws`, `tar`) and `allowBuilds` (esbuild, workerd, re2 run their
  install scripts; `@firebase/util`, core-js, protobufjs don't). `pnpm import` kept every version npm had;
  `package-lock.json` is gone.
- **Dependencies npm's hoisting hid, now declared** where they are used, with no hoisting turned on:
  `workspace:*` links for `@practice-lab/*`, `zod` (server, Worker), the `@capacitor/*` plugins (web), the
  three `@fontsource` fonts (sandbox, a CSS `@import`), `wrangler` (sandbox, for its Pages deploy), and the
  packages root scripts and tests import (`playwright`, `tonal`, `tone`, `@tensorflow/tfjs`,
  `@spotify/basic-pitch`, `stb-vorbis`, `@coderline/alphatab`, `fflate`); `sharp` in mobile. Found by
  typechecking, building and scanning imports in a worktree outside the repo, where nothing falls back to
  the main checkout's `node_modules`.
- **Commands:** `deploy.mjs` (`pnpm exec firebase|wrangler`), `checks.mjs`, `build-prod.mjs`,
  `build-standalone.mjs`, `speed-serve.ts`, `layout-shift-site.mjs`, `grant-credits.mjs` (pinned wrangler,
  not `wrangler@4` from the network), the Playwright configs' web servers, `.claude/launch.json`,
  `wrangler.toml`, the GitHub workflow (installs pnpm with npm; no new action). `npm run <script>`,
  `npm run <x> -w <pkg>` and `npx <tool>` still work; `npm install` and `npm ci` refuse (the `workspace:*`
  versions) before writing anything.
- **iOS:** `CapApp-SPM/Package.swift` is now exactly what `cap sync ios` writes under pnpm (plugins by their
  `node_modules/.pnpm` folders, Capacitor by `symlinks/capacitor-ios`), the same on every machine for one
  lockfile, pinned by `apps/mobile/ios-project.test.ts`. Plugins reached through a symlink failed: `cap sync`
  rewrites each plugin's own `Package.swift` relative to its real folder. Android got only the path fix.
- **Deploy worktrees** run `pnpm install --frozen-lockfile --offline` (4.6 s here) instead of copying
  `node_modules`. Docs: `AGENTS.md`, `rules.md`, `setup.md`, `README.md`, gotchas, rollback, code-architecture
  chapters 1, 9, 10 and 14. Admin change log treats `pnpm-lock.yaml` as neutral.
- Bryan added the pnpm deny-rule twins himself (A31, `24f77b60`).

## Checks

- `pnpm run checks`: all four passed (unit 3,189, Worker 302).
- Full e2e on spare ports, outside the repo: 946 passed, 2 failed. `friction-rhythm.spec.ts:538` passed 3 of
  3 alone. `score-stave-isolate.spec.ts:233` passed 8 of 8 on the branch and failed 2 of 8 on `main` (npm): a
  race in the test (`expect(await staves())` right after a click), not the switch.
- `npm run bench -- --dry` ran ($0). iOS Simulator build (`xcodebuild`, Debug, no signing) succeeded after
  `cap sync ios`. No phone check; protocol and native code untouched, so 1.0 (29), 1.0.1 (37) and 1.0.2 (38)
  are unaffected.

## Deployed

Rollback row `76015fed`. Sandbox, Worker (version `4a7484fa`) and app, all `76015fed`, from a clean worktree
outside the repo. It also carried the **A7 page-help privacy sentence** (`c0b87e98`) to the app, and for the
sandbox and Worker the number-field and drill-minutes commits already live in the app. Golden path after
the sandbox: 21/21; after the app: 21/21 (Play not checked: Loop a Passage, online video in WebKit).

## Left

- Song Studio (`claude/dazzling-lumiere-f06a38`) and any other open branch: rebase and `pnpm install` (the
  orchestrator was told). The main checkout's `node_modules` is already pnpm.
- For the test owner: make `score-stave-isolate.spec.ts:233` wait for the stave count (flaky on `main`).
- The queued [faster checks](../../archive/plans/code/faster-checks.md) plan can start.
