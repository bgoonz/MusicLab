# Security work still open

Combined on 4 December 2026 from three reviews, then checked against the source:

- [Security audit, 1 December](audit-2026-12-01.md) (white-box, snapshot `30bb90e`). Status of each fix is [roadmap phase 21](../history/roadmap.md#phase-21--security-audit-fixes).
- [GitHub issue 18](https://github.com/bgoonz/MusicLab/issues/18) (public-site review the same day, no source access). It asked for a white-box pass. It did not demonstrate an exploit.
- A source pass the same day over the sandbox frame, Worker routes, Firestore rules, feedback, profile links, page-text links, and hosting headers.

The release blocker and every high-priority item from 1 December are fixed in the repository. This file is what is still open, plus the small fixes made on 4 December. The sandbox threat model stays in [sandbox-security.md](sandbox-security.md).

## Fixed on 4 December (small, and they do not change practice, billing, or AI)

- **Public feedback no longer publishes a key or a private path.** The Worker refuses a message that looks like a Stripe key, an OpenRouter key, a GitHub token, an AWS access key, a Slack token, a private key, or a JWT. It does not print live-room, tool, routine, lesson, settings, admin, calendar, or profile paths on the issue. Ordinary feedback still files. The email copy is unchanged.
- **Security reports have a private door.** `security.txt` (and `/.well-known/security.txt`, which redirects to it) points at the [About page form](https://practicelabmusic.com/about#contact). That form is emailed and is not posted on GitHub. Send feedback still says the message becomes a public issue.
- **HSTS** on the app (`max-age=15552000`, no `includeSubDomains`, no preload).
- **Camera** is allowed only on `/live` and `/live/**`. Microphone and MIDI stay available to the app. The sandbox already denies the camera.
- **Profile links** stored from now on must be `https` URLs (Firestore rules). The profile page shows only those, and a bad stored value no longer throws.
- **Page text** (`RichText`) opens only in-app paths and `http`/`https` links. A `javascript:` link would show as text.
- **Completion codes** were already described in the product as a signed time report. The code map said "proof"; that line now matches the product.

## Still open

These were left because they need a product decision, the person's account, a migration, or a change that can break a live path.

### Needs the person

- **Turn on 30-day deletion** for live lessons (Firestore TTL on `liveLessons`, `transcript`, and `signals`). TTL does not cascade. The command is open task 2 in the [session handoff](../session-handoff.md). The rules already require an expiry no more than 31 days out.
- **OpenRouter:** auto top-up, a spending limit on the key, and `OPENROUTER_MANAGEMENT_KEY` so the admin page can show the balance.
- **TURN secrets** (`TURN_KEY_ID`, `TURN_KEY_API_TOKEN`) are unset, so the paid relay is not in use. The lesson check is written in `fa59b15` (the Worker reads the room with the caller's own token, and Firestore's rules decide if they can see it) and is not in the Worker deployed from `5823a1f`.
- **Watch the live console** for Content-Security-Policy reports, then enforce the policy. It is report-only on purpose. Enforcing it now can break sign-in, the sandbox frame, or analytics.
- **GitHub token scope** for feedback should be issue creation on this repository only. That is a dashboard setting, not a code change.
- **Rules authorization tests** need the Firestore emulator, which needs Java. The matrix in issue 18 (guest, owner, other account, admin role, credits, another person's publication) is the right list.

### Product decisions

- **Publishing.** The AI check is advisory, and **No AI skips it** (`PublishPanel`). Firestore still lets the owner publish without a server verdict. Do not "fix" that by calling the model while No AI is on. If publication must be reviewed, add a non-AI gate (size, manifest, and an authoritative record of the exact version) and keep the model optional.
- **Feedback review.** Ordinary Send feedback messages are still published immediately. Review-before-publish is a decision. The private path for security reports exists.
- **Author names** on posts and comments are still whatever the client sends. Profiles stay hidden until names come from the profile.
- **Admin access** is one email list that can read across accounts and edit the list. Still open: separate roles, an audit log, and a fresh sign-in for sensitive actions. Hiding the admin page is not the control; the rules are.
- **Account deletion** can report success while live rooms, shared routines, recaps, comments, and likes remain. It should reauthenticate first, then run a job that retries. This changes deletion, so it was not done in passing.
- **Analytics counters** can still be incremented by anyone, within the per-write caps in the rules. They must stay out of billing decisions.
- **Session-only OpenRouter keys** (issue 18). Keys stay encrypted in the browser. A script on the app's own origin can still use one. That is why tool code stays in the sandbox, and why the app CSP should be enforced only after the console is clean.

### Code, left because a casual change would drop data or spend

- **Library and template progress** still defaults to the tool's manifest id when the frame is not given a `storageKey`. Community previews pass `community:{publication id}`, which is the 1 December fix. Keying the library by record id without copying old progress would hide what people have already saved.
- **Admin chat and the publish check** look at the budget, call OpenRouter, then add the cost. Two requests at once can pass the same check. The free-AI run path is already atomic. These two are not. Changing them means touching the spend ledger.
- **App Check** runs on checkout, paid AI, the relay, and admin chat. Signed-in free AI and the publish check do not send it. Adding it to free AI changes every free build.
- **Sandbox gaps** in [sandbox-security.md](sandbox-security.md#known-gaps): a tool can navigate its frame before the host removes it; WebRTC and DNS can leave traces the CSP does not cover; Safari shares a process with the page. Do not widen `sandbox` or `allow-same-origin`.
- **Moderate npm advisories** inside `firebase-tools` (the deploy CLI). npm's only fix is a downgrade. No high advisories were left on 3 December.

### Already true, so it was not rebuilt

- Opaque-origin iframe (`sandbox="allow-scripts"` only), messages checked against the sending window and a schema, no account tokens or raw audio sent to a tool.
- Stripe webhooks are signature-checked. Credit holds are batched. Paid model choice is limited to `PAID_MODELS`.
- The local API listens on `127.0.0.1` only. Keep it off tunnels.
- Personal Firestore data is owner-or-admin, with a default deny. Worker SQL uses bound parameters.

## What this pass did not do

No exploit was run against the live site. Deployed Firestore rules were not compared with the file in the console. Stripe, OpenRouter, and GitHub dashboards were not opened. Dependency advisory counts were not re-queried from npm; the 3 December note stands.
