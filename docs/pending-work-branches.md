# Pending work: where each attempt lives

**Read this first when picking the roadmap back up.** On 1 December 2026 every unfinished item in the [roadmap](roadmap.md) was attempted, one branch per phase (plus the live-lessons prototype and two backlog items). None of it is merged. This page says what each branch contains, how far it was checked, what's still missing, and how to land it.

## How far it was checked

The branches were written in a workspace without the project's dependencies (package installs were blocked), so:

- **Not done on any branch:** `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`, and trying the pages in a browser. Expect some type errors and small runtime bugs.
- **Done on every branch:** every changed TypeScript file parses (TypeScript 6 transpile with diagnostics), JSON files parse, and `firestore.rules` changes were reviewed by hand (not run in the emulator).
- **Unit tests run for real** where the code has no app dependencies. The Worker ledger and Stripe tests ran on Node's built-in SQLite and WebCrypto; the web helpers ran with imports stubbed. Counts are per branch below. Other new tests (app-level Vitest, Playwright) are written but have never run.

Each branch also edits `docs/roadmap.md` to say what it did, so the roadmap is accurate once the branch is merged.

## Branches

All are on `origin` and branch from `main` at `cd0fe92`, except `phase-19-payments`, which builds on `phase-17-credit-ledger`.

| Branch | Roadmap item | Commit | Tests run here |
|---|---|---|---|
| `feature/live-lessons` | Backlog: live video lessons | `f61648d` | 6 passing (`services/live.test.ts`) |
| `phase-10-settings` | Phase 10 remaining | `cfc8e7c` | none (UI only) |
| `phase-11-admin` | Phase 11 follow-ups | `522383a` | none (`moderation.test.ts` written) |
| `phase-12-calendar` | Phase 12 remaining | `81e54de` | none (`replaceSlot` test written) |
| `phase-14-teacher-sharing` | Phase 14 teacher sharing | `9a00f6a` | none (`shared-routines.test.ts` written) |
| `phase-15-profiles` | Phase 15 | `c31cc3e` | 3 passing (`public-profiles.test.ts`) |
| `phase-16-recordings-takes` | Phase 16 | `7219362` | 5 passing (`takes.test.ts`) |
| `phase-17-credit-ledger` | Phase 17 | `d8e0545` | 5 passing (`ledger.test.ts`, real SQLite) |
| `phase-19-payments` | Phase 19 (on top of 17) | `f260f2a` | 8 passing (ledger 5, `stripe.test.ts` 3) |
| `phase-18-guides` | Phase 18 | `588c0d6` | none (content) |
| `backlog-workshop-history` | Backlog: Workshop history and background builds | `3912081` | 3 passing (`build-history.test.ts`) |
| `backlog-repertoire` | Backlog: repertoire and practice benchmarks | `7932971` | 4 passing (`repertoire.test.ts`) |

### `feature/live-lessons`: video lessons with transcript and recording

- `/live` and `/live/:roomId`: a one-to-one WebRTC call between signed-in users, with Firestore signaling that reconnects when either side reloads. Music mode turns off echo cancellation, noise suppression and auto gain, and asks for 256 kbps stereo Opus.
- A live transcript from each browser's speech recognizer. It's saved to Lessons automatically when the lesson ends (with AI cleanup when available), or opened in Add a lesson first. It also downloads as `.txt` or `.vtt`.
- Recording both people into one video, saved every 4 seconds into a chosen folder (Chrome, Edge) or browser storage (elsewhere). Unfinished recordings can be recovered, and the other person sees a recording banner.
- **Deploy:** Firestore rules (`liveLessons`), hosting rewrites. **Details and checklist:** `docs/live-lessons.md` on the branch.
- **Still to do:** a TURN relay (Cloudflare Realtime) for networks that block peer to peer, a synced metronome for playing together, group lessons (needs an SFU), and cleanup of old signaling documents.

### `phase-10-settings`

- A separate **Delete** area for bulk deletion and account deletion, behind a modal confirmation dialog (`app/ConfirmDialog.tsx`, `useConfirm`) instead of `window.confirm` and `window.prompt`. Deleting the account requires typing DELETE.
- "When this applies" notes for Practice, AI and Appearance. Microphone timing explains it's saved per device and gets a proper Reset.
- Updated `tests/e2e/settings.spec.ts` for the dialog.
- **Still to do:** nothing from the phase list. `useConfirm` could replace the remaining `window.confirm` calls elsewhere (admin, publish panel, routines).

### `phase-11-admin`

- Publisher **warnings and bans** (`moderation/{uid}`). A ban blocks publishing and reviews in `firestore.rules`, and the publish panel tells the publisher.
- A site-wide **announcement** banner (`announcements/{current}`) edited from a new admin section.
- Clearer section links, and destructive moderation buttons are now secondary.
- **Deploy:** Firestore rules.
- **Still to do:** configurable feature flags, quota alerts, and richer retention and community reporting.

### `phase-12-calendar`

- A planned entry whose routine was deleted shows "Routine no longer available" with **Replace** (in place, `replaceSlot`) and **Remove**.
- An **Agenda** view in date order with a **Today** button, the default at 640 px wide or less.
- **New routine** asks for a name first and saves nothing until one is entered.
- **Still to do:** nothing from the phase list. Check the mobile e2e tests, since narrow screens now open on Agenda.

### `phase-14-teacher-sharing`

- **Share with a student** on a routine: a link at `/shared/:id` with each drill's settings, minutes, goal and a note. Drills on personal tools must be published first (the error names which).
- Students **Add to my routines**: community tools are copied into their library, and the routine remembers its teacher (`sharedFrom`). On the recap, they choose (off by default) to send it back. The teacher sees received recaps on the shared page.
- **Deploy:** Firestore rules (`sharedRoutines` and `recaps`), hosting rewrite `/shared/**`.
- **Still to do from phase 14:** Modify everywhere a tool opens, an AI category plus skill, instrument and difficulty filters, offering published tools before a new build, the conversational finder, a publish-time content check, seeding the catalog with staff, keyboard, fretboard and interval exercises, defining completion codes, and a one-drill share shortcut.

### `phase-15-profiles`

- Public profiles at `/u/:username`. Usernames are reserved atomically (`usernames/{name}` and `publicProfiles/{uid}` in one transaction, and the rules make each agree with the other). Profiles have a bio, instruments, level, city, links and a shelf of published tools.
- `/profile` to edit your own, and `/discover` with search and an instrument filter.
- **Deploy:** Firestore rules, hosting rewrites.
- **Still to do:** posts, likes and comments, trending ranking, a rename cooldown, pre-rendering with `Person` structured data, and deleting the profile and username with the account.

### `phase-16-recordings-takes`

- `/audio` ("Your audio") opens a local file that never leaves the device. It shows the waveform, loops an A–B section, slows it down with pitch preserved, and saves named sections with notes.
- **Record, listen, retry:** a count-in, then the reference plays from the loop start while the mic records. Takes keep their reference start, speed and the mic latency, so switching between the reference and takes stays at the same musical point.
- **Still to do:** the SDK side. Give sandboxed tools a scoped playback handle for the musician's file (`lab.audio`?), per the roadmap.

### `phase-17-credit-ledger`

- Migration `0005_credit_ledger.sql` and `CreditLedger`:
  - an append-only ledger that records the balance after each entry;
  - exactly-once external events via a unique `(kind, ref)`;
  - holds capped at the most a request may cost, settled exactly once with the real cost;
  - free failures, and expiry of abandoned holds.
- `GET /free/credits`.
- The D1 test shim moves to `test-d1.ts`.
- **Rules and open questions:** `docs/credits.md` on the branch. **Deploy:** `npx wrangler@4 d1 migrations apply practice-lab-free --remote`.

### `phase-19-payments` (merge after phase 17)

- `POST /free/checkout` creates a Stripe Checkout for a pack (`CREDIT_PACKS`).
- `POST /stripe/webhook` checks the signature (HMAC-SHA256, 5-minute tolerance), adds a purchase once per payment intent, and takes back fully refunded credit.
- Once the free allowance is used up, requests hold `PAID_HOLD_USD`, run on the chosen model and are charged their real cost (nothing on failure). Without enough credit they get `402 no_credits`.
- Settings shows an **AI credits** panel: balance, packs, and the ledger history.
- **Deploy:** `wrangler secret put STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`, point a Stripe webhook at `/stripe/webhook`, and keep `BILLING_LIVE = "false"` until ready.
- **Still to do:** spending alerts per account, published terms, partial refunds, the open questions in `docs/credits.md`, and turning it on.

### `phase-18-guides`

- `/guides` and `/guides/:slug`. Walkthroughs cover building a tool, routines and the calendar, saving and sharing, and lessons to routines. There's also "Where your data goes" and a developer guide.
- About links to the guides (and its data section now mentions free hosted AI), and the footer gets a Guides link.
- **Still to do:** the embedded product demo, and pre-rendering the guides for search.

### `backlog-workshop-history`

- Every build, change and fix is recorded on the device per account (`services/build-history.ts`).
- `/history` lists them with Open the tool, Use this prompt again and Remove. Runs cut off by closing the tab show as failed.
- Builds already continued after leaving the Workshop; now a notice on any page says when one finished there.
- **Still to do:** restoring a failed draft's partial output, and a test that navigation and retries never create duplicate versions.

### `backlog-repertoire`

- `/repertoire` lists pieces. Each has sections with a target tempo, a note, a linked drill and a log of clean tempos.
- An estimate of the days to the target, from the trend of each day's best take over six weeks.
- A new `pieces` record type: IndexedDB for guests, `users/{uid}/pieces` with rules when signed in.
- **Still to do:**
  - moving guest pieces into the account on sign-in (`services/move.ts`), and including them in export and import (`services/data.ts`);
  - assessments recorded by tools under fixed conditions;
  - phase 13 score-tempo presets and ensemble parts;
  - echo-a-phrase and combined MIDI-plus-intonation drills.

## Not attempted

- **Phase 13:** the pending redeploy of the updated free-build generator to Cloudflare. This is ops work, not code: rerun the Worker deploy.
- **Phase 20:** the manual device passes (iOS and Android audio, Bluetooth and MIDI disconnects, screen readers). These are a release checklist.
- **Backlog, live practice room:** a shared room with presence and chat. It needs moderation decisions first (retention, mute and ban). The phase 11 moderation records could be reused.
- **Backlog, design and accessibility:** ongoing. Re-check the new pages (live, audio, repertoire, profiles, guides) at phone width and by keyboard.

## Landing the work

1. Pick a branch, check it out, and run `npm install` then `npm run check`. Fix type errors and failing tests. Try its pages with `npm run dev`.
2. Merge into `main`. Each branch merges cleanly on its own. Merged together in the table's order, four conflicts appear, all from lines added side by side. Keep both sides in each:
   - `phase-14-teacher-sharing` and `phase-15-profiles`: `firestore.rules`
   - `phase-16-recordings-takes`: `apps/web/src/app/App.tsx` and `firebase.json`
   - `backlog-workshop-history`: `apps/web/src/app/App.tsx`
3. Several branches add a header link (Live, Repertoire, Discover, "Your audio"). Together that's too many for the header; consider a "More" menu.
4. Deploy what the branch needs: Firestore rules (`npx firebase deploy --only firestore:rules --project practice-lab-dev-9d0aa3`), hosting rewrites with the app, and the D1 migration and Worker secrets for 17 and 19.
5. Delete the branch, and remove its row from this page.

Related: [competition and monetization plan](competition-and-monetization.md), which phases 17 and 19 implement.
