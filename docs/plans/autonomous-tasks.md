# Tasks a session can take on its own

Work a Claude session can do from start to finish without the person: no money spent, no changes to the
live database, no deploys or pushes, no keys or sign-ins, and nothing that needs a person to try it on a
phone or listen to it. Each task can be checked with `npm run typecheck`, `npx vitest run`, the Worker tests and
the relevant Playwright files before committing. Drawn up on 3 December 2026 from the docs and the code.

**Before starting one:** claim it in **In flight** in the [session handoff](../session-handoff.md), check that
no other session has the same files, and mark it done here when it's committed. Groups run from least to
most risk. Things that need the person are listed at the end.

## A. Out-of-date docs

1. **Done** (d71abd1). **Proposals still list shipped work as open.** Apple report fixes 1–7 are live but marked Open in
   [UX](../proposals/ux-and-accessibility.md), [workshop](../proposals/workshop-and-ai-generation.md) and
   [planning](../proposals/practice-planning-and-progress.md); grooves, clefs and the drill timer still say
   "not deployed".
2. **Done** (roadmap refresh). **The roadmap's status lines are stale**: "as of 30 November", and phases described as
   "Branch `phase-10-settings`: …" though every branch is merged. Check phase 21's boxes against the code.
3. **Done** (72295da). **[Pending work branches](pending-work-branches.md) describes `put-together` as unmerged.** Mark it as
   history; keep the numbered decisions, which other docs cite.
4. **Done** (8f73ed6). **Code-architecture docs 01, 02 and 06–10** haven't changed since 1 December. Missing since then:
   `app/nav.ts`, the `messages.ts` files and `RichText`, the drill timer and `activity` message,
   `lab.video`/`lab.media`, the Templates page, Plan & billing.

## B. Small app and test fixes

5. **Done** (da4d661). **Routine Play on a phone opens scrolled down**, keeping the Calendar's scroll position.
6. **Done** (5b5d7e7). **One sentence on why a tool wants the microphone**, before the browser asks (Apple fix 8).
7. **Done** (1cd5d30). **The last 14 `window.confirm` calls** (tool page, routines, lessons, community, publish, excerpts,
   admin) move to the app's `useConfirm` dialog.
8. **Done** (06b6cb2). **E2E tests that assume ports 5173/5174** (`sandbox.spec.ts`, `templates.spec.ts`, `feedback.spec.ts`)
   read them from the Playwright config, so the suite runs on spare ports.
9. **Done** (51d540b; Rhythm Reading and Chord Chart Play-Along). **Practice-speed presets** (50, 70, 85, 100 %) in the score-based templates.

## C. SDK-only features (no host, protocol or permission changes)

The survey's suggested first items; see [proposals](../proposals/README.md).

10. **Done** (staff input; not deployed). `<lab-staff-input>`: write notes on a staff, by tap or keyboard, announced to screen readers.
11. **Done** (tab; not deployed; open position only). Guitar and bass tab.
12. **Done** (score display; not deployed). Score display options: hide the bar being played, a one-line layout.
13. **Done** (pitch trace; not deployed). `<lab-pitch-trace>`.
14. **Done** (note highway; not deployed; keyboard only). A falling-note view.
15. **Done** (lanes; not deployed). Timed chord and lyric lanes over media.

## D. New templates

Each with an e2e test and a public practice page, using only what the SDK has
([ideas](../proposals/templates-and-tool-ideas.md#buildable-with-the-sdk-today)). Anything that listens or
plays still needs a person to try it.

**Done, 16–22** (branch `claude/templates-group-d-efdb11`; not merged, pushed or deployed; nobody has played
or listened to them yet): `polyrhythm-trainer`, `functional-ear`, `note-reading-race`, `chord-change-minute`,
`improv-jam-tracks`, `sight-reading-placement`, `spaced-repetition-quiz`, each with a public practice page,
a share image and an e2e test.

16. Polyrhythm trainer. 17. Functional ear trainer. 18. Note-reading race. 19. Chord-change minute.
20. Improv jam tracks in 12 keys. 21. Sight-reading placement test. 22. Spaced-repetition quiz.

## E. Security hardening (code only)

23. **Done** (not deployed). **Pin the `wrangler` version:** 4.170.0, a dev dependency of `apps/worker`;
   `scripts/deploy.mjs` and the Worker scripts run `npx wrangler`.
24. **Done** (not deployed). **A report-only CSP for the app** in `firebase.json`, with the camera allowed
   on `/live`; `apps/web/hosting-csp.test.ts` keeps it in step with `deploy.json` and the inline theme script.
25. **Done.** **Dependency advisories:** no high ones left. Root `overrides` lift `@grpc/grpc-js`, `tar` and `ws`;
   14 moderate remain in `firebase-tools`.

## F. Next SDK, host and docs work (added 3 December, evening)

Each runs in its own worktree and branch; the coordinator merges and ships with the person's OK.

26. **Done** (branch `claude/backing-styles-resume-0f1033`, not deployed; nobody has listened to the new grooves). **Backing styles, the rest** ([timing 2](../proposals/sdk-timing-and-sound.md#2-richer-backing-styles-ireal-pro-band-in-a-box)):
    per-section style changes in `lab.band({ chart })`, gospel and a few more grooves/comping, walking lines
    beyond chord tones; plus meter changes in the tempo map (timing, carried over). SDK only.
27. **Done** (branch `claude/file-export-resume-a21aff`). **Saving and exporting files** ([tool data 1](../proposals/sdk-tool-data-and-host-bridge.md#1-saving-and-exporting-files-9-surveyed-tools)):
    `lab.export({ name, type, data })` with a host confirmation ("Save *Groove 3.mid*?"), `lab.notation.toMidi`,
    and an offline render to WAV. Protocol, SDK and host.
28. **Done** (branch `claude/arch-docs-dec3-11eeda`). **Code-architecture docs for 3 December:** the drill timer's `activity` message, `lab.tuning.set` and the
    tuner strip, group D and F templates, plain sign-in errors, the mobile performance changes (lazy routes,
    App Check and Auth off startup). Docs only.

## G. By concern (added 3 December, late)

Tasks 26 and 27 were restarted from their partial work. Each task below runs in its own worktree.

29. **Done** (branch `claude/file-export-resume-a21aff`). **Spaced repetition on `lab.review`** ([tool data 4](../proposals/sdk-tool-data-and-host-bridge.md#4-spaced-repetition-on-top-of-labreview-an-opening)):
    due dates and Leitner boxes, `lab.result({ correctItems })`. Host plus SDK; after task 27, same session.
30. **Done** (ec388cc). **Markers and named loops** ([media 2](../proposals/sdk-media-and-recording.md#2-markers-and-named-loops-transcribe-amazing-slow-downer-apple-report-bet-3))
    on `lab.media` and `lab.video`, saved with the recording or per video. Host player plus SDK.
31. **Done** (d2f25d2, b154e99; not merged). **SDK element fixes:** `<lab-staff key="G" notes="F4">` should write F natural (it writes a plain F the key
    signature sharpens, and `F#4` gets a redundant sharp); word-by-word highlighting in `<lab-lanes>` lyrics.
32. **Done** (branch `claude/worker-hardening-9b2814`; migration 0011 to apply before its deploy; the lesson tie left open). **TURN and feedback hardening** ([audit](../security/audit-2026-12-01.md)): reserve the relay's daily slot
    and credit in one step, validate the credential before charging, an idempotency key; atomic feedback rate
    limits. Worker only; a migration may be written but not applied.
33. **Done** (branch `claude/page-help-leftovers-ad5663`; the privacy sentence waits for the person's approval). **Page help leftovers:** an admin counter, `data-help-private` on sensitive areas, a privacy policy sentence
    drafted for the person to approve; the architecture docs gain deferred Firestore (`a38dfcc`).

## Not on this list

- **Decisions for the person:** splitting private feedback from GitHub issues, admin roles, the
  account-deletion job, mandatory publishing moderation.
- **The person's accounts and money:** relay secrets, Search Console, benchmarks, live payments, phones.
- **Firestore rules tests** need Java, which isn't installed on the Mac (installing it is a system change).
- **Growth and search** belongs to the exposure research session while it's in flight.
