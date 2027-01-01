# Pending work: where each attempt lives

> **Record, filed 5 December 2026.** Everything below landed on `main` on 1 December as `80a9bbc`
> ("Merge branch 'land-put-together'"). The branch notes, the "still open" lines, and the landing
> steps are as of that day; many have since been done. Still cited elsewhere: the
> [numbered decisions](#decisions-answered-1-december), with later changes noted in the table, and
> [setup by hand](#setup-these-need-by-hand), with what's done marked. Where things stand now is in
> the [roadmap](roadmap.md) and the [session handoff](../../../HANDOFF.md).

On 1 December 2026 every unfinished item in the [roadmap](roadmap.md) was attempted, one branch per phase (plus the live-lessons prototype and two backlog items). A second pass the same day built every follow-up that didn't need a product decision. `put-together` merged all of it, and that merge is on `main`. This page records:

- what each branch contains and how far it was checked;
- what's still missing;
- the decisions, answered on 1 December, and what was built from them ([Decisions](#decisions-answered-1-december));
- how to land it.

## Start here: `put-together`

This landing already happened (`80a9bbc` on `main`). The steps below are how it was planned, not a procedure to repeat.

`put-together` (commit `b657ca1`) is `main` with all 16 branches merged (the 12 below plus `feature/no-ai-mode`, `feature/admin-services`, `feature/guided-experience` and `decisions-1-dec`), in the order of the table below, plus one commit fixing the conflict resolutions:

- Seven files conflicted, all with lines added next to each other: the Worker `app.ts` and `index.ts`, `App.tsx`, `PublishPanel.tsx`, `firestore.rules`, `firebase.json` and one e2e spec. The fixes are listed in the branch's last commit message.
- `firestore.rules` and `firebase.json` were rebuilt from `main` by applying each branch's own diff in turn.
- Checked there: all 91 changed TypeScript files parse, JSON parses, every branch's additions to `App.tsx` and the Worker are present, and the standalone unit tests pass (see below).

**Recommended path (decision 19; already followed):** land `put-together` in one go. The branches now build on each other (No AI mode, the page tips and the decisions all touch features from several phases), and the conflicts are already resolved there, so splitting it back up costs more than it saves. Check out `put-together`, run `npm install && npm run check`, fix what fails, try every page with `npm run dev` (the page tips and `/start` are a good tour), deploy to a preview channel, then open one pull request into `main`. Review it phase by phase using each branch's own diff. Keep `BILLING_LIVE` off until the money setup below is done.

## How far it was checked

The branches were written in a workspace without the project's dependencies (package installs were blocked), so:

- **Not done anywhere:** `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`, the Firestore rules emulator, and trying the pages in a browser. Expect some type errors and small runtime bugs.
- **Done everywhere:** every changed TypeScript file parses, JSON parses, and rules changes were reviewed by hand.
- **Unit tests run for real** where code has no app dependencies, 40 tests in all: the Worker ledger and Stripe tests on Node's built-in SQLite and WebCrypto, and the web helpers with their imports stubbed. Counts are per branch below. Other new tests (app-level Vitest, Playwright) are written but have never run.

Each branch edits `docs/roadmap.md` to say what it did, so the roadmap is accurate once it's merged.

## Branches

All branch from `main` at `cd0fe92`, except `phase-19-payments`, which builds on `phase-17-credit-ledger`.

| Branch                      | Roadmap item                                                               | Head      | Tests run here                                                                                           |
| --------------------------- | -------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------- |
| `feature/live-lessons`      | Backlog: live video lessons                                                | `dae850f` | 8 (`live`, `useSharedMetronome`)                                                                         |
| `phase-10-settings`         | Phase 10                                                                   | `cfc8e7c` | none (UI only)                                                                                           |
| `phase-11-admin`            | Phase 11                                                                   | `35594f3` | 4 (`moderation`)                                                                                         |
| `phase-12-calendar`         | Phase 12                                                                   | `81e54de` | none (`replaceSlot` test written)                                                                        |
| `phase-14-teacher-sharing`  | Phase 14                                                                   | `c5222ce` | 2 (`community-suggest`)                                                                                  |
| `phase-15-profiles`         | Phase 15                                                                   | `f6088d4` | 5 (`public-profiles`)                                                                                    |
| `phase-16-recordings-takes` | Phase 16                                                                   | `b3cf2f0` | 5 (`takes`); `lab.audio` SDK tests written                                                               |
| `phase-17-credit-ledger`    | Phase 17                                                                   | `d8e0545` | 5 (`ledger`, real SQLite)                                                                                |
| `phase-19-payments`         | Phase 19 (on 17)                                                           | `c5fe0b9` | 9 (`ledger` 6, `stripe` 3)                                                                               |
| `phase-18-guides`           | Phase 18                                                                   | `ba84fd9` | none (content; slugs test written)                                                                       |
| `backlog-workshop-history`  | Backlog: Workshop history and background builds                            | `19ea4f1` | 3 (`build-history`)                                                                                      |
| `backlog-repertoire`        | Backlog: repertoire and practice benchmarks                                | `a1b1e26` | 4 (`repertoire`)                                                                                         |
| `feature/no-ai-mode`        | New: a setting that turns AI off                                           | `de95ffb` | none (UI; e2e test written)                                                                              |
| `feature/admin-services`    | New: every outside service in the admin panel                              | `1d3ebb5` | 2 (`services`)                                                                                           |
| `feature/guided-experience` | New: page tips and a "How it fits together" page (built on `put-together`) | `a11a36e` | 6 (`tour`)                                                                                               |
| `decisions-1-dec`           | The answers to the decisions (built on `put-together`)                     | `b657ca1` | 17 (`codes`, `moderation`, `publish-check`, `completion-codes`, `public-profiles` rename, ledger refund) |
| `put-together`              | All of the above, merged                                                   | `b657ca1` | all of the above, rerun on the merge                                                                     |

### `feature/live-lessons`

- `/live` and `/live/:roomId`: a one-to-one WebRTC video call between signed-in users, with Firestore signaling that reconnects when either side reloads.
- **Music mode** turns off the browser's speech processing and sends 256 kbps stereo Opus.
- **Live transcript** from each browser's speech recognizer. It's saved to Lessons when the lesson ends, or opened in Add a lesson to edit first, and downloads as `.txt` or `.vtt`.
- **Recording** of both people into one video, saved every 4 seconds into a chosen folder (Chrome, Edge) or browser storage, with recovery. The other person sees a recording banner.
- **Follow-up:**
  - TURN relay credentials from the Worker (`GET /free/turn`, Cloudflare Realtime, used when `TURN_KEY_ID`/`TURN_KEY_API_TOKEN` are set);
  - cleanup of old signaling documents;
  - a **shared metronome**: clocks synced over a data channel, and each side plays its own click at the same moment.
- **Deploy:** Firestore rules, hosting rewrites, and the TURN secrets on the Worker. **Details:** `docs/features/live-lessons.md`.
- **Blocked on decisions:** group lessons (needs a paid media server), and how long recordings and transcripts are kept.

### `phase-10-settings`

- A separate **Delete** area behind a modal confirmation dialog (`useConfirm`); deleting the account requires typing DELETE.
- "When this applies" notes on each section, and a per-device note and Reset for microphone timing.
- **Done.** Optional polish: `useConfirm` could replace the remaining `window.confirm` calls.

### `phase-11-admin`

- Publisher **warnings and bans** (enforced by the rules), and a site-wide **announcement** banner.
- **Feature flags** (`flags/public`, `useFlag`), and a **free-AI budget alert** in Deployment health (`GET /free/budget`, warns past 80% and 95%).
- Clearer section links, and secondary styling for destructive buttons.
- **Still open:** richer retention and community reporting. Decide which numbers matter first.

### `phase-12-calendar`

- Replace or Remove for planned routines that were deleted, an **Agenda** view with Today (the default on narrow screens), and a name-first New routine.
- **Done.** Check the mobile e2e tests, since narrow screens now open on Agenda.

### `phase-14-teacher-sharing`

- Teachers share a routine (or **one drill**) by link at `/shared/:id`. Students add a copy and choose whether to send their recap back.
- At publish time, the publisher confirms the AI's **category** and can tag an **instrument and level**, with matching Community filters.
- The Library shows **published tools that match** what you're about to build.
- A new **Roman Numeral Decoder** template.
- **Still open:**
  - Modify everywhere a tool opens;
  - an AI-powered conversational finder;
  - more seed exercises (staff construction, notation utilities);
  - completion codes and the publish-time content check, both decisions.

### `phase-15-profiles`

- Public profiles at `/u/:username` with atomic username reservation, `/profile`, and `/discover`.
- **Posts** (drafts or published, with a YouTube link and attached tools), **likes**, and one-level **comments**.
- Deleting the account removes the profile, username and posts.
- **Still open:**
  - pre-rendered profile pages with structured data;
  - post ratings, trending ranking and a rename cooldown, which are decisions.

### `phase-16-recordings-takes`

- `/audio` ("Your audio"): open a local file, see its waveform, loop A–B, slow it down with pitch preserved, and save sections. **Record, listen, retry** keeps takes aligned with the reference.
- **Follow-up: `lab.audio`.** Behind a new `"audio"` permission, tools offer the app's own audio panel, control playback, and get its state and waveform. The file never enters the sandbox. It's documented in the SDK reference.
- **Done.** A template that uses `lab.audio` would be a good next step.

### `phase-17-credit-ledger`

- Migration `0005` and `CreditLedger`: append-only entries, exactly-once refs, holds charged the real cost capped at the hold, free failures, and hold expiry.
- `GET /free/credits`. The rules are documented in `docs/features/credits.md`.
- **Deploy:** `npx wrangler@4 d1 migrations apply practice-lab-free --remote`.

### `phase-19-payments` (built on 17)

- Stripe Checkout packs, and a verified, idempotent webhook.
- **Partial and full refunds**, applied in proportion to the amount refunded.
- Paid runs with holds once the free allowance is used up.
- An **AI credits** panel in Settings, with a low-credit notice.
- Charging is off (`BILLING_LIVE = "false"`).
- **Deploy:** Stripe secrets and the webhook endpoint.
- **Blocked on decisions:** prices, packs, terms, and going live (see below).

### `phase-18-guides`

- `/guides`: walkthroughs, "Where your data goes" and a developer guide, linked from About and the footer.
- **Follow-up:** the guides are pre-rendered with structured data, listed in the sitemap, and served with the public shell.
- **Blocked on decision:** the embedded product demo.

### `backlog-workshop-history`

- A per-device build history at `/history`, with Open, Try again and Try the change again.
- A notice on any page when a build finishes after you've left the Workshop.
- An e2e test that leaving mid-build saves exactly one version.
- **Still open:** restoring a failed build's partial output, which needs the generator to stream partial text.

### `backlog-repertoire`

- `/repertoire`: pieces and sections with target tempos, linked drills, a tempo log, and an estimate of the days to the target.
- **Follow-up:** guest pieces move into the account on sign-in, and pieces are included in export, import and delete-everything.
- **Still open:**
  - assessments recorded by tools under fixed conditions;
  - phase 13 score-tempo presets and ensemble parts;
  - echo-a-phrase and combined MIDI-plus-intonation drills.

### `feature/no-ai-mode` (requested 1 December)

- Settings → AI gets a **No AI** switch, saved with the other preferences. With it on, every AI feature is hidden:
  - the Library build prompt (replaced by a pointer to ready-made tools) and New tool in the header;
  - the Workshop AI bar and Fix with AI (hand-editing and export stay);
  - lesson cleanup and "Build a tool for this";
  - the calendar planner;
  - free-AI notices, credits and the rest of the AI settings;
  - in `put-together`, AI cleanup of live-lesson transcripts.
- Labels become Edit and Customize. Nothing is sent to an AI provider while it's on.
- An e2e test checks each place.

### `feature/admin-services` (requested 1 December)

- A **Services and tools** section on the admin page lists every outside service, library and build tool Practice Lab uses. Each entry says what it's for, links to its dashboards for this project, and shows the useful ids and whether this build has it set up.
- Covered: Firebase, Google Cloud billing, Cloudflare Pages, Workers, D1 and Realtime, OpenRouter, Google Analytics, Search Console, Rich Results and PageSpeed, Cloudflare Web Analytics, Formspree, GitHub, Stripe, YouTube, the MuseScore SoundFont, the libraries, and Vite, TypeScript, Vitest, Playwright, the Firebase CLI and Wrangler.
- The sandbox and the Worker are checked live.
- The list lives in `apps/web/src/admin/services.ts`: update it when a service is added or dropped.
- **Decision needed:** the Search Console link assumes the property is `https://practicelabmusic.com/`. If yours is a domain property or the `web.app` address, say which.

### `feature/guided-experience` (requested 1 December; cut from `put-together`)

- Every page has a tip at the top: what the page is for, a few steps, and links to the features it works with. It opens on the first visit to each page and is a one-line bar after that.
- New `/start` page, "How Practice Lab fits together": the core loop (library → routines → calendar → play) and five workflows (daily habit, lessons, learning a piece, making a tool, teaching).
- In No AI mode, AI is left out of the tips and workflows. Guests don't see links to features that need an account.
- In Settings → Appearance, tips can be turned off, and tips hidden one page at a time can be brought back.
- All the wording is in `apps/web/src/app/tour.ts`.
- Because it was built on `put-together`, it references features from several branches (live lessons, repertoire, your audio, profiles). Landing it on main needs those branches first, or the tips for missing pages trimmed.
- **Decision needed:** whether tips should open on first visit (current behaviour) or always start as the one-line bar.

## Not attempted

- **Phase 13:** the pending redeploy of the free-build Worker. It's an ops task for someone with Cloudflare access: rerun the Worker deploy.
- **Phase 20:** manual device passes (iOS and Android audio, Bluetooth and MIDI disconnects, screen readers). These are a release checklist.
- **Live practice room:** not now (decision 10). The live lesson room is separate and is built.
- **Trending on Discover** and **group lessons**: waiting (decisions 5 and 17).
- **Pro and Teacher subscriptions**: after credit packs (decision 12).

## Decisions answered (1 December)

Answered by Bryan on 1 December and built on `decisions-1-dec` (now in `put-together`) unless it says otherwise.

| #   | Decision                             | Answer                                                        | What was done                                                                                                                                                                                                                                                                               |
| --- | ------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Header navigation (superseded by 24) | Keep all ten; show the main ones, with a hamburger "All" menu | Header: Library, Calendar, Lessons, Community, New tool (and Admin). "☰ All" lists every page by group; on phones the menu is the grouped list. `App.tsx`                                                                                                                                  |
| 2   | Demo on About                        | Claude's call                                                 | A live, working tool (the Interval Ear Trainer) on the About page: it shows the product better than a video and never goes stale. `AboutPage.tsx`                                                                                                                                           |
| 3   | Instrument and level lists           | Keep                                                          | No change                                                                                                                                                                                                                                                                                   |
| 4   | Post ratings                         | 10-point, like tools                                          | Posts use the tools' ratings and reviews (key `post:<id>`); likes are gone from the page                                                                                                                                                                                                    |
| 5   | Trending on Discover                 | Wait for traffic                                              | Not built                                                                                                                                                                                                                                                                                   |
| 6   | Username changes                     | 30-day cooldown                                               | Enforced in the app and in `firestore.rules` (`usernameChangedAt`); the first name can change once straight away                                                                                                                                                                            |
| 7   | Publish-time check                   | AI moderation, cheapest model                                 | `POST /free/moderate` on the Worker. Set `MODERATION_MODEL` to the cheapest model on OpenRouter that does the job (default: the assists model on low effort); it's charged to the free budget. Block stops publishing; flag publishes and files a report; skipped with No AI on             |
| 8   | Completion codes                     | Yes: time spent                                               | Worker-signed codes capped at real elapsed time; recaps carry them; the teacher's page verifies them. Needs the `PRACTICE_CODE_SECRET` secret                                                                                                                                               |
| 9   | Live transcripts                     | 30 days; encourage saving as a lesson                         | `expiresAt` on rooms and transcript lines; the pages say so and nudge saving to Lessons. Needs the TTL policies below. Recording consent: a banner (unchanged)                                                                                                                              |
| 10  | Live practice room                   | Not now (unless it's the lesson room, which it isn't)         | Not built                                                                                                                                                                                                                                                                                   |
| 11  | Credit packs                         | Never expire; 40% instead of 100%                             | `CREDIT_PACKS`: $5 → $3.57, $10 → $7.14, $25 → $17.86 of AI. **Changed 2 December:** credits are shown as credits, 1 per cent a pack costs ($5 = 500), never as dollars of AI ([credits.md](../../features/app/credits.md))                                                                        |
| 12  | Subscriptions                        | After credit packs                                            | Not built                                                                                                                                                                                                                                                                                   |
| 13  | Credit terms                         | Refund on request; refund what's left on deletion             | `POST /free/credits/refund` sets unused credit aside and records `refund_requests`; you refund in Stripe within 10 days. Terms updated. **Changed 2 December:** refunds are automatic, tax included; Stripe failures fall back to `refund_requests`                                         |
| 14  | Own key and credits                  | Own key first; explain it clearly                             | Already the order; Settings now explains it step by step, with the 40% markup                                                                                                                                                                                                               |
| 15  | Going live                           | App Check first; Stripe Tax                                   | Both built, switched by `APP_CHECK` and `STRIPE_TAX`; setup in [credits.md](../../features/app/credits.md)                                                                                                                                                                                         |
| 16  | Free budget                          | $100 if it's for everyone                                     | It's one budget for all free accounts: `MONTHLY_CAP_USD = "100"`. **Changed 2 December:** $10 at launch and $10 a month, on its own OpenRouter key ([credits.md](../../features/app/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026))                                  |
| 17  | Group lessons                        | Not now                                                       | Not built                                                                                                                                                                                                                                                                                   |
| 18  | TURN relay                           | Yes, Bryan creates the key                                    | Steps below                                                                                                                                                                                                                                                                                 |
| 19  | Merging                              | Claude's call                                                 | All at once through `put-together` (see [Start here](#start-here-put-together))                                                                                                                                                                                                             |
| 20  | Search Console property              | URL prefix `https://practicelabmusic.com/`                    | Already what the admin link uses                                                                                                                                                                                                                                                            |
| 21  | Page tips                            | Start closed (changed 2 December; was: open on a first visit) | Every tip is a one-line bar until opened with "How to use this page"                                                                                                                                                                                                                        |
| 24  | Navigation and New tool              | A sidebar; no New tool page in it (2 December)                | Supersedes 1. A plum sidebar with Library, Calendar, Lessons, Community, and More (Live lessons, Guides, Admin). New tools start from the Library's "What do you want to practice?" box; the build page (/new) is where that box lands and stays for changing a tool, but isn't in the menu |
| 23  | Repertoire                           | Removed                                                       | `/repertoire`, its data store, rules, tips and the "Learn a piece" workflow are gone. It never reached the live site, so no one's data was lost. Older export files that contain pieces still import; the pieces are ignored                                                                |
| 22  | Who pays for live lessons            | Anyone: teacher or student can start a lesson and pay         | Already true: any account starts or joins, and either can buy the relay ($1 of credit an hour, 4 a day; the relay is the only cost). Future plans must follow this                                                                                                                          |

### Setup these need (by hand)

Status as of 4 December, from the session handoff. Ask the person before marking any of the unknowns done.

- **Open. TURN key (18):** Cloudflare dashboard → Realtime → TURN → Create key. Then `npx wrangler@4 secret put TURN_KEY_ID` and `npx wrangler@4 secret put TURN_KEY_API_TOKEN` in `apps/worker`.
- **Not recorded whether it's set. Completion codes (8):** `npx wrangler@4 secret put PRACTICE_CODE_SECRET` with a long random string (`openssl rand -base64 32`).
- **Open. Transcript expiry (9):** turn on Firestore TTL. The handoff's open task 2 has the current command, which also covers `signals`:
  `gcloud firestore fields ttls update expiresAt --collection-group=liveLessons --enable-ttl --project=practice-lab-dev-9d0aa3`
  `gcloud firestore fields ttls update expiresAt --collection-group=transcript --enable-ttl --project=practice-lab-dev-9d0aa3`
- **Done** (migrations applied through `0011`). **D1 migration 0006 (13):** `npx wrangler@4 d1 migrations apply practice-lab-free --remote`.
- **Done 2 December** (Stripe Tax with a New Jersey registration, App Check on, `BILLING_LIVE` on). **Before `BILLING_LIVE` (15):** turn on Stripe Tax and add registrations; set up App Check ([credits.md](../../features/app/credits.md)) and switch `APP_CHECK` on.
- **Not set:** `MODERATION_MODEL` is commented out in `apps/worker/wrangler.toml`, so the default (the assists model on low effort) is used. **Moderation model (7):** pick the cheapest suitable model on OpenRouter's price-sorted list and set `MODERATION_MODEL`.

## Landing the work (done 1 December)

Kept as a record; `put-together` was landed through `land-put-together` (`80a9bbc`).

1. Check out `put-together` (or a single branch), and run `npm install` then `npm run check`. Fix type errors and failing tests, and try the new pages with `npm run dev`.
2. Deploy what it needs:
   - Firestore rules: `npx firebase deploy --only firestore:rules --project practice-lab-dev-9d0aa3`;
   - hosting with the app;
   - the D1 migration (17), and Worker secrets for TURN (live lessons) and Stripe (19).
3. Merge into `main`. If you land phase branches one at a time instead, the same seven files conflict in the same easy way: keep both sides, and keep shared closing lines once.
4. Delete the merged branches, and update this page.

Related: [competition and monetization plan](../../plans/reaching-musicians/competition-and-monetization.md), which phases 17 and 19 implement.
