---
status: active
updated: 2026-12-17T00:25:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, pnpm switch)
branch: claude/pnpm-switch
worktree: .claude/worktrees/apple-store-deploy-d60dc5
---

# Switch the repo from npm to pnpm

## Goal

pnpm installs and runs everything (workspace, lockfile, scripts, hooks, CI, configs, docs); `npm run <script>`
keeps working; merged and deployed (sandbox, Worker, app) with the new deploy-worktree procedure.

## Next

Full e2e on spare ports in the outside worktree (`/private/tmp/claude-501/s/064911623314/scratchpad/pt`); then rebase
on main, message the orchestrator, merge, rollback row, deploy sandbox, Worker, app from a clean outside worktree.

## Done

- pnpm 12.29.0 (Homebrew); `pnpm-workspace.yaml` (allowBuilds, overrides); `pnpm import`; package-lock removed.
- Undeclared deps declared (workspace:* packages, zod, @capacitor/* in web, fonts in sandbox, root script deps, wrangler in sandbox).
- Scripts, Playwright configs, CI, launch.json, wrangler.toml, docs moved to pnpm; `npm run`/`npx` still work.
- iOS: commit `cap sync`'s Package.swift (paths into node_modules/.pnpm); Simulator build succeeded.
- Checks: all four pass; `npm run bench -- --dry` works.

## Tried

- A root `preinstall` guard: npm writes node_modules before it runs. npm already refuses `workspace:*` up front.

## Files

- package.json files, pnpm-workspace.yaml, pnpm-lock.yaml, scripts that shell out to npm/npx, configs, docs.

## Leave alone

- `.claude/settings.json` (Bryan edits it; twin rules listed in human-tasks).
- `docs/code-architecture/` (claimed by the code-architecture session).

## Needs a person

- none yet

## Verify

- `pnpm install --frozen-lockfile`, `pnpm run checks`, spare-port e2e, `npm run bench -- --dry`, iOS Simulator build.
