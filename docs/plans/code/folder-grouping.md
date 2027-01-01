# Grouping files into folders

**Status, 31 December 2026: a second round is built and tested, not live yet** (`claude/eager-mccarthy-46fq25`). Bryan asked that no folder hold a
long flat list unless that really makes sense. [What it moves and what stays flat](#the-second-round).

**The first round is live.** The last eight (`services`, `library`, `files`, `app`, `sandbox`, `tests/e2e`, `packages/protocol`, `scripts`) landed
together from `claude/group-services`, because Bryan asked for every folder at once. [What was proved](#the-last-eight-done).

<a id="a-branch-from-before"></a>
**A branch whose files are still in the old places** comes over in one step. Don't merge `main` into it: finish it as it is, then

1. make a new branch and worktree from `main`, and `pnpm install`;
2. there, `sh scripts/group-folder-redo.sh branch <the old branch>`. It groups the old branch and the `main` it was cut from, and merges the two onto
   the grouped `main`. If it says a file "has no place", add its name to
   `scripts/group-folder.lists.mjs`, commit, and run it again; a "look:" line about a listed file that isn't there needs nothing. What both sides really changed is left as open conflicts to fix and commit;
3. `pnpm install`, `npm run checks`, and land the new branch. Carry on there: the old one is done with.

A branch with branches of its own (a bug hunt's round and its parts) merges those first, in the old places, and comes over once.

**How a folder is moved:** `node scripts/group-folder.mjs moves <folder>`, look at what it prints, prove it ([below](#how-to-prove-nothing-changed)),
commit; then `refs <folder>` for comments and docs, and commit. The places are in `scripts/group-folder.lists.mjs`, one list per folder,
which also decides where a table below is out of date. The three `group-folder` files go once no unfinished
branch has files in the old places.

Bryan finds 30 or more files side by side hard to navigate (29 December). So each crowded folder is grouped by what the code
is for in the product, so that a folder's name says where to look. Moves only: no renamed files, no changed code.

<a id="the-second-round"></a>

## The second round

Every folder with about 25 files or more is grouped, and a few smaller ones where the split was plain. About 700 files moved. The exact places are
in `scripts/group-folder.lists.mjs`.

| Folder | Its new folders |
| --- | --- |
| `apps/web/src/live` | `call`, `mic-and-camera`, `echo`, `metronome`, `recording` |
| `apps/web/src/tool` | `settings`, `templates`, `practice` |
| `apps/web/src/workshop` | `request`, `models`, `build` |
| `apps/web/src/sandbox/media`, `tool-view` | `recording`, `markers`, `video`, `stems`; `starting` |
| `apps/web/src/services`, its `ai` and `practice` | `firestore`, `kept-edits`; `builds`; `routines`, `calendar` |
| `apps/web/src/app/interaction`, `files/sync`, `library` | `dialogs`, `undo-and-retry`; `clouds`, `fakes`; `your-tools` |
| `packages/sdk/src/ui` and its `elements` | `keys`; `notation`, `instruments`, `playing`, `controls` |
| `packages/sdk/src/song`, `music` | `chart`, `rhythm`; `bass`, `drums`, `comping` |
| `scripts`, its `checks`, `release` and `sounds` | `agents`, `machine`; `browser`, `github`, `speed`; `landing`, `assets`; `samples`, `band`, `scores` |
| `tests/e2e` and its `tool-page` | `phone`, `offline`, `layout`, `presses-and-sound`, `public-pages`; `settings`, `mic-and-sound` |
| `docs/plans`, `proposals`, `features`, `log`, `archive/plans`, `archive/resume/done` | By area, as their indexes already listed them |

**Flat on purpose:**

- `templates`, `docs/archive/retired-templates` and `apps/web/src/art/engraved`: one file for each tool, named after it.
- Pictures, sounds and scores in `public` folders: their place is their address on the web, and shared links and saved copies use it.
- `apps/worker/migrations`: Cloudflare runs them in the order of one flat folder.
- Generated or paired files nobody browses: the sound review's clips, the chord recordings with their answers, the AI build tests.
- The top of `scripts`: the commands people type, and the push check, which the push hook of every copy names.

Four links in `services/stems/README.md` and `services/transcription/README.md` still name the old places of
`docs/features/tools/song-studio.md` and `docs/plans/songs-and-scores/song-studio-transcription.md`: any change under `services/` needs Bryan's OK.

## Rules

- A folder is named for a subject (credits, looper, sign-in), never a kind of file (`utils`, `types`, `helpers`).
- About 5 to 15 modules in a folder, one new level. Counts below include tests and styles, so some reach the low twenties.
- A test, its styles and its texts sit beside the file they belong to. A test of several files sits with their subject.
- What every group uses stays at the top. If a file fits two folders, it goes where someone would look for it first.
- One folder per branch and per landing. Commit 1 is `git mv` plus import paths, so git sees renames; commit 2 is comments and docs.
- Left out: samples, scores, pictures, migrations and archives. Tools read those by name and nobody browses them.

## Order

Most help to a reader first, unless an open branch is in the way (branches on GitHub, 29 December).

| # | Folder | Files | Wait for | Ships |
| --- | --- | --- | --- | --- |
| 1 | `apps/worker/src` | 81 | Done ([below](#the-worker-done)) | worker |
| 2 | `apps/web/src/admin` | 70 | Done ([below](#the-staff-pages-done)) | worker, app |
| 3 | `apps/web/src/library` | 58 | Done | app |
| 4 | `apps/web/src/services` | 171 | Done | app |
| 5 | `apps/web/src/app` | 139 | Done | app |
| 6 | `apps/web/src/sandbox` | 112 | Done | app |
| 7 | `packages/sdk/src` | 150 | Done | sandbox, app |
| 8 | `packages/protocol/src` | 46 | Done | sandbox, worker, app |
| 9 | `packages/generator/src` | 37 | Done | worker, app |
| 10 | `scripts` | 126 | Done; land with no other landing under way | none |
| 11 | `tests/e2e` | 159 | Done | none |
| 12 | `apps/web/src/files` | 45 | Done (added 30 December, as it had grown past 30) | app |

`services` is the folder that helps most, and is fourth only because three branches are in it. If they land first, do it second.

**Leave flat:**

- `templates` (58). A template is `templates/<id>.html`: that path is in about 280 places, in the globs of the app, the Worker
  and the tests, in the release rules, and in the ids of public pages. The names already say what each file is.

## What depends on file paths

Things that break when a file moves. **Silent** means nothing fails: the behaviour just changes.

| What | Where | When moving |
| --- | --- | --- |
| Unit tests | `vitest.config.ts` | `apps/**` and `packages/**` find any depth. `scripts/*.test.ts` and `templates/*.test.ts` don't: **silent**, a moved test stops running. Compare test names before and after |
| Browser specs | `readSpecs` in `scripts/release-select.mjs` and `scripts/e2e-changed.mjs`, `specGroups` in `scripts/github-browser.mjs`, `webkitSpecFiles` in `scripts/e2e-workers.mjs` | They read only the top of `tests/e2e`: **silent**, a moved spec is never picked. Teach them subfolders, with a test, in a branch of its own first. `github-browser-*.json` name specs by file name |
| Which releases run everything | `FOUNDATIONS` in `scripts/release-select.mjs`, `BROAD` in `scripts/e2e-changed.mjs` | They name `app/App`, `lazy-route`, `load` and several scripts by path: **silent**. Those app files stay at the top; the scripts' pattern changes with them |
| Deploy parts | `scripts/deploy-parts.mjs` | By top folder and by imports, so moves inside a folder are safe. Any change under `services/`, even a comment, needs Bryan |
| The website and phone builds | `WEB_ONLY_PAGES` and the stand-ins in `apps/web/vite.config.ts` | Match `/src/admin/AdminPage.tsx`, `/src/app/NativeVersionGate.tsx` and others by the end of the path. `AdminPage` stays at the top of `admin`; `NativeVersionGate` changes there when it moves (`scripts/website-bundle.mjs` checks the result) |
| Globs and `new URL(…)` | `import.meta.glob`, `?raw`, web workers (`chord-worker.ts`, `looper-clean-worker.ts`, `transcribe-worker.ts`) | Relative to the file: a glob that matches nothing is **silent**. Compare what the build holds |
| Package entry points | `exports` in `packages/*/package.json`; `sideEffects` names `./src/zod-config.ts` | In the SDK `sheet`, `spaced`, `wav`, `zip` and `sound-sets` change target; the import names stay |
| Downloaded tools | `apps/web/standalone.config.ts` | Names `standalone.ts` and `sheet-standalone-stub.ts` |
| Translations | `apps/web/src/i18n/locales/*.ts`, written by `scripts/i18n.ts` | Texts are grouped under the path that uses them. Run `apply` in a commit of its own; it reorders all five languages |
| Files read by path in tests and tools | `help/private-areas.test.ts`, `native/shortcuts.test.ts`, `scripts/one-retry.test.ts`, `tests/bench/bleed/versions.mjs`, `.claude/skills/health-check` | They fail loudly, except the health check: run it |
| What the Worker bundles | `admin/admin-docs.ts` reads `apps/web/src/admin/system/services.ts` | Changes in the same commit, so moving `admin` ships the Worker too |
| Public addresses, `apps/web/public` | Not touched | |
| Lint | `eslint.config.mjs` | Any depth |
| npm scripts | `package.json` | `test:rules` names `services/firestore-rules.test.ts`, which stays; many name `scripts/` files |
| Docs and skills | `node scripts/check-doc-links.mjs` finds broken links, not paths in backticks | Search for each moved name. `docs/log` and `docs/archive` keep old paths in their text |

## How to prove nothing changed

1. Before moving: the test names (`vitest --reporter=json`) and a build.
2. After: the same names, all passing. The two builds, with path comments removed, match line for line.
3. `npm run checks`, the link check, and the browser specs the release picks.

## The Worker, done

`index.ts`, `app.ts`, `app-context.ts`, `config.ts`, `deploy-meta.ts`, `routes/` and the shared test files stay at the top.

| Folder | What belongs there | Files | Count |
| --- | --- | --- | --- |
| `accounts/` | Who is asking, sign-in links, the welcome email | auth, handoff, welcome-email | 5 |
| `admin/` | The staff side: reports, the daily alert, docs, chat, IndexNow | admin-chat, admin-context, admin-docs, admin-reports, alerts, docs-library, indexnow, repo-files-module | 14 |
| `ai/` | Every AI request, the free allowance, what the model reads | run-engine, store, build-calls, refusals, upstream, sources, template-status | 16 |
| `community/` | What people publish and report | community-image, moderation, moderation-uses, report-alert | 8 |
| `credits/` | Money | ledger, payments, refunds, stripe | 8 |
| `feedback/` | What people write to us | feedback, reward-feedback | 4 |
| `files/` | My files' connection to Google Drive (came with `my-files-sync`) | cloud | 2 |
| `pictures/` | The drawn picture on a tool's card | picture, picture-style, picture-subjects, engraving | 7 |
| `song-studio/` | Tickets and limits for a song's instruments and notes | stems, notes | 3 |
| `teaching/` | The lesson room behind the paid relay, completion codes | lesson-room, codes | 6 |

**Proof:** the same 386 test names, all passing; the same 76 routes and middleware in the same order; two bundles of 25,494 lines
that differ only in path comments, glob keys and the list of file names Admin → Docs carries.

**Choices made:**

- `store.ts` is in `ai/`: it counts free AI builds. Many files also take the database's types from it.
- An `app-<area>.test.ts` goes with its subject, not in `routes/`, which would have had 21 files.
- `feedback/` and `song-studio/` are small, but someone looking for either would look for that name.
- Old paths kept: `services/` (comments there would make a landing wait for Bryan: fix them with its next real change), migrations
  already applied, and the log and archive (their links are fixed).
- The comment fixes in the web app and protocol are one commit, because they alone make this ship the app and sandbox as well as the
  Worker, and run the full browser suite. Leave that commit out to ship only the Worker.

## The staff pages, done

Where each file is: [the table below](#appswebsrcadmin-70), which still holds.

**Proof:** the same 4,716 test names; the website, phone and Worker builds the same file for file, apart from paths, the class names and
file names made from them, and the text of `services.ts` that the staff chat reads.

**Choices made:**

- A test's name stays as it was even when it names a file (`admin/picture-swap.ts` in the Firestore rules test), so names compare.
- `admin/services.ts` moves although the Worker reads it by path: both change in one commit, so this ships the Worker too.
- The key that finds a review clip follows its glob (`./clips/…`). It is one of the silent ones: a wrong key plays nothing.

**Fixed on the way:** Admin → Docs never listed `apps/mobile/README.md`. Vite names it `../../../mobile/README.md` from the Worker's folder, so its
`apps/` was lost. A test now checks that every app's Markdown is there.

## The last eight, done

**Proof:** the same 5,646 unit and 454 Worker tests pass, and the same 1,211 browser tests are found; ten test names hold the path of a file that
moved. The website, phone and sandbox builds have the same files; what differs is paths, the class and file names made from them, and dates.

**Choices made:**

- Files that came after the tables below: `tool-busy` in `tools/`, `shared-links` in `practice/`, `template-details` in `templates/`, `feedback-form` in
  `feedback/`, `media-kit` and `open-handed` in `media/`, `worker-settings` in `release/`, `e2e-hosted` and `spec-files` in `checks/`, `page-pictures` in
  `pictures/`. `firestore-rest`, `public-docs`, `head-start` and `listen` stay at the top. The lists in the script are the full answer.
- `apps/web/src/files`: `storage/` (where files are kept), `connect/` (Google Drive and Dropbox), `saving/`, `opening/`; `sync/` as it was.
- Old paths kept in comments of `firestore.rules`, `services/`, templates and published files: changing those would ship them. Fix them with their next real change.
- A browser test can stand in for a file by its address (`/src/services/lessons/live.ts`). Nothing fails when that is old, so the lists name each one.

## Where each file goes

Every file has one place; a script checked that none is missing or listed twice. Names are without endings. Recount before starting one:
a file added since goes by the same descriptions.

### `apps/web/src/services` (171)

| Folder | What belongs there | Files (tests, styles and texts go along) | Count |
| --- | --- | --- | --- |
| stays at the top | What every other service stands on | firebase, firestore, records, batch-writes, queued-write, worker-request, protected-requests, after-startup, data, firestore-rules, firestore-tools | 16 |
| `sign-in/` | Proving who someone is | auth, firebase-auth, firebase-auth-handoff, sign-in-handoff, sign-in-method, native-sign-in, app-check | 11 |
| `account/` | A person's own record: preferences, moving a guest's work, deleting | account-cache, delete-account, move, keep-data, user-settings, welcome-email, profiles | 11 |
| `ai/` | Building and asking: requests, recovery, history, the person's own key | generation, browser-generation, build-history, run-recovery, unsaved-build, paused-build, free-auto, help, planner, admin-chat, secrets | 14 |
| `credits/` | Paying: refunds, limits, rewarded feedback, what a purchase reports | billing, paid-limit, checkout-measurement, purchase-measurement, reward-feedback | 8 |
| `community/` | Publishing, reports, moderation, public profiles | community, community-rules, community-suggest, rank, moderation, publish-check, report-alert, public-profiles, announcement | 14 |
| `tools/` | A saved tool and what it keeps | tools, setups, memory, progress, offline-progress, recent, drawings, thumbnail, youtube-library | 17 |
| `practice/` | Routines, the calendar, practice time and review | routines, routine-progress, shared-routines, completion-codes, drill-timer, calendar, calendar-ics, practiced, free-play, review | 20 |
| `lessons/` | Live lessons and lesson notes | lessons, live, recordings, scores, excerpts, speech | 11 |
| `sound/` | Microphones, speakers and the phone's sound | audio-session, raw-mic, phone-mic, mic-access, record-input, output-device, output-route, phone-sound, latency, instrument-sounds, haptics | 19 |
| `recordings/` | Recordings kept on this device | takes, tool-takes, saved-recordings, decode-audio, makeup-gain, peaks, looper-report | 13 |
| `files/` | Saving to and reading from the device | download, device-files | 4 |
| `analytics/` | What is counted, without knowing who | analytics, failures, funnel, gap-click-measurement, practice-days, practice-milestone, practice-milestone-off | 13 |

### `apps/web/src/app` (139)

| Folder | What belongs there | Files (tests, styles and texts go along) | Count |
| --- | --- | --- | --- |
| stays at the top | The app itself: routes, providers, loading a page | App, services, features, flags, load, lazy-route, load-state, chunk-recovery, nav, page-meta, legacy-links, hosted-routes, held-start, slow-start, PageErrorBoundary | 19 |
| `frame/` | What surrounds every page | Sidebar, TabBar, PageBack, PageTip, tour, PageShare, PageShare-copy, PagePlaceholder, PageShimmer, icons, live-dock, leave-warning | 21 |
| `banners/` | Notices across the top or bottom of the site | AnnouncementBanner, BannerText, SiteBanner, PromotionBanner, GetAppBanner, get-app, UpdateBanner, BuildingElsewhereNotice, OfflineNote, offline, NativeVersionGate, app-versions, use-app-version | 20 |
| `account/` | The account menu and signing in | Account, SignInButton, SignInCard, SignInChooser, SignInNudge, sign-in-error, useWarmAppCheck | 10 |
| `settings/` | The Settings page and what it changes | SettingsPage, settings, settings-sync, InstrumentSounds, instrument-sound-choices, OutputTimings, ToolMemory, language, theme | 13 |
| `credits/` | Prices, buying, who pays | Billing, BuyCredits, Credits, credit-math, PricingPage, public-faq, PaidLimitNotice, checkout-measurement-deps | 10 |
| `ai/` | The controls and progress of an AI request | ai, AiOptions, AiProgress, ai-payer, ai-progress, free-ai, free-ai-wording, KeySettings, RequestError | 14 |
| `feedback/` | Writing to us | ContactForm, FeedbackPage, RewardFeedbackForm, public-feedback | 6 |
| `public/` | Public pages with no folder of their own | AboutPage, StartPage | 3 |
| `interaction/` | One way to ask, act, retry and undo | Modal, Popover, ConfirmDialog, confirm-queue, action, one-press, RetryNotice, retry-notice, UndoMessage, undo, classes | 17 |
| `text/` | Page text with links and emphasis | RichText, rich-text, markdown, markdown-links | 6 |

### `apps/web/src/sandbox` (112)

| Folder | What belongs there | Files (tests, styles and texts go along) | Count |
| --- | --- | --- | --- |
| stays at the top | The tool's frame and its requests | ToolFrame, controller, input, input-broker, offline-sandbox, local-origin, save-file | 12 |
| `tool-view/` | What the musician sees around a running tool | tool-starting, frame-height, full-page, tool-bar, ToolTrouble, Interrupted, StatusPill, page-keys, wake-lock | 16 |
| `looper/` | The looper pedal and cleaning up its takes | looper, looper-bleed, looper-clean-worker, looper-dsp, looper-fft, looper-tip, LooperPanel | 11 |
| `media/` | The app's player: a song, a video, markers, separated instruments | MediaPanel, mediaGraph, media-recorder, tab-audio, LinkCapture, RecordingNow, offers, pass-gap, MarkerList, Markers, markerStore, VideoPanel, video-layout, stems, local-stems, stored-zip | 23 |
| `chord-chart/` | Hearing chords and drum hits in a recording | chord-analysis, chord-features, chord-spectrum, chord-worker, drum-hits | 9 |
| `transcription/` | Writing down the notes of a recording | media-transcribe, model-pieces, note-lines, note-lines-struck, struck-score, song-studio-taps, transcribe, transcribe-worker, hosted-parts, local-parts | 16 |
| `recording/` | Takes and the input they are recorded from | takes, TakesPanel, record-kit, RecordInputPicker, input-check, SavedRecordingsDialog | 10 |
| `sound-check/` | Microphone help, the timing check, the tuner popup | SoundCheck, sound-check, sound-check-start, probe, LevelMeter, MicBlocked, midi-support, TunerDialog, tuner-offer | 15 |

### `packages/sdk/src` (150)

Done on `claude/group-sdk`. The same 5,280 tests, the same sandbox file for file, and the same website, phone and Worker builds apart from dates. `input/`
was left as it is. `optional.ts` must stay at the top: `apps/sandbox/parts-plugin.ts` reads its `import("./…")` lines.

| Folder | What belongs there | Files (tests, styles and texts go along) | Count |
| --- | --- | --- | --- |
| stays at the top | `window.lab` itself, which parts of it a tool loads, and what a downloaded tool uses in its place | index, lab, lean, optional, source, source-scan, stand-in, standalone, standalone-memory, reference-coverage, view, activity | 17 |
| `optional/` | One file for each part of `lab` that is made of pieces of several modules | optional-band, optional-hint, optional-numerals, optional-song, optional-song-map, optional-tonal | 6 |
| `sound/` | Making sound: instruments, samples, effects, recovery, the phone's audio session | sound, sound-catalog, sound-sets, sound-renew, sound-recovery, sound-dispose, sound-retired, soft-clip, samples, effects, drone-loop, render, tone-stand-in, audio-session, interruptions | 22 |
| `timing/` | The clock and everything hung on it | clock, position, timing, cancelable, count-in, remote, lock-screen | 13 |
| `music/` | Backing parts; joins the band's insides already in `music/` | band, band-feel, bass, parts, parts-renew, patterns | 9 |
| `chords/` | Chords: names, charts, shapes, voicings | chord-names, chord-shapes, chord-symbol, chord-tones, charts, voicings, fretting, harmony-rules | 12 |
| `theory/` | Keys, notes, tunings and random exercises | theory, theory-full, numerals, note-names, spelling, hints, random, randomizer, tone-row, tuning, tuner-instruments | 20 |
| `score/` | Notation, sheet music, files made from it | notation, sheet, sheet-sounds, sheet-staves, sheet-timing, sheet-standalone-stub, tab-padding, excerpt, library, midi-file, pdf | 19 |
| `recordings/` | The musician's songs, videos, loops and takes | audio, media, markers, video, youtube, open-link, looper, takes, chord-beats, chord-timeline, wav | 20 |
| `saving/` | What a tool keeps | save, memory, files, zip, spaced, tally | 12 |

### `apps/web/src/admin` (70)

| Folder | What belongs there | Files (tests, styles and texts go along) | Count |
| --- | --- | --- | --- |
| stays at the top | The shell every staff page shares | AdminPage, AdminNav, AdminHome, home, AdminGrids, admin-grids, access, fresh-sign-in, audit-log, since, DevAdminPage, DevGridsPage | 15 |
| `people/` | Accounts, staff, moderation, feedback, announcements | AdminAccount, Users, Admins, Moderation, FeedbackRewards, Announcements | 6 |
| `money/` | Money, AI use and visitors | AdminMoney, BuildUsage, Usage, Analytics, AdvertisingPanel, advertising | 8 |
| `system/` | Health, flags, services, search engines, what changed | Health, FlagsSection, ServicesSection, services, SetupStatus, SearchEngines, Changelog, change-log | 12 |
| `docs/` | Admin → Docs and Ask AI | AdminDocs, docs, dev-docs, AdminChat | 7 |
| `pictures/` | Templates and community pictures | TemplatesAdmin, CommunityPictures, PictureSwaps, picture-swap | 5 |
| `models/` | Comparing models and prompts | ModelLab, DevModelsPage, PromptComparison, prompt-bench, bench-config, bench-store | 9 |
| `sound-review/` | Rating every sound; joins the folder of clips already there | SoundReview, sound-review, sound-review-clips, sound-review-store, sound-checks | 8 |

### `apps/web/src/library` (58)

| Folder | What belongs there | Files (tests, styles and texts go along) | Count |
| --- | --- | --- | --- |
| stays at the top | The Library and Your tools | LibraryPage, HomeIntro, BuildOnWebsite, SearchField, ToolCard, card-art, shelf, YourToolsPage, RecentlyDeleted, YouTubeLibraryPage, published-ids, useLastPracticed | 22 |
| `templates/` | Templates: the list, one template, updates | TemplatesPage, TemplateAdminControls, TemplateGate, templates, template-added, template-match, template-status, template-update, useTemplate, useTemplateStatus, PopularTools | 18 |
| `practice-pages/` | Public practice pages and what search engines read | PracticePage, practice-art, practice-routes, RelatedPractice, search-details, seo, site-meta | 10 |
| `export/` | Tools in and out as files | export-all, import-tool, move-again, files, standalone-document, standalone-file, zip | 8 |

### `packages/protocol/src` (46)

| Folder | What belongs there | Files (tests, styles and texts go along) | Count |
| --- | --- | --- | --- |
| stays at the top | The tool file, the messages, and what applies to all of it | index, manifest, tool-file, messages, settings, user-settings, lint, retry, secrets, zod-config, protocol, app-1.0, issues | 17 |
| `ai/` | What is asked of the AI and what comes back | generate, lesson, planner, help | 4 |
| `media/` | Players, recordings, loops, passages | audio, media, video, youtube, open-link, markers, stems, transcribe, takes, looper, excerpt | 16 |
| `storage/` | What a tool keeps or saves out | memory, export, file-pick | 6 |
| `guide/` | Page tips and shared words | guide, glossary, tool-swipe | 3 |

### `packages/generator/src` (37)

Done on `claude/group-generator`. The same 5,280 tests, and the same website, phone, sandbox and Worker builds apart from paths and dates.

| Folder | What belongs there | Files (tests, styles and texts go along) | Count |
| --- | --- | --- | --- |
| stays at the top | A build from request to finished tool | index, generate, generator, attempts, ask-again, edits, brief, errors, error-kinds | 11 |
| `prompt/` | What the model is told | prompt, lean-prompt, prompt-variants, example-picker, material, build-choices (a test) | 10 |
| `checks/` | Reading the answer and refusing a bad tool | extract, structure, html-scan, sdk-check, sdk-names | 7 |
| `models/` | Talking to OpenRouter and choosing a model | openrouter, pick-model | 3 |
| `assistants/` | The other AI tasks | help, lesson, planner | 6 |

### `scripts` (126)

| Folder | What belongs there | Files (tests, styles and texts go along) | Count |
| --- | --- | --- | --- |
| stays at the top | Commands people and `npm run` name, and what they all share | heavy, land, deploy, checks, build-prod, status, who, plans, tool, i18n, board, claim, claim-hook, golden-path, daily-five, grant-credits, add-paid-key, check-doc-links, shared-dir, lockf, windows, resume-status, workflow-metrics, cloud, coordination, one-retry | 35 |
| `release/` | The parts of landing and deploying | land-docs, land-merge, land-pending, land-queue, land-tools, deploy-guard, deploy-parts, deploy-release, rollback-row, carry-live-assets, carry-sandbox-assets, warm-sandbox, website-bundle, indexnow-changes, build-standalone, offline-sandbox | 27 |
| `checks/` | Picking and running the browser tests, and the speed budgets | release-select, e2e-changed, e2e-rerun, e2e-run, e2e-v8-guard, e2e-workers, verify-servers, github-browser, github-browser-known-faults, github-browser-limits, github-browser-times, layout-shift-site, csp-sweep, measure-home-js, measure-ready, speed-budget, speed-serve | 24 |
| `sounds/` | Making the sample library and the band's phrases | render-alt-samples, render-band-samples, render-chord-fixtures, render-drums, render-new-samples, render-orchestra-samples, render-piano, render-sounds, render-vsco-samples, sample-io, shape-samples, retune-samples, sound-review, build-bass-phrases, build-chord-shapes, build-comping, build-grooves, band-measure, measure-sound-load, song-chord-demo, chart-glyphs, chart-render, score-library | 24 |
| `bench/` | Comparing models, prompts and accuracy | a25-compare, acceptance-bench, acceptance-report, acceptance-review, accuracy-data, bench-fixtures, bench-plan, benchmark, chord-accuracy | 12 |
| `pictures/` | Share images and cards | card-thumbs, social-images, template-images, picture-style-sheet | 4 |

### `tests/e2e` (159)

| Folder | What belongs there | Files (tests, styles and texts go along) | Count |
| --- | --- | --- | --- |
| stays at the top | Shared helpers, and specs that sweep every page or tool | helpers, origins, about, golden-path, mobile, iphone, phone-fit, usability, public, layout-shift, page-shimmer, page-share, languages, offline, stale-chunk, recovery, components, shared-parts, exposure, guidance, forgiveness, ux-decisions, e12-phone, get-app, legacy-links, press-sound, mute-webkit, held-presses-webkit, timing | 29 |
| `tools/looper/` | The Looper | looper, looper-background, looper-bleed, looper-level, looper-messages, looper-overdub, looper-round2, looper-seam, looper-trim-end, stop-silence | 10 |
| `tools/songs/` | Song Studio, the media player, video | song-studio, transcribe, chord-chart, media, media-open, sound-check, takes, video-loop-practice, video-panel-layout, video-paste-load, youtube-library, open-link | 12 |
| `tools/scores/` | Reading and writing music | score-library, score-player, score-player-cursor, score-player-loop, score-player-practice, score-stave-isolate, notation, note-reader, staff-reading, staff-input-webkit, sight-reading-listen, sight-reading-live, wait-mode-mic, excerpts, excerpts-mobile, writing-and-analysis, print-and-rows, tab-riff-phone, tab-riff-trainer, tab-riff-write | 20 |
| `tools/rhythm/` | Metronomes, rhythm and play-along | standard-metronome, standard-metronome-phone, metronomes, metronome-samples, polyrhythm-clap, polyrhythm-trainer, rhythm-reading, trade-fours, groove-pads, gap-click-ramp, jam-clicks, clock-start-webkit, chord-change-minute, chord-play-along | 14 |
| `tools/ear-and-theory/` | Ear training, tuning, theory | interval-ear, ear-review, dictation, sing-back, chromatic-tuner, template-quality-tuner, shapes-and-ear, theory-hints, flashcards-webkit, practice-randomizer, computer-keys | 11 |
| `tool-page/` | What the app gives every tool | sandbox, tool-failures, b1-load-fail, tool-navigation, tool-export, tools-export, settings, settings-layout, settings-link, setups, full-screen, shelf-phone, input, hands-free, adaptive-practice, listening-clock, listening-latency, mic-errors-phone, mic-permissions-phone, audio-session-phone, instrument-sounds, accuracy, save-burst | 23 |
| `library/` | Templates, your tools, files | library, templates, template-polish, template-update, template-visibility, competitor-templates, retired-carried, your-tools, delete-restore, my-files, tool-picture | 11 |
| `ai/` | Building with AI, and its credits | generate, models, ai-auto-model, ai-progress-phone, ai-stream-cut, build-cost, plain-ai-settings, unsaved-build, while-you-wait, delivery-events, resume, credits-resume, pricing, help, help-snapshot | 15 |
| `practice/` | Routines, calendar, first practice | calendar, today, first-practice, free-play, practice-milestone, lessons, lesson-scores | 7 |
| `people/` | Community, sign-in, feedback, staff | community, community-block, sign-in-handoff, feedback, admin-docs, admin-grids, admin-panel | 7 |

In `scripts`, the commands people type (`deploy.mjs`, `land.mjs`, `checks.mjs`, `heavy.sh`) stay where the docs say they are; only
their parts move. Do `sounds/`, `bench/` and `pictures/` first: nothing in a landing runs them. Many of them find the repository with
`new URL("../", …)`, which gains a level.
