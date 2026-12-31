# Refactor plan (11 December 2026)

**Status, checked 29 December 2026: in progress.** Done: A1 to A6 (the Worker's pictures, `noUnusedLocals`, the hooks lint,
the Admin and Calendar splits, the live room's components), B1 to B3 (the Worker's `app.ts` and its tests, 29 December), C0 and
[C1](../../archive/plans/website/performance-next.md#practice-startup-on-19-december-2026). **Left:** A7 (`LiveRoomPage.tsx`, 1,243 lines), B4, C2, C3, and the host `looper.ts` (2,999 lines). Line
counts further down are from 11 December. "Claim the files" in the rules below is retired: add your line in
[HANDOFF.md](../../../HANDOFF.md) instead.

It starts from a written review of the codebase (11 December) and checks each of its claims against
`main` at `31011f0d`. It replaces the order and line counts in [large-modules.md](../../archive/plans/code/large-modules.md) and
carries forward item 5 of [performance-next.md](performance-next.md) and item 7 of
[reuse-next.md](code-reuse-2026-12-15.md).

## The short version

The review is right about the shape: features kept landing in the first files, and the splits it names
are the right ones. Every line count it gives matches the tree exactly. Four of its facts are out of date
or too mild, and they change the order of the work:

1. **The Worker script is 14.4 MB, and 8.4 MB of it is 22 inlined files** (21 pictures and a PDF). Twelve
   App Store screenshots under `docs/app-store/screenshots/` are 5.4 MB of that as files and 7.2 MB once
   encoded. The first fix is a one-line change to what Admin → Docs bundles, not a restructure and not
   minifying.
2. **The sandbox runtime grew by half in six days.** `run-*.js` was 543 KB (136.5 KB Brotli, as
   measured then) on 5 December and is 820 KB (208.3 KiB Brotli) now. The SDK's own source went from 61 files and 456 KB to
   118 files and 1,184 KB. The review's "Tone is 44% of it" is the 5 December figure. What grew is our code.
3. **The homepage entry is 204.5 KiB Brotli today**, not 175. It was 639 KB raw on 5 December and is
   790 KB now.
4. **The lint gap is an hour of work.** `noUnusedLocals` finds 6 things in the whole repository.

So: fix the Worker's pictures and the lint gap now, split the pages nobody else is editing, measure the
two bundles before touching them, and leave the Worker's `app.ts`, the protocol package and the templates
until the sessions that have them are done.

## What I checked

Sizes are from the builds in the main checkout made on 11 December between 09:31 and 10:03. Nothing was
built for this plan.

| The review says                                               | Verdict                    | What the tree shows                                                                                                                                                                                                                       |
| ------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nine files absorbed every feature                             | **Agree**                  | All nine line counts match. `app.ts` 3,080, `app.test.ts` 4,769, `note-reader.html` 3,228, `looper.html` 2,678, host `looper.ts` 2,607, `LiveRoomPage.tsx` 1,768, `AdminPage.tsx` 1,682, `CalendarPage.tsx` 1,639, `controller.ts` 1,144. |
| `app.ts` is closures inside `createFreeApp`                   | **Agree**                  | 40 routes, three middleware and 14 helper closures in one function. `run`, `paidRun` and `respond` are 650 lines together.                                                                                                                |
| The test file is big because the module has no seams          | **Half**                   | `app.test.ts` is 140 tests in 20 top-level `describe` blocks that share one `setup()`. It can be split by block today, before any code moves.                                                                                             |
| Live has 16 `useState`, Admin 15                              | **Low**                    | Per file: Admin 35, Live 23, Calendar 20, ToolFrame 21, YouTube library 21, MediaPanel 18, Audio practice 18. The sharper fact: `Room` in `LiveRoomPage.tsx` is one component of 1,041 lines with 14 `useState` and 14 `useEffect`.       |
| Admin talks to Firestore directly; the rest uses repositories | **Mostly**                 | 48 direct Firestore calls in nine files under `admin/`, 19 of them in `AdminPage.tsx`. `live/` (three files) and `library/templates/template-status.ts` do the same.                                                                                |
| Calendar's pieces are already functions in the file           | **Agree**                  | `DayCard` 339 lines, `MonthView` 318, plus `AgendaView`, `RoutinePicker`, `RoutineTray`, `TodayStart`. Admin's sections are separate functions too. Both splits are pure moves.                                                           |
| Templates became novels; round 2 is in flight                 | **Agree**                  | Eight templates over 1,400 lines. Round 2 has 17 templates, `controller.ts` and `ToolFrame.tsx`.                                                                                                                                          |
| Zod is in the startup path twice                              | **Agree, not re-measured** | 25 files import `zod`, 21 of them in `packages/protocol`. The sandbox's preloaded `src-*.js` is 34.8 KiB Brotli today.                                                                                                                    |
| The Worker is one unminified script with the whole corpus     | **Agree, and worse**       | 14.4 MB raw, 6.66 MB gzip. Inlined pictures 8.4 MB, docs Markdown 3.5 MB, templates 1.3 MB.                                                                                                                                               |
| `window.lab` pulls in everything; Tone is 44%                 | **Out of date**            | See point 2 above. `lab.pdf` is used by 1 of 37 templates, `lab.render` by 1, `lab.randomizer` by 2, `lab.band` by 3.                                                                                                                     |
| `lab.theory` spreads all of Tonal                             | **Agree**                  | `import * as Tonal` and `...Tonal` in `theory.ts`. Narrowing it is a compatibility decision, as the review says.                                                                                                                          |
| Page-tip copy and barrel exports                              | **Agree**                  | `PageTip` → `tour.ts` → the protocol barrel → `guide.ts` (927 lines). Both barrels are `export *` and neither package sets `sideEffects`.                                                                                                 |
| `list()` reads whole collections                              | **Agree, with one name**   | Practice **sessions** are the collection that grows without limit, and Calendar, the planner chat, Play routine and Library each read all of it.                                                                                          |
| About thirty dead `eslint-disable` comments, no ESLint        | **Agree**                  | 31: 29 `exhaustive-deps`, 1 `rules-of-hooks`, 1 `no-control-regex`. No lint tool is installed.                                                                                                                                            |
| `ToolPage.tsx` has a leftover `rules-of-hooks` comment        | **Agree**                  | `useCountOpened` is called on every render, before any return.                                                                                                                                                                            |
| Leave these alone                                             | **Agree**                  | Guest and cloud stores, Zod at the iframe, permissions in the controller, Home and Templates in the shell, fonts.                                                                                                                         |

Not checked: which Cloudflare plan the Worker is on, and so which size limit applies; the Worker's
start-up time; where the new bytes in the homepage entry and `run-*.js` come from (that needs a build
with source maps, task C0).

## Who has what right now

A split conflicts with any unmerged work in the same file, so these wait.

| Area                                                                                                                           | Held by                                                                   | Free when                                                      |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Worker `app.ts`, `config.ts`, `build-calls.ts`; `packages/generator/src/`; `packages/protocol/src/ai/generate.ts`                 | Cheaper AI builds (T3's line; the test runs continue in `ai-build-tests`) | Steps 2 to 4 are switched on and the In flight line is removed |
| 17 templates, `controller.ts`, `ToolFrame.tsx`, `apps/web/src/library/`, `packages/protocol/src/settings.ts` and `messages.ts` | Template reduction round 2                                                | `claude/template-reduction-2` is merged                        |
| Host `looper.ts` (53 changed lines)                                                                                            | `claude/looper-echo-cancel-experiment`, unmerged, waiting for Bryan       | Bryan keeps or drops the experiment                            |

Free today: `AdminPage.tsx`, `CalendarPage.tsx`, `LiveRoomPage.tsx`, the Worker's `docs-library.ts` and
`index.ts`, `tsconfig.json`, and the lint comments.

## Rules for every task

- Claim the files first (`node scripts/agents/claim.mjs add …`), and `git merge main` before starting.
- A split is a **move**: one file per commit, code moved without editing, no new behaviour in that commit.
  Review it with `git diff --color-moved=dimmed-zebra main...`: only imports and exports should show as new.
- Tests stay as they are while code moves. If a test has to change, the commit is not a pure move; stop.
- Measure before and after any change made for size, with the same command, and write both numbers down.
- Heavy runs go through `scripts/heavy.sh`. Tests are silent.

## The work

"Who" says which kind of model can do the task. **Small** is a cheap model (Haiku class) with a precise
brief. **Mid** is Sonnet class. **Strong** is the most capable model, for money, security and timing.
A strong model reviews every diff before it merges, whoever wrote it.

### A. Free now

| #   | Task                                                        | Why                                                          | Size       | Who    | Ships              |
| --- | ----------------------------------------------------------- | ------------------------------------------------------------ | ---------- | ------ | ------------------ |
| A1  | Worker: stop bundling the App Store screenshots             | Half the deployed script is pictures staff can see elsewhere | An hour    | Mid    | Worker             |
| A2  | `noUnusedLocals`, and the leftover `rules-of-hooks` comment | Six fixes; matches the strictness already on                 | An hour    | Small  | App                |
| A3  | A hooks lint                                                | 29 effects opt out of a rule nothing runs                    | Half a day | Mid    | Nothing (dev only) |
| A4  | Split `AdminPage.tsx`                                       | Sections are already functions                               | Half a day | Small  | App                |
| A5  | Split `CalendarPage.tsx`                                    | Same                                                         | Half a day | Small  | App                |
| A6  | `LiveRoomPage.tsx`: components out                          | 575 lines of finished components sit below `Room`            | Half a day | Small  | App                |
| A7  | `LiveRoomPage.tsx`: `Room` into hooks                       | 1,041 lines in one component                                 | Two days   | Strong | App                |

**A1. Pictures out of the Worker script.** `docs-library.ts` inlines every picture and PDF under `docs/`
for Admin → Docs. Leave `docs/app-store/screenshots/**` out of that glob and show those files in the
viewer as a name with "not bundled". The script should fall from 14.4 MB to about 7.2 MB, and from
6.66 MB gzip to roughly 2 MB (an estimate: JPEGs don't compress). Add a test that fails when the bundled
pictures pass a set total, so the next folder of screenshots can't do this again. Checks:
`docs-library.test.ts`, `admin-docs.spec.ts`, the size wrangler prints on deploy. This is a small change
to what staff see, so it is Bryan's call (decision 1). Whoever starts it reminds Bryan about the paid AI
key first, as the rules ask for Worker work.

**A1 built (11 December).** `vite build` in `apps/worker`, `dist/index.js`: 14,501,691 bytes
(6,685,502 gzip -9) before, 7,302,570 (2,568,779) after. The cap test allows 2 MB of bundled pictures
and PDFs.

**A2. Compiler hygiene.** Turn on `noUnusedLocals` in `tsconfig.json` and fix the six: two unused imports
each in `AdminPage.tsx` and `LiveRoomPage.tsx`, one in `ai.tsx`, and an unused local in `text-tab.test.ts`. Delete the
`rules-of-hooks` comment in `ToolPage.tsx`. Do this before A4 and A6 so the moves start clean.

**A3. A hooks lint.** Add ESLint with only `eslint-plugin-react-hooks` (both rules as errors) over
`apps/web/src`, as `npm run lint`, and add it to `npm run check`. No style rules: Prettier and `tsc`
already do that. The first run will report more than the 29 suppressed effects. Fix the real ones, and
give every remaining suppression a reason in its comment. New dev dependencies need `npm install` in the
main checkout afterwards. Adding it to "Check before committing" changes a working rule (decision 2).

**A3 built (11 December).** `eslint.config.mjs`, `npm run lint`, part of `npm run check`. Babel parses the
TypeScript because `@typescript-eslint/parser` doesn't support TypeScript 7; one quirk is that it can read a
property name in an inline type as a variable (name the type outside the effect). One real stale closure
was fixed: leaving a routine page could save to the device store after the account had loaded.

**A4. `AdminPage.tsx`.** One file per section under `admin/`: admins and staff list, usage, analytics,
users, moderation (285 lines), announcements, flags, health, services. `AdminPage` stays as the shell.
The sections keep calling Firestore directly. I would not move Admin onto repositories: there is no
guest store to keep in step, and the wrapper would be a second place to change for every staff screen.
Checks: typecheck, vitest, `admin-panel.spec.ts`, `admin-grids.spec.ts`, then `/admin` with a staff
account, which no test covers signed in.

**A5. `CalendarPage.tsx`.** `DayCard`, `MonthView`, `AgendaView`, `RoutinePicker`, `RoutineTray` and
`TodayStart` into their own files. `CalendarPage` keeps the state (13 `useState`). Checks:
`calendar.spec.ts`, `today.spec.ts`, phone width.

**A6 and A7. `LiveRoomPage.tsx`.** First the pure move: `RelayNote`, `StatusLine`, `CallSettings`,
`BeatLight`, `CopyLink`, `TranscriptLines`, `RecordingPanel`, `useStaleSync`, `useNow`. Then the real
refactor: pull the transcript, chat and recording state out of `Room` into hooks. The consent and
recording notices are in there and signed-in calls are covered only by the live suite, so A7 needs
`npm run test:e2e:live` and two real browsers. A7 is the only task in this group that is not a move.

### B. The Worker's `app.ts` (waits for the AI-build work)

| #   | Task                                                                                                                         | Size       | Who    |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | ---------- | ------ |
| B1  | ✅ Split `app.test.ts` by `describe` block; `setup()` into a shared helper                                                      | Half a day | Small  |
| B2  | ✅ Move the run engine (`run`, `paidRun`, `buildHold`, `respond`) into its own module                                           | One day    | Strong |
| B3  | ✅ Route groups that take a shared context: relay, billing and the Stripe webhook, AI, admin, reward feedback, completion codes | Two days   | Strong |
| B4  | Read wrangler's upload size and start-up time from the deploy output; decide on lazy docs and templates                      | An hour    | Mid    |

B1 comes first on purpose. Once the tests are in files by area and passing, B2 and B3 move code while
every test file stays byte-identical. That is the proof nothing changed. CORS, auth, App Check and body
limits stay in `createFreeApp`, in the same order, and the routes register in the same order.

The helpers are shared across groups (`staffOnly` is used in 15 places, `body` in 5, `billingFor` in 5,
`appChecked` in 4), so the groups take one context object built in `createFreeApp`. They are not
separate apps.

B4 replaces the review's "generate owns the templates, admin owns the docs". After A1 the script is about
half the size. Whether loading the docs and templates on first use is worth a second build output
depends on the start-up time wrangler reports, which nobody has read yet. Minifying stays off: readable
production stack traces are worth more than the parse time.

Checks for B: the Worker tests, unchanged, `node scripts/deploy.mjs worker --check`, then a deploy and
one free build. Risk is high: money, quotas and staff-only routes.

### C. Bundle size (measure first)

| #   | Task                                                                                       | Size       | Who                      | Waits for                     |
| --- | ------------------------------------------------------------------------------------------ | ---------- | ------------------------ | ----------------------------- |
| C0  | Source-map report of the homepage entry and `run-*.js`; name what grew since 5 December    | Half a day | Small, checked by strong | Nothing                       |
| C1  | `"sideEffects"` on the protocol and generator packages; measure the entry before and after | An hour    | Mid                      | C0                            |
| C2  | Convert `packages/protocol` to `zod/mini`                                                  | A week     | Mid, reviewed by strong  | Round 2 and the AI-build work |
| C3  | Decide what to do about the sandbox runtime                                                | A decision | Bryan, with C0's numbers | C0                            |

**C0.** Build with source maps through `scripts/heavy.sh`, attribute bytes to sources as
[performance-next.md](../../archive/plans/website/performance-next.md#measurements-zod-and-the-sandbox-bundle-nothing-changed) did,
run `node scripts/checks/speed/measure-home-js.mjs`, and add the table to that file. Until this exists, nobody should
choose what to cut.

**C1.** Commit `82665112` marks the generator package side-effect free and preserves
`./src/zod-config.ts` in the protocol package. The homepage entry went from 223.7 to 194.5 KiB Brotli
in the [startup comparison](../../archive/plans/website/performance-next.md#practice-startup-on-19-december-2026). The production
app and sandbox still set Zod's `jitless` option for the content security policy.

**C2.** As measured on 5 December: about 15 KiB Brotli off the homepage entry and again off the
sandbox's preload, with every iframe message still validated. One pass, with the protocol tests as the
safety net. A protocol change ships the sandbox and the app together.

**C3.** Deferring Tone changes what a tool can call on its first click, so that stays. The growth is in
parts most tools never call. One way to keep the API as it is: the sandbox reads the tool's source before
it starts and loads the rarely used parts (PDF writer, offline render, randomizer, band) only when the
source names them. The risk is a tool that reaches one indirectly. Decide after C0 shows whether those
parts are where the bytes are.

### D. Later

- **Host `looper.ts`.** The three moves from [large-modules.md](../../archive/plans/code/large-modules.md): the injected browser
  types, the audio helpers, and `browserLooperEnv` with the worklet. That is about 700 lines out, and
  `LooperHost` (1,785 lines, about 60 methods) stays whole on one audio graph. Waits for decision 3.
  Checks: `looper.test.ts`, the `looper*` specs, then Bryan with headphones on a real phone.
- **Templates.** Nothing until round 2 merges. Then recount the repeated pieces in
  [reuse-next.md](code-reuse-2026-12-15.md#leave-these-as-they-are), because round 2 rewrites most of the
  files that had them. Its proposed element name, `<lab-score>`, is now taken by notation. Any change
  here alters the AI builder's prompt, so it needs a bench run, which costs money: ask first.
- **Sessions query.** Add `listBetween(from, to)` to both the guest and the account store, in one commit,
  when a real account's Calendar is slow or Firestore reads climb. Not before: today's accounts are small.
- **`controller.ts`.** Still whole. It is 1,144 lines against 634 on 5 December, and every permission is
  still checked in one place. Look again after round 2 merges its saved-progress change.

## Not planned

Agreeing with the review: no cache in front of `list()`, no module system inside tools, no narrowing of
`lab.theory` without a compatibility decision, no move of Home or Templates out of the shell, no font
change, no minified Worker, no style lint. `global.css` (1,928 lines) is one cached file; splitting it
is tidying, and it can ride along when a page's styles are being changed anyway.

## Decisions for Bryan

**Answered 11 December (Bryan):** 1. Yes, drop the screenshots from Admin → Docs. 2. Yes, add ESLint (hooks
rules only) and put it in the checks. 3. Keep the looper experiment and test it first; the looper move
waits. 4. Hold the Worker split (B) until after the iPhone submission.

Delegated 11 December to `refactor-a-group` (own worktree, Sonnet): A2, A4, A5, A6, then A1 and A3. The
orchestrator reviews, merges to main and deploys.

The questions as asked:

1. **A1:** may Admin → Docs stop showing the 12 App Store screenshots? They stay in the repository.
2. **A3:** add ESLint (hooks rules only) as a dev dependency and to the checks before committing?
3. **Looper:** keep or drop `claude/looper-echo-cancel-experiment`? The looper move waits on it.
4. **B:** start the Worker split once the AI-build steps are switched on, or hold it until after the
   iPhone submission?

## Order

A2, A1, then A4 to A6 in any order, A3 beside them. C0 as soon as someone is free. B1 when the AI-build
line is removed, then B2 to B4. C2 after round 2 merges. A7 when there is time for the live suite and two
browsers.
