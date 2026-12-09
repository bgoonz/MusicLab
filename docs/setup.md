# Setting up a machine

How to get a copy of Practice Lab running, and how to publish. What is deployed, who is editing what, and the open tasks are in [session-handoff.md](session-handoff.md). Build scripts, env vars, and the deploy order are in [chapter 9](code-architecture/09-build-deploy-and-config.md).

Follow the [working rules](rules.md): don't open env files or handle sign-ins, commit only your own files by name, and push or deploy only when asked.

## Setting up

1. `git clone https://github.com/bgoonz/MusicLab.git` (or `git fetch && git checkout main && git pull` in an existing copy). Work happens on `main`.
2. Node 26 (`.nvmrc`; at least 22.12). Then `npm install`.
3. Copy the files git leaves out, from the old machine, by hand (never commit them):
   - `.env`: the server's OpenRouter key and settings, for `npm run dev`'s `/api` server and `npm run bench`.
   - `apps/web/.env.local`: the Firebase web config. A production build without it ships with accounts off.
   - Optional: `bench/results/*.json` (benchmark runs, readable on the dev server at `/dev/models`) and `.claude/launch.json` (dev server entries for Claude's browser preview).
4. `npm run dev` starts the app on http://localhost:5173, plus the API server and the sandbox.

## Checks

- `npm run typecheck`, `npm test`, and `npm run test:e2e` (or `npm run check` for all three). The dev servers start themselves for Playwright.
- Formatting: `npm run format` (Prettier 3.7.4, default settings; `npm run format:check` only reports). It skips the files in `.prettierignore`: the SDK reference, the deploy log, the handoff and the table-heavy docs the admin chat bundles stay compact. After formatting, run the Playwright suite: a few tests read text the formatter can split across lines.
- Drag tests use real mouse moves. Playwright's `dragTo` sometimes doesn't start an HTML drag. See [testing](code-architecture/10-testing.md).

## Publishing

Sign in to Firebase and Wrangler yourself, once, in your own terminal (`npx firebase login`, `npx wrangler login`). Then use the deploy script, which compiles Firestore rules before an app deploy and applies D1 migrations before a Worker deploy:

```bash
node scripts/deploy.mjs sandbox
node scripts/deploy.mjs worker
node scripts/deploy.mjs app
```

`node scripts/deploy.mjs rules` publishes rules and indexes on their own. Deploy only `main`'s commit: the script refuses a dirty folder, a commit that isn't on `main`, and one that doesn't contain what's live, and runs one deploy of a part at a time (`--check` runs only those checks; see the [deploy rules](rules.md#deploying)). The script builds whatever is in the folder, so publish from a clean worktree of a commit, with `apps/web/.env.local` copied in and not opened. The steps are in [chapter 9](code-architecture/09-build-deploy-and-config.md#deploy-from-a-clean-worktree). Afterwards, check https://practicelabmusic.com/deploy-meta.json and write the commit in the session handoff.
