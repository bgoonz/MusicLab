# Setting up a machine

How to get a copy of Practice Lab running, and how to publish. What is deployed and the open tasks are in [status.md](status.md) and `npm run status`; who is editing what, in `node scripts/claim.mjs`. Build scripts, env vars, and the deploy order are in [chapter 9](code-architecture/09-build-deploy-and-config.md).

Follow the [working rules](rules.md): don't open env files or handle sign-ins, commit only your own files by name, and use a branch worktree for larger changes. Reviewed work ships from `main` after the required checks. Pushing to GitHub needs Bryan’s approval each time.

## Setting up

1. `git clone https://github.com/bgoonz/MusicLab.git`. In an existing shared checkout, fetch and compare [status.md](status.md) with `git status -sb` and `git log --oneline -15` before starting.
2. Node 26 (`.nvmrc`; at least 22.12) and pnpm (`brew install pnpm`, once per computer; the version is in
   `package.json` `packageManager`). Run `pnpm install` in a fresh checkout or worktree. pnpm installs this
   repository since 17 December 2026: `npm install` and `npm ci` refuse it (the `workspace:*` versions and no
   `package-lock.json`) before writing anything, while `npm run <script>` and `npx <tool>` still work.
   Packages live once in pnpm's shared store (`~/Library/pnpm/store`), so a worktree's install takes seconds
   and almost no disk. Add a dependency with `pnpm add <name> --filter <workspace>` (or `-w` for the root).
3. Copy the files git leaves out, from the old machine, by hand (never commit them):
   - `.env`: the server's OpenRouter key and settings, for `npm run dev`'s `/api` server and `npm run bench`.
   - `apps/web/.env.local`: the Firebase web config. A production build without it ships with accounts off.
   - Optional: `bench/results/*.json` (benchmark runs, readable on the dev server at `/dev/models`) and `.claude/launch.json` (dev server entries for Claude's browser preview).
4. Turn on the shared git hooks once per clone: `git config core.hooksPath .githooks`. They refuse a commit
   that stages a `.env`, `.dev.vars` or key file or conflict markers, and warn when the main checkout leaves
   `main` ([guards](rules.md#guards)). It's set in the clone's own config, so every worktree of it has them.
5. `pnpm run dev` starts the app on http://localhost:5173, plus the API server and the sandbox.

## Checks

- `npm run checks` runs typecheck, lint, the unit tests and the Worker suite, and records which passed on the commit so they aren't rerun ([rules](rules.md#committing)). Then the affected Playwright specs. For the full browser suite use `scripts/heavy.sh npx playwright test --workers=2`. The dev servers start themselves for Playwright.
- Formatting: `npm run format` (Prettier 3.7.4, default settings; `npm run format:check` only reports). It skips the files in `.prettierignore`: the SDK reference, the deploy log, the status, log and gotchas files and the table-heavy docs the admin chat bundles stay compact. After formatting, run the Playwright suite: a few tests read text the formatter can split across lines.
- Drag tests use real mouse moves. Playwright's `dragTo` sometimes doesn't start an HTML drag. See [testing](code-architecture/10-testing.md).


## Path claim hook

`scripts/claim-hook.mjs` refuses an edit to a file another session has claimed ([rules](rules.md#guards)). The
commit-time check runs from `.githooks/pre-commit` for every tool. For Claude it also runs before each edit once
these entries are in `.claude/settings.json` (Bryan's OK first; they change what runs on every Claude edit):

```json
"hooks": {
  "PreToolUse": [
    {
      "matcher": "Edit|Write|MultiEdit|NotebookEdit|Bash",
      "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/claim-hook.mjs\"", "timeout": 5 }]
    }
  ],
  "SessionEnd": [
    { "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/claim-hook.mjs\"" }] }
  ]
}
```

A worktree on an older branch has no `scripts/claim-hook.mjs`; node then exits with an error, which Claude treats
as "go ahead". Cursor and Codex have pre-edit hooks too; wiring them to the same script is a follow-up (until
then the pre-commit check covers them). Watch grants and refusals with `node scripts/claim.mjs feed`.

**The claims board.** `npm run board` (from any checkout) serves a read-only page at http://127.0.0.1:5799
(`npm run board -- --port <n>` for another port) and prints new feed lines in the terminal. The page shows the
current claims (stale ones struck through) and the feed of grants, refusals, releases, cleared stale claims and
hook errors, refreshing every 2 seconds. It listens on 127.0.0.1 only, answers GET only and never changes a
claim. Ctrl-C stops it. The feed itself is `<git common dir>/practice-lab/claims-feed.log`, so `tail -f` works too.

## Stems service (Modal)

Song Studio's instrument separation runs on [Modal](https://modal.com) (workspace `bryan-guner`; [feature](features/song-studio.md#stems-live-17-december-2026)).
Modal's CLI needs Python 3.11 or newer and the Mac's own Python is 3.9, so it is installed with uv:
`brew install uv`, `uv tool install --python 3.12 modal`, `uv tool update-shell`, then `modal setup` once to link
the computer (token in `~/.modal.toml`). Until a new shell picks up the PATH, the command is `~/.local/bin/modal`.
Deploy with `modal deploy services/stems/app.py`; it takes about two minutes the first time, seconds after.

## Releasing from Windows

`npm run land` works on Windows as on the Mac. macOS's `lockf` is `scripts/lockf.mjs` there (one holder at a
time, freed when the holder exits or dies), and `scripts/windows.mjs` puts the right Node, pnpm and Git tools on
the PATH of everything a release starts. Set up once:

1. **Git for Windows 2.38 or newer:** `land` merges with `git merge-tree --write-tree`. The update can close
   programs running in Git Bash, so stop the other sessions first. Git's file watchers keep running after a session
   ends and hold the old `git.exe`: run `git fsmonitor--daemon stop` in each worktree. Bryan answers the Windows
   prompt. Then check `git --version`.

   ```powershell
   winget upgrade --id Git.Git -e --source winget --silent
   ```

2. **Node 26 first on the PATH** of the shell that runs `land`. The pinned pnpm comes from npm's cache:
   `npx --yes pnpm@<version in package.json> --version` puts it there. Install with that one
   (`npx --yes pnpm@<version> install --frozen-lockfile`). An older pnpm ignores the lockfile and rewrites it.
3. **Browsers:** `npx playwright install` for the versions this repository uses, WebKit and Firefox included. Ten
   specs open WebKit, and the check after a deploy opens all three. `npx playwright install --dry-run` lists them.
4. **The release folder,** a worktree with `main` checked out, at `scratch/release` in the main checkout (or set
   `PL_DEPLOY_DIR`; one already at `~/Developer/pl-release-main` still works): `git worktree add scratch/release main`,
   then install. Where the main checkout is
   on another branch, this folder is also the one `land` moves `main` in. Leave it on `main` with nothing
   uncommitted.
5. **The two env files in the release folder.** Bryan copies them; nobody prints them. Without both, `land` deploys
   from the branch's folder, which has none, and the app build stops.
   - `VITE_FIREBASE_PROJECT_ID` in `apps/web/.env.local` must be the `firebaseProject` in `deploy.json` (the
     live project has "dev" in its name). The deploy commands name their targets from `deploy.json` and
     `apps/worker/wrangler.toml`, but the build only checks that this value is set, not that it matches.
   - `VITE_FIREBASE_API_KEY` and `VITE_FIREBASE_APP_ID` must match the web app in the Firebase console (Project
     settings › Your apps), and `VITE_FIREBASE_EMULATORS` must not be there.
6. **Sign-ins:** `pnpm exec firebase login:list` in the root and `pnpm exec wrangler whoami` in `apps/worker`.
   Both print the account email.

Before each release:

- In the release folder, `git fetch`, then `node scripts/deploy.mjs all --check`. It deploys nothing and says
  whether `main` holds everything that is live. If it refuses, don't land: `land` tests for hours and moves
  `main` before its deploy meets the same refusal.
- Plug the PC in and keep it awake. On battery it sleeps after 10 minutes, and a release stops with it.
- Set `PW_WORKERS=2` on a small PC. Windows has no load average, so a browser suite there can't tell that the PC is
  busy, and `heavy.sh` checks only the free slots and memory.
- A worktree made before `.gitattributes` set LF line endings still has CRLF files, which fail six tests. With
  everything committed and `main` merged in, rewrite them in Git Bash:

  ```bash
  git ls-files --eol | grep -E '^i/lf +w/crlf' | cut -f2 > /tmp/crlf.txt
  tr '\n' '\0' < /tmp/crlf.txt | xargs -0 rm -f -- && git checkout --pathspec-from-file=/tmp/crlf.txt
  ```

Java 21 is needed only for the Firestore emulator (`npm run test:rules`, `test:tool-edit`, `test:e2e:live`). The
release checks don't use it, but a change to `firestore.rules` needs `test:rules` before it lands.

## Publishing

Sign in to Firebase and Wrangler yourself, once, in your own terminal (`npx firebase login`, `npx wrangler login`). Then use the deploy script, which compiles Firestore rules before an app deploy and applies D1 migrations before a Worker deploy:

```bash
scripts/heavy.sh node scripts/deploy.mjs worker
```

This example publishes the Worker. Publish each changed part in order: `rules`, `sandbox`, `worker`, `app`. Changes to the Admin Docs library ship with the Worker. Deploy only `main`'s commit: the script refuses a dirty folder, a commit that isn't on `main`, and one that doesn't contain what's live, and runs one deploy of a part at a time (`--check` runs only those checks; see the [deploy rules](rules.md#deploying)). The script builds whatever is in the folder, so publish from a clean worktree of a commit, with `apps/web/.env.local` copied in and not opened. The steps are in [chapter 9](code-architecture/09-build-deploy-and-config.md#deploy-from-a-clean-worktree). Afterwards, check https://practicelabmusic.com/deploy-meta.json and write the commit in the session handoff.
