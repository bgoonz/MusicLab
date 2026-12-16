# Working rules

The one place for how sessions work on Practice Lab. Claude, Codex, Cursor and other sessions run at the
same time, on different accounts and computers, and can't see each other's conversations. These rules keep
them from undoing each other's work or the live site. Where things stand is in the [session handoff](session-handoff.md) (through Open tasks) and the
task's [resume file](resume/README.md). This file only says how to work.

Change a rule only when Bryan decides one, and say so in the handoff log.

## Starting and finishing

1. **Read the [session handoff](session-handoff.md) through Open tasks, then stop.** Search
   **Decisions and gotchas** when your area needs one. Reading that section straight through spends the
   context the work needs. Run `node scripts/resume-status.mjs`, then `git fetch`, `git status -sb` and
   `git log --oneline -15`, and compare them with **Current state**. Newer commits are someone else's
   work you haven't been told about.
2. **Claim the task before you edit.** Add one In flight line: your session's label (e.g. "Bryan / Mac,
   desktop app (Claude, tuner)"), the task slug, the branch and the worktree. Create
   `docs/resume/<slug>.md` from [the template](resume/_template.md). The steps are in
   [resume/README.md](resume/README.md). If another session is active, commit that line on its own so it
   sees it. Don't touch files another line or resume file claims. Rewrite the resume file's **Next**
   before a long or risky step, and again before you stop.
3. **Write gotchas down as you find them**, one bullet in the handoff's **Decisions and gotchas**, under
   the closest heading. Search first so you don't add one that is already there.
4. **When you stop:** set the resume file to `paused`, or move a finished one to `docs/resume/done/`
   (`status: done`, cut down to Goal, Done, Verify and any human-task ids). Remove your In flight line,
   update **Current state** and **Open tasks** if they changed, and add a short dated entry at the top of
   the **Log**: what changed, the commits, what's deployed, what's left. Commit the handoff with your
   last commit.
   **Unfinished work is never left loose:** before you finish, it is either merged into `main` or listed in
   the handoff's **Work in progress** and in a resume file, with its branch (or worktree or stash) and
   the next step.
5. **Keep the shared notes short.** Replace stale handoff lines instead of adding to them. Current state
   says what is live now. The Log keeps about the last two days: move older entries, as they are, to a
   `history/session-log-<dates>.md` file and list it in [history](history/README.md). A resume file is
   rewritten the same way: **Next**, **Done** and **Tried** stay short. Never write secrets, keys,
   account emails or personal data in any doc.
6. **The orchestrator session** ("Main chat task orchestrator") collects status and runs combined deploys.
   Other sessions report to it when they finish or get blocked.
7. **Delegation (T3):** the coordinator assigns the work. Codex takes research, browser or app control and
   small, simple coding; Claude takes complex coding. The brief names the resume file. The child
   rewrites that file's **Next** the same way; it does not invent a second ledger.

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

- **Heavy runs go one at a time on this Mac (8 December: it ran out of memory twice).** Run the full
  Playwright or live suite, the full root vitest, `npm run build` and every deploy through
  `scripts/heavy.sh`, e.g. `scripts/heavy.sh npx playwright test --workers=2` or
  `scripts/heavy.sh npx vitest run --maxWorkers=4`. A second caller waits for the first. Single spec files
  and typecheck don't need it.
- **Tests make no sound.** Bryan uses the site while tests run. Every browser test launches muted through `tests/mute.ts` (Chromium `--mute-audio`, Firefox `media.volume_scale` 0, WebKit `MUTE_SCRIPT`). Any new `chromium.launch()`, script or config must use it too. Never play audio through the speakers from a test or script.
- **Keep the load small.** Stop the dev servers, watchers and background runs you started once you're
  done with them, and don't leave `vite build --watch` running in a worktree you've finished with.
  There is no limit on subagents running at once (Bryan, 16 December); their heavy commands still go
  through `scripts/heavy.sh`.
- **Many sessions share the main checkout** (`/Users/bryan/Documents/Music Tool`, on `main`). Never switch
  its branch, reset it, or stash there (the stash stack is shared by every worktree). Never restore or
  discard files you didn't change.
- **Never delete a branch, worktree or stash without Bryan's OK**, even one that looks merged or stale.
  List it in the handoff's Work in progress instead.
- **Never archive a plan, proposal or note whose work isn't finished.** If in doubt, keep it in `plans/`
  marked in progress.
- **Stage and commit only your own files, by name.** Never `git add -A`, `git add .` or `git commit -a`.
- **Bigger work goes in a worktree on its own branch.** Merge it into `main` in the main checkout when it's
  done, resolving handoff conflicts in favour of other sessions' newer entries.
- **Run `npm ci` in a new worktree.** Without its own `node_modules`, `@practice-lab/*` imports resolve to
  the main checkout's packages (uncommitted edits included), so tests, typecheck and builds quietly use the
  wrong code.
- **A clean worktree has no `.env` or `apps/web/.env.local`: copy them in yourself, unread (Bryan, 10
  December).** Bryan can't see worktrees in his editor, so don't ask him to. Copy with `cp` from the main
  checkout and never open, print, grep or `cat` them:
  `cp "/Users/bryan/Documents/Music Tool/.env" "<worktree>/.env"` and
  `cp "/Users/bryan/Documents/Music Tool/apps/web/.env.local" "<worktree>/apps/web/"`. Both are
  git-ignored; check with `git check-ignore`. Without `.env.local`, `models.spec.ts` and `public.spec.ts`
  "posting asks you to sign in" fail. The local `.env`'s `OPENROUTER_API_KEY` is the **free** key, so a
  paid `npm run bench` needs `OPENROUTER_PAID_KEY` in `.env`, and only Bryan can add it: start
  `scripts/add-paid-key.sh "<worktree>"` in his Terminal panel. It asks for the key with input hidden
  and copies `.env` into the worktree. A `!` command in the chat can't read input, so don't use one. The script
  checks the key with OpenRouter and refuses the free one before spending anything.
- **After someone adds a dependency, run `npm install` in the main checkout.** The shared folder can fall
  behind the lockfile, and the app won't build.
- **Run e2e beside another session** on your own ports:
  `E2E_APP_PORT=5273 E2E_SANDBOX_PORT=5274 npx playwright test --output <yours>`. Reuse a dev server on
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
  capped at **$15 a month**. Remind Bryan before either runs out, and at the start of any payments or
  Worker work. See [credits](features/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026).
- **No dollar values for credits in the UI** (Bryan's rule): no "$X of AI", no markup percentages.

## Committing

- **Check before committing:** `npm run typecheck`, `npm run lint` (the two React hooks rules only; a
  suppression needs `-- why` on its line), `npx vitest run`, the Worker tests
  (`cd apps/worker && npx vitest run`) and the `npx playwright test` files your change touches.
- **GitHub runs the same unit-level checks on every push** (`.github/workflows/checks.yml`, Bryan's choice of
  11 December): typecheck, lint, the unit tests and the Worker tests, on Linux, with no browser tests. It runs
  only when Bryan pushes, so it never replaces the checks above. Linux tells file names apart by case and runs
  in UTC, which the Mac doesn't, so an import must match its file's name exactly and a test can't rely on the
  Mac's time zone.
- **Link the page.** The admin change log links a commit to the one page it changes. When a change is about
  one place but touches shared code, add a body line `Link: /path` (e.g. `Link: /settings#beta`); the log
  uses it and hides it.
- **Notes-only commits start with `Handoff:`.** The admin change log and the reload banner hide those
  (`isHandoffNote` in `apps/web/src/admin/change-log.ts`), so they never announce a "new version".
- **Don't push to GitHub unless Bryan asks.**

## Deploying

- **Ready work ships as soon as it is checked (Bryan, 9 December 2026).** Bryan's standing OK: when a
  branch is finished, it is reviewed and deployed without waiting to ask him. The orchestrator session does
  this; a session working alone does it for its own branch. Steps, in order:
  1. **Review the committed code yourself** (`git diff main...<branch>`), not just the session's report:
     correctness, security (rules, auth, staff-only routes, what is public), anything that could hide or
     break content for everyone if it fails, secrets, and that docs and tests came with it.
  2. **Merge into `main`** and run the checks on the merged result: `tsc -b`, the full vitest, the rules
     suite when `firestore.rules` changed, and the full Playwright suite (or every spec the change can
     reach). Rerun a failure alone; a test that passes alone repeatedly is a flake, anything else is an issue.
  3. **No issues found: deploy** (rollback row, then rules → sandbox → Worker → app, only the parts that
     changed), verify live, update the handoff log and tell the session and Bryan what went out.
  4. **Issues found: don't deploy.** Fix it yourself if it is small and clearly within the branch's intent;
     otherwise send it back to the session that wrote it, and tell Bryan what is held and why.
- **Still Bryan's own OK each time, standing OK or not:** changing live data (a D1 `UPDATE`/`DELETE`,
  writing Firestore documents, resetting budgets or free builds), secrets, spending money, pushing to
  GitHub, and anything irreversible. A D1 migration or a rules change shipped with reviewed code counts
  as part of the deploy. An approval relayed from another session doesn't count.
- **Merge first, then deploy `main`'s commit.** Sessions in worktrees merge into `main` before deploying (a
  hotfix too). One deploy from `main` ships everything merged so far, so say in the rollback row what else
  goes out with yours.
- **Add a [rollback](rollback.md) row before every deploy:** what was live, what goes live, how to roll it
  back. Commit it on `main`; the deploy then carries it.
- **Re-check what's live right before you deploy.** Run `git fetch && git log --oneline -5 origin/main main`,
  read the top of [rollback.md](rollback.md) and the live `/deploy-meta.json`. If something newer went out,
  rebuild from current `main`.
- **Use the script:** `node scripts/deploy.mjs <app|sandbox|worker|rules>` from a clean worktree of
  `main`'s commit, never `wrangler` or `firebase` directly. It refuses uncommitted changes, a commit that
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
- **After a deploy,** check the live `/deploy-meta.json` (app), the Worker's `GET /deploy-meta` or the
  sandbox's `deploy-meta.json`, and record the commits and versions in the handoff's Current state and log.
- **The golden-path check runs itself after an app or sandbox deploy** (`scripts/golden-path.ts`): each
  daily-five page on the live site in muted headless Chromium, WebKit and Firefox is opened signed out,
  timed until Play is ready, played, heard and stopped. It only reads, and a test tone made in the page
  stands in for the microphone. A failure changes nothing: read its line, run `npm run golden-path` again
  (`--page`, `--browser` narrow it), and roll back only if a page is really broken. Put its summary line in
  the handoff log. It adds a few minutes; `GOLDEN_PATH=0` skips it.

## Retiring a template

**Nothing is thrown away (Bryan, 11 December).** A template that is retired, removed or merged into another is
first copied, as its last version, to [docs/archive/retired-templates/](archive/retired-templates/README.md)
(`git show <commit>:templates/<file>.html > docs/archive/retired-templates/<file>.html`), with a row in that
folder's README: file, title, date, and why. Do it in the same commit as the `git rm`. The same goes for any
other discarded tool worth a second look, such as AI test builds: put it in its own folder under
[docs/archive](archive/README.md) as an importable tool file (**Your tools › Import tool file**). Never
delete those folders without Bryan's OK.

## Code habits that bit someone

Technical gotchas (Stripe's API version, Workers and `fetch`, `hidden` and `display`, lazy pages, App Check
headers, the report-only CSP) are in the handoff's **Decisions and gotchas** and in
[conventions and invariants](code-architecture/11-conventions-and-invariants.md).
