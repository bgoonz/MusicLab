# Practice Lab

One to three agents (Claude, Codex, Cursor) work on this project at a time. This file is the short rules;
`CLAUDE.md` imports it. The details behind each rule are in [docs/rules.md](docs/rules.md).

## Start

1. Read [HANDOFF.md](HANDOFF.md). Picking up after an account or provider switch? Start with
   [docs/agent-handoff.md](docs/agent-handoff.md). Then `git fetch` and `git log --oneline -10`: newer commits are someone
   else's work.
2. Run `npm run who`: every unfinished branch and worktree on this Mac, which Claude account is on it (the desktop
   app or T3) and whether it's active. Pick an area nobody else is on. There are no claims or owners, and nothing to
   sign: your branch's name and commit messages are what the others see.
3. Work in your own worktree on your own branch, both named after the work (`bug-hunt-looper`, never
   `kind-moore` or `agent-a1fa4769`; [how](docs/rules.md#the-shared-checkout-and-worktrees)), then `pnpm install` in it. Only if your work needs them,
   copy `.env` and `apps/web/.env.local` in from the main checkout with `cp`, never opening them (Claude's
   guard refuses this: give Bryan the two `cp` lines in [docs/rules.md](docs/rules.md#the-shared-checkout-and-worktrees)).
4. **Cloud first** (Bryan, 29 December): new work that can safely run in the cloud goes there, to keep the Mac free.
   Check [which work goes where](docs/cloud-sessions.md#which-work-goes-where) before you start a task or another chat.
5. Touching an area? Read its file in [docs/gotchas/](docs/gotchas/README.md), only that one.

## While you work

- **Git:** stage your files by name. Never `git add -A`/`.`, `git commit -a`, `git stash`, or switch, reset or
  discard anything in the main checkout (`/Users/bryan/Developer/Music Tool`, always on `main`).
- **Files stay in this folder** (Bryan, 29 December): never make a folder or file for this project anywhere else
  on the Mac, `~/Developer` included. Worktrees go in `.claude/worktrees/`, everything else that isn't committed in the
  main checkout's git-ignored `scratch/` ([where](docs/rules.md#where-files-go)).
- **Secrets:** never open `.env`, `apps/web/.env.local` or `apps/worker/.dev.vars`; never handle keys,
  passwords or sign-ins. Bryan pastes secrets himself.
- **The Mac:** full test suites, builds and deploys go through `scripts/heavy.sh`. Tests make no sound (every
  browser launches muted through `tests/mute.ts`). Stop the servers you start.
- **Checks:** `npm run checks` before committing; `npm run e2e:changed` for the browser specs you reach. No
  full suite or `checks -- release` on your branch: `land` runs it once.
- **pnpm installs** (`pnpm add <name> --filter <workspace>`); `npm install`/`npm ci` don't work.

## Shipping

**Finished work lands without asking Bryan**, once reviewed and tested, even when musicians will notice it; tell him in
a line afterwards (29 December, until the app is more mature). Borderline? Land it. Only the list below asks first.
**Don't stop on a question you can settle yourself:** take the sensible choice that can be undone, write down what you
chose, and carry on. If something on the list needs Bryan, ask that one thing and keep working on the rest.

When your work is finished, review your own diff (`git diff main...<branch>`),
then, in your worktree on your branch, `npm run land -- <parts|none> "<what goes out>"`. It signs up and waits;
the landing ahead takes everyone waiting as one train: merges each onto main (resolving HANDOFF.md and
rollback-row conflicts itself), runs the release checks once on the result, moves main to it and deploys
the parts ([how](docs/rules.md#deploying)). Only `land` puts work on `main`: never merge into main by hand, and work
that can't go live yet (waiting on Bryan, a migration, a paid service) stays on its branch. Checks failed?
Main is untouched: fix it and land again.

**Pushing** (Bryan's standing OK, 29 December): Claude on the Mac may run `git push origin <branch>` for a finished
`claude/...` branch, and for `main` once what's on it is live or has nothing to deploy. Never forced, never a delete, a tag or
another address. The repository is public and a push can't be taken back: read what you are about to publish first. Work that
must not be public yet, such as a security fix, goes on a `private/<name>` branch ([how](docs/push-check.md)); only Bryan
decides that it may be public. If the push check or a permission rule stops a push, stop and tell Bryan. Don't look for another way.

**Still Bryan's OK every time:** changing live data, secrets, spending money, weakening a security protection, any push outside
**Pushing** above (a cloud session pushes only its own `claude/...` branch), deleting an unmerged branch, and anything that can't be undone.

## When you stop

Update [HANDOFF.md](HANDOFF.md) in your last commit: squeeze the previous **Latest** into **Recent**, write
yours in full (what changed, what's live, what's left, the exact next step). Anything only Bryan can do goes
in [docs/human-tasks.md](docs/human-tasks.md). Before deleting a branch, tag it `archive/<branch>`; a retired template goes to [docs/archive](docs/archive/README.md).

**Paid AI key:** remind Bryan only when the paid OpenRouter key ($300 total, expires 31 May 2027) or free AI
($30/month) is close to its limit; `/health-check` tracks both.

Skills live in `.claude/skills/<name>/SKILL.md`, linked from `.agents/skills/`. Which doc to open for what:
[docs/README.md](docs/README.md). Setting up a computer: [docs/setup.md](docs/setup.md). How the code fits
together: [docs/code-architecture](docs/code-architecture/README.md).
