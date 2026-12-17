# Working rules

The one place for how sessions work on Practice Lab. Claude, Codex, Cursor and other sessions run at the
same time, on different accounts and computers, and can't see each other's conversations. These rules keep
them from undoing each other's work or the live site. One way of working: a task's live state is its
[resume file](resume/README.md), [status.md](status.md) is the short overview, [docs/log](log/README.md) the dated
history, and claims say who holds which files. `npm run status` shows all of it. This file only says how to work. The "never"
rules a tool can enforce are enforced too (see [Guards](#guards)).

Change a rule only when Bryan decides one, and say so in a [log](log/README.md) file.

## Starting and finishing

1. **Before editing, run `npm run status`** (live commits, worktrees, claims, locks and every resume file on this
   Mac), read your task's resume file if it has one, then [status.md](status.md). Questions, research and
   subagents skip this. Then
   `git fetch`, `git status -sb` and `git log --oneline -15`: newer commits are someone else's work you
   haven't been told about.
2. **Claim the files before you edit:** `node scripts/claim.mjs add "<session label>" <path or dir/>...
   --intent "<slug: why>"` (label e.g. "Bryan / Mac, desktop app (Claude, tuner)"). Claims are rows in one
   SQLite file in the shared git folder that every worktree on this computer sees at once; no commit, no
   conflict. Taking one is a single transaction, so two sessions can't both get a file. `node scripts/claim.mjs`
   lists them; `npm run board` shows them and the live feed on http://127.0.0.1:5799. **One worktree per agent:** a
   claim belongs to its worktree (in the shared main checkout, to the session). Don't touch files another
   claim or resume file names; when an edit is refused, ask the holder or Bryan, or release a claim whose
   session is plainly done or gone (`node scripts/claim.mjs release <path>`), and say so. Create `docs/resume/<slug>.md` from
   [the template](resume/_template.md) ([steps](resume/README.md)) and rewrite its **Next** before a long or
   risky step, and again before you stop.
3. **Gotchas go in [docs/gotchas/](gotchas/README.md)**, one dated bullet in that area's file, as you find
   them; search first. Read an area's file only when you touch that area. When a test enforces a gotcha with
   a clear failure message, delete the bullet.
4. **When you stop:** set the resume file to `paused`, or move a finished one to `docs/resume/done/`
   (`status: done`, cut down to Goal, Done, Verify and any human-task ids). Run
   `node scripts/claim.mjs clear`. Write one new log file, `docs/log/YYYY-MM-DD-<topic>.md`: what changed,
   the commits, what's deployed, what's left. Replace the [status.md](status.md) lines your work changed.
   Commit them with your last commit.
   **Unfinished work is never left loose:** it is either merged into `main` or has a Work in progress row in
   status.md and a resume file, with its branch (or worktree) and the next step.
5. **Keep the shared notes short.** status.md stays under 10 KB (a test fails past that): replace stale
   lines, and don't copy in what `npm run status` reads (live commits, worktrees). A plan's status lives only
   in the first paragraph under its title; the [docs index](README.md#plans) lists plans without status
   (`npm run plans` shows them all). A resume file is rewritten the same way: **Next**, **Done** and
   **Tried** stay short. Never write secrets, keys, account emails or personal data in any doc.
6. **Who ships:** the session that built the work reviews, merges and deploys it ([Deploying](#deploying)).
   The orchestrator session ("Main chat task orchestrator") runs only combined releases Bryan asks for, and
   hands out work when he asks it to. Report to it when you finish or get blocked.
7. **Roles (Bryan, 16 December):** Bryan assigns the work, himself or through the orchestrator. Codex takes
   research, browser or app control and small, contained coding; Claude takes complex coding and reviews
   work a cheaper model wrote before it ships. Whoever builds a piece ships it. A brief names the resume file;
   the child rewrites that file's **Next** the same way and does not invent a second ledger.

## Resume files

Bryan, 16 December: the record of a task is its resume file. Any later session continues from that
file in [docs/resume](resume/README.md) after this chat stops or runs out of credits.
`node scripts/resume-status.mjs` lists every worktree on this machine.

- **Rewrite in place.** **Next** is one step. **Done** stays at five bullets, **Tried** at three.
- **Commit the file with the work, on the task branch.** On this Mac the status command sees the file
  in the worktree before that commit. Another computer sees it once the branch is fetched. Pushing
  still needs Bryan's OK.
- **Something only Bryan can do goes in [human-tasks.md](human-tasks.md)** in that same commit, in the
  list's existing shape. The resume file stores the id only.
- **A change a person can see updates its feature or plan doc in the same commit.** When nothing they
  use changed, leave those docs alone.

## The shared checkout and worktrees

- **Heavy runs go through `scripts/heavy.sh`.** On 8 December the Mac ran out of memory twice, from heavy runs on top of
  Xcode and other apps. One at a time was a bottleneck, so since 17 December a run starts when one of three slots is free
  and at least 25% of memory is free (`PRACTICE_LAB_HEAVY_SLOTS`, `PRACTICE_LAB_HEAVY_MIN_FREE`). Run the full
  Playwright or live suite, the full root vitest, `npm run build` and every deploy through it, e.g.
  `scripts/heavy.sh pnpm exec playwright test --workers=2` or
  `scripts/heavy.sh pnpm exec vitest run --maxWorkers=4`. Other callers wait, and say why. Single spec files
  and typecheck don't need it. A heavy.sh inside a heavy run goes straight on (`npm run checks` takes the lock
  itself, so never wrap it in heavy.sh).
- **Tests make no sound.** Bryan uses the site while tests run. Every browser test launches muted through `tests/mute.ts` (Chromium `--mute-audio`, Firefox `media.volume_scale` 0, WebKit `MUTE_SCRIPT`). Any new `chromium.launch()`, script or config must use it too. Never play audio through the speakers from a test or script.
- **Keep the load small.** Stop the dev servers, watchers and background runs you started once you're
  done with them, and don't leave `vite build --watch` running in a worktree you've finished with.
  There is no limit on subagents running at once (Bryan, 16 December); their heavy commands still go
  through `scripts/heavy.sh`.
- **Spend model tokens where a check can tell** ([investigation 09](investigations/09-multi-agent-token-economics.md)).
  Before you spawn a subagent or session: say how its result will be checked (tests, typecheck, a diff you
  read). Keep sequential work in one thread; a second agent is for independent lookups or separate tasks.
  A cheaper model takes a step only when that check can reject its work, and never has the last word
  (Claude reviews it, per Roles). Put the shared material first in a brief and the per-agent ask last, with
  no timestamp or role line at the top. Name the exact files and decisions it needs, so it doesn't
  re-read the repo to find them.
- **Many sessions share the main checkout** (`/Users/bryan/Developer/Music Tool`, on `main`). Never switch
  its branch (its post-checkout hook warns), reset it, or stash anywhere (the stash stack is shared by every
  worktree). Never restore or discard files you didn't change.
- **Merged worktrees are tidied (Bryan's standing OK, 16 December 2026):** a worktree whose branch is merged
  into `main`, with no uncommitted or untracked files, not locked, not claimed and quiet for 12 hours is
  archived: tag `archive/<branch>`, remove the worktree, delete the merged branch. `npm run status -- --tidy`
  lists them and `--tidy --yes` does it. Restore with `git branch <branch> archive/<branch>`.
- **Anything else needs Bryan's OK to delete:** an unmerged branch, a dirty or locked worktree, a stash, even
  one that looks stale. Give it a Work in progress row in [status.md](status.md) instead.
- **Never archive a plan, proposal or note whose work isn't finished.** If in doubt, keep it in `plans/`
  marked in progress.
- **Stage and commit only your own files, by name.** Never `git add -A`, `git add .` or `git commit -a`.
- **Bigger work goes in a worktree on its own branch.** Merge it into `main` in the main checkout when it's
  done. status.md conflicts resolve in favour of other sessions' newer lines; log files never conflict.
- **pnpm installs; run `pnpm install` in a new worktree** (17 December 2026; `brew install pnpm` once per
  computer). It takes seconds from the shared store. Without its own `node_modules`, imports resolve to the
  main checkout's (uncommitted edits included), so tests, typecheck and builds quietly use the wrong code.
  `npm run <script>` and `npx <tool>` still work; `npm install` and `npm ci` don't. Every package imports
  only what its own `package.json` (or the root's, for tooling) declares: add a missing one with
  `pnpm add <name> --filter <workspace>`, never by turning on hoisting.
- **A clean worktree has no `.env` or `apps/web/.env.local`: copy them in yourself, unread (Bryan, 10
  December).** Bryan can't see worktrees in his editor, so don't ask him to. Copy with `cp` from the main
  checkout and never open, print, grep or `cat` them:
  `cp "/Users/bryan/Developer/Music Tool/.env" "<worktree>/.env"` and
  `cp "/Users/bryan/Developer/Music Tool/apps/web/.env.local" "<worktree>/apps/web/"`. Both are
  git-ignored; check with `git check-ignore`. Without `.env.local`, `models.spec.ts` and `public.spec.ts`
  "posting asks you to sign in" fail. The local `.env`'s `OPENROUTER_API_KEY` is the **free** key, so a
  paid `npm run bench` needs `OPENROUTER_PAID_KEY` in `.env`, and only Bryan can add it: start
  `scripts/add-paid-key.sh "<worktree>"` in his Terminal panel. It asks for the key with input hidden
  and copies `.env` into the worktree. A `!` command in the chat can't read input, so don't use one. The script
  checks the key with OpenRouter and refuses the free one before spending anything.
- **After someone adds a dependency, run `pnpm install` in the main checkout.** The shared folder can fall
  behind the lockfile, and the app won't build.
- **Run e2e beside another session** on your own ports:
  `E2E_APP_PORT=5273 E2E_SANDBOX_PORT=5274 pnpm exec playwright test --output <yours>`. Reuse a dev server on
  :5173 that's already running.

## Secrets, money and live data

- **Never open `.env`, `apps/web/.env.local` or `apps/worker/.dev.vars`**, and never handle keys,
  passwords or sign-ins. Bryan pastes secrets into `wrangler secret put` and signs in to Firebase, Wrangler
  and every console in their own terminal or browser.
- **Live database changes** (D1 or Firestore) need Bryan's OK each time. Write them to apply once (guard
  with a `WHERE` on the current state).
- **Payments, refunds and purchases** on the live site happen only when Bryan clearly says so.
- **Spending needs Bryan's OK each time:** ads, `npm run bench` (real OpenRouter money), anything paid.
- **Key reminders.** Paid AI runs on its own OpenRouter key: **$300 total, expires 31 May 2027**. Free AI is
  capped at **$15 a month**. `/health-check` tracks both; remind Bryan only when one is close to its limit
  (spend near the cap, or the paid key within two months of expiry). See [credits](features/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026).
- **No dollar values for credits in the UI** (Bryan's rule): no "$X of AI", no markup percentages.

## Committing

- **Check before committing:** `npm run checks` runs typecheck, lint (the two React hooks rules only, with
  ESLint's cache; a suppression needs `-- why` on its line), the unit tests and the Worker tests side by side
  inside one `heavy.sh` lock (about 40 s), and
  records each result on the commit's tree in the shared git folder. A check that already passed on the
  same tree is skipped, so a reviewer or a merge that changes nothing doesn't rerun it; results count only
  from a clean worktree. `node scripts/checks.mjs list <rev>` shows what passed;
  `node scripts/checks.mjs run <name> -- <command>` records any other check (e.g.
  `run e2e -- scripts/heavy.sh pnpm exec playwright test --workers=2`). Also run the browser specs your change
  touches: **`npm run e2e:changed`** picks them from what changed since `main` (`--list` only prints the map) and
  says when a change is broad (the SDK, the protocol, shared helpers, configs): run the full suite for those.
  It is a guess for while you work; the full suite (about 26 minutes) still runs before every deploy.
- **GitHub runs the same unit-level checks on every push** (`.github/workflows/checks.yml`, Bryan's choice of
  11 December): typecheck, lint, the unit tests and the Worker tests, on Linux, with no browser tests. It runs
  only when Bryan pushes, so it never replaces the checks above. Linux tells file names apart by case and runs
  in UTC, which the Mac doesn't, so an import must match its file's name exactly and a test can't rely on the
  Mac's time zone.
- **Link the page.** The admin change log links a commit to the one page it changes. When a change is about
  one place but touches shared code, add a body line `Link: /path` (e.g. `Link: /settings#beta`); the log
  uses it and hides it.
- **Notes are told apart by their files** (since 16 December; no subject prefix needed). A commit that
  changes only `docs/`, root Markdown, `.claude/` or `.githooks/` is a note: the admin change log and the
  reload banner hide it (`isNoteFile` in `apps/web/src/admin/change-log.ts`). A commit that mixes notes and
  code counts as a code change and shows.
- **Don't push to GitHub unless Bryan asks.** `git push` is denied to Claude sessions: Bryan runs the push
  himself, or approves that one command.

## Deploying

- **Ready work ships as soon as it is checked (Bryan, 9 December 2026).** Bryan's standing OK: when a
  branch is finished, it is reviewed and deployed without waiting to ask him. **The session that built it
  does this** (Bryan, 16 December); `deploy.mjs`'s per-part lock and live-commit check stop one deploy from
  overwriting another. The orchestrator handles only combined releases Bryan asks for. Steps, in order:
  1. **Review the committed code yourself** (`git diff main...<branch>`), not just the session's report:
     correctness, security (rules, auth, staff-only routes, what is public), anything that could hide or
     break content for everyone if it fails, secrets, and that docs and tests came with it.
  2. **Merge into `main`** and run the checks on the merged result: `npm run checks` (it skips what
     already passed on the same tree), the rules suite when `firestore.rules` changed, and the full Playwright suite (or every spec the change can
     reach). Rerun a failure alone; a test that passes alone repeatedly is a flake, anything else is an issue.
  3. **No issues found: deploy** (rollback row, then rules → sandbox → Worker → app, only the parts that
     changed), verify live, write your log file and status lines, and tell Bryan what went out.
  4. **Issues found: don't deploy.** Fix it yourself if it is small and clearly within the branch's intent;
     otherwise send it back to the session that wrote it, and tell Bryan what is held and why.
- **Still Bryan's own OK each time, standing OK or not:** changing live data (a D1 `UPDATE`/`DELETE`,
  writing Firestore documents, resetting budgets or free builds), secrets, spending money, pushing to
  GitHub, and anything irreversible. A D1 migration or a rules change shipped with reviewed code counts
  as part of the deploy. An approval relayed from another session doesn't count.
- **Merge first, then deploy `main`'s commit.** Sessions in worktrees merge into `main` before deploying (a
  hotfix too). One deploy from `main` ships everything merged so far, so say in the rollback row what else
  goes out with yours.
- **Add a [rollback](rollback.md) row before every deploy:** in the main checkout run
  `node scripts/deploy.mjs row <part[,part...]> "<what goes out>" [--notes "<data or coupling notes>"]`. It
  reads each part's live commit from its marker, puts the row at the top of the table and commits only
  `docs/rollback.md` on `main`; the deploy then carries it. Edit the row by hand only to add detail.
- **Re-check what's live right before you deploy.** Run `git fetch && git log --oneline -5 origin/main main`,
  read the top of [rollback.md](rollback.md) and the live `/deploy-meta.json`. If something newer went out,
  rebuild from current `main`.
- **Several parts at once: `node scripts/deploy.mjs release <part,part...>`** (e.g. `release sandbox,app`). It
  deploys each in the order above, exactly as on its own, stops at the first failure, and runs the golden-path
  check once after the last of app and sandbox instead of after each (about 2 minutes saved). One part:
  `node scripts/deploy.mjs <part>`.
- **Use the script:** `node scripts/deploy.mjs <app|sandbox|worker|rules>` from a clean worktree of
  `main`'s commit (`git worktree add --detach <folder outside the repo> <commit>`, then in it
  `pnpm install --frozen-lockfile --offline`: seconds from the shared store, and drop `--offline` if it misses a
  package; copy `.env` and `apps/web/.env.local` in unread), never `wrangler … deploy` or `firebase deploy` directly (denied to Claude sessions). It refuses uncommitted changes, a commit that
  isn't on `main`, and one that doesn't contain the part's live commit (it lists what would be lost), and
  runs one deploy of a part at a time. `--check` runs only the checks. The Worker deploy applies D1
  migrations first; the app deploy compiles Firestore rules first.
- **`--rollback "<reason>"` is for real rollbacks only.** `--allow-unknown-live` is only for a part with no
  live marker yet, such as the first sandbox or Worker deploy after the guard (their `deploy-meta` answered
  404 until then).
- **An SDK change ships to the sandbox and the Worker.** Anything in `packages/sdk` needs a sandbox deploy,
  plus a Worker deploy so the AI builder's copy of `REFERENCE.md` (and its template examples) stays current.
- **A host↔sandbox message change ships the sandbox and the app together.** A change to
  `packages/protocol` or what the app and the tool frame send each other must go out in both parts, or tools
  break until the other side catches up.
- **After a deploy,** check the live markers (`npm run status` reads all three) and record the commits in
  your log file and status.md's Current state.
- **The golden-path check runs itself after an app or sandbox deploy** (`scripts/golden-path.ts`): each
  daily-five page on the live site in muted headless Chromium, WebKit and Firefox is opened signed out,
  timed until Play is ready, played, heard and stopped. It only reads, and a test tone made in the page
  stands in for the microphone. A failure changes nothing: read its line, run `npm run golden-path` again
  (`--page`, `--browser` narrow it), and roll back only if a page is really broken. Put its summary line in
  your log file. It adds about 2 minutes; `GOLDEN_PATH=0` skips it; a release runs it once.

## Retiring a template

**Nothing is thrown away (Bryan, 11 December).** A template that is retired, removed or merged into another is
first copied, as its last version, to [docs/archive/retired-templates/](archive/retired-templates/README.md)
(`git show <commit>:templates/<file>.html > docs/archive/retired-templates/<file>.html`), with a row in that
folder's README: file, title, date, and why. Do it in the same commit as the `git rm`. The same goes for any
other discarded tool worth a second look, such as AI test builds: put it in its own folder under
[docs/archive](archive/README.md) as an importable tool file (**Your tools › Import tool file**). Never
delete those folders without Bryan's OK.

## Guards

The "never" rules a tool can enforce are enforced, so a slip is refused rather than remembered:

- **Claude sessions** (`.claude/settings.json`, deny rules only; never loosen them): reading or editing
  `.env`, `apps/web/.env.local` and `apps/worker/.dev.vars`; `git add -A`, `--all` or `.`; `git commit -a`;
  `git stash`; `git push`; raw `wrangler … deploy` and `firebase deploy`.
- **Path claims at edit time** (`scripts/claim-hook.mjs`): before each Edit, Write, MultiEdit or NotebookEdit,
  and each shell command that visibly writes a file, it takes a 2-hour claim on that file or refuses the edit
  when another holder has it. A session's main-checkout claims go when it ends; others expire, go with their
  worktree, or are cleared. If the store can't be read the edit goes ahead and the feed says so. Shared notes
  (`docs/status.md`, `docs/human-tasks.md`, `docs/rollback.md`, `docs/log/`) are never claimed. **Waiting for
  Bryan's OK to switch on for Claude** (the hook entries in `.claude/settings.json`; see
  [setup](setup.md#path-claim-hook)). The commit-time check below is on already.
- **Every tool, Codex and Cursor included** (git hooks in `.githooks/`, on through `core.hooksPath`; see
  [setup](setup.md)): a commit that stages a `.env`, `.dev.vars` or key file, conflict markers, or a file
  another worktree has claimed is refused; a checkout that moves the main checkout off `main` warns.
- **Deploys:** `scripts/deploy.mjs` refuses a dirty folder, a commit not on `main`, one that would drop live
  work, and a second deploy of the same part at once.
- **Docs:** `scripts/coordination.test.ts` fails when status.md passes 10 KB or the old handoff grows back.

What no hook can see, so these stay rules:

- **A command that writes files without naming them** (a formatter, a code generator, `npm run …` scripts,
  `git merge`, `git checkout <branch>`): claim the folders it writes first (`claim.mjs add … dir/`).
- **A shared decision** two sessions can contradict while holding different files: the host↔sandbox messages
  (`packages/protocol`), the SDK's public API (`packages/sdk`, `REFERENCE.md`), D1 migrations,
  `firestore.rules`, `deploy.json` and design tokens. Claim the contract file itself before changing it, write
  the decision in your resume file, and read the intent of any claim near it.

## Code habits that bit someone

Technical gotchas are in [docs/gotchas/](gotchas/README.md), by area; the invariants are in
[conventions and invariants](code-architecture/11-conventions-and-invariants.md).
