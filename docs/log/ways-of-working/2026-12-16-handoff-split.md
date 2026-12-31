# 16 December 2026: the session handoff split, and its rules turned into tools

Claude Opus 5.5, branch `claude/youthful-robinson-cf98ab`, at Bryan's request (a pasted review of how
sessions work: "delegate this task and pause other sessions if necessary to get it done").

**What changed**

- `docs/session-handoff.md` (160 KB) is retired to a pointer. Its parts now live in:
  [status.md](../../archive/records/status-2026-12-19.md) (Current state, Work in progress, Open tasks; under 10 KB, enforced by
  `scripts/coordination.test.ts`), [gotchas/](../../gotchas/README.md) (one file per area; five bullets that tests
  already enforce dropped), and this folder (one file per session; the old log is
  [archive-to-2026-12-16.md](../archive-to-2026-12-16.md), what archived chats left for Bryan is
  [2026-12-16-waiting-on-bryan.md](2026-12-16-waiting-on-bryan.md)).
- **In flight lines → claims.** `node scripts/claim.mjs add|list|clear` keeps claims as files in the shared git
  folder (`<git common dir>/practice-lab/claims`), seen by every worktree at once, never committed.
- `npm run status` (`scripts/status.mjs`): the three live markers and how far main is ahead, every worktree
  (merged, uncommitted files, locked, claimed, last git activity), claims, deploy and heavy-run locks, checks on
  main. `--tidy [--yes]` archives merged, clean, unlocked, unclaimed worktrees quiet for 12 hours (Bryan's
  standing OK, in rules.md).
- `npm run checks` (`scripts/checks.mjs`) records which checks passed on each tree, so nobody reruns them.
- `node scripts/deploy.mjs row <parts> "<what>"` writes and commits the rollback row (`scripts/rollback-row.mjs`).
- `npm run plans` lists each plan's status from its first paragraph; the docs index lists plans without status.
- Guards: `.claude/settings.json` deny rules (the `.env` files, `git add -A`, `git stash`, `git push`, raw
  `wrangler`/`firebase` deploys); `.githooks/` (refuse secrets files and conflict markers, warn when the main
  checkout leaves `main`), on through `git config core.hooksPath .githooks` (set on this Mac; setup.md says how).
- The admin change log decides "notes only" from the changed files (`isNoteFile`); the `Handoff:` prefix rule
  is retired. Takes effect with the next app deploy.
- The admin chat bundles `docs/status.md` instead of the handoff's sections, and no gotchas (Worker deploy).
- CLAUDE.md imports AGENTS.md (`@AGENTS.md`), the one copy of the short rules. Who ships: the session that built
  the work; the orchestrator only for combined releases Bryan asks for. Paid key reminder only near its limits.
- `.claude/launch.json` (main checkout, not tracked): removed `apple-ux` and `mtn-gaps`, whose worktrees are gone.
- Moving the repository out of iCloud: drafted as a human task, then dropped when the orchestrator did the move the same day.

**Checks and deploy:** `npm run checks` passed on `988c9a2e` (typecheck, lint, unit 3,051, Worker 302) and was
reused on the merge `a58bbe70` (same tree); `admin-panel.spec.ts`'s change-log test passed. Rollback row written by
the new `deploy.mjs row` (`3c248cf3`); **Worker deployed at `3c248cf3`** (version `4e7aaa8f`), `GET /deploy-meta`
confirmed. The change-log rule ships with the next app deploy.

**Not checked:** the admin chat answering live (staff sign-in); the hooks and deny rules on Codex and Cursor themselves (the hooks are plain git, so they apply).

## Later the same day: one way of working, and enforced claims

At Bryan's request through the orchestrator:

- **Resume files and this layout are one workflow.** A task's live state is its resume file, `docs/status.md` the
  overview, `docs/log/` the history, claims who holds which files. `npm run status` now includes the resume ledger,
  and AGENTS.md, rules.md, the resume README and the resume-work skill all say to start with that one command.
- **Claims are enforced.** `scripts/claim.mjs` keeps path claims in SQLite (`node:sqlite`, built into Node) in the
  shared git folder; taking one is one `BEGIN IMMEDIATE` transaction. `scripts/claim-hook.mjs` is the Claude
  PreToolUse/SessionEnd hook (Edit, Write, MultiEdit, NotebookEdit, and Bash commands that visibly write files)
  and a pre-commit check for every tool. It fails open and logs. `node scripts/claim.mjs feed` follows a one-line
  feed of grants, refusals and releases. Stale claims go by expiry (2 h for the hook, 12 h by hand), with their
  worktree, at session end (main checkout), or with `claim.mjs release`.
- **Not switched on for Claude yet:** the hook entries for `.claude/settings.json` are in setup.md, waiting for
  Bryan's OK. The commit-time check is on.
- **Kith** (github.com/connorhriley/kith) was not installed. From the research note: it is a pre-1.0 CLI with the
  same design (SQLite path claims, refused overlaps, Claude Code and Cursor hooks, a status view, plus port
  reservations). The in-repo version is about 500 lines with no dependency, sits in the git common dir all
  worktrees share, and fits our worktree-per-agent and shared-notes rules, so it isn't clearly better to adopt.
  Its Cursor hook could be a model for wiring Cursor later.
- Left as rules, since no hook sees them: commands that write files without naming them, and shared decisions
  (protocol, SDK API, migrations, rules, deploy.json, tokens) — see rules.md, Guards.
