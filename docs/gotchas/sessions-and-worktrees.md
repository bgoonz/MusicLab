# Gotchas: sessions and worktrees

Working beside other sessions: agent worktrees and plans other sessions may be building.

_Read this file only when you touch its area. Add a gotcha as one dated bullet in the closest file. When a test
starts enforcing one with a clear failure message, delete its bullet. All areas: [README](README.md)._

- **`git worktree remove --force` deletes through a symlinked `node_modules`** (20 December, test trim 2): a throwaway worktree of `main` with `node_modules` linked to this worktree's, removed with `--force`, took `@playwright/test` out of the linked folder, and a browser run going at the time failed every file ("Requiring @playwright/test second time", "did not expect test() to be called here"). Delete the link with `rm` first, or give the throwaway its own `pnpm install`; then `pnpm install --frozen-lockfile --force` repairs the damaged one.
- **Look for `agent-*` worktrees before starting a plan's task** (11 December): `npm run who` lists them, and run `node scripts/agents/resume-status.mjs` (it reads every worktree's `docs/resume` file, including ones never claimed on `main`). A session's subagent can work from a plan branch and never put an In flight line on `main`; that night two sessions built the phone app's M1 at once.
- **Agent worktrees (7 Dec):** `isolation: worktree` agents start at an old commit (`44ec3f6` here), not `main`'s tip: tell them to reset to `main` first. Symlinking the main checkout's `node_modules` makes `@practice-lab/*` (SDK, protocol) resolve to the main checkout, so an agent changing the SDK sees main's copy in its sandbox build, and `packages/protocol/src/secrets.test.ts` fails there (passes in the main checkout).
- **The deep-research skill writes outside `docs/`** (16 December): it always saves to `reports/<title>.md` and `research_notes/<title>/` in the folder it runs from, and nothing there gets committed or indexed. When it finishes, move the report to `docs/investigations/NN-<topic>.md` and the notes to a `-notes/` folder beside it, list it in the investigations README, and queue any follow-up work in a plan and `status.md`. The 16 December agent-coordination research sat at the repository root, uncommitted, until someone asked about it.
- **pnpm's strict `node_modules` (17 December):** a package sees only what its own `package.json` declares, plus
  the root's tooling (vitest, vite, playwright) by walking up. A worktree under `.claude/worktrees/` also walks up
  into the main checkout's `node_modules`, which hides a missing dependency (the release folder is
  inside the project since 29 December, so a deploy no longer catches one). Check a new import by typechecking and
  building in a throwaway worktree in your session's temporary folder, then remove it. CSS `@import`s of
  packages count too (`apps/sandbox/src/fonts.css` needed the three `@fontsource` packages). Build scripts run
  only for packages listed under `allowBuilds` in `pnpm-workspace.yaml`; a new one that needs its script stops
  `pnpm install` with `ERR_PNPM_IGNORED_BUILDS`, so add it there (true or false) after checking what it runs.
- **Typecheck fails with `TS2717 … Property 'lab'` in `packages/sdk/src/index.ts`** (29 December): the shell is in the
  worktree through the old `~/Documents/Music Tool` link, so TypeScript loads every file twice. `cd` to the
  `~/Developer/Music Tool/…` path and run it again.
