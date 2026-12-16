> Archived 16 December 2026. The 46 fixes merged at `3d9780da` and went live in `079cd60c`. What is still open is in [the plan](../plans/bug-hunt-2026-12-15.md). After this write-up, A-2 shipped (`4d16e8b0`, live) and K-6 shipped with template polish (`62d008ce`). This file is the finished part, not a task list.

# Bug hunt, 15 December 2026

Status: **the 46 fixes merged at `3d9780da` and went live in `079cd60c`.** Eleven decisions still wait for Bryan ([E25](../human-tasks.md#e25)); A-2 has since shipped. The open list is [the plan](../plans/bug-hunt-2026-12-15.md).

A round over the whole codebase (Bryan, 15 December): bugs first, then security, speed and usability.
Earlier rounds: [6 December](../plans/bug-hunt-2026-12-06.md), [10 December](../history/plans/bug-hunt-2026-12-10.md),
and the broader [professionalization pass 3](../plans/professionalization-pass-3.md), whose findings were skipped here.

## How it was done

- **Baseline** on `main` `a151b96c`: typecheck clean, 2,633 unit tests and 286 Worker tests passing.
- **Twelve reviewers at once, each on Claude Opus 5.5, read-only**, one area each: the Worker; the Firestore
  rules against the app's writes; app data and practice; the tool sandbox boundary; the AI builder; lessons,
  live lessons, profiles, admin and the app shell; SDK importers and notation; the SDK audio engine; the
  templates in two halves; stale names and links after the template merges; and a pattern sweep (leaks,
  unguarded storage and parsing, HTML sinks). Each was told to read both sides of every claim and to skip
  what the earlier rounds recorded. About 85 findings came back: 4 high, about 30 medium.
- **Fixing:** the four high findings were verified and fixed in the main session. Five Opus fixers, each
  with its own files, verified and fixed the small, certain ones. Every fixer's diff was then read in the
  main session; two were changed (a bar limit that would have refused long real pieces, and page help
  dropping a guest's conversation when they sign in).
- **Every fix has a test that fails without it**, except where noted "no test".
- Left alone because other sessions own them: `community/*`, `services/firestore.ts`, `native/*`,
  `ToolFrame.tsx`, `wake-lock.ts`, `sound-recovery.ts`, `clock.ts`, and pass 3's packages B1, C1 and D1.

## Fixed

| # | What was wrong | Where | Ships in |
| --- | --- | --- | --- |
| **A-1** (high, money) | A refund set aside by hand and then refunded in Stripe took the credit twice (from granted credit or another purchase), or filed a false shortfall | `apps/worker/src/app.ts`, `ledger.ts` | Worker |
| **H-1** (high) | A `lab.render.wav` callback that threw left the tool on Tone's finished offline context: no sound until a reload | `packages/sdk/src/render.ts` | sandbox, Worker |
| **D-1** (high, privacy) | Two `lab.takes.record` requests in the same moment left a recorder and the microphone running that nothing could stop, even after the tool closed | `apps/web/src/sandbox/takes.ts` | app |
| **J-1** (high) | Trade Fours: after Stop and Start, "Play the notes" trades were never scored | `templates/trade-fours.html` (v6) | sandbox, Worker |
| J-9 | Trade Fours kept the microphone on after going back to tapping | same | sandbox, Worker |
| A-3 | `POST /free/report-alert` read a body of any size | `apps/worker/src/app.ts` | Worker |
| D-2 | Offering another video replayed the last video's marker commands onto the new video's saved markers | `sandbox/VideoPanel.tsx` | app |
| D-3 | After 1,000 console lines a tool's `lab.result` was dropped, so the routine recap froze | `sandbox/controller.ts` | app |
| D-4 | The SVG export check missed `<s:script>`, `<svg:foreignObject>`, entities and `java&#9;script:` | `packages/protocol/src/export.ts` | app, sandbox |
| E-1 | A request that replaced a running one (most often the automatic fix) showed "Cancelled." and ran hidden; it also forgot the newer build's record | `workshop/useGeneration.ts` | app |
| E-3 | A build that finished after leaving the Workshop was counted as a failed delivery | same | app |
| E-4 | An edit block the model sent twice was applied twice | `packages/generator/src/edits.ts` | app, Worker |
| E-6 | Delivering any build deleted a paused paid build that belonged to another page | `workshop/useGeneration.ts` | app |
| E-8 | Auto's picker was still told a change rewrites the whole file | `packages/generator/src/pick-model.ts` | app, Worker |
| F-1 (privacy) | Page help kept the last account's conversation after sign-out and sent it with the next account's questions | `help/store.ts`, `HelpPanel.tsx` | app |
| F-2 | A missing-chunk reload after a deploy hung up a live lesson | `app/chunk-recovery.ts` | app |
| F-8 | The other person's name in a live lesson's status line reached page help | `live/StatusLine.tsx` | app |
| F-10 | Profile and post pages briefly showed the last profile's tools, posts or comments (no test) | `profiles/*.tsx` | app |
| C-1 | "Sign in to keep your score" deleted the score when the account already had progress for that tool. Now it stays on the device (see decision 2) | `services/move.ts` | app |
| C-4 | A calendar edit saved the whole week as this tab had it, over another tab's or device's changes | `calendar/CalendarPage.tsx`, `app/services.tsx` (types) | app |
| C-7 | Planner: a failed save left "Applying…" for ever; a failed Send lost the typed question (no test) | `calendar/PlannerChat.tsx` | app |
| C-8 | A planner answer arriving after moving to another week put the old week on screen (no test) | `calendar/CalendarPage.tsx` | app |
| C-9 | The small month beside the week showed the plan as it was when the page loaded | same | app |
| L-2 | With site storage blocked the app never started | `services/auth.ts`, `app/services.tsx`, `app/Sidebar.tsx` | app |
| G-1 | A MusicXML file whose last closing tag lost its `>` was read for ever | `excerpts/xml.ts` | app |
| G-2 | A MIDI file with a huge gap between notes made bars until memory ran out (now at most 10,000 bars) | `packages/sdk/src/reading/passage.ts` | sandbox, Worker |
| G-3 | ABC `Z999999999` counted out a billion bars (now at most 400) | `reading/abc.ts` | sandbox, Worker |
| G-5 | A tied chord in MusicXML came back as two attacks | `reading/musicxml.ts` | sandbox, Worker |
| G-6 | `lab.parts`: a mute or solo change more than 30 s after the last took effect at once, not on the downbeat | `packages/sdk/src/parts.ts` | sandbox, Worker |
| G-7 | Text-tab import took seconds on a long run of spaces | `excerpts/text-tab.ts` | app |
| G-8 | `&#x110000;` and a cut-short `.mxl` showed raw JavaScript errors | `excerpts/xml.ts`, `reading/musicxml.ts`, `zip.ts` | app, sandbox, Worker |
| H-6 | A downloaded tool's `lab.memory` could wait for ever on a full disk, and one failed open failed for the whole visit | `packages/sdk/src/standalone-memory.ts` | sandbox, Worker |
| H-8 | `<lab-keyboard>`: lifting one finger let go of every held key; a cancelled touch left its key down | `ui/elements/keyboard.ts` | sandbox, Worker |
| I-1 | Tuner and Drone: "Measure my notes" read every note about 8 cents off after the Tuner was used at A4 ≠ 440 | `templates/chromatic-tuner.html` (v5) | sandbox, Worker |
| I-6 | The Drone left a microphone listener behind each time it was opened | same | sandbox, Worker |
| I-3 | Space never started Play in Polyrhythm Trainer (v6), Groove Pads (v4) and Chord-Change Minute (v8), and did nothing on a focused button | those templates | sandbox, Worker |
| I-5 | Chord Play-Along (v6) named a shape's fretted notes with flats whatever the chord (A♭ in an E chord) | `templates/chord-play-along.html` | sandbox, Worker |
| I-7 | Chord-Change Minute dropped the pair added first, not the one practised longest ago | `templates/chord-change-minute.html` | sandbox, Worker |
| I-8 | Timing Trainer (v5) saved the ramped tempo as the starting tempo | `templates/gap-click-ramp.html` | sandbox, Worker |
| J-2 | Play It as Written (v7): a routine's speed or pass mark between the choices gave 25% speed or a pass mark of 0 | `templates/sight-reading-listen.html` | sandbox, Worker |
| J-5 | Same tool: "Try again" within 0.7 s was cancelled by the replay; changing the tune kept the old one playing (no test) | same | sandbox, Worker |
| J-3 | Loop a Passage (v6): a "speed up from" of 5–20% made Open a recording do nothing | `templates/video-loop-practice.html` | sandbox, Worker |
| J-6 | Routines saved for the retired Speed Trainer opened without speeding up | `library/templates.ts` | app |
| J-8 | Rhythm Reading (v5): the one-take summary said "Bar 0"; a level change wasn't saved (no test) | `templates/rhythm-reading.html` | sandbox, Worker |
| K-1 | Five places still promised a version list; tools keep one version | `packages/protocol/src/guide.ts`, `guides/messages.ts`, `library/ToolCard.tsx`, `library/search-details.ts` | app, Worker |
| K-3 | Standard Metronome (v5) sent people to "Gap Click Ramp" (now the Timing Trainer) | `templates/standard-metronome.html` | sandbox, Worker |
| K-7 | A lesson page tip named the wrong button | `packages/protocol/src/guide.ts` | app, Worker |

**A-1 in detail.** When the automatic card refund fails, `requestRefund` takes the unused paid credit off
the balance under the ref `refund-request:<id>`. The documented next step is for Bryan to refund the
payment in Stripe; the `charge.refunded` webhook then worked out what was owed with `refundedFor(pi)`,
which only counts refs that start with the payment's id, so it took the full amount again. Now the webhook
first puts the set-aside credit back (a positive `refund`, ref `refund-request:matched:<pi>:<cents>`, so it
counts as paid credit) and then takes what is owed under the payment's ref as before. `setAsideMicro(uid)`
is what is still set aside. Disputes are unchanged. No live data was changed; nothing in D1 needs fixing
unless a hand refund has already been made this way (look for a `credit_shortfalls` row or an unexpected
`refund` entry after a `refund-request:` one).

**Not a bug:** F-9 (the admins list can't be wiped after a failed load: Add is disabled until it loads).

## Not fixed: Bryan decides

1. **A-2. Paid builds that pause for credits are never charged or counted.** Since decision K (10 December)
   a `credits_short` pause doesn't count toward the three uncharged requests a day. An account that keeps
   $1–$2 of credit can start paid builds that pause, each costing the paid key up to about $0.50–1.00 and
   the account nothing, with no cap (`app.ts` holds, `ledger.ts` `unchargedToday`). Suggested: charge a
   paused run what it cost (the account holds that credit), or count pauses unless a top-up follows.
2. **C-1. Whose score wins after "Sign in to keep your score"** when the account already has progress for
   that tool: today the account's older one shows and the new one waits on the device. Suggested: the new
   score wins on this one path.
3. **I-2. Tuner and Drone says "The A4 reference is shared"; it isn't.** Each mode saves its own. Share it,
   or change the sentence.
4. **I-4. Ear Trainer review items clash across modes** ("Major" is a chord and a scale; "Phrygian" and
   "Mixolydian" are scales and progressions), so a miss in one mode brings back something else in another.
   Suggested: suffix new misses (" chord", " scale", " progression") and read both for a while.
5. **G-4. Both MusicXML readers ignore `<transpose>`**, so a B♭ or E♭ part is played and matched at written
   pitch. Rated likely, not certain; ties in with pass 3's T-11.
6. **C-5. Routine drill time has none of free play's guards** (hidden tab, sound gap, 3-hour cap), and it
   feeds the session, analytics and the recap a student sends a teacher.
7. **B-2, B-3. Public profile rules (the `profiles` flag is off, the rules are live).** Reserved usernames
   are checked only in the app; a rename needn't release the old name; delete-and-recreate skips the 30-day
   wait; profiles, posts and likes have no type checks, so one bad document could pin itself to the top of
   Discover and break the page for everyone. Fix before profiles are switched on.
8. **F-5. Signing out or deleting the account leaves that account's Firestore data in the browser's
   offline cache.** The fix is in the Firestore setup, which the Community session owns now.
9. **F-4. Deleting a post says "Its comments go too"; they stay**, with likes, and nobody can clean them up
   afterwards. Replies to a deleted comment come back as top-level comments.
10. **I-9, J-7. Saved data from retired tools isn't carried over** (Chord Voicing Lab's progression,
    Pitch Match's best, three tools merged into Loop a Passage).
11. **K-2. Old practice addresses show "Not found" in the iPhone app**, because the redirects exist only in
    Hosting and the app claims those links. Needs an alias map in the web router; rated likely.
12. **E-2. A finished build whose save fails is thrown away**, though it was paid for.

## Not fixed: smaller, unassigned

- **Worker:** A-4 (six accounts can use up the day's 30 report alerts), A-5 (every request re-parses all
  templates and rebuilds the site guide), A-6 (`relay7d` can only see two days; not shown anywhere).
- **Rules and reads:** B-1 (Practice, Calendar, every routine start and the planner read the whole session
  history; worse since free play saves a session per sitting; the fix is in `services/firestore.ts`),
  B-4 (Recent posts lacks its composite index), B-5 (bans don't reach posts, comments, likes, profiles),
  B-6 (a publisher can rate their own tool by a direct write), B-7, B-8 (username pattern differs between
  app and rules), B-9 (unbounded recaps).
- **App data:** C-2 (a signed-in progress save is dropped when localStorage is full; check against pass 3's
  C1), C-3 (a single-drill share and the whole-routine share overwrite each other), C-6 (export includes
  settings, import never restores them), C-10 (an older guest copy of a free-play sitting overwrites the
  account's newer one); `memory.ts` calls `storage.persist()` on every use; the routine minutes box clamps
  on every keystroke.
- **Sandbox:** D-5 / L-1 (a second audio file chosen while the first decodes shows the first one's
  waveform, loops and takes), D-6 (commands before a file's metadata loads use a duration of 0), D-7 (no
  limit on transcriptions in flight), D-8 (a tool with `video` can erase or push out saved markers).
- **AI builder:** E-5 (an edits reply that ended for a reason other than length is applied as finished;
  unsure), E-7 (a change finishing while the Workshop shows another tool skips Keep or Undo), E-9 (an
  unreadable brief's usage is missing from the build's cost).
- **Live lessons and posts:** F-3 (a recording that doesn't start still tells the other person "X is
  recording"), F-6 (losing the race for the guest seat shows a raw permission error), F-7 (post and comment
  write failures are silent; the comment form shows on drafts, where the rules refuse it).
- **SDK audio (all rated likely, none heard):** H-2 (Play within 2.5 s of Stop undoes the fade, then
  clicks), H-3 (an instrument drone moved up reads into its sample's release tail), H-4 (`lab.band` plays
  the rest of a bar at the old tempo after a mid-bar change), H-5 (a dead note on an effects bus skips its
  filter), H-7 (the tuner can flash a tritone on a note's first two frames), H-9 (count-in plays before a
  bad request is refused; near pass 3's D1). Also the exact cause of pass 3's E-12: `samples.ts` `load()`
  keeps a resolved `false`, so a failed manifest is never asked for again.
- **Templates:** J-4 (Play It as Written: changing Timing or Speed during a take breaks it), J-10
  (`lab.openTool` and `lab.canOpenTool` aren't in `REFERENCE.md`).
- **Wording:** K-4 (a lesson plan item naming a removed template shows its raw id and a dead link), K-5
  (search text still lists a practice timer and scale degrees), K-6 (`templates/README.md`, which goes into
  every build prompt, cites the removed Sight-Reading Placement).

## Checked and found nothing

- **Worker:** every route's auth and limits (table in the reviewer's notes), SQL (no user text in
  strings), email HTML, CORS, the docs file route, completion codes, reward awards.
- **Rules:** private data under `users/{uid}` matches every writer, free-play sessions included; no rule
  lets a stranger read or change another person's private data.
- **Sandbox:** every `message` listener checks its source and origin; `openableLink`; `lab.memory` scoping
  and limits; file export gating; the frame's isolation and CSP.
- **App:** every reader of sessions uses `routineSessions()`; week and daylight-saving maths; live lesson
  room ids, signalling and teardown; admin gating; user-supplied links; listeners, timers, observers,
  object URLs, microphone streams and `JSON.parse` across the app, sandbox, SDK and Worker.
- **AI builder:** how edits are applied, cut-off whole files, regexes over model output, where the
  OpenRouter key goes, what prompt text can reach.
- **Templates:** key signature tables, chord readings, both two-mode wrappers' teardown, metronome and
  trainer maths, the Theory Calculator, Tab Riff's mapping, redirects for every retired id and slug.

## Not looked at

The Looper's overdub logic; `match.ts`, `tracker.ts`, `music/arrange.ts`, `charts.ts`, `harmony-rules.ts`;
alphaTab's own parsing of Guitar Pro files; `guides/`, `ui/`, most admin sections; `history/`, the agenda
and today views; `sound-catalog.ts`, `youtube.ts`, the score, tab, staff-input and fretboard elements;
`apps/mobile`. Nothing was listened to: the audio findings come from reading the code.

## Test results (on `main` `a151b96c` plus this branch)

- `npm run typecheck` and `npm run lint`: clean.
- `npx vitest run`: 305 files, 2,681 passed, 39 skipped (baseline 2,633).
- Worker `npx vitest run`: 22 files, 288 passed (baseline 286).
- Playwright, headless and muted, on spare ports: `friction-timing`, `resume`, `ux-batch-2`: 24 passed.
  The Trade Fours case fails on the old template. The full browser suite was **not** run (the Mac was
  under load from other sessions); the orchestrator's review runs it.
