# Website app shell and pages: read-only audit (12 Dec 2026)

Scope: `apps/web/src` (not `templates/*.html`, not `packages/sdk`), `apps/web/index.html`, `public/`, `firebase.json`, prerender scripts. Static reading only; **nothing here was verified at runtime**. Every line number is in the worktree `gifted-pasteur-f1c728`; paths are relative to `apps/web/src` unless they start with `apps/` or `firebase.json`. "Confidence" is about whether the code does what I say, not about how often users hit it.

Counts: Bug 30, Risk 16, Friction 19, Polish 15 (80 findings).

## (a) Route table (from `app/App.tsx` lines 537-784)

| Path | Component (file) | Who sees it | Beta / flag |
|---|---|---|---|
| `/` | LibraryPage (`library/LibraryPage.tsx`) | everyone | no |
| `/tools` | YourToolsPage (`library/YourToolsPage.tsx`) | everyone (own data) | no |
| `/new` | WorkshopPage (`workshop/WorkshopPage.tsx`) | web only (app shows "On the website") | no |
| `/history`, `/today`, `/start` | redirects to `/`, `/calendar`, `/guides` | everyone | no |
| `/calendar` | CalendarPage (`calendar/CalendarPage.tsx`) | everyone by URL; hidden from nav | Beta `calendar` |
| `/routines/:routineId` and `/play` | RoutinePage, PlayRoutinePage (`practice/`) | everyone by URL | not gated (belongs with calendar) |
| `/shared/:shareId` | SharedRoutinePage (`practice/SharedRoutinePage.tsx`) | public link, needs Firestore | no |
| `/lessons`, `/lessons/new`, `/lessons/:lessonId` | LessonsPage, NewLessonPage, LessonPage (`lessons/`) | by URL | Beta `lessons` |
| `/videos` | YouTubeLibraryPage (`library/YouTubeLibraryPage.tsx`) | by URL | Beta `videos` |
| `/live`, `/live/:roomId` | LivePage, LiveRoomPage (`live/`) | web only | Beta `live` |
| `/audio` | AudioPracticePage (`audio/AudioPracticePage.tsx`) | only when feature flag `audio` is on, else NotFound | flag |
| `/t/:id`, `/t/:id/edit` | ToolPage (`tool/ToolPage.tsx`), WorkshopPage | owner (own storage) | no |
| `/templates` | TemplatesPage (`library/TemplatesPage.tsx`) | everyone, prerendered | no |
| `/templates/:file`, `/templates/:file/edit` | ToolPage, WorkshopPage inside TemplateGate | everyone | no |
| `/practice/:slug` | PracticePage inside TemplateGate (`library/PracticePage.tsx`) | everyone, prerendered | no |
| `/community`, `/community/:publishedId` | CommunityPage, CommunityToolPage (`community/`) | everyone | no |
| `/feedback` | FeedbackPage (`app/FeedbackPage.tsx`) | everyone (needs `VITE_FORMSPREE_FORM`) | no |
| `/about`, `/pricing`, `/guides`, `/guides/:slug`, `/terms`, `/privacy` | AboutPage, PricingPage, GuidesPage/GuidePage, TermsPage/PrivacyPage | everyone; `/pricing` web only | no |
| `/settings` (`#billing` = Plan & billing) | SettingsPage (`app/SettingsPage.tsx`) | everyone | no |
| `/discover`, `/u/:username`, `/profile`, `/posts/new`, `/posts/:postId`, `/posts/:postId/edit` | `profiles/ProfilePages.tsx`, `PostPages.tsx` | NotFound unless flag `profiles` | flag |
| `/admin`, `/admin/:group`, `/admin/:group/:uid` | AdminPage | admins (gate is inside AdminPage; not audited) | no |
| `/dev/models`, `/dev/grids`, `/dev/admin` | Dev pages | `import.meta.env.DEV` only | dev |
| `*` | NotFound (`app/App.tsx:433`) | everyone | no |

Hosting (`firebase.json`) rewrites: public pages `/community/**`, `/guides/**` to `shell.html`; app pages to `app.html`; everything else (including prerendered pages) is served as a file or `404.html`.

## Known, still open in code (one line each, confirmed present)

- Library hero still has a second, primary "Try a two-minute timing drill" button beside Build tool (friction-review L2): `library/LibraryPage.tsx:225-234`.
- "Exit full page" (video) vs "Exit full screen" (tools) still differ (friction-review S9): `sandbox/VideoPanel.tsx:324`, `sandbox/tool-bar.tsx:103`.
- CSP is still Report-Only (security/remaining.md): `firebase.json`, header `Content-Security-Policy-Report-Only`.

## (b) Findings

Format: **ID title**: file:line. `snippet`. What the user sees. Confidence. Fix.

### Bug (wrong behaviour)

**B1 Tempo field cannot be typed into**: `app/SettingsPage.tsx:483-492`. `event.target.value && set("defaultTempo")(Math.min(300, Math.max(40, Math.round(Number(event.target.value)))))`. The controlled number input is clamped on every keystroke, so typing "1" becomes 40, then "2" makes "402" become 300. Only the spinner or paste works. Confidence high. Fix: keep a text draft, clamp on blur.

**B2 A failed credits load looks like "0 credits" and "Buying credits isn't open yet"**: `app/Credits.tsx:159` (`.catch(() => {})`), `:287` (`const balance = state?.availableMicro ?? 0;`), `:413` (`{loaded && !state?.purchasesOpen && (`). On a network or Worker error `state` stays null, `loaded` becomes true, and the page states a zero balance and that purchases are closed. A buyer could think credits vanished. Confidence high. Fix: separate `error` state with Retry.

**B3 Community tool page says "isn't published any more" on any load error**: `community/CommunityToolPage.tsx:123` (`.catch(() => live && setEntry(null));`) and `:223`. Offline or a Firestore hiccup shows a permanent-sounding "Not found". Confidence high. Fix: distinguish error from null, offer Retry.

**B4 Practice page says "That practice page doesn't exist" when the template HTML fails to load**: `library/useTemplate.ts:23-25` (rejection sets `null`) and `library/PracticePage.tsx:110,117`. A transient fetch failure of a real page (e.g. `/practice/online-metronome`) shows "Not found". Confidence high. Fix: error state with Reload.

**B5 Pricing page and billing page contradict on tax**: `app/PricingPage.tsx:130` `<strong>Prices include sales tax</strong> where it applies.` vs `app/Credits.tsx:398-400` `state.packPricesIncludeTax ? T.buy.taxIncluded : T.buy.plusTax` ("Plus applicable tax"). One of them is wrong whenever the Worker flag is false. Confidence medium (depends on Worker value). Fix: drive the pricing sentence from the same flag.

**B6 Marketing promises features that are Beta and off by default**: `library/LibraryPage.tsx:276` `eyebrow="Lesson → tools → routine → calendar"`, `:280-282` "puts it on your practice calendar", `:330-335` "Paste lesson notes" button; `library/HomeIntro.tsx:21-22` "and a calendar to plan your week"; `app/PricingPage.tsx:46` "Routines, the practice calendar and recaps". Default `betaFeatures` is empty (`packages/protocol/src/user-settings.ts:36-40`), and the sidebar hides Calendar and Lessons until switched on (`app/nav.ts:25-26`, `app/Sidebar.tsx:44-47`). A new visitor reads about a calendar and cannot find it. Confidence high. Fix: either default calendar and lessons on for the website, or drop them from the first-screen copy.

**B7 Sign-in nudge is retired before sign-in succeeds**: `app/SignInNudge.tsx:28-30` `retire(); void auth.signIn().catch(() => {});`. If the popup is blocked or closed, the one-time prompt is gone for good and nothing is said. Confidence high. Fix: retire on success only; show the error.

**B8 Templates search box and address drift apart**: `library/TemplatesPage.tsx:68` `useState(() => params.get("q") ?? "")` is read once. Clicking "Templates" in the sidebar while on `/templates?q=drone` changes the URL but keeps the filter and the field. Confidence medium. Fix: derive the query from `params`.

**B9 Rating buttons: arrow keys change the value but focus stays on the old button**: `community/Ratings.tsx:47-55` (roving `tabIndex` plus `onChange(...)` with no `.focus()`). Keyboard and screen-reader users see focus on the wrong number. Confidence medium (not run). Fix: focus the new radio.

**B10 Every tool page has the same tab title**: `tool/ToolPage.tsx:48` `usePageMeta("Tool | Practice Lab", "A practice tool in your library.", {`. Applies to `/t/:id` and `/templates/:file`, so history, tabs and bookmarks all read "Tool | Practice Lab". Confidence high. Fix: use the manifest title once loaded.

**B11 `/tools` has no hosting rewrite, so a reload or shared link gets HTTP 404**: `firebase.json` rewrites list has `/new`, `/history`, `/calendar` ... but not `/tools`; unknown paths get `404.html` (`apps/web/prerender-snapshots.ts:518-520`, "served with a real 404 status"). The page still renders, but it is a 404 to monitors, link checkers and Safari's reader. Confidence medium. Fix: add `{"source":"/tools","destination":"/app.html"}`.

**B12 "Templates" in the tool page breadcrumb is plain text**: `tool/ToolPage.tsx:313-318` (`"Templates"` vs `<Link to="/tools">Your tools</Link>`). From a template you cannot click back to the list. Confidence high. Fix: link to `/templates`.

**B13 `role="menu"` buttons with no menu keyboard behaviour (tool card ⋯ and Calendar menus)**: `calendar/Menu.tsx:57,68` (`aria-haspopup="menu"`, `role="menu"`); no arrow keys, no focus moved into the list, focus lost when an item closes it. Screen readers announce a menu that does not behave like one. Confidence high. Fix: roving focus, return focus to the button.

**B14 Account menu has the same problem**: `app/Account.tsx:60,73`. Escape closes it but focus is not returned (Popover default). Confidence medium.

**B15 No focus move or announcement on route change**: `app/App.tsx:371-379` (ScrollToTop only calls `window.scrollTo`); no other code focuses the new `h1` or live region (only the skip link, `:453`). Keyboard users stay on the clicked sidebar link; screen readers hear nothing when a page changes. Confidence high. Fix: after navigation, focus `main`/`h1` (tabindex -1) or announce `document.title`.

**B16 Billing view jumps from h1 to h3**: `app/Credits.tsx:382,433,448,468` (`<h3 id="buy-title">` etc.) under the page `h1` from `BillingHeader`. Confidence high. Fix: h2.

**B17 Unpublish can leave the panel stuck "busy"**: `community/PublishPanel.tsx:181-196`: `setState({ kind: "busy" }); await community.unpublish(id);` with no try/catch. On failure the buttons stay disabled until reload, with no message. Confidence high.

**B18 A failed free-AI status check is treated as "no free builds"**: `services/generation.ts:263-270` returns `null` in a `catch`, and `app/ai.tsx:196-199` stores it as `free`. After a network blip the Workshop asks for an OpenRouter key or credits. Confidence medium. Fix: keep the last known status, tell the user it could not be checked.

**B19 Back from Stripe checkout can leave Buy buttons disabled**: `app/Credits.tsx:245,258` `setBusy(pack); ... location.assign(url);` and no `pageshow` handler anywhere in the shell (only `live/useStaleSync.ts:58`). With bfcache (Safari, Chrome) pressing Back restores the page with `busy` still set. Confidence medium. Fix: reset `busy` on `pageshow`.

**B20 Deleting a tool can throw after it was deleted**: `tool/useDeleteTool.tsx:68` calls `forgetOpened`, whose last statement is an unguarded `localStorage.setItem(` (`services/recent.ts:146-149`). With storage full or blocked the promise rejects after `tools.trash` succeeded; callers (`library/ToolCard.tsx:190` `deleteTool(tool).then((ok) => ok && onDeleted?.())`) never remove the card. Confidence medium.

**B21 Restore on a deleted tool has no error path or busy state**: `tool/ToolPage.tsx:188-190` `void tools.restore(record.id).then(() => setReload((n) => n + 1))`. A failure is an unhandled rejection; double clicks run twice. Confidence high.

**B22 Finishing a routine can fail silently**: `practice/PlayRoutinePage.tsx:266-295`: `setSaving(true); try { ... await sessions.save(session); ... navigate("/calendar"); } finally { setSaving(false); }` with no `catch`. If the save rejects the user stays on the recap with no message and the practice is not recorded. Confidence high.

**B23 "Add to my library" can run twice or fail silently (list and tool page)**: `community/CommunityPage.tsx:234-244` and `:402` (`onAdd={() => void addToLibrary(tool)}`); `community/CommunityToolPage.tsx:259-269`. No busy state, no try/catch: a double tap creates two copies; a storage error is an unhandled rejection. Confidence high.

**B24 Pages can show "Loading..." or a blank page for ever when a read fails**: `library/LibraryPage.tsx:89` `void tools.list().then(setMine);` (no catch; "Loading your tools…" forever), `library/YourToolsPage.tsx:54`, `practice/RoutinePage.tsx:66`, `practice/PlayRoutinePage.tsx:128`, `tool/ToolPage.tsx:103-116` (`Promise.all([...]).then(...)`, blank `<main className="page" />`). Confidence high. Fix: one `useAsync` with error and Retry.

**B25 Eleven pages use an empty `<main>` as the loading state**: `practice/PlayRoutinePage.tsx:190`, `tool/ToolPage.tsx:168`, `profiles/PostPages.tsx:83,389,405`, `profiles/ProfilePages.tsx:83,284`, `practice/RoutinePage.tsx:183`, `practice/SharedRoutinePage.tsx:118`, `workshop/WorkshopPage.tsx:212`, `lessons/LessonPage.tsx:178`, `community/CommunityToolPage.tsx:215`. `return <main className={c("page")} />;` A blank screen, no spinner, no text, nothing for a screen reader. `app/PagePlaceholder.tsx` and `ui/LoadingStatus` exist. Confidence high.

**B26 Sign-in failures are swallowed on 10 buttons**: `app/SettingsPage.tsx:380`, `app/Credits.tsx:275`, `community/CommunityPage.tsx:644`, `community/PublishPanel.tsx:118`, `practice/SharePanel.tsx:59`, `practice/SharedRoutinePage.tsx:287`, `profiles/PostPages.tsx:275`, `profiles/ProfilePages.tsx:275`, `library/ToolCard.tsx:108`, `app/SignInNudge.tsx:30`. `onClick={() => void auth.signIn().catch(() => {})}`. A blocked pop-up does nothing, with no message, though `app/sign-in-error.ts` and `app/Account.tsx:23-27` and `community/Ratings.tsx:157-160` already explain errors. Confidence high. Fix: one `<SignInButton>` that shows `explainSignInError`.

**B27 Sign out can fail silently**: `app/SettingsPage.tsx:410` and `app/Account.tsx:112` `void auth.signOut();`. Rejection is unhandled; the menu has already closed. Confidence medium.

**B28 Phone menu drawer does not manage focus**: `app/Sidebar.tsx:131` `onClick={() => setMenuOpen(!menuOpen)}`; Escape closes (`:30-36`) but focus never enters the drawer or returns to the button, and the page behind is not inert (`.menu` is `position: fixed` only, `app/Sidebar.module.css:223`). Confidence medium.

**B29 Hover tip cannot be dismissed with Escape**: `app/PageTip.tsx:57-58` `<Popover as="aside" open={pinned} ...>` (Escape listens only while `pinned`, `app/Popover.tsx:44-45`), while hover sets `open` (`:69`). WCAG 1.4.13 asks hover content to be dismissible. Confidence medium.

**B30 Stale hosting rewrite for a page that does not exist**: `firebase.json` rewrites `/repertoire` and `/repertoire/**` to `app.html`; `app/App.tsx` has no such route. It renders NotFound as a 200 page. Confidence high. Fix: delete the two rewrites (or redirect).

### Risk (could lose data or trust)

**R1 Importing a tool file silently replaces an existing tool**: `library/files.ts:118-133` (`existing ? ... keepOnly(record.id, version.id)`), called from `library/YourToolsPage.tsx:72`. Importing a file whose manifest id matches one of your tools overwrites it (older copy dropped) with no confirmation or undo; the guide only says so in text. Confidence high. Fix: confirm, or import as a new tool.

**R2 A routine in progress is held only in React state**: `practice/PlayRoutinePage.tsx:100-113` (`seconds`, `results`, `skipped`, `index` are `useState`). Reload, tab close, an accidental Back, or a deploy-triggered reload (`app/App.tsx:386-399`) loses the whole session; nothing is saved until the recap `save()`. No `beforeunload` guard. Confidence high.

**R3 No unsaved-work guard anywhere, and drafts are not kept**: no `beforeunload`/`useBlocker` in `apps/web/src` (searched). Lost on navigation or reload: the Library prompt (`library/LibraryPage.tsx:306-321`), the lesson transcript (`lessons/NewLessonPage.tsx`, `useState` only), the feedback message (`app/ContactForm.tsx:51`), the Workshop code editor (`workshop/WorkshopPage.tsx:75`, saved only on Run). Confidence high.

**R4 Routine edits are saved 600 ms after the last change and flushed only on in-app navigation**: `practice/RoutinePage.tsx:104-126` (`window.setTimeout(() => void flush(), 600)`; unmount cleanup only). Closing the tab or backgrounding the phone within 600 ms loses the edit; compare `app/settings.tsx:88-97` which also flushes on `pagehide`. Confidence medium.

**R5 `localStorage` access that can throw is in the app shell, outside any error boundary**: `app/Sidebar.tsx:62` `() => onMorePage || localStorage.getItem(MORE_KEY) === "open"` (the Sidebar renders outside `PageErrorBoundary`, `app/App.tsx:514`). Same unguarded reads/writes: `app/SignInNudge.tsx:14,17`, `workshop/WorkshopPage.tsx:79,82`, `excerpts/ExcerptPicker.tsx:91,136`, `library/LibraryPage.tsx:142`. In browsers that block site storage, access throws `SecurityError` and the whole app can fail to draw. Other files do wrap it (`app/UpdateBanner.tsx:43-47`, `app/SiteBanner.tsx:17-30`). Confidence medium.

**R6 A saved OpenRouter key survives sign-out and account switch**: `app/ai.tsx:233-238` stores under one `KEY_NAME`; `services/firebase-auth.ts:271-276` `signOut()` does not clear it. On a shared computer the next person (guest or another account) builds on the previous person's key. It is disclosed inside Key settings (`app/KeySettings.tsx:243-248`), not at sign-out. Confidence high on the code, low on severity. Fix: offer "Also remove my key from this browser" at sign-out.

**R7 Guest data is moved into an account only from the Library page**: `library/LibraryPage.tsx:430-448` (`data-testid="move-banner"`); nothing else uses `moveDeviceTools`. Someone who signs in on `/calendar`, `/lessons` or a tool page sees their account's (empty) data and no hint the device copy exists. Confidence high.

**R8 Feedback looks private but is published on GitHub; the disclosure is a small grey line after the button**: `app/FeedbackPage.tsx:106-110` "it all goes straight to the person who builds Practice Lab", versus `app/ContactForm.tsx:170-176` (muted small text under the Send button) "also posted as an issue on Practice Lab's public GitHub page". Confidence high. (Review-before-publish is a known decision; this is about where the notice sits.) Fix: state it above the box.

**R9 Settings: a failed cloud read can lead to overwriting cloud settings with device settings**: `app/settings.tsx:54-55` `let stored = await repository.load().catch(() => null); if (!stored && !user.isGuest) stored = await device.settings.load();`. The next change saves that merged object (`:76-80`) over the account document, which includes `blockedPeople` and "About you" text. Confidence medium (depends on Firestore returning an error rather than cache).

**R10 Google Analytics starts for everyone with no consent step**: `app/services.tsx:163` `afterStartup(() => void startGoogleAnalytics(firebase.app))`; no consent mode or banner (searched "consent" in `services` and `app`: none). The privacy policy discloses GA (`legal/messages.ts:183`), but there is no opt-out in Settings. Confidence high on the code; legal weight depends on audience.

**R11 A link to a community tool published after the last build unfurls as the generic home page**: `apps/web/prerender-snapshots.ts:499-511` (`shell.html` built with `HOME_TITLE`, `home.png`) is what `/community/**` serves for unprerendered ids (`firebase.json`). Slack, iMessage and X do not run JS, so a newly published tool shows the site title and image until the next build. The Worker only serves the image (`apps/worker/src/community-image.ts`), not HTML meta. Confidence medium.

**R12 Immediate destructive clicks with no confirm or undo**: "Delete my review" `community/Ratings.tsx:252` (`<Button onClick={() => void remove()}>Delete my review</Button>`; `remove()` also has no catch); Key "Remove" `app/KeySettings.tsx:108` (`void onRemove();` then "Key removed" shown before it finishes). Confidence high.

**R13 Settings bulk actions are not disabled while one is running**: `app/SettingsPage.tsx:771` (Export), `:794` (zip), `:834` (Clear), `:857-907` (Delete buttons) have no `disabled={status.kind === "busy"}`; `run()` at `:129`. Double clicks run two deletes/exports/imports. Confidence high.

**R14 Offline or slow Firebase blocks the whole app for signed-in people**: `app/services.tsx:326` `if (!user.isGuest && platform.account && !account) return <DatabaseStatus failed={accountFailed} />;` replaces the sidebar, Library and everything with "Connecting to cloud storage…" (no timeout, no sign-out, no offline use of local tools); the failure screen (`:352`) is a bare Reload button. There is no service worker either (searched). Confidence medium.

**R15 Blank screen if Firebase auth is slow**: `app/services.tsx:324` `if (!ready) return null;` while `main.tsx:51-57` renders after `START_WAIT_MS = 4000` regardless. After 4 s React replaces the pre-rendered page with nothing until auth answers. Confidence medium.

**R16 A lesson file is read whole with no size check or error handling**: `lessons/NewLessonPage.tsx:92` `const text = await file.text();`. A huge file freezes the tab; a read error is an unhandled rejection. Confidence medium.

### Friction

**F1 Pricing is reachable only from About**: only `app/AboutPage.tsx:171` links `/pricing` (searched); the footer (`app/App.tsx:347-363`), sidebar and Settings do not. Visitors asking "what does it cost" cannot find it; also no internal links for SEO. Confidence high.

**F2 The same prompt box submits three different ways**: Library hero: Enter builds (`library/LibraryPage.tsx:316`); Workshop AiBar: Cmd/Ctrl+Enter (`workshop/AiBar.tsx:144-146`), plain Enter is a newline; Help and Planner: Enter sends (`help/HelpPanel.tsx:309`, `calendar/PlannerChat.tsx:456`). On phones the hero has no Shift+Enter, so a newline cannot be typed and an IME confirm may submit (`isComposing` is not checked). Confidence high.

**F3 Settings feedback appears at the bottom of a very long page**: `app/SettingsPage.tsx:972-988` renders the status Notice after the last section. Pressing Export or Import at the top shows nothing nearby. Confidence high. Fix: put status beside the control or scroll to it.

**F4 Publishing shows no "Checking" state**: `community/PublishPanel.tsx:316` the button label stays "Publish" while the AI check runs (`checkBeforePublish`, ~`:129`); only `disabled`. Confidence high.

**F5 The month view scrolls sideways on phones**: `calendar/CalendarPage.module.css:513` `min-width: 720px;` inside `.month-scroll` (`:331`). No visible hint that it scrolls. Confidence high.

**F6 Weeks always start on Monday**: `services/calendar.ts:73-76` `// Monday = 0`; no setting. US users expect Sunday. Confidence high.

**F7 Native dialogs for naming and errors**: `audio/AudioPracticePage.tsx:399` `window.prompt("Name this section", ...)`; `library/files.ts:36` and `services/download.ts:28` `window.alert(...)` (raw error text). The rest of the app uses `ConfirmDialog`. Confidence high.

**F8 "Link copied" is not announced**: `community/CommunityToolPage.tsx:116` swaps the button label only; no live region (compare `app/PageShare.tsx` `<span role="status">`). Confidence high.

**F9 Export from a tool card gives no feedback and no error handling**: `library/ToolCard.tsx:138-141` `async function exportFile() { ... downloadTool(version.tool) }` invoked as `void exportFile()` at `:186`. Confidence medium.

**F10 Repeated "Block" links have no name**: `community/Ratings.tsx:289` `<Button variant="link" ...>Block</Button>` in every review row. A screen reader hears "Block, Block, Block". Confidence high.

**F11 N+1 reads on list pages with no cache**: `community/CommunityPage.tsx:152-160` calls `community.summary(...)` once per listed tool on every visit; `library/ToolCard.tsx:90,96` calls `community.get(id)` per card (plus `summary` for published ones), so Your tools does one Firestore read per tool on each open. Confidence high.

**F12 Delete account has no busy state before the confirm**: `app/SettingsPage.tsx:167-169` `auth.preparePopup(); const counts = await countAll(stores);` runs before any dialog opens; on a big account the button seems dead and can be clicked again. Confidence medium.

**F13 Opening your own tool link while signed out says it "may have been deleted"**: `tool/ToolPage.tsx:200-206`. A guest on a new device sees the same text as a deleted tool, with no "sign in to see your tools". Confidence medium.

**F14 Move-to-account progress and errors are not announced and show raw text**: `library/LibraryPage.tsx:442` `{moving && <span className={c("muted small")}>{moving}</span>}` (no role), `:200` `Couldn't move everything: ${(error as Error).message}`. Also `JSON.parse(localStorage.getItem(key) ?? "{}")` at `:142` is inside the try, so a corrupt value blocks the move with a JSON error. Confidence high.

**F15 After any deploy, the next click is a full page load**: `app/App.tsx:386-399` (`ReloadOnNavigate`) plus `UpdateBanner`. Sound stops and scroll/UI state resets on the first navigation after a deploy, with no warning at that moment. Frequent deploys make this frequent. Confidence medium.

**F16 The footer omits the main sections**: `app/App.tsx:347-363` lists only About, Guides, Terms, Privacy, Send feedback. No Pricing, Templates, Community. Confidence high.

**F17 Contact routes are named three ways**: `app/Credits.messages.ts:10` "[Contact us](/feedback)", `:101` "use the contact form on the About page", `app/FeedbackPage.tsx:114` "About page form" (security), footer "Send feedback". A user with a payment problem is sent to a public GitHub-posting feedback form (`app/ContactForm.tsx`, `fileIssue`) from the billing page. Confidence high.

**F18 Calendar and Routine pages assume "today" never changes while open**: `calendar/CalendarPage.tsx:57` `const today = toDateKey(new Date());` recomputed only on render. A tab left open past midnight keeps yesterday highlighted until an interaction. Confidence medium.

**F19 "Delete" on a tool offers a confirm, then Recently deleted, then another confirm to purge**: `tool/useDeleteTool.tsx:35-53` and `library/RecentlyDeleted.tsx:94-105`. Two confirmations for the same action (the first is redundant with the 30-day undo; `docs/proposals/ux-and-accessibility.md` bet 6 calls for undo instead). Confidence medium.

### Polish

**P1 Brand name and title format are inconsistent**: `library/site-meta.ts:1,30` "Practice Lab Music" with " · " (`Free Music Practice Templates · Practice Lab Music`) vs app titles `"Community tools | Practice Lab"` (`community/CommunityPage.tsx:119`), `"Calendar | Practice Lab"`, `app/PricingPage.tsx:23` `Pricing · Practice Lab Music`; `public/site.webmanifest` `"name": "Practice Lab"`. Public pages (indexed) use both. Confidence high.

**P2 UK spellings in an otherwise US-spelled UI**: "practise" `app/App.tsx:78`, `app/offline.ts:27` ("practising"), `library/seo.ts:97`; "licence" `app/AboutPage.tsx:420`; "Cancelled." `workshop/useGeneration.ts:290`, `app/Credits.messages.ts:19`. Elsewhere "practicing", "Customize". Confidence high.

**P3 Exclamation marks**: `app/FeedbackPage.tsx:48,84,121` ("Thanks!"), `community/Ratings.tsx:256`, `app/AboutPage.tsx:451`. Elsewhere the voice is calm; `community/CommunityToolPage.tsx:286` uses "Thanks." Confidence high.

**P4 Developer wording in a sign-in error**: `app/sign-in-error.ts:22,27` "isn't enabled for this project yet", "Add it under Authentication → Settings → Authorized domains." Shown to visitors if the domain list is wrong. Confidence high.

**P5 Model name and plumbing in billing copy**: `app/Credits.messages.ts:38` "About N tool builds on Claude Opus 5.5 at medium effort", and `app/PricingPage.tsx:100-103`. Confidence high. `app/Credits.messages.ts:55` `The server answered ${status}` is a raw error shown on a failed checkout.

**P6 "Full screen" has three names**: "Exit full screen" `sandbox/tool-bar.tsx:103`, "Exit full page" `sandbox/VideoPanel.tsx:324`, "Leave full screen (Esc)" `live/LiveRoomPage.tsx:884`.

**P7 Sentence fragment before buttons**: `app/SignInNudge.tsx:41` "Keep this on all your devices:" then "Sign in", "Not now". The colon introduces nothing.

**P8 Different "Not found" pages**: `app/App.tsx:433` PageHeader "Not found"; `tool/ToolPage.tsx:202` "Tool not found"; `workshop/WorkshopPage.tsx:216` a bare `<h1>Tool not found</h1>` (not PageHeader, different layout); `practice/RoutinePage.tsx:188` "Routine not found"; `community/CommunityToolPage.tsx:218` "Not found".

**P9 Initial of the avatar uses `name[0]`**: `app/Account.tsx:68`. An emoji or surrogate-pair first character renders a broken half-glyph; an empty name renders nothing. Confidence medium.

**P10 Hard-coded locales**: `app/SettingsPage.messages.ts:277` `toLocaleString("en-GB", ...)` (app build line), `help/HelpPanel.tsx:327` `toLocaleString("en-US")`; every other date uses the browser locale. Confidence high.

**P11 Zip file names use the UTC date**: `app/SettingsPage.tsx:801` `new Date().toISOString().slice(0, 10)`; an evening export in the US is dated tomorrow. Same in `services/device-files.ts:65`. Confidence high.

**P12 Add-copy and publish labels vary**: "Add to my library" `community/CommunityPage.tsx:535` vs "Add a copy to my library" `community/CommunityToolPage.tsx:436`; "Publish to the community…" `library/ToolCard.tsx:178` vs "Publish to community" `community/PublishPanel.tsx:324` vs "Publish one of your tools" `community/CommunityPage.tsx:272`.

**P13 "version" language survives although tools keep one version**: `community/PublishPanel.tsx:150-153` "Published (version N)", "Publish version N instead"; `workshop/WorkshopPage.tsx:338-339` "Tools now keep one version". Confidence medium.

**P14 Form fields' borders are about 1.4:1**: see (d). Hard to see for low-vision users in light mode.

**P15 No `<noscript>` message and the web manifest colours do not match the site**: `apps/web/index.html` (no noscript; app shells are empty `#root`), `apps/web/public/site.webmanifest` `"background_color": "#16181d"` vs light default `theme-color` `#edede7` in `index.html:11-14`. Installed web app shows a dark splash then a light page. Confidence medium.

## (c) Copy-consistency table

| Concept | Variants found (file:line) |
|---|---|
| Home page name | "Library" (`app/nav.ts:19`), "Your tools" (card `library/LibraryPage.tsx:368`, page `library/YourToolsPage.tsx`), "your library" (20 uses), crumb "Library / Your tools"; "Practice Lab" crumb on practice pages (`library/PracticePage.tsx`) vs "Library" on tool pages (`tool/ToolPage.tsx:313`) |
| Product name | "Practice Lab" vs "Practice Lab Music" (`library/site-meta.ts:1`, `app/PricingPage.tsx:23`, manifest) |
| Sign in | "Sign in", "Sign in with Google" (`app/Credits.messages.ts:12`), "Sign in to post" (`community/Ratings.tsx:229`); no "Log in" found |
| Open a template | "Use template"/"Open it"/"Open"/"Customize"/"Customize with AI"/"Change with AI"/"Edit" (`library/PracticePage.tsx:242`, `tool/ToolPage.tsx:329-331`, `library/LibraryPage.tsx:494`) |
| Copy a community tool | "Add to my library" vs "Add a copy to my library" |
| Publish | "Publish to community" / "Publish to the community…" / "Publish one of your tools" / "Your published tools" |
| Contact | "Send feedback" (footer, menu), "Feedback" (sidebar, `app/Sidebar.tsx:~186`), "Contact us", "contact form on the About page", "About page form" |
| Full screen | "Full screen", "Exit full screen", "Exit full page", "Leave full screen (Esc)" |
| Thing you practise with | "tool" (dominant), "template", "drill" (297 uses), "exercise" (30 uses), "practice page" |
| Cancel spelling | "Cancelled." vs US "Customize"/"practicing" |
| Fun/beta | "Beta features" (Settings), "More beta features", "Turn on Calendar, Lessons and more" (`app/Sidebar.tsx:168-170`) |
| Page-title separator | " | Practice Lab" (app pages) vs " · Practice Lab Music" (SEO pages) |
| Videos page | route `/videos`, nav "YouTube library", title "YouTube library", settings "videos" |
| Account area | "Settings", "Plan & billing", "Billing" (`app/SettingsPage.messages.ts` `nav.billing`), "Credits" |
| Jargon in user text | "OpenRouter" (many), "model id", "effort", "Authorized domains", "Stripe", "SDK"/"sandbox"/"manifest" not seen in app pages outside the Guides/developers guide |

## (d) Contrast numbers (WCAG ratio, computed from `global.css:12-34, 127-150`)

| Pair | Light | Dark |
|---|---|---|
| `--ink` on `--bg` / `--surface` / `--surface-2` | 16.11 / 17.76 / 15.53 | 16.41 / 14.90 / 13.54 |
| `--muted` on `--bg` | 7.43 | 9.25 |
| `--muted` on `--surface` | 8.19 | 8.40 |
| `--muted` on `--surface-2` | 7.16 | 7.63 |
| `--subtle` on `--bg` / `--surface` / `--surface-2` (eyebrows, disabled primary) | 5.80 / 6.39 / 5.59 | 7.71 / 7.00 / 6.36 |
| Link colour (`a { color: var(--accent) }`, underlined) on `--bg` | 16.11 | 16.41 |
| `--good` on `--surface` / on `--good-soft` | 7.08 / 6.34 | 9.98 / 8.87 |
| `--warn` on `--surface` / `--surface-2` | 5.22 / 4.56 | 8.67 / 7.88 |
| `--bad` on `--surface` | 6.57 | 7.40 |
| Primary button text on fill | 17.76 | 16.37 |
| Disabled secondary button (`opacity: .5`, `global.css:356`), ink blended on `--bg` | 3.31 | 4.82 |
| `--panel-muted` on `--panel` / `--panel-2` | 10.95 / 9.46 | n/a (same panel colours) |
| `--side-muted` on `--side-bg` | 6.97 | 8.06 |
| `--highlight` (marigold) on `--surface` (design says never text) | 1.61 | 10.51 |
| Form field border `--field-line` (= `--line-strong`) on `--field-bg` (= `--sunken`) | **1.40** (needs 3 for non-text) | **1.70** |
| Card edge `--line-strong` on `--bg` | 1.32 | 1.76 |
| Focus ring (`--accent`) on `--bg` | 16.11 | 16.41 |

Text pairs all pass AA. The weak spots are the input borders (1.40 and 1.70) and the 3.31 light-mode disabled button (disabled controls are exempt, but a disabled primary Build button is the signed-out state's main control).

## (e) TODO / FIXME / HACK / XXX list

None found in `apps/web/src`, `apps/web/*.ts`, `apps/web/index.html`, `apps/web/public`, `apps/worker/src` (excluding tests and node_modules; `rg -n "TODO|FIXME|HACK|XXX"`). The only unfinished-feature markers are the flags: `app/features.ts` (`audio`, `profiles`, `UNFINISHED` at `:15-31,71-74`) and `app/nav.ts` beta items.

## (f) Looked at and found fine

- Skip link, dvh fallbacks (`app/App.module.css:21-22`, `app/Sidebar.module.css:5-6`, `app/KeySettings.module.css:11-12`), reduced-motion block (`global.css:1675-1690`), spinner stays visible under reduced motion.
- Images: every `<img>` in Library, Templates, Community, Guides has width/height; most are `loading="lazy"` (`library/TemplatesPage.tsx:175-181`).
- Modal uses native `<dialog>` with `showModal()`, Escape and backdrop close, focus returns natively (`app/Modal.tsx`); ConfirmDialog focuses Cancel and supports type-to-confirm.
- `target="_blank"` links all have `rel` (checked About, KeySettings, RichText, ExcerptPicker, YouTubePlayer, PostPages, ProfilePages, PageShare).
- postMessage listeners check source and origin (`lessons/ScoreFrame.tsx:32-37`); no `dangerouslySetInnerHTML` outside admin/sandbox; no `console.log` in production paths (three `console.error` for invalid templates and page errors).
- Error boundary with chunk-recovery and "just updated" notice (`app/PageErrorBoundary.tsx`); `vite:preloadError` handled (`main.tsx:22`).
- Prerender/SEO: per-page title, description, canonical, OG/Twitter, JSON-LD (WebSite, Organization, WebApplication, BreadcrumbList, AggregateRating), sitemap with images, llms.txt, noindex on personal pages and admin (`apps/web/prerender.ts`, `prerender-snapshots.ts`, `admin-noindex.test.ts`). Retired template slugs 301 in `firebase.json`; runtime redirect in `library/TemplateGate.tsx`. Trailing slash handled (`trailingSlash: false`, `page-meta.ts:25`).
- Settings sections are labelled, checkbox and select controls have labels; export, import, clear, delete-account are confirm-gated; delete-account asks a fresh sign-in inside the click (`app/SettingsPage.tsx:190-198`).
- Credit refund and checkout have disabled/busy states (`app/Credits.tsx:405,495`).
- Feedback form: required, `maxLength`, `type="email"`, `autoComplete="email"`, error `role="alert"`, secret-looking text warning (`app/ContactForm.tsx`).
- Library "Your tools" list, search and export-all have a lock against double runs (`library/YourToolsPage.tsx:78-92`).
- Recently deleted: per-row busy, errors in an alert, "Delete for good" confirm (`library/RecentlyDeleted.tsx`).
- Workshop: build progress is a live region with the per-second detail hidden from screen readers (`app/AiProgress.tsx`); out-of-credits builds can continue; cancel and replace paths exist.
- Offline note and `OnlineOnlyGate` (`app/OfflineNote.tsx`); stale-version banner (`app/UpdateBanner.tsx`).
- Share menu: Escape returns focus, copy and share-sheet fallbacks, safe `rel` (`app/PageShare.tsx`).
- Cache headers: hashed `/assets/**` immutable, HTML `no-cache`, short cache for icons (`firebase.json` headers).
- CSS: no focus-ring-clipping `outline: none` except a card whose parent draws it (`library/ToolCard.module.css:177`).

## (g) Not covered

- Runtime behaviour of everything (no browser, no tests run).
- `admin/*` (only the route), `native/*`, `live/*` call code, `lessons/LessonPage.tsx`, `profiles/*` bodies (flagged off), `help/*` (flag off), `excerpts/*`, `videos/*`, `workshop/useToolVersions.ts`, `sandbox/*Panel.tsx` and microphone flows (partly the SDK audit).
- `apps/worker/src` beyond checking `community-image.ts` exists and that no Worker route returns HTML meta; no Worker auth, rate limit or billing review.
- Guides content, About page copy beyond the strings quoted, Terms/Privacy wording accuracy (other than finding the GA and storage statements).
- `dist` output (no build run): the generated `sitemap.xml`, `robots.txt`, `llms.txt`, `shell.html` contents were read from the scripts, not from files.
- Real colour contrast of component-specific CSS (only tokens from `global.css` were computed); touch-target sizes; hover-only affordances beyond `PageTip`.
- Time zones/DST: `toDateKey` uses local time (fine); I did not test DST edges in `weekId`/ISO week code (`services/calendar.ts:80-95`).
