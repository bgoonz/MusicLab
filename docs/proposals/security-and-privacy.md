# Security and privacy

Open security work and privacy decisions. Findings and how to verify each fix stay in the
[1 December audit](../security/audit-2026-12-01.md). What is still open, including GitHub issue 18 and
the 4 December source pass, is [security work still open](../security/remaining.md).
[Roadmap phase 21](../roadmap.md#phase-21--security-audit-fixes) tracks the same list. The release
blocker and every high-priority item are fixed. (The audit's own 3 December status notes predate the
release of that work.)

Sources: [roadmap](../roadmap.md) (R), [security audit](../security/audit-2026-12-01.md) (SA),
[sandbox security](../security/sandbox-security.md) (SB), [session handoff](../session-handoff.md) (H),
[live lessons](../features/live-lessons.md) (LL). Status: **Open** unless marked.

## Medium priority (R21)

- **Publishing goes through a trusted path** with atomic rate and cost reservations, if moderation is
  mandatory (the check is advisory today).
- **TURN relay:** slot, credit, credential check, retry key, and the service-wide cap are done
  (task 32, deployed in `a2f6250`). Tying issuance to an open lesson is coded in `fa59b15` and is not
  in the Worker deployed from `5823a1f`. No real relay call has been checked. The secrets are unset.
- **30-day live-lesson retention:** the repository's rules require a bounded expiry on rooms,
  transcript lines and signals (released rules not checked here). Open: the person turns on Firestore
  TTL (H, open task 2); TTL doesn't cascade.
- **Account deletion:** sign in again first, then a durable job that covers live rooms, shared routines,
  recaps, comments and likes.
- **Posts, comments and likes:** take author names from the profile (the rules already require a
  published parent for new comments and likes, and https links as of 4 December). Profiles stay
  hidden until the names are fixed.
- **Feedback:** keys and private page paths are not posted, and security reports use the About form
  (4 December). Still open: review an ordinary message before it becomes a public issue (the person's
  decision). Atomic rate limits are done (deployed in `a2f6250`).
- **Admin access:** roles, audit logs, fresh sign-in (also in [admin and operations](admin-and-operations.md)).
- **App Check:** **done** for checkout, paid AI and the relay (H).

## Hardening (R21)

- Analytics counters can still be incremented by anyone, within the per-write caps. Keep the local
  API on loopback and off public tunnels.
- **Done:** completion codes are described as a signed time report, not as proof of practice.
- **Done 3 December** (`39605fc`): a report-only CSP for the app (`firebase.json`; deployed in
  `46fd41e`, header present on the live site on 4 December); `wrangler` pinned at 4.170.0; no high
  dependency advisories left (`overrides` for `@grpc/grpc-js`, `tar`, `ws`). **4 December:** HSTS
  (180 days, no preload) and the camera allowed only on `/live`. Open: enforcing the CSP after
  watching the live console.
- **Firestore rules tests** (R21 item 1): who can read and write what; needs the emulator, which needs Java.
- **Live lesson housekeeping** (LL): old `signals` documents aren't deleted and rooms stay listed forever.

## Privacy rules for new SDK capabilities

The survey's proposals ([listening](sdk-listening-and-analysis.md), [media and recording](sdk-media-and-recording.md),
[tool data](sdk-tool-data-and-host-bridge.md)) add new things that cross the sandbox boundary. Keep
these rules (SB):

- Raw microphone audio, recordings and the musician's files never enter a tool. Tools get events,
  derived features (low-rate, not reversible to speech) and playback handles.
- Every new capability is a manifest permission, shown on the tool page before use ("what the tool uses
  and what is shared"), and counted in the host's message budget.
- Exports and share links are confirmed by the musician in the app, never sent silently by a tool.
- Takes stay on the device unless the musician syncs or submits them; submissions to a teacher need
  retention limits and consent like live-lesson recordings.
- Scores a tool reports can be faked; anything ranked between people (leaderboards) needs a server-side
  check or must be labelled as self-reported.
