# Practice Lab

Several sessions (Claude, Codex, Cursor), on different accounts and computers, work on this project at once.
This file is the one copy of the short rules; `CLAUDE.md` imports it.

**Before editing** (questions, research and subagents skip this):

1. Run `npm run status`. It is the one place to start: live commits, worktrees, claims, locks and every task's
   resume file. If your task has a resume file, read that one file; then [docs/status.md](docs/status.md).
2. Claim your files: `node scripts/claim.mjs add "<session label>" <path or dir/>... --intent "<why>"`, and start a
   resume file for anything longer than a sitting ([docs/resume](docs/resume/README.md)). An edit to a file another
   session holds is refused, naming the holder: ask them or Bryan, don't work around it.
3. Touching an area? Read its gotchas file in [docs/gotchas/](docs/gotchas/README.md), only that one.

**pnpm is the installer** (since 17 December 2026): `pnpm install` in every new worktree, `pnpm add <name>
--filter <workspace>` for a dependency. `npm run <script>` and `npx <tool>` still work; `npm install`/`npm ci` don't.

**Everyday checks:** `npm run checks` (never inside heavy.sh) before committing; `npm run e2e:changed` for the
browser specs your change reaches; the full Playwright suite before a deploy.

Where things live: the resume file is a task's live state, `docs/status.md` the short overview, `docs/log/` the
dated history, claims who holds which files.

Follow [docs/rules.md](docs/rules.md). The short version: never switch the main checkout's branch; stage and
commit only your own files, by name; don't push unless Bryan asks; never open the `.env` files; a retired
template or discarded tool is kept in [docs/archive](docs/archive/README.md), never just deleted.

**Who ships:** the session that built the work reviews the committed code (`git diff main...<branch>`), merges
it into `main`, runs `npm run checks` (it records passes per commit, so nobody reruns them) and deploys with
`node scripts/deploy.mjs <part>` (several parts: `node scripts/deploy.mjs release sandbox,app`, one golden path)
after `node scripts/deploy.mjs row …` writes the rollback row, if no issues are
found (Bryan's standing OK, 9 December). If issues are found, don't deploy: fix or send back, and say what is
held. The orchestrator runs only combined releases Bryan asks for. Live data changes, secrets, spending and
pushing to GitHub still need Bryan's OK each time.

**When you stop:** update or finish your resume file; `node scripts/claim.mjs clear`; write one new file `docs/log/YYYY-MM-DD-<topic>.md`; replace
the lines of `docs/status.md` your work changed; new gotchas go in their area's file.

Bryan's own to-do list (only he can do these, ranked): [docs/human-tasks.md](docs/human-tasks.md); tick an item
when he finishes it, and add new human-only items there. Which doc to open for what: [docs/README.md](docs/README.md).
Setting up a computer: [docs/setup.md](docs/setup.md). How the code fits together:
[docs/code-architecture](docs/code-architecture/README.md).

**Paid AI key.** Remind Bryan only when a key is close to its limit: the paid OpenRouter key ($300 total,
expires 31 May 2027) or free AI ($15/month). `/health-check` tracks both.
[credits.md](docs/features/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026)

# Sunburst UI test

When the user asks for a Sunburst UI test, a Sunburst pass, or a before-and-after AI mockup of an app page, read `.claude/skills/sunburst-ui-test/SKILL.md` and follow it. Use the script there from the project root.

For a local page in Codex, reuse the dev server at `http://localhost:5173`. If it is down and `preview_start` is unavailable, use the `practice-lab` launch command from `.claude/launch.json` (`npm run dev`).

Use the available subagent to review the screenshot with the prompt from the skill. Use the local image viewer to inspect the PNGs and embed them in the final reply with Markdown image links and absolute paths. If the shell sandbox blocks Chromium or the OpenRouter request, use the normal Codex approval flow for the affected command.
