# Arriving signed in: from the iPhone app to the website

**Status: live** since 16 December 2026 (`SIGN_IN_HANDOFF = "true"`), and Bryan confirmed it on TestFlight 1.0.2 on
18 December ([A29](../../human-tasks.md#a29)). Kept here as the reference for how it works. Parts below that say the
switch is off or the key is missing describe the day it was planned.

Bryan (16 December): "When a user creates an account on the app... with apple. And then they click the link
to go to the website... is there any way we can transfer them as signed into that account?"

Yes. The app asks the Worker for a one-time code, opens the website with the code in the address's
fragment, and the website trades the code for a Firebase sign-in. The Worker can only do this with a
service-account key it doesn't have today, so that key is the one thing Bryan has to add.

## How it works today

**Sign-in in the app.** `apps/web/src/services/sign-in/firebase-auth.ts` and `native-sign-in.ts`. The Swift plugin
`NativeSignInPlugin` shows Apple's sheet or Google's sign-in window and returns an ID token, and the web
Firebase SDK signs in with `signInWithCredential`. The app's Firebase session is stored in the web view's
own storage (`capacitor://localhost`). No other browser can see it.

**Sign-in on the website.** Google only (`signInWithPopup`; `SIGN_IN_LABEL` is "Sign in with Google").
Sign in with Apple is not offered there. **An Apple account made in the app therefore has no way to sign
in on the website at all.** A Google account can: the same Google account is the same Firebase user.

**Apple's web setup is already done.** On 9 December the Services ID `com.practicelabmusic.signin` was made,
with `practicelabmusic.com` and the `firebaseapp.com` domain and both `/__/auth/handler` return URLs, and
Firebase's Apple provider is on with it. The provider key is in Firebase ([A17](../../human-tasks.md#a17),
done). Apple gives one person the same user id across every app and Services ID of a team, so the same
Apple ID signs in to the **same** Firebase user on the website and in the app, with no linking. A hidden
Apple email (private relay) doesn't matter here: the match is by Apple's user id, not the email.

**Links from the app to the website.** Two, both to pages that need an account:

| Where | Link | File |
| --- | --- | --- |
| Library: "Build your own on the website" | `https://practicelabmusic.com/?from=app` | `library/BuildOnWebsite.tsx` |
| Your own tool: Edit on the website | `https://practicelabmusic.com/<id>/edit` | `tool/ToolPage.tsx` |

Both use `siteUrl(path, true)`. `native/shell.ts` (`openOtherSitesInBrowser`) catches every click on a link
that leaves the app and opens it with `Browser.open({ presentationStyle: "popover" })`, which on iOS is
**SFSafariViewController**: Safari's sheet inside the app. Since iOS 11 that sheet keeps its own cookies and
storage per app, apart from Safari's. A sign-in made there stays for the next time the app opens the sheet,
but Safari itself doesn't see it.

**Universal links.** `apple-app-site-association` claims `/practice/*`, `/templates/*`, `/community/*`,
`/t/*`, `/shared/*` and `/routines/*`, and excludes `/admin*`, `/settings*`, `/feedback*`, `/new` and
`/*/edit`. `/` isn't claimed. So neither link above would bounce back into the app if it were opened in
Safari, and in the sheet universal links never fire anyway.

**The Worker.** `apps/worker/src/accounts/auth.ts` verifies Firebase ID tokens with `jose` against Google's public
keys. It holds no service account (the secrets are OpenRouter, Stripe, TURN, GitHub, Resend, the completion
code secret and the staff list), so it **cannot mint a Firebase custom token today**. Minting one is
signing a short JWT with a service account's private key (what the Admin SDK's `createCustomToken` does);
`jose` can do it in a Worker, given the key.

## Options

| | What | Needs | Verdict |
| --- | --- | --- | --- |
| **A. One-time handoff code** | The app gets a single-use code from the Worker and opens the website with it; the website trades it for a Firebase custom token | One new Worker secret (a service-account key) | **Recommended.** Works for Apple and Google, one tap, no typing |
| **B. Sign in with Apple on the website** | Offer Apple beside Google on the website | Code only (Apple and Firebase are set up) | **Do as well.** The fallback, and it fixes Apple accounts on a laptop. A UI change waiting for the i18n job's sign-in files |
| C. Send the app's refresh token to the website | — | — | **No.** A long-lived credential in a URL, and the session can't be told apart or revoked alone |
| D. Open the website in a web view that shares the app's storage | — | Swift | **No.** The app would show the website's purchase pages inside itself (App Store 3.1.1), and it's a new build for no gain over A |
| E. A QR code or a typed code shown on the website, approved in the app | — | Code and more UI | Later, for a laptop. A is the phone's case |

## The recommended design (A)

```
App (capacitor://localhost)          Worker                          Website (practicelabmusic.com)
 tap "Build your own on the website"
 POST /handoff/create ─ Bearer ID ──► verify ID token (apple/google)
                                     code = 32 random bytes
                                     store SHA-256(code), uid, 60 s
 ◄──────────── { code } ─────────────
 Browser.open(…/?from=app#handoff=code)  ───────────────────────────► first module: read #handoff, strip it
                                                                      POST /handoff/redeem { code }
                                     mark used if unused and fresh ◄─
                                     sign a custom token for uid
                                     ─────── { customToken } ───────► signed out: signInWithCustomToken
                                                                      same account: nothing
                                                                      another account: ask first
```

1. **Create** (`POST /handoff/create`, the app). Bearer Firebase ID token. Refused when:
   - the switch is off (`{ status: "off" }`, 503);
   - the request doesn't come from an app origin (`capacitor://localhost`, `https://localhost`);
   - the token's `sign_in_provider` is `custom`: a session that itself came from a handoff can't make
     another, so a leaked website session can't keep re-minting;
   - the account has made more than 10 codes in 10 minutes.

   The code is 32 random bytes (base64url, 43 characters). D1 keeps only its SHA-256, the uid, and when it
   was made, expires (60 s) and was used. Rows older than a day are deleted as new ones are made.
2. **Open.** The app opens `https://practicelabmusic.com/?from=app#handoff=<code>`. The code is in the
   **fragment**, which browsers never send to a server and never put in `Referer`. If anything fails (the
   switch is off, offline, signed out, over 2 seconds), the app opens the plain link, as today: the
   handoff fails soft, never blocks the link.
3. **Take the code first** (`apps/web/src/handoff-fragment.ts`, the first import of `main.tsx`). Before
   anything else runs, it reads `#handoff=`, keeps the code in memory only, and replaces the address
   without it (`history.replaceState`). Google Analytics starts after startup and Cloudflare's beacon is a
   deferred script after the app's module, so neither sees the fragment. A copied or shared address no
   longer has it.
4. **Redeem** (`POST /handoff/redeem { code }`, the website). One D1 statement marks the code used only if
   it is unused and unexpired, and returns its uid (`UPDATE … WHERE used_at IS NULL AND expires_at > ? RETURNING uid`),
   so two redeems can't both win. Refused unless the request comes from a website origin. The answer is a
   Firebase custom token for that uid, valid 10 minutes.
5. **Sign in** (`FirebaseAuthService.signInWithHandoff`):
   - **signed out:** `signInWithCustomToken`; the session then refreshes itself like any other;
   - **already the same account:** nothing;
   - **another account:** ask, "You're signed in here as *Ada*. Switch to the account you use in the app?"
     OK or Cancel (the browser's own `confirm()` for now; a styled dialog can come with option B). Never a
     silent switch. The code is used up either way.

**The switch.** The Worker's handoff routes answer `{ status: "off" }` unless the `SIGN_IN_HANDOFF` var is
`"true"` **and** the `SIGN_IN_HANDOFF_KEY` secret holds a usable service-account key. The app tries a code
only when it opens the website, and treats "off" like any failure. So the app's side can ship in the next
TestFlight build and the website's side in the next deploy, and nothing changes until Bryan adds the key.

### What a session from a handoff is like

- The website's ID tokens say `sign_in_provider: "custom"`. The Worker's `/free/*` routes and the Firestore
  rules don't look at the provider, so building, credits and Community work the same. The account's
  `providerData` still lists Apple or Google.
- `isNewUser` is false (the account exists), so no second welcome email.
- **Deleting the account on the website** asks Google again unless the sign-in is under 4 minutes old
  (`confirmRecentSignIn`). For an Apple account the website can't ask Apple until option B ships. That gap
  exists today for every Apple account; the app's own Delete account works.

### Security review

- **Replay.** Single use, enforced by one conditional `UPDATE … RETURNING` in D1. Expires in 60 s. Only the
  hash is stored, so a D1 read can't be turned into sign-ins.
- **Guessing.** 256 random bits. Nobody can guess a code, so redeem needs no rate limit; create has one
  (10 per account per 10 minutes) so one account can't fill the table.
- **A code leaking through a shared link.** The website strips the fragment before anything runs, the code
  is spent on the first load, and it dies in 60 s. The page's links and the app's `href`s never contain a
  code: it is added only at the moment the app opens the sheet.
- **Server logs and Referer.** The fragment never leaves the browser. The code travels to the Worker only
  in a POST body, never a URL. Worker logs record nothing of it.
- **CSRF on redeem.** Redeem is a JSON POST checked against the website origins (CORS and an explicit
  `Origin` check); another site can neither call it nor read the custom token. Create needs the ID token in
  an `Authorization` header, which another site can't send.
- **Phishing a code (login CSRF).** Someone could make a code for **their own** account and get a victim to
  open the link within 60 s, signing the victim's browser in to the attacker's account (who might then buy
  credits there). Limits: 60 s; a browser already signed in is always asked first; a signed-out browser
  shows the account's name and picture in the header as soon as it is signed in. Acceptable for this site, which holds no one else's private data in the account.
- **A stolen ID token turned into a lasting session.** An ID token lives an hour; a handoff turns it into a
  session that refreshes. That is why create is refused for `custom` sessions (no chaining) and limited to
  the app's origins. The app's ID token never leaves the app except to Google and our Worker.
- **The service-account key.** A key for a dedicated service account with **no roles** at all. Signing a
  custom token needs only the private key; the account needs no permission to read or write anything, so a
  leaked key can sign people in but can't touch Firestore or Storage. It lives only in a Worker secret.
- **A deleted account.** A custom token for a uid that no longer exists makes a new, empty account. The
  window is the 60 s between a code and its use, right after a valid ID token; acceptable.
- **App Store 5.1.1.** Nothing new is collected or shared; the website is ours, under the same privacy
  policy. Sign-in stays optional (guest mode is unchanged). Account deletion in the app is unchanged. 3.1.1:
  the links' words stay free of prices and purchases, as today.

### Sheet or Safari

Keep **SFSafariViewController** (today's `Browser.open` popover):

- the sign-in lands where the person is looking, and stays in that sheet for the next visit from the app;
- it needs no Swift and no new permission;
- Safari proper would need a plugin to open URLs outside the app, and a later `practicelabmusic.com` link
  in Safari to a claimed path (`/practice/*`) would jump back into the app.

The cost: Safari itself (and a laptop) still isn't signed in. Option B covers that: on any browser, Sign in
with Apple or Google reaches the same account.

### Rate limits

- Create: 10 codes per account per 10 minutes (counted in D1).
- Redeem: none needed (unguessable codes). Cloudflare's rate-limiting binding could be added later in
  `wrangler.toml` without a secret if logs show abuse.

## Option B: Sign in with Apple on the website

Code only: `signInWithPopup(auth, new OAuthProvider("apple.com"))` with the `firebaseapp.com` auth domain
Apple already lists. It needs:

- the website's Sign in button to open the same Apple-or-Google choice the app has (`SignInButton.tsx`,
  `SignInChooser.tsx`, `SignInCard.tsx`, `sign-in-method.ts`'s `SIGN_IN_LABEL`). **Those four files hold the
  paused i18n job's uncommitted changes**, so this waits until it merges;
- account deletion on the website to ask the account's own provider (as `#confirmNative` does in the app);
- a test with a real Apple ID in Safari and Chrome (headless tests can't reach Apple's page).

Not built on this branch.

## What's built on this branch

- **Worker:** `apps/worker/src/accounts/handoff.ts` (create, redeem, the custom token), migration
  `0020_sign_in_handoff.sql`, routing in `index.ts`, `sign_in_provider` added to `VerifiedUser`, and
  `wrangler.toml`'s `SIGN_IN_HANDOFF = "false"`. Tests in `handoff.test.ts`.
- **Website:** `handoff-fragment.ts` (first import of `main.tsx`), `services/sign-in/sign-in-handoff.ts` (redeem,
  then sign in or ask), `signInWithHandoff` in `firebase-auth.ts` and `auth.ts`. Tests beside each.
- **App (JavaScript only, no Swift):** `native/shell.ts` adds a code when it opens a link to the website and
  someone is signed in. Ships in the next TestFlight build (38); 1.0 (29) and 1.0.1 (37) keep opening the
  plain link, which works as before.

The Worker routes are new and nothing existing changed, so older apps are unaffected.

## What Bryan does

For [human-tasks.md](../../human-tasks.md), after the branch is merged and deployed (switch still off):

1. **Make a service account for sign-in links** (~5 min, free). Google Cloud console › IAM & Admin ›
   Service accounts, project `practice-lab-dev-9d0aa3` › Create service account. Name
   `practice-lab-sign-in-links`. **Grant it no roles** (skip both optional steps).
2. **Make its key** (~2 min). Open it › Keys › Add key › Create new key › JSON. A file downloads once.
3. **Give the Worker the key** (~2 min). In a terminal in `apps/worker`:
   `npx wrangler secret put SIGN_IN_HANDOFF_KEY`, then paste the whole JSON file's contents. Delete the
   downloaded file afterwards (or keep it offline); it never goes in the repository or a chat.
4. **Say "turn sign-in links on".** A session sets `SIGN_IN_HANDOFF = "true"` in `wrangler.toml` and
   deploys the Worker.
5. **Try it** (~3 min) on TestFlight 38: signed in with Apple, Library › Build your own on the website.
   The sheet opens signed in. Then sign out in the sheet, sign in there as another Google account, and
   tap the link again: it asks before switching.

If step 5's sheet stays signed out and the Worker log says the token was refused, Google may want the
account to have the "Service Account Token Creator" role on itself; a session can check the log and say.

## Open questions

- Should staff accounts (the admin page) be allowed through a handoff? Today they are; refusing them would
  mean Bryan signs in on the website himself.
- After option B, should the website's Sign in also offer "Continue in the app" on a phone? Later.
