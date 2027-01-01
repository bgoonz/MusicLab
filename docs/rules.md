# Working rules

The details behind the short rules in [AGENTS.md](../AGENTS.md). One to three agents work at a time and keep
one running note, [HANDOFF.md](../HANDOFF.md). Change a rule only when Bryan decides one, and say so in
HANDOFF.md's **Latest**.

Simplified on 19 December 2026 (Bryan): path claims, the orchestrator session, resume files, `docs/status.md`,
a log file per session and the model roles are retired. What they were is in git history before `205cdb89`
and in [docs/archive](archive/README.md).

## Starting and finishing

- **HANDOFF.md is the only shared note.** **Now** is the current picture: what's live, parked
  branches, what waits on Bryan. **Recent** is one or two lines a stretch of work. **Latest** is the last
  stretch in full: what changed and why, what's live, what's left, the exact next step.
- **Before you start,** run `npm run who` (`scripts/agents/who.mjs`, read only). It works out the unfinished branches and
  worktrees on this Mac each time: the account on each (`app`, `T3`, or `unknown` when nothing shows it), when it was
  last touched, commits ahead, uncommitted changes, what it is about, and whether it is signed up to land. Two agents
  on the same files is the one thing to avoid; `git diff --stat main...<branch>` shows a branch's files. When you need
  one of them, ask that agent or Bryan.
- **Commit as you go, with a subject that says what the work is,** and keep the next step current in your branch's
  **Latest**, with Bryan's yes to it going live, or that it still needs one. That is how the others see it, and an
  account can run out without warning: [the next chat](agent-handoff.md) has only what is on the branch.
- **The hand-written Who is on what line is no longer asked for** (29 December): it sat on each chat's own branch, unseen
  until that landed, and none of the 23 unfinished branches had one. Add one only for work `npm run who` can't see, such
  as on another computer.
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
- **Each agent works in its own worktree on its own branch.** When it's done, `npm run land` from there
  puts it on `main` and live (Deploying).
- **Name the worktree folder and its branch after the work** (Bryan, 28 December): two to four words anyone would
  recognise, such as `.claude/worktrees/sheet-music` on `claude/sheet-music`. The app may add a short code at the
  end; that's fine. If it opened you in a random name (`kind-moore-3250ac`), make a named worktree before your
  first edit and work there. New work gets a new worktree, never an old one under another task's name. When you
  start a chat, give its branch a name; a subagent's `agent-…` worktree is for throwaway work only.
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

## Where files go

Bryan, 29 December: nothing for this project is created outside `/Users/bryan/Developer/Music Tool`. No folders
beside it in `~/Developer`, and none in the home folder, Documents, Downloads or Desktop.

| What | Where |
| --- | --- |
| A worktree | `.claude/worktrees/<name>` |
| The release folder `land` deploys from | `scratch/release` |
| Downloads, datasets, models, Python environments, bench output worth keeping | `scratch/<topic>/` |
| Notes to the next session | HANDOFF.md, never a loose file |
| Old spillover, kept in case | `scratch/old/` |
| Throwaway files | the session's own temporary folder, or `.cache/` in your worktree |

- **In the code and docs, a new file goes in the folder of its subject.** One that reaches about 25 files side by side gets subject
  folders (Bryan, 31 December), unless every file is the same kind of thing, like `templates/` ([how, and what stays flat](plans/code/folder-grouping.md#the-second-round)).
- **`scratch/` means the main checkout's,** `/Users/bryan/Developer/Music Tool/scratch/`. It is git-ignored, so it never
  reaches GitHub, and there is no other copy. One in a worktree goes when the worktree does.
- **Delete what you put there** when the work is done. Anything you didn't make needs Bryan's OK.
- **A tool that writes elsewhere by default** (a clone, a Python environment, a cache) gets a path in `scratch/`.
  Shared tool caches (pnpm, Playwright, Hugging Face, Xcode) and an app's own settings stay where the tool puts them.
- **Not moved yet:** the sound and model benches still read and write `~/.cache/practice-lab-*`, which their scripts
  name. Use those as they are; add no new ones.
- The `post-checkout` hook warns about a worktree made outside the project.

## The Mac

- **Heavy runs go through `scripts/heavy.sh`:** the full Playwright or live suite, the full root vitest,
  `npm run build` and every deploy. `npm run checks` and `npm run test:e2e` take a slot themselves, so never
  wrap them. Single specs and typecheck don't need it.
- **Up to three heavy runs at once** (Bryan, 20 December). A run starts when one of three slots is free, at
  least 25% of memory is free, and the 1-minute load average is at most 1.5 × the cores (18 on this Mac;
  `PRACTICE_LAB_HEAVY_MAX_LOAD`). heavy.sh says which one it waits on.
- **One release browser run at a time** (21 December). `npm run land` runs one landing (one train) at a time, and the
  release checks' browser stage takes `release-suite.lock` in the shared folder, so a hand-run
  `checks -- release` waits for it too. On 19–20 December two or three release suites at once pushed the load
  to 20–115: of 48 browser runs over 10 minutes, 9 passed, and 18 of their 22 hours went on runs that failed
  or were thrown away. One suite alone gets 5–6 workers and finishes sooner than three sharing the Mac.
- **Browser suites size themselves** when they start (`scripts/checks/browser/e2e-workers.mjs`): about half the free
  capacity under the gate's ceiling, (1.5 × cores − load) ÷ 2, at most an equal share of 6 with the other held
  heavy slots, 2 to 6 workers. WebKit
  specs run in their own project capped at 2 (`PW_WEBKIT_WORKERS`). `--workers` or `PW_WORKERS` wins.
- **A release waits for room, and other browser suites wait for it** (29 December). A suite keeps the count it
  starts with, so releases that began beside other heavy runs kept 2 browsers and took 37–41 minutes, not 18. Now a
  release's browser stage waits up to 8 minutes for room for 5 (or a steady 4), then goes with what there is. A
  held slot counts as a share of the Mac however little its run does, so when the load alone leaves room for 5 for
  90 seconds, the release takes 5 beside it. From its start, heavy.sh starts no other browser suite, for up to 40 minutes each. Checks, deploys and runs of
  under four specs aren't held.
- **Failures are rerun alone automatically.** When a `browser-full` or `browser-affected` run fails only on
  tests (at most 30), `checks.mjs` reruns just those, one worker, no retries. Each passes alone: the check
  passes and lists them as flaky under load (in the result, the output and `checks/flaky.log` in the shared
  folder). One fails alone: the check fails. Playwright itself never retries, so nothing runs twice under load.
- **Deploys still go out one at a time:** they ship `main`, and `deploy.mjs` refuses two deploys of a part.
- **Tests make no sound.** Bryan uses the site while tests run. Every browser test launches muted through
  `tests/mute.ts`; a new `chromium.launch()`, script or config uses it too, and a config calls `muteWebKit()` for WebKit.
- **Stop the dev servers, watchers and background runs you started.**
- **Many WebKit tests timing out at once** usually means the display went to sleep: run
  `caffeinate -u -d -t <seconds>` beside the run.

## Secrets, money and live data

- **Never open `.env`, `apps/web/.env.local` or `apps/worker/.dev.vars`,** and never handle keys, passwords
  or sign-ins. Bryan pastes secrets into `wrangler secret put` and signs in to every console himself.
- **Bryan's OK each time:** live database changes (D1 or Firestore; write them to apply once, with a `WHERE`
  on the current state), payments and refunds, spending (ads, `npm run bench`, anything paid), any push outside
  [Pushing in AGENTS.md](../AGENTS.md#shipping), and anything irreversible. An approval relayed by another agent doesn't count.
- **Key reminders.** Paid AI: **$300 total, expires 31 May 2027**. Free AI: **$30 a month**. Remind Bryan only
  when one is close (spend near the cap, or the paid key within two months of expiry).
- **No dollar values for credits in the UI.**

## Committing

- **Stage your own files by name.** Never `git add -A`, `git add .` or `git commit -a`.
- **`npm run checks`** runs typecheck, lint, the unit tests and the Worker tests in one `heavy.sh` slot, and
  records a clean result for the exact commit, so nobody reruns it. **`npm run e2e:changed`** runs the browser
  specs your change reaches (`--list` prints the map). That is all the testing a branch needs before
  `npm run land`: the landing runs the release checks once, on the commit that goes live (Deploying). Don't
  run `checks -- release` or the full suite on your branch as well; it only queues behind the landings.
- **A pushed `claude/...` branch gets its browser specs run on GitHub.** Read the answer with
  `node scripts/checks/github/github-browser.mjs answer` instead of queuing for the Mac. It's an early check: the release checks on the
  Mac still decide what goes live.
- **A new test goes where it is cheapest:** logic in a unit test, and in a browser spec only what needs the
  browser, added to the spec that owns the feature ([which kind, and where](code-architecture/10-testing.md#adding-a-test-which-kind-and-where)).
- **GitHub runs the same unit-level checks on every push** (Linux, UTC): an import must match its file's
  name exactly, and a test can't rely on the Mac's time zone.
- **Link the page:** when a change is about one place but touches shared code, add a body line `Link: /path`
  for the admin change log. A commit that changes only docs, root Markdown, `.claude/` or `.githooks/` counts
  as a note and is hidden from the change log.

## Deploying

- **Who says it goes live** (Bryan, 29 December: "very permissive unless something is really unsafe", until the app is
  more mature): finished work lands once reviewed and tested, without asking, even when musicians will notice it.
  Tell Bryan in a line afterwards. Borderline work lands too. Only [the list above](#secrets-money-and-live-data),
  and anything that weakens a security protection or a permission setting, asks first. Reviews, tests and rollback
  rows stay as strict.
- **Ready work ships when it's checked**, and **only `npm run land` puts work on
  `main`** (21 December). The agent that built it:
  1. Reviews its committed code (`git diff main...<branch>`): correctness, security (rules, auth, staff-only
     routes, what's public), anything that could hide or break content for everyone, and that tests and docs
     came with it. Runs the rules suite itself when `firestore.rules` changed. If a person would notice the
     change, it adds or updates its entry in [test-later.md](test-later.md) on the same branch; if not, it says
     "nothing for a person to test". Bryan says it works: remove the entry. He says it's wrong: that is work.
  2. Runs, in its own worktree on its branch with everything committed:
     `npm run land -- <parts|none> "<what goes out>"` (`scripts/land.mjs`). It signs up in `land-queue/` in
     the shared folder and waits for the land lock. Whoever takes the lock lands a **merge train**: its own
     branch and every landing signed up behind it, all checked by one release run (21 December: five app
     releases one after another took about 2.5 hours). For each branch it: merges it onto `main` (then onto
     the train) as one commit, "Merge branch '<branch>': <what>", with main as its first parent, and moves
     the holder's branch to it. A conflict only in `HANDOFF.md` or `docs/rollback.md` is resolved by keeping
     both sides' lines (rollback rows newest first, the table checked; `scripts/release/landing/land-merge.mjs`); any other
     conflict drops that branch out (merge `main` into your branch, resolve, land again). It refuses parts that don't cover the change (`scripts/release/deploy-parts.mjs`: most SDK changes ship the
     sandbox and the app, a generator or protocol change the Worker, and so on); refuses a D1 migration or a `services/`
     change without `--bryan-ok "<his words>"`, each branch on its own; runs `npm run checks -- release` once on
     the train's commit (not again if it already passed there); fast-forwards `main` in the main checkout to
     it; writes one rollback row for the train; deploys the union of its parts once through heavy.sh, with the golden path after, from `scratch/release` in the main checkout
     (or `PL_DEPLOY_DIR`; on Windows see [setup](setup.md#releasing-from-windows)), the worktree of main that holds the env files, so a branch worktree never needs
     them. `none` is for docs, tests and tooling. Each landing is a line in `land.jsonl` in the shared folder.
     A change that reaches no browser spec (notes, docs) runs none, however stale the last full pass.
     The browser stage reruns its failures alone by itself (The Mac): a test it lists as flaky under load is
     not an issue; a test that fails alone is: fix it on the branch and land again. Main is untouched until
     the checks pass. If a train of several fails, the holder lands alone and each of the others lands alone
     when its turn comes (marked `.solo`), so nothing ships that hasn't passed. Each waiting landing exits with
     its own result (`land.jsonl` has a line per branch, with `train`). A landing started by an older
     `land.mjs` never signs up and lands alone; `PL_LAND_TRAIN=0` does the same.
- **Docs-only branches don't wait for a release** (29 December). The command is the same, with `none`. A branch that
  changes only `HANDOFF.md` and Markdown under `docs/` is merged onto `main`, gets the quick checks
  (typecheck, lint, unit, Worker) and lands, in about a minute, while a release is still testing
  (`scripts/release/landing/land-docs.mjs`).
  - Everything else stands in line: code, scripts, hooks, `.claude/`, `AGENTS.md`, `CLAUDE.md`, pictures and
    `packages/sdk/REFERENCE.md` (the AI builder's). So does a docs branch that conflicts with the release being tested
    outside `HANDOFF.md` and `docs/rollback.md`, or meets one started by an older `land.mjs`. `land` says why.
  - The release then merges that `main` into the commit it tested. If only docs differ, it repeats the quick checks,
    once, and goes on; otherwise it tests everything again. It deploys an exact commit, so docs that land
    during the deploy aren't in it.
  - Nothing is deployed for docs: Admin › Docs and the admin chat show them from the next release that ships the
    Worker, however long that takes.
- **Never merge into `main` by hand**, and never merge work that can't go live now (it waits on Bryan, a
  paid service, a migration): it stays on its branch, listed under **Parked branches**, until it can. That
  is what held every other change behind Song Studio on 20 December. You don't need to merge `main` into
  your branch to keep up either: `land` does it, once, on the commit it tests. A hand merge into `main` makes
  the landing in progress merge and check again.
- **What the release checks run** (`scripts/checks.mjs`, `scripts/checks/release-select.mjs`; Bryan, 20 December):
  typecheck, lint, unit and Worker tests always, and a first visit on the built site when the change reaches any page:
  what it downloads (`speed`, about a minute) and that a running tool is taken over whole (`first-visit`). Browser specs: only those the changes since the last
  passing release can reach (21 December: an affected release counts too, so each landing tests its own
  change, not everything since the last full pass), recorded as `browser-affected`. Changes reach specs by
  name, and through the import graph: app code, package code (`@practice-lab/*` exports, `?raw` and
  `import.meta.glob`), up to the pages that use it. `node scripts/checks.mjs plan` prints the choice and why
  without running anything. The whole suite runs instead, recorded as `browser-full`, when:
  - no full pass is recorded on an ancestor of the commit, or it is more than **24 hours** old or more than
    150 commits back, or the test tools changed since;
  - **three affected releases** have passed on top of it, so at least every fourth release and at least once
    a day runs the whole suite;
  - the change reaches a shared foundation: the sandbox and any package code it can load (most of the SDK
    and the protocol: every tool runs it), `main.tsx`, `App.tsx` and anything every page loads at startup
    (Sidebar, banners, services, `global.css`), `apps/web/src/ui`, i18n code, Playwright config and test
    helpers, Vite config, a package's `package.json`, the root `package.json` or the lockfile, the build and
    check scripts;
  - a changed file reaches no spec, or `npm run checks -- release --full` asks for it.
  Either way the hosted Song Studio tests and the feedback form's, which skip in the suite as its app has no Worker address, then run by themselves
  with a stand-in one, and a skip there fails the check (30 December, `scripts/checks/browser/e2e-hosted.mjs`).
  Unit tests and deleted specs reach no spec. The limits count from the last passing `browser-full`, so a
  map mistake is caught by the full run within a day or four releases.
  `scripts/deploy.mjs` doesn't read check results: a passing release check of either kind is the go-ahead.
  3. After `land`: verifies live, updates HANDOFF.md and tells Bryan what went out. A failed deploy, or a
     landing interrupted after main moved, leaves main ahead of live: fix forward and land the fix, or run the
     same `land` again. What still has to go live is kept in `land-pending.json` in the shared folder, and the
     next landing deploys it with its own parts.
- **By hand** (a redeploy, a rollback, a deploy `land` couldn't finish): re-check what's live first
  (`git fetch && git log --oneline -5 origin/main main`, the top of [rollback.md](rollback.md),
  `npm run status`); write the rollback row with `node scripts/deploy.mjs row <part[,part...]> "<what goes
  out>" [--notes "…"]` in the main checkout; then use the script,
  from a clean worktree of `main`'s commit (the release folder, or `git worktree add --detach
  .claude/worktrees/<name> <commit>`, then `pnpm install --frozen-lockfile --offline`): `node scripts/deploy.mjs
  <app|sandbox|worker|rules>`, or `release <part,part...>` for several in order (rules, sandbox, Worker,
  app) with one golden-path check at the end. Never `wrangler … deploy` or `firebase deploy` directly. The
  script refuses uncommitted changes, a commit not on `main`, one that would drop live work, and two deploys
  of one part at once. `--rollback "<reason>"` is for real rollbacks only.
- **What ships together** (`land` checks it, `scripts/release/deploy-parts.mjs`): a `packages/sdk` change goes to
  the sandbox, to the app too when the player inside downloaded tools has that file (most do; the app serves it),
  and, for `REFERENCE.md`, to the Worker (the AI builder's copy); a changed template goes to the app and the Worker (the AI
  builder, the planner and page help read them); a `packages/protocol` or
  host↔sandbox message change goes to the sandbox, the app and the Worker together. Phone app 1.0 (29) can never be told to update, so messages, the Worker and the rules stay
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
  `git add -A`, `--all` or `.`; `git commit -a`; `git stash`; raw `wrangler`/`firebase` deploys. Each
  computer's own Claude settings (`~/.claude/settings.json`, and `~/.claude-t3/settings.json` for the T3 chats) deny a push
  that skips the check, is forced or deletes. `.githooks/pre-push` checks every push from every tool ([what it stops](push-check.md)).
- **Cloud first** (Bryan, 29 December): new work that can safely run in the cloud goes there
  ([which work, and how to start it](cloud-sessions.md)). Landing, deploys, keys, iPhone and sound stay on the Mac.
- **Cloud sessions** (Bryan, 28 December): may push their own `claude/...` branch without asking.
  `.githooks/pre-push` refuses every other branch there. Never `main`.
- **Every tool** (git hooks in `.githooks/`, on through `core.hooksPath`): a commit that stages a `.env`,
  `.dev.vars` or key file, or conflict markers, is refused; a checkout that moves the main checkout off
  `main` warns, and so does a worktree made outside the project folder.
- **Deploys:** `scripts/deploy.mjs` (above).

Technical gotchas are in [docs/gotchas/](gotchas/README.md) by area; the invariants are in
[conventions and invariants](code-architecture/11-conventions-and-invariants.md).
