# Working rules

The details behind the short rules in [AGENTS.md](../AGENTS.md). One to three agents work at a time and keep
one running note, [HANDOFF.md](../HANDOFF.md). Change a rule only when Bryan decides one, and say so in
HANDOFF.md's **Latest**.

Simplified on 19 December 2026 (Bryan): path claims, the orchestrator session, resume files, `docs/status.md`,
a log file per session and the model roles are retired. What they were is in git history before `205cdb89`
and in [docs/archive](archive/README.md).

## Starting and finishing

- **HANDOFF.md is the only shared note.** **Now** is the current picture: what's live, who is on what, parked
  branches, what waits on Bryan. **Recent** is one or two lines a stretch of work. **Latest** is the last
  stretch in full: what changed and why, what's live, what's left, the exact next step.
- **Before you start,** add your line under **Who is on what**. Two agents on the same files is the one thing
  to avoid; when you need a file another agent's line covers, ask them or Bryan.
- **When you stop,** squeeze the old **Latest** into **Recent** and write yours, in your last commit, on your
  branch. Unfinished work is fine: say so in **Latest** and list the branch under **Parked branches**.
- **Things only Bryan can do** go in [human-tasks.md](human-tasks.md), in its existing shape (an id, a
  checkbox, his steps). HANDOFF.md names the id only.
- **A change a person can see updates its feature or plan doc** in the same commit. A gotcha another agent
  would hit is one dated bullet in its area's file in [docs/gotchas/](gotchas/README.md), after a search.
- **Never write secrets, keys, account emails or personal data** in any doc.

## The shared checkout and worktrees

- **The main checkout** (`/Users/bryan/Developer/Music Tool`) stays on `main`. Never switch its branch (its
  post-checkout hook warns), reset it, stash anywhere (the stash stack is shared by every worktree), or
  restore or discard files you didn't change.
- **Each agent works in its own worktree on its own branch.** Merge into `main` in the main checkout when
  it's done.
- **`pnpm install` in every new worktree.** Without its own `node_modules`, imports resolve to the main
  checkout's, so tests and builds quietly use the wrong code. Every package imports only what its own
  `package.json` declares: add one with `pnpm add <name> --filter <workspace>`. After someone adds a
  dependency, run `pnpm install` in the main checkout too.
- **The env files,** only when the work needs them (some browser specs, `npm run bench`). Copy them unread:
  `cp "/Users/bryan/Developer/Music Tool/.env" "<worktree>/.env"` and
  `cp "/Users/bryan/Developer/Music Tool/apps/web/.env.local" "<worktree>/apps/web/"`. Both are git-ignored.
  The local `OPENROUTER_API_KEY` is the free key; a paid `npm run bench` needs `OPENROUTER_PAID_KEY`, which
  only Bryan adds, with `scripts/add-paid-key.sh "<worktree>"` in his Terminal panel.
- **Deleting:** a worktree whose branch is merged, with nothing uncommitted, can go after tagging its branch
  `archive/<branch>` (`npm run status -- --tidy` lists them). An unmerged branch, a dirty worktree or a stash
  needs Bryan's OK. Restore an archived branch with `git branch <branch> archive/<branch>`.

## The Mac

- **Heavy runs go through `scripts/heavy.sh`:** the full Playwright or live suite, the full root vitest,
  `npm run build` and every deploy. `npm run checks` and `npm run test:e2e` take a slot themselves, so never
  wrap them. Single specs and typecheck don't need it.
- **Up to three heavy runs at once, releases included** (Bryan, 20 December: no more one release at a
  time). A run starts when one of three slots is free, at least 25% of memory is free, and the 1-minute load
  average is at most 1.5 × the cores (18 on this Mac; `PRACTICE_LAB_HEAVY_MAX_LOAD`). heavy.sh says which
  one it waits on. Start your release suite when your work is ready; the gate queues it.
- **Browser suites size themselves** when they start (`scripts/e2e-workers.mjs`): about half the free
  capacity under the gate's ceiling, (1.5 × cores − load) ÷ 2, at most an equal share of 6 with the other held
  heavy slots, 2 to 6 workers. WebKit
  specs run in their own project capped at 2 (`PW_WEBKIT_WORKERS`). `--workers` or `PW_WORKERS` wins.
- **Failures are rerun alone automatically.** When a `browser-full` or `browser-affected` run fails only on
  tests (at most 30), `checks.mjs` reruns just those, one worker, no retries. Each passes alone: the check
  passes and lists them as flaky under load (in the result, the output and `checks/flaky.log` in the shared
  folder). One fails alone: the check fails. Playwright itself never retries, so nothing runs twice under load.
- **Deploys still go out one at a time:** they ship `main`, and `deploy.mjs` refuses two deploys of a part.
- **Tests make no sound.** Bryan uses the site while tests run. Every browser test launches muted through
  `tests/mute.ts`; a new `chromium.launch()`, script or config uses it too.
- **Stop the dev servers, watchers and background runs you started.**
- **Many WebKit tests timing out at once** usually means the display went to sleep: run
  `caffeinate -u -d -t <seconds>` beside the run.

## Secrets, money and live data

- **Never open `.env`, `apps/web/.env.local` or `apps/worker/.dev.vars`,** and never handle keys, passwords
  or sign-ins. Bryan pastes secrets into `wrangler secret put` and signs in to every console himself.
- **Bryan's OK each time:** live database changes (D1 or Firestore; write them to apply once, with a `WHERE`
  on the current state), payments and refunds, spending (ads, `npm run bench`, anything paid), pushing to
  GitHub, and anything irreversible. An approval relayed by another agent doesn't count.
- **Key reminders.** Paid AI: **$300 total, expires 31 May 2027**. Free AI: **$15 a month**. Remind Bryan only
  when one is close (spend near the cap, or the paid key within two months of expiry).
- **No dollar values for credits in the UI.**

## Committing

- **Stage your own files by name.** Never `git add -A`, `git add .` or `git commit -a`.
- **`npm run checks`** runs typecheck, lint, the unit tests and the Worker tests in one `heavy.sh` slot, and
  records a clean result for the exact commit, so nobody reruns it. **`npm run e2e:changed`** runs the browser
  specs your change reaches (`--list` prints the map). Before a deploy, the release checks pick the browser
  specs themselves (Deploying).
- **A new test goes where it is cheapest:** logic in a unit test, and in a browser spec only what needs the
  browser, added to the spec that owns the feature ([which kind, and where](code-architecture/10-testing.md#adding-a-test-which-kind-and-where)).
- **GitHub runs the same unit-level checks when Bryan pushes** (Linux, UTC): an import must match its file's
  name exactly, and a test can't rely on the Mac's time zone.
- **Link the page:** when a change is about one place but touches shared code, add a body line `Link: /path`
  for the admin change log. A commit that changes only docs, root Markdown, `.claude/` or `.githooks/` counts
  as a note and is hidden from the change log.

## Deploying

- **Ready work ships when it's checked** (Bryan, 9 December). The agent that built it:
  1. Reviews its committed code (`git diff main...<branch>`): correctness, security (rules, auth, staff-only
     routes, what's public), anything that could hide or break content for everyone, and that tests and docs
     came with it.
  2. Merges into `main` and runs `npm run checks -- release` on one clean commit, plus the rules suite when
     `firestore.rules` changed. The browser stage reruns its failures alone by itself (The Mac): a test it
     lists as flaky under load is not an issue; a test that fails alone is.
- **What the release checks run** (`scripts/checks.mjs`, `scripts/release-select.mjs`; Bryan, 20 December):
  typecheck, lint, unit and Worker tests always. Browser specs: only those the changes since the last full
  browser pass can reach, recorded as `browser-affected`. `node scripts/checks.mjs plan` prints the choice
  and why without running anything. The whole suite runs instead, recorded as `browser-full`, when:
  - no full pass is recorded on an ancestor of the commit, or it is more than **24 hours** old or more than
    150 commits back, or the test tools changed since;
  - **three affected releases** have passed on top of it, so at least every fourth release and at least once
    a day runs the whole suite;
  - the change reaches a shared foundation: `packages/`, the sandbox, `main.tsx`, `App.tsx` and anything
    every page loads at startup (Sidebar, banners, services, `global.css`), `apps/web/src/ui`, i18n code,
    Playwright config and test helpers, Vite config, `package.json` or the lockfile, the build and check
    scripts;
  - a changed file reaches no spec, or `npm run checks -- release --full` asks for it.
  Only a passing `browser-full` counts as a baseline, so affected runs never stack on each other.
  `scripts/deploy.mjs` doesn't read check results: a passing release check of either kind is the go-ahead.
  3. No issues: deploys, verifies live, updates HANDOFF.md and tells Bryan what went out. Issues: doesn't
     deploy, fixes it or says what is held.
- **Re-check what's live first:** `git fetch && git log --oneline -5 origin/main main`, the top of
  [rollback.md](rollback.md) and `npm run status`. If something newer went out, rebuild from current `main`.
- **A rollback row first:** `node scripts/deploy.mjs row <part[,part...]> "<what goes out>" [--notes "…"]` in
  the main checkout. One deploy from `main` ships everything merged so far: say what else goes out.
- **Use the script,** from a clean worktree of `main`'s commit (`git worktree add --detach <folder outside
  the repo> <commit>`, then `pnpm install --frozen-lockfile --offline`): `node scripts/deploy.mjs
  <app|sandbox|worker|rules>`, or `release <part,part...>` for several in order (rules, sandbox, Worker,
  app) with one golden-path check at the end. Never `wrangler … deploy` or `firebase deploy` directly. The
  script refuses uncommitted changes, a commit not on `main`, one that would drop live work, and two deploys
  of one part at once. `--rollback "<reason>"` is for real rollbacks only.
- **What ships together:** a `packages/sdk` change goes to the sandbox and the Worker (the AI builder's copy
  of `REFERENCE.md`); a `packages/protocol` or host↔sandbox message change goes to the sandbox and the app
  together. Phone app 1.0 (29) can never be told to update, so messages, the Worker and the rules stay
  compatible with it.
- **The golden-path check runs itself after an app or sandbox deploy** (each daily-five page, muted, in three
  browsers). A failure changes nothing: run `npm run golden-path` again and roll back only if a page is
  really broken.

## Retiring a template

Nothing is thrown away (Bryan, 11 December).

A retired, removed or merged template is first copied, as its last version, to
[docs/archive/retired-templates/](archive/retired-templates/README.md) with a row in that README, in the same
commit as the `git rm`. Any other discarded tool worth a second look gets its own folder under
[docs/archive](archive/README.md) as an importable tool file. Never delete those folders without Bryan's OK.

## Guards

The "never" rules a tool can enforce are enforced:

- **Claude** (`.claude/settings.json`, deny rules only; never loosen them): reading or editing the env files;
  `git add -A`, `--all` or `.`; `git commit -a`; `git stash`; `git push`; raw `wrangler`/`firebase` deploys.
- **Every tool** (git hooks in `.githooks/`, on through `core.hooksPath`): a commit that stages a `.env`,
  `.dev.vars` or key file, or conflict markers, is refused; a checkout that moves the main checkout off
  `main` warns.
- **Deploys:** `scripts/deploy.mjs` (above).

Technical gotchas are in [docs/gotchas/](gotchas/README.md) by area; the invariants are in
[conventions and invariants](code-architecture/11-conventions-and-invariants.md).
