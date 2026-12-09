# 12. Authentication and authorization

Who someone is, how the code proves it, and what each party is then allowed to do. Four
authorities decide access in this system, and **they never trust each other's word**:

| Authority                   | Lives in                                          | Decides                                                 |
| --------------------------- | ------------------------------------------------- | ------------------------------------------------------- |
| **Firebase Auth**           | Google, verified in the browser and in the Worker | _Who_ you are (a `uid`)                                 |
| **`firestore.rules`**       | Firestore, server-side                            | What that `uid` may read and write in the database      |
| **The Worker's own checks** | `apps/worker/src/app.ts`                          | What that `uid` may spend (free AI, credits, the relay) |
| **The tool manifest**       | `SandboxController`, re-checked per request       | What a _tool_ may ask the app to do                     |

The fourth one is a different axis: a tool has no identity at all. See
[04 — Sandbox and protocol](04-sandbox-and-protocol.md).

## 1. Identity

### Three kinds of caller

| Caller      | Id             | Where it comes from                                                                                           |
| ----------- | -------------- | ------------------------------------------------------------------------------------------------------------- |
| **Guest**   | `guest-{uuid}` | `guestUser()` in `services/auth.ts`, created on first use and kept in `localStorage["practice-lab:guest-id"]` |
| **Account** | Firebase `uid` | Google sign-in; opaque, never an email address                                                                |

**IDs are opaque.** An email address is never used as a key, a document id, or a foreign key —
`isAdmin()` in `firestore.rules` is the single deliberate exception, and only as an allowlist.

### `AuthService` — one interface, two implementations

`apps/web/src/services/auth.ts` defines the contract every page sees:

```ts
interface AuthService {
  currentUser(): AppUser; // the local guest while signed out
  readonly ready: Promise<void>; // resolves once the initial state is known
  isReady(): boolean;
  readonly canSignIn: boolean; // false when Firebase isn't configured
  onChange(listener): () => void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
  idToken(): Promise<string | null>; // the bearer token for Worker requests
}
```

- `LocalAuthService` — no Firebase config, so there are no accounts. `canSignIn` is `false`,
  `idToken()` is `null`, `signIn()` throws. **This is how the e2e suite runs**, and why the whole
  app works with no project configured.
- `FirebaseAuthService` — wraps a Firebase `Auth` instance. `onAuthStateChanged` feeds `#user`,
  resolves `ready`, and notifies listeners. Signed out, `currentUser()` still returns the guest, so
  no page needs a null check.

`createPlatform()` (`app/services.tsx`) picks between them from `firebaseConfig()` alone:
missing `VITE_FIREBASE_API_KEY`, `_PROJECT_ID` or `_APP_ID` ⇒ local-only mode.

### Sign-in is a popup, and the popup is set up lazily

`services/firebase.ts` calls `initializeAuth(app, { persistence: [...] })` — deliberately **not**
`getAuth()`, which would also install the popup resolver and load Google's helper iframe and
scripts on every visit. Restoring who's signed in then reads only this device's storage
(IndexedDB → localStorage → sessionStorage, in that order).

The resolver is passed in at `signInWithPopup(auth, provider, sharedPopupResolver())`. On browsers
that only open a popup while the click that asked for it is fresh — phones and Safari, detected by
`opensPopupsOnlyOnClick(userAgent)` — `preparePopup()` loads it in the background at the **first
tap or key press while signed out**, not at startup. `sharedPopupResolver()` is a subclass whose
constructor always returns the same instance, because Firebase constructs the resolver class it is
given; that is what lets the warm-up and the click share one loaded iframe.

Deleting an account (`deleteAccount()`) catches `auth/requires-recent-login` and re-authenticates
with a popup before retrying — Google requires a fresh sign-in for deletion.

Every failure is worded by `app/sign-in-error.ts`. Firebase's own messages
(`Firebase: Error (auth/popup-blocked).`) are **never shown**; a popup the person closed themselves
produces `null`, meaning "say nothing".

The live-lesson browser tests are the one exception to "Google sign-in only": with
`VITE_FIREBASE_EMULATORS` set **and** the page served from `localhost`/`127.0.0.1`,
`connectFirebase` wires the Auth emulator and exposes `window.__testSignIn(email)`
(email/password against the emulator). The double condition means a build made with that variable
set can never point the live site at an emulator.

### Boot order, and why it matters

```
main.tsx
  platform = createPlatform()                     // Auth only; no Firestore
  await Promise.race([
    Promise.all([
      auth.ready.then(() => signed in ? account.load() : undefined),
      preloadPage(location.pathname),
    ]),
    4 s,
  ])
  render(<App platform />)
```

`ServicesProvider` then returns `null` until `auth.ready` resolves, and a `DatabaseStatus`
("Connecting to cloud storage…", or a Reload button if the load failed) until a signed-in
account's Firestore storage is loaded. The reason is an authorization one, not a cosmetic one:
**a signed-in account's reads and writes must never land in the guest's IndexedDB.** Rendering the
guest library and swapping it later would do exactly that for the first few frames.

### Guest → account migration

Nothing is merged automatically. The Library offers **Move to my account**, and
`services/move.ts` + `records.ts#moveRecords` copy each item into the account _before_ deleting it
from the device, rewriting ids through a rename map that is persisted in
`localStorage["practice-lab:move-renames:{uid}"]` so a failed attempt resumes without duplicating.
See [flow 8](03-runtime-architecture.md#flow-8-guest--account).

## 2. Authorization in Firestore

`firestore.rules` (533 lines) is the real access-control boundary for everything in the database.
The client-side checks are convenience; the rules are the authority. The file ends with

```
match /{document=**} { allow read, write: if false; }
```

so **a collection with no rule is unreachable**. Adding a collection means adding a rule.

### The two predicates everything is built on

```js
function isOwner(uid) {
  return request.auth != null && request.auth.uid == uid;
}

function isAdmin() {
  return request.auth != null
    && request.auth.token.email_verified == true
    && (request.auth.token.email == '<the owner>' || isListedAdmin());
}

function isListedAdmin() {        // other admins, added by email on the admin page
  return exists(/databases/$(database)/documents/admin/config)
    && request.auth.token.email in get(/databases/$(database)/documents/admin/config).data.get('adminEmails', []);
}
```

`isAdmin()` requires a **verified** email. `admin/config.adminEmails` is capped at 50 entries by
the rule that writes it, so an admin cannot turn the list into an unbounded document.

`useIsAdmin()` in the app (`admin/access.ts`) simply **tries to read `admin/config`**: only an
admin can, so a successful read _is_ the answer. There is no client-side list of admins, and a
"no" is deliberately not cached (access may be granted later).

### The collection map

| Path                                                                      | Read                                                                 | Write                                                                                                                                                                    | Shape enforced by the rules                                                                          |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `users/{uid}` (profile)                                                   | owner or admin                                                       | owner                                                                                                                                                                    | exactly 5 keys, `uid == {uid}`, name ≤ 80 chars, timestamps are ints                                 |
| `users/{uid}/tools/{id}`                                                  | owner                                                                | owner                                                                                                                                                                    | `id` matches the doc id, `ownerId == uid`, typed fields                                              |
| `…/tools/{id}/versions/{vid}`                                             | owner                                                                | **create only** — `allow update: if false`                                                                                                                               | versions are immutable once written                                                                  |
| `users/{uid}/progress/{toolId}`                                           | owner                                                                | owner                                                                                                                                                                    |                                                                                                      |
| `users/{uid}/lessons` · `routines` · `sessions` · `calendar` · `excerpts` | owner                                                                | owner                                                                                                                                                                    | id and `ownerId` must match; lists capped                                                            |
| `users/{uid}/videos/{id}` · `playlists/{id}`                              | owner                                                                | owner                                                                                                                                                                    | `videoResourcesOk`: titles, categories, list sizes                                                   |
| `users/{uid}/settings/{docId}`                                            | owner                                                                | owner, `docId == 'prefs'`                                                                                                                                                | ≤ 20 keys, `generationInstructions` ≤ 500 chars                                                      |
| `{path=**}/tools｜versions｜lessons｜routines｜sessions｜calendar`        | **admin** (collection group)                                         | —                                                                                                                                                                        | read-only cross-account reads for the dashboard                                                      |
| `community/{publishedId}`                                                 | anyone                                                               | publisher, and `notBanned()`; the publisher (banned or not) may hand it to `former-member` / `Former member` when deleting the account, then only an admin may delete it | `validPublished`: title ≤ 80, HTML ≤ 256 KB; `ownsEntry` never matches `former-member`               |
| `reviews/{toolKey__uid}`                                                  | anyone                                                               | that reviewer, and `notBanned()`                                                                                                                                         | doc id **must** be `toolKey + '__' + uid`; rating 1–10                                               |
| `reports/{id}`                                                            | admin                                                                | anyone may create; admin may change only `status`/`resolvedAt`                                                                                                           | reason ≤ 500 chars                                                                                   |
| `underReview/{publishedId}`                                               | anyone                                                               | signed in and not banned may create, for a tool that exists; admin may delete                                                                                            | only `publishedId` (= the id) and `since` (int)                                                      |
| `moderation/{uid}`                                                        | that publisher, or admin                                             | admin only                                                                                                                                                               | status ∈ `warned`/`banned`                                                                           |
| `flags/public` · `announcements/current`                                  | anyone                                                               | admin, fixed doc id                                                                                                                                                      | ≤ 50 flags; text ≤ 300 chars, tone ∈ `info`/`warning`                                                |
| `templateCatalog/status`                                                  | anyone                                                               | admin, fixed doc id                                                                                                                                                      | only `hidden`, `deleted` (lists ≤ 200), `updatedAt` ([07](07-data-model.md#template-catalog-status)) |
| `analytics/{YYYY-MM-DD}`                                                  | admin                                                                | anyone may increment                                                                                                                                                     | allowlisted keys with per-write caps (below)                                                         |
| `admin/{docId}`                                                           | admin                                                                | admin                                                                                                                                                                    | `adminEmails` ≤ 50                                                                                   |
| `bench/{runId}/results/{id}`                                              | admin                                                                | admin                                                                                                                                                                    | a result's tool HTML ≤ 256 KB                                                                        |
| `liveLessons/{roomId}` (+ `signals`, `transcript`)                        | the two people in it; others only while a seat is free               | by role (below)                                                                                                                                                          | SDP ≤ 20,000 chars; `expiresAt` ≤ 31 days out                                                        |
| `sharedRoutines/{shareId}` (+ `recaps`)                                   | `get` is public (the link _is_ the capability); `list` is owner-only | teacher; students write their own recap                                                                                                                                  | ≤ 30 drills; recap id must start `{uid}_`                                                            |
| `publicProfiles/{uid}` · `usernames/{name}` · `posts/**`                  | anyone                                                               | owner                                                                                                                                                                    | behind the `profiles` flag in the app                                                                |

### Four patterns worth copying

**1. The document id carries the rule.** `reviews/{toolKey}__{uid}` makes "one review per person
per tool" a property of the key, not something to enforce:

```js
reviewId == request.resource.data.toolKey + "__" + request.auth.uid;
```

The same idea gives `community/{first10AlnumOfOwnerId}-{toolId}` (republishing updates one entry
instead of creating duplicates) and `recaps/{uid}_…`.

**2. Counters are capped per write.** `analytics/{day}` lets _anyone_ increment, which is only
safe because the rule names every allowed counter and limits how much one write may add:

```js
function counterOk(key, cap) {
  return !(key in request.resource.data)
    || (request.resource.data[key] is int
      && request.resource.data[key] - (resource == null ? 0 : resource.data.get(key, 0)) >= 0    // never decreases
      && request.resource.data[key] - (resource == null ? 0 : resource.data.get(key, 0)) <= cap);
}
```

Caps are per counter (`visits` 1, `tool_opened` 50, `routine_started` 20, `gen_ms` 3,600,000,
`gen_cost_micro_usd` 20,000,000, …). The key list mirrors `COUNTERS` in
`apps/web/src/services/analytics.ts` **exactly** — change one and you must change the other, or the
write is silently rejected.

**3. Live lessons: the link is a one-shot capability.** A room is readable by a stranger _only_
while it is open, not expired, and the guest seat is empty — which is also the only condition
under which they may claim it:

```js
allow get: if request.auth != null && (
  resource.data.hostId == request.auth.uid
  || resource.data.guestId == request.auth.uid
  || (resource.data.guestId == null && resource.data.status == 'open' && resource.data.expiresAt > request.time));
```

The update rule splits the document by role: the host may change
`title, hostName, hostSession, offer, status, endedAt, recordingBy`; the guest may change
`guestName, guestSession, answer, recordingBy`; a stranger may change only
`guestId, guestName, guestSession`, and only into an empty seat. So two people cannot both become
the guest, and neither side can rewrite the other's SDP. `liveSdpOk()` caps an offer or answer at
two keys and 20,000 characters; `liveExpiryOk()` requires an `expiresAt` timestamp no more than 31
days out, which is what makes the 30-day Firestore TTL deletion possible
([live-lessons.md](../features/live-lessons.md)). A signal must also declare the side it really
came from:

```js
request.resource.data.from ==
  (liveRoom(roomId).hostId == request.auth.uid ? "host" : "guest");
```

**4. Usernames use a mutual check.** `publicProfiles/{uid}` is valid only if
`getAfter(usernames/{username}).data.uid == uid`, and `usernames/{name}` is valid only if
`getAfter(publicProfiles/{uid}).data.username == name`. Each write must leave **both** documents
agreeing, so a username can never belong to two accounts. `usernames` entries are
create-or-delete only (`allow update: if false`). Renames are limited to once every 30 days by
`usernameChangeAllowed()`, with the new `usernameChangedAt` required to be within five minutes of
`request.time`.

### Indexes that authorization depends on

`firestore.indexes.json` holds `reviews (toolKey, updatedAt desc)` and `(toolKey, rating)`,
`reports (status, createdAt desc)`, and a **collection-group override on `tools.createdAt`** —
without that last one the admin dashboard's cross-account read, which the rules permit, would fail
at query time.

## 3. Authorization in the Worker

The Worker spends real money, so it authenticates every request itself. It shares nothing with
Firestore but the project id.

### Layer 1 — origin

```ts
app.use(
  "/free/*",
  cors({
    origin: config.appOrigins,
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Authorization", "Content-Type", "X-Firebase-AppCheck"],
  }),
);
```

and then, before any handler, a hard check (CORS alone only binds browsers):

```ts
const origin = c.req.header("origin");
if (!origin || !config.appOrigins.includes(origin))
  return c.json({ error: "Requests from other sites aren't allowed." }, 403);
```

`/free/offer` is the only exception: it is the same answer for everyone and is cached 5 minutes.

### Layer 2 — the Firebase ID token

`apps/worker/src/auth.ts` verifies the bearer token the way the Admin SDK does, with `jose`
against Google's JWKS:

```ts
const KEYS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

await jwtVerify(token, KEYS, {
  issuer: `https://securetoken.google.com/${projectId}`,
  audience: projectId,
  algorithms: ["RS256"],
});
```

It additionally refuses `firebase.sign_in_provider === "anonymous"`, so an anonymous account can't
claim a free allowance. `jose` caches the keys between requests. **No service-account private key
exists anywhere in this system** — verification needs only public keys.

### Layer 3 — App Check (money requests)

With `APP_CHECK = "true"` in `wrangler.toml`, every request that spends money or free AI must also
carry `X-Firebase-AppCheck`, verified against App Check's own JWKS by project **number**:

```ts
await jwtVerify(token, APP_CHECK_KEYS, {
  issuer: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
  audience: `projects/${projectNumber}`,
  algorithms: ["RS256"],
});
```

This proves the request came from the real app in a real browser (reCAPTCHA Enterprise), not from
a script holding a stolen ID token.

On the app side, `services/app-check.ts` **starts App Check on demand, never at startup** —
reCAPTCHA is about 700 KiB of script and a second of a phone's CPU, and only people spending free
AI or credits need a token. Every guarded request spreads `...(await appCheckHeaders())`; pages
that lead to one call `useWarmAppCheck()` so the token is ready by the time the button is pressed.
A token that can't be fetched (one retry 500 ms apart, then a 15-second timeout) is simply
omitted, and the Worker answers `code: "app_check"` with a message to reload — so a failure is
never silent. Firestore and Auth do **not** enforce App Check, which is why it isn't needed at
startup.

> **`services/protected-requests.test.ts` is the list.** It asserts that `/free/generate`,
> `/free/lesson`, `/free/plan`, `/free/checkout`, `/free/credits/refund`, `/free/moderate`,
> `/free/help`, `/free/admin/chat`, `/free/practice/{start,finish,verify}` and `/free/turn` all
> send both headers. **Add a new guarded request there**, or nothing will catch a forgotten header.

### Layer 4 — role and allowance

| Role              | How it's decided                                                        | What it unlocks                                                                                                                                              |
| ----------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Signed-in account | A valid ID token                                                        | Free AI, credits, the relay, the publish check, completion codes                                                                                             |
| **Staff**         | `uid ∈ STAFF_UIDS` (a Wrangler **secret**, so ids stay out of the repo) | `/free/help/stats`, `GET`/`POST /free/admin/chat`, the exact OpenRouter balance, and buying credit while `BILLING_LIVE = "false"`                            |
| Signed out        | No `Authorization`                                                      | Nothing but `/free/offer`: `401 signed_out` (the visitor trial build was removed on 8 December 2026; signed out, people build with their own OpenRouter key) |

Note the split: **admin** (Firestore, by verified email) and **staff** (the Worker, by uid) are
different lists for different systems. An admin can read the dashboard; a staff uid can spend the
paid key.

### The anti-abuse checks are _writes_, not reads

This is the single most important pattern in the Worker. Every allowance check is a **conditional
`UPDATE` or a conditional `INSERT` inside one D1 batch**, so two simultaneous requests can never
both pass a check that was meant for one.

Taking a free slot (`store.ts#begin`):

```sql
UPDATE free_users SET busy_until = ?
 WHERE uid = ? AND busy_until < ? AND failures < ? AND builds < ?
-- changes === 1 → you took it; 0 → someone else did, or you're out
```

Reserving budget, in the same batch as the run record, so neither can exist without the other:

```sql
INSERT INTO free_runs (…) SELECT …
 WHERE EXISTS (SELECT 1 FROM free_budget WHERE period = ?3 AND spent_micro + reserved_micro + ?5 <= ?7);
UPDATE free_budget SET reserved_micro = reserved_micro + ?1
 WHERE period = ?2 AND EXISTS (SELECT 1 FROM free_runs WHERE id = ?3 AND finished_at IS NULL);
```

`ledger.hold` does the same against `balance_micro - reserved_micro`, with an `exclusive` variant
that refuses ("busy") while another non-relay, non-help hold of that account is open — "one paid
request at a time". `holdRelay` checks the account's daily hours, the service-wide daily hours,
the idempotency key **and** the credit in one statement. Even the feedback rate limit is one
statement:

```sql
INSERT INTO feedback_sends (sender, sent_at) SELECT ?1, ?2
 WHERE (SELECT COUNT(*) … sender = ?1 AND sent_at > hour) < 5
   AND (SELECT COUNT(*) … sender = ?1 AND sent_at > day)  < 20
   AND (SELECT COUNT(*) … sent_at > day)                  < 100
```

Settling uses a **claim token**: the first statement writes `outcome = "ok:{uuid}"`, the later
ones only fire `WHERE EXISTS (… outcome = ?token)`, and a final statement strips the token. A late
finish and the stale-run reclaimer therefore cannot both charge the same run. Holds and runs left
open (the Worker was stopped mid-stream) are released after 15 minutes —
`CreditLedger.expireStale` without a charge, `FreeStore.reclaimStale` charging the full
reservation.

### Which model runs is decided server-side

Never from the request. A build uses the tier for _that build number_ (`tierFor(tiers, builds)`);
a repair uses the model that originally made the tool; anything else uses the assist model. A paid
request may choose, but only from `PAID_MODELS`:

```ts
const model =
  options.model ??
  (requested?.model && allowed.includes(requested.model)
    ? requested.model
    : allowed[0]);
```

A repair is only free for a tool the free AI made _for this user_: the base HTML is SHA-256 hashed
and looked up in `free_runs.output_hash` (`store.madeBy`). Fixing a template, your own hand edits,
or a tool built with your own key counts as a build.

### Signed capabilities: completion codes

`apps/worker/src/codes.ts` issues the only bearer tokens this system mints itself —
`base64url(JSON) + "." + base64url(HMAC-SHA256)`, signed with `PRACTICE_CODE_SECRET`:

1. `POST /free/practice/start` → a `StartToken` `{ v: 1, kind: "start", uid, shareId, at }`.
2. `POST /free/practice/finish` → a `CompletionCode` whose `seconds` is
   `creditedSeconds(reported, startedAt, now)` — what was reported, **capped at the real elapsed
   time**. A start token older than `MAX_SESSION_MS` (12 hours) can't be finished.
3. `POST /free/practice/verify` → the teacher's page checks the signature.

Since 8 December 2026, `finish` also takes `results`: each drill's `lab.result` score (title,
correct, attempts, reps) as the student's app reported it. `cleanScores` keeps at most 12 drills,
titles cut to 60 characters and whole numbers from 0 to 10,000, and drops anything else. Those codes
are **version 2**, a compact form (`signCode`: short keys, each score an array) so a code with scores
stays short enough to paste; `openCode` opens either version, and `verify` returns `results` when
there are any. The scores are signed so they can't be edited afterwards, not checked: they come from
the student's device.

`open()` and `openCode()` refuse a token with extra dots, over 4,000 characters, a bad MAC, the wrong
`v`, or the wrong `kind` — so a start token can never be presented as a completion code. The honest
limit is stated in the code and in the wording (`describeCode`): it reports _time with the routine
open_ and the scores the tools reported, not that anyone practiced or how they played.

### Stripe's webhook authenticates itself

`POST /stripe/webhook` is the one route with no origin check, no ID token and no App Check —
Stripe calls it server to server. Its authentication is the signature:

```ts
const ok = await verifyStripeSignature(
  payload,
  c.req.header("stripe-signature"),
  deps.stripe.webhookSecret,
  Math.floor(now().getTime() / 1000),
);
if (!ok) return c.json({ error: "Bad signature." }, 400);
```

Then the usual safeguards: `payments.processed(event.id)` makes each event count once,
`payments.lock(paymentIntent)` serialises changes to one payment (expiring after 60 s), a refund
or dispute that arrives _before_ its purchase is answered `503 retry` so Stripe sends it again,
and credit that can't be taken back because it was already spent is recorded in
`credit_shortfalls` rather than forcing the balance negative (a `CHECK` constraint forbids that).
A completed checkout is cross-checked against the Worker's own `stripe_checkouts` row before any
credit is added: wrong amount or currency ⇒ no credit, with a note.

## 4. The user's own API key

`services/secrets.ts` stores a personal OpenRouter key so it is useless to anything but this
origin:

- a 256-bit AES-GCM key is generated with **`extractable: false`** and kept as a `CryptoKey` in
  IndexedDB (`practice-lab-keys`). Its bytes can never be read or exported, by any code;
- the API key is encrypted with a fresh 12-byte IV and stored base64 in
  `localStorage["practice-lab:secret:openrouter"]`;
- if the encryption key has gone (site data partly cleared), the stored value is quietly dropped
  rather than reported as an error.

What this protects against: the key sitting in plain text in storage dumps, disk images or profile
backups, and any other origin — including the tool sandbox, which cannot reach the app's storage
at all. What it cannot protect against: code running on the app's own origin.
**Hence the invariant that the app must never execute third-party or user-provided script outside
the sandbox.**

## 5. What is deliberately _not_ authenticated

| Thing                                            | Why that's safe                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------- |
| `GET /free/offer`                                | The same answer for everyone; it names no account                               |
| `GET sharedRoutines/{shareId}`                   | The random id _is_ the capability; teachers choose to hand it out               |
| `community/**` and `reviews/**` reads            | Published on purpose                                                            |
| `publicProfiles`, `usernames`, published `posts` | Public by design (and behind the `profiles` flag)                               |
| `analytics/{day}` writes                         | Increment-only, allowlisted keys, per-write caps, unreadable except by an admin |
| `POST /stripe/webhook`                           | Authenticated by Stripe's HMAC signature instead                                |
| The sandbox itself                               | A tool has no identity and is given none — that is the whole design             |

## 6. Where to change things

| Task                                    | Start here                                                                                                                                               |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add a Firestore collection              | a `match` block in `firestore.rules` (the catch-all denies by default), then the repository in `services/`, then `services.tsx`, `data.ts` and `move.ts` |
| Add an analytics counter                | `COUNTERS` in `services/analytics.ts` **and** the key list + a `counterOk(...)` line in `firestore.rules`                                                |
| Add a Worker request that spends money  | a handler in `app.ts` behind `appChecked(c)`, a client call spreading `await appCheckHeaders()`, and a case in `services/protected-requests.test.ts`     |
| Add a staff-only Worker route           | `staffOnly(c)` in `app.ts`; the owner adds the uid to the `STAFF_UIDS` secret                                                                            |
| Add an admin                            | the admin page writes `admin/config.adminEmails` (max 50); the rules do the rest                                                                         |
| Change what a tool may do               | `PERMISSIONS` in `protocol/manifest.ts` → `REQUEST_METHODS` in `messages.ts` → `controller.ts` → the SDK wrapper → `PermissionBadges.tsx`                |
| Add a public route that reads Firestore | wrap it in `<DatabaseRoute>` in `App.tsx`, and give it a rule a signed-out visitor passes                                                                |
