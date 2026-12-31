# Stems behind credits, and one press separates (17 December 2026)

Session: "E27 stems setup (cool-spence)", branch `claude/cool-spence-28c00c`. Follows
[E27](2026-12-17-e27-stems.md), which put separating live. **Live in Worker and app `3ee6e09c`** (rollback row
"Stems behind credits", [rollback.md](../../rollback.md#deploys)); the service redeployed just before.

## What Bryan asked

- "If this service costs me... It should be behind the paywall of buying credits. The user should get 5 trials
  without even signing in. Then 10 free trials after creating an account and after that they should have to spend
  credits." Then: "Make sure there are no exploits of this system." His choices: 5 per device, capped; 5 cents a
  song; keep it on meanwhile.
- Then, on Song Studio's "Answer in the player: Instruments, then Send the song and separate it": "Get rid of this.
  When they click it it should just do it. This kind of guidance should be followed everywhere. Don't enforce it
  now but put it in some special instruction to be picked up later."
- Release: Bryan's decision, relayed by the orchestrator (17 December, about 7 pm): "Yes, release them". This
  covers the limits and prices described: signed out, 5 free per browser and per network within 30 a day for all
  visitors; signed in, 10 free once, then 5 cents of credit a song; no charge when a song fails to separate.

## What was built

- **Worker** (`apps/worker/src/stems.ts`, `app.ts`; migration 0022 `stems_uses`):
  - `POST /free/stems/status`: what the next song costs.
  - `POST /free/stems/ticket`: open to signed-out visitors (Origin and App Check still required). Visitors get 5
    free songs per browser id and per network (30 days), inside a pool of 30 a day for all visitors. An account
    gets 10 free songs once, then a 5-cent ledger hold `stems:<ticket>`. Every count runs inside one INSERT … SELECT,
    so two requests at once can't both pass.
  - `POST /stems/settle`: the service's report, signed with the stems secret, at most 10 minutes old. The first
    report decides the outcome; a repeat settles a paid song again from the kept outcome (the ledger settles once),
    so a report whose charge failed can be retried. Separated charges a paid song; not separated gives the
    person's own try or the credit back.
  - Brakes: 20 songs a day per account, free or paid; 2,000 free songs a month for everyone. These count every
    ticket, reported or not, failed or not.
  - The ledger leaves `stems:` holds out of the paid-build rules.
- **Service** (`services/stems/app.py`): after spending a ticket, every ending is reported once, in a `finally`,
  before the zip goes back; two tries, and a refusal is logged ("report refused by the Worker").
- **App**:
  - A browser id for signed-out songs (`stemsDevice`). The quote is shown beside the button and passed to the
    tool as `lab.media.stems.message`.
  - The button names the price ("Separate for 5 cents"). Sign in when the signed-out songs are used up; Buy credits
    when short (not on the phone apps). "Free separations have run out for everyone this month" when the monthly
    pool is what ran out.
  - A paid request sends `expect: "credits"` with the price that was on screen; the Worker refuses (409
    `stems_price`) a missing or lower price instead of charging.
  - A signed-out request sends no `Authorization` header at all (`worker-request.ts`), instead of `Bearer null`.
- **One press** (`controller.ts`, `ToolFrame.tsx`, `MediaPanel.tsx`, `templates/song-studio.html`): the separate
  command carries the app's press check (`#pressedInTool`, as for the file chooser), and a real press separates at
  once, **in the built-in templates on their own pages only**. A tool someone else wrote (or the Workshop's
  editable copy) can't tell which of its buttons was pressed, so there the player's own button sends the song.
  Written down as rule 9 of the [interaction standard](../../interaction-standard.md#every-page), marked not applied
  everywhere yet; the sweep is package U8 of the [intuitive app plan](../../archive/plans/tools-and-templates/intuitive-app.md).

## Exploits looked for

- **Failing on purpose.** Found in my own first version: a failed song gave the free try back, so starting songs
  and dropping the connection could run the GPU for free, again and again. Failed songs now count toward the
  daily brakes and the free pool; only the person's own free count gets the try back.
- **Forged or replayed:** a ticket needs the HMAC and is spent once at the service. A report needs the HMAC and is
  at most 10 minutes old; only the first decides the outcome.
- **Rotating identities:** a new browser id on the same network, or the same browser on a new network, is refused.
  IPv6 is counted by /56 (a home line usually gets a /56, so /64 would give it 256 networks). The visitor pool caps
  the total at 30 songs a day, about 90 cents of GPU at most. Many accounts are bounded by the monthly free pool.
- **Paying without seeing the price:** see the 409 above. A tool can't spend: one press is only for our own
  templates.
- **Independent review** (Opus subagent, before release): five findings, all fixed. Tickets that never got a
  report stopped counting toward the brakes (now every ticket counts, and the service is deployed before the
  Worker); IPv6 by /64 (now /56); a report followed by a failed charge was never charged (now settled again on a
  repeat); a tool press could spend credits (now built-in templates only); the price wasn't agreed (now sent and
  checked).

## Tests

- Worker: the stems tests in `app.test.ts` (signed-out songs, IPv6, visitor pool, App Check, account free then
  credits, charge and refund, settle on retry, failed songs counting, unreported tickets, forged and old reports,
  brakes, the offer, the Python signature vector) and the ledger test; 324 Worker tests pass.
- App: `stems.test.ts`; `npm run checks` passed on `dbd8cdce` (3,511 unit tests).
- Browser: `song-studio.spec.ts` "one press on Separate the instruments…" and "in a tool that can be changed, the
  player's own button sends the song", with the Worker and service stubbed; pass in Chromium, WebKit and Firefox.
  They run only with `E2E_FREE_API=https://free.test` (opt-in in `playwright.config.ts`), because the test app has
  no Worker address otherwise.
- Service: `python3 services/stems/test_ticket.py`; its report signature matches the Worker's test vector.
- Full Chromium suite at `6167e5bc`: 1,019 passed, 7 skipped, 2 failed, neither about stems
  (`templates.spec.ts:356`, a checkbox click; `listening-latency.spec.ts:381`, visual drift 20.92 against 20.73
  ms/min on a busy machine). Both passed rerun alone.
- Release: migration 0022 applied; golden path 21/21 (Chromium, WebKit, Firefox).
- Live check, 18 December 00:15 UTC:
  - The offer carries the new limits; a signed-out quote is 5 of 5.
  - A ticket without App Check gets 403, one from another site 403, and a forged report 401.
  - A signed report for an unknown ticket gets 404 (the service's address and signature reach the Worker).
  - On practicelabmusic.com, signed in, one press on Song Studio's "Separate the instruments" separated a song in
    21 seconds; the player got Vocals, Drums, Bass and Other instruments, and the next song showed "9 of 10 free
    separations left". The service's log has no refused or undelivered report.

## Noticed, not fixed

- The test app has no Worker address, so any spec of a Worker-backed feature skips unless `E2E_FREE_API` is set.
- Paid songs add to Modal's bill: raise the $20 spend limit before paid use grows.
