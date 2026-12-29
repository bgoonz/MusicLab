# Security work still open

Combined on 4 December 2026 from three reviews, then checked against the source:

- [Security audit, 1 December](audit-2026-12-01.md) (white-box, snapshot `30bb90e`). Status of each fix is [roadmap phase 21](../archive/records/roadmap.md#phase-21--security-audit-fixes).
- [Security audit, 9 December](audit-2026-12-09.md) (white-box, `main` at `2dd757cd`): its fixes and open items are folded in below.
- [GitHub issue 18](https://github.com/bgoonz/MusicLab/issues/18) (public-site review the same day, no source access). It asked for a white-box pass. It did not demonstrate an exploit.
- A source pass the same day over the sandbox frame, Worker routes, Firestore rules, feedback, profile links, page-text links, and hosting headers.

The release blocker and every high-priority item from 1 December are fixed in the repository. This file is what is still open, plus the small fixes made on 4 December. The sandbox threat model stays in [sandbox-security.md](sandbox-security.md).

## Fixed on 4 December (small, and they do not change practice, billing, or AI)

- **Public feedback no longer publishes a key or a private path.** The Worker refuses a message that looks like a Stripe key, an OpenRouter key, a GitHub token, an AWS access key, a Slack token, a private key, or a JWT. It does not print live-room, tool, routine, lesson, settings, admin, calendar, or profile paths on the issue. Ordinary feedback still files. The email copy is unchanged.
- **Security reports have a private door.** `security.txt` (and `/.well-known/security.txt`, which redirects to it) points at the [About page form](https://practicelabmusic.com/about#contact). That form is emailed and is not posted on GitHub. Send feedback still says the message becomes a public issue.
- **HSTS** on the app and the sandbox (`max-age=31536000; includeSubDomains`, no preload; 17 December, I1).
- **Camera** is allowed only on `/live` and `/live/**`. Microphone and MIDI stay available to the app. The sandbox already denies the camera.
- **Profile links** stored from now on must be `https` URLs (Firestore rules). The profile page shows only those, and a bad stored value no longer throws.
- **Page text** (`RichText`) opens only in-app paths and `http`/`https` links. A `javascript:` link would show as text.
- **Completion codes** were already described in the product as a signed time report. The code map said "proof"; that line now matches the product.

## Fixed on 9 December (the [audit](audit-2026-12-09.md); no change for legitimate users)

- **iPhone app:** only the app's own page can call native plugins. Before, a tool's frame could open the in-app
  browser, make native HTTP requests past the sandbox's CSP, or change where the app loads its files. This ships
  with the next iOS build (`MainFrameGuard`, merge `2343e41d`).
- **Worker:**
  - The Stripe webhook, checkout, refund and completion-code routes cap their request bodies.
  - `GET /free/budget` is staff only.
- **Firestore:** public reviews, comments and reports allow only the fields the app writes, and a new report must
  be open.
- `tsconfig.tsbuildinfo` is no longer committed.

## Still open

These were left because they need a product decision, the person's account, a migration, or a change that can break a live path.

### Needs the person

- **Turn on 30-day deletion** for live lessons (Firestore TTL on `liveLessons`, `transcript`, and `signals`). TTL does not cascade. The command is open task 2 in the [former handoff queue](../archive/records/handoff-snapshot-2026-12-10.md). The rules already require an expiry no more than 31 days out.
- **OpenRouter:** auto top-up, a spending limit on the key, and `OPENROUTER_MANAGEMENT_KEY` so the admin page can show the balance.
- **TURN secrets** (`TURN_KEY_ID`, `TURN_KEY_API_TOKEN`) are unset, so the paid relay is not in use. The lesson check is written in `fa59b15` (the Worker reads the room with the caller's own token, and Firestore's rules decide if they can see it) and is not in the Worker deployed from `5823a1f`.
- **Watch the live console** for Content-Security-Policy reports, then enforce the policy. It is report-only on purpose. Enforcing it now can break sign-in, the sandbox frame, or analytics.
- **GitHub token scope** for feedback should be issue creation on this repository only. That is a dashboard setting, not a code change.
- **Rules authorization tests** need the Firestore emulator, which needs Java. The matrix in issue 18 (guest, owner, other account, admin role, credits, another person's publication) is the right list.

### Product decisions

- **Publishing.** The AI check is advisory, and **No AI skips it** (`PublishPanel`). Firestore still lets the owner publish without a server verdict. Do not "fix" that by calling the model while No AI is on. If publication must be reviewed, add a non-AI gate (size, manifest, and an authoritative record of the exact version) and keep the model optional.
- **Feedback review.** Ordinary Send feedback messages are still published immediately. Review-before-publish is a decision. The private path for security reports exists.
- **Author names** on posts and comments come from the writer's public profile since 28 December (the rules compare them; no profile, no post or comment). Goes live with the next rules deploy.
- **Admin access** is one email list that can read across accounts and edit the list. Since 28 December the sensitive actions need a sign-in from the last 10 minutes (`freshAdmin()` in the rules, `freshStaffOnly` in the Worker). Separate roles: decided against for now. Hiding the admin page is not the control; the rules are.
- **Account deletion** also removes what the account left with other people since 28 December (`SettingsPage.tsx`, `services/delete-account.ts`): each step is retried, and the account is kept if one still fails. It runs in the person's browser, so closing the page half way leaves the rest until they press Delete again.
- **Analytics counters** can still be incremented by anyone, within the per-write caps in the rules. They must stay out of billing decisions.
- **Session-only OpenRouter keys** (issue 18). Keys stay encrypted in the browser. A script on the app's own origin can still use one. That is why tool code stays in the sandbox, and why the app CSP should be enforced only after the console is clean. Since 17 December (I1) the swept public pages report nothing (`scripts/csp-sweep.ts`); enforcing it is phone plan W3.

### Code, left because a casual change would drop data or spend

- **Cancelled paid builds** settle at $0 while the paid key has paid for the tokens, so someone can repeat
  start-and-cancel to spend the key ([audit finding 2](audit-2026-12-09.md#2-medium-fixed-a-cancelled-paid-build-is-free-for-the-user-not-for-us)).
  Decision E17 in [human-tasks](../human-tasks.md). **Built 10 December:** after 3 uncharged cancelled or failed paid
  builds in a UTC day, paid builds pause until midnight UTC.
- **The owner's email** is a literal in `firestore.rules` and in the app's JavaScript (`OWNER_EMAIL`). Moving it
  to `admin/config` or a uid needs a live data change first. Decision E18.

- **Library and template progress** still defaults to the tool's manifest id when the frame is not given a `storageKey`. Community previews pass `community:{publication id}`, which is the 1 December fix. Keying the library by record id without copying old progress would hide what people have already saved.
- **Admin chat and the publish check** look at the budget, call OpenRouter, then add the cost. Two requests at once can pass the same check. The free-AI run path is already atomic. These two are not. Changing them means touching the spend ledger.
- **App Check** runs on checkout, paid AI, the relay, and admin chat, with a limited-use token per request since 25 December (the Worker has no replay check, and still takes ordinary tokens from older phone builds). Signed-in free AI and the publish check do not send it; the publish check has a limit per account instead. Adding it to free AI changes every free build.
- **Sandbox gaps** in [sandbox-security.md](sandbox-security.md#known-gaps): a tool can navigate its frame before the host removes it; WebRTC and DNS can leave traces the CSP does not cover; Safari shares a process with the page. Do not widen `sandbox` or `allow-same-origin`.
- **npm advisories** (re-checked 9 December):
  - Two are high, and neither is reachable from the site: `websocket-driver`, a server-side issue reached through
    Firebase's Node-only Realtime Database path; and `tar`, in the deploy and build CLIs.
  - The moderate ones are inside `firebase-tools` (the deploy CLI), where npm's only fix is a downgrade.

### Already true, so it was not rebuilt

- Opaque-origin iframe (`sandbox="allow-scripts"` only), messages checked against the sending window and a schema, no account tokens or raw audio sent to a tool.
- Stripe webhooks are signature-checked. Credit holds are batched. Paid model choice is limited to `PAID_MODELS`.
- The local API listens on `127.0.0.1` only. Keep it off tunnels.
- Personal Firestore data is owner-or-admin, with a default deny. Worker SQL uses bound parameters.

## What this pass did not do

No exploit was run against the live site. Deployed Firestore rules were not compared with the file in the console. Stripe, OpenRouter, and GitHub dashboards were not opened. Dependency advisory counts were not re-queried from npm; the 3 December note stands.
