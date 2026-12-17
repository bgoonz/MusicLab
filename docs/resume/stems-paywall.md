---
status: paused
updated: 2026-12-17T23:12:43Z
session: E27 stems setup (cool-spence)
branch: claude/cool-spence-28c00c
worktree: .claude/worktrees/cool-spence-28c00c
---

# Stems behind credits, and one press separates

## Goal

Song Studio's song separation (a paid GPU at Modal) sits behind credits, as Bryan decided on 17 December. Signed
out: 5 free per browser and network, inside a daily pool of 30 for all visitors. With an account: 10 free, once.
Then 5 cents of credit a song. No exploits. Also, one press on Song Studio's "Separate the instruments" separates
the song at once; the rule is written down for the rest of the app, not enforced yet. Done means it is live,
checked live, and documented (log, status, memory).

## Next

Wait until the full browser suite run that started at about 18:05 has finished, or is stopped. Then run
`python3 "/Users/bryan/Library/Application Support/Claude/side-session-notes/local_46c3408a-cabe-4217-8de9-b1a4c0769309/stems-paywall-web-fixes.py"`
from the worktree. It applies the last two review fixes on the app side (see Done, 5). Then:

1. Run `npx tsc -p tsconfig.json --noEmit` and `npx vitest run apps/web/src/sandbox/stems.test.ts`.
2. Commit, then run `npm run checks` with nothing else editing the tree.
3. Run the two stems browser tests with the stand-in Worker, in each browser:
   `E2E_FREE_API=https://free.test E2E_APP_PORT=5461 E2E_SANDBOX_PORT=5462 scripts/heavy.sh npx playwright test tests/e2e/song-studio.spec.ts -g "one press on Separate|player's own button sends" --browser=<chromium|webkit|firefox>`.
4. Release, **service first** (an old service never reports, so the Worker must not go live before it):
   `~/.local/bin/modal deploy services/stems/app.py`. Then merge into main and write the rollback row:
   `node scripts/deploy.mjs row worker,app "stems behind credits"`. Then
   `node scripts/deploy.mjs release worker,app` (it applies migration 0022 first).
5. Live check in the browser pane: signed out, the note and the free count; one press separates; the 6th signed-out
   song is refused. Signed in: 10 free.
6. Write `docs/log/2026-12-17-stems-paywall.md`; a draft is `stems-paywall-log-draft.md` in the same notes folder.
   Update the Song Studio 2 line in `docs/status.md` to live. Move this file to `done/`. Clear the claims.

## Done

1. Worker (commit 9b86f28f): `stems_uses` (migration 0022), `/free/stems/status`, `/free/stems/ticket` open to
   signed-out visitors (App Check still required), `/stems/settle` signed by the service, and `stems:` holds kept
   apart from build holds in the ledger. 20 Worker stems tests.
2. Service (`services/stems/app.py`): reports every spent ticket once, before the zip goes back. Committed, **not
   deployed to Modal yet**.
3. App: browser id, quote, price on the button, Sign in and Buy credits (no Buy link on phones), one press. Rule 9
   in `docs/interaction-standard.md` and package U8 in `docs/plans/intuitive-app.md` (Bryan: not enforced yet).
4. One press only in the built-in templates (6167e5bc): Song Studio 2's point. Other tools get the player's own
   button. Browser tests for both pass in Chromium, WebKit and Firefox.
5. Review fixes (5666684c, Worker and service):
   - Every ticket counts toward the daily limits and the free pool, reported or not.
   - IPv6 visitors are counted by /56.
   - A repeated report settles the hold.
   - The price agreed must be at least today's price.
   - The service logs refused reports.

   Still to do on the app side (the web-fixes script): send `price` with `expect: "credits"`, and keep `poolEmpty`
   for the wording. Until that is in, a signed-in person who has run out of free songs is refused with "stems_price"
   and can't pay. So don't release without it.
6. `npm run checks` passed and is recorded for 6167e5bc. Worker tests: all 324 pass at 5666684c.

## Tried

- The browser tests skip without `E2E_FREE_API`: the test app has no Worker address. A partial `/free/offer` stand-in
  breaks the page; give the whole offer.

## Files

- Worker: `apps/worker/src/{stems,app,config,index,ledger}.ts`, `migrations/0022_stems_uses.sql`, tests.
- App: `apps/web/src/sandbox/{stems.ts,MediaPanel.tsx,ToolFrame.tsx,controller.ts}`, `services/worker-request.ts`.
- `packages/protocol/src/{generate,media,stems}.ts`, `packages/sdk/src/media.ts`, `templates/song-studio.html`,
  `services/stems/`, `tests/e2e/song-studio.spec.ts`, `playwright.config.ts` (the opt-in `E2E_FREE_API`).

## Leave alone

- The claims on these files stay until the release is done.

## Needs a person

- Bryan: paid songs add to Modal's bill. Raise the $20 Modal spend limit before paid use grows.

## Verify

- `npx vitest run apps/worker apps/web/src/sandbox/stems.test.ts`; `python3 services/stems/test_ticket.py`; the two
  browser tests above.
