> Archived 11 December 2026. What is still open is in [the plan](../plans/bug-hunt-2026-12-06.md). This file is the finished part, not a task list.

# Bug hunt, 6 December 2026

A careful bug hunt across the app, sandbox and SDK, Worker and Firestore rules (Bryan: "search for bugs. Only
fix bugs that you have very high confidence are genuine"). Session: Bryan / Mac, desktop app (Claude, bug
hunt), branch `claude/bug-hunt-832d26`. Only bugs with a clear repro, a clear cause and a small, obviously right
fix were fixed, each with a test that fails before and passes after. Everything else is written up below.

Status: **done**; the fixes are merged into `main`. C, D, E, H, I, J, O and T were fixed afterwards (third pass,
below). A and B were fixed on 7 December; F, G, K and L shipped after the fourth pass. The other
"Not fixed" items are open for Bryan to decide.
Probe tests for the not-fixed items were copied to the orchestrator's shared notes folder (`bug-hunt/`); they're
not in the repo.

## Fixed

| #   | Bug                                                                                                            | Commit    | Ships in |
| --- | -------------------------------------------------------------------------------------------------------------- | --------- | -------- |
| 1   | A paid build without enough credit said "busy" while a page help question ran                                  | `cdd1114` | Worker   |
| 2   | Text tab with `E` on top and bottom strings, systems written without a blank line, read as one 5-string system | `bc8572a` | app      |

**1. "Busy" instead of "not enough credit" (`apps/worker/src/ledger.ts`, `hold`).**

- Repro: an account with 0.5M credit and an open page help hold (`help:…`) asks for a paid build that needs 1M.
  It gets `{ ok: false, reason: "busy" }` (429, "Another paid request of yours is still running") instead of
  `insufficient` (402).
- Cause: the insert that places an exclusive hold ignores open `turn:` and `help:` holds, but the follow-up query
  that picks the refusal reason ignored only `turn:`.
- Fix: the follow-up ignores both, like the insert. Only the reason changes; no credit is held or charged differently.
- Test: `ledger.test.ts` "says a paid request lacks credit, not that one is running, when only a page help
  question is open" (failed before: `busy`; also checks a fitting build still goes through and a second is busy).

**2. Text tab systems cut at the low E (`apps/web/src/excerpts/text-tab.ts`).**

- Repro: paste two or three copies of a 6-line `E|… B|… G|… D|… A|… E|…` system with no blank line between.
  The result was 1 measure, 5 strings (tuning `[21,26,31,35,40]`); every real system after it was dropped as
  "a passage for another instrument". With lowercase `e` on top it worked.
- Cause: runs longer than 8 lines were split "where the top label comes round again"; the low `E` matched the top `E`.
- Fix: when every line is labelled and the labels repeat whole with a period of 4–8 lines, split by that period;
  otherwise the old rule, unchanged.
- Test: `text-tab.test.ts` "joins systems with no blank line between when the top and bottom strings are both
  labelled E" (failed before: 1 measure instead of 3).

## Stale or flaky tests fixed (no product change)

The e2e leads turned out to be test problems, each reproduced and explained:

- **Calendar ×4** (`calendar.spec.ts`), all from running on a **Sunday** (they pass on other days; checked with a
  faked clock on Saturday, Sunday, Monday, Thursday and 28 December):
  - "Next week" also matched the tray's "plan next week" link, which shows on the week's last two days → `exact: true`.
  - "planned, moved, removed": on a Sunday every other day of the week is past, so the move menu rightly offers
    nowhere; the test now removes the routine instead on Sundays.
  - Drags: the tray and Sunday's card are more than a window apart, so the helper's drop point was below the
    720px window and nothing dropped. The helper now aims inside the visible part of the target.
  - Month drag: see "Month grid hides Sunday" below; the helper scrolls the target's column into view.
- **generate** "changing a template saves your own copy": AI Options became a popover that covers "Change this
  tool"; the test now closes it with Escape first.
- **Flashcards** (`friction-reading.spec.ts:177`), **phone tall tool** (`mobile.spec.ts:48`) and **Keyboard Note
  Finder** (`templates.spec.ts:87`): the first click into the tool was lost while the frame resized (the known
  "clicking in a tool right after it redraws" gotcha). When the tall-tool test failed, Advanced was simply never
  opened; when open, the frame grew correctly. Tests now retry or press Enter.
- `models.spec.ts` and `public.spec.ts` "Sign in to post" pass from the main checkout (they need `.env.local`).
- `media.spec.ts` lanes passed 8 of 8 in the worktree; it failed once in the main checkout, which holds the
  iPhone review's uncommitted SDK and CSS changes. Not investigated further.

## Not fixed

Ordered by severity. Confidence is that the bug is real.

### Payments and credits (A and B fixed 7 December, see below)

**Fixed** on branch `claude/refund-fix-3050b4`, commit `52ec712` (Worker). The fix shipped on 7 December. A uses Bryan's rule of 7 December, **paid credit is spent first**; the rule and a worked example are in
[credits.md](../features/credits.md). Tests: `app.test.ts` "refunds pay back only purchased credit; paid credit is
spent first (bug hunt A, B)" (6 of its 8 failed before the fix) and `ledger.test.ts` "paid credit is spent first".

**A. Granted (reward) credit can be refunded as cash.** ✅ **Fixed** (`52ec712`): refunds are capped at the paid credit left (`CreditLedger.refundableMicro`), in `refundToCards` and `requestRefund`. High confidence; reproduced in a Worker test.

- `apps/worker/src/app.ts` `refundToCards` (~467–515) and `ledger.requestRefund`.
- A user buys the $5 pack (2.5M), staff award 2.5M, the user spends 2.5M, then asks for a refund: Stripe refunds
  500 cents. `docs/features/credits.md` says granted credit isn't money and isn't refunded.
- Cause: the refundable amount per purchase is `min(available balance, purchased − already refunded)`, and the
  available balance includes grants. Spending is never attributed to purchases vs grants.
- Suggested fix: cap refunds at purchased − refunded − spent (spend paid credit first), or record which credit is
  spent first. A product decision (which credit goes first), so Bryan's call.

**B. A won dispute leaves the restored credit outside refund accounting.** ✅ **Fixed** (`52ec712`): the restore is a positive `refund` under `pi_…:dispute-won`; `refundedFor` also counts an older adjustment. High confidence; reproduced.

- `charge.dispute.closed` (status `won`, ~`app.ts:1128`) restores credit as an `adjustment` with ref
  `pi_…:dispute-won`, but `CreditLedger.refundedFor` sums only `refund` entries under `pi_…:` and so still counts
  the dispute's `refund` entry.
- Effects: a later full refund from the Stripe dashboard (`charge.refunded`) takes nothing back (the user keeps
  2.5M and gets $5); an in-app refund request gets 400 "no paid credit" for credit they paid for.
- Suggested fix: write the restore as a positive `refund` entry under the `pi_…:` prefix, as the `:undo` entries
  do. Rare (needs a won dispute), but it is money.

### App

**C. Moving guest data into an account overwrites the account's calendar weeks.** High confidence (vitest repro
by the hunt; code read).

- `LibraryPage.tsx:79` → `moveRecords` (`services/records.ts:73`). Calendar weeks have fixed ids
  (`2026-W49`), and `moveRecords` saves each device record with a full overwrite. Playlists and videos skip ids
  the account already has; routines/sessions/excerpts have random ids. A week planned on another device is lost.
- Also (medium, from reading): the Move offer counts only tools, lessons, routines, videos and playlists, so a
  guest with only sessions, weeks or excerpts is never offered the move.
- Suggested fix: merge a device week into an existing account week day by day (keep both days' slots), or skip
  existing weeks. Which one is a design call.

**D. Month grid hides Sunday at desktop width.** High confidence (measured), layout.

- At 1280px with the planner beside it, the month grid (720px) sits in a 650px `month-scroll` box, so the Sunday
  column is cut off until you scroll sideways, and a drag to a Sunday cell drops outside the grid.
- Not fixed: it's CSS in `CalendarPage.module.css`, which the iPhone review is changing.

**E. UTF-16 MusicXML files are rejected.** High confidence it fails; medium on how often people meet it.

- `excerpts/musicxml.ts:315` (`readScoreText`) and `excerpts/read-score.ts:29` decode with a plain UTF-8
  `TextDecoder`. A UTF-16LE file with a BOM fails "This isn't valid XML".
- Suggested fix: sniff the BOM (`FF FE` / `FE FF`) and decode with `utf-16le`/`utf-16be`. A small change, but it
  adds support for a format rather than fixing a regression, so left for Bryan.

**F. Live lesson auto-save can be skipped** ✅ **Fixed** in the fourth pass (`shouldAutoSave` waits for a running save). (low confidence, not reproduced): `live/LiveRoomPage.tsx:202-206` sets
`autoSaved` before `save(false)`, which returns early while a "Save with AI" runs; if that AI save then fails, the
transcript is never auto-saved.

**G. Resuming an interrupted tool move can leave the wrong version current** ✅ **Fixed** in the fourth pass (reproduced: a move stopped before selecting the guest's version). (low confidence, not reproduced):
`services/move.ts:36`.

### SDK (ships to the sandbox and Worker)

**H. A practice speed change can permanently change the written tempo.** High confidence; reproduced.

- `packages/sdk/src/clock.ts:181` (`speed` setter), also `get bpm` (164) and `scheduleRange` (127).
- `clock.bpm = 300; clock.speed = 2; clock.speed = 1` → `bpm` is 200. `bpm = 60; speed = 0.25` → reads 80.
- Cause: the written tempo isn't stored; it's derived as played ÷ speed, and the played tempo is clamped to 20–400.
- Not fixed: storing the written tempo separately touches the tempo map and range plans, which also derive from
  the played value. Not a small change.

**I. With swing on, beat and bar callbacks are skipped in x/8 meters.** High confidence (repro models Tone's swing
formula from `node_modules/tone/.../Transport.js`; not run with real audio).

- `clock.ts:99` `infoAt` turns the swung time back into ticks, so an off-quarter eighth beat (tick 96) reads as
  ~128 and `positionAt` says it isn't a beat. In 6/8, 3/8 or 12/8 with `lab.clock.swing > 0`, `onBeat` misses every
  other beat; in 3/8 odd bars lose their downbeat.
- Suggested fix: compute the position from the scheduled tick (snap to the subscription's step), not the swung time.

**J. `scaleNotes`, `chordNotes` and `keyboard` spell sharp keys with flats.** High confidence; reproduced.

- `theory.ts:29,37`, `sound.ts:111` (`voiceChord`), `voicings.ts:61`. `scaleNotes("A major", 3)` gives
  `… Db4 … Gb4 Ab4`; `chordNotes("A", 3)` gives `A3 Db4 E4`. `Note.fromMidi` always uses flats.
- Not fixed: changing returned names can change how existing templates (and AI-built tools) compare or display
  notes. Needs a check of every caller first.

**K. `lab.takes` count-in ignores practice speed and x/8 meters** ✅ **Fixed** in the fourth pass (clicks at the played tempo in the meter's beats; the written tempo is kept with the take). (medium-high, read not run):
`packages/sdk/src/index.ts:243` passes the written `clock.bpm`; the looper (line 257) passes
`bpm × speed × unit/4`. Not fixed: `index.ts` has the iPhone review's uncommitted edits, and the take also stores
that `bpm`, so the fix needs two values.

**L. `countInBeats(NaN)` returns NaN** ✅ **Fixed** in the fourth pass. (low): `count-in.ts:4`; only a bad `countIn` value reaches it, and the host
schema then rejects the request.

### Worth knowing (not bugs)

- `POST /free/moderate` has no per-user rate limit; each call costs about $0.001 of the shared free budget.
- Load flakes under 3 workers: rhythm reading at practice speed, one-take mode, metric modulation, and the tall
  Workshop preview passed when re-run alone.

## Second pass (same day)

Each was reproduced with a probe test or is plain from the code (re-read by the lead session).

**Fixed afterwards** (Bryan: "Deploy when done"), each with a test that fails before and passes after:

| #          | Fix                                                                                                                                                                                | Commit    |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| P          | Times round to tenths first: 59.96 s reads `1:00.0`                                                                                                                                | `b3a532f` |
| Q, R       | Routine player: Save and finish works when the routine was deleted; a skipped last drill is in the pick-up note                                                                    | `49b75c1` |
| U, V, W, X | G#m/D#m/A#m key fifths; `pattern.slice` trims durations; 6/9 isn't a slash chord (`chord-symbol.ts` `splitSlash`, used everywhere a symbol was split on "/"); `pickNew` can't loop | `54bc8e0` |
| Z          | **Audio played on for up to a bar after Stop or Reset** (Bryan's report)                                                                                                           | `b017262` |

**Z. Stop didn't silence sound already on its way.** `lab.clock.stop()` only stopped the transport. Sounds go
straight onto the instruments with a future time (Tone's 0.1 s look-ahead; `lab.band` queues a whole bar per
downbeat, `lab.sound.sequence` a whole phrase), and once handed to Web Audio they can't be cancelled; release
tails (pad 2 s) and delay/reverb echoes rang on too. Fix: `lab.sound.cancelScheduled()`, called by the clock's
stop and pause. Sounds more than 0.15 s ahead are handed to Web Audio only ~0.1 s before they're due
(`cancelable.ts`), so Stop drops them; everything except drones plays through a music bus that Stop fades out in
30 ms and that opens again with the next sound (or after 2.5 s). `stopAll()` does the same and stops drones.
Test: `tests/e2e/stop-silence.spec.ts` listens to the real output of Chord Play-Along: after Stop the old code
still peaked at 0.32; now under 0.002. Not covered: replay buttons that call `lab.sound.sequence` without the
clock (ear trainers) still can't be cut short unless the tool calls `stopAll()`.

T was fixed later, in the third pass (triplets are written as ABC tuplets).

The rest of this section is still open, except O and T (fixed in the third pass).

### Worker: the paid-AI stop check (`apps/worker/src/upstream.ts`), money-adjacent

**M. With `OPENROUTER_MANAGEMENT_KEY` set, the paid key's own $300 limit is never checked.** High confidence.

- `upstream.ts:38-46`: `/key` is read only when the account read gave nothing. Account at $400 left and the paid
  key at $1 left → `ok`, so `app.ts:655` never stops paid AI; requests fail at OpenRouter instead.
- Fix: always read `/key` and take the smaller of the two. (Whether the management key is set live wasn't checked.)

**N. A non-JSON `/credits` answer skips the `/key` fallback.** High confidence.

- `upstream.ts:40` parses the body before checking `response.ok`; an HTML error page throws, the one try/catch skips
  `/key`, and `unknown` (no stop) is cached for 60 s. Fix: check `ok` first, or a try/catch per fetch.

**O. Any query string bypasses the community image cache** (low): `community-image.ts:44` keys the cache on the full
URL. Costs Firestore reads only. Fix: key on origin + pathname.

### App

**P. Times show "0:60.0".** High; probe. `services/takes.ts:119` `formatTime(59.96)` → `0:60.0`. Seen on /audio and the
takes list. Fix: round to tenths before splitting minutes and seconds.

**Q. "Save and finish" sticks when the routine was deleted mid-practice.** High; probe. `practice/PlayRoutinePage.tsx:186-197`:
the session saves, then `routines.patch` throws "no longer available", `save()` has no catch, the button stays
disabled and the page never moves on. Fix: try/finally, and don't let the `lastPracticedAt` patch fail the save.

**R. Skipping the last drill leaves it out of "Where to pick up".** High (code). `PlayRoutinePage.tsx:165-174`: `finish()`
reads the skipped set before React applies the update (only when the drill ran ≥ 1 s). The recap list is right.

**S. Some YouTube links are refused** (low; product call): `packages/protocol/src/youtube.ts` rejects links without
`https://`, `http://`, `music.youtube.com` and `/v/ID`. **Fixed 7 December** (`ccaee5f`, Bryan's call): those forms
are accepted, and Community posts use the same parser; tests in `packages/protocol/src/protocol.test.ts`.

### SDK

**T. Lengths in thirds (and 1/32) write broken ABC.** High; probe. `notation.ts:136` `formatLength` tries only /2 /4 /8 /16,
so `E4:1/3` → `E0.3333333333333333`. `randomizer.melody()` with triplets hits it.

**U. Excerpts in G#m, D#m and A#m get key fifths 0.** High; probe. `excerpt.ts:15` has no G#/D#/A# major, so notes are
spelled against C while the header says `K:G#m`, and abcjs shows wrong pitches. Fix: add `"G#": 8, "D#": 9, "A#": 10`.

**V. `pattern.slice` doesn't trim durations**, so the band's default sustain comping rings a chord over the next one.
High; probe. `patterns.ts:121`. Fix: cap each duration at `to - beat`.

**W. "6/9" chords are read as a slash chord over "9".** High; probe. `bass.ts:15`, `parts.ts:364`, `patterns.ts:73`:
no walking bass, roots bass falls back to C, `transposeChord("C6/9", 2)` → `"D6/"`. Fix: treat text after "/" as a
bass only when it's a note name.

**X. `random.pickNew(["a","a"], "a")` never returns.** High; probe. `random.ts:58`. Fix: filter out `previous` first.

**Y. In `rhythm`, "-" after a rest extends the note before the rest** (medium; the docs are ambiguous):
`rhythm("x.-.")` gives a 0.5-beat note over the rest. `patterns.ts:167`. **Fixed 7 December** (`e046609`, Bryan's decision): a dash
after a rest extends the rest; REFERENCE.md says so, and `patterns.test.ts` covers it.

Checked in the second pass and found nothing: `codes.ts`, `lesson-room.ts`, `reward-feedback.ts`, `moderation.ts`,
`admin-chat.ts`, `deploy-meta.ts`; app `review`, `routines`, `recent`, `lessons`, `live`, `community`, `build-history`,
`completion-codes`, `worker-request`, `publish-check`, `planner`, `scores`, `recordings`, `tool-takes`, `progress`,
`youtube-library`, `videos/`; SDK `looper`, `effects`, `media`, `markers`, `activity`, `charts`, `chord-timeline`, `input/match`, `input/drift`.

## Third pass: the bigger problems (same day)

Bryan: "Can you do another pass for the bigger stuff?" Five parallel hunts (security and isolation, user data and
sync, AI builds and credits, tools' audio and microphone lifecycle, routing/build/deploy); the lead session re-read
the code for every finding below. Bryan then approved fixing C, D, E, H, I, J, O and T from the first two passes.

**Fixed** (each with a test that fails before and passes after):

| #   | Fix                                                                                                                                                                                                                                                                         | Commit               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| O   | The community image cache is keyed on the path, so a made-up query string can't cost a Firestore read                                                                                                                                                                       | `1d4f882`            |
| E   | MusicXML saved as UTF-16 (either byte order, with a BOM) is read: score import, `.mxl` and `<lab-sheet>`                                                                                                                                                                    | `aa3817c`, `7e8f84e` |
| C   | Moving guest data into an account merges a calendar week the account already has, day by day (both days' routines, both notes, both planner chats), instead of overwriting it; the Move offer also counts sessions, weeks and excerpts                                      | `cbf390c`            |
| D   | The month grid is 490px minimum (720px on phones, which scroll it as before), so Sunday shows beside the planner on a desktop                                                                                                                                               | `4c7880a`            |
| H   | Practice speed never changes the written tempo: the written tempo is kept to 20–400 and the played one is it × speed (5–800)                                                                                                                                                | `97b019f`            |
| I   | With swing on, beat, `every()` and count-in callbacks use the tick they were scheduled for, not the swung time, so 6/8, 3/8 and 12/8 keep every beat                                                                                                                        | `2e20083`            |
| J   | `scaleNotes`, `chordNotes`, `voicings.keyboard`/`keyboardVoicings` and guitar shapes spell notes as the key or chord does (`C#4` in A major, `B#3` in G#); checked every template that uses them (they play, highlight or show the names; Check my chord compares by pitch) | `a0b0913`            |
| T   | Notes in thirds of a beat are written as ABC tuplets (`(3:2:n`), checked with abcjs's parser; 1/32 of a beat (a 128th note) is left: abcjs can't draw it                                                                                                                    | `da7e014`            |

**AA–AL fixed afterwards** (Bryan: "Can you do this pass now?"), each with a test that fails before and passes
after, by four parallel fixers in their own worktrees, reviewed and merged by the lead session:

| #     | Fix                                                                                                                                                                                                                                                                               | Commit                                     |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| AA    | Account deletion confirms a fresh sign-in first (the popup opens from the confirming click, prepared when the dialog opens); a cancelled or blocked sign-in deletes nothing. Order: sign-in → data and shares → profile → refund request → account (`services/delete-account.ts`) | `bd43a3e`                                  |
| AB    | `unshareRoutine`/`unshareAll` delete recaps then the share; called on routine delete, Delete all routines, account deletion, and a new Stop sharing button. Rules: the share's owner may delete its recaps                                                                        | `bd43a3e`, `df40384`                       |
| AC    | A tool the app stops has its takes and looper disposed at once (a take in progress is kept)                                                                                                                                                                                       | `eb45b96`                                  |
| AD    | `X-Replace-Running` allowed in the `/free/*` CORS preflight; a test checks every `X-` header the app sends                                                                                                                                                                        | `6bc9e2c`                                  |
| AE    | Every run stops at 12 minutes (`RUN_DEADLINE_MS`, 3 under the timeouts); a late paid settle still charges (capped at the hold and balance, once); a reclaimed free run that finishes is corrected (real cost, counted as a build, fingerprint kept)                               | `29e0801`                                  |
| AF    | Visitors keyed by IPv4 address or IPv6 /64 (`visitor.ts`); `VISITOR_DAILY_BUILDS` (100) caps visitor builds per UTC day, checked in the same transaction as the budget                                                                                                            | `6ad894a`                                  |
| AG    | Rules check a community entry's whole shape (keys, types, the app's lists, id = owner prefix + tool id, times no more than an hour ahead); the app validates entries with zod and drops bad ones; a route error boundary                                                          | `9e2ad95`, `b3e3a32`                       |
| AH    | Moving guest data carries template and community progress (unless the account has it) and lesson scores; the offer counts them; deleting all lessons removes scores                                                                                                               | `ea17e59`                                  |
| AI    | `useConfirm` queues questions; anything waiting gets "no" on unmount                                                                                                                                                                                                              | `eb45b96`                                  |
| AJ    | `input.start` waits 60 s; `lab.mic.stop()`/`lab.midi.stop()` always send `input.stop`                                                                                                                                                                                             | `791be83`                                  |
| AK    | Check input ignores a second click while opening and closes an input that opens late                                                                                                                                                                                              | `def8426`                                  |
| AL    | `/audio`: one take at a time, Stop cancels the count-in, leaving stops the recorder and tracks                                                                                                                                                                                    | `518a23e`                                  |
| small | Excerpts stay under Firestore's 1 MiB (fall back to the chosen bars); prerender `$` patterns literal; a stream with no `finish_reason` is treated as cut off; MediaPanel and `/audio` close their decode AudioContext; `LooperHost` shares a context being created                | `b1df7b7`, `5d918d3`, `0ecc526`, `518a23e` |

Not fixed: the community takes restriction lost on copy (needs an explicit "came from the community" flag on the
record; `basedOn` is also set by Workshop edits and moves); takes keyed by device rather than account (product
call); limited-use App Check tokens (client work); the planner and page help still accept a cut-off reply. Not
checked in a browser: the re-sign-in popup, Stop sharing and share deletion (they need a real sign-in).

**The findings as written up before the fixes** (ordered by severity):

**AA. Deleting an account can wipe the data and then leave the account alive.** High (code read).
`app/SettingsPage.tsx:89-94` deletes everything (and files the refund) before `auth.deleteAccount()`
(`services/firebase-auth.ts:153`). Firebase refuses `deleteUser` without a recent sign-in (about 5 minutes), and the
fallback `reauthenticateWithPopup` runs seconds after the click, which Safari and phones block. Result: an empty,
still-signed-in account and a refund already filed. Fix: re-sign-in first (inside the click), then delete data, then
the user; or delete server-side after the auth deletion.

**AB. Shared routines and students' recaps are never deleted.** High, privacy (code read).
`services/shared-routines.ts` has no delete; routine delete (`RoutinePage.tsx:107`) and `deleteEverything`
(`services/data.ts:269`) never touch `sharedRoutines`, which anyone with the link can read (`firestore.rules:374`),
and its `recaps` hold students' names and practice notes. No "Stop sharing" either. The rules already let the owner
delete. Fix: an `unshareRoutine` (recaps, then the share) called from routine delete, account deletion and a Stop
sharing button.

**AC. A tool the app stops keeps recording or looping, with the recording sign hidden.** High, privacy (code read).
When a tool hangs or navigates, `SandboxController` halts and `ToolFrame` shows "stopped responding", but
`takes.dispose()`/`loop.dispose()` only run on Restart or unmount (`sandbox/ToolFrame.tsx:332`), and the recording
signs are hidden while `failure` is set (`:362`). A take keeps the mic for up to 5–10 minutes and is then saved; a
loop plays on with no Stop. Fix: dispose both in the failure branch of `onEvent`.

**AD. "Replace the running request" can never work: the Worker's CORS doesn't allow its header.** High; the hunt checked it
against the live Worker (its preflight's `access-control-allow-headers` lacks it). `apps/worker/src/app.ts:264`
allows `Authorization, Content-Type, X-Firebase-AppCheck`, but `services/generation.ts:172` sends
`X-Replace-Running: 1`, so the browser fails the preflight and shows "Failed to fetch" (Workshop, lesson cleanup,
planner). Fix: add the header to `allowHeaders` (one line, Worker deploy); browsers cache the old preflight up to a
day.

**AE. A build that runs past 15 minutes is reclaimed as crashed while it's still running.** Money; reproduced in a
Worker test by the hunt. `ledger.expireStale`/`store.reclaimStale` (15-minute timeouts) run on anyone's next
request; `respond()` has no deadline. Paid: the hold expires uncharged, the tool is delivered, and `settle()` finds
nothing, so the build is free. Free: the run is closed as a failure (6 make an account "failing"), only the
reservation is charged, and the fix-vs-new-build hash isn't stored. Fix: abort runs at ~12 minutes, or keep the
hold/slot alive while streaming; make a late `settle`/`finish` still charge.

**AF. The signed-out trial can be repeated from many addresses with one App Check token.** Medium-high, free budget
(probe by the hunt). Visitors are keyed by full IP (`app.ts:285`) and App Check tokens are reusable until they
expire, so a script with one token and an IPv6 /64 gets a build per address until the month's $15 free budget is
gone for everyone. Fix: key IPv6 by /64, a service-wide daily cap on visitor builds, limited-use App Check tokens.

**AG. Community entries aren't validated: one account can blank or take over the Community page.** Medium
(the hunt reproduced the crash). `firestore.rules:512-535` (`validPublished`) doesn't check `instrument`, `level`, `category`,
`updatedAt`, the key set or the id format; the app trusts `doc.data()` and has no error boundary. A doc with
`instrument: 7` crashes `/community` for everyone; 200 docs with a huge `updatedAt` push every real tool off the list
(and the prerendered pages and sitemap); a direct write skips the publish check. Fix: tighten the rules (types,
enums, `hasOnly`, time near `request.time`, id = owner prefix + tool id), validate entries in the app, add an error
boundary.

**AH. Moving guest data drops template and community progress, and lesson scores.** Medium-high (probe by the hunt).
`services/move.ts:51` moves progress only for the guest's own tools; templates (`gap-click-ramp`…) and community
tools (`community:<id>`) keep theirs on the device, hidden after sign-in, and a guest who only used templates is never
offered the move. Lesson scores (`IndexedDbRecords<ScoreRecord>(user.id, "scores")`) aren't re-owned, so attached
MusicXML disappears from moved lessons; `deleteAllLessons` and account deletion also leave score files behind.

**AI. Two app questions at once: the first never answers.** Medium (code read). `app/ConfirmDialog.tsx:29` replaces
a pending request without resolving it. A tool that calls `lab.export` and `lab.takes.save` (or `looper.save`) from
one click leaves `#exporting` or `#asking` stuck for the life of the tool ("Already asking…" from then on). Fix:
resolve the previous request with `false` (or queue them), and on unmount.

**AJ. `lab.mic.start`/`lab.midi.start` time out while the permission prompt is open, and the tool can't stop the mic
afterwards.** Medium. `apps/sandbox/src/run.ts:171` gives `input.start` the default 10 s; the host opens the mic when
Allow is pressed anyway, events reach listeners, but `lab.mic.active` is false and `stop()` returns early
(`input/mic.ts:112`; same in `input/midi.ts`). Only the app's Stop mic pill turns it off. Fix: a 60 s timeout for
`input.start`; `stop()` always sends `input.stop`.

**AK. "Check input" can leave the microphone open.** Medium, privacy (code read). `sandbox/RecordInputPicker.tsx:76-87`
stores the opened stream without checking it's still mounted or not already open: a double click or closing the
panel during the prompt leaves a stream (and AudioContext) running until the tab closes.

**AL. `/audio` (behind Unfinished) keeps recording after leaving the page** (lower reach): no unmount cleanup in
`audio/AudioPracticePage.tsx:212-268`; Stop during the count-in is ignored; a double click opens two streams.

Smaller ones, also from reading: a long tab passage (≈400 measures) can exceed Firestore's 1 MiB per excerpt
(`services/excerpts.ts:26` checks counts, not size), so saving fails when signed in; recorded takes on a device are
keyed by tool, not account (`services/tool-takes.ts`), so another account on the same browser can play them;
`prerender-snapshots.ts:157-159` passes community text as a `replace` string, so `$&` or `` $` `` in a title garbles
the prerendered page (not XSS); a community tool added to the library loses the community takes restriction
(`sandbox/takes.ts:155`); a stream that ends with no `finish_reason` is accepted as a whole tool
(`packages/generator/src/openrouter.ts`, unconfirmed); `MediaPanel.tsx:113` leaks an AudioContext when decoding
fails; `LooperHost.#context()` can make two contexts on simultaneous calls.

Checked in the third pass and found fine: the sandbox boundary (origin and source checks, zod on every message,
manifest permissions, a press for takes/looper/full page, export allowlist), page XSS (no `innerHTML`), Worker auth
(issuer, audience, expiry, App Check, staff-only routes, TURN, completion codes, checkout origins), Firestore
subcollections, posts, likes, profiles; per-account repositories and settings on account switch; export, import and
deletion of the record kinds; errors, aborts and missing cost during a build (charged once, never for a failure, full
reservation when cost is unknown); free model choice is server-side; Hosting caching (`index.html` no-cache, assets
immutable), chunk-load recovery, redirects, sitemap, canonicals, the origin allowlists on all four places, the
sandbox CSP, `deploy.mjs`'s checks; the mic/MIDI broker, calibration, takes and looper hosts' teardown.

## Fourth pass: code merged on 7 December (same day)

Bryan: "Any other bugs you can find and fix?" Branch `claude/bug-hunt-5` (worktree `.claude/worktrees/bug-hunt-5`).
Three read-only hunts over the day's merges (build reliability and the visitor trial in the Worker, the live lessons
pass, quick wins and SDK tab fixes); the lead session re-read each finding before fixing. Probe tests are in the
orchestrator's shared notes folder (`bug-hunt-5/`). Not merged or deployed.

**Fixed** (each with a test that fails before and passes after, except where noted):

| #    | Fix                                                                                                                                                                                          | Ships in                       |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| K, L | `lab.takes` counts in at the tempo as played (speed, x/8 meters), like the looper; the take keeps the written tempo. `countInBeats(NaN)` is 0                                                | sandbox, Worker (REFERENCE.md) |
| F    | The end-of-lesson auto-save waits while "Save with AI" runs, so a failed AI save no longer leaves the transcript unsaved                                                                     | app                            |
| G    | Resuming an interrupted Move to account selects the guest's chosen version, not the newest                                                                                                   | app                            |
| AM   | A paid build whose model call fails part-way says the connection dropped, not "reached its cost limit" (behaviour unchanged)                                                                 | Worker                         |
| AN   | Live lessons: a click started by the other person no longer makes the two sides swap tempos every ~400 ms (the tempo box follows the running tempo). Code read; no test harness for the page | app                            |
| AO   | Live lessons: stopping a recording as the page closes no longer opens a new AudioContext. Code read                                                                                          | app                            |
| AP   | `<lab-tempo>`: pressing + or Tap tempo while the BPM box has focus shows the new tempo; a press that ends off a button no longer swallows the next keyboard press of +, − or Tap tempo       | sandbox                        |
| AQ   | Guitar Pro import lists "2 slapped or popped notes", not "2 slap or pops" (no test)                                                                                                          | app                            |

**For Bryan to decide:**

- **Paid builds don't retry a dropped connection.** Once a paid call fails part-way its cost is unknown, and
  `metered` (`apps/worker/src/app.ts`) refuses further calls, so the build-reliability retries and backup model
  only help paid builds when the provider refuses the request outright (429/5xx). Allowing a retry could spend more
  upstream than the hold covers (Practice Lab absorbs it). A successful paid build after an unknown-cost failure is
  also charged the whole hold (`PAID_HOLD_USD`, $1).
- **A visitor's automatic fixes count toward `VISITOR_DAILY_BUILDS`.** `store.ts` `VISITOR_RUNS_SINCE` counts every
  visitor run, and visitors may now run up to 2 fixes per build, so "10 Opus builds a day" can be as few as 4
  visitors. Either count only `kind = 'build'` or reword the setting and message.

**Not fixed (lower confidence):**

- Live lessons ICE restart (`useCall.ts` `watchSignals`): candidates that arrive before the restart's new offer or
  answer is applied are added against the old description and dropped (`.catch(() => {})`), so a restart can stall
  on "Reconnecting…" until the 15 s retry. Medium-high; can't be tested without WebRTC.
- `apps/web/src/sandbox/controller.ts` `#sizeLate`: a size message sent directly after the hold window doesn't clear
  the held one, so the catch-up timer can apply an older height. Narrow timing; medium.
- `workshop/useGeneration.ts`: `build_done` is reported before saving; if the save throws, `build_failed` is reported
  too (the older counters do the same). Rare.

## Checked and found nothing

Worker: Stripe signature and replay window, one-time event handling, payment locks, checkout amounts, refund
rounding and idempotency, holds/settle/expiry, the reserved ≤ balance constraint, TURN holds, free AI slots and
budgets, staff-only routes, feedback limits, Worker↔client field names. Firestore rules: owner-only `users/{uid}`,
reviews keyed to the writer, live-lesson field limits, admin-only moderation and announcements. App: calendar date
math across DST and year ends (incl. 2026-W53), the calendar save queue, `.ics` export, MusicXML timing, shared
routines, drill timer. SDK: tuning tables, MIDI parse/write, pitch and onset detection, ranges and tempo maps,
protocol ids and latency limits, key spelling. Console: no errors on 15 main pages (beyond the local 502s with no
Worker running).

## Test results (worktree, after the fixes)

- `npm run typecheck`: passes. Unit: 990 passed (137 files). Worker: 140 passed (13 files).
- Full e2e (3 workers): 412 passed, 6 failed, 11 skipped. Of the 6: `models` and `public` "Sign in to post"
  need `.env.local` and pass from the main checkout; `community.spec.ts:105`, `templates.spec.ts:457` and
  rhythm reading at practice speed passed 2 of 2 when re-run alone; rhythm reading's one-take mode
  (`friction-rhythm.spec.ts:237`) is timing-flaky (passed 3 of 5 alone).
