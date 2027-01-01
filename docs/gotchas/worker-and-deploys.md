# Gotchas: Worker, data and deploys

The Worker, D1, Firestore rules, Stripe, Wrangler, the CSP and deploys.

_Read this file only when you touch its area. Add a gotcha as one dated bullet in the closest file. When a test
starts enforcing one with a clear failure message, delete its bullet. All areas: [README](README.md)._

- **Every request names its retry** (29 December): `workerFetch`, `apiFetch` or `withRetry`, never a bare `fetch`
  ([retries](../retries.md)). A test of a failing call waits for real: pass `sleep`, or fake `setTimeout`. A call that must fit in a
  time limit counts its tries: a payment's lock is 60 s, and one read plus one refund, twice each, is about 52 s.
- **The stems service on Modal** (17 December, E27): the web address comes from the function's name: the front
  door is `stems_web` so the address stays `…--practice-lab-stems-stems-web.us-east.modal.run`, which the Worker's
  `STEMS_URL` and the CSP name. Renaming it (or moving it into a class) changes the address and breaks Separate live
  (it did for three minutes on 17 Dec). Get it with `modal.Function.from_name("practice-lab-stems", "stems_web").get_web_url()`.
  After a redeploy a warm container of the old version can still answer for up to the 30 s idle window, so wait
  that long before testing a change. An AAC file at exactly the 6.5 min limit decodes a few hundredths of a second
  longer; the service allows 2 s over for that. The Worker's `/free/offer` is cached for 5 minutes, so the Separate
  button appears up to 5 minutes after the secrets are set.
- **A refund set aside by hand is matched when Stripe refunds it** (15 December, bug hunt A-1, once merged): `requestRefund`'s fallback takes the credit under `refund-request:<id>`, which `refundedFor(pi)` can't see. The `charge.refunded` webhook now puts that back first (`refund-request:matched:<pi>:<cents>`, via `ledger.setAsideMicro`) and then takes what is owed. Keep the two refs in step if either changes.
- **A broken stream doesn't mean a failed build** (9 December). Requests carry a `runId`; with one, the Worker doesn't abort on disconnect and records the outcome in `run_results`. Wrap any new AI stream in `withRecovery` (`apps/web/src/services/ai/builds/run-recovery.ts`) and show errors through `friendlyError`, never the raw message. Without a `runId` a disconnect still aborts, as before.
- **Long Worker streams must be in `waitUntil` from the start (7 Dec):** Cloudflare cancels a request's unfinished promises when the browser disconnects. Settling only in `finally` stranded runs (slot or hold kept for 15 minutes, then a "busy" refusal). See [build-reliability.md](../plans/ai-and-money/build-reliability.md).
- **The Worker has a Durable Object class, `BuildRun`** (31 December, `ai/build-host.ts`). Cloudflare refuses a Worker version without a class it knows, so
  `wrangler rollback`, the dashboard's Rollback or a deploy of an older commit can't go back past the deploy that added it: [how to undo it](../rollback.md#background-builds).
  Never rename or remove the class or its `[[migrations]]` entry. Its alarm releases what a stopped run held and must never start a build again. `worker` is called inside it with
  `env.RUN_HOST` set, so anything added to `fetch` in `index.ts` also runs there.
- **`analytics/{day}` and Firestore's 1,000-expression limit** (12 December, 0.8): a rule that checked every counter on each write refused writes that changed more than two counters once a day's document held all 20 (measured in the emulator). The rule now works out only the keys a write changes (`diff().affectedKeys()`). The rules test writes a 20-counter batch to a full day: keep it passing when you add counters.
- **A new daily counter needs `firestore.rules` deployed before the app** (10 December, Investigation 03). The `analytics/{day}` rule lists the allowed keys with `hasOnly`, so a browser that adds a key the live rules don't know has its whole counter write for that flush refused. Deploy order rules → app already does this; don't ship the app alone.
- **App Check is on demand:** every Worker request it guards must spread `await appCheckHeaders()`;
  `services/protected-requests.test.ts` lists them, so add a new one there.
- **The TURN relay reads the lesson room as the caller (4 December):** `POST /free/turn` needs `{ roomId }`,
  and the Worker reads `liveLessons/{roomId}` through Firestore's REST API with the caller's own ID token
  (`apps/worker/src/teaching/lesson-room.ts`), so Firestore's rules decide. It works because Firestore does **not**
  enforce App Check; turning that enforcement on would stop anyone buying the relay.
- **Stripe API version:** the account is on **2020-08-27**. Don't use fields that only exist in newer API
  versions (e.g. a payment intent's `latest_charge`); read charges with `GET /v1/charges?payment_intent=…`.
- **Workers and `fetch`:** call an injected `fetch` on its own (`const send = options.fetch; send(…)`), never
  as `options.fetch(…)`; Workers throw "Illegal invocation". Tests use a strict fake that catches this.
- **Cloudflare can't send the welcome email for free (9 December).** Email Routing's `send_email` binding and Cloudflare Email Sending on the Workers Free plan only reach verified destination addresses (`E_RECIPIENT_PLAN_RESTRICTED`); any recipient needs Workers Paid ($5/month). Fine for the admin alert, not for users. Mail to users goes through Resend's free plan (100/day, hard stop, no overage); see [welcome-email.md](../features/app/welcome-email.md).
- **The sandbox may fetch `/scores/` as well as `/sounds/`** (10 December, branch `claude/score-library-31dcf2`): `connect-src` in `apps/sandbox/headers.mjs`, a `_headers` rule and the offline copy. Still nothing outside the sandbox origin.
- **Vite plugins that run git must use the repository root** (9 December): `git ls-files` run from `apps/worker` lists only that folder. `repo-files-plugin.ts` uses `--full-name :/`.
- **Wrangler is pinned** (4.170.0, a dev dependency of `apps/worker` and `apps/sandbox`): run
  `pnpm exec wrangler …` in one of those folders, never `npx --yes wrangler@4` (it downloads whatever is newest).
  `overrides` in `pnpm-workspace.yaml` hold `@grpc/grpc-js`, `tar` and `ws` above their advisories; to move a
  package, use `pnpm update <name>` rather than editing the lockfile.
- **Wrangler outside `apps/worker`** needs `--name practice-lab-free`, or it can't find the Worker.
- **The app's CSP is enforced** (`firebase.json`): the browser blocks an outside origin (script, frame, fetch) that
  isn't listed there and in `apps/web/hosting-csp.test.ts`, and says so in the console. The dev server sends no
  CSP, so a new origin works there and fails live. To go back to report-only, rename the header to
  `Content-Security-Policy-Report-Only` and deploy the app. `scripts/heavy.sh npx tsx scripts/checks/csp-sweep.ts`
  sweeps the public pages in three browsers (`--policy firebase.json` tries this checkout's list on live
  pages first). GA4 sends each hit to three hosts besides `*.google-analytics.com` (17 December, I1).
