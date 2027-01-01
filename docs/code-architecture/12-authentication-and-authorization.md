# 12. Authentication and authorization

Who the person is, and which program is allowed to believe it. Four checks, and none of them delegates to the others:

| Check | Program | Question it answers |
|---|---|---|
| Firebase Auth | The app | Is this browser signed in, and as which uid? |
| `firestore.rules` | Firestore | May this uid read or write this document? |
| The Worker | `apps/worker` | Is this bearer token real, is this origin the app, and may this account spend? |
| The manifest | The sandbox host | May this tool open the microphone, save a file, play a video? |

A stolen ID token does not weaken the rules: the rules key off `request.auth.uid`, and the token's uid is what Auth says. A forged message from a tool does not weaken Firestore: the tool never holds a token. A rule that allows a write does not cause the Worker to spend money.

## 1. Identity

### Three kinds of caller

| Caller | How they appear | What they can reach |
|---|---|---|
| Guest | `guest-{uuid}` in localStorage. No Firebase user | On-device stores. Public Firestore reads |
| Account | A Firebase uid | Their `users/{uid}` tree, plus the public collections the rules allow |
| Admin or staff | See below. These are different lists | The admin UI, or the Worker admin routes |

There is no email-link sign-in. The website offers Google, as a popup created on the first click (`services/sign-in/firebase-auth.ts`), so the app does not load the Google script for a guest who never signs in. iOS offers Apple and Google through `NativeSignInPlugin.swift`. The plugin returns a credential. Firebase accepts it (`services/sign-in/native-sign-in.ts`). Android does not have that plugin yet.

The app can hand a signed-in session to the website. `POST /handoff/create` (Firebase bearer, app origins, and only when `SIGN_IN_HANDOFF` is on) stores a one-time code in D1. The website redeems it with `POST /handoff/redeem` and signs in with the resulting custom token. `handoff-fragment.ts` strips the code from the URL before the rest of the app boots. Codes are single-use (`sign_in_handoffs`).

When Firebase is not configured, `LocalAuthService` is the whole auth system and every repository is the device one.

### Boot order

`main.tsx` waits until Auth has settled, and until the account's first data has loaded when someone is signed in, before it renders. A guest does not wait on Firestore. The cap is a few seconds so a stalled network still paints.

Signing out clears the in-memory account cache (`services/account/account-cache.ts`) and drops the offline progress mirror. The device's guest data is still there, which is what makes "move to my account" possible after the next sign-in.

### Guest → account

[Flow 8](03-runtime-architecture.md#flow-8-guest--account). The rename map in localStorage is what makes a half-finished move safe to retry.

## 2. Authorization in Firestore

`firestore.rules`. The app cannot widen these. The admin UI finds out it is allowed by trying to read `admin/config`. A failure means "not an admin", not "ask the Worker".

### The two predicates

- **`isOwner(uid)`** — `request.auth.uid == uid`.
- **`isAdmin()`** — the token's email is verified, and it is either the owner's email or one of `admin/config.adminEmails` (the list is capped).

`freshAdmin()` is `isAdmin()` with a sign-in from the last 10 minutes, for the sensitive actions (the admin list, warnings and bans, removing someone's work). The admin page asks for it right after the click (`admin/fresh-sign-in.ts`); the Worker's `freshStaffOnly` does the same for refunds and awards. A session made from a sign-in link (provider `custom`) never counts as fresh: its sign-in time is new although nobody signed in.

Staff on the Worker is not `isAdmin()`. A person can be one and not the other. Features that need both (an admin button that calls a staff route) have to tolerate either check failing.

### The collection map

The table in [Data model](07-data-model.md#firestore-security-rules) is the list. The patterns below are the ones to copy when adding a collection.

### Four patterns worth copying

1. **Owner tree.** `users/{uid}/…` is `isOwner(uid)` for read and write, with a shape check so a client cannot stuff extra fields into the profile document. Admins get collection-group read for the dashboard, not write.
2. **Public read, author write.** Community tools and reviews. Writes also require that the author is not banned (`moderation/{uid}`).
3. **Public read, admin write.** Flags, announcements, the template catalog. Anyone can subscribe. Only `isAdmin()` can change them.
4. **Create-only side effects.** Reports: a signed-in user may create an open report. They cannot update or delete it. Admins change `status`. Account deletion's former-member update is the same idea in reverse: the rules allow exactly those two fields, once.

Versions under a tool are create-once. A client cannot rewrite history in place. The current tool document is what Keep / Undo replace.

### Indexes

`firestore.indexes.json` holds the composite indexes the queries need (reviews by tool and time, reports by status, collection-group indexes for the admin tool list). A query that needs an index fails in the browser console with a link. Add the index in the same change as the query.

## 3. Authorization in the Worker

Every `/free/*` route except `GET /free/offer` and CORS preflight requires the layers below. While the
[monthly build pool](../plans/ai-and-money/monthly-build-pool.md) is switched on, `/free/pool`, `/free/generate` and `/free/run/*` also take a request with no
ID token: it must pass App Check, and only the pool can pay for it.

### Layer 1 — origin

The `Origin` header has to be one of `APP_ORIGINS`. A token stolen from the app and replayed from another site is refused before the token is even checked. The phone origins are in that list, because the phone calls the Worker too (sign-in handoff, and any hosted call the phone build still makes).

### Layer 2 — the Firebase ID token

`Authorization: Bearer`. `apps/worker/src/accounts/auth.ts` verifies it with `jose` against Google's JWKS, for `FIREBASE_PROJECT_ID`. The uid comes from the token. The client does not send a uid in the body and have it trusted.

### Layer 3 — App Check (money requests)

When `APP_CHECK` is on and `APP_CHECK_PROJECT_NUMBER` is set, checkout, paid generation and the other spend routes require `X-Firebase-AppCheck`. `services/sign-in/app-check.ts` fetches the token on demand. It is not initialized at startup for a guest.

Firestore and Auth do not enforce App Check. A request that passes App Check and fails the ID-token check is still anonymous to the Worker. A request that passes the ID token and fails App Check is refused on the spend routes only.

### Layer 4 — role and allowance

| Route kind | Extra check |
|---|---|
| Free or paid generation, lessons, planner | The conditional update in `store.ts` or the hold in `ledger.ts` |
| `/free/help` | Credits. Never the free allowance |
| `/free/admin/*`, `/free/budget`, help stats | `staffOnly`: uid is in `STAFF_UIDS` |
| `/free/checkout` | Signed in, `BILLING_LIVE`, Stripe configured, App Check |
| `/free/turn` | Signed in, TURN configured, and an active lesson when lesson rooms are wired |
| `/free/practice/*` | Signed in, and `PRACTICE_CODE_SECRET` is set |

`GET /free/offer` is the exception: public, cacheable, no token. It describes the allowance and the packs.

### The anti-abuse checks are writes, not reads

Free builds, budget reservations and credit holds all use a conditional `UPDATE` (or a D1 batch that does). The statement's `WHERE` includes the remaining allowance. Zero rows changed means someone else took the slot, or it was already gone. Two parallel requests cannot both pass a read of "one build left".

The same pattern is the ledger. The header of `apps/worker/src/credits/ledger.ts` is the specification: one batch per change, a `ref` applied once, a hold settled once, reserved never above balance. [Credits](../features/app/credits.md) explains what a person sees.

### Which model runs is decided server-side

The client may send a model id and an effort. For a free build the Worker uses `FREE_TIERS` and `FREE_AUTO_MODELS`. For a paid build it uses `PAID_MODELS` and the request, and it caps tokens with `PAID_MAX_TOKENS`. A client that names a model the config does not allow does not get that model.

### Signed capabilities: completion codes

Shared-routine timing uses `PRACTICE_CODE_SECRET`. `POST /free/practice/start` returns a token. `finish` returns a code. `verify` checks it. The code is a signature over the share id and the times, not a proof that anyone played. `apps/worker/src/teaching/codes.ts`.

### Stripe's webhook authenticates itself

`POST /stripe/webhook` is not under the Firebase middleware. Stripe signs the body. `stripe.ts` checks the signature with `STRIPE_WEBHOOK_SECRET` (WebCrypto, a few minutes of tolerance). The event id is stored (`stripe_events`) and applied once. A replay does not grant credits twice.

### Routes that are not `/free`

`index.ts` handles these before the Hono app:

| Route | Auth |
|---|---|
| `GET /deploy-meta` | Public |
| `GET /community-image/{id}.jpg` | Public. The image is derived from a public community doc |
| `POST /feedback` | Origin allowed. No Firebase token. Rate-limited. Needs `GITHUB_TOKEN` |
| `POST /handoff/create` | Firebase bearer, app origins, handoff enabled |
| `POST /handoff/redeem` | The one-time code, site origins. No bearer |

## 4. The musician's own API key

Stored only on the device ([AI generation](08-ai-generation.md#key-storage-bring-your-own-key)). The Worker never receives it. Requests go from the browser to OpenRouter. There is no App Check and no D1 row, because Practice Lab is not spending its key.

The threat is script on the app's origin. That is invariant 3.

## 5. What is deliberately not authenticated

- The sandbox. It checks the embedding origin and the message schema. It does not know the uid. A tool runs the same for a guest and an account.
- `GET /free/offer`, deploy markers, public Firestore documents, the pre-rendered marketing pages.
- The local API. It binds to `127.0.0.1` and checks `Origin` against the dev app. It does not check Firebase. The key in `.env` is the machine's.

## 6. Where to change things

| Task | Where |
|---|---|
| A new Firestore collection | `firestore.rules`, then `firestore-rules.test.ts` if the pattern is one the suite already drives. Run `npm run test:rules` |
| A new Worker route that spends | Its area's file in `apps/worker/src/routes/`, registered in `app.ts` after the sign-in middleware. `appChecked` if it spends. A conditional write if it consumes a slot |
| A new staff route | `staffOnly` (or `freshStaffOnly` for money) from the context `app.ts` builds, first in the handler. Do not reuse `isAdmin()` by calling Firestore from the Worker for this |
| A new sign-in method | `firebase-auth.ts` or the native plugin, then the chooser UI. Keep the guest path working with no config |
| A new app origin (a new shell) | `deploy.json` `appOrigins`, the Worker `APP_ORIGINS`, and the sandbox `frame-ancestors` via the next sandbox build |
