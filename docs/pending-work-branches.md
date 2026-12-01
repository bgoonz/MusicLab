# Pending work: where each attempt lives

**Read this first when picking the roadmap back up.** On 1 December 2026 every unfinished item in the [roadmap](roadmap.md) was attempted, one branch per phase (plus the live-lessons prototype and two backlog items). A second pass the same day built every follow-up that didn't need a product decision. **`put-together` merges all of it into one branch.** Nothing is merged into `main`. This page covers:

- what each branch contains and how far it was checked;
- what's still missing;
- the decisions that block the rest ([Decisions needed](#decisions-needed));
- how to land it.

## Start here: `put-together`

`put-together` (commit `a11a36e`) is `main` with all 15 branches merged (the 12 below plus `feature/no-ai-mode`, `feature/admin-services` and `feature/guided-experience`), in the order of the table below, plus one commit fixing the conflict resolutions:

- Seven files conflicted, all with lines added next to each other: the Worker `app.ts` and `index.ts`, `App.tsx`, `PublishPanel.tsx`, `firestore.rules`, `firebase.json` and one e2e spec. The fixes are listed in the branch's last commit message.
- `firestore.rules` and `firebase.json` were rebuilt from `main` by applying each branch's own diff in turn.
- Checked there: all 91 changed TypeScript files parse, JSON parses, every branch's additions to `App.tsx` and the Worker are present, and the standalone unit tests pass (see below).

**Recommended path:** check out `put-together`, run `npm install && npm run check`, fix what fails, try the new pages with `npm run dev`, then merge it into `main` in one go, or split it back into the phase branches if you'd rather land them one at a time.

## How far it was checked

The branches were written in a workspace without the project's dependencies (package installs were blocked), so:

- **Not done anywhere:** `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`, the Firestore rules emulator, and trying the pages in a browser. Expect some type errors and small runtime bugs.
- **Done everywhere:** every changed TypeScript file parses, JSON parses, and rules changes were reviewed by hand.
- **Unit tests run for real** where code has no app dependencies, 40 tests in all: the Worker ledger and Stripe tests on Node's built-in SQLite and WebCrypto, and the web helpers with their imports stubbed. Counts are per branch below. Other new tests (app-level Vitest, Playwright) are written but have never run.

Each branch edits `docs/roadmap.md` to say what it did, so the roadmap is accurate once it's merged.

## Branches

All branch from `main` at `cd0fe92`, except `phase-19-payments`, which builds on `phase-17-credit-ledger`.

| Branch | Roadmap item | Head | Tests run here |
|---|---|---|---|
| `feature/live-lessons` | Backlog: live video lessons | `dae850f` | 8 (`live`, `useSharedMetronome`) |
| `phase-10-settings` | Phase 10 | `cfc8e7c` | none (UI only) |
| `phase-11-admin` | Phase 11 | `35594f3` | 4 (`moderation`) |
| `phase-12-calendar` | Phase 12 | `81e54de` | none (`replaceSlot` test written) |
| `phase-14-teacher-sharing` | Phase 14 | `c5222ce` | 2 (`community-suggest`) |
| `phase-15-profiles` | Phase 15 | `f6088d4` | 5 (`public-profiles`) |
| `phase-16-recordings-takes` | Phase 16 | `b3cf2f0` | 5 (`takes`); `lab.audio` SDK tests written |
| `phase-17-credit-ledger` | Phase 17 | `d8e0545` | 5 (`ledger`, real SQLite) |
| `phase-19-payments` | Phase 19 (on 17) | `c5fe0b9` | 9 (`ledger` 6, `stripe` 3) |
| `phase-18-guides` | Phase 18 | `ba84fd9` | none (content; slugs test written) |
| `backlog-workshop-history` | Backlog: Workshop history and background builds | `19ea4f1` | 3 (`build-history`) |
| `backlog-repertoire` | Backlog: repertoire and practice benchmarks | `a1b1e26` | 4 (`repertoire`) |
| `feature/no-ai-mode` | New: a setting that turns AI off | `de95ffb` | none (UI; e2e test written) |
| `feature/admin-services` | New: every outside service in the admin panel | `1d3ebb5` | 2 (`services`) |
| `feature/guided-experience` | New: page tips and a "How it fits together" page (built on `put-together`) | `a11a36e` | 6 (`tour`) |
| `put-together` | All of the above, merged | `a11a36e` | all of the above, rerun on the merge |

### `feature/live-lessons`

- `/live` and `/live/:roomId`: a one-to-one WebRTC video call between signed-in users, with Firestore signaling that reconnects when either side reloads.
- **Music mode** turns off the browser's speech processing and sends 256 kbps stereo Opus.
- **Live transcript** from each browser's speech recognizer. It's saved to Lessons when the lesson ends, or opened in Add a lesson to edit first, and downloads as `.txt` or `.vtt`.
- **Recording** of both people into one video, saved every 4 seconds into a chosen folder (Chrome, Edge) or browser storage, with recovery. The other person sees a recording banner.
- **Follow-up:**
  - TURN relay credentials from the Worker (`GET /free/turn`, Cloudflare Realtime, used when `TURN_KEY_ID`/`TURN_KEY_API_TOKEN` are set);
  - cleanup of old signaling documents;
  - a **shared metronome**: clocks synced over a data channel, and each side plays its own click at the same moment.
- **Deploy:** Firestore rules, hosting rewrites, and the TURN secrets on the Worker. **Details:** `docs/live-lessons.md`.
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
- `GET /free/credits`. The rules are documented in `docs/credits.md`.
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
- **Live practice room:** blocked on the moderation and retention decisions below.

## Decisions needed

Each of these blocks remaining work. A short answer is enough; the branch and file to change are given.

**Product and design**

1. **Header navigation.** `put-together` adds Repertoire, Live, Your audio and Discover, ten links in all. Keep them all, group some under a "More" menu, or move some elsewhere (Live under Lessons, say)? (`apps/web/src/app/App.tsx`)
2. **Product demo on About** (phase 18): a short screen recording, an interactive walkthrough, or a live embedded tool? And which flow should it show?
3. **Instrument and level lists** (phase 14) are placeholders: piano and keys, guitar, bass, voice, strings, winds and brass, drums and percussion; beginner to advanced. Keep them or change them? (`services/community.ts`)
4. **Post ratings** (phase 15): should posts get the tools' 10-point rating, likes only (current), or no public scores?
5. **Trending on Discover** (phase 15): build it now with a simple formula (recent unique views and likes with time decay), or wait for traffic?
6. **Username changes** (phase 15): a cooldown between renames, and how long (30 days?)? Should an old name be held for a while so links don't go to someone else?

**Trust, safety and policy**

7. **Publish-time content check** (phase 14): what to block or flag (offensive titles and descriptions, external links, tools that look broken), and whether to use an AI moderation pass (cost) or a word list.
8. **Completion codes** (phase 14): should a teacher get a code that proves a student finished a shared routine? What should it prove (finished, time spent, a score threshold) and how hard should it be to fake?
9. **Live lesson recordings and transcripts:** how long to keep transcripts in Firestore (forever, 30 days, until the lesson is saved?), and whether recording needs the other person to accept rather than just seeing a banner.
10. **Live practice room** (backlog): build it at all? If so: message retention, who can mute and ban, and whether it needs accounts in good standing.

**Money**

11. **Credit prices and packs** (phase 19): current placeholders are $5 for $2.50 of AI, $10 for $5.50 and $25 for $15 (`CREDIT_PACKS`). Also: do credits expire, and what's the minimum purchase?
12. **Pro and Teacher subscriptions** (from the monetization plan): build subscriptions after credit packs, and at what prices?
13. **Terms for credits:** refunds for unused credit, and what happens to credit when an account is deleted.
14. **Bring-your-own-key and credits together:** when someone has both, which pays first?
15. **Going live with billing:** when to switch `BILLING_LIVE` on; whether to add App Check or other abuse controls first; Stripe Tax or merchant-of-record for sales tax.
16. **Free-tier budget:** `MONTHLY_CAP_USD` drops to $10 after 31 December, roughly a dozen fully used free accounts a month. What should it be?

**Infrastructure**

17. **Group lessons:** worth a media server (Cloudflare Realtime SFU, $0.05/GB after 1,000 GB a month)?
18. **TURN relay:** create a Cloudflare TURN key (free tier 1,000 GB a month) so calls work on strict networks? It needs the two Worker secrets.
19. **Merging:** land everything through `put-together` at once, or phase by phase? And which first? (Suggested: 10, 12, 18, then 11, then the rest.)

## Landing the work

1. Check out `put-together` (or a single branch), and run `npm install` then `npm run check`. Fix type errors and failing tests, and try the new pages with `npm run dev`.
2. Deploy what it needs:
   - Firestore rules: `npx firebase deploy --only firestore:rules --project practice-lab-dev-9d0aa3`;
   - hosting with the app;
   - the D1 migration (17), and Worker secrets for TURN (live lessons) and Stripe (19).
3. Merge into `main`. If you land phase branches one at a time instead, the same seven files conflict in the same easy way: keep both sides, and keep shared closing lines once.
4. Delete the merged branches, and update this page.

Related: [competition and monetization plan](competition-and-monetization.md), which phases 17 and 19 implement.
