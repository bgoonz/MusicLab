# Session handoff

The shared notebook for Claude sessions working on Practice Lab, across accounts and machines. Several
sessions may work at once, in the same folder or on different computers, and none of them can see the
others' conversations. This file is how they know where things stand.

**Read it first. Update it last.** How to work here (In flight lines, committing, deploying) is in
[rules.md](rules.md); setting up a computer is in [setup.md](setup.md); how the code fits together is in
[code-architecture](code-architecture/README.md). The [docs index](README.md) says which other file to open.

## How to use this file

- **Current state:** what is live now, newest first. Replace a line when it goes stale; don't add "before it" chains.
- **In flight:** one line per session, added before you edit and removed when you've committed.
- **Work in progress:** every unfinished branch, worktree and stash not on `main`, with its next step. Nothing is deleted without Bryan's OK.
- **Open tasks:** what's left, in rough order. Mark one as yours in In flight before starting it.
- **Decisions and gotchas:** what another session needs to know, added as soon as you find it.
- **Log:** a dated entry at the top when you stop. About the last two days stay here; older entries move to
  [history](history/README.md). Never write secrets, keys, account emails or personal data here.

## Current state

- **musictheory.net gaps (live 8 December ~12:40 UTC: sandbox `f944273f`, Worker `2d874bb7-5c3d-4aee-81f7-b8a28a252a96`, app; all from `163ec1f1`, merge `93f0fcfd`; rollback: sandbox `dd9879c4`, Worker `f05411a6-8254-4685-80c7-9982a4ada2fc`, app `dd9879c4`, see [rollback.md](rollback.md)):** SDK grand staff and six more clefs, labels under notes, one `names` option for note names, `lab.theory.numeral`/`analyze`/`numerals`/`toneRow`, `lab.pdf` + PDF export, banjo `starts`, 11 more sampled instruments, lit piano keys in `--lab-key-lit` blue, hidden labels stay hidden on phones. App: **Link with settings** on tool, practice and Community pages; completion codes are version 2 and carry each drill's reported score (an older Worker can't open them). 11 new templates with practice pages and pictures (Tone Row Matrix since removed, Bryan 8 December: its addresses return 301 to `/templates`, `lab.theory.toneRow` stays); Roman Numeral Decoder v3 has a Chromatic level. Plan: [musictheory-net-gaps.md](plans/musictheory-net-gaps.md). Key signatures still draw wrongly on the six rarer clefs (abcjs; templates leave them off there).
- **Community drops an owner's deleted tools on its own (live 8 December 11:07 UTC, app `2928aca4`; merge `ced8183b`; rollback: app `c8ce3cef`, see [rollback.md](rollback.md)):** opening Community, the library or Your tools signed in unpublishes your entries whose tool isn't in your library (deleted or in Recently deleted), once per app load (`unpublishOrphans` / `sweepOrphansOnce` in `services/community.ts`). It acts only after both library lists load, online, and never for a completely empty library. A Community entry page shows Edit original / Open only when the original exists, otherwise it takes the entry off (or offers Unpublish). The manual "Take them off" notice is gone. Checked live signed out (/community lists 19 tools, no console errors); Bryan's own clean-up runs on his next signed-in visit, not checked.
- **Field names above dropdowns on phones (live 8 December ~09:56 UTC: sandbox `ca962c4a`, app `e67b3ed0`; merge `14db2a18`; rollback: sandbox `519927e0`, app `3d9a08e7`, see [rollback.md](rollback.md)):** at 520px or less, an SDK `<label>` around a select or text field stacks: the name above in `.lab-label` style (small mono capitals), the field full width, two named fields share a row in halves (`packages/sdk/src/ui/styles.ts`; `display: grid !important` beats a tool's own inline label). Covers 153 of 157 named fields in the 41 templates; labels around number fields that read as sentences stay inline. The app's passage picker puts "Music" above its menu. Checked live at 375px (Tab Riff Trainer, Random Chord Progression): labels stacked, no console errors. REFERENCE.md unchanged, so no Worker deploy.
- **One version per tool (app `ba05f2d5`, live 7 December 22:17 UTC; merge `c30cd5ec`; rollback: app `cad62be2`, see [rollback.md](rollback.md)):** Change this tool and Fix with AI save the result with `replaces` and the Workshop asks **Keep change** / **Undo**; both leave the tool one version (`keepOnly` in both stores). Automatic fixes, hand edits and imports replace the version outright; the version picker and version counts are gone. Older tools with several versions show the bar ("This tool has older versions saved") until answered. Details in [07-data-model.md](code-architecture/07-data-model.md). Also carried the card-picture fix for copies (`7c0b9c49`).
- **Guides header (Hosting app `cad62be2`, live 7 December 22:09 UTC):** removed the header illustration from /guides. Guide card art and the social image are retained. Rollback is app `ef6c90ac`.

- **Release checks (Hosting app `354e367`, live 7 December 19:48 UTC):** merged test coverage and handoff findings, then redeployed Hosting at Bryan’s request. Rollback is app `1a34bb6`. Live Chromium smoke passed on the homepage, Workshop and pricing.

- **Live lessons follow-on** (app `62a34e2`, live 7 December 18:22 UTC; merge of `e6b51c7`): pre-call check before joining (the side is claimed only on Join), "You're muted" hint, Smoother sound setting (`jitterBufferTarget` 200 ms, off by default). Built from `62a34e2`, **not** the tip of `main`: `claude/community-seo` and `claude/ux-batch-2` are merged but not live. A real two-device call is still Bryan's to do. See [live-lessons.md](features/live-lessons.md#follow-on-7-december-2026).
- **Funnel events, inline buy button, Opus visitor trial (live 7 December ~15:55 UTC: Worker `87f997d4-929f-4fcf-a29c-46dd3133780b`, app `2274bbe`; rollback: Worker `b225e87d-3afb-45eb-8e3e-ff26ea403b0c`, app `269a59f`, see [rollback.md](rollback.md)):** Google Analytics gets `sign_up`/`login`, `build_start`/`build_done`/`build_failed` (mode, who pays, failure code), `free_builds_used` (once a tab), `begin_checkout` (pack, price, placement), `checkout_cancelled`, plus the existing `purchase` (`services/funnel.ts`). Where a signed-in person's free builds run out, "Buy 500 credits, $5.00" opens Stripe Checkout directly (`app/BuyCredits.tsx`). A visitor's trial build uses `VISITOR_TIER` (Opus 5.5 high since Worker `4379b01d-349f-4abd-96e5-3a10f1d5fbd3`, ~16:30 UTC; was medium); `VISITOR_DAILY_BUILDS` 100 → 10. Checked live: the homepage loads Analytics with no console errors. Not checked: the events arriving in GA4 (DebugView), the buy button signed in, a visitor trial build on Opus. Bryan OK'd (7 December) starring `free_builds_used` and `begin_checkout` as GA4 key events and importing `begin_checkout` into Ads as a secondary conversion. **9 December:** `free_builds_used` reached GA4 and is now a key event. `begin_checkout` has not reached GA4 yet, so it isn't starred or imported into Ads; the daily scheduled task `ga-key-events-and-ads-import` retries. Its worktree and branch `claude/funnel-checkout` were removed with Bryan's OK.
- **Admin decisions (live 7 December ~07:10 UTC from `main` `89e7f99`, merge `23a99c8`: app, then Worker `b03f7772-1140-4844-a37d-3c311ba24186`; rollback: app `b123dee`, Worker `c7b77ff3-d66a-423a-b5c3-df621fdff859`, see [rollback.md](rollback.md)):** Bryan's answers in [admin-panel.md](proposals/admin-panel.md#decisions-7-december). The paid key check uses the smaller of the account balance and what's left of the key's $300, and a failed fetch no longer throws (bug-hunt M, N); AI keys and limits shows "$X of $300 left". Money: **Refund in Stripe** and **Mark refunded** on open refund requests (`POST /free/admin/refunds/done`, audit-logged), card disputes grid; Home lists open disputes. Admins card shows STAFF_UIDS (read only). Growth: **Tell search engines** (IndexNow, `POST /free/admin/indexnow`, key file served at `/fa1fd02abd93888cd65b992868737663.txt`). People: account search and `/admin/people/<id>` (`GET /free/admin/account`). Daily alert cron `0 13 * * *` ([admin-alerts.md](features/admin-alerts.md)) only logs until Bryan sets up Email Routing (Open tasks). Checked live signed out (routes 401, `/admin/people/<id>` shows the Admins-only gate, key file 200) and with `/dev/admin` fixtures; not checked signed in as staff, the IndexNow button not pressed yet.
- **Tab Riff Trainer v5 editor** (live 7 December ~06:35 UTC from `main` `b123dee`: sandbox `2b963842`, app `b123dee`, Worker `c7b77ff3-d66a-423a-b5c3-df621fdff859`; rollback: sandbox `a7183f82`, app `3c6b853`, Worker `a11e0f5e-4350-4f33-b145-0c590a030e43`, row `c49a8ee`). In Edit, the note palette (fret keys, named technique buttons, ◀ ▲ ▼ ▶, Done, Move on after each fret, now on by default) sits in room `<lab-tab>` leaves under the line being edited, and follows the cursor; bars, grid, instrument, name and save sit above the tab; ▶ past the end adds a bar. New SDK: `<lab-tab>` `room(px)` / `roomTop` (REFERENCE.md). Live check on a phone width: palette under the line, no errors. Not tried on a real phone.

- **Monetization release (live 7 December ~06:30 UTC: Worker `a11e0f5e-4350-4f33-b145-0c590a030e43` from `b3fb0e9`, app `3c6b853`; rollback: Worker `7f65fee2-8cb5-41ad-aa6a-c96227069c1e`, app `298b5b7`, see [rollback.md](rollback.md)):** free accounts get 2 tool builds on Claude Opus 5.5 at high effort (plus 2 free fixes each); building and fixing no longer fall back onto the 10 DeepSeek requests, which are for lesson notes and the planner only, so after 2 builds the app points to credits (`repairsRemaining` in `/free/status`). Public `/pricing` (packs from `GET /free/offer`, linked from the About FAQ, in the sitemap; web only). Homepage hero "From lesson notes to a daily routine, in minutes." The feedback-for-credits banner shows only to signed-in people on a later sign-in or once the account is a day old. GA4 `purchase` event when Stripe returns a buyer (`services/purchase-measurement.ts`; success URL carries `pack` and `cents`), imported into Google Ads; privacy policy dated 7 December. Checked live: `/free/offer` has the new tier and packs, `/pricing` shows $5/$10/$25, the homepage headline, no console errors. Not checked: a real purchase firing the event, the banner signed in. Accounts that already had 2+ builds now have no free builds left (limit went from 12 to 2). The app release also carried another session's admin change-log table (`3c6b853`).
- **Admin panel in six groups (live 7 December ~05:18 UTC: rules released, Worker `dfa0cf13-d623-47d3-9b7e-ae4bd670d379` and app `2502e6e`, then app `090b6f1` with the `/admin/**` Hosting rewrite; rollback: app `e74298b`, Worker `299b4ee4-0942-4b28-8170-e2a1cf73fad4`, see [rollback.md](rollback.md)):** `/admin` is Home, People, Money, Messages, Growth, System at `/admin/<group>` ([proposal](proposals/admin-panel.md)). Home: Needs attention, 7-day numbers, AI keys and limits (paid key countdown to 31 May 2027), recent admin actions. Money (read only): purchases, refund requests, shortfalls, credit given, from staff-only `GET /free/admin/overview` and `/free/admin/money`. System → Setup: Worker secrets as yes/no, hand checks in `admin/setup`. Audit log: Firestore `adminLog` (admins add, nobody edits). The change log hides `Rollback row` commits. Dev preview `/dev/admin`; e2e `tests/e2e/admin-panel.spec.ts`. Checked live signed out only (`/admin/money` loads the "Admins only" gate; Worker route answers 401). Not checked signed in as staff, or on a real phone.
- **Tables on AG Grid Community (live 7 December ~05:06 UTC, app `e74298b`; first went out in `b39de6b` at 05:03, then the fit fixes `c86f561`; rollback: app `ba07319`, see [rollback.md](rollback.md)):** every table is `ui/DataGrid.tsx` (ag-grid-community + ag-grid-react v36, MIT, lazy chunk ~240 kB gzip that only Admin and the billing history load; first-visit `index` unchanged). Admin: page help, analytics (one filterable totals grid + all 30 days by day), accounts, health, admins, open reports, published tools, warned/banned, services, feedback rewards, model comparison (+ new totals-by-model grid); Settings: billing history. Details/Read open a panel under the grid. Inventory and what stays: [ag-grid-tables.md](archive/ag-grid-tables.md). Dev-only `/dev/grids` shows every admin grid with fixtures (`tests/e2e/admin-grids.spec.ts`). Not checked: real Admin signed in, real billing rows, a real phone.
- **Live now (7 December, ~05:41 UTC):** app `aa49638`, Worker `3b4499a4-4ada-4bd3-a760-2720431c1896`, sandbox `a7183f82` (built from `48b8efc`; select arrow on desktop, after bug hunt 4's `2de05180`), rules from `dcfd337` (bug hunt 4), all built from `main`. D1 migrations through `0013`. [Rollback](rollback.md) records the release. `BILLING_LIVE = "true"` and `APP_CHECK = "true"`; admin chat spends up to `ADMIN_CHAT_MONTHLY_USD` ($10) a month. Not pushed to GitHub.

- **Design system** (live 7 December ~03:21 UTC, app `96cf77e`, sandbox `f81a7ece`; rollback: see [rollback.md](rollback.md)): one theme for the site and every tool. Rules, tokens and components: [design-system.md](design-system.md). App: spacing, type, radius, shadow and colour tokens in `global.css`; components in `apps/web/src/ui/` (Button, ButtonLink, IconButton, Card, Section, PageHeader, Field, FieldRow, Badge, Notice, EmptyState, Segmented); every page moved onto them (headers, cards, fields, badges, notices, empty states); one dialog box and pop-up look. Tools: the SDK's `--lab-*` tokens mirror the app (a vitest drift test fails if they diverge), Inter / Space Grotesk / JetBrains Mono served from the sandbox, 12px buttons, dark-mode contrast fixed on right/wrong answers and marks, shared tool classes (`lab-settings`, `lab-feedback`, `lab-stats`, `lab-readout`, `lab-choices`, `lab-pad`, `lab-chips`, `lab-segmented`, `lab-progress`, `lab-tiles`, …) in REFERENCE.md; all 41 templates use them (no version bumps; CSS only). Checked: 256 screenshots (desktop and iPhone, light and dark) before and after, full e2e with no new failures, live page. Checked on 7 December too: every tool while running (desktop and 393px, light and dark) and the signed-in pages on the Firebase emulators (admin, settings, your tools, live, lessons, calendar, videos, community); fixes live in app `ba07319`. Not checked: billing panel and live room in a call (need the Worker / two people), a real phone.

- **iPhone website fixes** (live 7 December ~00:05 UTC: app `3e5a31e`, sandbox `d8aaa406` then `658d63bd`; rollback: app `3d50a63`, sandbox `6d633939`): a WebKit review of every page, tool and pop-up on three iPhones, [iphone-review.md](plans/iphone-review.md). On touch screens the "?" buttons are round again (the 44px `min-height` had made them ovals) with an invisible 44px ring, fields are 16px+ so Safari doesn't zoom, selects and fields drop iOS's native look (drawn chevron), the menu covers Share and "?", page tops leave them room, ratings wrap 5+5; SDK Tap tempo stays in its pill, Advanced is finger-sized; Scale ear no sideways scroll. Tool frames no longer throw a SyntaxError in Safari on the `capacitor://localhost` origin (`de0a14d`). Check: `tests/e2e/iphone.spec.ts` (WebKit, 63 tests). Not checked on a real iPhone.
- **Vibrato and Range Coach v3** (live 6 December 20:42 UTC: app `96c4fa3`, Worker `6b039d4f-5613-48c6-951d-875b80120cf0`; rollback: app `d5a60e5`, Worker `b7595278-3068-4cf8-bd50-6619879e30b5`; not yet sung into a real microphone): a guided round. Choose even vibrato or straight tone, Play my note (piano; mic readings ignored while it sounds), sing it back on "ah" until a bar fills (3 s), then plain-word meters (speed slow/even/fast, width narrow/even/wide, steadiness, on the note flat/on it/sharp), a tip, and Next note a half step up (turning at the top of the range). A too-short try or a wrong note is named, not scored. Find my range is two steps (slide down, slide up) and starts notes a third of the way up. Play my note, the note (− / +), Find my range and the goal sit at the top; voice, hold time, note names and an optional drone while singing (headphones) are under a closed Advanced, as in the friction pass. v3 on top of the friction pass's v2. Page copy in `seo.ts`/`search-details.ts`, `template-images.ts` updated; its e2e is in `friction-intonation.spec.ts` (stubs `lab.mic.start` so the fake mic's A4 stays out).
- **Friction pass over the templates (live 6 December ~20:35 UTC, app `d5a60e5`; rollback: app `d1ac8e6`):** 33 templates from `docs/plans/friction-review.md` section 6: Start/Play at the top that becomes Stop, extra settings in a closed `<details class="lab-card" id="advanced">`, labelled selects, defaults matching each tool's "Try this", quizzes wait for Next after a wrong answer, Score Player sample score, one set of loop controls in Video Loop Practice, no sideways scroll at 390px. Tab Riff Trainer v4 re-applies Start-at-top and one Start/Stop on top of v3's editor. `sandbox/MicTiming.tsx`: the mic-timing line waits until the tool opens the mic. `RETIRED_KEYS` maps YouTube Practice's `video` to `link`. Specs `tests/e2e/friction-*.spec.ts` replace the old template tests. Live checks: Polyrhythm opens on "The low voice" with no console errors; Score Player shows "Try a sample score". Not checked: real mic, audio, MIDI, dark theme, real video sites. Default changes returning users may notice: Polyrhythm `play: "none"` saved without `listenFirst` opens on the low voice; Intonation Drone's long-tone timer starts off.
- **Change log links** (`8591417`, live in app `d5a60e5`, 6 December 20:34 UTC, with that release's other work; its rollback row notes it): admin → Change log entries link to the one page a commit changed (from `git log --name-only`; `pageOf`/`linkFor` in `admin/change-log.ts`), or to a `Link: /path` line in the commit body. 6 of the last 40 site commits link; the rest touch several areas or shared code.
- **Tab import and Tab Riff Trainer v3** (live 6 December ~20:10 UTC, from `main` `d1ac8e6`): app `d1ac8e6`, sandbox `e2d2471f`, Worker `b7595278-3068-4cf8-bd50-6619879e30b5` (rollback: sandbox `9a47ee1a`, app `8f63deb`, Worker `7c88ee0f-5860-4c2a-8bcd-287d7f9775b2`; no migrations). The passage picker imports Guitar Pro (GP3/4/5, GPX, GP7/8, `.gtp`, through `@coderline/alphatab/core`, its own chunk loaded only for a GP file) and text tab (`.txt`/`.tab`, or Paste tab); excerpt frets add vibrato, dead notes (`mute`), palm mutes and harmonics. `<lab-tab>` wraps into numbered lines (`bars-per-line`, `numbers="false"`), with `loop()`, `cursor()`, `pick` and the letters v x m n. Tab Riff Trainer v3: Practice/Edit modes, a tab editor (fret keys and keypad, technique letters and buttons, add/remove bars, grid, instrument, undo, Edit as text), My riffs saved with the tool, tap a bar to loop it, bars per line, speed trainer, click and count-in switches, four sounds, five new practice riffs. The app build is current `main`, so it also carries the merged duplicate templates (`399e277`). Live check: `/templates/tab-riff-trainer` imports `riff.gp5` (parts Lead Guitar and Bass, "From your score", bends, H/P, slide, vibrato, P.M., x, <12>) with no console errors. Not checked by ear, on a real phone, or with real Guitar Pro or web tab files. Not pushed. Not read: Power Tab `.ptb`, TuxGuitar `.tg` (no maintained JS reader).

- **Duplicate templates merged (live 6 December ~19:42 UTC, app `ec5db90`; rollback: app `90b6697`):** seven templates folded into the tool they repeated, each survivor with one Start, a few settings and a closed `#advanced` section: Tuner Long Tones → Chromatic Tuner (hold timer), Note Reading Race → Note Reader (Race mode, mic answers), Pitch Match → Sing-Back ("One note" mode, now the default), Chart Play-Along → Chord Play-Along (one box for chords or a chart, played by `lab.band`), Silent Bar Drift → Gap Click Ramp ("Tap the beat" pad, drift chart), Media Speed Trainer → Transcribe Helper (speed trainer), YouTube Practice → Video Loop Practice. Old `/practice/…` and `/templates/…` addresses 301 to the survivor (`firebase.json`). Saved routines naming a retired file open the survivor through `currentTemplate`/`templateManifest` and `drillSettings` (`RETIRED_TEMPLATES`, `RETIRED_PRESETS`, `RETIRED_KEYS` in `library/templates.ts`). New specs `tests/e2e/merge-*.spec.ts`. Live checks: redirects answer 301 to the right page; Gap Click Ramp and Chord Play-Along load. Not checked: real microphone or audio, dark theme, phones beyond the agents' 390px screenshots.
- **Publish preview** (live in app `8f63deb`, 6 December 19:50 UTC = `ec5db90` plus this; the later merge `399e277` is not live yet): on Community → Publish a tool, picking one of your tools shows it running below Publish to community (`publish-preview`, the version that would be published, with its own storage key `publish-preview:<toolId>` so trying it leaves saved progress alone).
- **SDK wave 1** (live 6 December ~19:30 UTC, from `07a2013` = merge `e32d887` + rollback row): app `07a2013`, sandbox `9a47ee1a`, Worker `7c88ee0f-5860-4c2a-8bcd-287d7f9775b2` (no migrations; the Worker now has the current `REFERENCE.md`, which closes open task 23's builder gap). `<lab-tab>` bends, slides, hammer-ons and pull-offs; `lab.excerpt` frets, fingers, tuning, capo and `toTab()`, Tab Riff Trainer v2; effects (EQ, reverb, delay, drive) on parts and the band; Vocal Warm-Ups in Your Range (`/practice/vocal-warm-ups-in-your-range`). The app build is current `main`, so it also carries the back arrow, the modals release and the announcement button. Live checks: both practice pages load with no console errors; importing `tab.musicxml` bars 1–2 on `/templates/tab-riff-trainer` gives "From your score" with the file's frets, H, P, "full" and a slide. Not checked by ear or on a phone. Not pushed.
- **Modals and pop-ups close on a click outside** (`e92390f`, **live 6 December 19:17 UTC in app `ce9288b`**; Worker and sandbox unchanged; rollback: app `a8be41b`): `app/Modal.tsx` (native `<dialog>` opened with `showModal()` while mounted; a press that starts and ends on the backdrop, or Escape, calls `onClose`) and `app/Popover.tsx` (`<Popover open onDismiss>` and `useDismiss`: a press outside, focus moving into a tool's iframe, or Escape). Every dialog uses Modal (confirm, paid limit, OpenRouter key, sign-in card, add to calendar, tuner, YouTube player); every pop-up uses Popover (account menu, which never closed on an outside click before, AI Options, model guide, page tip, Share, calendar menus). `app/dialog-backdrop.ts` is gone. The key dialog and sign-in card are native dialogs now (`.modal::backdrop` in `KeySettings.module.css`). New pop-ups and dialogs should use these two. e2e: everything touched passes; failures seen are the known calendar ones, `templates.spec.ts:32`, and flaky `settings.spec.ts:5` (fails about one run in two, page closed mid-evaluate).
- **Site banners (app `a8be41b`, live 6 December 19:03 UTC):** both banners use `app/SiteBanner.tsx` (icon, text clamped to one line, two on phones, More only when it overflows, an action button, a close ×). They start from the copy the browser saw last (`practice-lab:banner:*`), ignore Firestore's cache-only "missing" answer and read errors, and `prerender-snapshots.ts` leaves `[data-site-banner]` out of the HTML, so a reload no longer flashes them away. That release also carried what was on `main`: `7e5241c`, `572c927`, `7850e8c` and the back arrow `85fbfed`. The promotion is still off: `announcements/promotion` doesn't exist until an admin presses Show banner.
- **Community intro picture removed** (`f89368f`, live 6 December 20:54 UTC in app `9a9b9d2`; rollback: app `0b1de22`): the heading with the lede under it on the left, Publish one of your tools on the right (stacked on phones). `/social/community.jpg` stays as the page's share image.
- **Feedback rewards (live 6 December ~18:55 UTC: app `6f327cf`, Worker `afcf5f0b-4423-4118-b439-2725a3b0b78c`, D1 `0013` applied, Firestore rules released):** promotion banner (Firestore `announcements/promotion`) linking to `/feedback?reward`; signed-in feedback kept in D1 `reward_feedback` (migration `0013`); Admin → Feedback rewards lists it, opens each message, and awards credits (a ledger `grant`, ref `feedback:<id>`, once per message) spent on paid AI (`OPENROUTER_PAID_KEY`). The paid-limit report now uses the same form. See [credits.md](features/credits.md#feedback-rewards-6-december-2026).
- **Shorter sidebar, beta features, no AI ribbon** (app `8cce5f9`, live 6 December 18:34 UTC; code `9d305b1` + `8cce5f9`): the sidebar is Library, Community, Templates. Lessons, Live lessons, YouTube library and Calendar are off by default and appear under More only when turned on in Settings → Beta features (new setting `betaFeatures`; More is hidden while none is on). The pages still open from a direct link. The bottom-right "I hate AI" ribbon is gone; No AI stays in Settings → AI. Worker and sandbox unchanged (the Worker's page-help copy of the sidebar in `guide.ts` updates on its next deploy). e2e `openFromSidebar` turns a beta page on before clicking it. Pre-existing e2e failures on `main` (not from this change): the four calendar tests on a Saturday, `media.spec.ts:150/339`, `takes.spec.ts:118`, `templates.spec.ts:32`.
- **Chord Progression Ear Trainer v4** (`387c793`, live 6 December 16:36 UTC): Stop pauses the loop and becomes Resume, which carries on from the same bar. App `387c793`, Worker `1f8ec017-7917-45d4-baee-31c4d09dfcb5`; sandbox unchanged (`66bbd26d`). Browser test covers it; not tried by ear on the live site.
- **Looper Pedal v3** (`c587d9d`): one big pedal (Record → Finish loop → Overdub → Finish overdub, Cancel while waiting) with a ring for where the loop is. Two ways to loop: with a click (tempo, Tap, 1/2/4/8 bars, count-in) or Free, where `lab.looper.record({ at: "sound" })` waits for the musician to play (status `waiting`, `recording.sound: true`; gives up after 30 s) and keeps the 30 ms before the first note. Keys: Space, Enter, Z, Shift+Z, 1–8 mute, C click, T tap. Input settings are folded under Input. Live page checked; a real microphone was not tried.
- **Open tuner styling:** live in Firebase Hosting `b702894` (6 December, 15:24 UTC). Shared ToolFrame launcher uses the app's outlined button, tuning icon, 44px target and inset toolbar. Live dialog open/close verified. Worker and sandbox unchanged.

- **Metronome templates:** Offbeat Click Ladder (`/practice/offbeat-click-metronome`), Metric Modulation Metronome (`/practice/metric-modulation-metronome`), and Tempo Switch Practice (`/practice/tempo-switch-practice`) are live in Hosting `deb7e06`. The builder includes the new examples in Worker `d83cb862-636f-4a3a-bd50-1b42b8794bed`. The templates use the current SDK and sandbox.
- **Polyrhythm Trainer:** template v2 is live in Hosting release `3235b33`. After a voice or input change, focus moves to the pad, and F/J work for a single selected voice. Existing saved copies keep their old code until someone updates them.
- **Chromatic tuner:** live in `f765686` (sandbox and hosting). Page `/practice/chromatic-tuner`. Tools that hear an instrument have Open tuner, a popup that closes when you click outside. Shows whole cents, as hardware tuners do (template v2); low notes in noise no longer read sharp.
- **Practice randomizer:** live in hosting `702925c` and the sandbox deploy from that commit. `lab.randomizer` rolls a progression, a one-bar rhythm and a lick. `/practice/random-chord-progression` returned 200. The roll was not tried in a browser on the live site.
- **FSRS spaced repetition:** live in hosting `71ed4b8` (FSRS code in `fc54af7`) and the sandbox deploy from `fc54af7` (preview `67f83208.practice-lab-sandbox.pages.dev`). `lab.review`'s schedule replays history through FSRS-7 (`ts-fsrs` 6, in `packages/sdk/src/spaced.ts`) instead of fixed Leitner boxes; boxes 1–5 now mean how long an item waits (≤2 days, ≤week, ≤month, longer). Tools get `lab.spaced`. The Spaced-Repetition Quiz is template v2 and carries old `[box, dueDay]` saves over. Checked live: a new card answered right said "Box 3: back in 5 days".
- **Notes from recordings (Basic Pitch):** commit `d375494`. The app runs Spotify's Basic Pitch (TensorFlow.js, one lazy ~1 MB chunk, model at `/models/basic-pitch/`) on audio it holds and gives tools only notes: `lab.takes.transcribe`, `lab.looper.transcribe`; `lab.theory.chordsIn` names chords; the Looper Pedal (v2) has Show the notes. `lab.media.transcribe` (commit `9cc40d0`) hears the musician's own file, the looped passage by default; Transcribe by Ear (v3) has Guess the notes. The model runs in a Web Worker (`transcribe-worker.ts`, commit `1a224a5`) so the page never freezes. **From the microphone:** `lab.takes.listen({ seconds })` (0.5–10 s, needs a press, keeps no take or audio; the recording sign says "Listening (not kept)") in `890146d`; Chord-Change Minute v2 has Check my chord under each shape. Live in sandbox `b41be5c5` and app `890146d`. Nobody has strummed a real chord into it yet. Rollback: [plans/rollback.md](rollback.md).
- **Scores that play (`<lab-sheet>`):** live in hosting `6ace3a6` (code `562e0c2`) and the sandbox deploy from `6ace3a6` (preview `fac8e20c.practice-lab-sandbox.pages.dev`). The SDK element `<lab-sheet controls picker wait>` draws a musician's MusicXML with OpenSheetMusicDisplay (lazy chunk, ~1.4 MB, from the sandbox origin; stubbed out of exported tool files) and plays it through `lab.sound` with a cursor: bar range, loop, speed 25–200%, speed trainer, count-in, click, mute parts, `move` events with the notes, and wait mode on MIDI. New template **Score Player** (`/practice/musicxml-score-player`). The lesson Scores section (sandbox `score.html`) uses the same engine with a small built-in synth and scrolls the page to follow the cursor. Plan and what's left: [plans/score-player.md](plans/score-player.md). The .mxl reader moved to `packages/sdk/src/zip.ts`.
- **Lesson scores (OSMD):** live in hosting `2679d3a` and the sandbox deploy from it. A lesson's Scores section takes MusicXML or `.mxl` (five per lesson), kept in IndexedDB on the device only, so not in data export or on other devices. Drawn by OpenSheetMusicDisplay 3.0 on the sandbox's `score.html` (own CSP). A Soundslice-like player built on it is planned in [plans/score-player.md](plans/score-player.md), not started.
- **New practice pages:** Chord Progression Ear Trainer (`/practice/pop-chord-progression-ear-training`) quizzes 49 progressions across pop, rock, jazz, blues, classical, country, Latin, gospel, film, funk, hip-hop and reggae. Live in hosting `6ace3a6`. Scale Ear Trainer v2 adds Locrian, whole tone, both octatonics and hexatonic (`93e5ce9`). The Twelve-Tone Row Matrix is out of the catalog. `/practice/twelve-tone-matrix`, `/templates/twelve-tone-matrix` and its edit page return 301 to `/templates`.
- **Newest template box:** live in hosting `6ace3a6`. The Templates page features the template file added most recently. That is the Score Player.

_Last updated: 6 December 2026, 15:12 UTC._

- **Free AI is capped at $15** for the launch period through 31 December 2026, then **$15 each month**, on its own
  OpenRouter key ("MusicLab", $20/month limit). That monthly cap is the shared pool only. Each account's free
  builds and requests are once and do not come back. Keep `LAUNCH_CAP_USD` through 31 December so December's spend stays
  on one counter. Paid AI runs on `OPENROUTER_PAID_KEY`. ⚠️ the paid key "MusicLabPaidAutoTopUp" has a **$300 total**
  limit (not monthly) and **expires 31 May 2027**; when either runs out, paid AI stops for paying customers. See
  [credits.md](features/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026).
- **Payments are LIVE for everyone** (2 December): live Stripe account "Practice Lab", secret key "Practice Lab
  Worker" (full access except sensitive operations), webhook "Practice Lab Worker (live)" `we_1UiO9tIz…` with 5
  events. Stripe Tax live with a **New Jersey** registration (6.625%); the person files NJ returns (ST-50)
  themselves. Checked live: a staff $5 purchase ($5.33 with NJ tax), webhook delivered, 500 credits, then the
  automatic refund of $5.33 (no open refund requests or shortfalls). The sandbox account is no longer used.
- **Credits are shown as credits, never as dollars of AI:** 1 credit for each cent a pack costs ($5 = 500).
  The Worker returns `creditsPerUsd`; the ledger still stores model cost in millionths of a dollar.
- **Refunds are automatic** (decided 2 December): unused purchased credit goes back to the card straight
  away, tax included; Stripe failures fall back to `refund_requests` for a person. Memberships, when built:
  cancel any time, no refund for the period already paid. See [credits.md](features/credits.md).
- **Paid AI** may use the 13 recommended models (`PAID_MODELS` in `apps/worker/wrangler.toml`), each request
  capped by a $1 hold (`PAID_HOLD_USD`).
- **Docs:** the index is [docs/README.md](README.md); working rules are [rules.md](rules.md); finished plans, old log entries, the archived roadmap and the original idea docs are in [history](history/README.md). Reorganized 6 December.
- **Google Ads, keywords and ad fixed Dec 7 evening:** clicks were all song-chord lookups from broad `chords`; those broad chord keywords are paused, drill keywords and five negatives added, and the ad now points at the silent-bar drill with silent-bar headlines. Most drill keywords are Not eligible (low search volume), so delivery will drop; see the [runbook](features/google-ads.md) log.
- **Google Ads, changed Dec 7:** `Practice Lab Campaign` in account `541-016-8637` is enabled and serving (283 impressions, 0 clicks, $0 by Dec 7), **$50 campaign total Dec 5–30 (GMT)**. On Bryan's request it is now **Google Search only** (Search partners and Display off), **Maximize clicks with a $1.25 max CPC**, and **AI Max off**; budget, dates, ads and keywords unchanged. **Conversions (Dec 7):** GA4 property `practice-lab-dev-9d0aa3` (566350845, Bryan's second Google account) is linked to this Ads account (personalized advertising off, auto-tagging on, GA metrics imported); primary conversions are `practice_activated` (GA4 key event, once per session) and `purchase` (live 7 December ~06:30 UTC); the old "About Us" page-view action is secondary. An unrelated 2023 link to `lambda-prep` is still there. Backup payment assignment remains unconfirmed. The Admin Advertising snapshot (`advertising.ts`) describes Dec 7 (Exposure's numbers from `4d4a12e`: 462 impressions, 4 clicks, $2.33, keyword reset). Earlier draft/save-error status is superseded. [Runbook](features/google-ads.md). The Admin Advertising section is live in `d5592f0`. It is a manual snapshot, not API monitoring.
- **Bing Webmaster Tools:** signed-in access to the canonical property worked on 5 December. Sitemaps showed one
  successful import with 70 URLs discovered. The [Bing runbook](features/search-and-indexing.md#bing-webmaster-tools)
  records the reports and public crawl checks; IndexNow is pending.
- **Exposure:** the [90-day plan](plans/exposure-plan.md) now includes first-week outreach and teacher drafts.
  The [150-destination outreach checklist](plans/tester-outreach.md) links to the [posting log](plans/outreach-posting-log.md), which records three published outreach posts.
  The silent-bar funnel is live, and Google Search Console shows the drill indexed and sitemap accepted.
  The Library's two-minute drill link, mobile artwork placement and simpler click defaults are live in `8c31953`.
  **Budget (owner, 5 December 2026): about $50 for adoption over the next month**, so the $150 Google Search
  pilot is not funded for now; spend nothing without the owner's OK each time. The owner's Reddit Ads dashboard
  (account `k4qec00ld4x1`) is linked from the admin page and from the exposure plan. That link does not approve spend.

## In flight

_Who is changing what right now. One line per session; remove yours when you've committed._






- Claude / Mac (music engine, branch `claude/music-engine-34b074`, worktree `.claude/worktrees/music-engine-34b074`): research + revised `docs/proposals/music-intelligence-plan.md`; SDK sound/voicing/comping/humanize (`packages/sdk/src/sound.ts`, `samples.ts`, `sound-catalog.ts`, `band.ts`, `bass.ts`, `patterns.ts`, `voicings.ts`, new `packages/sdk/src/music/*`), `packages/sdk/REFERENCE.md` music section, a few backing-track templates. Localhost demo only: NOT to be merged or deployed (Bryan's exception).
- Bryan / Mac, Cursor (Grok): `docs/proposals/open-music-theory.md` (new), a row in `docs/proposals/README.md`.

## Work in progress

- **Ready for the orchestrator, not merged:** `claude/app-store-prep` (worktree `.claude/worktrees/ux-decisions-893fcf`): App Store prep (Log, 9 Dec). Code: `ITSAppUsesNonExemptEncryption`, arm64, a privacy manifest, app-only delete-account wording, `MainFrameGuard` (tool frames can't reach native code or devices, 4.7.2), Templates rows on Pro Max phones, Share/? below the iPad status bar. Docs: [listing](plans/app-store-listing.md), [legal draft](plans/app-store-legal-draft.md) (Bryan approves before it goes in the pages), screenshots in `docs/app-store/screenshots/`. Next: review, merge, deploy the app (website CSS changes ride along); native changes reach phones with the next app build.
- **Ready for the orchestrator, not merged:** `claude/app-review-ugc` (same worktree; on top of `claude/app-store-prep`, so merge that first or this one alone): App Review UGC items (Log, 9 Dec). Block a person, Report for guests, report emails to Bryan (`/free/report-alert`), universal links (Apple file plus app handler; entitlement is Bryan's A22), [age labels proposal](plans/app-store-age-labels.md) (A20). Next: review, merge, deploy Worker then app (the Apple file ships with the website).
- **Ready for the orchestrator, not merged:** `claude/open-search-link` (worktree `.claude/worktrees/ai-auto-model-progress-a899f9`): `lab.openLink(url)` opens a YouTube/TikTok search or video in a new tab after a press in the tool (Log, 9 Dec). Next: review, merge, deploy sandbox → Worker (REFERENCE.md) → app; then push Bryan's YouTube Riff & Solo Looper edit (`Open in new tab`, pulled into `.tool-edits/`, needs the orchestrator's OK).
- **Ready for the orchestrator, not merged:** `claude/video-panel-layout-f3073e` (worktree `.claude/worktrees/ai-auto-model-progress-a899f9`): the YouTube/video panel stacks above the tool when the tool would get under 360px, Reset/Full screen stay on the tool, new **Full page** video mode (Log, 9 Dec). Next: review, merge, deploy sandbox then app (the sandbox player forwards Escape; the app works without it).
- **Ready for the orchestrator, not merged:** `claude/qwerty-piano-1d0e5d` (worktree `.claude/worktrees/qwerty-piano-1d0e5d`): every `<lab-keyboard>` plays from the computer keyboard (Log, 9 Dec). Next: review, merge, deploy sandbox, Worker and app together (SDK + protocol + app change).
- **Ready for the orchestrator, not merged:** `claude/phone-score-fit-fe0ef7` (worktree `.claude/worktrees/ag-grid-tables-fe8e7a`): `<lab-score>` wraps on phones, Sight-Reading Placement and Key Signature Reader (grand staff) fit a phone (Log, 9 Dec). Next: rerun the clock/audio specs, merge, deploy sandbox → Worker (REFERENCE.md) → app.
- **Ready to merge, not merged:** `claude/claude-tool-edit-6be938` (worktree `.claude/worktrees/claude-tool-edit-6be938`): `npm run tool -- list|pull|diff|push` edits staff tools from Claude Code with no AI credits ([how](features/edit-tools-with-claude-code.md)). Nothing to deploy: it's a local script. Next: merge; then each push needs Bryan's OK naming the tool. Worktree and branch kept; remove with Bryan's OK.
- **Merged (`bf3dbf3c`) and live since `a3a8194c`:** `claude/tools-page-polish` (worktree `.claude/worktrees/tools-page-polish`, tip `cc8ffa4e`, from `main` at `4b6c536d`): Your tools page cleanup (one toolbar with search, count, Import and Export all; picture cards with Template copy / From Community / Published badges; menus 200–320px wide everywhere; a real empty state) plus a phone fix: a card's open ⋯ menu sat under the next card's link, so Publish or Delete opened the other tool. Worktree and branch kept; remove with Bryan's OK.
- **Merged 8 Dec (Bryan approved), deploy with the orchestrator:** `claude/phone-settings-panel-proposal` (worktree `.claude/worktrees/ux-decisions-893fcf`, tip `a7c10083`, merge `2090eb91`): phone Settings panel and smaller SDK scale. Branch kept; remove with Bryan's OK. Follow-up `claude/phone-panel-templates` (same worktree, tip `3ff812f0`) merged and live at `95d71f2d`; branch kept, remove with Bryan's OK.
- **Parked, superseded:** `wip/phone-fit-wave2a-squeeze` (commit `efc3d794`, no worktree): per-template phone squeezing for note-ear, keyboard-shapes, fretboard-shapes, roman-numeral-decoder, tab-riff-trainer, stopped when the panel approach replaced it. Keep for reference; delete with Bryan's OK.
- **Waiting for Bryan's review, not merged:** `claude/wonderful-varahamihira-9cd885` (worktree `.claude/worktrees/wonderful-varahamihira-9cd885`, tip `cde4e87d`, already contains `main` as of `2200850d`): delete your tool from its page, the Workshop, library cards, its Community page and cards; soft delete to **Recently deleted** on /tools for 30 days (Restore, Delete now, purge on library load). Next: Bryan reviews the screenshots and OKs; then merge and an app deploy (no rules, sandbox or Worker change).
- **Merged 8 Dec, not deployed:** `claude/e2e-three` (worktree `.claude/worktrees/e2e-three`, merge `08d8d3e8`): three e2e test fixes plus the dev-only `/dev/models` page; nothing live changes, so it can ride the next app deploy. Worktree and branch kept; remove with Bryan's OK.
- **Merged and deployed 7 Dec:** `claude/one-version` (worktree `.claude/worktrees/one-version`, merge `c30cd5ec`, app `ba05f2d5`). Worktree and branch kept; remove with Bryan's OK.
- **Merged and deployed 7 Dec:** `claude/search-images-ff66df` (`ea645dfe`, app `e177d6b5`), `claude/paid-hold` (Worker `d2f90a16`), `claude/reported-out-of-search` (rules + app `17133f4e`), `claude/ux-decisions-893fcf` and `claude/live-float` (`46cf27fb`). Branches kept.
- **UI polish (live since app `ef6c90ac`; card-picture fix for copies `7c0b9c49` live since `ba05f2d5`):** `claude/ui-polish-ac8530` (worktree `.claude/worktrees/ui-polish-ac8530`) is fully merged into `main`; nothing left on it. Remove the worktree and branch only with Bryan's OK. All 17 of Bryan's tools show a picture on /tools (checked 8 December). Proposal: [proposals/ui-polish.md](proposals/ui-polish.md).
- **Merged, worktree kept while its session is open:** `claude/live-precall` (worktree `.claude/worktrees/ag-grid-tables-fe8e7a`, Live lessons session) and `claude/community-seo` (worktree `.claude/worktrees/brave-feistel-9b2bd8`, Exposure session). Both are live. Remove each when its session is archived.

_Every unfinished piece of work that isn't merged into `main`: branches, worktrees with changes, stashes. A
session that stops with unfinished work lists it here with its branch and next step. Never delete a branch,
worktree or stash without Bryan's OK. Cleaned up 6 December ~22:50 UTC with Bryan's OK (see below)._

**`claude/admin-template-hide-b28871`** (NOT merged, pushed or deployed; worktree `.claude/worktrees/admin-template-hide-b28871`): admins hide, delete and restore built-in templates on the live site with no deploy (Firestore `templateCatalog/status`; [07 data model](code-architecture/07-data-model.md#template-catalog-status)). Next: orchestrator merges with Bryan's OK and deploys **rules, then Worker and app**; no D1 migration.

**`claude/tool-memory`** (NOT merged, pushed or deployed; ready to merge; worktree `.claude/worktrees/tool-memory`, last code commit `e58e9079`, main merged in at `c540e6d2`): `lab.memory("shelf")` (add, list, get, update, put, remove, file, clear, onChange, usage) and `<lab-shelf>` with Open, Rename, Delete. Names and data go with the account (Firestore `users/{uid}/memory`, new rule) when signed in and stay on the device for guests; files (≤ 10 MB) stay on the device they were added on. Guest items move into the account on sign-in; Settings → Your data → Kept by tools lists and deletes them. Score Player v3 keeps every opened score under Your scores (in the Settings panel on phones). How it works: [tool-memory.md](features/tool-memory.md). Readied 8 Dec: rule tested on the emulator (`npm run test:rules`, 13 tests; found and fixed a negative file size being accepted); sign-in move, second device and Kept by tools checked end to end in the live suite (`tests/live/tool-memory.spec.ts`; the live config now starts its own sandbox on 5364). Checks on the branch: typecheck clean, vitest 1405 passed, Playwright 650 passed / 10 failed, of which 4 passed alone and 6 are main's known Settings panel regressions (`2090eb91`, being fixed by the App Store session), live suite (Chromium) 21/21. **Next:** the orchestrator merges after main's panel fix, then deploys Firestore rules first, then sandbox → Worker (REFERENCE.md changed) → app. Files in the cloud (Firebase Storage) are a later follow-up.

**`claude/template-competitors`** (MERGED into `main` 7 Dec as `f1625318`, NOT deployed: two browser tests to fix first, see In flight) (worktree `.claude/worktrees/template-competitors`, commits `86e9b85` and `e34656c` (interval and chord ear v4: fixed root, auto-advance), from `main` `47227a7`; no overlap with newer `main` commits): competitor research for the templates. Triage, sources and changes in [template-competitor-research.md](plans/template-competitor-research.md). SDK: `lab.tally`, `<lab-accuracy>`, `<lab-beats editable>`. Eight templates bumped (interval, chord quality, functional and scale ear; Fretboard Finder; Intonation Drone; Gap Click Ramp; Groove Pads). Tests: typecheck, vitest, Worker tests, new `competitor-templates.spec.ts` plus the friction specs. **Next:** Bryan or the orchestrator reviews, merges, then deploys sandbox, Worker and app together (SDK change). Not merged, pushed or deployed.

**Unmerged branches:** none of this session's (`claude/admin-panel` is merged in `c6b65fe`; its worktree `.claude/worktrees/admin-panel` can go once Bryan OKs it). Others: `capacitor-app` was removed 6 December with Bryan's OK: all its code is on `main`;
its one handoff-only commit `e0b13d3` is in `~/Documents/Practice Lab backups/2026-12-06-capacitor-app.bundle`
(its `.claude/launch.json` beside it). Start new app work from a fresh worktree of `main`.

**Merged and deployed 7 Dec (orchestrator):** `claude/ux-decisions-893fcf` (worktree `.claude/worktrees/ux-decisions-893fcf`): Bryan's six UX decisions of 7 December, see [ux-decisions-2026-12-07.md](archive/ux-decisions-2026-12-07.md). Next: review and merge; it ships in sandbox (SDK `rhythm()`), app, and Worker (`REFERENCE.md`).

**`claude/music-engine-34b074`** (worktree `.claude/worktrees/music-engine-34b074`, **ready for review**, contains `main` as of `4f105f5a`; NOT to be merged or deployed until Bryan has listened and said yes: his localhost-demo exception, 9 Dec).
  - **What changes for users:** every backing band (Improv Jam Tracks, Chord Play-Along, Trade Fours, any tool on `lab.band`) plays like players instead of block chords on the beat: voiced, voice-led comping by style (rootless jazz, shells, triads, drop-2, power chords), style bass lines with approach notes (walking, funk, bossa, boogie, reggae…), drum fills at 4- and 8-bar phrase ends with a crash after, ghost notes, swing in swing/shuffle styles, small timing and dynamics feel, a little room reverb. New styles `fusion` and `blues`; Improv Jam Tracks v3 (fusion vamp, boogie blues, funk Dorian). iPhone: sound plays with the silent switch on, where Safari supports `navigator.audioSession`. For tool authors: `lab.music` (arrange, voice, voiceProgression, bassLine, toTracks for MIDI export, and `phrase`: motif-and-answer melodic exercises over chords), REFERENCE.md and the generator prompt. `lab.band({ feel: "strict" })` is the old playback.
  - **Fail-soft:** if the arranger throws, that bar plays the old strict way (one warning, no error); `audioSession` is in a try/catch.
  - **Tests (9 Dec, after merging main):** typecheck clean; vitest 1538 passed / 27 skipped; Playwright band/jam/audio specs (friction-ear, friction-playalong, friction-timing, merge-chord-play-along, sandbox, stop-silence, timing, ux-batch-2, generate) 85/85, including a new real-time human-band test. One flake seen: `friction-ear.spec.ts:84` (scale ear) failed 1 of 3 alone and passed on the next full run; that tool uses nothing this branch changes.
  - **Files:** new `packages/sdk/src/music/{feel,voicing,bass-lines,drummer,arrange,phrase,index}.ts` and `music.test.ts`, `packages/sdk/src/band-feel.test.ts`; changed `packages/sdk/src/{parts,patterns,index,sound}.ts`, `band.test.ts`, `effects.test.ts`, `packages/sdk/REFERENCE.md`, `packages/generator/src/prompt.ts`, `templates/improv-jam-tracks.html`, `tests/e2e/{timing,friction-playalong}.spec.ts`, `docs/proposals/music-intelligence-plan.md`.
  - **Deploy when approved:** sandbox → Worker (REFERENCE.md and prompt changed) → app.
  - **Next:** Bryan listens on localhost (launch entry `music-engine`, http://localhost:5383/templates/improv-jam-tracks, chord-play-along, trade-fours), then decides. Sample upgrade (Salamander piano, FreePats drums) waits for his OK to download. AI tracks (music-gen) on hold.
**`claude/music-gen-…`** (side session "music-gen", its own worktree from `claude/music-engine-34b074`): experimental cache-first jam-track generation via the free ACE-Step 1.5 ZeroGPU Space, localhost only. **`claude/music-gen-34b074`** / `.claude/worktrees/music-gen-34b074`: an empty worktree made by mistake (no commits beyond `d7308cb1`); remove once Bryan OKs.

**Stashes:** none.

**Design system agent worktrees:** the nine `.claude/worktrees/agent-*` worktrees and their merged `worktree-agent-*` branches were removed 7 December with Bryan's OK (only `node_modules` was uncommitted).

**Codex and T3 worktrees** under `~/.codex/worktrees/` and `~/.t3/worktrees/Music Tool/` belong to those apps and were left alone (`codex/release-checks` is merged and its worktree remains open).

**Removed 7 December ~19:45 UTC (Bryan: "Can you cleanup whatever is done"), backed up first** in `~/Documents/Practice Lab backups/2026-12-07-cleanup.bundle` (verified): 59 branches merged into `main` (every merged `claude/*`, `worktree-agent-*`, `refactor/*`, `rewrite`, `ui-redesign`; `codex/*` and `t3/*` left alone), and 9 clean worktrees (`admin-decisions`, four `agent-*` (each held only a scratch `zz-pw.config.ts`, saved beside the bundle), `build-reliability`, `mobile-performance-12aa5f`, `stale-chunk-fix-621297`, and a deploy checkout under `/private/tmp`). Archived chats: Fix refund bugs, Never show a broken page, Monetization fixes, SDK first wave.

**Removed 6 December (Bryan approved), all backed up first** in
`~/Documents/Practice Lab backups/2026-12-06-cleanup.bundle` (verified; restore a branch with
`git fetch "<bundle>" refs/heads/<name>:refs/heads/<name>`), with the two stashes also saved as patches beside it:
branches `claude/friction-merge`, `claude/take-recording-d2fb0f`, `codex/release-youtube-library`,
`claude/live-lessons-fix-5dcfd8`, `claude/live-lessons-browsers`, `claude/practical-tereshkova-9b509f`,
`claude/release-dec4-playlists`, `claude/vibrato-audit`, `claude/merge-live-fix-into-main`,
`claude/tap-tempo-label`, `page-help`, three `worktree-agent-*`; both stashes (as `refs/backup/stash-0` and `-1`
in the bundle); 11 worktrees under `.claude/worktrees/` and 5 deploy checkouts under `/private/tmp/`.

**Unfinished plans** are listed as in progress or not started in the [docs index](README.md#plans); open
proposals are ranked in [proposals](proposals/README.md).

## Open tasks

- **Growth and sales priority (Bryan, 7 December):** start the [AI-first measurement and reliability queue](plans/exposure-plan.md#phased-execution), then the $0 organic and teacher pilot. First owner inputs are Ads delivery and aggregate Search Console, GA4 and Stripe figures (see [human tasks](human-tasks.md#growth-inputs-ai-needs-from-bryan)). No new spend or posting approved in the research pass.

_Tasks only Bryan can do are kept, ranked, in [human-tasks.md](human-tasks.md). This list is for work sessions can do._

- **Auto's cost and speed figures for Sonnet and Haiku are estimates** (`pick-model.ts`); replace them when `npm run bench` measures them. (Free AI on Auto: decided by Bryan 9 December, on the branch.)

- **Flashcards on iPhone WebKit:** At 390 px, on `b55e9a2` the Start session button moves down 30.1 px when it becomes Next. Reproduced with a tap three times after fonts loaded, measuring inside the tool frame. Chromium meets the existing 3 px tolerance. Review the phone layout in `templates/spaced-repetition-quiz.html`.

- **Alert email is on (9 December).** Email Routing enabled for practicelabmusic.com (MX, DKIM, SPF added by Cloudflare), destination verified, `ALERT_TO` and `ALERT_FROM` set, `[[send_email]] ALERT_EMAIL` in `wrangler.toml` (Worker `05cd0619`). It emails only when something needs Bryan. Still worth doing once, signed in as staff: press Admin › Growth › Tell search engines, and check Bing's IndexNow report the next day.

- **Build reliability, check after a day (from ~8 December):** build reliability went live 7 December (Worker `9a974f7b`). Compare stranded and failed builds against the baseline in [build-reliability.md](plans/build-reliability.md), reading the Worker logs and D1 only, with no real builds. Best done by the "Find why AI builds fail" session, which has the baseline. Misc tasks' D1 read was refused, so Bryan says when and where to run it.

- **Feedback rewards, try it live:** deployed (see Current state); the banner is off until an admin turns it on in Admin → Feedback rewards. Signed in as staff: turn the banner on, send feedback from a second account, award it, and check that account's credits in Settings › Plan & billing. Bryan may want to remove the current announcement, which already asks for feedback by email for credits. Signed-in flows were only covered by Worker tests.

- **Bug hunt follow-ups (7 December):** still open in [bug-hunt-2026-12-06.md](plans/bug-hunt-2026-12-06.md): (F, G, K, L from the first pass and A, B are fixed and live) S, Y from the second (M and N, the paid key's own $300 limit, fixed in the admin decisions release). The third pass (AA–AL) is fixed; left from it: the community takes restriction lost on copy (needs a "from the community" flag), takes keyed by device not account, limited-use App Check tokens. Bryan decides which to fix.

- **Polyrhythm release:** the template v2 keyboard fix stayed in the hosting release `d4b085b` (it was in `3235b33`). Existing saved copies still need an explicit update rather than being overwritten. Space and F/J were verified in the release tests, and the live script matches that build; they were not replayed in a browser on the production page.

In rough order. Mark one as yours in **In flight** before starting it. The earlier list of work a session
could finish alone is done ([autonomous tasks](history/autonomous-tasks.md)).

- **Google Ads follow-up:** confirm final backup assignment if desired (billing blocker cleared after owner update), check ad approval, review expanded networks/AI Max and Page views/ROAS measurement before spending. Enabled campaign can spend when blockers clear. Confirm Cloud payments-profile association separately. Deploy the Admin Advertising section only when requested; no Ads API connection exists. See [runbook](features/google-ads.md).

0. ⚠️ **Paid OpenRouter key: renew before 31 May 2027** (the person asked for reminders): the paid key "MusicLabPaidAutoTopUp" (`OPENROUTER_PAID_KEY`) has a **$300 total** limit (not monthly) and **expires 31 May 2027**; when either runs out, paid AI stops for paying customers. Raise
   or renew it before then, and keep OpenRouter auto top-up on.
1. **Test live lessons** on the live site: two browsers signed in with two Google accounts at `/live`;
   check camera, microphone, the transcript opt-in and the recording notice. See [live-lessons.md](features/live-lessons.md).
   1a. **Live lessons on a real iPhone and in desktop Safari:** the automated suite now runs in Chromium, Firefox and
   WebKit plus mixed pairs and passes (`fd67c83`), so what's left is a person: an iPhone or iPad call (camera, mic,
   full screen fill) and desktop Safari with a real camera, ideally across two networks.
2. **Turn on 30-day deletion** (Firestore TTL); the person runs this in Google Cloud Shell:
   `for g in liveLessons transcript signals; do gcloud firestore fields ttls update expiresAt --collection-group=$g --enable-ttl --async --project=practice-lab-dev-9d0aa3; done`
3. **OpenRouter safeguards:** auto top-up on, a spending limit on the API key, and an
   `OPENROUTER_MANAGEMENT_KEY` secret so the admin page shows the balance (the person creates and pastes keys).
4. **Live-lesson relay:** the `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` secrets aren't set, so calls that can't
   connect directly can't use the paid relay yet.
5. **Benchmark the new models** (Amazon Ergo, Kimi K3.1 Pro, GLM 5.3 Prime, Grok 4.7, Gemini 4 Argon) with
   `npm run bench`; it spends real OpenRouter money, so ask first.
6. **Payments: after going live.** Watch the first real purchases (Stripe → Payments, webhook deliveries,
   `refund_requests`, `credit_shortfalls`). OpenRouter: check auto top-up is on (below $25, add $50) and create
   the management key (task 3). NJ sales tax returns are due quarterly even with no sales.
7. **Search discoverability and adoption:** Google Search Console marked the sitemap successful and the silent-bar drill indexed on 5 December. Bing's imported sitemap showed Success with 70 URLs discovered. Recheck Bing indexing after it crawls the live 72-URL sitemap, review the same-titled community entries and set up IndexNow. The Admin entry is committed locally and awaits a Hosting release. See the [Bing runbook](features/search-and-indexing.md#bing-webmaster-tools).
   The [exposure funnel](plans/exposure-plan.md#pilot-preflight-status) sends both events with the tagged
   landing session in `8c31953`. Reconcile them in GA4 reporting and listen on real phones. Run the first
   organic week and review completed drills and repeat teacher assignments. Check responses to the three published
   posts and use the [outreach checklist](plans/tester-outreach.md) for permission-first follow-up.
8. **Media SDK on phones** (deployed 2 December): try a TikTok, a Facebook video and an Instagram reel on a
   phone, and listen to transpose and the focus filters.
9. **Drill timer and the group D templates on a real phone:** checked live at 375 px in the browser pane (read
   fine, no sideways scroll); not yet on a device, and nobody has played into the group D templates.
10. **Apple report fixes:** all eight are live (3 December), and fix 8's mic purpose line (`5b5d7e7`) went
    live with `f63e6ab`. Still open from the report: the six larger bets (see [proposals](proposals/README.md)).
11. **Mobile performance:** the [plan](plans/mobile-performance.md)'s code is live (`46fd41e`). Checked live:
    cold `/` makes 9 requests (no reCAPTCHA, App Check or Auth iframe); signed in, checkout opened a live
    Stripe session (App Check accepted; nothing bought), a free AI build ran in the sandbox, page help tips
    open. Still to check: Google sign-in completing on a real iPhone (Safari) and Android phone (the browser
    pane blocks popups it didn't see a person click, and has no iOS profile), paid AI, publishing; Lighthouse
    (PageSpeed's shared API quota was used up). The popup-blocked message uses plain words
    (`app/sign-in-error.ts`). The homepage font and deferred Firestore follow-up (`a38dfcc`) shipped in `a2f6250`.
    Local follow-up `516e431` is deployed in `ea98730`. Cold homepage JS was 321.3 KiB Brotli locally, including idle downloads (21.3 KiB over the 300 KiB budget; Firestore is still 142.5 KiB). Recheck live PageSpeed, hosted transfer size, real-device audio, live sign-in and first-practice attribution. A real-phone Share sheet was not checked.
12. **Mobile apps (paused, all on `main`; the `capacitor-app` branch and worktree were removed 6 December):** plan [capacitor-app.md](plans/capacitor-app.md)
    **Sign in with Apple (9 December):** App ID `com.practicelabmusic.app` and Services ID `com.practicelabmusic.signin` registered (team `9DN5X6UGGU`); Firebase Apple provider enabled. Still Bryan's: register and download the Sign in with Apple key (`.p8`, once only) and enter team ID, Key ID and key in Firebase. Not done: Firebase iOS app registration and native sign-in code (waits on his go-ahead). Details: [capacitor-app.md](plans/capacitor-app.md#sign-in-with-apple-required-and-on-the-website-too).
    (bundled Capacitor 9; no AI in the app; Library, Community, Templates, the rest behind Beta features).
    Accounts: **individual** (Bryan, 6 December). Built so far: the native web build, `apps/mobile` with
    generated iOS and Android projects, a bottom tab bar, safe areas, splash and icon, Android back button,
    iOS swipe-back, links out in an in-app browser. Runs in the iPhone 18 Pro simulator and the Android 37
    emulator (Xcode 27.2 and Android Studio 2026.2 installed on Bryan's Mac). App origins are live (sandbox `f3aec297`, Worker `d87e2a1e`; `/free/checkout` refuses them). Tools open in
    the iOS app (checked in the simulator; Android, sound and the mic not checked). Run steps:
    `apps/mobile/README.md`. Start new app work in a fresh worktree from `main`. Bryan copies
    `apps/web/.env.local` into it (without it, Community is empty), or build from the main folder.
    **Waiting on Bryan:** Xcode is signed in (8 December, paid individual team). **First real-iPhone build, 8 December:**
    Bryan's iPhone 16 Pro (iOS 27.3) is registered with Developer Mode on; the Mac has an Apple Development
    certificate; a Debug build signed with Xcode's wildcard team profile installs and launches. The bundle ID
    isn't registered as its own App ID yet (it will be once a capability such as Sign in with Apple is added,
    or from App Store Connect). How: build the native bundle in the main folder (it has `.env.local`; Vite
    refuses a second build there while a deploy runs), `npx cap sync ios`, then `xcodebuild -destination
id=<udid> DEVELOPMENT_TEAM=<team> -allowProvisioningUpdates -allowProvisioningDeviceRegistration build`
    and `xcrun devicectl device install app`. The team isn't set in the project file yet. Still to do: create the App Store Connect record, and send a TestFlight build first. Open the Google Play account and recruit
    12+ Android testers. **Before store review:** native sign-in (Google sign-in doesn't work in the app),
    app wording for the "This website…" and "$5 of credits" banners, then the plan's
    [spike](plans/capacitor-app.md#the-spike-what-to-prove-first) on real phones.
13. **GitHub feedback:** [issue #15](https://github.com/bgoonz/MusicLab/issues/15) and the playlist follow-up are
    in the live release `b0f26df` and on `main`. Issue #12 (the $5 pack charging $5.33) is the tax-inclusive price
    already live since `f82dc53`; the GitHub issue is still open.
14. **Backing styles extras** are on `main` and in the sandbox deploy `b75907e`. Still to do: listen (country groove
    and comping, funk comping, two-beat bass, Jam Tracks' Feel menu, Chart Play-Along's new examples). The duplicate
    branch `claude/backing-styles-c44f29` is deleted.
15. **Admin chat and change log** are on `main` and were deployed with `b0f26df` (Worker `6d333b70`). Ask a real
    question on the live admin page with a staff account. Only stubbed answers have been checked. It spends
    `OPENROUTER_PAID_KEY` up to `ADMIN_CHAT_MONTHLY_USD` ($10) a month.
16. **Takes and the looper** are in the site deploy `8959ba7` and the sandbox redeploy from that commit. A person
    still needs to listen with headphones: takes (Sing-Back) and loops (Looper Pedal) against the click, mic
    latency from Settings, and on iPhone Safari the record gate plus `audio/mp4` playback.
17. **Live-lesson follow-ups** (same-account prompt and full screen) are in the site deploy `8959ba7`. Full screen
    was not tried on a real iPhone or iPad. The two-account live test is task 1.
18. **Reddit draft** is [reddit-post.md](plans/reddit-post.md). Not posted. Check the target subreddit's rules first.
19. **Reusability follow-ups** are written in [plans/reusability-audit.md](history/plans/reusability-audit.md).
    Branch `claude/keen-wilbur-ba956d` (not merged) does the WAV writer, local day, marker id and count-in items,
    removes unused code, and plans the rest in [plans/codebase-survey.md](history/plans/codebase-survey.md).
    Do not start them while the looper, takes, fretboard, Worker, workshop, or practice page are in flight.
    Recheck the microphone section now that the interface-input work has landed (`65f3a8c`): `services/record-input.ts`
    and the looper's `openMic` share `inputConstraints`, but each opens and mixes channels its own way.
20. **Easy leftovers from ideation** are complete. The generator prompt and calendar download shipped in
    `4cd2d3f`. The new Keyboard Note Finder mode, Accidental Helper and Echo a Phrase shipped in `641e2c0`.
    See [plans/easy-wins.md](history/plans/easy-wins.md).
21. **Guitar Pro import (alphaTab):** spike done, see [plans/alphatab-spike.md](history/plans/alphatab-spike.md). Use alphaTab as a lazy-loaded file reader in the host (~242 KiB Brotli, parsing only), not its player. Next: try real `.gp5`/`.gpx`/`.gp` files, then the build (optional `frets` on `ExcerptNote`, `excerpts/guitar-pro.ts`, Tab Riff Trainer and Chart Play-Along).
22. **Score Player on phones, Pages and full page:** live in app `f164dba` and sandbox `d787201a` (6 December). Checked live in WebKit at iPhone 13 size: full page with the Exit bar, playing with the cursor, Exit. The Worker still has the old `REFERENCE.md` (AI builder won't know `lab.view` until a Worker deploy). Checked in Playwright (WebKit iPhone 13 and Chromium) and `score-player.spec.ts`. A person should try it on a real iPhone: Full page, scrolling with the cursor, pinch zoom on Pages.
23. **Friction review** ([plans/friction-review.md](plans/friction-review.md)): ranked suggestions for Library, Community, Templates and all 46 tools. Page-shell fixes are live in app `a8be41b` (`7e5241c`, `572c927`). Still to do: Templates/Community first screens, shared "More options" and Start→Stop in the SDK, per-tool items. Section 8 lists overlapping templates for Bryan to decide on.

## Decisions and gotchas

- **Tools can't open tabs; the app does it for video searches only** (9 December). The tool frame is `sandbox="allow-scripts"` (no popups), on purpose. `lab.openLink` (`link.open` request) goes through `openableLink()` in `packages/protocol/src/open-link.ts`: YouTube/TikTok search and video links only, rebuilt from their parts, for tools with `video` (or `youtube`), and only when the app sees a press in the tool (user activation + focus in the frame, as for `lab.view`). `window.open` with `noopener` returns null, so the app can't tell if a pop-up blocker stopped it: tools keep the copyable link. Widen the allowlist there, not by adding allow-popups.
- **Video panel layout is measured, not media-queried** (9 December). `VideoPanel` measures the tool frame and `video-layout.ts` decides side or stacked (`data-layout`), keeping the tool at least `TOOL_MIN_WIDTH` (360px); the player's height is 16:9 plus `controlsHeight()`, measured in the sandbox player page. If the player page's Practice playback box changes, re-measure. Everything after the video panel in `ToolFrame` sits in `.tool-frame-main` (display: contents unless the video is beside it). Playwright `fullPage` screenshots leave cross-origin iframes (tool, player) blank or stale below the fold; scroll them into view for real shots.
- **A former member's Community entry belongs to nobody** (9 December). Account deletion sets `ownerId: "former-member"`, `ownerName: "Former member"` on the person's `community/{id}` entries and nothing else; the rules allow only that update, and afterwards only an admin can delete the entry. Don't write code that treats `ownerId` as a real uid without `isFormerMember` (`services/community.ts`): no warn/ban, no profile lookups, no same-owner de-duplication.
- **Reduced motion kills every animation app-wide** (`global.css`: `*` gets `animation-duration: 0.01ms !important`). A "still working" sign must use its own `!important` rule there (the spinner fades) or changing text. Reasoning models stream nothing while they think (`reasoning.exclude`), so progress needs `onActivity` keep-alives, not only `onText` (9 December).
- **A broken stream doesn't mean a failed build** (9 December). Requests carry a `runId`; with one, the Worker doesn't abort on disconnect and records the outcome in `run_results`. Wrap any new AI stream in `withRecovery` (`apps/web/src/services/run-recovery.ts`) and show errors through `friendlyError`, never the raw message. Without a `runId` a disconnect still aborts, as before.

- **K plays C while a `<lab-keyboard>` is on screen (9 December, computer-keyboard piano).** The SDK's K start/stop shortcut gives way to the piano (`computerKeys.claims` in `ui/keys.ts`); Space still starts and stops. The app now forwards K, like the other piano keys, as a `piano-key` message with its keyup (`page-keys.ts`), not as a `key` message; old `key` messages with K still work in the sandbox. A keyboard that is only a picture needs `computer-keys="off"`.
- **Cloudflare can't send the welcome email for free (9 December).** Email Routing's `send_email` binding and Cloudflare Email Sending on the Workers Free plan only reach verified destination addresses (`E_RECIPIENT_PLAN_RESTRICTED`); any recipient needs Workers Paid ($5/month). Fine for the admin alert, not for users. Mail to users goes through Resend's free plan (100/day, hard stop, no overage); see [welcome-email.md](features/welcome-email.md).
- **Robots meta is never absent now (7 December, `claude/search-images-ff66df`).** Indexable pages carry `<meta name="robots" content="max-image-preview:large">`, others `noindex`, from `robotsContent` in `site-meta.ts`. Tests that checked `toHaveCount(0)` for indexable pages now check the large-preview value. Unrelated: `public.spec.ts` "signed out, you can still pick a rating…" fails on `63ee97fb` too (button says "Post review").

- **Rhythm grids (7 Dec, Bryan):** in `lab.patterns.rhythm()`, `-` after `.` (or at the start) lengthens the rest; it never reaches back to the note before the rest. No template relied on the old reading. See [ux-decisions-2026-12-07.md](archive/ux-decisions-2026-12-07.md).
- **Keep-score card needs accounts (7 Dec):** "Sign in to keep your score" on public tool pages shows only where Firebase sign-in is set up, so in a worktree without `.env.local` the e2e test only checks that nothing is asked. Run `ux-decisions.spec.ts` in the main checkout to see the card itself.
- **Code-split with `lazyChunk`, not bare `lazy()` (7 Dec):** `lazyChunk(() => import("./X"), (m) => m.X)` and `lazyRoute(load, pick)` (`app/chunk-recovery.ts`) turn a chunk missing after a deploy into a reload of the same address, or a "just updated" message; a bare `lazy()` shows "Something went wrong". Don't `preventDefault` `vite:preloadError`: the importer then gets an empty module.
- **Long Worker streams must be in `waitUntil` from the start (7 Dec):** Cloudflare cancels a request's unfinished promises when the browser disconnects. Settling only in `finally` stranded runs (slot or hold kept for 15 minutes, then a "busy" refusal). See [build-reliability.md](plans/build-reliability.md).

- **Screenshots of tools on phones (7 Dec):** Chromium's emulated `deviceScaleFactor: 2` doesn't reach the cross-site tool iframe, so the tool renders at half width (178px in a 356px frame). It's not a real bug; shoot phones in WebKit (`scripts/shots/`). And port 5283 is often another session's dev server: `reuseExistingServer` silently screenshots _their_ code, so pick unusual spare ports (5391/5392).
- **Motion (7 Dec, UI polish branch):** dialogs animate in (`dialog-in`, phone `sheet-in`), so specs that measure a dialog's box must `expect.poll` it (see `iphone.spec.ts` sheets). Buttons press with `translate`, not `transform`, so a module's own `transform` survives `:active`.
- **Rollback commits (7 Dec):** start the subject with `Rollback row` (or `Handoff`): the admin change log hides those as notes (`isHandoffNote` in `apps/web/src/admin/change-log.ts`), as Bryan asked.
- **Tables use `DataGrid`** (`apps/web/src/ui/DataGrid.tsx`; import from `ui/DataGrid`, not `ui/index`, so the grid stays lazy). Build columns in `useMemo` and use `initialSort`, not `sort`, or a re-render resets the user's sort; keep callbacks stable. AG Grid v36 DOM has no `.ag-center-cols-container`: in e2e use `.ag-row` for data rows and `.ag-cell-last-left-pinned` for the pinned column. Community has no master/detail, so row details go in a panel under the grid.
- **Design system (7 Dec):** style new UI with `apps/web/src/ui` components and the tokens in [design-system.md](design-system.md), and tools with the SDK `lab-*` classes; no raw colours, radii, font sizes or shadows in modules or templates. Old SDK class names are never removed (AI-made tools use them).
- **Agent worktrees (7 Dec):** `isolation: worktree` agents start at an old commit (`44ec3f6` here), not `main`'s tip: tell them to reset to `main` first. Symlinking the main checkout's `node_modules` makes `@practice-lab/*` (SDK, protocol) resolve to the main checkout, so an agent changing the SDK sees main's copy in its sandbox build, and `packages/protocol/src/secrets.test.ts` fails there (passes in the main checkout).
- **Clicks into a tool right after it grows (7 Dec):** opening Advanced or the tool's web fonts loading can resize the frame under Playwright's click; in specs use `press("Enter")` on the button instead.
- **Stop goes through `lab.sound.cancelScheduled()` (7 Dec):** sounds asked for more than 0.15 s ahead reach Web Audio
  only ~0.1 s before they're due (`packages/sdk/src/cancelable.ts`), and everything but drones plays through a music bus
  that Stop fades out. Code that schedules audio some other way won't be cut by Stop. An engine made inside
  `Tone.Offline` (lab.render.wav) hands everything over at once, since offline timers don't run.
- **Headless Chromium's audio clock can stall on this Mac (7 Dec):** `AudioContext.currentTime` barely moved, so every
  tool's Play hung ("Ready") in e2e. Running with `launchOptions.args: ["--disable-audio-output"]` (a temporary config
  that spreads `playwright.config.ts`) uses Chromium's fake output, which keeps time; analysers still hear the graph.
- **Local runs use the real Firestore (7 Dec):** the shared folder's `apps/web/.env.local` points the dev
  server at the live Firebase project, so big screenshot sweeps or e2e runs spend the live site's
  Firestore quota (ratings load on every tool page). Keep sweeps small, or run them from a clean worktree
  (no `.env.local`, so no Firestore).

- **Phones (7 Dec):** phone layout changes go in `@media (max-width: 720px)` (app) or `(max-width: 520px)` /
  `(pointer: coarse)` (tools). Full page's bar is the tool bar itself (`tool-bar.tsx`, `fullPage` prop: title,
  Reset, Exit full page). The website has no `viewport-fit=cover`, so `env(safe-area-inset-*)` is 0: fixed
  things at the bottom need a real gap (24px) or the iPhone's corners and home bar cut them.
- **e2e ports collide between sessions:** another session's dev server on your `E2E_APP_PORT` makes Playwright
  reuse it and test _their_ code. Check `lsof -nP -iTCP:<port> -sTCP:LISTEN` first, or pick an unusual port.

- **Touch-size minimums make round buttons ovals.** `global.css` and the SDK give every button `min-height: 44px` under `pointer: coarse`. A small round icon button needs `min-height: 0` (plus `aspect-ratio: 1; flex: none`) and an invisible `::after` ring for its target, as `.page-tip-mark` has. Fields under 16px zoom Safari; `global.css` forces 16px on touch screens (with `!important`).
- **Safari throws on `postMessage` to an origin it can't parse** (`capacitor://localhost`): broadcast to each allowed origin in its own `try` (`apps/sandbox/src/run.ts` `postTo`). In the iOS app the frame's first "ready" can't reach the capacitor origin this way; the app should speak first.
- **Mobile apps leave out AI (Bryan, 6 December):** the iOS and Android apps ship Library, Community and Templates; Calendar, Lessons, YouTube library and Live lessons only behind Settings → Beta features; the AI builder and every other AI feature are left out of the native build at build time. Details in [capacitor-app.md](plans/capacitor-app.md#what-the-app-ships-bryans-scope-6-december).
- **Sing-Back e2e fails on `main` (6 December):** `tests/e2e/takes.spec.ts:118` fails every run, both before and after Looper Pedal v3 (checked at `9d94616` in a clean worktree): after Next there is no "Recording a take" sign, or no Hear me button. Not investigated. It isn't `lab.takes.listen` (`890146d`): the Basic Pitch worker session (`1a224a5`) already saw it fail on a clean worktree of the commit before its own, and in failed runs the take is still recording at 0:15 (Sing-Back never ends the answer by itself). Under 6 workers, a few template tests (metronome, groove pads, rhythm reading) also lose presses into the frame; they pass with 2 workers.
- **Tests in a clean worktree with linked `node_modules` (6 December):** `packages/protocol/src/secrets.test.ts` fails there (the linked workspace package is the main folder's copy, so the module identity check differs) and passes in the main folder. Not a real failure.
- **Re-check the live release right before you deploy (6 December):** a clean worktree made earlier can be older than what's live. The Score Player app deploy (`f164dba`, 15:40) replaced the newer `62adb7d` (Full screen and Reset) for about ten minutes. Just before `deploy.mjs`, run `git fetch && git log --oneline -5 origin/main main` and read the top of `plans/rollback.md`; if anything newer went out, rebuild from current `main`.
- **Every tool has the app's bar (6 December):** `sandbox/tool-bar.tsx` draws Reset and Full screen (plus Open tuner
  where offered) above every `ToolFrame`; pass `toolbar={false}` to leave it out (the tuner popup does). Full screen
  reuses `lab.view`'s full page (`full-page.tsx`): a fixed cover at 100dvh, plus the Fullscreen API where allowed.
  Browser Back leaves it, via one extra history entry that Exit and Escape remove again. Reset asks first, then
  clears the tool's `progress` key (only that tool's) and restarts it. Takes and loops are kept.
  The built-in browser pane blocks the sandbox iframe on `127.0.0.1:5174`, so tools show blank there. Use Playwright for tool content.

- **Card thumbnails (5 December):** every `apps/web/public/social/*.jpg` needs a WebP copy in `social/thumbs/`.
  Run `npm run card-thumbs` after adding or replacing one; `practice-art.test.ts` checks for both files.
- **Build the live site with `apps/web/.env.local` present (4 December):** the `0f1526b` deploy was built from a folder
  without it, so the live site shipped with accounts off ("Accounts aren't set up on this copy") and nobody could sign in.
  `scripts/build-prod.mjs` now refuses to build without the Firebase names (`62178a8`). In a worktree, copy the file
  in (`cp apps/web/.env.local <worktree>/apps/web/`) without opening it.
- **Template previews (5 December):** each template has a screenshot at `apps/web/public/social/{slug}.jpg`
  (1200×630) for sharing and a 640×336 WebP for its card. Run `npx tsx scripts/template-images.ts [template-file ...]`
  against the local app and sandbox, then `npm run card-thumbs`. Bump `PREVIEW_REVISION` in `practice-routes.ts` when replacing the images so existing browsers request the new assets. `npm run social-images` draws the site icons and `social/home.png`.
- **The TURN relay reads the lesson room as the caller (4 December):** `POST /free/turn` needs `{ roomId }`,
  and the Worker reads `liveLessons/{roomId}` through Firestore's REST API with the caller's own ID token
  (`apps/worker/src/lesson-room.ts`), so Firestore's rules decide. It works because Firestore does **not**
  enforce App Check; turning that enforcement on would stop anyone buying the relay.
- **Clicking in a tool right after it redraws (e2e):** the tool frame resizes to its content, so a Playwright
  click aimed just after a component redraws can miss. Press Enter on the button instead (see the key
  signature writer test).
- **T3 delegation (4 December):** the coordinator assigns the work. Codex takes research, browser or application control, and small simple coding. Claude takes complex coding. Nothing is pushed or deployed unless the person asks.
- **Stripe API version:** the account is on **2020-08-27**. Don't use fields that only exist in newer API
  versions (e.g. a payment intent's `latest_charge`); read charges with `GET /v1/charges?payment_intent=…`.
- **Workers and `fetch`:** call an injected `fetch` on its own (`const send = options.fetch; send(…)`), never
  as `options.fetch(…)`; Workers throw "Illegal invocation". Tests use a strict fake that catches this.
- **Deploy with the script:** `node scripts/deploy.mjs worker` applies D1 migrations first;
  `node scripts/deploy.mjs app` compiles the Firestore rules first. It builds whatever is in the folder, so
  deploy committed code only; if another session's uncommitted files are present, ask before deploying.
- **Wrangler outside `apps/worker`** needs `--name practice-lab-free`, or it can't find the Worker.
- **The dev server** on http://localhost:5173 may already be running from another session; reuse it.
- **No money values in the UI** for credits (the person asked for this): no "$X of AI", no markup percentages.
- **Settings › Plan & billing** (`/settings#billing`) is its own view and holds everything about paying; the
  free-plan explanation lives there, not on the Library.

- **E2E beside another session:** `E2E_APP_PORT=5273 E2E_SANDBOX_PORT=5274 npx playwright test --output <yours>`
  starts its own servers (sandbox built into `apps/sandbox/dist-e2e-<port>`, Vite locks bypassed), so it
  doesn't share `test-results/` or the dev servers. `App.tsx` gained `ScrollToTop` (`da4d661`); page help
  merged beside it cleanly.
- **`lab.theory.noteName` spells sharps by default** since `53a406a` (live 3 December): `noteName(61)` is
  `"C#4"`, `{ flats: true }` gives `"Db4"`. Older templates that call `Note.fromMidi` directly still get flats.
- **`hidden` doesn't hide an element a tool styles with `display`** (`lab-keyboard` is `display: block` in the
  base stylesheet, a `.pads { display: grid }` too). New templates add `[hidden] { display: none !important; }`.
- **Run `npm ci` in a new worktree:** without its own `node_modules`, `@practice-lab/*` imports resolve to the
  main checkout's packages, so tests and typecheck quietly use the wrong code.
- **In a worktree without `apps/web/.env.local`**, `public.spec.ts` "posting asks you to sign in" fails: with no
  Firebase the local community store lets anyone post. Fixed in merge `08d8d3e8`: the test checks
  `hasAccounts(page)` from `tests/e2e/helpers.ts` and passes with or without Firebase.

- **Wrangler is pinned** (4.170.0, a dev dependency of `apps/worker`): run `npx wrangler …`, not
  `npx --yes wrangler@4`. Root `overrides` hold `@grpc/grpc-js`, `tar` and `ws` above their advisories; if
  `npm install` leaves a package where it was, use `npm update <name>` rather than editing the lockfile.
- **The app has a report-only CSP** (`firebase.json`). After a deploy, violations show in the browser console
  as "[Report Only]"; a new outside origin (script, frame, fetch) needs adding there and in
  `apps/web/hosting-csp.test.ts` before the CSP is enforced.

- **Lazy pages and templates** (mobile branch): a new page goes in `<Routes>` _and_ `LAZY_PAGES` in
  `App.tsx` (preloaded on landing, so the pre-rendered page isn't blanked). Template lists use
  manifests only (`?lab-manifest`, `apps/web/template-manifests.ts`, also in `vitest.config.ts`); a page
  that runs a template calls `loadTemplate(file)` or `useTemplateTool(file)`.
- **App Check is on demand:** every Worker request it guards must spread `await appCheckHeaders()`;
  `services/protected-requests.test.ts` lists them, so add a new one there.
- **E2E in a worktree without `apps/web/.env.local`:** `models.spec.ts` (the `/dev/models` comparison) and
  `public.spec.ts` "posting asks you to sign in" fail, because they need Firebase configured. Since merge
  `08d8d3e8` both pass without it too. rules.md still says to run them from the main checkout (Bryan's call to change).
- **Clicks inside a tool frame can land on the page heading** when the frame resizes during the click (Playwright
  scrolls to the button, the page jumps back). The trace's click point shows it (`templates.spec.ts:515`: y 121
  instead of 615). Press Enter on the button instead of clicking.

- **A worktree under `.claude/worktrees/` without its own `npm ci` imports `@practice-lab/*` from the main
  checkout's `packages/`** (uncommitted edits included): typecheck, tests and builds there can use the wrong
  SDK or protocol. Run `npm ci` in a worktree before deploying from it, or when your change is in `packages/`.

## Working rules

They are in [rules.md](rules.md).

## Log

- **9 December, App Review UGC items (branch `claude/app-review-ugc`, not merged or deployed).** (1) Block: on a creator's tool page, their profile, and beside each review and comment; hides their tools, posts, reviews and comments for the blocker (ratings still count). Stored in the `blockedPeople` setting (17 of the rules' 20 keys); Settings → Account lists them with Unblock. Guests now see Report, which asks them to sign in. (2) Reports email Bryan at once: `POST /free/report-alert` through the daily alert's binding, 5 a day per reporter, 30 in all, counted in `feedback_sends` (no migration). (3) Universal links: `/.well-known/apple-app-site-association` by rewrite, and `appUrlOpen` to React Router; live after A22. (4) Age labels: [proposal](plans/app-store-age-labels.md), choice added to A20. Checks: tsc, vitest 1546 (one failure, also on `main`: the admin chat's docs bundle is over budget because this file is ~262 KB; the fix is moving old Log entries to history), Playwright 25 (new `community-block.spec.ts`, community, settings). Not covered by tests: blocking on posts and profiles (they need Firestore), the email itself (logged without the binding), universal links on a device.
- **9 December, App Store prep (branch `claude/app-store-prep`, not merged or deployed).** The orchestrator's four App Store steps that need no Bryan. (1) [app-store-listing.md](plans/app-store-listing.md): name, subtitle, description, keywords, URLs, age rating (13+, UGC), App Privacy label (email, name, user ID, user content, support; linked; no tracking; the app has no analytics), review notes, and what's left. (2) Screenshots at 6.9″, 6.5″ and iPad 13″ (Library, Templates, a tool, Community), signed out. (3) [app-store-legal-draft.md](plans/app-store-legal-draft.md): Apple sign-in, on-device storage, the Safari view, the App Store terms; not in the pages. (4) Fixes: export-compliance key, arm64, `PrivacyInfo.xcprivacy`, delete-account wording without credits, and `MainFrameGuard` (the plan's bridge finding; a child frame's bridge call was dropped in the simulator while the app's own calls ran). Found while taking screenshots: Templates rows squeezed two-up on 440pt phones, and Share/? on the iPad status bar; both fixed. Checks: tsc, vitest 1507, Playwright 275 (templates, settings, page-share, phone-fit, iphone, shelf-phone). Still open before submitting: Block a user (1.2/4.7.1), age labels (4.7.5), universal links (4.7.4), A17, the Apple email relay for the welcome email, the home-screen name. Not checked: the guard on a real phone beyond normal use, the microphone in a tool frame.
- **9 Dec ~18:15, orchestrator:** Bryan's YouTube Riff & Solo Looper: Community copy published at version 3 (new `npm run tool -- publish`), then version 4 (Community too): Load passage with a YouTube search link opens the search in a new tab and says to paste a video's link, instead of "Paste a YouTube link first". Checked live on the Community page.
- **9 Dec ~17:50, orchestrator:** live at `f0d01bf0` (sandbox, Worker `eb212881`, app): `lab.openLink` opens a YouTube/TikTok search or video in a new tab after a press in the tool. Bryan's YouTube Riff & Solo Looper saved as version 3 with an Open in new tab button (`npm run tool -- push`, his request); its Community copy is still version 1 (he hadn't published v2), so the Community page doesn't have the button until he publishes v3. Checks: tsc, vitest 1507, full Playwright 677 + 1 known flake (friction-media TikTok, 6/7 alone, failed before this change too).
- **9 December, `lab.openLink` (branch `claude/open-search-link`, not merged or deployed).** Bryan asked for the looper's Make search link to open the search in a new tab. Cause: the tool frame has no allow-popups. New SDK call `lab.openLink(url)`: the app opens YouTube/TikTok search or video links in a new tab (`noopener,noreferrer`; the system browser in the native apps) only after a press in the tool; saved tool files open it themselves. REFERENCE.md documented. No templates use the pattern. Bryan's tool edited locally only (Open in new tab beside Copy, hidden where the SDK lacks the call); not pushed. Checks: tsc, vitest 1507, Playwright 30 (new `open-link.spec.ts`, plus video-panel-layout, media, youtube-library, full-screen, sandbox), and the edited looper at 1440 and 375 (throwaway spec). Not checked: Safari's handling of the activation (it may block the tab; the copy link stays), native apps.
- **9 Dec ~17:30, orchestrator:** live at `be557b71` (sandbox, app): video panel never squeezes the tool (stacks above below 360px), Full page mode with practice controls under the video, Esc closes it (checked live at 1670px on the Riff & Solo Looper Community page). Checks: tsc, vitest 1501, full Playwright 667 + 9 flakes that pass 3/3 alone. Next on `video-panel-layout`: Bryan's "open the search in a new tab" for the search-link tools.
- **9 Dec ~16:00, orchestrator:** live at `acbeaa7d` (app only): native Sign in with Apple and Google in the iOS app (merge `5aeb0dda` of `claude/native-sign-in` `216a2673`; Bryan tested on his iPhone), offered once at first launch, build shown in Settings › About. The website is unchanged (checked live: Settings shows "Sign in with Google", no chooser). Checks: tsc, vitest 1496, full Playwright 663 + 5 flakes that pass 3/3 alone. Bryan's: A17 (Apple key, for revoking on deletion) and A18 (Google consent screen app name). Video panel layout + full-page mode delegated to `video-panel-layout`.
- **9 December, video panel layout (branch `claude/video-panel-layout-f3073e`, not merged or deployed).** Bryan's YouTube Riff & Solo Looper squeezed to a ~130px strip at the largest player size: the tool bar was a flex-row sibling of the video. Now the tool and its bar are one column; the video goes above the tool when the tool would get under 360px (always on phones, at the largest size on desktop) and stays in view (sticky) beside a tall tool. **Full page** button beside Player size: the video across the window with Practice playback and markers under it; Esc (also from inside the player page, via a new `lab-video-key` message) or Exit full page. The tool's own HTML was fine (pulled, not pushed). Checks: tsc, vitest 1501, Playwright 112 (new `video-panel-layout.spec.ts`, media, youtube-library, friction-media, full-screen, mobile, iphone, excerpts-mobile). Not checked: Safari/iOS (controls height measured in Chromium), the native apps.
- **9 December, alert email on (`95158e28`, Worker `05cd0619`).** With Bryan: Email Routing enabled (no MX or SPF existed before, only the Firebase hosting TXT), his address verified, the binding added and deployed, he set `ALERT_TO` and `ALERT_FROM`. Gotcha: `wrangler secret put` outside `apps/worker` needs `--name practice-lab-free`.
- **9 Dec ~13:40, orchestrator:** live at `9f32f7a8` (rules, then app): deleting an account keeps its Community tools up as "Former member"; only admins can remove them. Checks: tsc, vitest 1483, rules 18, community/admin/settings/library e2e 51. Live check by the session (read-only): 16 entries from 2 owners, none orphaned.
- **9 Dec, Community tools survive account deletion (side session of the orchestrator; branch `claude/keep-community-tools-5216f2`, `7dbab0b0`; not merged, pushed or deployed).** Bryan: "When a user deletes their account their tools should not be deleted from the community." `removeAllBy` now anonymizes the person's entries (Former member, uid removed; ratings, tags, picture, `updatedAt` and link kept) and still deletes the reviews they wrote (a review's id holds the uid). Rules: the owner may make exactly that change, then only admins delete; `uid == 'former-member'` never owns anything. Admin hides Warn/Ban for former members; Community stops de-duplicating them by title; no author in the pre-rendered page. Settings' dialog, the Your data guide, Terms and Privacy updated. Checked: tsc -b, full vitest, rules suite (18, incl. an emulator run of `deleteEverything` with the real Firestore stores), admin-grids e2e. Live data (read-only, public API): 16 entries from 2 owners, none orphaned or malformed, no `underReview` strays; 1 review left on an unpublished tool. Deploy: rules, then app.
- **9 Dec ~12:45, orchestrator:** live at `432de21b` (sandbox, Worker `12bc75e2` with D1 0016 applied, app): computer-keyboard piano in the SDK (checked live: pressing F on Keyboard Note Finder answers "Yes, F."), welcome email (off until Bryan sets up Resend, human task A16), Functional Ear / Fretboard Finder test fixes. Checks: tsc, vitest 1481, full Playwright 665 + 3 flakes that pass 4/4 alone. iOS Debug build of `4033f08c` installed on Bryan's iPhone by the mobile app session. Music engine: band work on `claude/music-engine-34b074` (demo localhost:5383), Space plan on `claude/music-gen-c13cb4`; Bryan chose own Space + pre-made library; waits on his Hugging Face username and account date (hosting from day 31).
- **9 Dec ~11:00, orchestrator:** live at `87bf3245` (Worker `367a71e8`, D1 0015 applied; app): AI Auto model choice for every request, free included (Bryan); build progress visible on phones; builds recovered after the stream breaks. Earlier today, live at `264d2db6` (rules, sandbox, Worker `9489ab59`, app): phone score fit and admin template hide/delete. Checks: tsc, vitest 1456, full Playwright 663 (+2 flakes passed 3/3 alone) and 36 targeted after the free-Auto merge. Two pre-existing template test failures (Fretboard Finder :104, Functional Ear :76, from phone wave 2) sent to the mobile app session. Archived (Bryan's OK): delete-tone-row, paid-limit-fix, admin-template-hide, phone-score-fit, claude-tool-edit, tool-memory-ready.
- **9 Dec, GA key events (scheduled task, Claude in Chrome):** starred `free_builds_used` as a GA4 key event (property 566350845). `begin_checkout` is still not in Recent events, so no Ads import yet; nothing else touched.
- **9 Dec, computer-keyboard piano (side session of the orchestrator; branch `claude/qwerty-piano-1d0e5d`; not merged, pushed or deployed).** Bryan: everything that shows a piano keyboard plays from the computer keyboard, built into the SDK. `<lab-keyboard>` takes the DAW layout (Ableton / Logic Musical Typing): A S D F G H J K L ; ' white keys from C, W E T Y U O P black, Z / X octave, matched by `event.code` (letters drawn from the browser's layout map when it has one). Held keys sustain through a new additive `lab.sound.hold(pitch)` (attack now, returns the release), no auto-repeat retriggers, chords work; each press is the same `note` event as a click with `source: "keys"`, and every release (keys, pointer, MIDI) now fires `note-off`; `.held` lists keys down. Which keyboard plays: last clicked or focused, else the first on screen with `sound`; hidden, inert, outside an open dialog, or `computer-keys="off"` never. Leaves text fields, selects, contenteditable, `<lab-staff-input>`, modified keys and keys a tool `preventDefault`s alone. Faint letters and a "Computer keys play C4–F5 · Z / X" line with Hide letters (remembered per device) show only with a fine pointer or after a hardware key press, so not on phones. The app passes the piano keys (down and up) from the page around the tool (`piano-key` protocol message). Templates: Chord Change Minute v5 and Score Player v4 mark their picture keyboards `computer-keys="off"`; Keyboard Shapes v2 checks a chord held on the computer keys like MIDI. Docs: REFERENCE.md (shortcut section, `hold`, keyboard row), templates/README.md convention. Tests: typecheck, 1,432 unit (new `computer-keys.test.ts`, `page-keys.test.ts` cases), 214 Worker, new `computer-keys.spec.ts` (notes, chord, held/no repeat, octave, letters, R still rolls, keys from the app page, typing in a field doesn't play, Keyboard Shapes chord) plus the keyboard-related specs. Not checked: a real AZERTY keyboard, an iPad with a keyboard, Safari/Firefox by hand.
- **9 Dec, welcome email (side session of the orchestrator; branch `claude/welcome-email-f30bef`, not merged, pushed or deployed).** Bryan: "sending a welcome email to users who create an account." Researched senders (Cloudflare free = verified addresses only; chose Resend free). Worker: `welcome-email.ts`, `POST /free/welcome` (once per uid via D1 `welcome_emails` claimed before sending, verified email, sign-in under an hour old, 90/day, failures recorded and never retried, nothing without `RESEND_API_KEY` + `WELCOME_REPLY_TO`), `POST /free/admin/welcome-email` on/off (`worker_settings`), counts in `/free/admin/overview`; `auth.ts` passes email claims. App: `signIn` asks for it when `isNewUser`; admin Home card with Turn off/on; Setup item; privacy page mentions the email and Resend (updated date 9 December). Migration `0015`. Tests: 17 new Worker tests, admin-panel.spec. Not checked: a real send (needs Bryan's Resend setup, [A16](human-tasks.md#a16)).
- **9 Dec, phone score fit (side session of the orchestrator; branch `claude/phone-score-fit-fe0ef7`, worktree `.claude/worktrees/ag-grid-tables-fe8e7a`; not merged, pushed or deployed).** `<lab-score>` narrower than 520px puts a crowded passage on two or three even lines (at least two bars each, a tenth smaller, `%%staffsep 24`); wider screens unchanged (desktop screenshots byte-identical before and after for Sight-Reading Placement, Rhythm Reading, Wait-Mode Play-Along, Key Signature Reader). Sight-Reading Placement: tap pad 56px on phones; with the keys on screen a phone uses `layout="line"`. Key Signature Reader, grand staff on phones: Hear the key and Next beside the staff (single-key modes), staves closer (`%%sysstaffsep 16`), no name under the staff (the feedback names it), feedback 13px. REFERENCE.md changed, so it ships as sandbox → Worker → app. Checks: tsc; vitest 1414; phone-fit (2 new tests), mobile, iphone, templates, staff-reading, friction-reading/playalong/rhythm: 286 passed, 23 failed, all clock/audio tests that never start their clock; two of them fail the same way with the original files, so the Mac's audio is the cause, not this change (rerun before merging). Gotcha: in zsh `for f in $LIST` doesn't split a string variable.
- **9 Dec, admin template hide/delete (`claude/admin-template-hide-b28871`, not merged).** Bryan: "make all templates hide-able or deletable for a logged in admin". Hide/Unhide and Delete on every template card and page for admins, Admin → Messages → Templates to restore, audit-log entries. Stored in Firestore `templateCatalog/status` (public read, admin write; chosen over D1 because admin is a Firestore idea here). Hidden: out of lists, search, suggestions, the planner and the AI builder (browser and Worker, 1-minute cache) for non-admins, page noindex; deleted: pages redirect to /templates at run time. Sitemap and llms.txt follow on the next app build. Tests: unit, rules (14), live e2e `tests/live/template-admin.spec.ts`, root vitest, Worker, templates/library/about e2e. Not checked: the admin controls by eye on a phone.
- **9 Dec, mobile app session (via orchestrator):** Phones: every template fits one screen with settings in the Settings panel; uncommon setups fit too; Bryan's decisions in templates/README.md (8 December). Still open: native iOS rebuild and install on Bryan's iPhone (phone unplugged); a "Change with AI" suggestion so existing user tools get the panel; Sight-Reading Placement's 8 bars on one line and Key Signature Reader's grand staff on phones: fixed on `claude/phone-score-fit-fe0ef7` (entry above).
- **9 Dec, Claude (edit tools from Claude Code), live data change with Bryan's OK ("make the entire tool fit on an iphone screen", "go directly to the next interval"):** Fretboard Intervals (`fretboard-intervals-04b3fa`) pushed as version 5 with `npm run tool -- push`: quiz options and the interval picker in the phone Settings panel (`data-lab-settings`), whole neck at screen width on phones, auto-advance 1.5 s after a right answer and 3 s after a miss (Next skips). Community copy moved to version 5. Checked at iPhone 15 Pro size in WebKit (105px to spare before Start, after Start and after an answer) and on the live Community page at 375px. Keep change / Undo waits for Bryan in the Workshop.
- **9 Dec, Claude (edit tools from Claude Code):** `scripts/tool.ts` (`npm run tool -- list|pull|diff|push`) on `claude/claude-tool-edit-6be938`, not merged. Signs in with the stored `firebase login` inside firebase-tools (no token handled); IAM requests skip firestore.rules, so the script checks staff ownership itself and makes the tool's `updateTime` a precondition. A push saves the version with `replaces` (Workshop Keep change / Undo), moves the Community copy if it was the current version, and logs to `adminLog`, in one commit. Checks: `npm run test:tool-edit` 9/9 (emulators), tsc clean, doc links clean; live checked read-only (`list` 22 tools; pull and diff of Fretboard Intervals). Gotcha: Firestore REST returns map keys in any order, so the script writes manifests in schema order or `diff` shows noise. No live writes made.
- **9 Dec, AI auto model + build progress (branch `claude/ai-auto-model-progress-a899f9`, not merged, pushed or deployed).** Side session of the orchestrator. Bryan: "first call Opus 5.5 low effort to determine which model would best do the task". **Auto** is now the default model choice (no saved model = Auto) for tool builds, changes, fixes, lesson cleanup and the planner: `packages/generator/src/pick-model.ts` asks Opus 5.5 low (≤1,200 tokens, 20 s) and the request runs on the pick; the app shows "Auto chose X: why" with Choose a model. Failed or invalid picks use the default. Paid: picks among `PAID_MODELS`, charged inside the hold. **Free AI uses Auto too** (Bryan, 9 December: "Everything should use the auto picker. Not just paid requests."): `FREE_AUTO_MODELS` lists all six Auto models and the app always asks for Auto on free requests; `FREE_TIERS`/`FREE_ASSISTS` still set the counts and effort, and their models are the fallback. Each pick (~$0.01–0.03) is charged to the $15 free budget. Free AI stays signed-in only (checked: every `/free/*` route but `/free/offer` refuses signed-out and anonymous tokens). **Progress:** cause of the still spinner on Bryan's iPhone: `global.css` reduced-motion rule set `.spinner { animation: none }`, so with iOS Reduce Motion it never moved; now it fades. The character count was missing because reasoning isn't streamed (`exclude: true`), so no `progress` event came until the model started writing, often a minute or more on Opus high; keep-alives now repeat the count every 4 s, and the line shows "Thinking before writing", elapsed time, and a calm notice after 45 s quiet. The first build shows progress in the tool area too (phones). **"Load failed" (Bryan's iPhone: switched away from Safari mid-change, came back to "Load failed" though the tool was built):** the app now sends a run id with every request; the Worker keeps building after the stream breaks and stores the outcome in D1 `run_results` (migration `0015_run_results.sql`, kept a day). When the stream breaks, or the page comes back into view, the app asks `GET /free/run/:id` (or `/api/run/:id` locally): done → the new version shows; running → progress stays up ("Reconnecting…") and it asks every 3 s; failed → a plain message saying whether credits / a free request were used. Cancel goes through `POST /free/run/:id/cancel`. A build left running across a reload is collected when the Workshop opens. Browser network text ("Load failed", "Failed to fetch", "NetworkError") is never shown. Deploy: Worker **with D1 migration 0015** (the deploy script applies it) and app, plus an iOS app rebuild; no sandbox. Any order: an old Worker ignores `runId`, and the app then falls back to a plain message. Checks: tsc, vitest (root + Worker 219+), e2e `ai-auto-model.spec.ts`, `ai-progress-phone.spec.ts` (WebKit iPhone, reduced motion), `ai-stream-cut.spec.ts` (stream cut mid-build, server finishes). Not checked on a real iPhone.

- **9 Dec, mobile app session (via orchestrator):** Phones: every template fits one screen with settings in the Settings panel; uncommon setups fit too; Bryan's decisions in templates/README.md (8 December). Still open: native iOS rebuild and install on Bryan's iPhone (phone unplugged); a "Change with AI" suggestion so existing user tools get the panel; Sight-Reading Placement draws 8-bar passages on one tiny line on phones (SDK `<lab-score>`); Key Signature Reader on the grand staff is 12–32px too tall after answering.
- **9 Dec ~01:15, orchestrator:** phones second wave live at `95d71f2d` (sandbox, Worker `2f508eb8`, app): 23 more tools keep once-set settings in the phone panel; Wait Mode Play in time, Key Signature major+minor, Staff Writer grand staff and Interval Reader squeezed to fit. Checks: tsc, vitest 1410, 322 targeted e2e (Fretboard Finder :104 flaked once, 5/5 alone). Checked live at 390px: Wait Mode fits with Settings button. iOS app still needs a native rebuild for the panel.
- **9 Dec ~00:40, orchestrator:** all three parts live at `a3a8194c` (Worker `0ceee1c5`, D1 migration 0014 applied): Tone Row Matrix removed (live 301 to /templates), Fretboard Shapes two octaves, paid-limit fix (`content_refused` vs `paid_limit`, reason logged and kept, pause before failing), free AI needs an account (live: signed-out POST /free/build answers `401 signed_out`), musical random progressions, Your tools picture cards. Checks: tsc, vitest 1410, full Playwright 652 + admin-panel fix (exact link names) and 234 targeted. Bryan-approved live D1 change: December free budget (`free_budget` period `launch`) reset from 12922762 to 0 µ$ (1 change). Still Bryan's: add OpenRouter credit (balance $2.82, auto top-up off) and `npx wrangler secret put OPENROUTER_MANAGEMENT_KEY`; the free key's own $20/month OpenRouter limit is about $13 used.
- **8 December, Your tools page polish (`claude/tools-page-polish`, `cc8ffa4e`, not merged).** Orchestrator relaying Bryan: "This page does not look professional". Cards via `ToolCard variant="card"` in a `ToolGrid`; the Library preview keeps rows. All test ids kept; resume, tools-export, community, tool-picture, delete-restore, library and generate specs pass (50), new `your-tools.spec.ts`. Gotchas: a card's stretched link plus the hover lift (`transform`) makes each card its own layer, so the card with an open menu needs a higher z-index; Playwright screenshots catch menus mid-fade unless `animations: "disabled"`.
- **8 Dec ~23:10, orchestrator:** live at `fcf518b6` (rules and sandbox from `1b0f4ac0`; Worker `92783b26`): phone Settings panel with its regression fixes, every template fits one phone screen, tool memory (Firestore `users/{uid}/memory` rule deployed first). Full suite 660 passed, 1 flake (spaced-repetition FSRS, 4/4 alone). Checked live: Offbeat Click Ladder at 390px has the Settings button and fits; desktop unchanged. Earlier: iCloud had offloaded 8 repo files (dataless) and froze git; restored from git, Bryan set the folder to Keep Downloaded. OpenRouter account balance was $2.82 with auto top-up off, which is why paid AI said "reached a limit"; the Worker has no `OPENROUTER_MANAGEMENT_KEY`, so it couldn't see that (paid-limit-fix session).
- **8 December, docs cleanup (`ee680c9a`).** Bryan: "Do whatever you recommend". Removed his personal email from `history/ideation/ideas.md` and a third party's from `proposals/browser-daw.md`; repointed 4 links to sections moved into `docs/archive`. Removed the merged worktrees and branches `claude/admin-docs`, `claude/admin-docs-polish`, `claude/one-version`, `claude/mtn-gaps`. Gotcha: a `git status -z -uall` (pid 1663, not a session's) held `.git/index.lock` for over an hour; commits waited until it let go.
- **8 December, free AI accounts only (same branch, commit `18ac5c0f`, not merged or deployed).** Bryan: "you need to log in to get the two free uses." The signed-out visitor trial build is removed from the Worker (`visitor.ts`, `VISITOR_TIER`, `VISITOR_DAILY_BUILDS` gone; no sign-in → `401 signed_out`) and the app (Build opens the sign-in card: Sign in, or Use my own OpenRouter key). All copy says free AI needs an account (builder, How free AI works, Pricing, FAQ, build guide, page-help facts, architecture docs, credits.md). Budget reset prepared, **not run**: December's period is `launch` ($12.92 of $15 spent, $5.19 of it by visitors); the guarded statement is in the orchestrator's notes and runs only after this deploys. The free key's own OpenRouter monthly limit ($20) and the $2.82 account balance also cap free AI.
- **8 December, paid-limit fix (branch `claude/paid-limit-fix-51801c`, not merged, pushed or deployed).** Side session of the orchestrator. OpenRouter's account fell to $2.82 and paid requests failed as "Paid AI reached a limit": the pause at `UPSTREAM_STOP_USD` never fired because `OPENROUTER_MANAGEMENT_KEY` isn't set (confirmed with `wrangler secret list`, names only). Now: `refusals.ts` tells a 402 / key-limit 403 (`paid_limit`) from a 403 moderation refusal (new code `content_refused`, no refund/reward offer, free and paid); every failed run logs a `paid_failed` / `free_failed` JSON line (status, OpenRouter code, message, reasons; no prompt); D1 keeps the reason (`credit_holds.failure_reason`, **migration 0014, apply before the Worker**; free runs append it to `free_runs.error`); paid AI also pauses when the known balance is below the hold or stop line; `upstream.ts` reports `account: "unknown"` without the management key, shown on admin Home, `/free/upstream` (staff) and the daily alert. Docs: credits.md "Money limit or moderation refusal", human-tasks A8. Bryan still has to run `cd apps/worker && npx wrangler secret put OPENROUTER_MANAGEMENT_KEY`. No e2e covers the paid-limit notice.
- **8 December, tool memory readied (branch `claude/tool-memory`, not merged, pushed or deployed).** Side session of the orchestrator. Merged main in (formatting pass, phone panel, theory templates, Admin Docs); `<lab-shelf>` follows the phone rules (Score Player's Your scores goes into the Settings panel; an inline shelf scrolls in its own box; `tests/e2e/shelf-phone.spec.ts`). Firestore rule for `users/{uid}/memory` tested on the emulator for the first time (`npm run test:rules`): owner, other account, guest, admin, ids, sizes, shape, neighbouring rules; the tests found a negative file size was accepted, now fixed. Live suite `tests/live/tool-memory.spec.ts`: guest score moves on sign-in, second device sees it without its file, Kept by tools deletes it. Typecheck, vitest 1405, Playwright 650 passed (the 6 lasting failures are main's known panel regressions), live Chromium 21/21. Gotcha: Java is installed (Homebrew `openjdk@21`) but not on PATH; run `export PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH"` before the emulators.
- **8 Dec ~14:40, orchestrator:** ⚠️ `main` has the phone Settings panel merge (`2090eb91`, Bryan approved) but it is **NOT deployed**: the full suite found 7 real regressions (Video Loop "Clean rep (+1)" unreachable, `#advanced` left open, wait-mode 6px off, gap click practice report, flashcards #start moves). The App Store session is fixing them; nobody deploys from main until its fix is merged.
- **8 Dec ~13:50, orchestrator:** Admin → Docs round 2 + admin noindex live (merge `0b75a554`; Worker `6e0baec3` from `a6dba4ec`, app `38c83617`). Checked live: `X-Robots-Tag: noindex, nofollow` on /admin and /admin/docs (not on /), noindex meta in the page, Worker /free/admin/docs and `?path=../.env` answer 403 with the header. Full suite 603 passed; `today.spec.ts:4` (routine) flakes about 1 in 10 alone and `friction-intonation:178` under load, both not from this merge. Open for Bryan: two emails in docs (his own in history/ideation/ideas.md, a third party's in proposals/browser-daw.md) and 5 broken doc links (the viewer marks them).
- **8 December, Admin Docs round 2 (branch `claude/admin-docs-polish` at `d7f6e0b1`, not merged).** Bryan (iPhone screenshot): navigation rudimentary, HTML showing as text. Contents are nested folders with readable names, a search, and on phones a separate screen from the doc; HTML in docs goes through an allowlist sanitizer; Previous/Next in contents order; Related (links here, linked from here, same folder, broken links); folder links open the folder. Security: `X-Robots-Tag: noindex, nofollow` on `/admin`, `/admin/**` (firebase.json) and every `/free/admin/*` Worker answer, with tests (`apps/web/admin-noindex.test.ts`, Worker `app.test.ts`, e2e no docs request for non-admins). The Worker's docs list now carries each doc's links. Scan of docs/ with the admin-context secret patterns: no keys or tokens; personal emails in `history/ideation/ideas.md` and `proposals/browser-daw.md` (reported, not edited). Broken links: 4 to missing sections and `features/tool-memory.md`. Full vitest 1389 passed (only the known worktree `secrets.test.ts`); 7 Docs e2e and admin/public e2e pass.
- **8 Dec ~13:15, orchestrator:** every tool fits one phone screen, first wave, live at `9f3aa795` (merge `20566959`; sandbox, Worker `4d0a1d75`, app): Community tool pages open on the tool, SDK phone styles, AI builder fits phones, 20 templates, `tests/e2e/phone-fit.spec.ts` (ratchet for 15 templates still to fit; the App Store session is on them). Full suite: 600 passed, 1 failed: `staff-reading.spec.ts:32` (chord reader) flakes about 1 in 6 alone, clicking before the first question is ready; not from this merge.
- **8 December, Admin Docs polish (branch `claude/admin-docs-polish` at `d565c93c`, not merged).** Bryan: Docs "not clean". File list is a sticky card with folder counts, ellipsis titles, current-doc accent bar, old plans folded; doc header shows path, size, reading time and Copy link; docs with 4+ sections get an "On this page" outline; tables scroll inside the page with edge shadows; tidier headings, inline code and code blocks at a 72ch line length. Phones: the doc comes first, the list opens behind Browse docs. Dev: `/dev/admin?docs=real` renders the real `docs/` folder. Typecheck clean, 24 admin unit tests and 11 admin e2e tests pass; checked light/dark at 390 and 1280 px on README, session-handoff, rollback and 07-data-model.
- **8 December, musictheory.net gaps live (sandbox `f944273f`, Worker `2d874bb7-5c3d-4aee-81f7-b8a28a252a96`, app; all from `163ec1f1`).** Bryan: "expand the sdk to support all that functionality and create templates for what's missing … Deploy when done." SDK gaps 1–11 from the plan, the app's settings links and scored completion codes, and 11 templates (Interval, Chord, Scale and Key Signature Readers, Staff Writer, Keyboard Shapes, Fretboard Shapes, Note Ear Trainer, Theory Calculator, Staff Paper, Tone Row Matrix) plus Roman Numeral Decoder v3, written one agent at a time after two memory crashes. Full vitest and e2e passed before merge (only the known load flakes, each passing alone). Checked live at 375 and 1280 px: every new page loads, no sideways scrolling, no console errors. Branch and worktree `claude/mtn-gaps` removed with Bryan's OK (all of it is in `main` through `93f0fcfd`).
- **8 Dec ~13:00, orchestrator:** fixed the 11 unit tests the formatting pass (`588e0231`) broke: new CSP hash for the reformatted theme script (CSP is report-only, so nothing was blocked), `private-areas.test.ts` ignores whitespace (every marker still present), admin chat docs budget 320k → 360k so `wrangler.toml` fits (`573d97da`). Worker `2c211f7b` and app live at `274cf447`. Lesson: before a deploy read the vitest summary, not only Playwright's.
- **8 December, phones layout + Admin Docs live (sandbox, Worker `f05411a6-8254-4685-80c7-9982a4ada2fc`, app; all at `dd9879c4`).** Phones: Back/Share/? in the top bar, tool name in the tool bar, 44px tap rings, 20 templates fit one iPhone screen (merge `a884cba3`); desktop layout kept in Chord Voicing Lab, Chord-Change Minute and Groove Pads (`160c2ed9`, after the full suite caught Instrument/Smooth hidden in Advanced on desktop). Admin → Docs (merge `9fa0e712`): staff-only `/free/admin/docs` (unauthenticated GET 403, checked live). Full suite: 504 passed; 5 failed under load and all passed alone. Checked live: Chord Voicing Lab at 375px (one screen, name in the tool bar) and 1280px (Instrument above the chords). Rollback rows `dd9879c4`: sandbox `e67b3ed0`, Worker from `d631793d`, app `eb2c4bba`. The iOS Swift change (no element full screen) still needs a native rebuild.
- **8 December, Admin → Docs (merge `9fa0e712`, not deployed yet; the orchestrator deploys Worker then app).** Bryan: the entire docs folder readable from the admin panel, a new section called Docs; "Deploy when done", via the main chat. A seventh admin group, Docs (`/admin/docs`): the file list by folder with a filter, and the open doc drawn from Markdown (`marked`, raw HTML shown as text). The Worker bundles every `.md`, picture and PDF in `docs/` (`apps/worker/src/docs-library.ts`) and serves them only to `STAFF_UIDS` with `no-store` (`GET /free/admin/docs`, `/free/admin/docs/file`), so the docs never ship in the public site's files. Worker bundle 5.1 MB (2.0 MB gzip). All 124 real docs render; 868 doc-to-doc links resolve (2 point at `features/tool-memory.md`, not on main yet). Typecheck clean; admin unit tests and 14 admin e2e tests pass on the merge. Gotcha: `secrets.test.ts` fails in a worktree without its own `node_modules` (the shared package resolves to the main checkout's copy); it passes with `npm ci`. Docs show as of the last **Worker** deploy.

- **8 December, Community owner actions tidied (app `eb2c4bba`).** Bryan: Unpublish sat a third of the way across the card. Unpublish and Delete now share their own row at opposite edges on Community cards and on your tool's community page (which gains Unpublish, with a confirm, and puts the row last); the published list's lone Unpublish sits at the far right. New e2e checks the edges at 1280 and 390px. community, delete-restore and library specs 32/32. Rollback: app `2928aca4`.
- **8 December, deleted tools leave Community automatically (app `2928aca4`).** Bryan clicked Edit original on his Tab Riff Trainer entry (`exaxuqhknt-tab-riff-trainer-42a82d`, tool id `tab-riff-trainer-42a82d`) and got "Tool not found". Cause from the code (his data not looked at): no path renames a tool's id, so its original was deleted before delete unpublished (before app `2200850d`), or trashed by `useDeleteTool` when `community.get` failed or was hidden by the Tab Riff Trainer flag; and the entry page showed Edit original without checking the original exists. Fix above (Current state). Tests: unit tests for `unpublishOrphans`, two e2e in `community.spec.ts`; typecheck, vitest 1263 pass, community 16/16, library + delete-restore 15/15. Gotcha: an owner with published tools and an empty library (both lists) is skipped on purpose, so such entries need Unpublish by hand.
- **8 December, delete and restore tools + Your tools order live (app `c8ce3cef`).** Soft delete with Recently deleted (30 days), delete from the tool page, Workshop, library cards and Community page (merge `87c37fac`); Your tools lists the most recently edited or created first (merge `2081e09f`). Full run on main: typecheck, vitest 1260, Playwright 501 (resume.spec card-menu test updated for the new Delete… item; vibrato coach passed alone). Rollback row `8943e48d`: app `2200850d`. Also new: `scripts/heavy.sh` (one heavy run at a time) and muted test browsers (`tests/mute.ts`).
- **8 December, docs archive finished (orchestrator, after Codex stopped).** Codex split the finished parts of 9 plans into `docs/archive/` and moved two finished plans there (`77b15350`, committed by Bryan). Added the missing index `docs/archive/README.md`, linked it from docs/README and history/README, fixed the links to the two moved plans (README, human-tasks, design-system, this handoff), and took UX decisions off the In progress list. `docs/proposals/` was not changed (proposals are ideas, not plans with finished steps).
- **8 December, delete and restore tools (branch `claude/wonderful-varahamihira-9cd885`, `cde4e87d`, not merged or deployed).** Bryan: delete wherever you view your own tool, with an Are you sure modal, and a Recently deleted that restores tools for 30 days. `ToolRecord.deletedAt` (soft delete) in both stores; `list`/`get`/`current` hide deleted tools, `listDeleted`/`trash`/`restore`, `purgeExpired` on `/` and `/tools`. One hook, `tool/useDeleteTool.tsx`, used on the tool page, Workshop, `ToolCard` ⋯, `CommunityToolPage` and Community cards; a published tool is always unpublished first ("Delete and unpublish"), restoring doesn't republish. Export leaves deleted tools out; imports over their ids make copies; guest-to-account move keeps them deleted; Delete all clears them. Also fixed `moveDeviceTools` returning 0 without a progress callback (`onProgress?.(++done)`). Docs: `07-data-model.md`. Tests: typecheck, vitest 1260 pass, `delete-restore.spec.ts` (5, fake clock for the purge) plus library, community, tool-export, tools-export, tool-picture, settings specs 39/39. Gotcha: under parallel e2e load the Community tool page can drop a dialog opened right after it loads; the spec retries opening it.
- **8 December, Community showed deleted tools (branch `claude/community-deleted-tools-4bd840`, merged `a82a5adf`, deployed by the orchestrator, rollback app `e67b3ed0`).** Cause: deleting a tool (`ToolPage` remove, Settings "Delete all tools") removed `users/{uid}/tools/{id}` only; the separate `community/{publishedId}` doc stayed, so the card, `/community/<id>`, the next build's prerendered page and the sitemap kept it. Fix: the tool page's delete unpublishes first (dialog says "Delete and unpublish"; if unpublishing fails nothing is deleted); `deleteAllTools` takes an account and calls `unpublishTool`; already-orphaned entries: `OrphanedNotice` on /community shows the owner their entries whose tool isn't in their library, and **Take them off** unpublishes them (only the owner can tell, libraries are private; nothing is removed without that click). Ratings and other people's copies stay. No rules change (owners could already delete their entry), no Worker change. Tests: `unpublishTool`/`orphanedEntries`/`deleteAllTools` unit tests, two e2e in `community.spec.ts`; typecheck, vitest 1250 pass, community e2e 15/15 (other community tests flaked only under full parallel load and pass alone).
- **8 December, field names above dropdowns on phones live (sandbox `ca962c4a`, app `e67b3ed0`).** Bryan: "Riff" in plain text beside a bigger dropdown looked wrong on a phone; fix it in all tools. One SDK rule (≤520px) stacks every label-plus-dropdown/text field in the tools' label style; screenshots of all 41 templates at 375px checked. Tests: typecheck, vitest 1243 passed; full e2e 491 passed, 4 failed (models and public need `.env.local`; fretboard finder and the TikTok loop failed under load and pass alone).
- **8 December, passage picker in full screen and on Community pages (branch `claude/tab-import-mobile-7cf891`, merged `9a8b2778` and live as app `3d9a08e7`, rollback app `61ed8590`; checked on the live site at 375px in full screen; 107 related e2e tests pass; app only, no sandbox or Worker change).** Bryan saw no Import for Tab Riff Trainer on his phone. At 375px the page itself shows it; it was missing after Full screen (the picker sat outside the full-screen cover) and on a tool's Community page (no picker at all). Now `excerpts/passage-slot.tsx` draws the picker once and moves it under the full-screen bar while the tool is full screen (`ToolFrame` `onFullPageSlot`; the long hint is hidden there and the box scrolls at 45dvh), and `CommunityToolPage` gets the picker (choice kept under `community:<id>`). Spec `tests/e2e/excerpts-mobile.spec.ts`. Gotcha: the picker comes from the app but only for tools whose own manifest says `"excerpt": true`; a Tab Riff Trainer copy saved before 6 December (`d036e8da`) lacks it and gets no Import.
- **8 December, search thumbnails round 2 live (app `61ed8590`).** Bryan still saw no image in Google results. The search-images session checked the live site as Googlebot: favicon (48×48 .ico plus PNG/SVG), og:image, max-image-preview, image sitemap and robots are all correct. The gap is that home, About, practice and community pages have no `<img>` in the first HTML (removed on purpose 4–7 Dec). The fix adds no visual change: JSON-LD `primaryImageOfPage` on every page with a picture (`407c294d`, merged `9cdc0d29`). Vitest 1247 pass. Rollback: app `d48fd6dc`. Bryan's part is A4 in human-tasks (request indexing, resubmit the sitemap); the visible-picture decision is noted there.
- **8 December, every tool card has a picture.** The Community copy of Fretboard Intervals (version kind `copied`) was the last tool without one; `wantsThumbnail` now pictures any tool with none, copies included (`7c0b9c49`, already live via `ba05f2d5`/`d48fd6dc`). Opened it on the live site: /tools now shows 17 of 17 with pictures. No deploy needed.
- **7 December, invite link share menu live (app `d48fd6dc`).** On a live lesson, Share now sits beside Copy for the invite link. It opens a menu with Text message (`sms:`), Email (`mailto:`), WhatsApp, Telegram and Copy link, plus the phone's own share sheet where there is one. Nothing leaves the page. The page header Share now uses the same `ShareMenu` (`apps/web/src/app/PageShare.tsx`) and flips left near the screen edge. Checks: typecheck, vitest 1243, Playwright 490 (3 timing tests passed when rerun alone), live suite 47 (new invite test in all 3 browsers). Rollback: app `ba05f2d5`.

### 7 December ~23:15 UTC, Claude (three failing e2e tests)

- Branch `claude/e2e-three` (`bd2c640e`), merged into `main` 8 December with Bryan's OK as `08d8d3e8`; not deployed (nothing live changes). On merged main, with Firebase configured: typecheck and the three tests twice each pass. All three failed only in worktrees or under load; all three pass on the main checkout.
- `public.spec.ts:41` (test was wrong): without `.env.local` there are no accounts and reviews stay on the device, so the button rightly says "Post review". The test now expects the label for the setup it runs in.
- `models.spec.ts:34` (app was too strict): `/dev/models` refused the whole page without Firebase, though local `npm run bench` files don't need it. It now lists and plays them; starting, saving, importing and scoring stay Firebase-only.
- `templates.spec.ts:515` (test was wrong): the time-mode Start click missed (page scrolled back as the frame resized); it presses Enter now. Every earlier failure folder showed the same `expected.length` 0.
- Checked in the worktree (no `.env.local`): each test passed twice (one worker), plus all of `public.spec.ts` and `models.spec.ts`, typecheck, admin unit tests. Not checked: the two with Firebase configured after the change (the Firebase paths are unchanged), a full e2e run.

### 7 December ~22:20 UTC, Claude (one version per tool)

- Bryan: an AI change should be approved or discarded, one version per tool. Built on `claude/one-version`, merged `c30cd5ec`, deployed app `ba05f2d5` on his "Just deploy when done".
- Full browser run on the branch: 482 passed; of 10 failures, 7 pass on rerun. Still failing, outside this change (not touching tool versions): `public.spec.ts:41` ("Sign in to post" shows "Post review"), `models.spec.ts:34` (`bench-run` never appears on `/dev/models`), `templates.spec.ts:515` (wait-mode play-along). Worth a look by whoever owns them.

### 7 December 2026 · Bryan / Mac, desktop app (tool memory)

- Bryan asked for memory in the SDK, so tools can keep progress or files between sessions, in an organized and safe way, with one simple interface. It's built on `claude/tool-memory` (`9fbc4f5f`), not merged; see Work in progress and [tool-memory.md](features/tool-memory.md). Files stay on the device; syncing them would need Firebase Storage set up by Bryan, which is a follow-up there.

### 7 December 2026 · Bryan / Mac, Codex desktop (Guides header image)

- Deployed the /guides header illustration removal as Hosting app `cad62be2`. Typecheck, app and Worker unit tests, and two focused Guides browser checks passed. Live Chromium confirmed the heading and guide card images still render at 900px and 390px, with the header illustration removed and the social image metadata retained.

### 7 December 2026 · Bryan / Mac, desktop app (orchestrator: combined release live; hold lifted)

- The competitor-research test fixes (`f6fea916`, merged `c7de5a18`) came in alongside UI polish (`ceb1f337`) and Codex's status visibility (`9cbe52c7`). The first full run overlapped the Codex merge, so I reran it on `061d65ae`. Typecheck and 1,239 unit tests pass. Playwright: 490 passed, and 3 `timing.spec.ts` tests failed under load but passed alone twice each.
- **Deployed** sandbox `519927e0`, Worker `13d58a65-6597-439c-b058-3602ba69f76b`, then the app from `ef6c90ac` (live `deploy-meta.json` shows it; only docs changed since the tested commit). IndexNow sent 6 pages. Checked live: the home, templates, community, practice and guides pages load, the Worker's `/free/offer` answers, and the sandbox serves `/run`. The deploy hold is lifted.
- For Bryan ([human-tasks.md](human-tasks.md) A12): sign in and open the four tools that still have no picture.

### 7 December 2026 · Bryan / Mac, Codex desktop (loading and status visibility)

- Web status visibility is ready on `main` (merge `9cbe52c7`, UI commit `4db21f7`). Shared loading strips use a larger spinner, stronger text and a marigold edge, with a static ring under reduced motion. Workshop has matching completion and error notices. The reload banner uses the same highlight.
- Bryan asked to include this in the combined release. The production hold stays in place. This change needs Hosting only. Typecheck, 1,239 unit tests, 198 Worker tests, and Workshop browser tests passed. The tests linked to the release hold passed on a focused rerun, along with an intonation test that timed out in the parallel run. Previewed a mocked Workshop update in desktop light mode and phone-width dark mode. No live browser checks for this change.

### 7 December 2026 · Bryan / Mac, Codex (growth and conversion research)

- Updated the existing exposure, evidence, monetization, outreach and runbook docs. Four phases start with AI-run QA and reliable telemetry. Verified the public app at `e177d6b5`, six routes on Chromium at 390 and 1440 px, silent-bar Start/Stop and 75 sitemap URLs (19 community tools). Found checkout intent fires before session creation, browser purchase depends on an unverified return, and tab-based practice deduplication misses some repeat use. Published founder and educator accounts support the teacher-assignment and playable-guide tests. Private dashboards and Practice Lab testimonials await first-party inputs. Docs and link checks only. No outreach, ads changes or deploy.

### 7 December 2026 · Bryan / Mac, desktop app (Claude) (admin change log on Home)

- The admin change log moved from System to the bottom of the admin **Home**, open to start with (`AdminHome.tsx` renders it in `HomeView`, so `/admin` and `/dev/admin` both show it; `#changes` links go to Home). Behaviour unchanged: paged, searchable DataGrid, New badge, notes checkbox, Details. `admin-panel.spec.ts` opens it from Home, and the layout test waits for its table before the Home shot. Typecheck, 1,239 unit tests and all 6 `admin-panel.spec.ts` tests pass. Commit `df393d2c`, merged as `3faa54e1`. **Not deployed**: held by the orchestrator's hold; its combined app deploy carries it. Phones: the grid pins the date and scrolls the rest sideways (the DataGrid's design, as it was under System).

### 7 December 2026 · Bryan / Mac, desktop app (Claude) (UI polish, branch only)

- Audit of 15 pages × phone/desktop × light/dark (60 screenshots, no sideways scrolling), proposal with before/after in [proposals/ui-polish.md](proposals/ui-polish.md), built through tokens: `global.css` (`--shadow-xs`, `--edge`, `--ease-out`, `--dur-1..3`, notices, disabled primary, links, `text-wrap`, dialog motion, reduced motion), `Sidebar.module.css` (marigold marker), `ToolFrame.module.css` (lighter bar), `design-system.md`, and `scripts/shots/` (screenshot harness). `iphone.spec.ts` sheet test now polls (the sheet slides up). Bryan then clarified that theme changes are optional, so the palette (both themes) and the SDK stay unchanged: a warm graphite dark was tried and reverted (listed as an option in the proposal). Typecheck and 1,215 unit tests pass; full e2e 472/483 on spare ports: `models` and the `public` sign-in test need `.env.local` (known), and four audio/lesson tests were flaky under load and pass on rerun (Song Chord Map 4/4 serially). Commit `0ed0723`. Not merged or deployed.

### 7 December 2026 · Bryan / Mac, desktop app (orchestrator: cleanup)

- Bryan defined "cleanup": deploy, document, push and archive, for every sub chat (saved to memory).
- Merged `claude/template-competitors` as `f1625318`. Typecheck, 1,238 unit tests and 198 Worker tests pass. Playwright: 488 passed, 4 failed. Two passed on rerun; two fail every time (`templates.spec.ts:394` reads the old `current.degree`, and `competitor-templates.spec.ts:233` can't tick `#fixed`). Sent back to its session. **Not deployed**: a hold is in In flight.
- Archived "UX decisions" and "Live lessons" (both merged and live). "Google thumbnails" is open on Bryan's screen, so the app kept it. Still open: Misc tasks (the parent session), "Improve templates and SDK from competitor research" (fixing), and "Make the UI impeccable" (waiting for Bryan). Exposure, Monetization and "Find why AI builds fail" were already archived.
- Pushed `main` to GitHub (Bryan: cleanup includes push).
- Bryan to do: Search Console (resubmit the sitemap, request indexing for the homepage and `/guides`), a two-device live lesson with the pop-out window, "Sign in to keep your score" with a real sign-in, and Cloudflare Email Routing for the alert email.

### 7 December 2026 · Bryan / Mac, desktop app (orchestrator: search thumbnails live)

- Bryan asked why Google shows no thumbnail or icon for his results, then said "Yes, send it". The new session "Google thumbnails" built `claude/search-images-ff66df` (`6ab41179`), merged as `ea645dfe`. Typecheck, 1,226 unit tests and the community, public and UX specs (23 of 23) pass.
- **Deployed app** from `e177d6b5`. Checked live: indexable pages say `max-image-preview:large`, `app.html` still says noindex, and sitemap.xml has the image namespace with 66 `<image:loc>` entries across 75 URLs. IndexNow sent 1 page.
- Bryan to do: in Search Console, request indexing for the homepage and `/guides`, and resubmit the sitemap. The generic globe icon is Google's slow favicon refresh after the domain move; the favicon setup itself is correct.

### 7 December 2026 · Bryan / Mac, desktop app (orchestrator: UX decisions and live pop-out live)

- Merged `claude/ux-decisions-893fcf` (`c7dce57a`) and `claude/live-float` (`ee66a3da`, from Live lessons). Typecheck and 1,220 unit tests pass, and the Worker suite passes (198). Full Playwright: 480 passed; `media.spec.ts:61` failed (known), and `templates.spec.ts:515` passed alone. Live suite: 44 passed, 13 skipped. Community, public and UX specs: 22 of 22.
- **Deployed** from `46cf27fb`: sandbox `88c46818`, Worker `36d8d7b0-cb88-48db-938a-c03ffce6ad72`, then the app (live `deploy-meta.json` shows `46cf27fb`). IndexNow sent 8 pages. Checked live: a practice page's H1 is the short tool name and its `<title>` is unchanged. Rollback rows added. Branches kept.
- Not checked live: the keep-score card's sign-in-and-move flow, and the pop-out call with two real devices (Bryan).

### 7 December 2026 · Bryan / Mac, desktop app (orchestrator: reported tools out of search live)

- `claude/reported-out-of-search` (`6f934c1`, Exposure) merged as `b437908`. Typecheck, 1,215 unit tests and the rules dry run pass. Playwright: 474 passed; `media.spec.ts:41` failed (known), and 4 others failed under load but passed alone twice each (`community.spec.ts:105`, `friction-ear.spec.ts:190`, `merge-note-reader.spec.ts:118`, `quick-wins.spec.ts:6`).
- **Deployed** rules, then the app, from `17133f4e` (live `deploy-meta.json` shows it). Rollback rows added. The branch is kept.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, template competitor research)

- Triaged all 41 templates (8 worth improving, 33 left alone, a reason for each), researched competitors and open-source trainers, and built the improvements on `claude/template-competitors` (`86e9b85`). See [template-competitor-research.md](plans/template-competitor-research.md). Not merged or deployed. Not checked: real audio by ear, real pitch detection beyond the fake A4 mic, iPhone WebKit, MIDI.
- Gotcha: `lab.sound.drone` takes `"221.000Hz"` strings for exact frequencies; bare numbers below 128 are MIDI, so low pure-tuned drone notes must use the `Hz` form.

### 7 December 2026 · Bryan / Mac, desktop app (orchestrator: paid hold decisions live)

- Bryan answered the pending decisions form: build hold about $2, a paid retry after a drop within the hold, only the known cost charged, visitor fixes outside the daily limit, server rendering not now, reported tools out of search, public page scores ask to sign in, a short name in the tool with search titles kept, no separate mic screen, the mic sign over the frame on phones, other YouTube link forms accepted, and "-" after a rest extends it (after a template check).
- `claude/paid-hold` (`d69f5f9`, from "Find why AI builds fail") merged into `main`. Typecheck, 1,215 unit tests and 198 Worker tests pass. **Worker deployed** from `9a2b436`: live version `d2f90a16-d12e-43ad-b684-a0ce571f259c` (roll back to `8f92cbbf-3644-4c0a-b4c7-92233b77788f`); `/free/offer` answers. Branch kept, not deleted.
- Exposure: `claude/reported-out-of-search` (`6f934c1`) is ready for review; it needs rules, then app. UX decisions 7 to 12 are with the new session "UX decisions" (`ux-decisions` worktree).

### 7 December 2026 · Bryan / Mac, desktop app (Claude, UX decisions)

- Built Bryan's six UX decisions on `claude/ux-decisions-893fcf` (not merged, pushed or deployed): sign-in-to-keep-your-score card on `/practice` and `/community` pages, the practice page H1 is the tool's short name (search titles unchanged), clearer mic note and no separate mic screen, the Listening sign floats over the tool on phones, more YouTube link forms (`youtubeVideoId`), and `-` after a rest extends the rest. Template audit: nothing used `.-`. Typecheck, unit tests and the related browser specs pass on spare ports, (476 passed in the wide run; `library.spec.ts:50` passed on rerun) except the known `.env.local` ones (`public.spec.ts` rating sign-in, `models.spec.ts`) and `media.spec.ts:41` (Song Chord Map, "media.transcribe timed out"), which fails the same way on the base commit `ef110d7`, so it isn't this branch. Not checked: the keep-score card itself in a browser (needs Firebase sign-in), and a real phone. Details: [ux-decisions-2026-12-07.md](archive/ux-decisions-2026-12-07.md).

### 7 December 2026 · Bryan / Mac, Codex (release checks deploy)

- Merged `codex/release-checks` into `main` and published app `354e367` to Hosting. Firestore rules compiled in the dry run. Verified the live version marker and loaded `/`, `/new` and `/pricing` in Chromium without page errors.

### 7 December 2026 · Bryan / Mac, Codex (release checks)

- On `codex/release-checks` (`7f192bd`), two signed-in Chromium tests passed with Firebase emulators, mocked Worker/checkout, and event capture at the sender. Run with `npx playwright test -c playwright.funnel.config.ts` with Java on PATH. Verified build failure reporting, the once-per-tab limit event, the starter-pack payload and redirect. Live GA4 receipt and Stripe remain unchecked.
- Cold homepage at 390 px on `b55e9a2`, using the existing synthetic measurement script and including idle downloads: 339.7 KiB Brotli, 39.7 KiB above budget. The Firestore chunk accounts for 142.4 KiB. Hosting transfer size remains unchecked.
- UX batches 2 and 3 plus import and Sing-Back: 24 Chromium checks passed. iPhone WebKit: 83 passed, three batch 2 assertions failed. The Flashcards jump reproduced on three touch retests. The count-in passed three touch retests. The shortcut test expects a mouse-only badge on a touch device. Microphone signal was checked in Chromium with a fake input. No physical device check.
- Typecheck passed, with 1,208 root unit tests and 191 Worker tests passing. No product changes or deploy.

- **7 December 2026 · Bryan / Mac, desktop app (Claude) (reported community tools out of search, branch `claude/reported-out-of-search`).** Bryan's form answers: "Community server rendering: Not now · Reported tools out of search: Yes". Built: `underReview/{publishedId}` (new rules match), created by the first report (people or the publish-time automatic check); while it exists the tool page says `noindex` and the build leaves it out of the sitemap and `llms.txt`; Admin → Moderation deletes it on Unpublish, or on Dismiss once no other report is open, and marks tools whose reports predate it. Server rendering decision and reason recorded in `docs/features/search-and-indexing.md`. Deploy needs **rules first, then app**. Rules dry run compiles; typecheck; services unit tests 191 passed; `community.spec.ts` + `admin-panel.spec.ts` 18 of 19, the one failure `community.spec.ts:105` line 124 (`open-copy`) flakes the same way with `main`'s page (2 of 6). Full Playwright suite not run. Not deployed, not pushed.
- **7 December 2026 · Mac, Claude (orchestrator): stale-chunk fix live (app `93439c4`).** Bryan pressed Create on the Library and got a broken page; cause: a deploy replaced the chunks under his open tab and the 60 s reload guard showed "Something went wrong". Merged `claude/stale-chunk-fix-621297` (`090abc5`). Typecheck, 1208 unit tests and 475 browser tests passed (no failures). The first deploy with the new step kept 71 files of the live deploy; checked live: the previous deploy's chunk is still served (200), the one from two deploys ago is gone (404), as designed. Not yet seen: `ReloadOnNavigate` on a real tab across two deploys. Rollback row (roll back to `f301528`). Not pushed.

- **7 December 2026 · Mac, Claude (orchestrator): bug hunt 5, community search, UX batch 2 live.** Bug hunt 5 (merge `9b30a7a`): sandbox `b7116ca7`, Worker `201ac440`, app `d828e27`. Then Live lessons deployed its follow-on itself (app `62a34e2`). Then community search (`claude/community-seo`), UX batch 2 (`725e04a`) and an admin chat docs order fix (`f301528`: `wrangler.toml`, `firebase.json` and `firestore.rules` had been squeezed out of the bundle by the longer live-lessons doc; `admin-chat.test.ts` passes again): sandbox `e65bd1a2`, Worker `dbb46f09-942b-48f0-a992-51be24280dd7`, app `f301528`; the deploy sent IndexNow 23 changed pages; `/llms.txt` and sitemap `lastmod` are live. Tests on merged main: typecheck, 1189 unit, 190 Worker, browser 471 passed (2 flaky, passed on rerun), live suite 38 passed. Waiting on Bryan: the community search decisions (AI crawlers in robots.txt, author name, rating minimum, reported tools, server rendering) in [search-and-indexing.md](features/search-and-indexing.md); Search Console resubmit and the Rich Results Test; the bug hunt 5 decisions (paid retries, visitor fixes count). The branches `claude/build-reliability`, `claude/live-precall`, `claude/community-seo` and `claude/ux-batch-2` are merged; their worktrees go only with Bryan's OK. Not pushed.
- **7 December 2026 · Mac, Claude (orchestrator): UX batch 3 live (app `c8f6446`).** Merged `claude/ux-batch-3` (`b55e9a2`): mic level bar, Sing-Back's why-not-heard, import on practice pages, steadier neck, song tempo share, string numbers. Sandbox `7d4cf57c`, Worker `8f92cbbf-3644-4c0a-b4c7-92233b77788f`, app `c8f6446` (rollback row; kept 75 live files for open tabs). Typecheck, 1208 unit, 191 Worker; browser 473 passed, 5 failed under load, all 5 passed alone. Bryan's decisions from the batch: where public-page scores live, one short tool name everywhere, a separate Allow-microphone screen, the mic sign's 37 px on phones. Archived (Bryan: "Archive chats that are completely done"): Fix refund bugs, Never show a broken page, Monetization fixes. Not pushed.

- **7 December 2026 · Mac, Claude (orchestrator): stale-chunk fix live (app `93439c4`).** Bryan pressed Create on the Library and got a broken page; cause: a deploy replaced the chunks under his open tab and the 60 s reload guard showed "Something went wrong". Merged `claude/stale-chunk-fix-621297` (`090abc5`). Typecheck, 1208 unit tests and 475 browser tests passed (no failures). The first deploy with the new step kept 71 files of the live deploy; checked live: the previous deploy's chunk is still served (200), the one from two deploys ago is gone (404), as designed. Not yet seen: `ReloadOnNavigate` on a real tab across two deploys. Rollback row (roll back to `f301528`). Not pushed.

- **7 December 2026 · Mac, Claude (orchestrator): bug hunt 5, community search, UX batch 2 live.** Bug hunt 5 (merge `9b30a7a`): sandbox `b7116ca7`, Worker `201ac440`, app `d828e27`. Then Live lessons deployed its follow-on itself (app `62a34e2`). Then community search (`claude/community-seo`), UX batch 2 (`725e04a`) and an admin chat docs order fix (`f301528`: `wrangler.toml`, `firebase.json` and `firestore.rules` had been squeezed out of the bundle by the longer live-lessons doc; `admin-chat.test.ts` passes again): sandbox `e65bd1a2`, Worker `dbb46f09-942b-48f0-a992-51be24280dd7`, app `f301528`; the deploy sent IndexNow 23 changed pages; `/llms.txt` and sitemap `lastmod` are live. Tests on merged main: typecheck, 1189 unit, 190 Worker, browser 471 passed (2 flaky, passed on rerun), live suite 38 passed. Waiting on Bryan: the community search decisions (AI crawlers in robots.txt, author name, rating minimum, reported tools, server rendering) in [search-and-indexing.md](features/search-and-indexing.md); Search Console resubmit and the Rich Results Test; the bug hunt 5 decisions (paid retries, visitor fixes count). The branches `claude/build-reliability`, `claude/live-precall`, `claude/community-seo` and `claude/ux-batch-2` are merged; their worktrees go only with Bryan's OK. Not pushed.

### 7 December 2026 · Bryan / Mac, desktop app (Claude) (stale chunks after a deploy, branch only)

- Cause of Bryan's "failed to load" on Create (~18:25 UTC, after app deploys at 18:16 and 18:22): the tab asked for the Workshop's old hashed chunk, which the deploy removed. `main.tsx` reloaded on `vite:preloadError` only once a minute (a timestamp in sessionStorage); inside that window, or when the failure didn't come through Vite's helper, `PageErrorBoundary` showed "Something went wrong". Reproduced with a local production build (rename the chunk, then navigate to `/new`): outside the window it reloads and keeps the prompt; inside it, the broken page.
- Fix on `claude/stale-chunk-fix-621297`: `app/chunk-recovery.ts` (reload once per build, keyed on the entry script's hashed URL, retry the same build after 10 minutes); `lazyRoute(load, pick)` and `lazyChunk` for `DataGrid`, `KeySettings`/`SignInCard`, `HelpPanel`, `HomeIntro`, `RelatedPractice`; `PageErrorBoundary` shows "Practice Lab was just updated" (Reload); `ChunkBoundary` around the AI dialogs and help panel; `UpdateBanner` shows the same when stuck, and after it sees a newer deploy the next page change is a full load (`ReloadOnNavigate`); `scripts/carry-live-assets.mjs` from `deploy.mjs app` downloads the live deploy's hashed files the new build lacks into `dist/assets` (from the live site, so it's right from any computer; fails soft).
- Checked: typecheck; vitest (`admin-chat.test.ts` docs bundle fails on the base commit too); new unit tests; `tests/e2e/stale-chunk.spec.ts`; full Playwright on spare ports: 469 passed; failures `media.spec.ts:41` (known), `models.spec.ts:34` and `public.spec.ts:40` (fail on the base commit too), `community.spec.ts:105` and `friction-reading.spec.ts:177` (flaky, pass on rerun; the first also flaky on base); a dry run of `carryLiveAssets` against the live site (79 files kept, ~10 s). Not checked: `ReloadOnNavigate` (needs two live deploys), a real deploy with the carried files.

### 7 December 2026 · Bryan / Mac, desktop app (Claude) (live lessons follow-on, branch only)

- `e6b51c7` on `claude/live-precall`: pre-call check before joining (claims the room side only on Join), "you're muted" hint from a cloned mic track, Smoother sound (`jitterBufferTarget` 200 ms, off by default). Merged as `62a34e2` and deployed (app only, Bryan: "Yes, deploy it") from that commit, so the later merges on `main` didn't go out; rollback row `51e6e0f`. Live marker checked. Deploy worktree left at the session scratchpad (`deploy-precall`, detached at `62a34e2`); remove it with Bryan's OK.
- Checked: typecheck; unit tests (1160 pass; `apps/worker/src/admin-chat.test.ts` docs bundle fails on `main` too, not from this branch); `npm run test:e2e:live` 38 passed, 13 skipped as intended, in Chromium, Firefox and WebKit.
- Gotcha: the live e2e tests now go through the pre-call check (`joinCall`/`startLesson` helpers). `joinCall` clicks again if the dev server reloads the page on its first visit in a browser.

### 7 December 2026 · Bryan / Mac, desktop app (Claude) (bug hunt, fourth pass)

- Bryan: "Any other bugs you can find and fix?" On `claude/bug-hunt-5`: F, G, K, L from the first pass, plus fixes in code merged today (live lessons shared click swapping tempos, stray AudioContext after recording; `<lab-tempo>` stale BPM box and swallowed key presses; paid build cut off mid-reply no longer says "cost limit"; Guitar Pro "slap or pops"). Details and two decisions for Bryan (paid builds retrying a dropped connection; visitor fixes counting toward `VISITOR_DAILY_BUILDS`) in the bug-hunt doc's fourth pass.
- Typecheck, root vitest (1170), Worker vitest (191) and 5 e2e files (32) pass. Live lessons fixes are code-read only (no two-person call). Not merged, not deployed, not pushed.
- **7 December 2026 · Bryan / Mac, desktop app (Claude) (community tools in search: Bryan's answers, branch `claude/community-seo`).** Bryan: keep allowing all crawlers in `robots.txt`; put the publisher's name in structured data (done: `author` from the page's "by …" name, `data-owner`); 3 ratings is right; yes to server rendering for `/community/{id}`, which needs a hosting choice first (Firebase is on the free Spark plan with no functions; the domain's DNS is grey-cloud on Cloudflare). Asked what an open report is. Not deployed, not pushed.
- **7 December 2026 · Bryan / Mac, desktop app (Claude) (exposure: community tools in web and AI search, branch `claude/community-seo`).** Asked by the orchestrator for Bryan ("making the community tools more discoverable by browser search and ai browser search"). Audit: community tools were already pre-rendered with title, description, canonical, a basic `WebApplication` and listed in the sitemap (no dates); no `llms.txt`; no IndexNow except the Admin button; no links from a tool to related pages; tools published after a deploy get `shell.html`'s home head until the next deploy. Built: `searchIndexable` quality gate, `communityJsonLd` (category, audience, dates, version, breadcrumb, rating only with 3+ real ratings, no publisher name), sitemap `lastmod`, "Free tools for the same practice" links, `/llms.txt`, IndexNow of added/changed/removed sitemap pages after `deploy.mjs app`. A local production build pre-rendered all 19 live tools (all pass the gate). Typecheck; unit tests 1176 passed, 1 failed: `admin-chat.test.ts` docs budget, which fails on `main` too (`apps/worker/wrangler.toml` no longer fits the admin chat's docs budget). Full Playwright: 456 passed; failures: my new test timed out under load (split in two, both pass 3×), `calendar.spec.ts:45` and `friction-chords.spec.ts:135` pass alone, `media.spec.ts:41`/`:61` fail alone too with "media.transcribe timed out" (unrelated; check on `main`), `community.spec.ts:105` flakes on `main` too (1 in 6). Not deployed, not pushed.

- **7 December 2026 · Mac, Claude (orchestrator): live lessons pass live (app `4943c63`).** Bryan: "Deploy live lessons", before a real two-device call. Merged `claude/live-lessons-9db6f8` (`25a66f3`). Typecheck, 1161 unit tests, and the live suite `npm run test:e2e:live` passed (32 passed, 10 single-engine skipped; it needs Java on the PATH: `export PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH"`). Rollback row (roll back to `361a437`). Still to do: a real two-device call (task 1/1a), the pre-join check, a choice between lower delay and smoother sound, a "you're muted" hint. Not pushed.

- **7 December 2026 · Mac, Claude (orchestrator): UX quick wins + AI build reliability live.** Merged `claude/quick-wins` (`1ccd45d`, test fixes `dc13253`) and shipped it with `claude/build-reliability` (`5489268`, Bryan's "Merge and deploy" in Misc tasks). Sandbox `fe136720`, Worker `9a974f7b-f795-4df1-8fd5-994aabfb6fd1`, app `361a437` (rollback row). Typecheck, 1157 unit, 190 Worker tests passed; full browser run 457 passed, 3 failed, all flaky under load: two Rhythm Reading tests (`friction-rhythm.spec.ts:211`, `:240`, 5 of 6 on repeat; clicks while the frame resizes) and `merge-chord-play-along.spec.ts:149` (passed alone). `public.spec.ts:40` expects "Sign in to post", but the local community store's `canWrite()` is always true; a test-setup issue, not live. Wake lock, tempo typing and taps-not-swipes not tried on a real phone. Not pushed.

### 7 December 2026 · Bryan / Mac, desktop app (Claude) (live lessons holistic pass, branch only)

- Read the source of Jitsi, Galène, MiroTalk, SonoBus and Jamulus, and audited `apps/web/src/live`. Committed `fef3dd5` on `claude/live-lessons-9db6f8` (not merged, not deployed). What changed is in [live-lessons.md](features/live-lessons.md#holistic-pass-7-december-2026).
- Checked: typecheck, all unit tests (1161), and the live e2e suite in Chromium, Firefox and WebKit (31 passed, 4 new tests). One mixed pair (Firefox host, Chromium guest) failed once late in the long run with "ICE failed", then passed 4 of 4 alone: watch it.
- Not checked: a real network drop, a real unplugged device, screen share by hand, iPhone/Safari.
- Gotcha: the room's `offer`/`answer` fields only allow `key` and `sdp` (rules), so an ICE restart reuses the key and each side tracks the last SDP it applied.

### 7 December 2026 · Bryan / Mac, desktop app (Claude) (AI build failures, branch only)

- **Measured (read-only, live):** Admin Growth, 30 days: 48 builds started, 26 finished, **14 failed (29%)**, 8 neither. 10 of the failures were on 4 December. D1: 7 of 37 server runs were stranded unsettled (2 free "Timed out" after ~27 min, 1 visitor run still open, 4 paid holds "expired").
- **Main cause:** `respond()` only gave settling to `waitUntil`. When a browser went away, Cloudflare cancelled the run before its `finally`, so the slot or hold stayed taken for 15 minutes and the next builds were refused as "busy". Also: no retry on OpenRouter 429/5xx or dropped streams (a drop was reported as "ran out of output space"), visitors' automatic fixes were refused (`signed_out`), and truncated scripts passed validation.
- **Built on `claude/build-reliability` (`7ca47bb`):** the whole run in `waitUntil`; `completeWithRetry` (2 retries, then `BUILD_FALLBACK_MODEL`, Sonnet 5.5 by default); a compact-file retry at the output limit; `structureProblems` (truncated or unbalanced scripts; no false alarms on all 43 templates); visitors may fix their own trial tool; a paid HTTP refusal no longer blocks the retry; "broken after 2 fixes" now counts as `gen_failed`. Diagnosis and table: [build-reliability.md](plans/build-reliability.md).
- **For Bryan:** paid builds stop new calls at half the $1 hold, so a paid Opus build ($0.60–0.85) can't retry a bad file. Also, 6 of 12 successful paid runs were charged the full $1 (cost unknown). Free AI: $7.82 of $15 this month; paid key: $276.04 of $300, expires 31 May 2027.
- Tests: typecheck, root vitest 1,153, Worker 190 (5 new), e2e `generate.spec.ts` 9 (1 new; the tall preview flake passed alone). Not run: `models.spec.ts` (needs `.env.local`), a real OpenRouter build. Not merged, pushed or deployed.

- **7 December 2026 · Mac, Claude (orchestrator): easy wins live (app `c117933`).** Merged Exposure's Admin Advertising snapshot (Dec 7: 462 impressions, 4 clicks, $2.33, keyword reset; `4d4a12e`, merge `73ee4f5`) over Monetization's older copy, plus Monetization's pricing wording (`273cc43`), Exposure's About/guest home intro (`1983230`) and the dev admin change log. Monetization's `930ced3` reverted the snapshot after the merge and an app build went out from it (16:36); restored in `c117933` and redeployed (16:39). Typecheck, 1135 unit tests and the about, admin, library and pricing browser specs passed. Rollback row "Easy wins batch" (roll back to `465a93d`). Not pushed.

### 7 December 2026 · Bryan / Mac, desktop app (Claude) (exposure: ads and About page, live)

- **Google Ads (live, account changes, no spend change):** clicks were song-chord lookups from broad `chords`. Paused all 14 broad chord keywords; added drill keywords (several later turned Eligible; `silent bar metronome` and `metronome that goes silent` stay low-volume), `"online metronome"`, `"metronome online"`, five campaign negatives; the ad now lands on `/practice/metronome-with-silent-bars` with silent-bar headlines. Details in the [Ads runbook](features/google-ads.md) log.
- **Search Console (Dec 1–5):** About's clicks were brand searches ("practice lab", position ~9). The live home page pre-renders only ~150 words and its h1 doesn't name the site; About has ~490 and does. Hence the home intro block.
- **About leads with free tools; guest home intro: live** (Bryan: "Merge and deploy"). Merged `claude/exposure-3fb68e` (`adb0bbb`), app deployed from `main` `d2cc5d0` (rollback row; roll back to app `465a93d`). Live pre-render: home 153 → 388 words with a "What is Practice Lab Music?" section, About 486 → 677 words; each links 6 practice pages. Typecheck, 421 web unit tests and e2e `about` (new), `pricing`, `page-share`, `library`, `iphone` passed before the merge. Not pushed. Worktree `.claude/worktrees/brave-feistel-9b2bd8` and its branch remain; delete only with Bryan's OK. Next: recheck Search Console in about two weeks for which page brand searches land on.
- **Follow-up, 7 Dec night (Claude):** Requested Google re-indexing of `/` and `/about` in Search Console (both queued; data only runs to Dec 5, so no post-change numbers yet). Baseline Nov 30–Dec 5: 8 clicks / 165 impressions; About 4 clicks / 13 impressions, home 0 / 16. Ads: paused 5 vague broad keywords (`music lab`, `music laboratory`, `music lab com`, `chord lab`, `chords training`); `"online metronome"` and `"metronome online"` now Eligible; no new search terms yet. Branch `claude/exposure-3fb68e` is fully merged into `main`.

- **7 December 2026 · Mac, Claude (orchestrator): SDK tab fixes live.** Merged `claude/sdk-tab-fixes` (`8459738`; Bryan: check and deploy each session's work as it completes): bends and slides glide in pitch (`glide`), dead notes are a scratch (`muted`), `<lab-tab>` caches `notes`, imports list what they skipped, Tab Riff Trainer uses them. Typecheck, 1133 unit, 185 Worker and 39 related browser tests passed on merged main. Sandbox `7c2d5366`, app `465a93d`, Worker `d72d73c3-465b-4aae-b32f-19a50da01349` (rollback row). Not heard on a real phone yet. Not pushed.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, funnel and checkout)

- Bryan: "Yes, build 1–3" and "When you're done just deploy them." Built on `claude/funnel-checkout` (`510399a`), merged (`ba41da9`); typecheck, 1,131 app and 185 Worker unit tests, and the settings, library and pricing e2e pass. Deployed Worker, then the app after the black-accent deploy released the lock. Ids in Current state.

- **7 December 2026 · Mac, Claude (orchestrator): refund fix live.** Merged `claude/refund-fix-3050b4` (`d9059db`, Bryan: "Merge and deploy"): paid credit is spent first, so refunds pay back only unused purchased credit (bug hunt A); a won dispute's restored credit counts in refund accounting (bug hunt B). Worker `b225e87d-3afb-45eb-8e3e-ff26ea403b0c` (rollback row; roll back to `b03f7772`). Typecheck and Worker tests (184) passed on merged main. Not pushed.

### 7 December 2026 · Bryan / Mac, desktop app (Claude) (refund fix, bug hunt A and B)

- On `claude/refund-fix-3050b4` (`52ec712`): **paid credit is spent first** (Bryan, 7 December). Refunds, automatic and the `refund_requests` fallback, are capped at the paid credit left (`CreditLedger.paidCreditMicro` / `refundableMicro`), so granted credit is never refunded as cash (A). A won dispute restores credit as a positive `refund` under `pi_…:dispute-won`, so a later dashboard or in-app refund takes it back (B). Rule and worked example in [credits.md](features/credits.md).
- Tests fail before (6 of 8 new app tests) and pass after; typecheck, root vitest (1124) and Worker vitest (184) pass. Not merged or deployed: waiting for Bryan's review. Not checked: live D1 for won disputes already written as an `adjustment` (`refundedFor` and the replay count them anyway).

### 7 December 2026 · Bryan / Mac, desktop app (Claude) (admin decisions)

- Bryan answered the admin-panel questions on a decision page; built them on `claude/admin-decisions`, reviewed by him ("Yes, merge and deploy"), merged `23a99c8` after waiting for the monetization and tab-editor releases, deployed app then Worker (see Current state and [rollback.md](rollback.md)).
- No D1 migration: disputes come from the `stripe_events` rows the webhook already writes. Refunds stay manual in Stripe (a panel refund with a second factor was possible but not needed); no Grant credits button.
- Bryan asked to be reminded first thing at his next task to set up the alert email (Open tasks, top).

### 7 December 2026 · Bryan / Mac, desktop app (Claude) (tab editor palette)

- Bryan: the editor panel should sit next to what's being edited, and the tool should be more intuitive. Built on `claude/tab-editor-palette`, merged `main` twice (waited for the monetization app deploy to land first), fast-forwarded `main`, rollback row, deployed sandbox, app, Worker with Bryan's OK.
- Tests: typecheck, 1101 unit, 161 Worker, the trainer/tab/excerpt e2e. New e2e: palette position and moves in the editor test; `<lab-tab>` room test in `notation.spec.ts`. Flaky under 2 workers, pass alone: rhythm reading marks, spaced-repetition quiz; the bars-per-line test now retries its "Play the whole riff" tap.
- A local dev server for Bryan may still run on ports 5203/5204 from `.claude/worktrees/mobile-performance-12aa5f` (untracked `.claude/launch.json` entry `riff-local`).

### 7 December 2026 · Bryan / Mac, desktop app (Claude, misc tasks: build reliability merge)

- Bryan, in this session: "Merge and deploy" for `claude/build-reliability`. Merged into `main` as `5489268` (clean); typecheck and 1,157 unit tests (Worker and generator included) pass. **Not deployed:** main is held by the orchestrator until quick-wins' e2e failures are fixed; handed to the orchestrator for its combined deploy (Worker, then app; no D1 migration or `wrangler.toml` change). Bryan's paid-hold questions (`PAID_HOLD_USD`, full-hold charges) still open; see [build-reliability.md](plans/build-reliability.md).

### 7 December 2026 · Bryan / Mac, desktop app (Claude, misc tasks: easy win)

- Orchestrator's easy-wins round: `/dev/admin` System group now shows the change log, and `tests/e2e/admin-panel.spec.ts` checks it (pages of 25, Next Page, search by hash, Details opens/closes). admin-panel and admin-grids e2e pass (11). These two files landed inside another session's merge commit `73ee4f5` (I had staged them while its merge was in progress in the main checkout); the content is as tested. App deploy only for `/dev/admin`, which is dev-only, so nothing user-visible: no deploy needed.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, misc tasks: black accent)

- Bryan: "I don't like this blue color in our design system. Can you make it black. Also I think the size of the button is slightly too big." Committed (not deployed): `--accent` black `#16181d` (dark: `#f1f1ec`) in `global.css`, the SDK `--lab-*` mirror (tools; needs a sandbox deploy too), `youtube.css`, the looper fallback; admin tabs 36px, small text. Typecheck and 1,124 unit tests pass; checked home and dev admin (light, dark) and three tools by screenshot. Deployed on Bryan's "Yes, deploy" (~15:52 UTC): sandbox `264a1548` then app `269a59f`; live CSS and the sandbox SDK carry `--accent:#16181d`/`#f1f1ec`. Rollback row in [rollback.md](rollback.md). Not checked on a real phone or signed in.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, misc tasks: change log table)

- Bryan: "Changelog in admin should be a paginated table. Fix and deploy." `3c6b853`: the admin Change log (System) is now one `ui/DataGrid` row per commit (When, Change with New badge and page link, Commit, Details opening the message under the table), 25 a page, with a search box; new and last-7-day rows highlighted; handoff/rollback notes still behind the checkbox. Typecheck and 1,101 unit tests pass; checked in a dev server (paging, Details, no console errors). App `3c6b853` deploy-meta did not carry it (the commit landed mid-build); it went live in the Tab Riff release, app `b123dee` (~06:33 UTC); the live `AdminPage` chunk has `changelog-table`. No own deploy or rollback row. Not checked signed in as staff on the live site.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, monetization release)

- Bryan: "Do whatever you think is best for all of these. Then deploy." Builds and fixes stop falling back onto the DeepSeek requests (`4ba5ac2`); the banner also shows for day-old accounts. Merged `claude/monetization-fixes` (`3d5cf81`) and `claude/purchase-conversion` (`ba605e3`) into `main`; typecheck, 1,101 app and 161 Worker unit tests, and the pricing, feedback, settings and library e2e pass. Deployed Worker then app (ids in Current state). Another session's `3c6b853` (admin change-log table) landed during the app build and went out with it; its unit tests pass.
- Worktrees `.claude/worktrees/monetization-fixes` and `.claude/worktrees/purchase-conversion` and branches `claude/monetization-fixes` and `claude/purchase-conversion` removed with Bryan's OK (both clean and fully merged); the `monetization-fixes` entry is gone from `.claude/launch.json`.
- Seen in e2e logs: Firestore answers `resource-exhausted` for review aggregation queries (the free-tier quota), the same thing behind Admin's "Quota exceeded" cards.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, monetization fixes)

- Research: since launch, 5 signed-in accounts (2 staff), 0 outside purchases, about 760 visits in 8 days with 525 tools opened but 7 routines. Visitors play a free drill and leave; nobody outside reached the paid moment.
- Bryan's decisions, built on `claude/monetization-fixes` (`5717f9b`, see Work in progress): pricing page, loop-first homepage headline, banner for returning sign-ins, 2 free Opus-high builds. Typecheck, 1,095 app and 161 Worker unit tests, and the pricing, feedback and library e2e specs pass. Nothing merged, pushed or deployed. A `monetization-fixes` preview entry was added to the untracked `.claude/launch.json` (ports 5193/5194).

### 7 December 2026 · Bryan / Mac, desktop app (Claude, orchestrator: Tab Riff Trainer public)

- Bryan: "Unhide it." `ENABLE_TAB_RIFF_TRAINER` is on (`8c27163`); `templates/README.md` row back; the plan note says it's public. Live: app `298b5b7` (05:56 UTC) and Worker `7f65fee2-8cb5-41ad-aa6a-c96227069c1e`, so the builder's examples include it. Rollback: app `aa49638`, Worker `3b4499a4`.
- Checked: typecheck, all unit tests (1094) and Worker tests (160), the 18 trainer browser tests twice; live `/practice/guitar-tab-riff-trainer` and `/templates/tab-riff-trainer` answer 200, and Start becomes Stop on the live page. The Start/Stop test now presses Space and Enter (a click missed once while the frame grew). Not checked: a real phone, or guitarists trying it (see [tab-riff-trainer.md](plans/tab-riff-trainer.md)).

### 7 December 2026 · Bryan / Mac, desktop app (Claude, select arrow on desktop)

- Selects get the drawn chevron on every screen, not only touch (`747e0d2`): moved out of `@media (pointer: coarse)` in `global.css` and the SDK's `styles.ts`, light and dark. Live: sandbox `a7183f82`, app `aa49638` (deployed right after bug hunt 4; rollback row says roll back to sandbox `2de05180`, app `650599f`). Checked: desktop and iPhone screenshots of settings, community, lesson-new, template edit and four tools; `iphone.spec.ts` + `settings.spec.ts` 72/72; SDK unit tests.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, bug hunt 4)

- Fixed the third pass AA–AL and the smaller items (Bryan: "Can you do this pass now?"); table in [bug-hunt-2026-12-06.md](plans/bug-hunt-2026-12-06.md#third-pass-the-bigger-problems-same-day). Four fixers in their own worktrees, merged here. Rules change: community entries checked whole (AG), a share's owner may delete its recaps (AB). Worker: `VISITOR_DAILY_BUILDS = "100"` (new var), runs stop at 12 minutes. New app dependency: `zod` in `apps/web` (run `npm install` after merging).
- **Live** (Bryan's OK, 05:35–05:39 UTC): rules released (compiled first), Worker `3b4499a4-4ada-4bd3-a760-2720431c1896` (`VISITOR_DAILY_BUILDS` 100), sandbox `2de05180`, app `650599f`. Checked: the live preflight allows `X-Replace-Running`; `/community` loads.
- Tests: typecheck, 1095 unit, 160 Worker; e2e 432 passed, 7 failed (two need `.env.local`; four passed alone; rhythm one-take is the known timing flake, 3 of 4 alone). Not checked in a browser: the re-sign-in popup before account deletion, Stop sharing (both need a real sign-in).

### 7 December 2026 · Bryan / Mac, desktop app (Claude, admin panel)

Bryan asked to hide rollback rows from the change log (`e74298b`) and to build the [admin panel proposal](proposals/admin-panel.md) on a worktree; after review he approved merging and deploying. Merged `claude/admin-panel` in `c6b65fe`; rollback rows `2502e6e`, `090b6f1`. Deployed rules, Worker `dfa0cf13-…` and app `2502e6e`, then app `090b6f1` (Hosting rewrite for `/admin/**`, which answered 404 on reload). Not built (Bryan decides): any button that moves money, Grant credits, one admin list, email alerts; the paid key's remaining dollars wait for bug-hunt fix M. Not checked signed in as staff. Bug hunt 4 was told its branch overlaps `firestore.rules`, Worker `app.ts` and `ConfirmDialog.tsx`.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, bug hunt 3)

- Fixed C, D, E, H, I, J, O, T from the first two passes (Bryan's OK), each with a test that fails before: guest weeks merge into the account's (C), month grid fits beside the planner (D), UTF-16 MusicXML (E), speed never changes the written tempo (H; the played tempo may now be 5–800), swing keeps x/8 beats (I), notes spelled as the key does (J, new `packages/sdk/src/spelling.ts`), community image cache ignores query strings (O), triplets as ABC tuplets (T). Third pass for bigger problems: AA–AL in [bug-hunt-2026-12-06.md](plans/bug-hunt-2026-12-06.md#third-pass-the-bigger-problems-same-day).
- **Deploy:** the app part went live in the AG Grid session's deploy of `b39de6b` (05:03 UTC); the sandbox (`4f9f1e77`) and Worker (`299b4ee4-0942-4b28-8170-e2a1cf73fad4`) went live at 05:10 UTC from `4c7546d` (Bryan's OK). Checked: the live sandbox bundle writes triplets as `(3:2:`; the Worker answers `/free/offer`. Pushed to GitHub with Bryan's OK.
- Tests: typecheck, 1024 unit, 141 Worker; e2e 419 passed, 6 failed (two need `.env.local`; three passed alone; the tall Workshop preview is the known lost-click flake, 2 of 3 alone). After `git merge main` a worktree needs `npm install` (AG Grid arrived as a new dependency; `admin-grids.spec.ts` fails without it).

### 7 December 2026 · Bryan / Mac, desktop app (Claude, AG Grid tables)

- Moved every table to AG Grid Community and put Admin's table-like lists into grids (`49c183c`, merged `bf8af0f`). Plan and inventory: [ag-grid-tables.md](archive/ag-grid-tables.md); staying as they are, with reasons: Usage stat tiles, Change log, Feature flags, Advertising, the model guide `<dl>`, and the Intonation Long Tones note map (sandboxed one-file tool, a few rows).
- Checked: typecheck, all vitest (1013) and Worker tests, e2e `admin-grids` (375 and 1280 px, light and dark: no page sideways scroll, grid colours from tokens), `models`, `public` from `main`. Screenshots looked at.
- Deployed with Bryan's OK: app `b39de6b` (05:03 UTC), then after a phone/desktop light/dark screenshot pass, fit fixes `c86f561` (columns flex by default; Dismiss/Read had been hidden off the right; button columns narrower on phones) live in app `e74298b` (05:06 UTC). Both builds picked up whatever `main` held when they started: bug hunt 3's app code went out in `b39de6b`, and the change-log commit `e74298b` in the second. Live check: `/deploy-meta.json`, the `DataGrid`/`DataGridImpl` chunks load (200).
- Not checked: real Admin signed in, billing history with real rows, a real phone. The dev Firebase project answered `resource-exhausted` to review counts during e2e (quota; unrelated).

### 7 December 2026 · Bryan / Mac, desktop app (Claude, design system checks)

- Checks left from the design system: all 40 tools started (Start/Play pressed, quizzes answered once) at 1280 and 393px, light and dark; signed-in pages on the Firebase emulators (made-up accounts, one seeded as admin: `admin/config.adminEmails` plus `emailVerified` through the emulator REST API). The harness (Playwright, based on `playwright.live.config.ts` for the emulators) lived in a scratch worktree and wasn't kept. The emulators need Java: `export PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH` (Homebrew's openjdk@21 isn't linked).
- Fixed (`ffd54e3`, live in app `ba07319`, rollback row added): on phones the listening/recording sign takes its own line in the tool bar (it wrapped into a tall block and pushed Reset/Full screen off the edge in the tuner, long tones, sing-back, vibrato); Settings said "Add your OpenRouter key" twice when nothing could pay; Live lessons' title field squeezed beside its button on phones.
- Related e2e (friction, full-screen, help, guidance, input, tuner, settings, timing): the same 25 mic/clock failures with and without the change.
- Left: desktop selects in tools keep the browser's chevron while phones get the drawn one (by design since the iPhone pass, but inconsistent); billing panel and a live call not checked.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, design consistency)

- Design system live (sandbox `f81a7ece` from `e9af067`; the app went live as `96cf77e` through bug hunt 2's deploy, which built from `main` after this work was merged). Two audits (in the side-session notes folder), tokens and `ui/` components (`a6b603a`), nine agent branches merged (pages, shell, frame, beta pages, library, SDK, three template batches), global follow-ups. e2e: 74 failures before, same set after (clock, mic, audio and Firebase-less tests) apart from two click-timing specs fixed in `d03dbb1`. Templates spec fix `b29f89b` (Gap Click Ramp slider: pre-existing lost click, not the mobile-first commits).
- Follow-ups: promote `library/SearchField` and `sandbox/StatusPill` into `ui/`; `PageHeader` for tool pages (needs the phone order rules); a compact `.lab-tiles-sm` with a selected state; a captioned `lab-play-button`; the Worker's next deploy ships the new REFERENCE.md to the builder.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, bug hunt 2)

- Second bug-hunt pass (Worker, SDK, app services) plus Bryan's report that audio played on after Stop or Reset.
  Report: [bug-hunt-2026-12-06.md](plans/bug-hunt-2026-12-06.md#second-pass-same-day). Merged as `c8387b2`; rollback
  row `e836d96`. Deployed sandbox, app (from the main checkout, which has `.env.local`) and Worker
  (`9d6aa8b2-d3b9-4339-b314-e988e4da5704`) from `e836d96`, ~03:15 UTC; the design-system session then redeployed the
  sandbox and app from later `main` commits that contain it. Live check: `tests/e2e/stop-silence.spec.ts` against
  practicelabmusic.com passes.
- Fixed, each with a test that fails before: Stop/pause silence tools at once (Z); offline render kept working (`8e9ff54`;
  Groove Pads' e2e now checks the WAV has sound); routine Save after the routine is deleted (Q) and skipped last drill
  (R); `0:60.0` times (P); 6/9 chords, `pattern.slice` durations, G#m/D#m/A#m, `pickNew` (U–X). T (thirds in ABC) needs
  tuplets, not done. Not pushed.

### 7 December 2026 · Bryan / Mac, desktop app (Opus, orchestrator) (bug hunt deploy)

- Bug hunt (`4b0a495`) live: app `d998e43` (01:05 UTC), Worker `8f89f07a-c194-4a85-9821-1f012477f89b` (no migrations). Rollback row `d998e43` (app `b77f83b`, Worker `2586018b`). The Worker also carries `main`'s SDK `REFERENCE.md` and templates since its last deploy. Not pushed.
- Open from the bug hunt: 12 written-up findings in `plans/bug-hunt-2026-12-06.md` (two on refunds); `tests/e2e/templates.spec.ts:241` (Gap Click Ramp slider aria-valuetext) fails after the mobile-first changes, for the iPhone review.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, bug hunt)

- Bug hunt over the app, sandbox/SDK, Worker and Firestore rules; report in [bug-hunt-2026-12-06.md](plans/bug-hunt-2026-12-06.md). Merged into `main` as `4b0a495`; **not deployed** (the orchestrator deploys app and Worker).
- Fixed: `cdd1114` (Worker) a paid build short of credit said "busy" while a page help question ran; `bc8572a` (app) text tab systems with `E` on top and bottom, written without a blank line, were read as one 5-string system. Each has a test that failed before.
- Stale e2e fixed (no product change): calendar ×4 failed only on Sundays; the generate test pressed a button the AI Options popover covers; flashcards, phone tall tool and note finder lost their first click while the frame resized.
- Written up, not fixed (Bryan to decide): reward credit refundable as cash; a won dispute leaves restored credit outside refund accounting; Move to account overwrites the account's calendar weeks; month grid cuts off Sunday at 1280px with the planner; UTF-16 MusicXML rejected; practice speed can change the written tempo; swing skips beats in x/8; chord/scale names spelled with flats in sharp keys; takes count-in ignores speed.
- Checks on merged `main`: typecheck, 990 unit, 140 Worker pass. `templates.spec.ts:241` (Gap Click Ramp "clicks" slider units) fails 3/3 after the mobile-first commits; not investigated (iPhone review's area).

### 7 December 2026 · Bryan / Mac, desktop app (Claude, iPhone review part 2: mobile first)

- Every iOS browser (all WebKit; the bars differ), short screens (375×560 in-app, 393×660/720) and Chromium
  at 393 as the Android cross-check: 371 views, every one looked at. Findings 27–37 in
  [iphone-review.md](plans/iphone-review.md); four subagents did app pages, the SDK and two halves of the
  templates, reviewed here. Commits `9b7af58` (app), `30ba8b3` (SDK, 26 templates), rollback row `3bb6c4e`.
- Live: sandbox `5ea4bf8c`, app from `3bb6c4e` (also ships the orchestrator's About picture removal). Live
  WebKit and Chromium check passed (full page one bar, clock runs, no page errors). Worker not deployed.
- Gap Click Ramp "no sound" on Bryan's iPhone was Bluetooth headphones, not a bug. The SDK's extra
  audio-resume listeners stay (harmless).
- e2e failing on `main` before this work too (checked on a clean worktree): `calendar.spec.ts` (4,
  date-dependent around the week boundary) and `generate.spec.ts:84` (AI options cover Change). `media.spec.ts`
  128/41/61 fail only in the shared folder (pass on a clean worktree with these changes).
- Then (Bryan's screenshot): the ← back arrow sat on the page title after moving between pages; the sweeps
  had opened every page directly, so it never showed. Phones now start the page below the ←/Share/? row;
  hover fills gated to `(hover: hover)`. `22a0d90`, app live from `1e5870a`, checked live.
- Then states the sweeps never reach (after taps, opened banners, dialogs, landscape), shot from a clean
  worktree so no Firestore was used: opened banners, sheet buttons, landscape dialogs fixed (`e71df80`,
  app live from `b77f83b`, checked live). Items 38–40 in iphone-review.md.
- **Firestore quota:** during the last sweeps the local dev server's Firestore calls (the real project,
  via `apps/web/.env.local`) started returning `resource-exhausted` on the ratings queries. Hundreds of
  screenshot views each load ratings, so the sweeps likely used up the quota that the live site shares.

### 7 December 2026 · Bryan / Mac, desktop app (Claude, iPhone website review)

- Reviewed every page (24), all 40 public templates and 11 pop-up flows in Playwright WebKit as iPhone SE, 15, 15 Pro Max and 15 landscape, light and dark: 295 screenshots, all looked at (in the shared notes folder `iphone-review/`). 26 findings in [iphone-review.md](plans/iphone-review.md); 16 fixed (`20c0a31`, `de0a14d`), the rest explained.
- Deployed with Bryan's OK (given in the orchestrator's brief, his words quoted there): sandbox `d8aaa406` and app from `3e5a31e`, then sandbox `658d63bd` from `9a753b3` for the Safari postMessage fix. Rollback rows in [rollback.md](rollback.md). Worker unchanged (`REFERENCE.md` didn't change).
- Checks: typecheck, 988 unit tests, new `tests/e2e/iphone.spec.ts` (63, WebKit), `mobile`, `page-share`, `help`, `settings`, `community`, `metronomes`, `friction-*`, `guidance`, `library`, `sandbox`, `score-player`, `lesson-scores` specs. `friction-rhythm.spec.ts:208` and `friction-ear.spec.ts:187` failed once each under load and passed on rerun. Live WebKit check (iPhone SE) on Library, Settings, three tools: round "?", no overflow, 16px fields, no page errors. Desktop unchanged (checked at 1280px). Not checked: a real iPhone, Safari's toolbar, signed-in pages, the feedback form.
- Left for later (low): landscape banners take ~190 of 343px; faint disabled answer buttons; empty space in a few tool frames; calendar "warm-up" hyphen break. Untyped `<input>`s in tools keep the native look.

### 6 December 2026 · Bryan / Mac, Codex (hide unfinished riff trainer)

- The default-off flag shipped on Hosting and the Worker in `3d50a63`. The old practice URL returns 404. Its public template, Community copy, sitemap entries and builder example are hidden. Stored tools were preserved. See the [work plan](plans/tab-riff-trainer.md) and [rollback record](rollback.md). Typecheck, 988 unit tests and 10 focused browser tests passed. Two broader failures also occurred on the previous build.
- The [r/IMadeThis body](https://www.reddit.com/r/IMadeThis/comments/1yemdti/i_made_a_browser_riff_trainer_that_loops_the/) now links to Transcribe Helper. Reddit retains its original title. The [outreach checklist](plans/tester-outreach.md) and [posting log](plans/outreach-posting-log.md) reflect the change.
- The owner approved the OpenSheetMusicDisplay showcase terms. Created the showcase repository fork and prepared the Score Player entry, screenshot and logo. The GitHub integration lacked fork write access, and the Chrome extension blocked file selection. No upstream PR yet.

### 6 December 2026 · Bryan / Mac, Codex (outreach extension)

- Added batches 13–15 to the [outreach checklist](plans/tester-outreach.md) for 150 distinct destinations. New leads include ensemble organizers, pedagogy publishers and the official OpenSheetMusicDisplay showcase.
- Published and verified the [r/IMadeThis riff trainer post](https://www.reddit.com/r/IMadeThis/comments/1yemdti/i_made_a_browser_riff_trainer_that_loops_the/) and added it to the [posting log](plans/outreach-posting-log.md). VibeCodeDevs requires a human-authored contribution. No spend or app changes.

### 6 December 2026 · Bryan / Mac, Codex (simplify builder)

- Firebase Hosting release `bcca682` includes `48aa66e` from `codex/simplify-builder`. The Library previews the five newest tools, uses a single example placeholder, and links to Templates. Search and import are on the full Your tools page. Rollback: app `9a9b9d2`.
- Typecheck, shelf unit test and 15 focused browser tests passed. Production release metadata and guest navigation passed in Chromium at 390 px and 1440 px. Signed-in production was not tested.

### 6 December 2026 · Bryan / Mac, Codex (posting log)

- Added a separate [posting log](plans/outreach-posting-log.md) with both verified Reddit permalinks and a row template. Linked it from the outreach checklist.

### 6 December 2026 · Bryan / Mac, Codex (tester outreach)

- Created the [outreach checklist](plans/tester-outreach.md) with 120 distinct destinations in 12 batches of 10. Verified the linked tool routes in the live sitemap. Discord member-only rules and inaccessible destinations are flagged for checking.
- Published and verified the [r/alphaandbetausers timing test](https://www.reddit.com/r/alphaandbetausers/comments/1yem4ww/web_can_you_hold_the_beat_when_the_metronome_goes/) and the [r/SideProject repeat-practice invitation](https://www.reddit.com/r/SideProject/comments/1yem8wg/i_built_a_browser_practice_lab_for_musicians_what/). No paid outreach or app changes.

### 6 December 2026 · Bryan / Mac, desktop app (Claude, side session) (docs reorganization)

- `docs/` has one home per kind of doc ([index](README.md)): working rules in the new [rules.md](rules.md)
  (with the unwritten 6 December practices), `handoff.md` → [setup.md](setup.md), `plans/rollback.md` →
  [rollback.md](rollback.md), finished plans → [history/plans](history/README.md#finished-plans), `ideation/` →
  `history/ideation/`, the roadmap archived at [history/roadmap.md](history/roadmap.md) (not updated since
  3–5 December; the handoff and proposals replaced it). [Proposals](proposals/README.md) are one ranked list.
  `CLAUDE.md` is shorter and points at rules.md.
- This file: log entries for 1–4 December and the old "Live site"/Worker/sandbox chains moved to
  [history/session-log-2026-12-01-to-04.md](history/session-log-2026-12-01-to-04.md).
- Code paths only: `apps/worker/src/admin-docs.ts` bundles `rules.md`, `setup.md` and `proposals/README.md`
  (roadmap dropped), so the admin chat gets them on the next Worker deploy; deploy script messages, comments
  and one guide sentence point at the new paths. `node scripts/check-doc-links.mjs` checks every relative link
  and heading anchor (0 broken). No deploy, not pushed.
- **Use the new paths:** `docs/rollback.md` (not `docs/plans/rollback.md`) and `docs/setup.md`.

### 6 December 2026 · Bryan / Mac, desktop app (Claude, side session) (Community picture removed)

- Removed the Community page's intro picture and its CSS (`f89368f`); the lede moved under the heading. The image file stays: it is the page's og/twitter share image. Rollback row `9a9b9d2`.
- Deployed by the orchestrator with Bryan's OK: app `9a9b9d2` (20:54 UTC). Live `/community` HTML has no intro picture; deploy-meta confirmed.
- Checked: typecheck, unit tests, `community`/`tool-picture`/`mobile` e2e specs, dev server at 1440px and 375px (no sideways scroll). Not pushed. The Capacitor worktree also touches the Community page; expect a small conflict when it merges.

### 6 December 2026 · Bryan / Mac, desktop app (Opus, orchestrator) (app origins, Tap tempo, main sync)

- App origins for the iOS/Android apps (`1f22431`): sandbox `f3aec297` then Worker `d87e2a1e-754e-4fec-bbed-2d5ec8c4bff2`, from `bb8476d`. Tool frames now load in the iPhone simulator (Capacitor session checked).
- Tap tempo label (`836aefe`) and the app-only empty-Community wording (`a4471f4`): sandbox `6d633939`, app `0b1de22` (20:47 UTC). Live now matches `main` for app, sandbox and Worker. Rollback rows `bb8476d`, `0b1de22`.
- The shared folder needed `npm install` (alphaTab, Capacitor packages) before the app would build; done, lockfile unchanged.
- Not pushed to GitHub.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (friction pass)

- Nine agents each took a group of templates from the friction review; integrated, replaced the old tests, refreshed share images, merged `main` (took the other session's Tab Riff Trainer v3 and re-applied the two fixes), rollback row, deployed app `d5a60e5` (Bryan approved). Full e2e: 350 passed; failing before this change too: `calendar.spec.ts` 45/102/172/236 (also fail on `90b6697`, likely date-dependent), `generate.spec.ts:84`, `media.spec.ts:128` (`<lab-lanes source="media">`).
- **Test gotcha:** a click in the tool frame right after something grows it (opening Advanced, adding answer buttons) can miss while the frame resizes. The new specs open Advanced and press buttons by keyboard (`press("Enter")`, `press("Space")`).
- `<lab-tempo>`'s button now says "Tap tempo" and stays on one line (`836aefe`, merged into `main` as `1f2f183`; sandbox only). Bryan approved it; the orchestrator session deploys it with the next sandbox deploy from `main`. Gap Click Ramp, Groove Pads and Rhythm Reading still relabel it themselves, which is harmless. Follow-up: Looper keeps its Input section as a separate disclosure next to Advanced.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (Capacitor app, branch `capacitor-app`)

- The iOS and Android apps build and run in the simulator and emulator. Commits on `capacitor-app`: native-only
  wording and home title (`c3328b6`), generated native projects (`7704868`), app feel: tab bar, safe areas,
  splash, icon, back button and gestures, links out in a browser sheet (`5399de1`), then `main` merged in
  (`58a9fda`). Website unchanged: unit tests, typecheck and the library/community/settings e2e pass; the
  website bundle has no Capacitor code (`leaveOutOfWebsite` in `vite.config.ts`). Merged and pushed to `main`; not deployed (the app
  isn't on the website).

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (tab import)

- Bryan asked for Guitar Pro import, other common tab formats, a bar count you control, tab that wraps onto lines, and the best features from competitors (Songsterr, Soundslice, Ultimate Guitar: loop bars, speed trainer, count-in, note entry by keys). Built on `claude/tab-import` (subagent did the GP and text-tab readers), merged `main` in, fast-forwarded `main`, rollback row `70d8b92`, deployed sandbox, app, Worker with Bryan's OK. Release notes: `docs/plans/tab-import-release.md`.
- The sandbox and Worker deploys needed `--allow-unknown-live` (their deploy-meta answers 404); the live ones were from wave 1 (`07a2013`, on `main`), checked against the rollback table and this file.
- e2e flakes under 2 workers that pass alone: drone, sliders named, jam tracks, rhythm reading one-take. The Tab Riff Trainer test now retries its taps on Edit and Edit as text, because the frame resizes right after a riff change and a quick click can land elsewhere.
- Follow-ups: Power Tab/TuxGuitar import; a tab view in the Score Player; MIDI import and `lab.excerpt.parts[]`; try real GP and web tab files.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (template merges)

- Merged seven duplicate templates (see Current state); Bryan asked for one tool each with a collapsed Advanced section and approved the deploy. Merged `main` in, rollback row, fast-forwarded `main` to `ec5db90`, deployed app from the worktree. Checks: typecheck, 960 unit tests, the merge specs plus community/public/resume/today/exposure e2e.
- Failing on this branch and on the old Gap Click Ramp too, so not from the merge: `generate.spec.ts:84` (the refine never shows the mocked tool) and `media.spec.ts:237` (`<lab-lanes source="media">` playhead stays on Bar 1). Not investigated.
- Follow-ups for Transcribe Helper (need host changes): opening a file still takes two clicks (the tool's button, then the player's picker), and the player's waveform and the tool's drag strip both show.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (promotion for everyone)

- The feedback promotion now shows to everyone by default (`effectivePromotion`: the saved `announcements/promotion`, else the default, which is on); Admin → Feedback rewards can still edit or hide it. Signed out, Give feedback opens Google sign-in from the click and the form behind it, which becomes the writing form once they're signed in (`93a98cc`). App deployed from `90b6697` with the deploy guard (rollback row added). Checked live as a fresh visitor: the banner stays up on `/community`, the button opens the Firebase sign-in pop-up and lands on `/feedback?reward`. Not checked: finishing a real Google sign-in. Bryan's own browser had the old announcement dismissed, which is why he saw no banner.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (deploy guard)

- `scripts/deploy.mjs` now refuses a deploy that would drop live work (`ef5a197`, docs `d7c0917`): before building it checks a clean tree, that the part's live commit is in `HEAD` (listing what would be lost), that `HEAD` is on `main`, and takes a per-part lock in the git common dir. `--check` runs only the checks (`all --check` for every part), `--rollback "<reason>"` for real rollbacks, `--allow-unknown-live` when a part has no marker. Rule in Working rules, `CLAUDE.md`, the rollback plan and chapter 9. Tests: `scripts/deploy-guard.test.ts`, `apps/worker/src/deploy-meta.test.ts`.
- Live markers: the app's `deploy-meta.json` as before; the sandbox gets `deploy-meta.json` and the Worker `GET /deploy-meta` (`DEPLOY_COMMIT`), both from their **next** deploy. Until then `sandbox` and `worker` deploys need `--allow-unknown-live` once. Nothing deployed. `apps/worker`'s `npm run deploy` now goes through the script.

### 6 December 2026, ~19:35 UTC — Bryan / Mac, desktop app (Claude, SDK wave 1 release)

Merged `claude/sdk-wave-1-ef044c` into `main` (`e32d887`), rollback row `07a2013`, deployed sandbox `9a47ee1a`, app `07a2013`, Worker `7c88ee0f-5860-4c2a-8bcd-287d7f9775b2` from a clean worktree (Bryan approved). Checks on the merge: typecheck, 953 unit, 135 Worker, the feature e2e files. Flaky on clean `main` too under 2–3 workers (not from this release): Jam Tracks key change (Play click lost), rhythm reading one-take, Tab Riff Trainer v1 loop test, chord play-along. Not pushed.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (announcement button)

- The site announcement can carry a button (`linkText`, `link`: a path on this site only, checked in the app and in `firestore.rules`); the admin form starts with Give feedback → `/feedback?reward` (`6bce225`). Rules released ~19:23 UTC; app deployed from `8d3c7d9` at 19:25 UTC (rollback row added). That build also restored the modals release (`e92390f`), which the Community-picture deploy `98b74c7` (built from `a8be41b`) had dropped. It does **not** include SDK wave 1 (`e32d887`): that session's own deploy was refused by its permission check, so its app side is still waiting for Bryan.
- The live announcement has no button until an admin presses Publish announcement again (the fields are filled in). Checked: unit test, e2e `feedback.spec.ts` "announcement can carry a button", live release `8d3c7d9`.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (misc: Community print, modals)

- Community hero is a two-colour print of six hands playing, full width (`7850e8c`); it went live with the banners release `a8be41b`.
- Community intro: picture on top of the lede, same width, beside the heading (`996919d`); deployed app `98d2d43` from current `main` after checking live `07a2013` is an ancestor. Checked live at 1440px.
- Every dialog is a `Modal` and every pop-up a `Popover` (`e92390f`); both close on a click outside or Escape, and the account menu now does. Deployed app `ce9288b` from a clean worktree (rollback row added); live: page tip and Share close on an outside press. Not checked live: the account menu (needs a sign-in) and dialogs that need data (calendar, paid limit).

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (banners stay put)

- Bryan saw the banner flash and vanish on reload. Causes: the announcement was baked into the pre-rendered HTML and `createRoot` threw it away, and Firestore's first cache-only snapshot said "missing". Fixed in `d20f00d` (SiteBanner, cached copy, snapshot strip) on top of the friction session's `7e5241c`; e2e `feedback.spec.ts` "promotion banner stays up". Deployed app `a8be41b` from a clean worktree of `main` (rollback row added). Checked live: no banner in pre-rendered HTML; the announcement stays from 0 ms to 6 s after a reload. Not checked live: the promotion (off), and pressing Show banner as an admin.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (friction fixes)

- **Live in app `a8be41b`** (deployed by the feedback-rewards session, 6 December 19:03 UTC): banners one line with More, Share and ? below banners (`7e5241c`, then handed to the feedback-rewards session, which is redesigning the banners); tool pages put the tool first (`572c927`): Customize with AI / Add a copy secondary, usage notes folded into How to practice, listening/recording pills in the tool bar's row, Open tuner only on acoustic mic tools (+ drone), visitor trial build line fixed.
- Correction to the review: signed-out Build tool is **not** a dead end; it's the visitor trial build (one per network). I spent this network's trial checking it.
- Tests: typecheck, unit tests; e2e resume/community/input/public/templates/looper/takes/full-screen pass except `takes.spec.ts:118` (known) and `templates.spec.ts:32` (YouTube "Mark rep" in a hidden frame; also fails on `main` without these changes). Checked locally by screenshot; not on the live site.

### 6 December 2026, ~19:30 UTC — Bryan / Mac, desktop app (Claude, SDK wave 1)

Four SDK and template tasks on branch `claude/sdk-wave-1-ef044c` (not merged to `main`, not deployed): `<lab-tab>` bends (`7@2b`), hammer-ons (`5@3h`), pull-offs (`7@3p`) and slides (`5@3s`) with screen-reader wording (`027699a`); `lab.excerpt.notes[].frets`/`fingers`, `tuning`, `capo`, `hasTab`, `toTab()` from MusicXML `<technical>`, Tab Riff Trainer v2 plays a score's own frets (`d036e8d`); `part.effects`/`band.effects` EQ, reverb, delay, drive through Tone with shared nodes and dry notes until the reverb is ready (`e4d987e`); new template Vocal Warm-Ups in Your Range, `/practice/vocal-warm-ups-in-your-range` (`97b7c27`). Checked on the merged branch: typecheck, 946 unit, 129 Worker, 147/148 e2e (notation, excerpts, timing, score player, sandbox, templates; the failure is the known `templates.spec.ts:32`). Release steps and the draft rollback row are in `docs/plans/sdk-wave-1-release.md` on that branch (sandbox, app, Worker together; the Worker deploy also refreshes `REFERENCE.md`, open task 23). Not verified: effects and warm-up cues by ear, a real voice, a phone, a real Guitar Pro/MuseScore tab export. Gotcha: a template that adds `"excerpt": true` gets the passage picker above it, which moves the frame; e2e clicks must wait for `excerpt-picker` first.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (feedback rewards)

- Promotion banner + reward feedback form + Admin → Feedback rewards with Award / Not used. Worker: `reward-feedback.ts`, routes in `app.ts`, migration `0013_reward_feedback.sql`, 6 tests. Web: `PromotionBanner.tsx`, `RewardFeedbackForm.tsx`, `FeedbackPage.tsx` (`?reward`, and the paid-limit report now goes to the Worker), `admin/FeedbackRewards.tsx`; `firestore.rules` allows `announcements/promotion` (dry-run compiled).
- Checked: typecheck, root vitest (931), Worker vitest (135), signed-out `/feedback?reward` in the browser pane. Not checked: signed-in sending, the admin panel and the banner in a browser (needs sign-in, a deployed Worker and the Firestore doc). Deployed ~18:55 UTC: Worker `afcf5f0b-4423-4118-b439-2725a3b0b78c` (D1 `0013` applied, table checked), app `6f327cf`, Firestore rules released (rules only, not indexes). Live `/feedback?reward` checked signed out; the new routes answer 401 without sign-in.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (friction review)

- New [friction review](plans/friction-review.md): live site walked signed out at desktop and phone; all 46 templates opened in Playwright (fake mic, no MIDI, no audio heard). Read-only; no app code, nothing deployed. Not checked: signed-in Library, real files in Song Chord Map / Transcribe, real pitch detection.
- Found live: signed-out **Build tool** goes to `/new` and shows "Designing your tool…" indefinitely with no Worker request; the mic "Stop mic" pill covers Reset and Full screen on mic tools.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (Capacitor plan)

- New [Capacitor app plan](plans/capacitor-app.md), linked from [mobile-app.md](plans/mobile-app.md) (decision 1 settled) and the [docs index](README.md). Planning only: no installs, no app code, no deploys. Bryan's scope of the day is in it: no AI in the app; Library, Community, Templates; the rest behind Beta features.
- Findings worth knowing before anyone builds:
  - **iOS bridge isolation.** Capacitor's iOS bridge handler doesn't check which frame sent a message, and Capacitor grants mic and camera to every frame. The plan patches both and makes them spike checks 2 and 3.
  - **`.well-known` files.** `firebase.json` ignores `**/.*`, so `.well-known` link files must be served by rewrites.
  - **Origins.** The Worker's hard origin check (`app.ts:271`) and the sandbox's `frame-ancestors` both need `capacitor://localhost` and `https://localhost`.
  - **Play testing.** An organization account skips Play's 12-tester/14-day test.
- Not verified: everything marked "Not confirmed" in the plan's sources; nothing was run on a device.

### 6 December 2026, ~18:35 UTC — Bryan / Mac, desktop app (Claude)

Sidebar cut to Library, Community, Templates; Settings → Beta features (Lessons, Live lessons, YouTube library, Calendar, all off by default) puts them under More; removed the "I hate AI" ribbon. Commits `9d305b1`, `8cce5f9`; app deployed from `8cce5f9` (rollback row added). Checked live: sidebar, Settings checklist, no ribbon. Turning a box on was checked locally, not on the live site.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Stop becomes Resume)

- Chord Progression Ear Trainer v4 (`templates/pop-schema-ear.html`, commit `387c793`): Stop calls `lab.clock.pause()` and turns into Resume; Resume calls `lab.clock.start()` and carries on. The browser test in `tests/e2e/templates.spec.ts` checks the label and that play resumes. Deployed app and Worker from a clean worktree of `387c793`; `/deploy-meta.json` reads `387c793`, and the live bundle has the new instructions. Saved copies of the template keep their old code until updated.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Song Chord Map: harder chords)

Bryan found the Song Chord Map missed more complex changes. `lab.theory.chordTimeline` is rewritten. It builds a pitch-class profile every 0.1 s (notes decay, so the next strum takes over) and compares it by cosine with 15 chord types on every root: triads, 7, maj7, m7, m7b5, dim, dim7, aug, sus2, sus4, 7sus4, 6, m6, add9. A bass on the root earns a bonus, and richer chords pay a small prior. Viterbi smoothing charges for each change of chord. The bass of each chord gives slash chords: inversions (C/E), and a held bass outside the chord (C/B, where a seventh heard only in the bass becomes a slash). Items now carry `root`, `quality` and `bass`, and Song Chord Map v2 respells them from those when transposed. Tests: 9 unit cases (ii–V–I, sus4→major, C C/B Am, C/E, m7b5/dim7/aug, changes every 0.5 s, a passing note, melody and silence) and a new `transcribe.spec.ts` e2e that runs synthesized strums through Basic Pitch in the browser (ii–V–I, Dsus4–D, C C/B Am, C/E G, a 0.6 s change, Am7 D7 Gmaj7 Em: all named right, on time). Unit 924/924, typecheck clean, Song Chord Map e2e passes. **Deployed** from a clean worktree at `38ddcbf` (rollback row `7f32715`): sandbox `66bbd26d`, app `38ddcbf` (`/deploy-meta.json` checked), Worker `c4c2f772-475d-4cfe-8c25-5993bf29d5b4` (no migrations). Live check: the template loads with no console errors, and the demo C–Am–F–G file gave C, Am, F, G on the live site. Pushed. Not tried on a real song or a full band mix.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Looper Pedal v3, deployed all of main)

Made the Looper Pedal easier with ideas from open-source loopers: SooperLooper (start on sound, undo), Loopers (one cycling control, coloured state), Loop Supreme (number keys per track, C for the click, tap tempo). The host's `record` takes `startOn: "sound"` (`apps/web/src/sandbox/looper.ts`, 3 new unit tests), and the SDK takes `at: "sound"`. Template v3 (`c587d9d`): free loops aren't rounded to the beat and show no tempo, and the first Record press goes on to record once the microphone is allowed. A stale `sources()` answer no longer switches the input back to MIDI. Looper e2e 20/20 over 4 runs. Deployed in two steps: `b899887` (sandbox `6d977ea8`, app), then all of `main` with the chord work `cafeef4`: app `e0619a8`, sandbox `64b5c7f0`, Worker `6dc2c8a6-3b29-4b6b-8594-dd954002b91a`. Rollback rows for both. Live: the new SDK on the sandbox, the Looper Pedal v3 page with both modes, Song Chord Map running. Not checked: recording with a real microphone, and Show the notes on the live site.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (finished Codex's chord work)

Codex ran out of credits partway through; this session finished and committed it. **Check my chord** (Chord-Change Minute v3, now `microphone` permission instead of `record`) listens until Stop listening (or the app's Stop mic) through `lab.mic.start({ chords: true })` and `lab.mic.onChordPitches`. The app reads an FFT spectrum every 80 ms and picks fundamentals with overtones discounted (`apps/web/src/sandbox/chord-spectrum.ts`). The tool counts a pitch class only when it appears in 2 of the last 3 readings, and it compares against the notes of the displayed shape. During the timed drill it follows the cued chord. **Song Chord Map** (new template, `/practice/song-chord-map`, Moises-style): `lab.media.transcribe` plus the new `lab.theory.chordTimeline` turn a passage of up to 90 s into a major/minor chart that follows playback, seeks on a tap and respells with transpose. Added here: settings (speed, key shift, loop) with presets and saved last values, `lab.result`, unit tests for `chordTimeline` and `chordPitches`, and the e2e Find press is now Enter (the frame resizes as the file opens). Tests: unit 917/917, typecheck clean, chord and Song Chord Map e2e pass. The YouTube bounded-video, groove-pads save and `<lab-lanes>` e2e tests also fail on clean `main`. **Not deployed.** `lab.takes.listen` stays in the SDK, but no template uses it now. Not verified: a real guitar into a real mic.

### 6 December 2026 · Bryan / Mac, Codex (tuner button Hosting release)

- Deployed `b702894` with `node scripts/deploy.mjs app` from clean worktree `/private/tmp/practice-tuner-button-b702894` after `npm ci` and the rules compilation dry run. Firebase reported release complete; live `/deploy-meta.json` reads `b702894`, deployed at `2026-12-06T15:24:05.570Z`, change "Style Open tuner as an outlined toolbar button". Previous live Hosting was `deb7e06`; rollback recorded in `docs/rollback.md`.
- Live `/practice/one-minute-chord-changes` returned the new toolbar. Browser verified Open tuner is a 44px button with 12px radius, icon, dark-theme surface and no underline; dialog opens and closes. No microphone capture needed. Worker and sandbox were not redeployed. Other sessions' uncommitted full-page/shared-toolbar work stayed out. Not pushed.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Full screen and Reset on every tool)

- Shared bar above every tool: **Full screen** covers the window with only the tool and an always-visible Exit bar. It uses the real Fullscreen API where allowed and falls back to the fixed 100dvh cover on iPhone. Exit, Escape and Back all leave it, and the tool's iframe is never reloaded. **Reset** confirms, then clears only that tool's saved progress and restarts it. Full page now sits above the AI ribbon (z-index 10000), and the tool fills the space under the two bars. Fixed a race in `full-page.tsx`: Escape right after entering left the browser stuck in full screen.
- Checked: typecheck, 906 unit tests, new `full-screen.spec.ts` (desktop 1280×800 and phone 375×812; 18/18 over six repeats), the mobile, public, sandbox and score-player suites (29 passed), and the browser pane at desktop and mobile preset (layout, Exit/Esc/Back, Reset dialog above full page). Not checked: a real iPhone or Android device.
- **Deployed** `62adb7d` from a clean worktree, sandbox then app: sandbox `5a1405f6`, Hosting (live `/deploy-meta.json` reads `62adb7d`). This also released the Score Player commit `f164dba` (phones, Pages, `lab.view`), which needs both parts. Rollback row `80c97a9`: sandbox `b41be5c5`, app `b702894`. Pushed `main`. Live check: `full-screen.spec.ts` passed against practicelabmusic.com (desktop, phone, Reset). Score Player loaded at 375 px with no page errors. No Worker change.
- 15:40 the Score Player session deployed app `f164dba` (older, no tool bar) and sandbox `d787201a`. **Redeployed app from `436d496`** (current `main`, same code as `62adb7d`) at 15:45; live `/deploy-meta.json` reads `436d496`, and the live checks passed again. Sandbox stays `d787201a`. Rollback row `436d496`. The reload banner names that rollback-row commit, because `isHandoffNote` doesn't skip "Rollback row" commits.
- **All three parts now match `main` (16:05):** Worker redeployed from `2855681` → `335edde7-ba57-4f09-bdc2-64e23d59a494` (it was `d83cb862` from `deb7e06`, missing `f164dba`'s SDK reference, protocol and Score Player template). App `436d496`, sandbox `d787201a` (`f164dba`; sandbox code unchanged since). Every commit in the rollback table is an ancestor of `main`, so nothing that was live is missing. Rollback row `2855681`. Checked: the bundle contains `lab.view`, and `/free/offer` returns 200. Superseded 16:12 by the all-of-`main` release `e0619a8`, which includes all of this. My two warnings meant for the Score Player session went to the Looper Pedal session by mistake.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Score Player layout, full page)

- `<lab-sheet>` fits the width (smaller notes on phones, `sheetScale`), redraws on resize, and has a **Pages** layout (A4 pages with a shadow). Toolbar: one main row (Open, Play, bar, −/+, Pages, Full page) and Practice options folded under 520 px; 44 px targets and 16 px inputs on touch screens. No more sideways scroll on an iPhone.
- **`lab.view`** (new): `setFullPage(true)` after a press asks the app to cover the window with the tool; the app's own Exit bar (`sandbox/full-page.tsx`) is always on top, Escape works in the tool and the app, and desktop/Android also get real browser full screen. Protocol: request `"view"`, input event `{ kind: "view" }`. In full page the score fills the screen and scrolls with the cursor.
- Score Player template: the keyboard no longer shows when its setting is off (`[hidden]`), and Pages is remembered.
- The side session "Full screen + Reset on every tool" builds on `full-page.tsx`; its `tool-bar.tsx`, `ToolFrame` bar and CSS stay uncommitted (only my `ToolFrame.tsx` hunks were committed).
- `REFERENCE.md` documents `lab.view` and the new `<lab-sheet>` options; the AI builder reads it from the Worker, so it sees them after the next Worker deploy.
- **Deployed** from a clean worktree: app `f164dba` (`/deploy-meta.json` checked) and sandbox `d787201a` (new SDK bundle checked live). Rollback row in `rollback.md`. Live check (WebKit, iPhone 13 size): Pages, full page, play with the cursor, Exit.
- Not done: a real iPhone; a Worker deploy so the AI builder reads the new `REFERENCE.md`.

### 6 December 2026 · Bryan / Mac, Codex (Open tuner button)

- Replaced the underlined link-like styling with the shared outlined button treatment: app surface/ink/border/radius/focus tokens, tuning icon, 44px minimum target and a padded surface-2 toolbar above the tool. Shared ToolFrame updates every instrument tool; popup behavior is unchanged. Added aria-haspopup="dialog".
- Inspected the local Chord-Change Minute page in the browser; confirmed the 44px button and 12px radius, and opened/closed the tuner popup. Typecheck, 900 root unit tests, 129 Worker tests and the public practice-page browser check passed. No new tests for the cosmetic change. Not deployed or pushed.

### 6 December 2026 · Bryan / Mac, Codex desktop (metronome templates)

- Offbeat Click Ladder removes a quiet beat reference after the first bar at each offset, then brings back quarter notes for a check. Metric Modulation Metronome loops a tempo pivot and reduces its preview cues over three rounds. Tempo Switch Practice shuffles three tempos and tallies self-rated clean takes at each speed. All three have routine settings, results, public practice pages and catalog artwork. Research included [GigClick](https://gigclickapp.com/practice/), [Prog Metronome](https://github.com/JayC180/prog-metronome), [Metrognome](https://github.com/elgeffe/metrognome) and [Allingham and Wöllner](https://journals.sagepub.com/doi/full/10.1177/03057356211073481).
- Deployed `deb7e06` from a clean checkout to Hosting and Worker `d83cb862-636f-4a3a-bd50-1b42b8794bed`. Rollback targets are `890146d` and Worker `890b26e5-bac6-4b07-8912-2674a0da154b`. No migrations, sandbox deploy or push.
- Typecheck, 900 unit tests and seven targeted Playwright checks passed. Played each live page in Chromium at 390 px and verified prerendered HTML, both image formats, sitemap entries and the hosted builder offer. The Worker bundle contains all three examples. Real-device audio and a hosted AI request were outside this check.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (chords from the microphone)

`lab.takes.listen({ seconds })`: the app records 0.5–10 s from the chosen input, transcribes it with Basic Pitch (skipping the device latency, as a take's offset), returns only the notes and keeps nothing. A press is required, as for `record`. While it listens, the state is `recording` with `take: null`, and the app's sign says "Listening (not kept)". `stop()` ends it early. Chord-Change Minute v2 (adds the `record` permission) has Check my chord: it names what it heard and lists missing and extra notes against the chord's spelling. Code `890146d`, rollback row `c424c4f`. Deployed from a clean worktree: sandbox `b41be5c5` and then app `890146d` (`/deploy-meta.json` checked). The app went out from `c424c4f` first and was redeployed from `890146d` two minutes later, so the reload banner names the change. Tests: unit tests (4 new), e2e "hears a chord from the microphone" (the fake mic's A4 is heard as A; C# and E are missing), and the takes and looper e2e, where the Sing-Back failure is the known one. Live check: the button reaches the app, but the browser pane has no microphone ("Requested device not found"). **Not verified: a real chord strummed into a real mic.**

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (alphaTab spike)

Read a Guitar Pro 7 file with alphaTab 1.9.0 into the `Excerpt` shape plus string/fret, bends, hammer-ons and slides; tempo and meter changes came through. Findings and a build plan: `docs/history/plans/alphatab-spike.md`. Nothing deployed; no app code or packages changed. Not tested: real GP3–5/GPX/GP8 files, Vite bundling, a browser.

### 5 December 2026 · Bryan / Mac, desktop app (Opus) (reload banner, dev environment plan)

- Finished the Grok session's reload-banner work (`a0cd756`, `ab6eb7e`). The prod build writes the newest change the admin log shows into `deploy-meta.json` (`change`). The banner shows it under "A new version…" and has Dismiss, remembered per deploy in localStorage. `isHandoffNote` now also skips "session handoff" and "Record the …" commits, so the admin log hides them by default too. The banner pads its right side so the page's Share and ? buttons no longer cover it. Checked: typecheck and 307 web unit tests. In a local serve of the prod build, a faked new deploy showed the banner at 1024 px and 375 px, and Dismiss hid it. Deployed Hosting from a clean worktree of `ab6eb7e`: live `/deploy-meta.json` reads `ab6eb7e`, and home, templates and a practice page returned 200. Rollback row added. Not pushed.
- New [plans/dev-environment.md](plans/dev-environment.md): a separate Firebase project, a `[env.dev]` Worker and D1, and a `dev` Pages branch, with Stripe test mode and a $5 OpenRouter key. Not started. It has open questions for the owner.

### 5 December 2026 · Bryan / Mac, T3 (Grok) (chord progressions by genre)

- The progression ear trainer (`templates/pop-schema-ear.html`, still at `/practice/pop-chord-progression-ear-training`) now quizzes 49 progressions: pop, rock, jazz, blues, classical, country, Latin, gospel, film, funk, hip-hop and reggae. A genre menu limits the set. All genres asks four at a time. Twelve-bar and eight-bar blues are drawn in rows of four. Checked with the template, SEO and match tests, and the browser test (a mixed question, the pop set, and a blues form). Deployed from a clean worktree of `6ace3a6`: Hosting `/deploy-meta.json` reads `6ace3a6` (6 December, 02:17 UTC). The practice page returned 200 and names jazz and blues progressions. Sandbox production serves the new score bundle (preview `fac8e20c.practice-lab-sandbox.pages.dev`). Worker `808bb248-bbfa-42bc-be2b-23f891c449e6`, no new migration. This hosting release also includes the Score Player commit `562e0c2`.

### 5 December 2026 · Bryan / Mac, T3 (Grok) (remove the twelve-tone matrix)

- Removed the Twelve-Tone Row Matrix from the catalog. The practice page, template, search match, pictures and the browser test are gone. The old addresses redirect to `/templates`. The Templates page now features the Pop Progression Ear Trainer. Checked locally: the list and a "twelve tone" search omit it, and both old addresses say the page is missing. Typecheck, 876 unit tests and 129 Worker tests passed. The public Playwright file did not run: the sandbox build in this folder is broken by an uncommitted `score-player` import that is not part of this change. Deployed from a clean worktree of `5ca19e8`: Worker `6d5ccc58-b300-4809-a388-720b6b3a622f` (no new migration) and Hosting. Live `/deploy-meta.json` reads `5ca19e8` (6 December, 02:02 UTC). The three old addresses return 301 to `/templates`, and the sitemap has no twelve-tone URL. Sandbox was not redeployed. Not pushed.

### 5 December 2026 · Bryan / Mac, Cursor (Grok) (Open Music Theory proposal)

- New proposal [open-music-theory.md](proposals/open-music-theory.md), from a crawl of OMT2's contents, workbook, and the chapters a checker would encode. Every chapter is mapped to a drill. Forty-seven fit today's SDK; six wait on an imported score. Indexed from the proposals README. Not committed. No app code.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Basic Pitch for the musician's own file, worker)

- `lab.media.transcribe({ from, to })` (`9cc40d0`): the app decodes the file open in its media player once and hears the looped passage (or a range); 90 s at most, and a whole long file with no loop is refused with a message. Transcribe by Ear v3 has Guess the notes (lights them on its keyboard, Add to my notes).
- **Bug found live and fixed (`1a224a5`):** the first transcription on a page (loading and compiling the model on the main thread) blocked it for over 4 s, and the watchdog stopped the tool ("stopped responding"). This hit `lab.takes`/`lab.looper.transcribe` too since `fd4320f`. Basic Pitch now runs in a Web Worker. TensorFlow.js 3's `setTimeoutCustom` reads `window`, so the worker declares `window = undefined`. The watchdog also no longer counts time when its own timer fired late. Checked live on a fresh page: Am heard, no long tasks on the page.
- Deploys, each from a clean worktree after a rollback row: sandbox `dc13117a` + app `14cfa41` (after the reload-banner deploy `ab6eb7e` was live, which it includes), then app `1a224a5`. Live `/deploy-meta.json` reads `1a224a5`.
- Checked: typecheck, 890 unit tests, browser tests for transcription (chord, melody, Looper, Transcribe by Ear) and the media, looper, takes and templates suites. Under 4+ parallel workers some mic-timing template tests fail, but they pass alone. The two failures already noted below are unchanged.

### 5 December 2026 · Bryan / Mac, desktop app (Opus) (Basic Pitch, rollback plan)

- Started [plans/rollback.md](rollback.md) at the owner's request; `CLAUDE.md` now asks for a row before every deploy.
- Basic Pitch for takes and loops (see Current state). Checked: typecheck, 885 unit tests; browser tests for a synthesized chord and melody (all notes heard), the Looper hearing the test microphone's A4, templates, takes and media.
- **Already failing before this work** (they fail the same way on a clean worktree of the commit before it): `media.spec.ts` "<lab-lanes source=\"media\"> follows the musician's file" (playhead stays on Bar 1) and `takes.spec.ts` "Sing-Back records each answer" (Hear me never appears). Not investigated.
- Deployed from a clean worktree of `fd4320f`: sandbox (preview `15b3dfce.practice-lab-sandbox.pages.dev`) and hosting; live `/deploy-meta.json` reads `fd4320f`, and the model files load from `/models/basic-pitch/`.

### 5 December 2026 · Bryan / Mac, desktop app (Opus) (`<lab-sheet>` and the Score Player)

- Built `<lab-sheet>` (SDK) and the Score Player template, and moved the lesson score page onto the same engine; see Current state. Phases 1, 2, 4 and 5 of the Score Player plan are partly done; recording sync, a score library page, tab/fretboard views and sharing are not.
- Added the template's practice page, search text, matcher words, README row and pictures. These went into files the pop-progression session was editing at the time (`seo.ts`, `search-details.ts`, `template-match.ts`, `template-images.ts`, `templates/README.md`): only my lines were committed, theirs are still in the working tree.
- Deployed from a clean worktree of `562e0c2` (the working tree had the pop-progression session's unfinished edits): sandbox (preview `547745b0.practice-lab-sandbox.pages.dev`) and hosting; live `/deploy-meta.json` reads `562e0c2`. Live check: a score played on `/templates/score-player/edit`, cursor at bar 2, no page errors; `/practice/musicxml-score-player` returns 200.
- Checked: typecheck, 882 unit tests, 133 browser tests (templates, notation, score player, lesson scores, excerpts, sandbox, export, input). Not checked: a real MIDI keyboard in wait mode, a long multi-page score on a phone, transposing parts (they play as written).

### 5 December 2026 · Bryan / Mac, desktop app (Opus) (tuner, Open Music Theory templates, lesson scores)

- Compared our pitch detector with pitchy (McLeod) on synthetic tones with controlled noise: ours kept (equal or better; about 10x on inharmonic bass). Fixed YIN reading low pure tones sharp in noise; tuner shows whole cents. `f765686`, sandbox and hosting deployed.
- From [open-music-theory.md](proposals/open-music-theory.md): Pop Progression Ear Trainer and Twelve-Tone Row Matrix (`3f380f8`, placeholder bars `96b86b2`), Scale Ear collections (`93e5ce9`). Hosting deployed after each.
- Lesson scores with OpenSheetMusicDisplay (`2679d3a`): sandbox `score.html`, `services/scores.ts`, `LessonScores`. Sandbox and hosting deployed; live `/deploy-meta.json` reads `2679d3a`. Score page CSP and script checked live.
- Wrote [plans/score-player.md](plans/score-player.md) (Soundslice-like player; plan only, three decisions for the owner).
- Checked: typecheck, 878 unit tests, lesson, excerpt, sandbox and template Playwright files. Not checked: tuner on a real instrument, a score on a phone or in the dark theme, a teacher's real `.mxl` export on the live site.

### 5 December 2026 · Bryan / Mac, desktop app (Opus) (FSRS and open-source research)

- Researched open-source projects like Practice Lab; written up in [proposals/open-source-inspiration.md](proposals/open-source-inspiration.md) (licences: GPL/AGPL ones are ideas only).
- Replaced the Leitner review schedule with FSRS (`ts-fsrs` 6.0.1, MIT) and added `lab.spaced`; the quiz template is v2. Committed `fc54af7`. Someone else's commit `71ed4b8` (handoff, `.gitignore`, exposure plan) landed on top and `main` was pushed with both.
- Deployed sandbox from `fc54af7` (preview `67f83208.practice-lab-sandbox.pages.dev`) and hosting: `/deploy-meta.json` reads `71ed4b8` (6 December, 01:18 UTC). Worker not redeployed (unchanged).
- Checked: typecheck, 870 unit tests, the template, today, resume and library Playwright files (two microphone tests failed only under parallel load and passed on rerun). Live: one card answered right on `/practice/music-theory-flashcards`.
- Not checked: a routine's review over several days (only unit-tested), a saved copy upgrading in a real browser with old boxes (covered by the e2e test). `ts-fsrs` declares Node ≥24; this Mac has 26, the repo says ≥22.12.

### 5 December 2026 · Bryan / Mac, T3 (Grok) (YouTube library attach)

- A saved video can be attached to a lesson or routine from the YouTube library. A lesson plays that video on the page. Committed `0e0a5f8`. This note sits on top of it. Not pushed.
- Deployed hosting from a clean checkout of `0e0a5f8`. `/deploy-meta.json` reads `0e0a5f8` (6 December, 00:45 UTC). Checked live at 390 px: saved a video, attached it to a new lesson, the lesson showed the player, then removed it. No page errors and no sideways scroll. Worker and sandbox were not redeployed. The exposure-plan notes and `.gitignore` stayed uncommitted.
- Checked before the commit: typecheck, 860 root tests, 129 Worker tests, and both YouTube library Playwright tests.

### 5 December 2026 · Bryan / Mac, T3 (Grok) (newest template)

- The Templates page features the template whose file was added most recently. Right now that is Random Chord Progression and Rhythm. Committed `9d8941b` and pushed (`4a0763f..9d8941b`, which also published the dialog-backdrop commits).
- Deployed hosting from a clean checkout of `9d8941b`. `/deploy-meta.json` reads `9d8941b` (6 December, 00:26 UTC). The live Templates HTML includes the featured box. The main bundle is `index-2ckkFHAd.js`. Worker and sandbox were not redeployed. YouTube library edits, the exposure-plan notes, and `.gitignore` stayed uncommitted and out of the build.
- Checked before the commit: typecheck, 860 root tests, 129 Worker tests, and 12 Playwright tests (public pages and resume).

### 5 December 2026 · Bryan / Mac, T3 (dialog backdrop)

- Confirm, paid-limit, calendar, and YouTube player dialogs close from a click on the backdrop, using the same `clickedDialogBackdrop` check as the tuner popup. A click inside the dialog stays in the dialog. Committed `702925c`. Not pushed.
- Hosting `/deploy-meta.json` reads `702925c` (6 December, 00:19 UTC). The live bundle `index-DYeoL-LI.js` contains the backdrop check. Home returned 200. This release also publishes the practice randomizer, which was already on `main` (`4a0763f`). `/practice/random-chord-progression` returned 200. The sandbox is preview `e3ad1e79.practice-lab-sandbox.pages.dev` and includes `lab.randomizer`. The roll was not tried in a browser on the live site. Worker was not redeployed (still `77e35cf1` from `e350be3`).
- Checked before the commit: typecheck, 857 root tests, 129 Worker tests, and 21 Playwright tests (YouTube library, calendar, library). The YouTube test closes the player by clicking the corner.
- Left uncommitted: YouTube library page, inline lesson player, exposure-plan notes, `.gitignore`, and the other session's Templates featured box. That box was saved after the hosting bundle was built, so it is not in this release.

### 5 December 2026 · Bryan / Mac, T3 (Grok) (newest template)

- The Templates page header now has a featured box for the template file added most recently, read from git when the app is built. It shows Random Chord Progression and Rhythm, with its picture, and opens `/practice/random-chord-progression`. A search hides the box when that tool doesn't match. Checked in the browser in dark and light, and at 390px. Not committed. The dialog-backdrop session's files were left alone.

### 5 December 2026 · Bryan / Mac, T3 (practice randomizer)

- Added `lab.randomizer` (a progression that starts at home and ends so it can loop, a one-bar rhythm, and a scale lick, repeated from a roll number) and the Random Chord Progression and Rhythm template at `/practice/random-chord-progression`. Lock a numeral and roll the rest. Color level can add a secondary dominant or a borrowed chord. Share image is `social/random-chord-progression.jpg`.
- Checked: randomizer unit tests, template checks, and the page in the browser (a new roll, a key change to G, and the count-in). Committed and pushed. Not deployed. YouTube library edits and the exposure-plan notes stayed uncommitted.

### 5 December 2026 · Bryan / Mac, Cursor (search descriptions)

- Every public page now has a longer description in its structured data, in `apps/web/src/library/search-details.ts`. The short line under the title, the search snippet, and link previews stay as they were. Home, About, Guides and each guide, Templates, Community, Terms, Privacy, and every built-in practice page are covered. Signed-in app pages stay `noindex`.
- Deployed hosting from `4e5785c`. `/deploy-meta.json` reads `4e5785c` (6 December, 00:09 UTC). Checked live: interval ear training, Templates, home, About, a guide, and Privacy. Each meta description is still the short snippet (under 160 characters). The structured-data description is the longer one (about 600–700 characters). Worker and sandbox were not redeployed. Not pushed. The in-progress Practice Randomizer was left out of this deploy; that session still has it uncommitted.

### 5 December 2026 · Bryan / Mac, T3 (admin advertising deploy)

- Finished the Admin Advertising section and deployed it. The panel matches the December 5 recheck: billing blocker cleared, ad still under review, campaign enabled and not serving. `/deploy-meta.json` reads `d5592f0` (23:42 UTC), on top of `d4b085b`. The live admin script contains Advertising, Practice Lab Campaign, and "not serving yet". Export all is still in the Your tools script. Hosting only. Not pushed. The chromatic tuner stayed local.

### 5 December 2026 · Bryan / Mac, Cursor (chromatic tuner)

- Added a chromatic tuner for any instrument: `templates/chromatic-tuner.html`, practice page `/practice/chromatic-tuner`, and `lab.tuning.instruments` (guitars, basses, ukuleles, orchestral strings, banjo, and B♭, E♭ and F winds). `<lab-tuner instrument>` shows the nearest string and cents to a tenth. The needle eases over about a quarter of a second and jumps when the note changes.
- Tools that hear an instrument (microphone, MIDI, or a recorded input) get an Open tuner link. It opens the chromatic tuner in a popup; clicking outside the popup closes it and stops that microphone.
- Pitch detection is YIN (FFT, as in aubio) refined on the spectrum, on an 8192-sample window. Steady tones from the guitar's low E up read within a tenth of a cent; the lowest bass notes within about a third of a cent. In the browser, the popup heard A4 a little flat and read in tune, and a click outside closed it.
- Pushed `e350be3` and deployed it. Hosting `/deploy-meta.json` reads `e350be3` (23:48 UTC). Worker `77e35cf1-eb61-4a68-a19f-969ef3569bb3`. Sandbox preview `213dd6d2.practice-lab-sandbox.pages.dev`. `/practice/chromatic-tuner` returned 200, and the pitch-matching page includes Open tuner. Uncommitted YouTube and dialog edits were left out.

### 5 December 2026 · Bryan / Mac, T3 (export all deploy)

- Deployed Your tools Export all. `/deploy-meta.json` reads `d4b085b` (23:24 UTC). The release is the live YouTube commit `68be136`, the Polyrhythm keyboard fix, and `8fae49d`. The live Your tools script contains "Export all". Home and the Bing verification file returned 200. Hosting only. Not pushed. Worker and sandbox were not redeployed.

### 5 December 2026 · Bryan / Mac, T3 (Polyrhythm hosting deploy)

- Finished the hosting release that stopped while the public pages were being generated. Clean checkout `/tmp/practice-poly-release-3561c71` is `3235b33`: YouTube release `68be136` plus the keyboard fix from `3561c71`. Firebase Hosting `/deploy-meta.json` reads `3235b33` (23:05 UTC). The live Polyrhythm script, YouTube library script, practice page, and main bundle match that build byte for byte. The script includes the focus move after a voice or input change. Hosting only. Not pushed. Worker and sandbox were not redeployed. Saved copies of the trainer keep their old code.

### 5 December 2026 · Bryan / Mac, T3 (export all tools)

- Your tools (`/tools`) has Export all. It downloads `practice-lab-tools.zip`, one HTML file per current tool, the same file a single export saves. Search does not limit it. Duplicate titles are numbered. Empty libraries hide the button. Unit tests and the browser test passed. Not committed or deployed.

### 5 December 2026 · Codex / YouTube attachments and dialogs

- Firebase Hosting live at `68be136`, verified via deploy metadata. Library-to-lesson/routine attachment, inline lesson video, and native modal backdrop dismissal. Isolated release checkout `/tmp/practice-youtube.bWrW6o` contains `747181f`, `5d789ce`, and `68be136`; carry these changes into the next release. No push. Typecheck, 819 root tests, 129 Worker tests, and both YouTube browser tests passed. Real YouTube playback and signed-in production writes were not tested.

### 5 December 2026 · Bryan / Mac, Codex (polyrhythm keyboard fix)

- Reproduced the reported zero-hit behavior with native F/J key events: selecting a voice leaves focus on a select, and the trainer ignores all keys from selects. Focus now moves to the active pad after voice/input selection. F/J also work for the corresponding single voice; labels and instructions updated, template v2.
- Added real keyboard regression coverage and audio-clock-timed Space inputs: all three hits score without stopping playback. Existing test had called tap() directly and missed the input issue. Four focused browser tests passed; single-voice F/J assertions subsequently passed. Typecheck, 820 unit and 129 Worker tests pass. Initial real-time test sampled too slowly and missed its targets; corrected polling to 10 ms, no scoring/tolerance changes.
- No push or deploy. Existing saved/customized copies are not rewritten. Pending Ads/Admin and other sessions' YouTube changes stay outside this fix. No microphone claim: user confirmed keyboard input.

### 5 December 2026 · Bryan / Mac, Codex (Bing Webmaster Tools)

- Confirmed Bing's canonical property and successful imported sitemap; 70 discovered URLs, no warnings
  or errors. URL Inspection showed Community discovered but not crawled. Recommendations had no data.
- On build `43f3521`, all 72 live sitemap URLs passed HTTP, canonical and initial HTML checks. Three
  Fretboard Intervals community pages share a title and description. Documented the duplicate review,
  IndexNow setup and reporting steps. No live submissions or account changes.
- Added Bing shortcuts under Admin → Services and tools → Analytics and search. Typecheck, 820 unit
  tests, 129 Worker tests and 6 public-route Playwright tests passed. Browser coverage includes the
  guest admin gate; the Bing entries were checked in unit tests. No push or deploy.

### 5 December 2026 · Bryan / Mac, T3 (push and hosting deploy)

- Pushed `main` to origin at `532173a` (`d2de210..532173a`). Deployed Firebase Hosting from a clean checkout of that commit. `/deploy-meta.json` reads `532173a` (22:46 UTC). Home, Templates, and https://practicelabmusic.com/BingSiteAuth.xml returned 200 (`application/xml`, 85 bytes). Hosting only. The Worker and sandbox were not redeployed. Uncommitted Abort and start, search images, and the Admin Advertising section stayed local.

### 5 December 2026 · Bryan / Mac, Codex (payment update recheck)

- Fresh Billing summary no longer shows account billing-information blocker after owner payment update. Last payment now $10 manual on Dec 5; balance $0, no upcoming payments. Current-month payments card still $0: reconciliation not confirmed. No agent payment or method changes. Settings still showed no backup; owner then said it was added, final assignment unconfirmed. Fresh Ads page still Pending / Under review. Enabled campaign can spend once approved.
- Updated Admin snapshot, Services, runbook and exposure summary. Typecheck checked for this update; prior targeted service tests passed. Not deployed or committed; other sessions' changes untouched.

### 5 December 2026 · Bryan / Mac, Codex (Ads billing and management audit)

- Read-only Ads review: published **Practice Lab Campaign**, enabled, Search, $50 total Dec 5–30 (GMT), Eligible (Learning). An unfinished Performance Max draft remains. Billing balance/current-month net cost $0, no upcoming payment, Postpay and a primary method present. No backup method is a separate warning; it does not establish why the billing-information blocker remains. Ad Pending / Under review, strength Poor. No live campaign, card, billing or agreement changes made.
- Networks include Search partners and Display; AI Max on; Target ROAS 200%, account-default Page views. Recorded these differences from the plan. Published ad copy differs from the earlier draft; ad-table link uses HTTP www homepage. Geographic/language settings, final URL redirects, keyword match types, conversion implementation and linked Cloud balance/profile isolation not verified. Old performance ranges excluded launch day; no claim of zero launch-day traffic.
- Added `docs/features/google-ads.md` (evidence, open issues, operation/pause steps, reporting caveats). Updated exposure plan/docs index. Added Admin Advertising navigation/section, dated snapshot, issues and dashboard links; Services entry uses the same link source. It cannot read live spend or pause ads. No private payer/card data stored.
- Typecheck and targeted admin Services tests (2) pass; diff whitespace check passed. Not browser-tested locally, not pushed, committed or deployed. Other sessions' work is untouched. Local changes remain for review/release; runbook GitHub links become usable once pushed.

### 5 December 2026 · Bryan / Mac, Codex (template image cache fix)

- Deployed `43f3521` to Firebase Hosting. The first screenshot release reused the 35 existing thumbnail URLs, which browsers could cache for 24 hours. All 39 cards and share previews now use a revision parameter, and the catalog banner is a collage of real tools.
- Typecheck, 816 root and 126 Worker tests, and three browser tests passed. A Chromium tab seeded with cached paintings loaded the screenshot replacements without clearing its cache. The live 39 cards, share tags, banner, and all 78 versioned assets matched the build. Hosting only. No push.

### 5 December 2026 · Bryan / Mac, Codex (template screenshot release)

- Deployed `d77cb2f` to Firebase Hosting from a clean detached worktree. The Firestore rules dry run passed. A concurrent session added the Bing verification file from `1591346` to the build. Hosting only.
- Verified the live deploy marker, all 39 catalog thumbnail references, the Open Graph and Twitter images on all 39 practice pages, and the bytes of all 78 live assets. Typecheck, 815 root and 126 Worker tests passed in the deploy worktree. No push.

### 5 December 2026 · Bryan / Mac, T3 (Bing verification)

- Added `apps/web/public/BingSiteAuth.xml` (`1591346`) and noted it in the search docs and roadmap. It went out with the hosting release whose `/deploy-meta.json` reads `d77cb2f` (22:23 UTC). Live check: https://practicelabmusic.com/BingSiteAuth.xml and the web.app copy return 200, `application/xml`, 85 bytes, the file Bing provided, with no redirect. The Google verification file still returns 200. Not pushed. The owner still clicks Verify in Bing Webmaster Tools and submits `https://practicelabmusic.com/sitemap.xml`.
- This folder's unfinished Abort and start and search-image edits were not part of the build. Hosting only.

### 5 December 2026 · Bryan / Mac, Codex (Google Ads campaign draft)

- The user clarified the campaign should introduce Practice Lab Music as a whole. Alternate Ads account `541-016-8637` lists `Search-1` under Draft campaigns with seven broad-site keywords, seven headlines and two descriptions; other assets remain incomplete. An earlier Performance Max draft is also listed. Neither is published or enabled. Search-1 budget screen shows $50 campaign total (Dec 5–30) but also reports a save error and flags Budget/Review; confirm successful saving before resuming. This is not a launch authorization. No payment method or billing setup was added. The alternate account's linked Cloud balance remains unverified.
- The user completed the Enhanced Conversions consent step during browser takeover. Confirm account-level data settings before launch.
- Updated `docs/plans/exposure-plan.md` and the Admin Services entry/tests to match draft status, budget and billing uncertainty. Google Ads overview visibly lists Search-1 under Draft campaigns, and the account still shows zero campaigns. No tests were run; nothing was deployed or committed.

### 5 December 2026 · Bryan / Mac, Cursor (abort and start, search pictures)

- Committed `0bf9196` and deployed it from a clean checkout. The Worker is `e49a408e`; migration `0012_busy_run.sql` applied first. Firebase Hosting `/deploy-meta.json` reads `0bf9196` (22:49 UTC). Firestore rules dry run passed. Not pushed.
- When free AI says a request is already running, the Workshop, lesson cleanup and the planner show Abort and start. That sends `X-Replace-Running` and the new request takes the account's slot. Checked before the commit: typecheck, 819 unit tests, 129 Worker tests.
- Live HTML: home, About, Guides and Community point at their own jpg. Templates points at `template-catalog.jpg`. Terms stays on `home.png`. The Google Ads admin files in this folder were not in the commit or the build.

### 5 December 2026 · Bryan / Mac, T3 (deploy finished artwork)

- Deployed `8702001` to Firebase Hosting from the clean pending-release checkout. `/deploy-meta.json` reads that
  commit (21:53 UTC). Practice pages no longer include the large illustration; the Polyrhythm page's `og:image`
  is still the jpg, and Accidental Practice and Echo a Phrase return 200. Hosting only. Not pushed.
- The unit test for practice artwork passed before the deploy. The author of `44dc5e8` had already run typecheck,
  815 unit tests, 126 Worker tests, and 14 browser tests.
- Left unfinished, so not deployed: Abort and start (the button component and migration `0012` are untracked; the
  Worker and page wiring is still in the stash), and the template-screenshot capture (an uncommitted script and
  route edits, still in flight).

### 5 December 2026 · Bryan / Mac, Codex desktop (pending changes release)

- Pushed and deployed `641e2c0` from a clean checkout. It includes Workshop publishing, the version dropdown,
  practice title alignment, three template updates and the docs reorganization. Firebase Hosting was the
  only release target. The unfinished Abort and start component and migration `0012_busy_run.sql` remain local
  with their implementation in a stash.
- Typecheck, 815 unit and 126 Worker tests passed. In browser checks, 115 passed on the first run, two on
  retry, and the sign-in prompt passed with Firebase configured. Production smoke checked the public
  URLs, canonicals and sitemap and exercised all three changed practice tools in phone-sized Chromium.

### 5 December 2026 · Bryan / Mac, desktop app (Claude coordinator: release `4cd2d3f`)

- **Live from `4cd2d3f`** (pushed to GitHub): site, sandbox and Worker (`a0a8552b`; no D1 migrations pending).
  Integrated on `claude/release-dec5` in a scratch worktree (the main checkout had staged files then): easy wins 1–2
  (`165a495`), the three e2e fixes (`e7a5fb1`: planner effort low by default, drops under the toast, looper test),
  reuse-next items 1–6 (`claude/reuse-next-52ea08`) and performance-next 1–5 (`claude/perf-next-54434d`, with
  `994e139` mounting the media and video panels statically again). Local `main` fast-forwarded to it.
- Checks: typecheck, 811 unit, 126 Worker; full Playwright 235 passed, 2 skipped; the live-lesson suite (Chromium,
  Firefox, WebKit, mixed pairs) 24 passed, 6 skipped. Live `/deploy-meta.json` reads `4cd2d3f`; `/`, `/templates`,
  `/calendar`, `/live` return 200; the sandbox's `run.html` matches the build.
- **Gotcha:** `media.spec.ts` "<lab-lanes source="media"> follows the musician's file" fails whenever `.env.local`
  (real Firebase config) is present, on unchanged `main` too; it passes without it. Test-environment issue, not
  investigated further.
- Not checked: Google sign-in on real phones (Auth now loads at startup only on a device that was signed in), the
  shared microphone code with headphones on a real device, the `.ics` import on a phone, lessons by hand signed in.

### 5 December 2026 · Bryan / Mac, desktop app (reuse-next)

- Branch **`claude/reuse-next-52ea08`** (own worktree, not merged, pushed or deployed), one commit per item of
  [reuse-next.md](plans/reuse-next.md), behaviour unchanged except where noted:
  1. `866f484` one raw microphone (`services/raw-mic.ts`: constraints, the missing-microphone sentence,
     stopping tracks, `addWorklet`) for tool input, the looper, takes, `/audio` and live lessons. Visible: the
     looper and takes now show "This browser can't use the microphone here." on its own (it was a lower-case
     copy after "Couldn't open the microphone:").
  2. `2989269` one peak loop (`services/peaks.ts`); edges and rounding are arguments; outputs pinned in a test.
  3. `b2b1eaf` lessons on `IndexedDbRecords` / `FirestoreRecords` at the same database, store and Firestore
     path. Not checked by hand while signed in (the e2e suite runs as a guest).
  4. `4e23d8d` one Markdown splitter (`app/markdown.ts`) and `parseInline` for page copy, admin chat and page
     help, with the link rule passed in; help still links only this site's paths. Visible in help only:
     emphasis, inline code, headings and code fences render instead of showing their marks.
  5. `de2d7d7` `SECRET_PATTERNS` in `packages/protocol` (`secrets.ts`). **Deploy the Worker and the app from
     the same commit.**
  6. `5728e1d`…`b97755f` `workerFetch` (`services/worker-request.ts`, explicit `appCheck`), one caller per
     commit: completion codes, billing, help credits, admin chat status, Credits page, admin page, TURN relay.
     `protected-requests.test.ts` is unchanged and passes.
- **Skipped:** item 6's `services/publish-check.ts` (the publish panel is in flight); item 7, template pieces
  (several days, changes the AI's prompt, needs a sandbox deploy first, `npm run bench` spends money, and
  templates have uncommitted work in the main checkout).
- Checked: typecheck, 795 unit tests (Worker included), live lessons 24/24, and Playwright input, looper, takes,
  timing, templates, lessons, media, help, public, about, guidance, generate, models, settings, today and
  community on ports 5393/5394. With other sessions loading the machine (load average about 40), some timing
  tests failed and then passed alone; the looper's "checking the input" step also fails now and then on the
  base commit. `media.spec.ts:299` (lanes follow the file) fails on the base commit too. `feedback.spec.ts`
  skips itself (no Formspree form in this build). Not done: headphones on a real device for item 1.

### 5 December 2026 · Bryan / Mac, desktop app (perf-next)

- Branch **`claude/perf-next-54434d`** (own worktree, not merged, pushed or deployed), one commit per item of
  [performance-next.md](plans/performance-next.md); numbers are in its Results section.
- 1: the templates list shows 640 px WebP copies (`public/social/thumbs/`, `npm run card-thumbs`); all 47
  pictures 9.5 MB → 1.3 MB. 2: `firebase.json` caches `/social/**` for a day (drop that commit to keep
  `no-cache`). 3: `ToolFrame` loads the recorder, looper and media panels only for tools that ask
  (`ToolFrame` chunk 25.4 → 9.8 KB Brotli). 4: Firebase Auth loads at startup only on a device that was signed
  in (flag `practice-lab:signed-in`); otherwise at the first tap or sign-in. Homepage JS **327.0 → 308.5 KiB**
  Brotli for new and signed-out visitors (entry 188.3 → 169.4). 5: measured only: zod is 91 KB raw in the
  entry and `zod/mini` cut a prototype from 22.1 to 6.4 KB Brotli; Tone and its shim are ~44% of the sandbox's
  `run-*.js`.
- Checked: typecheck, 780 unit, 126 Worker, full Playwright (232 passed; 4 failures that also fail on
  `2678b9f`: `public.spec.ts:28`, `calendar.spec.ts:102`/`:172`, `models.spec.ts:34`). Auth paths checked on a
  dev server with stand-in Firebase and a stored user (signed-in devices never show the guest view). Not run:
  the emulator live-lesson suite (no Java on this Mac).
- **Before release, on real devices and live:** Google sign-in on an iPhone (Safari) and Android, including as
  the very first tap of a fresh visit; a returning signed-in cold load; checkout with App Check; free and paid
  AI; publishing; live lessons; Safari takes/looper straight after opening a tool; live PageSpeed; and
  `curl -sI` a `/social/` picture for the cache header after deploy.

### 5 December 2026 · Bryan / Mac, T3 (sidebar)

- **Deployed `56fc47c`** to Firebase Hosting from a clean checkout. `/deploy-meta.json` reads that commit
  (21:09 UTC). Guides is gone from the side menu under More; the footer still links to it, and the homepage
  "See how it all fits together" link does too. Firestore rules dry run compiled. Hosting only: no Worker,
  no sandbox. Not pushed. The commit also includes doc-folder moves that were already staged (history,
  maintenance, plans, reference). The new practice tools and other sessions' uncommitted files were not shipped.

### 5 December 2026 · Bryan / Mac, desktop app (easy wins 1–2)

- **On branch `claude/easy-wins-1-2-16ee2a` as `165a495`**, not merged, pushed or deployed. Items 1 and 2 of
  [easy leftovers](history/plans/easy-wins.md) are done there (the plan doc is untracked, so its status line was not
  edited: items 1–2 can be marked done when it is committed).
- Item 1: the generator prompt's "How to build a good tool" says new tools start easy (playable from the first
  press, slow tempo with the click on and only the notes the exercise is about, one guided-to-free setting);
  `generator.test.ts` asserts the three sentences. No live generation.
- Item 2: **Add to my calendar** on the Calendar page asks for a start time (default 9:00) and downloads
  `practice-lab.ics` for the week on screen and the next three (`calendar/AddToCalendar.tsx`, pure builder
  `services/calendar-ics.ts` with unit tests for escaping and 75-octet folding). Floating local time,
  `DURATION` from `totalMinutes`, uid `practice-lab-{date}-{routine ids}@practicelabmusic.com`. With nothing
  planned it says so instead of downloading. Not tried on a real phone's calendar import.
- Checked: typecheck, 780 unit tests, 126 Worker tests, `generate.spec.ts`, and the new calendar e2e test
  (ports 5383/5384). ⚠️ Two older calendar tests fail on this branch **and without the change** today
  (Saturday 5 December): "the planner proposes changes…" and "routines dragged from the tray…" (3 slots
  expected). Likely date-dependent; not investigated.

### 5 December 2026 · Bryan / Mac, Codex desktop (adoption deploy)

- Published `8c31953` to Firebase Hosting from a clean detached checkout with the owner's approval.
  The Firestore rules dry run compiled successfully. The release published Hosting only.
- Verified the public release metadata, homepage drill link, canonical, guide and sitemap. Phone-sized
  Chromium and WebKit each completed two cycles and restarted. Chromium sent one start and one activation
  in the tagged session. WebKit played through with analytics blocked. Real phones and GA4 reporting remain open.

### 5 December 2026 · Bryan / Mac, Codex desktop (adoption)

- Added a signed-out Library link to the two-minute timing drill, moved the drill ahead of its artwork,
  and set two bars of clicks, two silent bars and a fixed tempo as the new Gap Click defaults. The drill
  suggests a next exercise on stop after a full cycle. Added tagged links, outreach drafts and a seven-day
  check to the exposure plan. Prepared a 20-second vertical clip with the actual click pattern.
- Verified the live funnel in signed-out Chromium, with analytics blocked and with collection on. On
  `06538f1`, the tagged page view and both practice events shared a session. Verified the sitemap and
  drill indexing in Google Search Console. GA4 reporting, Bing and real-phone audio remain open.
- Clean snapshot checks included typecheck, web build, 772 unit tests and the focused browser suites.
  Worker tests passed. The adoption changes are local. No outreach, spend, push or deploy from this session.

### 5 December 2026 · Bryan / Mac, T3 (easy tools)

- Wrote the three practice tools from [easy leftovers](history/plans/easy-wins.md): Keyboard Note Finder can name the
  lit key, Accidental Helper (`/practice/accidental-practice`) asks which sign a note takes in a key, and
  Echo a Phrase (`/practice/echo-a-phrase-by-ear`) plays a short phrase, scores the tapped rhythm, then asks
  for the notes on the keyboard. No SDK change. The new pages borrow an existing share picture, so
  `public/social` stayed untouched. Checked: template lint, the SEO page list, and the Playwright tests for
  these three tools (load, both keyboard directions, the accidental staff, pitches, and the rhythm score).
  Not committed. Not deployed. The generator prompt and the calendar file are still open on that plan.

### 5 December 2026 · Bryan / Mac, desktop app (task 1a: live lessons in Safari and Firefox)

- **On `main` as `fd67c83`** (test-only: `playwright.live.config.ts`, `tests/live/live-lesson.spec.ts`), from
  `claude/live-lessons-browsers` rebased on `main`. The live suite runs in Chromium, Firefox and WebKit, plus three
  mixed pairs (Chromium→WebKit, WebKit→Firefox, Firefox→Chromium) checking video and music-mode audio both ways.
  **No Safari or Firefox app bug found.** Test-side fixes: contexts closed after each test (WebKit slowed down from
  leftover calls), Firefox's media permission is a preference and it has no phone emulation, and Firefox's full
  screen resizes the window, so on-screen checks use the window's own size. 24 passed, 6 skipped, twice in a row.
- `cf27eef` (on `claude/live-lessons-fix-5dcfd8`) is superseded: `8b8f139` on `main` has identical live-lesson code.
- Not pushed, not deployed (nothing to deploy). Not checked: a real iPhone or desktop Safari with a real camera
  (task 1a now covers that).

### 5 December 2026 · Bryan / Mac, desktop app (cleanup, reuse and performance pass)

- Branch `claude/keen-wilbur-ba956d`, on top of `main` `02898b2`, merged into `main` the same day. Removed
  unused code; folded together the download, local-day, WAV, marker-id, count-in and profile tool-card copies;
  kept the practice pages' copy out of the first download (homepage JavaScript 332.2 → 327.0 KiB Brotli with a
  stand-in config). Plans: [codebase survey](history/plans/codebase-survey.md), [faster loading](plans/performance-next.md),
  [shared code](plans/reuse-next.md), [large modules](plans/large-modules.md). `packages/sdk` changed, so the next
  sandbox deploy carries it.
- Checks: typecheck, 772 unit tests, 126 Worker tests. Full Playwright before the rebase: 230 passed, 3 skipped,
  5 failed. **All 5 also fail on unchanged `main` `02898b2`:** `calendar.spec.ts` "the planner proposes changes"
  (the request's effort is `medium`, the test expects `low`) and "routines dragged from the tray" (2 slots, expects
  3; 5 December is a Saturday), `looper.spec.ts` "records a loop in bars" (`looper-recording` never appears), plus
  the two known ones without `.env.local` (`models.spec.ts`, `public.spec.ts`). Because of the looper failure, the
  browser did not reach that test's WAV save; the new writer was compared byte for byte with the old one instead.
- Not checked: live-lesson downloads (needs the live suite), sign-in, real devices.

### 5 December 2026 · Bryan / Mac, desktop app (three e2e failures on `main`)

- Branch `claude/frosty-franklin-7c9a64`, not merged, pushed or deployed.
- **Planner effort (app):** `0dd7875` made the planner send the shared effort, so with nothing saved it ran at
  medium instead of low. It now sends low until the musician picks an effort, and its Options panel shows Low.
- **Routine drag (app):** dragging across past days raises the "Past days can't be planned" toast mid-drag, and
  it swallowed a drop near the bottom of the window (seen on a Saturday). The toast now lets the drop through.
- **Looper Pedal e2e (test):** Record was refused with "Too many requests" (a tool gets 10 requests a second;
  the test set up faster than a person can). It waits first, uses a tall window, and presses Keep and Delete
  from the keyboard, because a press into the tool's frame is sometimes lost just after the page moves.
- Checks: typecheck, 771 unit, both spec files (13 passed). The looper test alone, 80 runs on 4 workers: 79
  passed; the miss was the input check reading no level from the fake microphone for 5 s.
- `PlannerChat.tsx` is also in the `abort-and-start` stash: expect a one-line merge there.

### 5 December 2026 · Bryan / Mac, T3 (easy plan from ideation)

- Read the ideation folder against the templates and the proposals. The eight cheap Apple fixes and the
  mobile layout notes are already shipped. Rhythm Reading already has one-take sight-reading and Hear your
  timing. Chord Play-Along already moves a progression through the keys. Tap tempo is already on `<lab-tempo>`.
- Chose five small items and wrote them up as [plans/easy-wins.md](history/plans/easy-wins.md), linked from the docs
  index and open task 21. The proposal lines for those three drills now say shipped. Nothing built, nothing deployed.

### 5 December 2026 · Bryan / Mac, desktop app (looper leftover)

- `d53e8af` (branch `claude/take-recording-d2fb0f`) is settled: its looper docs, the phone position of the looper's
  recording sign and the 390 px test were already on `main` (via `2ab1ff4` and later, newer wording) and live since
  `4dade13`. The one missing piece, an e2e wait for normal speed and forwards before saving, is **`69960c4`** on `main`.
  It is a test only, so nothing waits on a deploy. Checks: typecheck, 771 unit, looper and takes e2e (8 passed).
  Both branches `claude/take-recording-d2fb0f` and `claude/looper-leftover` can be deleted. Not pushed.

### 5 December 2026 · Bryan / Mac, Cursor (docs layout)

- Reorganized `docs/` without folding the session handoff, the setup guide, and the roadmap into one file. The [index](README.md) now says which is which.
- Moved the finished 1 December branch record and the finished autonomous-task list to [history](history/README.md). Moved the Reddit draft next to the exposure plan, the interview guide to `reference/`, and Bryan's notes from the misspelled `maintainance/` folder to `maintenance/`.
- Setup (`setup.md`) is only how to get a machine running and publish. The November "where things stand" section was stale and is gone; deploy state stays in this file.
- The security proposal no longer repeats the open-findings list. That list stays in [security work still open](security/remaining.md), and phase 21 stays the checklist. The proposal keeps the privacy rules for new SDK capabilities.
- Ideas stay in [ideation](history/ideation/README.md) as written. Proposals stay the status list. No code, deploy, or product change.

### 5 December 2026 · Bryan / Mac, Codex (template screenshots)

- Replaced the 39 template cards and share images with screenshots of the actual exercises. Four pages now have their own preview instead of borrowing one. The 39 WebPs total 310 KiB, down from 992 KiB for the previous 35 files.
- The capture script ran through all 39 tools. Typecheck, 815 root and 126 Worker tests, 42 browser tests, and the local build and prerender passed. Checked card decoding at 390 and 1440 px and share tags on all 39 pages. No push or deploy.

### 5 December 2026 · Bryan / Mac, Codex desktop (practice preview artwork)

- `44dc5e8` removes the large illustration from public practice pages. The Templates cards and link
  previews still use the artwork. Verified the Polyrhythm card and immediately visible Play button in
  Chromium, and checked both share-image tags in the local build. The aligned practice header is included.
- Typecheck, 815 unit tests, 126 Worker tests, and 14 public, mobile and exposure browser tests passed.
  The account-dependent rating test was excluded in the isolated copy. Deployed later as `8702001`. Not pushed.

### 5 December 2026 · Bryan / Mac, desktop app (merge and deploy the cleanup pass)

- At the person's request merged `claude/keen-wilbur-ba956d` into `main` (`06538f1`, which includes `fd67c83`) and
  deployed the **sandbox** and then the **site** from a clean worktree. `/deploy-meta.json` reads `06538f1`
  (20:35 UTC). **Worker and Firestore rules not redeployed** (no Worker or rules changes; the shared protocol only
  gained `newMarkerId`). Not pushed.
- Checks on the merged tree: typecheck, 772 unit and 126 Worker tests; browser tests for public, library, looper,
  takes, media, sandbox, community and mobile: 54 passed, 3 failed, of which two passed on rerun and
  `public.spec.ts` posting fails without `.env.local`. The full browser suite was not rerun after the merge; the
  cleanup pass reported 5 failures that also happen without its changes (see its entry), still open.
- Live: a practice page, Templates and Gap Click Ramp load with no console errors and the tool draws in the sandbox.
  Not checked: sign-in, looper recording and WAV download, live-lesson downloads, real devices.
- Other sessions' uncommitted files in the main folder were left as they were and are **not** in this deploy. In
  `docs/README.md` the uncommitted docs reorganisation now also carries the new Codebase survey row.
