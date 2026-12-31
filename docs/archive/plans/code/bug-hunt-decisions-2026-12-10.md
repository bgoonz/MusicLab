> Archived 11 December 2026 from `docs/plans/`. Every batch (A–U, the usability notes, and settings that change while a tool runs) was built and merged by 11 December. Not a task list.

# Bug hunt decisions, 10 December 2026: how to do each one

Bryan answered the 21 findings (A–U) and five usability notes in
[bug-hunt-2026-12-10.md](bug-hunt-2026-12-10.md) on 10 December. This is the plan for carrying them out,
written so a session that has not seen the bug hunt can do the work. Nothing here is built yet.

## Read first

- [docs/rules.md](../../../rules.md) and [docs/session-handoff.md](../../../../HANDOFF.md). Add an In flight line
  before editing. Stage files by name. Never push. Merging and deploying follow
  [rules.md](../../../rules.md#deploying).
- Tests must be silent: headless Playwright with `tests/mute.ts`, through `scripts/heavy.sh`, on spare
  ports (`E2E_APP_PORT=5273 E2E_SANDBOX_PORT=5274`). No Browser pane, no Simulator.
- Do **not** run `prettier --write` on `apps/worker/src/app.ts`, `apps/worker/src/app.test.ts`,
  `packages/sdk/src/reading/abc.ts` or `packages/sdk/src/reading/reading.test.ts`: they are not formatted
  and the whole file would change. Edit them by hand and match the lines around.
- Never open `.env`, `apps/web/.env.local` or `apps/worker/.dev.vars`.
- Line numbers below were read at `main` `c078f111` and will drift. Search for the quoted text.
- For every fix: write the test first, see it fail on the old code, then fix. If a finding marked
  "read, not run" can't be reproduced, don't change the code: say so in the handoff.
- After each batch: `npm run typecheck`, `npx vitest run` (root), `npx vitest run` in `apps/worker`, and
  the Playwright specs named in the batch.

## Batches and order

Each batch is one commit (or a few), independent of the others, and can be merged on its own.

| Batch | Items                                       | Where                     | Deploys                                | Size                  | Done                                                                              |
| ----- | ------------------------------------------- | ------------------------- | -------------------------------------- | --------------------- | --------------------------------------------------------------------------------- |
| 1     | K, L, M, N                                  | Worker                    | Worker                                 | small                 | `bbc1ab59`                                                                        |
| 2     | A                                           | app sidebar, Settings     | app                                    | small                 | `73b6edbe`                                                                        |
| 3     | O, P, Q, usability (title, Settings, label) | app                       | app                                    | medium                | `aa9850fc`, `f331902a`                                                            |
| 4     | R, T, U, usability (two templates)          | SDK, templates, REFERENCE | sandbox + Worker + app                 | medium                | `cf39ca6a`, `4458e624`                                                            |
| 5     | S                                           | SDK `excerpt.ts`          | sandbox + Worker + app                 | medium                | `e01c2f43`                                                                        |
| 6     | B                                           | app export and import     | app                                    | large                 | `57c045ab`, `e3e493d7` (step 3 is wording: batch 7)                               |
| 7     | C, D, E, F                                  | legal text                | app, **after Bryan reads the wording** | small                 | `1a6e5b62` (approved 10 Dec; D, E and F corrected against the code)               |
| 8     | G, H, I, J                                  | Looper                    | sent to the Looper chat, not done here | –                     | sent to the Looper chat                                                           |
| 9     | Settings editable while a tool runs         | 23 templates, REFERENCE   | sandbox + Worker + app                 | large, in three steps | steps 1–3 `9530febc`, `2ff54834`, `1d9701b7` and the next commit; rule `712ba152` |

Batches 1 and 7 touch money and legal text. Bryan chose them, so they go ahead, but batch 7's wording
needs his yes before it ships, and nothing in batch 1 changes live data.

## Batch 1: Worker

### K. Credit pauses and spending-limit failures don't count toward the daily limit

Decision: "Do not count credit pauses or spending-limit failures."

- File: `apps/worker/src/ledger.ts`, `unchargedToday` (search `async unchargedToday`).
- The hold's `failure_reason` column already says why it failed. A pause stores exactly
  `credits_short` (`app.ts`, search `reason: "credits_short"`). An upstream money failure stores
  `upstreamReason(error)`, which starts with `spending_limit: ` (`refusals.ts`, `upstreamReason`).
- Change: add one condition to the query's `WHERE`:

  ```sql
  AND (failure_reason IS NULL
       OR (failure_reason <> 'credits_short' AND substr(failure_reason, 1, 15) <> 'spending_limit:'))
  ```

- Update the comment at the top of `ledger.ts` (search `unchargedToday`, about line 22) and the E17
  comment in `app.ts` (search `E17 (security audit finding 2)`) to say these two don't count.
- Test, in `apps/worker/src/ledger.test.ts` beside "starts again at midnight UTC": three holds settled
  with `ok: false, reason: "credits_short"`, one with `reason: "spending_limit: status 402"`, and one
  plain failure; expect `unchargedToday` to be 1. Check `l.settle` accepts `reason` (it does:
  `ledger.settle({ …, reason })` is called from `app.ts`).
- Docs: the limit is described in [credits.md](../../../features/app/credits.md); search for "uncharged" and add
  the exception.

### L. A failed settle no longer loses the tool

- File: `apps/worker/src/app.ts`, in `runStream`'s `finally` (search `if (settleFailure) throw settleFailure;`).
- Today the throw comes before `if (runId) { await store.finishRunResult(…) }`, so the run stays
  "running" and the app can't collect it.
- Change: move `if (settleFailure) throw settleFailure;` to after the `if (runId) { … }` block. Nothing
  else. `chargedMicro` stays as written (`paid && outcome.ok ? costMicro : 0`).
- Test, in `app.test.ts`: find the existing test for a failing settle (search `settle` near "must not
  cost the musician their tool"). Add one where the ledger's `settle` rejects and the request has a run
  id: afterwards `GET /free/run/:id` (or the store's run row) must be finished with the result, not
  running.

### M. The refund webhook retries when the credit can't be taken

- File: `apps/worker/src/app.ts`, the `charge.refunded` / `charge.dispute.created` branch (search
  `const ref = dispute ?`).
- Today `await ledger.credit({ … amountMicro: -take … })` ignores the result. `ledger.credit` returns
  `{ ok: false, reason: "insufficient" }` when a paid hold landed between the balance read and the
  credit, and `{ ok: false, reason: "duplicate" }` when Stripe sent the same event twice.
- Change:

  ```ts
  if (take > 0) {
    const taken = await ledger.credit({ … });
    if (!taken.ok && taken.reason === "insufficient")
      return retry("The balance changed while taking back refunded credit.");
  }
  ```

  A `duplicate` carries on as now (the entry is already there). `retry` (defined a few lines above,
  answers 503) is already used after `payments.lock` in this handler; read how the lock is released
  for the other `return retry(…)` in this branch ("The purchase for this payment isn't recorded yet")
  and make sure this path behaves the same.

- Do the same check for the `charge.dispute.closed` credit a few lines below only if it also takes
  credit away (a negative amount); a credit that adds can't be "insufficient".
- Test, in `app.test.ts` beside the existing refund webhook tests (search `charge.refunded`): make
  `ledger.credit` answer `{ ok: false, reason: "insufficient" }` once; expect 503 with `retry: true`,
  no shortfall recorded and the event not marked processed; a second delivery succeeds.

### N. Report alerts no longer use up the feedback form's daily limit

- File: `apps/worker/src/feedback.ts` (search `FROM feedback_sends WHERE sent_at > ?5`).
- Report alerts write rows to the same table with sender `report:<uid>` (`report-alert.ts`).
- Change that last subquery to `WHERE sender NOT LIKE 'report:%' AND sent_at > ?5`.
- Test, in `feedback.test.ts`: insert `FEEDBACK_LIMITS.allPerDay` rows with sender `report:x`, then send
  feedback: it is accepted.

Batch 1 checks: Worker vitest. No migration. Deploy: Worker only.

## Batch 2: A. More is always in the sidebar

Decision (Bryan's words): "There should always be a More section. But if the beta features are off there
should be an option that takes them to beta features in settings." The homepage, About and pricing copy
stays as it is.

- File: `apps/web/src/app/Sidebar.tsx`.
  - Today `more` is `[]` when `settings.betaFeatures` is empty, and the More button renders only when
    `more.length > 0`.
  - Change: always render the More button and its `#more-pages` panel. Inside the panel, list
    `more.map(link)` as now, then, when at least one beta page that this device could show is still off,
    one more row linking to `/settings#beta`:
    - when no page is listed: label **"Turn on Calendar, Lessons and more"**;
    - when some are listed and others are off: label **"More beta features"**.
    - Use a `NavLink`/`Link` with `className={c("nav-link")}`, `data-testid="more-beta-link"`, the
      `settings` icon.
  - "Could show" means a `MORE_NAV` item with a `beta` name that isn't in `settings.betaFeatures`. In
    the iOS and Android apps leave out names in `WEB_ONLY_BETA` (`features.ts`). The apps' phone layout
    has no sidebar, so this is mostly the website.
  - Remove the comment "More appears only once the musician turns on a beta feature in Settings." and
    fix the same sentence in `nav.ts` above `MORE_NAV`.
  - More stays closed by default, as now (`MORE_KEY`).
- File: `apps/web/src/app/SettingsPage.tsx`. The Beta features card has `id="beta"`. A client-side
  navigation to `/settings#beta` doesn't scroll by itself. Add an effect: when `location.hash` names an
  element on the page and it isn't `#billing`, call
  `document.getElementById(id)?.scrollIntoView({ block: "start" })` (after the first render).
- File: `apps/web/src/app/SettingsPage.messages.ts`, `beta.intro` (search "appears in the sidebar under
  More"): still true; leave it.
- Tests:
  - `tests/e2e/helpers.ts` (search `all-pages-button`) opens More to reach a beta page; it keeps
    working because the button now always exists.
  - Search the e2e specs for anything asserting More is absent with no beta features
    (`grep -rn "all-pages" tests apps/web/src`), and update it.
  - New e2e (put it in the spec that covers Settings' beta switches; search `beta-calendar`): fresh
    visitor → More button is visible → open it → `more-beta-link` → lands on Settings with
    `beta-features` in view → turn on Calendar → More now lists Calendar.
  - `apps/web/src/app/tour.test.ts` checks page names in tips against the nav: run it.
- Docs: the feature doc that describes the sidebar and beta features (search docs for "under More").

## Batch 3: app

### O. A second tab doesn't collect a build the first tab is still running

"Read, not run in two tabs": reproduce first with a Playwright test that opens two pages in one browser
context (they share localStorage), starts a slow mocked build in the first (see `mockServer(page,
delayMs)` in `tests/e2e/credits-resume.spec.ts`) and opens the Workshop in the second. Today the second
shows "Reconnecting…".

- Cause: `liveRuns` (`apps/web/src/services/build-history.ts`) is a per-tab `Set`; the "running" entry
  is in localStorage, shared by tabs. `collectableBuilds` therefore offers tab A's run to tab B.
- Fix with the Web Locks API, which is released automatically when a tab closes or reloads:
  - In `build-history.ts` add:

    ```ts
    const lockName = (runId: string) => `practice-lab:run:${runId}`;

    /** Hold a lock other tabs can see while this tab waits on `runId`. Returns the release. */
    export function holdRun(runId: string): () => void {
      liveRuns.add(runId);
      let release = () => {};
      if (typeof navigator !== "undefined" && navigator.locks)
        void navigator.locks
          .request(
            lockName(runId),
            () => new Promise<void>((done) => (release = done)),
          )
          .catch(() => {});
      return () => {
        liveRuns.delete(runId);
        release();
      };
    }

    /** Run ids another tab of this browser is waiting on. Empty where locks aren't supported. */
    export async function runsHeldElsewhere(): Promise<Set<string>> {
      try {
        const state = await navigator.locks?.query();
        return new Set(
          (state?.held ?? [])
            .map((lock) => lock.name ?? "")
            .filter((name) => name.startsWith("practice-lab:run:"))
            .map((name) => name.slice("practice-lab:run:".length)),
        );
      } catch {
        return new Set();
      }
    }
    ```

    (`query()` lists locks held by every tab of the origin, this one included; `collectableBuilds`
    already leaves out this tab's own.)

  - In `apps/web/src/workshop/useGeneration.ts` replace the three `liveRuns.add(…)` / `liveRuns.delete(…)`
    pairs (in `generate`, about lines 170 and 291, and in `collect`, about 380 and 431) with
    `const release = holdRun(id)` and `release()` in the same `finally`.
  - In the collect effect (search `const [newest] = collectableBuilds(user.id);`) make it async:
    `const held = await runsHeldElsewhere();` then pick the first collectable entry whose `run.id` isn't
    in `held`.
  - Without Web Locks (very old browsers) it behaves as today.

- Tests: a unit test with a fake `navigator.locks` for `runsHeldElsewhere`; the two-page Playwright test
  above now shows no "Reconnecting…" in the second page and the build is saved once.

### P. The orphan sweep reads from the server, not the cache

- File: `apps/web/src/services/community.ts`, `unpublishOrphans`. It trusts `tools.list()` and
  `tools.listDeleted()`, which use Firestore `getDocs` (`apps/web/src/services/firestore.ts`,
  `FirestoreToolRepository.#all`) and answer from the cache when Firestore can't be reached.
- Change:
  - In `firestore.ts` add a method to `FirestoreToolRepository`:
    `async listAllFromServer()` that runs the same query as `#all` with `getDocsFromServer` (already
    imported from `firebase/firestore` in `services/live.ts` as `getDocFromServer`; import
    `getDocsFromServer` the same way). It rejects when the server can't be reached.
  - Add it to `ToolRepository` as optional (`listAllFromServer?(): Promise<ToolRecord[]>`), so the guest
    (local) repository needn't have it.
  - In `unpublishOrphans`, widen the `tools` parameter's `Pick` to include it, and when it exists use
    it for both lists (`deletedAt === undefined` → live). A rejection already leaves everything as it
    was (see the function's comment); keep that.
  - `community.listBy` should also be a server read for the sweep if it has a cached path; read
    `listBy` (two implementations, about lines 333 and 523) and only change it if it uses `getDocs`
    on a query that can be served from cache.
- Tests: `apps/web/src/services/community.test.ts` has sweep tests (search `unpublishOrphans`). Add one
  where `listAllFromServer` rejects: nothing is unpublished; and one where `list()` (the cache) lacks a
  tool that `listAllFromServer` has: nothing is unpublished.

### Q. A build that finishes after you left the Workshop doesn't pull you back

"Not run": reproduce first. Start a slow mocked build, go to the Library, wait for the build to finish;
the address must stay the Library's. If it already does, drop this item.

- File: `apps/web/src/workshop/useToolVersions.ts`, `save` (search
  `navigate(\`/t/${record.id}/edit\``).
- Change: add `const mounted = useRef(true)` with an effect that sets it `false` on unmount, and guard
  only the `navigate(…)` call with `if (mounted.current)`. The tool is still saved; the build history
  already tells the person it finished.
- Test: the e2e above, in `tests/e2e/generate.spec.ts` or `credits-resume.spec.ts`.

### Usability, app side

1. **Tool title cut off on a phone** ("Chord-Change M…" beside four header buttons). Find the tool
   page's header (search `apps/web/src` for the header that holds the title and the Edit/Share
   buttons; it is the page at `/t/:id`). At widths under about 480px let the title wrap to two lines
   (`white-space: normal; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2`)
   or move the buttons to their own row. Check at 393px with a Playwright screenshot of Chord-Change
   Minute, light and dark.
2. **Settings → AI on a phone.** The Model menu's first option is `AUTO_LABEL`
   (`apps/web/src/workshop/ModelGuide.tsx`, "Auto: picks a model for each request") and is cut at
   393px. Make the `<select>` in Settings fill the row (`width: 100%; min-width: 0`), and if it still
   cuts, shorten the label where Settings shows it to "Auto (recommended)". The key help that says
   "the default writes the best tools" was written before Auto was the default: search
   `apps/web/src/app/SettingsPage.messages.ts` for "best tools" (it may be worded slightly
   differently; search "default" near the OpenRouter key help) and reword to "Auto picks a model for
   each request."
3. **"by (unknown)".** `apps/web/src/community/CommunityPage.tsx` and `CommunityToolPage.tsx` build
   `` `Added from the community (${entry.title} by ${entry.ownerName})` ``. Add one helper beside
   `isFormerMember` that returns `` `Added from the community (${title})` `` when the owner name is
   missing or `"(unknown)"`, and "by a former member" when `isFormerMember(entry)`; use it in both
   places. Unit test the helper.

Batch 3 checks: root vitest; Playwright `generate`, `credits-resume`, `library`, `community` specs.

## Batch 4: SDK, templates and the reference

Template and SDK changes ship the sandbox and the Worker as well as the app (see
[rules.md](../../../rules.md#deploying), "SDK changes"). When a template changes, follow the template rules in
[docs/README.md](../../../README.md) (search "template"): the manifest `version` and any catalog or
"what's new" entry that the repo's tests check (`npx vitest run templates` will say).

### R. Interval Ear Trainer: a review question no longer shows the answer

- File: `templates/interval-ear.html`, `next()` (search `const review =`).
- Today a review item is picked from all of `REVIEW`; when its interval is outside the chosen set, its
  button is un-hidden, so it is the one extra button. It also ignores the Direction menu.
- Change: pick only from review items that fit the current settings.

  ```js
  const chosen = $("direction").value;
  const due = REVIEW.filter(
    (item) =>
      pool.includes(item.interval) &&
      (chosen === "mixed" || item.direction === chosen),
  );
  const review =
    due.length && lab.random.chance(0.5) ? lab.random.pick(due) : null;
  ```

  Move the `const chosen` line above it, delete the loop under "A reviewed interval outside the current
  focus still needs its answer button", and fix the comment. Check `pool` holds the same objects as
  `REVIEW[i].interval` (both come from `INTERVALS`; if not, compare `semitones`).

- Test: the template tests under `tests/` or `packages/sdk` that load templates (search
  `interval-ear`). Add a Playwright check in the spec that covers this template (search
  `tests/e2e` for `interval-ear`): with focus "2nds and 3rds" and a review list containing "Perfect 5th
  up", 30 questions never show a Perfect 5th button.

### T. `lab.randomizer.rhythm`: ties no longer make one long note

- File: `packages/sdk/src/randomizer.ts`, `buildRhythm`.
- Cause: with ties on, every length from 3 steps up to the rest of the bar is a choice with the same
  weight, so together the long ones win.
- Change: cap a single note's length when ties are on:

  ```ts
  const longest = perBeat * (density === "sparse" ? 4 : 2); // two beats; a whole bar when sparse
  const max = ties ? Math.min(room, longest) : Math.min(room, withinBeat);
  ```

- Tests, in `packages/sdk/src/randomizer.test.ts`: over 200 seeds, "busy sixteenth" in 4 beats averages
  at least 9 notes and never has a note longer than 2 beats. Existing seeded expectations may change:
  update them only where the new output is the intended one.
- `packages/sdk/REFERENCE.md`: add the cap to the `ties` option's line.

### U. Small SDK items (all chosen)

Each is small; write the failing test first and drop any that doesn't fail.

1. **`hint.chord` with ♯/♭ in object answers** (`packages/sdk/src/hints.ts`, `chord` and `parseChord`):
   an answer object whose root is written "F♯" compares as the same root as "F". Normalise `♯`→`#` and
   `♭`→`b` in `parseChord` for object answers as it already does for strings (find where the string
   path does it). Test in `hints.test.ts`: `chord({ root: "F♯", quality: "m" }, { root: "F", quality: "m" })`
   says the root differs.
2. **`parseAbc` drops a tie across a bar line when the note has an accidental**
   (`packages/sdk/src/reading/abc.ts`, search `tieNext`): the tie joins only when
   `lastNote.midi === midi`, and after the bar line the accidental no longer applies, so the second note
   reads a semitone off. When `tieNext` is set, give the tied note the previous note's pitch. Test in
   `reading.test.ts`: `^F2-|F2` is one F♯ of 4. Do not Prettier these two files.
3. **`lab.memory` file sizes** (`packages/protocol/src/memory.ts`, the `put`/update path; search
   `fileBytes`): updating an item's file subtracts the old file's size even when that file isn't on
   this device. Subtract it only when `filesHere([record.id])` has it. Test in the protocol's memory
   tests with a backend whose `filesHere` is empty.
4. **`micBlocked` carries over to the next tool** (`apps/web/src/sandbox/ToolFrame.tsx`, search
   `setMicBlocked`): reset it (and `askingMic`) in the effect that runs when the tool changes; find the
   effect that resets `listening`/`failure` for a new tool and add it there. If the frame is remounted
   per tool (a `key`), it can't carry over: drop this item.
5. **REFERENCE.md, four lines** (`packages/sdk/REFERENCE.md`; confirm each against the code before
   changing the words):
   - `band.set({ … })`, "applies from the next beat" (about line 692): it applies from the next bar
     with the default feel. Read `band.set` in the SDK and write what it does.
   - `eq: 0` "turns the EQ off": search the looper/track options for `eq`; say what 0 does.
   - `pedal(options)` "(`options` as for `record()`)" (about line 401): an overdub started by `pedal`
     forwards only two of them; name them.
   - "Limits: 8 layers (undone ones count)" (about line 426): they don't; remove the parenthesis.
     REFERENCE.md is bundled into the Worker for the AI builder: this needs a Worker deploy, and
     `apps/worker/src/admin-chat.test.ts` checks the docs bundle size.

### Usability, template side

1. **Video Loop Practice, search field 28px tall on a phone** (`templates/video-loop-practice.html`,
   `<input id="search" type="search">`, about line 185). Other fields are 44px: find the rule that gives
   them their height (search `min-height: 44px` or the shared input rule) and make it cover
   `input[type="search"]` (Safari styles search inputs separately; `appearance: none` may be needed).
2. **Chord-Change Minute, fretboard rows 13px on a phone** (`templates/chord-change-minute.html`,
   `.shape lab-fretboard`). First check whether this fretboard is tapped at all: it draws a chord's
   shape. If it is display only, the row height isn't a tap-target problem: drop the item and say so.
   If it takes taps, raise the row height to at least 28px at phone width.

Batch 4 checks: root vitest; Playwright specs for the two templates and `friction-ear`,
`friction-theory`; Worker vitest (docs bundle).

## Batch 5: S. `lab.excerpt.toAbc()` writes triplets

- Files: `packages/sdk/src/excerpt.ts` (`splitLength`, `write` inside `excerptToAbc`),
  `packages/sdk/src/notation.ts` (`tripletLength`, and the `(3:2:n` writer, search `endTriplet`).
- Today a triplet eighth (4/3 of a sixteenth) is split into binary pieces (a sixteenth tied to a 64th)
  and the bar comes out short.
- Change, in `excerpt.ts`:
  - Add `const isTriplet = (sixteenths: number) => !PIECES.some((p) => Math.abs(p - sixteenths) < 1e-3)
&& PIECES.some((p) => Math.abs(p - sixteenths * 1.5) < 1e-3);` (true for 8/3, 4/3, 2/3).
  - In the measure loop keep a `group: string[]`. When a note or rest has a triplet length, push its
    token written at 1.5× the length (`lengthText(sixteenths * 1.5)`, with the tie mark if tied) to
    `group` instead of `tokens`. On the next non-triplet note, on the bar's end, and when the group
    reaches a whole number of beats, flush it as `` `(3:2:${group.length} ${group.join(" ")}` `` (the same
    form `notation.ts` writes).
  - A carried (tied-over) note with a triplet length follows the same path.
  - Leave binary lengths exactly as they are.
- Tests, in `packages/sdk/src/excerpt.test.ts`: an excerpt of one 4/4 bar of eighth-note triplets gives
  four `(3:2:3` groups; `parseAbc(excerpt.toAbc())` round-trips to the same onsets and lengths (within
  1e-6); a bar mixing a quarter, a triplet and two eighths adds up to 4 beats; a MusicXML fixture with
  triplets, if one exists under the tests' fixtures (search `time-modification`).
- Check with `abcjs` rendering in one Playwright test that the bar isn't flagged short (the score
  player specs render ABC; search `tests/e2e` for `toAbc` or `score`).

## Batch 6: B. Export more

Decision: "Export more." The terms say "use Settings → Your data to export everything"; the export
(`apps/web/src/services/data.ts`, `exportAll`) leaves out lesson score files, files tools kept with
`lab.memory`, takes and lesson recordings, and things that live on the server (public profile, posts,
reviews, billing history).

Scope chosen here, in three steps; stop after any step if the next turns out larger than it looks.

1. **Scores, in the JSON** (small). `ScoreRecord` (`services/scores.ts`) is MusicXML text.
   - `DataExport` gains `scores?: ScoreRecord[]`; `exportAll` fills it from `stores.scores?.list()`
     (strip `ownerId` if the record has one, as `memory` does).
   - `parseExport` accepts it (array or `[]`); `importAll` saves each score whose lesson was imported or
     exists, skipping ids already present; add `scores` to `RESTORE_LIMITS` (use the same per-file size
     limit the upload has, `SCORE_FILE_LIMITS`) and to `ImportCounts` only if the Settings message
     lists counts per kind.
   - Fix the two comments in `DataStores` ("this device only; not exported").
   - Tests in `apps/web/src/services/data.test.ts`: round trip; an old export without `scores` still
     imports; an oversized score is refused.
2. **Files, as a second download** (medium). JSON can't sensibly hold audio. Add a button under the
   export in Settings → Your data: **"Download files (.zip)"**, shown only when there is at least one
   file.
   - Contents: `memory/<tool id>/<item id>` for every `MemoryFileStore` file whose tool isn't in
     Recently deleted (name and type come from the memory record's `file` field); `takes/<id>.<ext>` for
     every take (`services/takes.ts`, `blob`); `recordings/<title>.<ext>` for every finished lesson
     recording (`services/recordings.ts`; reuse the function that already joins the chunks for the
     existing download).
   - `packages/sdk/src/zip.ts` (`@practice-lab/sdk/zip`) only reads zips (`readZip`). Write a small
     store-only (no compression) zip writer in `apps/web/src/services/` with a test that `readZip` reads
     it back, rather than adding a dependency.
   - Build the zip from Blobs without holding everything in memory twice; recordings can be hundreds of
     megabytes. If a streamed zip isn't practical, leave recordings out of the zip and keep their own
     Download buttons, and say so beside the button.
   - Import does not read this zip (files stay a backup); say so beside the button.
3. **Server-side data** (profile, posts, reviews, billing history). Not in this round: profiles and posts
   are behind the `profiles` flag, and billing history is shown in Plan & billing. Instead make the
   words true (this is part of batch 7's wording for Bryan to read):
   - Terms: "use Settings → Your data to export your tools, lessons, routines and practice history, and
     to download the files you've kept."
   - Privacy, "Your choices → Export": "Settings → Your data downloads your tools, lessons, routines,
     scores and practice history as one JSON file, and the files you've kept as a zip."

Docs: the data/export feature doc (search docs for "exportAll" or "Your data").

## Batch 7: legal wording (C, D, E, F), for Bryan to read before it ships

File: `apps/web/src/legal/messages.ts`. Set `LEGAL_UPDATED` to the day it ships. `tests/e2e/help-snapshot`
or a legal snapshot test may need updating (run the legal page's tests).

Draft wording. Bryan reads it (in the PR or pasted in chat) and says yes before the merge.

- **C. Terms, "About Practice Lab", first sentence.** From "a website and an iPhone and iPad app" to:

  > Practice Lab is a music practice service on the web at practicelabmusic.com.

  Keep the section "The iPhone and iPad app" as it is: it already begins "If you got Practice Lab from
  Apple's App Store" and App Review needs those terms there on the day the app is submitted. Keep the
  privacy policy's app sentences for the same reason. **On the day the app goes to App Review, put the
  original first sentence back** (add this to [human-tasks.md](../../../human-tasks.md) or the App Store
  checklist in [app-store-listing.md](../../../plans/phone-apps/app-store-listing.md)).

- **D. Privacy, "Who else sees it"**, a new list item after Formspree/Resend/GitHub:

  > **YouTube, TikTok, Instagram and Facebook:** when you load a video in a tool or in your YouTube
  > library, the video plays from that company's own player inside the page. That company sees your
  > internet address and browser details and may set its own cookies, under its own privacy policy.
  > Nothing is loaded from them until you load a video.

  Check the last sentence against the code before using it (`apps/sandbox/headers.mjs`
  `PLAYER_SOURCES`; the player pages load only when a video is opened). And in "Cookies and on-device
  storage", after "Stripe Checkout may set cookies of their own": add "So may the video players
  (YouTube, TikTok, Instagram, Facebook) when you play a video."

- **E. Privacy, live lessons**, a new paragraph in "What we collect" (or wherever lessons are
  described; read the section list first) and Cloudflare's line:

  > **Live lessons (beta, off unless you turn it on).** A live lesson's room, chat and transcript are
  > stored in the database so both people can see them. The call itself goes directly between the two
  > browsers where it can, and otherwise through a Cloudflare relay that passes it along without
  > storing it. If you turn on the transcript in Chrome, your browser sends the audio to Google's
  > speech recognition service to turn it into text. Recordings you make stay on your device.

  And change Cloudflare's item to "runs the server that handles free AI, credits and payments, and the
  relay for live-lesson calls." Check each claim against `apps/web/src/live/useTranscriber.ts` and
  `services/live.ts` before using it. The 30-day deletion the policy promises is task A6 in the
  handoff's open tasks, not part of this.

- **F. Terms, "Credits".** From "If you have added your own OpenRouter key, it is used first and credits
  aren't." to:

  > If you have added your own OpenRouter key, it is used first by default and credits aren't; you can
  > choose otherwise in the builder's Options.

  Check the control's name in the Workshop (`app/ai-payer.ts` and where the choice is shown).

- **B's wording** (from batch 6, step 3) goes in the same change.

## Batch 8: Looper (G, H, I, J), for the Looper chat

Bryan chose all four. The Looper chat owns `templates/looper.html` and the looper engine; send it this,
with the details in [bug-hunt-2026-12-10.md](bug-hunt-2026-12-10.md#looper-the-looper-chat-owns-these-files-not-touched):

- **G.** The hints (about lines 2167–2189 of `templates/looper.html`) say a first loop "starts looping";
  `startFirst()` passes `playAfter: false` on every path but By sound, so it stops and waits for Play.
  Bryan's call for the Looper chat: either the words or the behaviour changes.
- **H.** "Until I press again" sends `passes: 8`, so an overdub ends by itself (about 43 seconds for a
  2-bar loop at 90 BPM). It should go on until pressed.
- **I.** After a mouse click on Stop, Undo or a mute, the keys Z, C, T and 1–8 do nothing and Space
  presses that button again, because the key handler ignores presses while a button has focus. Read,
  not run: reproduce first.
- **J.** On a phone (393px) the "Other" bars choice is a clipped circle on its own row, and Play
  overlaps Stop by about 8px after pressing Record.

## Batch 9: settings editable while a tool runs

Bryan asked on 10 December whether a tool's settings can be changed while it runs. Assessed the same
day by reading every change listener and every `disabled` line in the 51 templates (read, not run).

**It is feasible, and mostly a template job.** The platform puts no lock on settings: each tool decides.
The phone Settings panel already opens while a tool runs (`packages/sdk/src/ui/panel.ts`). Today:

- 20 templates are already fully live (a change applies at once or at the next question).
- 30 have at least one setting that isn't: 12 disable controls while running, 18 stop or restart the
  run when a setting changes, and 4 leave a control enabled that does nothing until the next Start.
  Nearly all of them have other controls that are already live.
- 1 is unknown: `score-player`, whose controls are inside the SDK's `<lab-sheet>`.

**The rule to build to.** A setting changed mid-run applies at the next natural boundary (next question,
next bar, next cycle, next key) without stopping and without losing the score. A setting that defines
the run itself stays locked, and says why beside it ("Stop to change this"). Those are: the length of a
timed challenge or race, the recorded loop's tempo, bars and mode (Looper), a seeded passage or tune
being scored, the deck of a review session, and anything a best score is filed under.

That last one is a product choice, taken here as the default: **in a timed challenge the options that
the best score is keyed by stay locked**, because a best set with easier options for half the minute
isn't comparable. In practice mode the same options are already live. If Bryan wants them unlocked
too, the challenge would have to end, or the result not count as a best.

Do it in three steps, each its own commit; stop after any step.

### Step 1: easy, no design question (about 8 templates)

Each: remove the stop or the lock, apply at the next boundary, add a Playwright check that the run is
still going and the score is unchanged after the change.

| Template                      | Setting                                                | Change                                                                                                       |
| ----------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `chord-change-minute`         | Click checkbox (ignored today)                         | Start or stop the clock in its listener; take it out of `settingControls()`.                                 |
| `standard-metronome`          | Swing                                                  | `lab.clock.setSwing(…)` live, as `groove-pads` does (search `setSwing`).                                     |
| `metric-modulation-metronome` | Guide select                                           | Move it out of the fieldset that `lab.clock.on("start")` disables.                                           |
| `offbeat-click-ladder`        | BPM                                                    | Take it out of the locked fieldset; `lab.clock.setBpm` at the next downbeat.                                 |
| `note-ear`                    | Answer-by, instrument, range                           | Keep the challenge and ask a new question instead of `reset()` ending it.                                    |
| `trade-fours`                 | Level                                                  | Apply at the next call instead of `lab.clock.stop()`.                                                        |
| `wait-mode-play-along`        | Hand, mode (half-applied today)                        | This is a bug: `reset()` bails while running but other code reads the selects live. Lock both while running. |
| `sight-reading-listen`        | From/to bars (redraws under a running take today)      | Also a bug: lock both while a take is running.                                                               |
| `staff-writer`                | Challenge length (can file a best under the wrong key) | Lock it during a challenge.                                                                                  |

**Template reduction (11 December, from the orchestrator):** Bryan is cutting or merging templates
([template-reduction.md](../tools-and-templates/template-reduction.md) on main). Skip, as they'll be deleted:
metric-modulation-metronome, echo-phrase, functional-ear, note-ear, practice-timer, vibrato-range-coach,
sight-reading-placement, accidental-helper, keyboard-note-finder, roman-numeral-decoder, improv-jam-tracks,
interval-reader, chord-reader, key-signature-writer. Keep changes small to these four, which will be
rewritten: note-reader, key-signature-reader, chord-play-along, trade-fours. Step 1's committed changes to
note-ear and metric-modulation-metronome stay until they're removed.

### Step 2: apply at the next boundary (about 10 templates, medium)

The setting needs something recomputed. Keep the clock running, recompute, and swap at the boundary
named. Use `lab.clock`'s scheduling to land on a downbeat (see how `practice-randomizer` applies BPM:
search `lab.clock.setBpm(options.bpm, at)`).

| Template                                                                       | Setting                                   | Boundary                                                                                          |
| ------------------------------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `standard-metronome`                                                           | Signature, subdivision, grouping, pattern | Next downbeat (`rebuild()` then swap).                                                            |
| `chord-play-along`                                                             | A groove with a different meter           | Next bar, instead of stopping.                                                                    |
| `echo-phrase`                                                                  | Step, notes                               | Next phrase.                                                                                      |
| `improv-jam-tracks`                                                            | Vamp, key order                           | Next key change (`build()`).                                                                      |
| `polyrhythm-trainer`                                                           | Ratio                                     | Next downbeat (`setMeter`). Medium to hard: try it, and keep the stop if the bar glitches.        |
| `vocal-warm-ups`                                                               | Exercise, range                           | Next key (`plan()`), keeping the place in the list where it can.                                  |
| `rhythm-reading`                                                               | Level, in practice mode only              | Next rhythm.                                                                                      |
| `trade-fours`                                                                  | Bars, mode                                | Next cycle.                                                                                       |
| `tab-riff-trainer`                                                             | Trainer step, every, top (ignored today)  | Rebuild the tempo schedule at the next loop.                                                      |
| `metric-modulation-metronome`, `offbeat-click-ladder`, `tempo-switch-practice` | The rest of the locked fieldset           | Next cycle or next take. Leave locked if the swap can't be made clean.                            |
| `gap-click-ramp`                                                               | Meter                                     | Leave as it is: the stop is deliberate so the measured bar isn't cut (comment near `useMeter()`). |

**Step 2 done 11 December** for the templates not being cut or rewritten: standard-metronome
(signature, subdivision, grouping, pattern at the next downbeat), polyrhythm-trainer (ratio at the next
cycle), vocal-warm-ups (exercise and range at the next key, keeping the place), offbeat-click-ladder (bars,
position, reference beat at the next round; its lock and note are gone), tempo-switch-practice (settings
apply from the next take), and Score Player's `<lab-sheet>` (speed and click from the next bar line, loop
and trainer at the end of the pass; SDK `Sheet.adjust`). Meter changes land through a meter-only
`lab.clock.setTempoMap` mark on the downbeat (calling `setMeter` mid-run re-counts the bars); the map is
cleared on Stop. A meter change made during the count-in starts at the second bar. The last four, done
on 11 December after the template reduction (`69f60ae7`): chord-play-along (a groove in another meter
starts at the next bar; a loop starts again in it; a chart with its own time signatures still stops),
rhythm-reading (practice mode: the level waits for the next run), trade-fours (mode, length and starting
note from the next call) and tab-riff-trainer (Speed up and its settings from the next loop).

### Step 3: say why what stays locked is locked

For every control that stays locked (the readers' and `note-reader`'s challenge options, `staff-writer`
mode chips, `fretboard-shapes` / `keyboard-shapes` / `keyboard-note-finder` in a challenge, the Looper's
loop settings, `spaced-repetition-quiz` deck and size, `chord-change-minute` chords and seconds,
`practice-randomizer` and `sight-reading-placement` seeds, `tab-riff-trainer` riff, a scored passage or
tune):

- One muted line under the settings while locked: "Stop to change these." (the Looper already shows a
  `#locked` note; copy its wording). Three of these tools end the challenge when a setting changes
  rather than locking: make them lock, so a slip of the finger doesn't end a run.
- The five copies of `lockOptions(locked)` (the four readers and `note-reader`) can show the note from
  that one function.
- The Looper's controls belong to the Looper chat: send it this step, don't edit `looper.html` here.

**Step 3 done 11 December** in 11 templates (the note is `id="locked"`): scale-reader,
key-signature-reader, note-reader (note toggle only), wait-mode-play-along, sight-reading-listen,
staff-writer, offbeat-click-ladder, spaced-repetition-quiz, chord-change-minute, fretboard-shapes,
keyboard-shapes. The tools that ended a challenge on a change were fretboard-shapes, keyboard-shapes and
keyboard-note-finder: the first two now lock what the best is filed under (fretboard-shapes' other options
apply from the next question, keeping the score); keyboard-note-finder is being cut. practice-randomizer
and tab-riff-trainer lock nothing (a change re-rolls or loads a new riff), so they were left.

### The reference, so new tools do the same

`packages/sdk/REFERENCE.md`, in the settings part (search "Settings don't take that screen"): add the
rule in three sentences. A change to a setting while the tool runs applies at the next question, bar or
cycle without stopping or clearing the score; only a setting that defines the run (a timed length, a
seeded passage, what a best is filed under) is disabled while running, with "Stop to change these."
beside it; don't stop the clock from a settings listener. This ships with a Worker deploy (the AI
builder reads REFERENCE.md), and `apps/worker/src/admin-chat.test.ts` checks the docs bundle size.

No SDK code change is needed. Check `score-player`'s `<lab-sheet>` controls by hand first and add it to
step 1 or 3.

**Checked 11 December:** `<lab-sheet>` (`packages/sdk/src/ui/elements/sheet.ts`, the `restart` listener)
stops and restarts playback from the start of the range when from, to, loop, ramp, count, click, speed
or wait change. Nothing is locked and nothing is scored, so it's a step 2 item (speed, click and wait
at the next bar without going back to the start; from/to/loop at the next pass), and an SDK change:
sandbox + Worker + app deploy.

**Step 1 done 11 December** (all nine templates; each has a Playwright check that fails on the old
template). `note-ear` also locks Reference during a challenge: the best is filed under answer-by and
reference, and reference could change mid-challenge. `wait-mode-play-along` locks Passage too (the same
half-apply). `offbeat-click-ladder` no longer disables its whole fieldset: Bars, Click position and
Reference beat lock individually; Tempo stays live.

Checks: each changed template's Playwright spec; the template tests (`npx vitest run templates`);
manifest versions as in batch 4.

## When a batch is done

- Tick it in the table at the top of this file (add a "Done" column with the commit).
- Update the "Not fixed: Bryan decides" section of [bug-hunt-2026-12-10.md](bug-hunt-2026-12-10.md):
  move the item to its Fixed table with the commit.
- Handoff: remove the In flight line, add a Log entry, and a rollback row before any deploy
  ([rollback.md](../../../rollback.md)).
