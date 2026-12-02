# Handoff: picking up on another computer

Where `main` stands, and what a new machine (or a new Claude session) needs to carry on.
Written 2026-11-30. For what's happening now (current state, who is changing what, open tasks), see
[session-handoff.md](session-handoff.md), which every session updates.

## Where things stand

- Branch `main`, pushed to GitHub; work happens there since 30 November 2026 (`rewrite` is merged and retired). The live site runs it:
  app https://practicelabmusic.com (Firebase Hosting; practice-lab-dev-9d0aa3.web.app still works), sandbox https://practice-lab-sandbox.pages.dev (Cloudflare Pages).
- Phases 1–13 have shipped. The [roadmap](roadmap.md) tracks remaining work, including community discovery and teacher sharing.
- Recent work:
  - Model picker: the four benchmarked models first, a **?** guide on hover, Opus 5.5 at medium effort by default (`apps/web/src/workshop/model-guide.ts`, `ModelGuide.tsx`).
  - Model comparison in the admin dashboard and `npm run bench` (`apps/web/src/admin/ModelLab.tsx`, `scripts/benchmark.ts`).
  - Calendar: drag routines from the row above the week onto today or later days; each drop is saved (Firestore when signed in, the device otherwise). Past days refuse drops and say why.
  - Pages are served `no-cache`, so a publish shows up on the next load.
- Not yet checked: saving the calendar while signed in (it goes through the same Firestore records as everything else, but nobody has tried it signed in).

## Setting up a new machine

1. `git clone https://github.com/bgoonz/MusicLab.git` (or `git fetch && git checkout main && git pull` in an existing copy), on branch `main`.
2. Node 26 (`.nvmrc`; at least 22.12). Then `npm install`.
3. Copy the files git leaves out, from the old machine, by hand (never commit them):
   - `.env`: the server's OpenRouter key and settings, for `npm run dev`'s `/api` server and `npm run bench`.
   - `apps/web/.env.local`: the Firebase web config.
   - Optional: `bench/results/*.json` (benchmark runs, readable on the dev server at `/dev/models`) and `.claude/launch.json` (dev server entries for Claude's browser preview).
4. `npm run dev` starts the app on http://localhost:5173, plus the API server and the sandbox.
5. To publish: `npx firebase login` and `npx wrangler login` once (in your own terminal), then
   `node scripts/deploy.mjs sandbox` and `node scripts/deploy.mjs app`. Firestore rules: `node scripts/deploy.mjs rules` (the app and rules deploys compile the rules first and stop if they don't compile).

## Checks

- `npm run typecheck`, `npx vitest run` (135 tests), `npx playwright test` (81 tests; the dev servers start themselves).
- E2E drags use real mouse moves (`drag()` in `tests/e2e/calendar.spec.ts`); Playwright's `dragTo` sometimes doesn't start an HTML drag.

## Working rules (for Claude sessions)

- Don't open `.env` or `apps/web/.env.local`; test that they work instead.
- The person signs in to Firebase, Wrangler and the app themselves; never handle their credentials.
- Commit at each verified milestone; push and publish only when asked. Stage files by name, never `git add -A`.
- The person's own notes in `docs/` (roadmap, ideation, maintainance notes) are theirs to commit.
- Other sessions may be working in the same folder: commit only your own changes, and publish from committed code.
