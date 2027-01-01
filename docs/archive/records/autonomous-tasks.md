# Tasks a session can take on its own

> **Record, filed 5 December 2026.** All 33 tasks below are merged. This is not the open list. Current work is in the [session handoff](../../../HANDOFF.md).

Work a Claude session can do from start to finish without the person: no money spent, no changes to the
live database, no deploys or pushes, no keys or sign-ins, and nothing that needs a person to try it on a
phone or listen to it. Each task can be checked with `npm run typecheck`, `npx vitest run`, the Worker tests and
the relevant Playwright files before committing. Drawn up on 3 December 2026 from the docs and the code.

**All 33 tasks are implemented and merged into `main`** (status checked 4 December). What's left is under
[still open](#still-open-after-the-33-tasks) and [not on this list](#not-on-this-list), and those leftovers are also on the session handoff's open list or in the plans.

**Before starting one:** claim it in **In flight** in the [session handoff](../../../HANDOFF.md), check that
no other session has the same files, and mark it done here when it's committed. Record merging and
deploying separately, when they happen. Groups run from least to most risk. Things that need the person
are listed at the end.

## Where each task stands

Four different things, kept apart:

- **Implemented:** committed (the hashes below).
- **Merged:** an ancestor of local `main`.
- **Deployed:** the first release in the [handoff log](../../log/archive-to-2026-12-16.md) whose commit contains it
  (checked with `git merge-base --is-ancestor`). A task can be deployed without anyone having tried it.
- **Unverified:** what nobody has checked yet, as far as the log records.

| Release (3 December) | Parts the log says were deployed                 | Tasks first released in it                         |
| -------------------- | ------------------------------------------------ | -------------------------------------------------- |
| `d7b9909`            | site, Worker                                     | 5, 6, 7, 9                                         |
| `81e8de8`            | site, sandbox, Worker                            | 10, 11, 12, 13                                     |
| `f63e6ab`            | Worker, sandbox, site                            | 14, 15                                             |
| `46fd41e`            | site, sandbox                                    | 16–22, 24 (23 and 25 are tooling and dependencies) |
| `a2f6250`            | Worker (with D1 migration `0011`), sandbox, site | 26, 30, 31, 32, 33                                 |
| `7196b9b`            | Worker, sandbox, site                            | 27, 29                                             |
| `f82dc53`            | site, Worker (not one of these tasks)            | —                                                  |

Tasks 1–4 and 28 are docs, and 8 is test-only, so a release doesn't apply to them. On 4 December at 18:03 UTC
the live site's `/deploy-meta.json` read `8959ba7`, which contains all 33. The sandbox was redeployed from
that commit. The Worker release recorded with the earlier site deploy `b0f26df` is `6d333b70`; the Worker
was not redeployed with `8959ba7` because its code had not changed. GitHub `origin/main` includes `8959ba7`.

## A. Out-of-date docs

1. **Done** (`d71abd1`; merged). **Proposals still list shipped work as open.** Apple report fixes 1–7 are live but marked Open in
   [UX](../../proposals/website-and-phone/ux-and-accessibility.md), [workshop](../../proposals/ai-and-money/workshop-and-ai-generation.md) and
   [planning](../../proposals/practice-and-lessons/practice-planning-and-progress.md); grooves, clefs and the drill timer still say
   "not deployed".
2. **Done** (`3c8f06b`; merged). **The roadmap's status lines are stale**: "as of 30 November", and phases described as
   "Branch `phase-10-settings`: …" though every branch is merged. Check phase 21's boxes against the code.
3. **Done** (`72295da`; merged). **[Pending work branches](pending-work-branches.md) describes `put-together` as unmerged.** Mark it as
   history; keep the numbered decisions, which other docs cite.
4. **Done** (`8f73ed6`; merged). **Code-architecture docs 01, 02 and 06–10** haven't changed since 1 December. Missing since then:
   `app/nav.ts`, the `messages.ts` files and `RichText`, the drill timer and `activity` message,
   `lab.video`/`lab.media`, the Templates page, Plan & billing.

## B. Small app and test fixes

5. **Done** (`da4d661`; merged; deployed in `d7b9909`; not tried on a real phone). **Routine Play on a phone opens scrolled down**, keeping the Calendar's scroll position.
6. **Done** (`5b5d7e7`; merged; deployed in `d7b9909`). **One sentence on why a tool wants the microphone**, before the browser asks (Apple fix 8).
7. **Done** (`1cd5d30`; merged; deployed in `d7b9909`; the post, live-recording and admin dialogs are unverified). **The last 14 `window.confirm` calls** (tool page, routines, lessons, community, publish, excerpts,
   admin) move to the app's `useConfirm` dialog.
8. **Done** (`06b6cb2`; merged; tests only). **E2E tests that assume ports 5173/5174** (`sandbox.spec.ts`, `templates.spec.ts`, `feedback.spec.ts`)
   read them from the Playwright config, so the suite runs on spare ports.
9. **Done** (`51d540b`, `269425a`; Rhythm Reading and Chord Chart Play-Along; merged; deployed in `d7b9909`; nobody has played at half speed by ear). **Practice-speed presets** (50, 70, 85, 100 %) in the score-based templates.

## C. SDK-only features (no host, protocol or permission changes)

The survey's suggested first items; see [proposals](../../proposals/README.md).

10. **Done** (`baa4687`; merged; deployed in `81e8de8`; VoiceOver and touch on a real phone unverified). `<lab-staff-input>`: write notes on a staff, by tap or keyboard, announced to screen readers.
11. **Done** (`11f5552`; merged; deployed in `81e8de8`; open position only). Guitar and bass tab.
12. **Done** (`1df7710`; merged; deployed in `81e8de8`). Score display options: hide the bar being played, a one-line layout.
13. **Done** (`e4db215`; merged; deployed in `81e8de8`; the live trace with a real voice is unverified). `<lab-pitch-trace>`.
14. **Done** (`98d5630`; merged; deployed in `f63e6ab`; keyboard only). A falling-note view.
15. **Done** (`815636c`; merged; deployed in `f63e6ab`). Timed chord and lyric lanes over media.

## D. New templates

Each with an e2e test and a public practice page, using only what the SDK has
([ideas](../../proposals/tools/templates-and-tool-ideas.md#buildable-with-the-sdk-today)). Anything that listens or
plays still needs a person to try it.

**Done, 16–22** (`c42ea45`; merged in `e3edeed`; deployed to the site and sandbox in `46fd41e`, where the
seven pages and share images returned 200; nobody has played or listened to them): `polyrhythm-trainer`, `functional-ear`, `note-reading-race`, `chord-change-minute`,
`improv-jam-tracks`, `sight-reading-placement`, `spaced-repetition-quiz`, each with a public practice page,
a share image and an e2e test.

16. Polyrhythm trainer. 17. Functional ear trainer. 18. Note-reading race. 19. Chord-change minute.
17. Improv jam tracks in 12 keys. 21. Sight-reading placement test. 22. Spaced-repetition quiz.

## E. Security hardening (code only)

23. **Done** (`39605fc`; merged; tooling, so nothing to release). **Pin the `wrangler` version:** 4.170.0, a dev dependency of `apps/worker`;
    `scripts/deploy.mjs` and the Worker scripts run `npx wrangler`.
24. **Done** (`39605fc`; merged; deployed with the site in `46fd41e`; still report-only). **A report-only CSP for the app** in `firebase.json`, with the camera allowed
    on `/live`; `apps/web/hosting-csp.test.ts` keeps it in step with `deploy.json` and the inline theme script.
25. **Done** (`39605fc`; merged). **Dependency advisories:** no high ones left. Root `overrides` lift `@grpc/grpc-js`, `tar` and `ws`;
    14 moderate remain in `firebase-tools`.

## F. Next SDK, host and docs work (added 3 December, evening)

Each ran in its own worktree and branch; the coordinator merged and shipped with the person's OK.

26. **Done** (`5fc03fa`; merged in `fb57bea`; deployed in `a2f6250`; nobody has listened to the new grooves, comping or bass). **Backing styles, the rest** ([timing 2](../../proposals/sdk/sdk-timing-and-sound.md#2-richer-backing-styles-ireal-pro-band-in-a-box)):
    per-section style changes in `lab.band({ chart })`, gospel and a few more grooves/comping, walking lines
    beyond chord tones; plus meter changes in the tempo map (timing, carried over). SDK only.
27. **Done** (`1400052`; merged in `7196b9b`; deployed in `7196b9b`; saving on a real phone and in Firefox unverified; no PDF or printing). **Saving and exporting files** ([tool data 1](../../proposals/sdk/sdk-tool-data-and-host-bridge.md#1-saving-and-exporting-files-9-surveyed-tools)):
    `lab.export({ name, type, data })` with a host confirmation ("Save _Groove 3.mid_?"), `lab.notation.toMidi`,
    and an offline render to WAV. Protocol, SDK and host.
28. **Done** (`231249c`; merged in `d71af5b`; docs only). **Code-architecture docs for 3 December:** the drill timer's `activity` message, `lab.tuning.set` and the
    tuner strip, group D and F templates, plain sign-in errors, the mobile performance changes (lazy routes,
    App Check and Auth off startup). Docs only.

## G. By concern (added 3 December, late)

Tasks 26 and 27 were restarted from their partial work. Each task below ran in its own worktree.

29. **Done** (`0aef79f`; merged in `7196b9b`; deployed in `7196b9b`). **Spaced repetition on `lab.review`** ([tool data 4](../../proposals/sdk/sdk-tool-data-and-host-bridge.md#4-spaced-repetition-on-top-of-labreview-an-opening)):
    due dates and Leitner boxes, `lab.result({ correctItems })`. Host plus SDK; after task 27, same session.
30. **Done** (`ec388cc`; merged in `f178bbe`; deployed in `a2f6250`; real video embeds and phones unverified). **Markers and named loops** ([media 2](../../proposals/sdk/sdk-media-and-recording.md#2-markers-and-named-loops-transcribe-amazing-slow-downer-apple-report-bet-3))
    on `lab.media` and `lab.video`, saved with the recording or per video. Host player plus SDK.
31. **Done** (`d2f25d2`, `b154e99`; merged in `0eb75de`; deployed in `a2f6250`; VoiceOver and a real song with timed words unverified). **SDK element fixes:** `<lab-staff key="G" notes="F4">` should write F natural (it writes a plain F the key
    signature sharpens, and `F#4` gets a redundant sharp); word-by-word highlighting in `<lab-lanes>` lyrics.
32. **Done** (`1de93f1`; merged in `1827f24`; deployed in `a2f6250` after migration `0011`; no relay call has been checked against real Cloudflare TURN; the lesson tie is still open). **TURN and feedback hardening** ([audit](../../security/audit-2026-12-01.md)): reserve the relay's daily slot
    and credit in one step, validate the credential before charging, an idempotency key; atomic feedback rate
    limits. Worker only; a migration may be written but not applied.
33. **Done** (`50ee760`; merged in `83ead6a`; deployed in `a2f6250`; page help stays behind its `help` flag and the privacy sentence waits for the person's approval; the admin table is unverified in a browser). **Page help leftovers:** an admin counter, `data-help-private` on sensitive areas, a privacy policy sentence
    drafted for the person to approve; the architecture docs gain deferred Firestore (`a38dfcc`).

## Still open after the 33 tasks

Done doesn't mean the whole proposal is finished. What the tasks left behind:

- **Staff input** (10): the key-signature mode is done (4 December, local). **Tab** (11): `<lab-tab>`
  now takes string and fret and draws tab without the staff (4 December, local); bends, slides and
  hammer-ons remain. **Falling notes** (14): fretboard strings.
  See [notation](../../proposals/sdk/sdk-notation-and-scores.md).
- **Backing styles** (26): guitar-style comping voicings, fills and endings, more styles.
- **Export** (27): PDF and printing.
- **CSP** (24): watch the live console for reports, then enforce it.
- **Advisories** (25): 14 moderate ones remain in `firebase-tools` (checked 4 December), a dev tool;
  the production dependencies have none. Clearing them needs firebase-tools 13, a major downgrade.
- **Markers** (30): carry them into the saved audio library once it exists.
- **TURN** (32): tie issuance to an active lesson.
- **Page help** (33): the person's approval of the privacy sentence, a staff trial on the live site, the
  cost per question, then the flag. See the [page help plan](../../plans/product/page-help-chat.md).
- **By hand:** everything marked unverified above, especially anything that listens or plays.

## Not on this list

- **Decisions for the person:** splitting private feedback from GitHub issues, admin roles, the
  account-deletion job, mandatory publishing moderation.
- **The person's accounts and money:** relay secrets, Search Console, benchmarks, live payments, phones.
- **Firestore rules tests** need Java, which isn't installed on the Mac (installing it is a system change).
- **Growth and search:** the research is done ([exposure plan](../plans/reaching-musicians/exposure-plan.md)); submissions, ads and
  outreach need the person's approval and accounts.
