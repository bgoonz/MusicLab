# Copy polish, 12 December 2026

Bryan asked (12 December) for a pass over every piece of text Practice Lab shows people: current, plain,
professional, not wordy, not sounding generated, and explaining how to use the app. This is that pass.

**Branch:** `claude/copy-polish-2026-12-12`, made from `main` at `9526856` (the newest commit on GitHub
that day, and the code that was live). **Not merged, not deployed.** One commit of copy, tests and this note.

## What changed, relative to main

About 145 strings in 75 files, plus 11 test files that pin the old wording. Nothing else: no keys, ids,
`data-testid`s, routes, stored values, layout, CSS or behaviour, apart from three display-only plural or
blank-title fixes (`AiOptions.tsx`, `LessonPage.tsx`, `BuildHistory.tsx`). Template `"version"` numbers
were not raised: these are wording fixes, not something to offer people who saved a copy.

The kinds of change, in the order they were weighed:

1. **Stale or wrong.** The home page title, meta description, hero and structured data led with the AI builder
   and promised the calendar and recaps (Beta pages). They now lead with the free tools, as decided on
   11 December ([professional tool plan](professional-tool.md#decisions-for-bryan), decision 3):
   "Practice Lab Music · AI Builds Your Practice Tool" → "Practice Lab Music · Free Music Practice Tools";
   "From lesson notes to a daily routine, in minutes." → "Pick a tool and start practicing." Retired tool
   names (Gap Click Ramp, Metronome with Silent Bars, practice timer, scale degrees) are replaced by today's.
   Instructions that named buttons that no longer exist were fixed ("Press play to start the drone." →
   "Press Start drone, then play long notes against it."; "Pick Read or Write" → "Pick Name the key or
   Write the signature"). The welcome email described the Library as the ready-made tools; it now lists
   Templates for those and the Library for your own. An import guide said a file "replaces" the tool; it
   adds a version.
2. **Unclear.** Errors now say what happened and what to do ("The server answered 503" → "Checkout didn't
   open (error 503). Try again."; "This YouTube video or passage is invalid." → "Couldn't load this YouTube
   video. Close the player and open it again.").
3. **Wordy.** Repeated "once per account" lines, stacked clauses in Settings, the model guide's eight
   repeated "Not in our comparison yet" notes (the card already says it).
4. **Generated or corny.** Exclamation marks are gone from feedback ("Correct!" → "Correct: perfect 5th.",
   "Time! … A new best!" → "Time's up: 14 of 22 right in 60 seconds. New best.", "Thanks! Your review is
   posted as Sam." → "Posted as Sam."). Hype words were already absent; the one "level up" was a
   comment.
5. **Inconsistent.** "Press play" → "Press Play", "practising" → "practicing" in app pages, one name per
   setting ("How you play", "Your excerpt"), "+ Add" → "+ Add routine" (the button's real label).

The full table, area by area (before, after and why for every string), is below.

## Left alone on purpose

- **Legal and privacy wording** (approved by Bryan sentence by sentence, pinned by `legal/messages.test.ts`),
  About-page credits and licences, permission prompts and iOS usage strings.
- **Admin pages** (staff only), AI prompts (they talk to a model), code comments, `REFERENCE.md`.
- **The AI builder's example tools** in `packages/generator/examples/` still have the old wording ("Correct!",
  "Your passage:", the Timing Trainer's "returning click" line), and so do the one-off merge scripts in
  `scripts/merges/`. They are what the model copies, so changing them changes builds; worth a follow-up.
- **"Practise" in tools.** Fretboard Shapes, Keyboard Shapes and Key Signatures use "Practise" as a label and
  aria-label, which 8 tests pin. The app pages use US "practice" for the verb. Left for Bryan's call.
- **"Press play."** kept lower-case in one place that four e2e specs pin.
- `public/social/home.jpg` is drawn from the home title; it shows the old title until
  `npm run social-images` runs again.

## Needs Bryan's call

1. **Refund wording disagrees.** The paid-limit notice says a manual refund finishes "within a few days";
   Plan & billing says "within 10 days". Which is right?
2. **Payment questions and content reports go to a public page.** Plan & billing sends "Questions about a
   payment?" to `/feedback`, which posts the message as a public GitHub issue; the terms send content
   reports there too. The refund error already points to the private form on the About page.
3. **Calendar is Beta on the web too**, but guides and the AI's help text still send people to "the Calendar
   page".
4. **"Brutal, actionable feedback"** heading (pinned by an e2e test): keep it?
5. **Welcome email sign-off:** signed by a person ("Bryan, Practice Lab") or as now?
6. Smaller ones: "Clicks feel late?" on the mic calibration (it measures microphone delay); "Drag one onto a
   day" also shows on touch screens; a publish-blocked reason without a full stop runs into the next sentence.

## Checks

No packages were installed for this pass, so **typecheck, lint, vitest and Playwright were not run.** Done
instead: every edited `.ts`/`.tsx` parses (`tsc --noResolve`, no syntax errors), every edited template's
manifest parses as JSON and its scripts pass `node --check`, every changed string was searched for across
`tests/`, unit tests and specs (11 test files updated to match), and each edit was checked by hand against
the code that shows it. SEO title and search-detail lengths were counted against `seo.test.ts`'s limits.

## How to merge

1. `git fetch origin claude/copy-polish-2026-12-12` and review `git diff main...origin/claude/copy-polish-2026-12-12`.
2. Merge into `main`. Conflicts are unlikely outside files that changed since `9526856`; if one appears, keep
   main's code and reapply only the wording.
3. Run the usual checks (`npm run check`, then the template and public specs). The specs most likely to
   notice: `public`, `library`, `community`, `templates`, `friction-*`, `looper-messages`,
   `wait-mode-mic`, `competitor-templates`, `ux-batch-2`.
4. It ships as **app, sandbox (templates and the video players) and Worker** (welcome email, two error
   messages, the Stripe line name), each with its `rollback.md` row. Then `npm run social-images` for the
   home card.

---

## The changes, area by area

### Copy pass: public area

24 strings changed across 9 files, plus 2 test pins. Unit tests could not be run (no node_modules); every edited file parses (TypeScript parser), and the length limits in seo.test.ts were counted by hand.

#### Changes

| File | Before | After | Why |
| --- | --- | --- | --- |
| library/site-meta.ts | HOME_TITLE "Practice Lab Music · AI Builds Your Practice Tool" | "Practice Lab Music · Free Music Practice Tools" (47 chars) | stale: E22, 11 Dec, home and title lead with practicing |
| library/site-meta.ts | HOME_DESCRIPTION "AI builds a custom music practice tool from a sentence. Turn lesson notes into a routine, or play free metronomes…" | "Free metronomes, tuners, ear trainers and rhythm drills that open in your browser, no account needed. Need something else? Describe it and AI builds it." (152) | stale (E22) |
| library/LibraryPage.tsx | eyebrow "Lesson → tools → routine → calendar" | "Practice tools" (same as the No AI hero) | stale (E22) |
| library/LibraryPage.tsx | h1 "From lesson notes to a daily routine, in minutes." | "Pick a tool and start practicing." | stale (E22); it also promised Calendar/Lessons, which are beta in the phone app |
| library/LibraryPage.tsx | lede "Paste what your teacher told you, or describe one drill. Practice Lab builds the tools, times them into a routine and puts it on your practice calendar, then recaps how it went. How it works" | "Metronomes, tuners, ear trainers, rhythm and reading drills, free in your browser. Need something specific? Describe it below and Practice Lab builds it. Had a lesson? Turn it into a routine" (same link, same testid) | stale (E22), wordy; puts the build box second in the words, as the plan has it |
| library/LibraryPage.tsx | "Couldn't move everything: {msg}" | "Couldn't move everything ({msg}). Press Move to my account to try again." | unclear: the error now says what to do. Still starts with "Couldn't", which the code checks |
| library/TemplatesPage.tsx | "Ready-made practice tools. Open one and press Start." | "Ready-made practice tools. Every one is free and needs no account." | wrong: most tools say Play, Start session, etc., not Start |
| library/seo.ts | flashcards example "most cards sit in box 4 or 5" | "most cards read Strong or Mastered" | stale: the quiz shows level names (New … Mastered), never box numbers |
| library/search-details.ts | HOME_DETAIL led with AI builds, "unlocks the hosted AI allowance when it is available" | leads with the ready-made tools, then routines, lessons, then the AI builder; "adds free AI builds while the shared budget lasts" | stale (E22) |
| library/search-details.ts | ABOUT_DETAIL "a web app that turns a practice idea or a lesson into a tool you can play. Build a custom drill … or open a free ear trainer…" | "a web app of free music practice tools. Open an ear trainer, metronome, tuner, or rhythm tool with no account, or build a custom drill from a sentence." | stale (E22) |
| library/search-details.ts | TEMPLATES_DETAIL listed "a rushing and dragging test", "scale degrees", "a practice timer" | metronome and timing trainer, ear training incl. progressions, theory flashcards | stale: those three tools are retired (docs/archive/retired-templates) |
| library/search-details.ts | gap-click guide: "For a measured early or late, the rushing and dragging test is linked." | "To measure how early or late you land, tap the beat on the pad while it plays." | stale: retired tool; the guide now says this |
| library/search-details.ts | GUIDES_DETAIL glossary "defines tool, routine, calendar, and lesson"; builder listed first | "tool, template, routine, drill, session, and recap" (the real terms); practice guides first | stale, E22 |
| library/search-details.ts | build-a-tool "On the library" | "On the Library" | inconsistent (page name) |
| guides/messages.ts | build-a-tool step 2: 4 sentences naming the OpenRouter key twice | "Press Build tool. Sign in to use your account's free AI builds. After those, buy credits in Plan & billing, or add your own OpenRouter key in AI settings, which works without signing in. With credits or your own key, Options lets you pick the model and how hard it thinks." | wordy, repeated |
| guides/messages.ts | "Importing a file for a tool you already have replaces that tool with the file's version." | "…adds the file as its newest version; the older versions stay." | wrong: importToolFile calls addVersion |
| guides/messages.ts | "Open the [Metronome with Silent Bars](…). Begin with… set Clicks on…" | "Open the [Timing Trainer](…) on Silent bars. It starts with… open Advanced and set Clicks on…" | stale (the page's heading says Timing Trainer); unclear (Clicks on and Silent are under Advanced) |
| guides/messages.ts | "Press play." | "Press **Play**." | inconsistent (button name in bold like the others) |
| guides/messages.ts | Guides meta description led with building a tool | "Learn how to plan your music practice with routines and the calendar, turn lesson notes into timed drills, and build a custom practice tool." | E22 |
| app/AboutPage.tsx | meta "Practice Lab Music turns lessons and ideas into custom music practice tools…" | "Practice Lab Music is a set of free practice tools that open in your browser with no account. Try the ear trainer here and see how your data is handled." | stale (E22) |
| app/AboutPage.tsx | first "What you can do" item "Build a tool from a sentence, or start from one of the ready-made templates." | "Practice with ready-made tools from the templates, or build your own from a sentence." (matches the app's version) | E22, consistent |
| app/AboutPage.tsx | "Thanks! Your message was sent." | "Thanks, your message was sent." | no exclamation marks |
| app/PricingPage.tsx | "Free AI needs an account: once per account, while the shared free budget lasts" (in the Free account card) | "Once per account; they don't reset. If the shared monthly budget runs out, free AI pauses until the next month" | repeated the card's own point; "while it lasts" read as gone for good, but it pauses until next month (explainFree) |
| prerender.ts | JSON-LD featureList led with "Build a custom music practice tool from a sentence" | same five lines, built-in tools first, builder last | E22 |

#### Tests updated
- tests/e2e/public.spec.ts: og:title of the home page.
- tests/e2e/library.spec.ts: the guide's link is now named "Timing Trainer".

#### Left on purpose
- HomeIntro, the No AI hero, PopularTools, ToolCard, Your tools, Recently deleted, YouTube library, Start page loop and paths, nav labels, index.html, site.webmanifest, all 28 practice-page titles and descriptions: accurate and plain already.
- Every About page credit and licence line, and the Your data section and ABOUT_FAQ.data (privacy wording).
- The your-data guide: privacy wording.
- "once per account": the app's standard phrase (ai.tsx, free-ai.tsx, Settings).
- "Try a two-minute timing drill": accurate (the guide's two-minute version), and pinned by exposure.spec.ts.
- "Not found | Practice Lab" and "Guide not found | Practice Lab" use | where other titles use ·. Not worth the churn.

#### For Bryan / the coordinator
1. Home page layout (F11, plan item 2.6): only the words changed. The build box still sits under the header and "Paste lesson notes" is still in the form. Moving the build box under the tools is layout work and waits for F11.
2. The share image public/social/home.jpg is drawn from HOME_TITLE by scripts/social-images.ts, so it still shows the old title until that script runs again. Its replace(/^Practice Lab – /) never matches the "·" title, so the whole title goes on the image.
3. FeedbackPage.tsx (not this area) still says "Thanks! Your message was sent." in three places. It should match the About page.
4. The About page's native list says "on practicelabmusic.com", which matches deploy.json. The copy brief says practicelab.music; the code says practicelabmusic.com.

#### Risk
None I know of. The only string that code compares is the move error, and it still starts with "Couldn't".

### Copy pass: shell (apps/web/src/app minus the other worker's files, help/, ui/)

23 strings changed in 11 files. Most of the shell copy (Settings, Plan & billing, banners, sign-in, errors, ui/, help/) was already plain and accurate and was left alone.

| File | Before | After | Why |
|---|---|---|---|
| SettingsPage.messages.ts (appearance.pageTips) | Page tips (a short note at the top of each page: what it's for and what it works with) | Page tips (the ? in each page's corner: what the page is for and how to use it) | stale: tips are now a "?" in the top-right corner (PageTip.tsx), not a note at the top |
| SettingsPage.messages.ts (practice.applies) | Applies the next time a tool opens (reload a tool that's already open). A routine's own presets take precedence. | Applies the next time a tool opens. Reload a tool that's already open. | wordy: the next line (practice.intro) already says a routine's settings come first |
| SettingsPage.messages.ts (account.guestAfter) | …and publish to the community. | …and publish to the Community. | inconsistent: the same page calls it "the Community" everywhere else |
| SettingsPage.messages.ts (ai.freeModels) | Free AI is once per account and uses its own models. It does not reset each month. | Free AI is once per account, doesn't reset and uses its own models. | wordy, and matches "doesn't reset" used elsewhere |
| SettingsPage.messages.ts (data.filesBody) | The 3 files Practice Lab keeps in this browser, which the export can't hold (2 MB): files tools kept, takes and lesson recordings, as one zip. Import doesn't read the zip back; keep it as a copy. | 3 files (2 MB) in this browser that the export can't hold: what tools kept, takes and lesson recordings, as one zip. Import can't read the zip, so keep it as a backup. | unclear: clauses were stacked, the size was in the wrong place |
| SettingsPage.messages.ts (data.clearBody) | Removes what this browser kept from before you signed in (after moving it into your account, you won't need it). | Removes what this browser kept from before you signed in. Once that's in your account, you don't need it here. | unclear: the parenthetical read backwards |
| Credits.messages.ts (buy.failed) | The server answered 503 | Checkout didn't open (error 503). Try again. | unclear: the raw status was the whole error, with no next step |
| BuyCredits.tsx (checkout error) | Checkout didn't open (the server answered 503). | Checkout didn't open (error 503). Try again. | unclear and inconsistent with the line above |
| free-ai.tsx (explainFree) | Your free builds and requests are once per account. They do not come back next month, or ever. | Your free builds and requests are once per account. They don't reset. | generated/overwrought ("or ever") |
| free-ai.tsx (explainFree) | …a monthly budget shared by everyone. That shared budget can come back next month for people who still have their own allowance. … | …a monthly budget shared by everyone. If that runs out, free AI pauses until next month, and what you have left is kept. … | unclear. Checked against the Worker (app.ts budgetPeriod / budgetOpen): the shared pool is capped per month, a person's allowance is not |
| ai.tsx (budget closed) | Other people have used up this month's shared free-AI budget. It comes back on {date}. Your own free allowance does not reset. Until then, use your key or paid credits. | This month's shared free AI budget has run out. It comes back on {date}; your remaining free builds and requests are kept. Until then, use your key or paid credits. | unclear: "does not reset" here read as if they'd lost it; also no blame on other people |
| AiOptions.tsx (free allowance hint) | 2 builds left, once. It does not reset. | 2 builds left. It doesn't reset. (also "1 build"/"1 request" singular) | wordy ("once" twice over), plural bug |
| AiOptions.tsx (server key hint) | This computer's key. | This server's key. | wrong: source "server" is the server's OpenRouter key; the button and AiUsage already say "Server key" / "this server's" |
| AiOptions.tsx (free build hint) | Free builds use {model}. The allowance is once per account. Model and effort apply when you use your key or credits. | Free builds use {model}. Model and effort apply when you use your key or credits. | wordy: once-per-account is in the line just above |
| AiOptions.tsx (free assist hint) | …if it can't. The allowance is once per account. Model and effort… | …if it can't. Model and effort… | wordy (same) |
| AiOptions.tsx (credits hint) | Credits can use the recommended models. | Credits work with the recommended models only. | unclear: the code refuses other models for credits (PAID_MODELS) |
| KeySettings.tsx (saved) | Saved. Tools are now generated with your key. | Saved. AI requests now use your key. | stale: the key also pays for lesson notes and the planner |
| FeedbackPage.tsx (paid-limit sent) | Thanks for the report! We'll add… | Thanks for the report. We'll add… | no exclamation marks |
| FeedbackPage.tsx (reward sent) | Thanks! I read every one. If I use it, the credits will show up in your account. | Thanks. I read every one, and if I use yours, the credits show up in your account. | exclamation, "it" was ambiguous |
| FeedbackPage.tsx (sent) | Thanks! Your message was sent. | Thanks, your message was sent. | no exclamation marks |
| offline.ts (SIGN_IN_OFFLINE) | keep practising | keep practicing | inconsistent: the app spells it "practicing" everywhere else |
| App.tsx (WebOnlyPage) | …here to practise with. | …here to practice with. | inconsistent spelling |
| sign-in-error.ts (fallback) | Sign-in didn't work. Please try again. | Sign-in didn't work. Try again. | house voice (no "please" filler) |

#### Tests updated
None needed: grep found no test pinning any changed string (free-ai-wording.test.ts pins freeBuildsSummary/buildsOn, which are unchanged; offline.test.ts pins needsConnection, unchanged; the "Brutal, actionable feedback" heading is pinned by tests/e2e/feedback.spec.ts and was left). Tests couldn't be run here (no node_modules).

#### Left on purpose
- Page tip content lives in tour.ts (the other worker's file). PageTip.tsx's own chrome ("Works well with", "How everything fits together", "Hide on this page", "Turn tips off in Settings") is already short and clear.
- "Back to the library" (App.tsx ×3, PageErrorBoundary): I tried "the Library" and reverted it. ToolPage.tsx and WorkshopPage.tsx use the lowercase form too, and changing only mine would split the app.
- WebOnlyPage (app): I didn't name the website as the place to build tools. Building is paid with credits, and pointing to the website from the app may run into App Review 3.1.1. The Live lessons page already names the website, which is fine because it isn't a purchase.
- ContactForm footer ("Sent with Formspree…", GitHub issue disclosure): privacy wording, not touched.
- "Couldn’t copy automatically" (PageShare.tsx): compared in code.
- "Brutal, actionable feedback": pinned by an e2e test, and tied to the promotion.
- Free AI paused message (ai.tsx): the same text is in the Worker (apps/worker/src/app.ts:266); left so both match.

#### For Bryan's call
1. **Refund time promise differs.** PaidLimitNotice: "Your refund is on its way; we'll finish it by hand within a few days." Credits.messages.ts refunds.pending: "…we'll refund them to your card by hand within 10 days." Which one is the promise? (Not changed: it's a money/time commitment.)
2. **Payment questions go to a public page.** Plan & billing intro says "Questions about a payment? [Contact us](/feedback)". The /feedback form also posts the message as a public GitHub issue. refunds.failed points to the About page form instead (private). Should the billing intro link /about#contact? Changing the link target is a behaviour change, so it's left as is.
3. "Brutal, actionable feedback" heading on the reward form: blunt, but pinned and on purpose. Keep it?

#### Risk
Low. Every change is display text, and none of it is compared in code. The AiOptions change adds a singular/plural choice inside a template literal (`build`/`builds`, `request`/`requests`). It's display-only but is a tiny logic change. The checkout error strings become the Error message, and measurement reads only `.status` (failedOutcome), not the text.

### Copy pass: practice area

Area: apps/web/src/practice, calendar, workshop, tool, sandbox, history, services (display strings), native, main.tsx, platform.ts, config.ts.
Read every user-facing string in these files. 13 strings changed in 11 files (plus 4 model-guide notes trimmed). No tests needed updating: the two pinned phrases ("Signed time report", "elapsed time only", "reported by each tool on the student's device", "can't be edited afterwards", "forgets everything it saved") were kept on purpose.

#### Changes

| File | Before | After | Why |
|---|---|---|---|
| practice/SharePanel.tsx | "...send you their recap; when they finish, they can include a completion code—a signed time report of time with the routine open, not proof they practiced." | "...send you their recap. A recap can include a completion code: a signed time report of how long the routine was open, not proof they practiced." | wordy ("time report of time"), em dash, stacked clauses |
| practice/SharedRoutinePage.tsx (Recaps sub) | "A completion code is a signed time report of time with the routine open—not proof they practiced. Newer codes also carry the scores ..., signed so they can't be edited afterwards; they aren't proof of how anyone played." | "A completion code is a signed time report of how long the routine was open, not proof they practiced. Newer codes also carry the scores ..., signed so they can't be edited afterwards. They aren't proof of how anyone played." | wordy, em dash, semicolon chain |
| practice/SharedRoutinePage.tsx (field label) | "Check a completion code (signed time report) a student sent you" | "Check a completion code a student sent you" | wordy: the section above already defines it |
| practice/PlayRoutinePage.tsx (recap) | "Completion code for X (a signed time report): Practice Lab signed at least N min with this routine open, and the scores ...—not proof you practiced or how you played." | "Completion code for X: a signed time report of at least N min with this routine open, plus the scores .... It isn't proof that you practiced or of how you played." | unclear (parenthetical + "signed" twice), em dash |
| practice/RoutinePage.tsx | "This tool has no presettable settings; it opens as you last left it." | "This tool has no settings to preset. It opens as you last left it." | jargon ("presettable") |
| services/completion-codes.ts (no scores) | "... Practice Lab signed this; it reports elapsed time only, not whether anyone practiced." | "... It shows elapsed time only, not whether anyone practiced." | wordy: the line already starts "Signed time report" |
| services/completion-codes.ts (with scores) | "... Practice Lab signed this: the time is time with the routine open, not whether anyone practiced. The scores were ...; they aren't proof ..." | "... The time shows how long the routine was open, not whether anyone practiced. The scores were ... afterwards. They aren't proof ..." | unclear ("the time is time"), repeated "signed" |
| calendar/RoutineTray.tsx (no routines) | "Make a routine below, then drag it onto a day to plan it." (also on touch screens) | touch: "Make a routine below, then plan it with + Add routine on a day."; desktop unchanged | wrong on phones/tablets: you can't drag there |
| calendar/RoutineTray.tsx (hints) | "Use + Add on a day..." / "...or use + Add" | "Use + Add routine on a day..." / "...or use + Add routine" | wrong button name: the day card's button reads "+ Add routine" |
| workshop/AiBar.tsx (placeholder) | "...New tools will be built around what the lesson worked on." | "...New tools are built around what the lesson covered." | present tense, shorter |
| workshop/ModelGuide.tsx | "Not tested yet" | "Not in our comparison yet" | stale/contradictory: Sonnet's note says it was tested (12 tools, 10 Dec) |
| workshop/model-guide.ts | 8 notes started "Not in our comparison yet; ..." (2 were only that) | prefix dropped; empty ones removed (watchOut is optional) | repeated: the stats line under each now says it once |
| workshop/model-guide.ts (Sonnet) | "Built all 12 test tools ...; not yet compared side by side with Opus." | "Built all 12 tools ..., but hasn't been compared side by side with Opus." | clearer |
| history/BuildHistory.tsx | "Your tool <strong>{title ?? "is ready"}</strong> is ready." | title: "Your tool **X** is ready."; no title: "Your tool is ready." | bug: read "Your tool is ready is ready." without a title |
| sandbox/ToolFrame.tsx (Reset dialog) | "...forgets ... scores and streaks ... Recorded takes, loops and what it keeps for you (like saved riffs or scores) stay; delete those in Settings." | "...Recorded takes, loops and files it keeps for you (like saved riffs or sheet music) stay. Delete those in Settings." | unclear: "scores" meant results and sheet music in the same message (Score Player keeps scores via lab.memory) |

#### Tests
None changed. Checked: services/completion-codes.test.ts (phrases kept), tests/e2e/full-screen.spec.ts ("forgets everything it saved" kept), tests/e2e/generate.spec.ts model guide (names/prices only), calendar.spec.ts (testids only), build-notice specs (toContainText of the title, still there). No node_modules here, so vitest/tsc/prettier were not run; JSX edits re-read by hand and new JSX text lines kept within 80 columns.

#### Left alone, and why
- Permission and privacy text (tool/ToolIntro.tsx, tool/PermissionBadges.tsx, sandbox ToolFrame MIC_PURPOSE, MediaPanel "The file stays on this device...", mic-access.ts): privacy wording, out of scope.
- "Signed time report" is kept everywhere: docs/security/audit-2026-12-01.md and the roadmap require that term.
- "Gap Click Ramp" / "Interval Reader" in services/completion-codes.ts: only a code comment and test fixture data (titles come from the code's own data). Not display text. Same for the "Gap Click Ramp" comment in sandbox/MicTiming.tsx and Gap Click analytics names in services/gap-click-measurement.ts and practice-milestone.ts.
- Developer-facing sandbox errors (controller.ts, takes.ts, looper.ts "...from a button the musician presses", "Invalid lab.* request"): they go to the tool's code/console, not a musician.
- "Nice work" on the routine recap: short and earned.
- "in your library" for tools on Your tools / Recently deleted: used app-wide as a generic phrase.
- Planner chat model prompts in calendar/PlannerChat.tsx and services/planner.ts: out of scope; the visible planner UI copy was fine.
- services/announcement.ts ("I'm looking for brutal but actionable feedback..."): Bryan's own first-person banner.
- AddToCalendar, TodayStart, DayCard, AgendaView, MonthView, WorkshopPage, TemplateUpdateBar, KeepScore, SettingsLink, LooperPanel, TakesPanel, VideoPanel, RecordInputPicker, mic-access, run-recovery, prompt-images, run-cost: read, already plain and accurate.

#### For Bryan
- sandbox/MicTiming.tsx: "Clicks feel late? Calibrate in 10 seconds so this tool judges your timing accurately." The calibration measures microphone delay, so what a player notices is the tool calling them late, not the clicks. "Timing judged late?" or "Tool says you're late?" may fit better. Left as is.
- calendar MonthView hint "Your routines. Drag one onto a day" shows in the month view on touch screens too, where dragging doesn't work. Left (the month view on touch may be rare).
- sandbox/input.ts tells app users MIDI works "on practicelabmusic.com in Chrome or Edge"; the brief calls the site practicelab.music, but every string in code uses practicelabmusic.com, so it was left.

#### Risk
All changed strings are display-only (no comparisons, keys or stored values). The BuildHistory change adds one conditional around text inside the same <span>.

### Copy pass: community area

Files: apps/web/src/{community,lessons,live,profiles,videos,audio,excerpts}. 15 strings changed (of roughly 300 user-facing strings read). Profiles and audio (flagged) got a light pass: no changes needed.

| File | Before | After | Why |
|---|---|---|---|
| community/Ratings.tsx | Thanks! Your review is posted as {name}. | Posted as {name}. | generated (exclamation, chatter) |
| community/PublishPanel.tsx | (rendered after "Couldn't publish: ") This tool can't be published: {reason or "the automatic check found a problem."} Change it and try again, or use the feedback page if you think this is wrong. | {reason or "The automatic check found a problem."} Change the tool and try again, or send feedback if you think the check is wrong. | wordy: read "Couldn't publish: This tool can't be published: ..."; footer link is "Send feedback" |
| community/CommunityToolPage.tsx | Thanks. The report went to the people who run Practice Lab; they'll review the tool. | Report sent. The people who run Practice Lab will review the tool. | wordy; say what happened first |
| community/CommunityToolPage.tsx | Reports come from an account, so we can follow up and stop misuse. | Reports need an account, so we can follow up and stop misuse. | unclear |
| lessons/LessonsPage.tsx | AI tidies it up into notes and a practice plan, and builds tools for the plan. | AI turns it into notes and a practice plan, and can build a tool for anything in the plan. | stale/overpromise: tools are built per item on request, not automatically (matches the New lesson page) |
| lessons/LessonPage.tsx | Make a practice routine (1 drills) | Make a practice routine (1 drill) | wrong plural for one drill |
| lessons/useCleanup.tsx | "{model}" isn't a valid OpenRouter model id. Change it in the Workshop's model box. | ... Choose another model under Options. | stale: on the lesson pages the model is picked in the Options popover beside the button |
| live/LivePage.tsx | When the lesson ends, the transcript becomes a lesson with notes and a practice plan. | When the lesson ends, the transcript is saved to Lessons, ready to turn into notes and a practice plan. | stale: auto-save stores it as is; notes and plan only come from Save with AI / Clean up with AI (and No AI users get none) |
| live/LivePage.tsx | ... · deleted Dec 20 | ... · kept until Dec 20 | unclear: past tense for a future date |
| live/LiveRoomPage.tsx | sign in with a different Google account there | sign in with a different account there | stale: the phone app also signs in with Apple |
| videos/PlaylistLibrary.tsx | Delete {title} everywhere it's linked. Videos saved individually will stay available. | Lessons and routines that link to {title} will show it as unavailable. Videos you saved on their own stay in your YouTube library. | unclear; matches the code (links stay and show "Playlist unavailable" with Unlink) |
| videos/VideoResources.tsx | The playlist limit has been reached. | This {lesson/routine} can link up to {N} playlists. | unclear; matches the videos limit message beside it |
| excerpts/musicxml.ts | Choose at most {N} measures. | Choose at most {N} bars. | inconsistent: the picker says bars everywhere |
| excerpts/musicxml.ts | ...; choose fewer measures (at most {N} notes). | ...; choose fewer bars (at most {N} notes). | inconsistent |
| excerpts/ExcerptPicker.tsx | This tool can work with a passage of real music. Import MusicXML ... or paste tab copied from a tab site. | ... Pick a free piece from the library, import MusicXML ... or paste tab copied from a tab site. | stale: the hint left out the free score library |

#### Tests updated
- tests/e2e/community.spec.ts:353: `hasText: "they'll review the tool"` became `"will review the tool"`.
No unit test matched any other changed string (checked toThrow regexes in excerpts tests: /timewise/, /no parts with notes/, /No tab found/, /too large/ etc. are untouched).

#### Left on purpose
- Live "Transcript is off..." notice, the transcript footnote about Google's speech service, and the OpenRouter line on New lesson: data-flow/privacy wording, out of scope.
- Block dialog ("tools, posts, ratings, reviews or comments") and the blocked-page lede mention posts and comments, which are behind the profiles flag. Left because Settings (SettingsPage.messages.ts, another area) uses the same list and the hiding really does cover them when the flag is on.
- LiveGate's "Add the Firebase settings to apps/web/.env.local" text: only shows on a build without accounts (developer copy).
- REPORT_REASONS strings: they're stored in the report text the admins read; wording is already neutral.
- "the community" vs "the Community" in running text is mixed across files; not churned.
- Relay offer ("Buy credits" link, credits per hour): left; I couldn't confirm whether credits can be bought in the phone app.

#### For Bryan
- PublishPanel block message now leads with the checker's reason. If the Worker's reason has no closing period, it runs into "Change the tool...". The old text had the same issue. A one-line fix would be to add a period when missing (a code change, so I didn't make it).

#### Risk
- LessonPage plural fix adds a small conditional in JSX (display only). VideoResources limit message is a thrown Error shown as feedback; not compared anywhere. Couldn't run tsc/tests (no node_modules).

### server-sdk copy notes

Area: apps/worker/src (user-facing only), apps/server/src, apps/sandbox/src, apps/mobile, packages/protocol/src (errors), packages/sdk/src.

#### Changes (11 strings)

| File | Before | After | Why |
|---|---|---|---|
| apps/worker/src/welcome-email.ts | Library (/): "tools to practice with: metronomes, ear training, fretboard and rhythm drills, ready to open." | Library (/): "the tools you save, build or customize, in one place." (moved after Templates) | stale: / is the build box plus "Your tools"; the ready-made tools are on /templates |
| apps/worker/src/welcome-email.ts | Templates: "starting points you can copy and make your own." | "ready-made tools to practice with: metronome, tuner, ear training, reading and rhythm drills." (listed first) | stale/unclear: templates are usable tools as they are (guide.ts: "Templates: ready-made practice tools") |
| apps/worker/src/welcome-email.ts | "describe the practice tool you want and the AI builds it. Your account comes with 2 free AI builds." | "describe the practice tool you want and AI builds it. Your account includes 2 free AI builds." | wordy (2 free builds verified: wrangler.toml FREE_TIERS opus:medium:2) |
| apps/worker/src/welcome-email.ts (text + HTML) | "Questions or ideas? Just reply to this email; a real person reads it." | "Questions or ideas? Reply to this email; a person reads every reply." | generated ("Just", "a real person") |
| apps/worker/src/app.ts PAID_LIMIT | "Practice Lab is still in testing, so its AI spending has set limits, and paid AI just reached one. ..." | "Paid AI reached a spending limit we set while Practice Lab is still in testing. ..." | wordy/unclear; "still in testing" kept (app.test.ts pins it) |
| apps/worker/src/app.ts (no_credits when billing is off for the account) | "Paid credits aren't available for this account. Buy credits in Settings, or choose free AI or your own key." | "Paid credits aren't available on this account. Choose free AI or your own OpenRouter key instead." | wrong: shown when billing isn't live for the account, so "Buy credits" can't work |
| apps/worker/src/stripe.ts (Stripe Checkout / receipt line) | "Practice Lab AI credits (small)" | "Practice Lab AI credits (small pack)" | unclear: a bare code id on a receipt |
| apps/sandbox/src/youtube.ts | "This YouTube video or passage is invalid." | "Couldn't load this YouTube video. Close the player and open it again." | unclear: says nothing to do; "passage" is code jargon for the loop data |
| apps/sandbox/src/tiktok.ts | "This TikTok video or passage is invalid." | "Couldn't load this TikTok video. Close the player and open it again." | same |
| apps/sandbox/src/facebook.ts | "This Facebook video or passage is invalid." | "Couldn't load this Facebook video. Close the player and open it again." | same |
| apps/sandbox/src/instagram.ts | "This Instagram post is invalid." | "Couldn't load this Instagram post. Close the player and open it again." | same |
| packages/sdk/src/input/mic.ts | "Measuring latency failed." | "Couldn't measure the microphone delay. Try again." | unclear: no next step |

#### Tests updated
None needed. Checked: welcome-email.test.ts still finds /templates, /community, /new, /privacy, "2 free AI builds", "one-time welcome email"; app.test.ts still finds "still in testing"; no test, template or spec pins the other strings (grepped apps, packages, tests, templates). Tests were not run: node_modules isn't installed and installs are off-limits.

#### Left alone on purpose
- Worker free-AI refusals, relay, credit, refund, page-help, feedback errors: already plain, say what happened and what to do.
- CONTENT_REFUSED, TIMED_OUT, CREDITS_SHORT, PAID_UNCHARGED_LIMIT: good.
- Welcome email footer ("one-time welcome email ... We don't send newsletters"): a promise about email; treated as policy wording.
- apps/server (dev server only), admin chat/reports/alerts (admin-only), moderation prompt (model prompt).
- iOS Info.plist microphone, camera and photo-library usage strings: accurate and specific; no change (App Review).
- Swift plugin reject messages, Android strings.xml: fine.
- protocol: video-link, takes, memory errors are good. export.ts/lint.ts/media.ts errors speak to tool code (e.g. "lab.pdf makes one") on purpose. guide.ts/glossary.ts page tips were not in this area's brief (user-visible errors only).
- SDK UI (tuner, keyboard, staff input, sheet toolbar, shelf, accuracy, panel "How to use"/"Settings"/"Done", beats): good. hints.ts is rule-generated and exhaustively tested. Developer-facing manifest-permission errors left. "Stop to change these." lives in templates, not the SDK.

#### For Bryan
- Calendar is a beta page on the web too, off by default (nav.ts `beta: "calendar"`, BETA_FEATURES), not only in the phone app as the brief says. So I kept Calendar out of the welcome email. Copy elsewhere (protocol glossary.ts: "Plan it on the calendar", guide.ts steps "add it to a routine on the Calendar page") points people to a page they can't see until they turn it on. Worth a decision: either take Calendar out of beta or soften those lines.
- Should the welcome email be signed by a person ("Bryan, Practice Lab") instead of "Practice Lab"? That reads more like a small company; I didn't invent it.
- docs/features/welcome-email.md lists the email's items as "Library, Templates, Community..." The order is now Templates, Library, Community (same set). Docs weren't in scope.
- FeedbackPage.tsx still says "Practice Lab is still in testing, so its AI spending has set limits" (web area). Fine if left; the two now say the same thing in different words.

#### Risk
- Stripe product name is display only (pack id also goes in metadata, which the webhook reads). Older receipts keep the old name.

### templates-1: note-reader, sight-reading-listen, looper, interval-ear, score-player

24 strings changed across the 5 templates (plus 1 code comment that names a label I renamed). No manifest name/id/version, settings keys, option values or compared strings touched. Manifests still parse as JSON.

| file | before | after | why |
| --- | --- | --- | --- |
| note-reader.html (manifest instructions) | Hear plays what's on the staff. | Hear it plays what's on the staff. | stale: the button says "Hear it" |
| note-reader.html (manifest instructions) | Advanced has the microphone, more clefs and more options. | The microphone and more clefs are under Advanced. | wordy ("and more options" says nothing) |
| note-reader.html (Notes, mic refused) | …Choose Keys on screen under Advanced instead. | …Choose Keys on screen or MIDI under Advanced instead. | inconsistent: matches the option's actual label |
| note-reader.html (Notes race verdict) | …N stars. A new best! | …N stars. New best. | generated/exclamation; matches what the other template workers did |
| note-reader.html (Intervals/Chords/Scales 60 s challenge, 3×) | Time! 12 right out of 30 in 60 seconds. A new best! | Time's up: 12 of 30 right in 60 seconds. New best. | exclamations; same wording key-signature-reader now uses |
| note-reader.html (Intervals/Chords/Scales 20-question challenge, 3×) | 18 of 20 right in 41 seconds. A new best! | …in 41 seconds. New best. | exclamation |
| interval-ear.html (Intervals, right answer) | Correct! | Correct: perfect 5th. | inconsistent: Chords/Scales already say "Correct: C major."; also names what was heard |
| sight-reading-listen.html (manifest instructions) | …then set its mode to Play in time… | …then set Mode to Play in time… | unclear: "its" had no clear referent; Mode is the control's label |
| sight-reading-listen.html (Tunes, imported excerpt option) | Your passage: {title} | Your excerpt: {title} | inconsistent: Wait for me says "Your excerpt:" |
| sight-reading-listen.html (Tunes, mic/MIDI refused) | {error} Choose Keys on screen in Settings to try it without. | {error} To play without it, choose Keys on screen under How you play. | unclear: "try it without" was vague; names the real control |
| sight-reading-listen.html (Wait for me, mic refused) | {error} Play the keys on screen instead (or choose under Advanced). | {error} For now, play the keys on screen or a MIDI keyboard. | unclear: "choose under Advanced" didn't say what to choose; the code falls back to keys and MIDI |
| sight-reading-listen.html (Wait for me verdict) | …the notes in yellow are the ones to slow down for. | …the notes in amber… | wrong: the mark is --lab-warn (amber), and Tunes' instructions call it amber |
| sight-reading-listen.html (Play in time phase line) | green on time, yellow a little off, red missed or wrong. | green on time, amber a little off… | same |
| sight-reading-listen.html (Wait for me Advanced label) | Play on | How you play | inconsistent: Tunes and the manifest setting use "How you play" |
| sight-reading-listen.html (Wait for me Advanced option) | Your instrument (microphone) | Instrument or voice (microphone) | inconsistent with Tunes; singers can use it too |
| sight-reading-listen.html (Wait for me verdicts, 2×) | …A new best! | …New best. | exclamation |
| looper.html (manifest instructions) | …and say so under Advanced to keep the click on while you record. | …and tick I'm wearing headphones under Advanced to keep the click on while you record. | unclear: "say so" didn't name the box |
| looper.html (silent layer) | That layer is almost silent. Check the input under Input, then Undo and try again. | …Check the level under Input… | wordy/unclear ("input under Input") |
| looper.html (mic opened late) | …so the start of that layer is missing. Count in one bar avoids it. | …Turn on Count in one bar under Advanced to avoid it. | unclear: says what to do and where |
| score-player.html (one stave shown) | Showing one stave. Click it again, or Show all staves, to bring the rest back. | Showing one stave. Click it again or press Show all staves to bring the rest back. | unclear: makes clear Show all staves is a button |

Also changed: sight-reading-listen.html code comment "until Play on changes" → "until How you play changes" (it names the label).

#### Tests updated
- tests/e2e/competitor-templates.spec.ts: "Correct!" → `Correct: ${name}.`
- tests/e2e/ux-batch-2.spec.ts: /^(Correct!|That was)/ → /^(Correct: |That was)/
- tests/e2e/looper-messages.spec.ts: silent-layer message
- tests/e2e/templates.spec.ts:774: "A new best!" → "New best\." in the Wait for me verdict regex
- tests/e2e/wait-mode-mic.spec.ts: refused-mic fallback message
(Other specs that match these tools use /^(Correct|That was)/, which still matches.)

#### Left on purpose
- note-reader "That's E — try again": short, right for mid-practice; pinned by merge-note-reader.spec.ts.
- looper hints "Press Record, then just start playing…": "just" carries meaning here (no other step), and looper.spec.ts pins "just start playing".
- looper's long state hints (Looping…, The loop is ready…): long but each clause is a real instruction; they were tuned in earlier passes and several are pinned.
- interval-ear "Tap your answer to hear the difference": accurate (answers stay live and play).
- Old tool names (Note Reader, Interval Reader, Chord Reader) appear only in code comments in note-reader.html, not in anything a musician sees.
- Tune titles ("Oh! Susanna") and credits are proper names.
- Pair button "Write notes instead" (opens Staff Writer): clear enough in place.

#### For Bryan / other areas
- The same instructions text lives in scripts/merges/staff_reader.py, play_as_written.py and ear_trainer.py (one-off build scripts). If those are ever re-run they would bring back the old wording. Not my files, so left alone.
- packages/generator/examples/interval-ear.html and sight-reading-listen.html (the AI builder's curated examples) still say "Correct!", "Your passage:" and "to try it without". They're out of my area (packages); the AI copies them, so whoever owns packages/generator may want to match.
- apps/web/src/library/seo.ts still says "name ten in a row" for the Ear Trainer; the manifest says the same. Left both (house style says digits, but it's minor and seo.ts isn't mine).

#### Risk
- None of the changed strings is compared or stored in code. The "Your excerpt:" option keeps value "excerpt"; its text only feeds a lab.result summary. The "How you play" label and option text are display only.
- e2e specs weren't run (no node_modules, no installs).

### templates-2: copy changes

Files: fretboard-shapes, tab-riff-trainer, key-signature-reader, gap-click-ramp, theory-calculator,
chord-play-along, keyboard-shapes, chromatic-tuner (templates/*.html). 11 strings changed in 7 files.
tab-riff-trainer is unchanged.

| file | before | after | why |
| --- | --- | --- | --- |
| key-signature-reader (instructions) | "Pick Read or Write at the top. Read: name the key's tonic. Sharps: the major key is… Flats: it's… Letters work too: type… Write: tap the staff…" | "Pick Name the key or Write the signature at the top. Name the key: pick the tonic. With sharps, the major key is… With flats, it's… You can also type… Write the signature: tap the staff…" | stale: the switch buttons say "Name the key" / "Write the signature", not Read / Write |
| key-signature-reader (challenge end, 60 s) | `Time! 14 right out of 22 in 60 seconds. A new best!` | `Time's up: 14 of 22 right in 60 seconds. New best.` | generated/house voice: no exclamation marks; same shape as the 20-question line. Matches what the chord-change-minute worker did ("Time's up", "New best.") |
| key-signature-reader (challenge end, 20 q) | `… in 42 seconds. A new best!` | `… in 42 seconds. New best.` | same |
| keyboard-shapes (challenge end) | `New best: 14 in 60 seconds!` | `New best: 14 in 60 seconds.` | no exclamation marks |
| fretboard-shapes (challenge end) | `New best: 14 in 60 seconds!` | `New best: 14 in 60 seconds.` | same |
| fretboard-shapes (Shapes "Which ones" menu) | "Your own choice" | "Choose your own…" | inconsistent: Keyboard Shapes, Ear Trainer and Staff Reader all say "Choose your own…" for the same option (value `custom`, label not compared in code) |
| chromatic-tuner (setting) | "Breaks the hold forgives" | "Hold a note: allow breaks up to" (0.3 s) | unclear: hard to parse. Reads as a sentence with the value now |
| chromatic-tuner (Advanced slider) | "Hold: breaks it forgives" | "Hold: allow breaks up to" | same |
| theory-calculator (instructions) | "Or open Build and choose … to have it written out. Play hears the notes together or one at a time. Use it to check homework, to spell…, or to work out…" | "Or use Build: choose … and it's written out for you. Press Play together or Play one by one to hear the notes. Use it to check homework, spell…, or work out…" | stale/unclear: there's no single Play button ("Play together", "Play one by one"), "Play hears" didn't make sense, and Build is a section (moved into Settings on a phone), not something you open |
| chord-play-along (instructions) | "…loop it; Advanced has the groove, practice speed, through the keys and turning off the part you play." | "…loop it. Under Advanced you can change the groove, slow everything down, move through the keys or turn off the part you play." | unclear: the list mixed nouns and a feature name used as a noun |
| gap-click-ramp (Silent bars, stop with no taps) | "Did you land with the returning click? Try again with a short phrase from a song, or add one silent bar if it felt steady." | "Did you land with the click when it came back? If it felt steady, add a silent bar or try a short phrase from a song. Tap along to see how far off you were." | unclear: this shows only when nothing was tapped, so it now says how to get a measurement |
| gap-click-ramp (Tempo switch, after rating) | "Repeat this tempo or draw the next one." | "Repeat this tempo or move on to the next one." | unclear: "draw" (as in a lottery) next to a button that says "Next tempo" |

#### Tests updated

None needed. I grepped every old string and distinctive fragments across tests/, apps/, packages/,
scripts/ and templates/*.test.ts. Nothing pins them. "Press play." (Silent bars) is pinned by 4 specs, so it stays.
templates.test.ts only checks that description and instructions are over 20 characters.
I couldn't run tests (no node_modules). All 4 edited manifests still parse as JSON.

#### Left on purpose

- Tab Riff Trainer: the copy is accurate and tight. The text-tab syntax hint is technical but has to be.
- "Press play." / "after you press Play": the case is inconsistent, but "Press play" is pinned in 4 e2e specs and used across other tools.
- Key Signatures settings labels still say "Read: …" / "Write: …" (e.g. "Read: most sharps or flats"). As prefixes they're short and clear. Renaming them to "Name the key: …" would make them long.
- Fretboard Shapes, Find notes: "I heard F♯." is first person. That's the only "I" in these tools, but it's natural mic feedback.
- Chord Play-Along says "Click a bar" where Tab Riff Trainer says "Tap a bar". Left, because the chord tool's loop wording is consistent within itself.
- Script strings for results (`lab.result` summaries), announcements like "Correct"/"Wrong", and theory hints (`lab.theory.hint`, SDK) were left alone.

#### For Bryan / coordination

- packages/generator/examples/gap-click-ramp.html (the AI builder's example, out of my scope) still has the old "Did you land with the returning click?…" line. It doesn't need to match, but the AI copies examples.
- note-reader.html (another worker's file) has the same "Time! … A new best!" challenge line 3 times. Changing it to "Time's up: … New best." would match Key Signatures and Chord Change Minute.
- Spelling: the app mixes "Practise" (verb, British) and "Practice". About 25 uses of "practise" in templates and the web app. Pick one.

### templates-3: practice tools copy pass

16 files read (manifest title/description/instructions/settings labels, all markup text, and feedback/status strings set from script). Most copy was already in good shape; 21 strings changed across 12 files.

#### Changes

| File | Before | After | Why |
|---|---|---|---|
| standard-metronome.html (instructions) | For bars of silence, use Gap Click Ramp. | For bars of silence, use the Timing Trainer. | stale (tool renamed; the Settings panel already says Timing Trainer) |
| intonation-drone.html (#phase, HTML + script) | Press play to start the drone. | Press Start drone, then play long notes against it. | stale/wrong button name (the button reads "Start drone"); also says what to do next |
| staff-writer.html (challenge result) | … A new best! | … New best. | generated (exclamation); matches what note-reader / key-signature-reader workers chose |
| chord-change-minute.html (verdict) | … A new best! | … New best. | generated (exclamation) |
| chord-change-minute.html (#prompt at end) | Time! | Time's up | generated (exclamation); matches staff-writer's "Time's up:" |
| rhythm-reading.html (#phase, HTML + reset) | Press play and tap along. … | Press Play and tap along. … | inconsistent (button is Play; instructions already say "Press Play") |
| polyrhythm-trainer.html (#state, HTML + reset) | Press play. You get one bar of count-in. | Press Play. You get one bar of count-in. | inconsistent |
| polyrhythm-trainer.html (instructions) | Press play and listen … | Press Play and listen … | inconsistent |
| polyrhythm-trainer.html (instructions) | To clap instead, choose the microphone under Advanced: each clap counts for the nearest note, the tool's own notes coming back through the speaker are ignored, and headphones make it surest. | To clap instead, choose the microphone under Advanced. Each clap counts for the nearest note, and the tool ignores its own notes coming back through the speaker; headphones work best. | unclear (passive stacked clauses, "surest") |
| groove-pads.html (instructions) | Press play and play along; … | Press Play and play along; … | inconsistent |
| sing-back.html (setting label "adapt") | Move the level up and down with me | Move the level with me | inconsistent (the in-tool checkbox already says "Move the level with me"); drops the "level up" phrasing flagged |
| trade-fours.html (#pad) | Tap (space) | Tap (Space) | inconsistent (Space is capitalised everywhere else) |
| trade-fours.html (You play option) | Tap (space or pad) | Tap the pad or Space | inconsistent (same wording as Rhythm Reading and Polyrhythm Trainer) |
| vocal-warm-ups.html (#find-status) | Headphones aren't needed, nothing plays while it listens. | Headphones aren't needed: nothing plays while it listens. | comma splice |
| spaced-repetition-quiz.html (instructions) | a right answer waits longer each time you know it (… once you know it well) | a right answer waits longer each time (… once you know it well) | wordy (repeated "know it") |
| chord-voicing-lab.html (#error) | Not recognized: X | Not recognized: X. Write chord symbols like C, Am, G7 or Dm7. | unclear (error now says what to do; prefix kept so it still matches Chord Play-Along) |

#### Tests updated
- tests/e2e/friction-chords.spec.ts:192 ("A new best!" → "New best.")
- tests/e2e/friction-rhythm.spec.ts:434 ("Press play and tap along…" → "Press Play…")
- tests/e2e/friction-intonation.spec.ts:202, 240 (/Press play/ → /Press Start drone/)

No unit tests could be run (no node_modules, installs not allowed). Every manifest still parses as JSON and every script block passes `node --check`.

#### Left alone, on purpose
- practice-randomizer.html "Unlock …" is the aria-label for a locked chord's toggle, the literal opposite of "Lock". It isn't hype.
- sing-back.html "Pitch Match" and transcribe-helper.html "Song Chord Map" appear only in code comments about migrating old saves. Users never see them.
- sing-back.html prompt "Nice" after an all-in-tune answer: one earned word of warmth.
- vocal-warm-ups.html "Nice warm-up." at the end of a full run: brief and earned.
- video-loop-practice.html "Mark start / Mark end" in instructions: checked against apps/sandbox/*.html, where the player buttons do carry those names.
- groove-pads.html "14 grooves": counted, it's correct.
- staff-paper.html "Not saved." shows when the save dialog is cancelled. It's fine as is.
- Template manifest titles, ids and versions are unchanged.

#### For Bryan's call
- None blocking. One question: sing-back's description says "the level moves up or down with you" while the setting reads "Move the level with me". Both are accurate. If you want them to match word for word, which wording should it be?
