# Phone app audit (read-only), 12 Dec 2026

Repo: `the worktree`, HEAD `01113582`.
Method: files read, `git diff 83487c17 7f0b0f5e`, Capacitor sources in `node_modules/@capacitor/{ios,keyboard,splash-screen}`.
Nothing run, built or installed. Conventions: `W` = `apps/web/src`, `M` = `apps/mobile/ios/App/App`, `CAP` = `node_modules/@capacitor/ios/Sources/Capacitor`, `KB` = `node_modules/@capacitor/keyboard/ios/Sources/KeyboardPlugin/Keyboard.m`.
Confidence: H = read in code, behaviour certain; M = code read, behaviour inferred; L = platform behaviour I recall but could not verify here.
Versions: Capacitor core/ios 9.1.1, keyboard 9.0.0, app 9.0.2. Build 34 = `7f0b0f5e`; build 33 = `83487c17`.
Important framing: 33 to 34 is not one change. It is M6 (placeholders), M7 (interruptions), M8 (text size), M9 (haptics), M10 (small finish) at once (41 files, +1471/-103 in apps/mobile, apps/web/src, packages).

---------------------------------------------------------------------
# PART A. The blank page after Community tool then back

## A1. What the back control is

- Component: `PageBack`, `W/app/PageBack.tsx:16-33`. Rendered once in `App.tsx:528` (`<PageBack />`), inside `.page-area` and OUTSIDE `<Routes>`, so it is the same instance on every page.
- Press: `W/app/PageBack.tsx:29`
  `onClick={() => void navigate(-1)}`
  That is React Router `navigate(-1)` = `history.back()` on the web view's history. No fixed path.
- Visibility rules, `PageBack.tsx:19-21`:
  `if (location.key === "default") return null;` and
  `if (IS_NATIVE && TAB_PATHS.includes(location.pathname)) return null;`
- Template tool page vs Community tool page: the control is identical (same component, same `navigate(-1)`). What differs is the page it returns to:
  - template page `/practice/:slug` -> back to `/templates` (local data, no network).
  - Community tool `/community/:publishedId` -> back to `/community?...` which remounts `CommunityPage` and refetches from Firestore (see A3).
- Second difference: the Community tool page has its own inline link `W/community/CommunityToolPage.tsx:307` `<Link to="/community">` ("Back to the community"). That PUSHES a new entry, so history becomes community, tool, community; `←` then goes back to the tool again. (H)
- Third difference: template and saved tool pages have an app-only "tool is the whole screen" branch (`W/library/PracticePage.tsx:196` `if (IS_NATIVE) {`, `W/tool/ToolPage.tsx:249` `if (IS_NATIVE) {`). `CommunityToolPage` has no such branch: in the app it renders the full website layout (header card, buttons, ToolIntro, ToolFrame in `.tool-stage`, Ratings). (H)
- iOS edge swipe: `M/CapacitorView.swift:50` `webView?.allowsBackForwardNavigationGestures = true`. It is WebKit's own back traversal of the same history entries (BrowserRouter uses pushState). It ends in the same `popstate` that React Router listens to, so the destination is the same as `←`. Difference: WebKit draws its own snapshot transition first and `navigate()` is not involved. I could not find any code that treats the two differently. (H for destination, L for "snapshots are fine")

## A2. Lifecycle of the Community tool page on unmount

What is torn down, in order of React cleanup (all synchronous unless noted):

1. `ToolFrame` main effect cleanup, `W/sandbox/ToolFrame.tsx:742-748`:
   ```
   disposed = true; takes?.dispose(); loop?.dispose(); instance.dispose();
   ```
   - `instance.dispose()` -> `SandboxController.dispose()` `W/sandbox/controller.ts:449-455` -> `#teardown()` `:458-486`: clears timers, aborts calibration, `#input?.dispose()` (closes mic tracks/MIDI), `window.removeEventListener("message")`, and `this.#iframe.remove()` (`:485`). The iframe removal destroys the tool's browsing context; its AudioContext, workers and any `getUserMedia` the tool made are the sandbox's own and are dropped with it. Cost is browser-side, not our JS. (H)
   - `takes?.dispose()` / `loop?.dispose()` only exist for tools with the `record` permission. They are created after `loadRecordKit()`; if the kit is still loading, `disposed` makes the promise throw `"This tool was closed."` (`ToolFrame.tsx:511`), caught at `:520` `recorders?.catch(() => {})`. (H)
2. Screen awake: `ToolFrame.tsx:285-290` `screen.dispose()` -> `W/sandbox/wake-lock.ts` `dispose()` calls `set(false)`, then `syncNative()` which does one `ScreenAwake.setAwake({on:false})` bridge call (`wake-lock.ts:34-47`, `M/ScreenAwakePlugin.swift:33-39` hops to main thread). Cheap. (H)
3. Phone-sound listener: `ToolFrame.tsx` `onPhoneSound(...)` returns an unsubscribe (`W/services/phone-sound.ts:29-34`). Cheap. (H)
4. Help registry: `ToolFrame.tsx:389-392` `removeToolForHelp(id)`. Cheap. (H)
5. Page-level hooks in `CommunityToolPage`: `useCountOpened`, `useKeepScore`, `useFreePlay` (adds `visibilitychange` and `pagehide` listeners, `W/tool/use-free-play.ts:49-57`, removed on unmount), `usePassageSlot`, `useSettingsLink`. All guarded with `live` flags (`CommunityToolPage.tsx:111-127, 129-141, 156-178`). None blocks.
6. Mic: the open-microphone counter `services/audio-session.ts` (`installCaptureTracking`, `main.tsx:28`) tells the native `AudioSession.setCapturing({capturing:false})` when the last mic closes. `M/AudioSessionPlugin.swift:91-98` does it on its own serial queue, so it never blocks the main thread. (H)
7. Firestore: the page uses one-shot reads only (`getDoc`/`getDocs`/`getAggregateFromServer`), no listeners to detach. There are three always-on `onSnapshot` listeners at app level (announcement, promotion, paid-limit) that are not part of this page: `W/app/SiteBanner.tsx:46-67` (`useBannerDoc` -> `moderation.ts:111/131` `onSnapshot`), mounted from `App.tsx:522-523`. (H)
8. Nothing awaited on unmount; no `beforeunload`; nothing synchronous that is obviously slow. Not slow: unmount. The slow things are mount-time (A3). In-flight requests of the tool page (`community.get`, `underReview`, `tools.list`, `Ratings` reads) are not cancelled, they just no-op via `live=false`. (H)

Also on the iframe: the tool is loaded from the live sandbox with an 8 s boot fallback to the in-app copy (`W/sandbox/offline-sandbox.ts:11` `LIVE_SANDBOX_TIMEOUT_MS = 8_000`; `liveSandboxFailed` is per-mount state, `ToolFrame.tsx:311`, so every visit pays up to 8 s again). (H)

## A3. What CommunityPage renders while loading, on failure, and its Firestore calls

CommunityPage (`W/community/CommunityPage.tsx`):
- It can NOT render an empty main. The header (`PageHeader`) and the search card (`:251-358`) always render; the list area is `{tools === null && !error ? <LoadingStatus>Loading…</LoadingStatus> : ...}` (`:370-371`); an error shows `<p role="alert">Couldn't load the community: ...` (`:360-364`). So while loading or failing, the page shows a header, a search box and one line. (H)
- It is under `OnlineOnlyGate` (`App.tsx:535`; `W/app/offline.ts:10` `{ test: /^\/(community|discover)(\/|$)/, what: "Community" }`). Offline (navigator.onLine false) it shows a "needs a connection" card instead of the page. iOS reports `onLine` true on Wi-Fi with no internet, so the gate does not help in that case. (H)
- Calls, all one-shot, no timeout, no AbortSignal, no cache of its own:
  - `community.list()` `W/services/community.ts:329-343`: `getDocs(query(collection(db,"community"), orderBy("updatedAt","desc"), limit(200)))`. Each document holds the whole tool (the page uses `entry.tool` straight from the list, `CommunityPage.tsx:236` `tool: asNewTool(entry.tool)`), so this reads up to 200 full tool documents and validates each (`validPublished`). (H)
  - then for EVERY tool: `community.summary(...)` = `getAggregateFromServer(... average, count)` `community.ts:~379-392`, fired in a loop with no limit, `CommunityPage.tsx:152-160`:
    `for (const tool of list) { void community.summary(communityKey(tool.id)).then(... setRatings(current => ({...current, [tool.id]: summary})))`
    So up to 200 parallel server aggregations per mount, and each result calls `setRatings` with a fresh object, which recomputes `shown` (`useMemo` deps include `ratings`, `:207`) with an O(N^2) duplicate filter (`:183-197`) and re-renders every card. (H for code; M for how bad it feels, depends on how many tools exist, which I did not check.)
  - `sweepOrphansOnce` (`:126-141`, once per session per person), `myTools.list()` (`:80-87`).
- Firestore setup `W/services/firebase.ts:80-85`:
  `localCache: sdk.persistentLocalCache({ tabManager: sdk.persistentMultipleTabManager() })`
  i.e. IndexedDB persistence with the multi-tab (primary lease) manager, inside a WKWebView at origin `capacitor://localhost`. No `experimentalAutoDetectLongPolling`/`ForceLongPolling`. (H)
- Second visit vs first: the page always remounts (`setTools(null)` when `reload === 0`, `:145`), so the cost repeats. The Firestore client is a singleton (`loadDb`, `firebase.ts:67-72`), so a second visit shares one connection that is already carrying the first visit's 200 aggregates (not cancelled on unmount) and the three banner listeners. A client whose watch stream is in reconnect backoff queues every read behind it (Firestore reads are served through that stream; I recall back-off up to 60 s, L). That would hang a second visit where the first did not. (M)
- The tool page `CommunityToolPage` is different and CAN render nothing: `W/community/CommunityToolPage.tsx:215`
  `if (entry === undefined) return <main className="page" />;`
  `entry` stays `undefined` until BOTH `community.get(publishedId)` and `community.underReview(publishedId).catch(() => false)` settle (`:113-123`, `Promise.all`). There is no timeout. `getDoc` is `W/services/community.ts:361-365` and `underReview` is `:476-480`. A hanging Firestore read leaves an empty `<main>` (just the page's top bar, tab bar and `←` around it). (H) This is the only route in the app that renders a truly empty page body while waiting.
- Bryan's wording is ambiguous: "Community -> a tool -> ← gives a blank page". If the blank page is the tool page itself, A3's empty main is the direct match. If it is what appears after `←`, CommunityPage cannot be empty (see above) unless the web view is not painting (A4, A5, A6 candidates).

## A4. `keyboard-open`: every writer, every rule, and the native side

JS writers (the only ones; `grep keyboard-open` over `apps/web/src`):
- `W/native/shell.ts:92-100`:
  ```
  void Keyboard.addListener("keyboardWillShow", () => root.classList.add(KEYBOARD_OPEN)).catch(() => {});
  void Keyboard.addListener("keyboardWillHide", () => root.classList.remove(KEYBOARD_OPEN)).catch(() => {});
  ```
  The show handler ignores `keyboardHeight`, so a will-show with height 0 still adds the class. Only `keyboardWillHide` removes it. There is no `keyboardDidHide`, no `visibilitychange`, no blur check, no reset on resize/orientation.
CSS keyed on it:
- `W/global.css:304-306` (inside `@media (max-width: 960px), (max-height: 500px)`): `html.native-app.keyboard-open [data-testid="tab-bar"] { display: none; }`
- `W/global.css:307-309`: `html.native-app.keyboard-open body { padding-bottom: 0; }`
- `W/app/App.module.css:59-61`: `:global(html.native-app.keyboard-open) .app { min-height: 100dvh; }`
That is all. `TabBar.module.css` has no keyboard rule. The tab bar is also `display:none` by default outside the phone media query (`TabBar.module.css:3-5`).

Capacitor Keyboard 9.0.0 native (`KB`), with Native resize (`apps/mobile/capacitor.config.ts:36-39` `resize: KeyboardResize.Native`):
- `onKeyboardWillShow` `KB:224-265`: first line `if (hideTimer != nil) { [hideTimer invalidate]; }` (`:226-228`), then sends `keyboardWillShow` to JS at `:262-264` with the height. For iPhone height is the keyboard frame height; for iPad the QuickType-bar case becomes 0 (`shouldIgnoreResizeForHeight`, `:87-92`, iPad only). So height 0 is possible on iPad, not normal on iPhone, but JS adds the class regardless.
- `onKeyboardWillHide` `KB:213-222`: `[self setKeyboardHeight:0 delay:0.01]`, then schedules `hideTimer = [NSTimer scheduledTimerWithTimeInterval:0 repeats:NO block:^{ ... notifyListeners:@"keyboardWillHide" ...}]`. The JS hide event is therefore deferred to the next run loop turn and can be cancelled.
- Cases where JS gets `keyboardWillShow` with no later `keyboardWillHide`:
  1. Hide notification, then a show notification before the 0-interval timer fires: the show invalidates the timer (`:227`). JS never hears that hide. This is fine only if the later hide arrives. If the keyboard is then dismissed in a way that posts no WillHide (below), the class stays.
  2. A WillShow with no matching WillHide at all: iOS posts keyboard notifications app-wide (the plugin registers with `object:nil`, `:192-195`), so a keyboard raised by any window of the app (a `prompt()` alert text field from Capacitor's UI delegate, a text field in a presented controller) also adds the class. Whether iOS always posts WillHide when the first responder is removed from a cross-origin iframe, or when the web view loses first responder during a rotation, I could not verify (L).
  3. `hasInitialFocus`: `CAP/CAPBridgeViewController.swift:68-70` `self.webView?.becomeFirstResponder()` on each `viewDidAppear`. This does not show a keyboard by itself.
- `setKeyboardHeight` is a no-op when the height is unchanged, `KB:309-311`: `if (self.paddingBottom == height) { return; }`. So if SwiftUI resets the frame while `paddingBottom` still holds the old value, the next show with the same height does not re-apply the frame.
- Native resize, `KB:335-366` `_updateFrame`, case `ResizeNative` (`:357-360`):
  `[self.webView setFrame:CGRectMake(wf.origin.x, wf.origin.y, f.size.width - wf.origin.x, f.size.height - wf.origin.y - self.paddingBottom)];`
  where `f` is the key window's bounds. Called after `delay` (`duration+0.2` on show, `0.01` on hide, via `performSelector:afterDelay:`, `:318-322`) so it uses window bounds at THAT later moment, not at notification time.
- Bug in the plugin, `KB:337`: `CGRect f, wf = CGRectZero;` Only `wf` is initialised. `f` is assigned only `if (window)` (`:340-342`). `currentKeyWindow` (`:61-72`) returns nil when the first connected scene has no `isKeyWindow` window (during scene transitions or while another window is key). Then `f` is uninitialised stack memory and the web view gets a garbage frame. (H for the code; L for how often a nil key window occurs while a delayed `_updateFrame` runs.)
- What resets the frame: nothing in the plugin. It never listens for rotation or `UIApplicationDidChangeStatusBarFrame`. The web view is the view controller's root view (`CAP/CAPBridgeViewController.swift:45` `view = webView`) and the controller is hosted by SwiftUI (`M/CapacitorView.swift:5-11` `UIViewControllerRepresentable`, `M/App.swift:10-11` `CapacitorView().ignoresSafeArea()`), so SwiftUI also sets that frame on layout, and the two writers are not coordinated. `viewWillTransition` only posts a notification (`CAP:73-76`) that the Keyboard plugin does not observe. (H for "no reset in plugin", M for how SwiftUI interacts.)
- Auto-focus: Community page and Community tool page have no `autoFocus`, `.focus()` or `scrollIntoView` (grep over `community/`, `SearchField.tsx`, `ui/`, `tool/ToolIntro.tsx`, `tool/KeepScore.tsx`; only hits are in `sandbox/MarkerList.tsx:88`, `sandbox/TakesPanel.tsx:79`, `ConfirmDialog.tsx:87` cancel button). BUT Capacitor lets script raise the keyboard without a tap: `CAP/CAPBridgeViewController.swift:321` `aWebView.capacitor.setKeyboardShouldRequireUserInteraction(false)` (swizzles WKContentView so `.focus()`/`autofocus` shows the keyboard). A community tool is arbitrary user HTML in an iframe; if it calls `input.focus()` at load the keyboard rises with no tap, adds `keyboard-open`, and shrinks the web view. 25 built-in template files contain `autofocus` or `.focus()` (grep count over `templates/*.html`; I did not check whether those are text fields). (M; this is the only way I found that Community specifically could raise the keyboard)

## A5. Everything that can hide or move the tab bar, and what runs after a rotation

Tab bar CSS: `W/app/TabBar.module.css`
- `:3-5` `.tab-bar { display: none; }` outside `@media (max-width: 960px), (max-height: 500px)` (`:7`). Inside the media: `position: fixed; left:0; right:0; bottom:0; z-index: 15` (`:9-13`) with `-webkit-backdrop-filter: saturate(180%) blur(20px)` (`:22-23`). It is the only `backdrop-filter` in the app CSS (grep).
States that hide or move it:
1. Viewport query: width > 960 and height > 500 (iPad full screen, big landscape). iPhone portrait/landscape always matches the query (iPhone Pro Max landscape ~932 wide).
2. `html.keyboard-open` (A4).
3. App not drawn: `App.tsx:511` `{!appBlocked && (<div className=app> ... {IS_NATIVE && <TabBar />}` (`:795`). `appBlocked` is true only when the version check says `block` (`W/app/NativeVersionGate.tsx` `useEffect(() => onBlockedChange(blocked)...)`). Then the gate draws a `position: fixed; inset: 0; z-index: 1000; background: var(--bg)` card (`NativeVersionGate.module.css:2-14`). It is not blank: it has a heading and text. Verdict is module-level and persists until a later successful check says otherwise (`NativeVersionGate.tsx` `let verdict`).
4. Full page tool (`lab.view`): `W/sandbox/full-page.module.css:2-6` `.full-page { position: fixed !important; inset: 0; z-index: 1000; ... }` and `ToolFrame.module.css:84-86` `.tool-frame[data-full-page] { z-index: 10000; }` cover the tab bar (it is `z-index: 15`). `full-page.tsx:72-95` also sets `html.style.overflow = "hidden"` and `html.dataset.fullPage = "on"` and undoes both in the effect cleanup. Not used by community tools unless the tool asks. (H)
5. Modal dialogs: `<dialog>` top layer; the page behind is inert; `::backdrop` is `var(--backdrop)` rgb(0 0 0 / 0.6) (`global.css:1626-1628`). Covers the tab bar while open.
6. Landscape: `Sidebar.module.css:192-197` gives the top bar negative side margins in the app; not related to the tab bar. `TabBar.module.css:17-20` uses `var(--safe-left)`/`--safe-right` (M10).
7. `.app` ancestors: no `transform`/`filter`/`contain` that would re-parent the fixed bar (`.app`, `.app-main`, `.page-area` have none; `.skip-link` uses `transform` but is a sibling).
No `visibility:hidden` or `transform` rules target the tab bar.

After a rotation, what JS runs: there is no `resize` or `orientationchange` listener that touches layout (grep: `resize` only in `workshop/ModelGuide.tsx`, `app/AiOptions.tsx`, `sandbox/VideoPanel.tsx`, `live/FloatingCall.tsx`). CSS media queries and `env()` do the rest. `ToolFrame`/controller re-measures the tool through `matchMedia` (`controller.ts:~1060` watchPhone) and the tool's own size messages. Native side: `CAP:73-76` `viewWillTransition` posts `.capacitorViewWillTransition`; Splash plugin has a KVO on `frame`/`bounds` of the parent view (`splash-screen .../SplashScreen.swift:102-103`) that only resizes the (gone) splash view.
New in build 34 that depends on rotation: `--safe-left`/`--safe-right` are custom properties holding `env(safe-area-inset-*)` (`global.css:196-197`) and are used for body padding (`:281-284`), the top bar margins, the tab bar padding and the back button. If WebKit does not re-resolve `env()` inside a custom property on rotation (I recall a WebKit bug of this kind, L), the side insets would stay stale. That would shift layout, not hide the bar.

## A6. What draws the status-bar strip

JS:
- `W/native/shell.ts:71-87` `followTheme`: `SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light })` and `Keyboard.setStyle(...)`, re-run when `data-theme` changes (MutationObserver). `data-theme` comes from the user's setting (`W/app/theme.tsx:42-45`: `mode === "system" ? system : mode`), not from the phone. A phone in Dark Mode with the app's theme set to Light (or the other way) gives a mismatch by design.
- Capacitor `SystemBars.setStyle` (`CAP/Plugins/SystemBars.swift:74-89`) maps Dark -> `.lightContent`, Light -> `.darkContent` and does `bridge?.statusBarStyle = newStyle` -> `CAPBridgeViewController.setStatusBarStyle` -> `setNeedsStatusBarAppearanceUpdate()` on the CHILD controller. `Info.plist:86-87` has `UIViewControllerBasedStatusBarAppearance` = true, so UIKit asks the ROOT controller, which here is SwiftUI's hosting controller (`M/App.swift:8-12`), not `PracticeLabViewController`. Whether the hosting controller forwards `preferredStatusBarStyle` to the child is not something I can confirm from the code; if it does not, the status-bar text colour follows the phone's appearance and `SystemBars.setStyle` is a no-op. (L; check on a phone with app theme != phone mode)
Page:
- The strip is painted by the page, because the build uses `viewport-fit=cover` (`apps/web/prerender.ts:24-25`, rewritten into the app's index.html at `:527`). The top bar is `.sidebar` (`data-testid="app-header"`, `W/app/Sidebar.tsx:95`): `background: var(--side-bg)` (`Sidebar.module.css:9`) with `padding-top: calc(var(--space-2) + env(safe-area-inset-top))` (`:187-189`) and `position: sticky; top: 0` in the app (`global.css:295-298`). Dark values: `--side-bg: #0c0d10`, `--bg: #111317` (`global.css:128,145`). `:root { background: var(--bg) }` at `global.css:125` gives the canvas colour.
Native fallbacks (what shows when the page is not painted, or the web view frame is not full screen):
- Web view and its scroll view: `M/CapacitorView.swift:57-58` `webView?.backgroundColor = Self.pageBackground; webView?.scrollView.backgroundColor = Self.pageBackground` where `pageBackground` is a dynamic `UIColor` (`:64-68`, dark `#111317`, light `#f4f4f0`). New in build 34. In build 33 the only native colour was `apps/mobile/capacitor.config.ts:24` `backgroundColor: "#f4f4f0"` (Capacitor applies it at `CAP/CAPBridgeViewController.swift:313-316`), i.e. a LIGHT web view background in dark mode. So on build 33 any strip where the page is not painted would be light. On 34 it should be dark if the dynamic colour resolves for the view's traits. (H for the history, M for the resolution)
- `webView.isOpaque` is set false for the first load and restored after (`CAP/WebViewDelegationHandler.swift:36-37` and `:130-131, 140-141`). While false, what is behind the web view shows through.
- What is behind the web view: SwiftUI's `WindowGroup` window/hosting background (not set anywhere in `M/App.swift`; default system background, white in light, black in dark). The Keyboard plugin can paint the window, but only if `autoBackdropColor` is configured (`KB:132-144`); it is not (`capacitor.config.ts`), so mode is "off".
- Splash: `capacitor.config.ts:27-32` `launchShowDuration: 3000, backgroundColor: "#16181d"`; the splash view is a subview of the web view, removed by `hide()` (`splash-screen .../SplashScreen.swift:112-120`). `main.tsx:16` `START_WAIT_MS = 4000` means React can draw up to 1 s after the splash's own 3 s auto-hide.
- Launch storyboard: `M/Base.lproj/LaunchScreen.storyboard`: `<device ... appearance="light"/>`, image view `systemBackgroundColor`, `Splash` image set with a dark variant (`Assets.xcassets/Splash.imageset/Contents.json` has a `luminosity: dark` entry).
Colour that shows when the web view's frame is shorter than the screen (e.g. keyboard-resize left over, A4): the window/hosting background behind it, not the web view's colour. If `f` is garbage (`KB:337`) the frame can be anything.

## A7. What changed between build 33 and 34 (summaries and flags)

**`W/sandbox/ToolFrame.tsx` + `ToolFrame.module.css` + `tool-starting.ts` (M6, M7).**
- Adds `starting` state (`ToolFrame.tsx:318`) and a `.tool-placeholder` div over the frame (`:1073-1085`, CSS `ToolFrame.module.css:238-250`: `position: absolute; inset: 0; z-index: 1; background: var(--surface); pointer-events: none;`). It shows the tool's title (`::before { content: attr(data-title) }`) and three faint bars made with `color-mix(in srgb, var(--ink) 6%, var(--surface))`.
- It is removed when the sandbox status becomes `running` (fade 200 ms) or `failed`-like (`tool-starting.ts:11-17`; status `booting` = still starting; `unavailable` while the app can fall back = still starting).
- Adds `interrupted` state and `<Interrupted>` note, `stopForPhone` and route-loss logic using `performance.now()` times.
- FLAG (opaque layer): if the sandbox never reaches `running` and never reports a failure (for example `ready` arrives but `loaded` does not, or the status events are lost), the placeholder stays on top of the tool area with an opaque `--surface` background, and it ignores pointer events, so the tool underneath looks blank but is live. The watchdog (`controller.ts:272`, `intervalMs: 1000, timeoutMs: 4000`) and boot timeout (`:273`, 15 s; 8 s when a fallback exists) are unchanged by the diff and only fire for no-pong/no-ready. A tool that sends `ready` and pongs but never `loaded` is covered by neither. (M: depends on whether the sandbox can do that; I did not find the case but did not search run.ts)
- FLAG: it covers only `.tool-frame-host`, not the page.
- Nothing here holds the main thread.

**`W/app/App.tsx` + `PagePlaceholder` (M6) + `NativeVersionGate` (M1 follow-up).**
- The Suspense fallback changed from `<main className="page"><LoadingStatus>Loading page…</LoadingStatus></main>` to `<PagePlaceholder />` (`App.tsx:534`). The new one draws a title bar, a line, two cards at 6% ink over `--bg` and `Loading page…` in `--muted` (`PagePlaceholder.tsx`, `PagePlaceholder.module.css`). In dark mode the shapes are almost invisible, so a page stuck in Suspense reads as "nearly blank" apart from small grey words.
- `NativeVersionGate` gets `covering={appBlocked}` and focuses its heading in a layout effect only after the app is removed. No new overlay beyond the existing `position: fixed; inset: 0; z-index: 1000` card (`NativeVersionGate.module.css:2-14`), shown only if the version file says block.
- FLAG: React Router's BrowserRouter updates state in a transition (default in v7), so an already-visible page is not replaced by a Suspense fallback while a lazy page loads; the fallback shows only for the first mount of a lazy part. I did not read the router source here (L). In the app every chunk is local, so loading is fast anyway.

**`W/global.css` (M8 text size, M10 safe-left/right).**
- Adds `html.native-ios { font: -apple-system-body; line-height: 1.55; --type-cap...; --tab-label: min(...) }` inside `@supports (font: -apple-system-body)` (`global.css:210-224`), re-bases the type scale on `--text-pt: calc(1rem / 17)` and caps; `--tab-bar-height: calc(62px + (var(--tab-label) - 11px) * 1.55)` (`:193`) now feeds body bottom padding (`:300`) and `App.module.css:54-57`.
- Adds `html.native-app body { padding-left: var(--safe-left); padding-right: var(--safe-right) }` (`:281-284`) on top of the base `body` padding at `:178-181` which already uses `env(safe-area-inset-right/left/bottom)` (so side insets are added to by `--safe-*` variables; see Friction F6).
- FLAGS: (a) every `rem` in the app changed meaning (root 17px at default; 16px before): big layout shift, not a blank. (b) If any custom property in the chain became invalid at computed-value time, `body { padding-bottom: calc(var(--tab-bar-height) + ...) }` becomes invalid and falls to 0 and `.app min-height` too; nothing there hides content. I could not find an invalid chain. (c) No JS, no main-thread cost. (d) Does not touch `display`/`visibility`.

**`M/CapacitorView.swift` (M10).**
- Adds two lines, `:57-58`, setting `webView.backgroundColor` and `webView.scrollView.backgroundColor` to a dynamic colour, and a comment that bounce stays off. No new delegate, no frame changes.
- FLAG: none for blank. It changes which colour shows through (A6).

**`W/native/audio-session.ts` + `W/services/phone-sound.ts` + `AudioSessionPlugin.swift` (M7).**
- Swift: adds `interruptionNotification` and `routeChangeNotification` forwarding to JS (`AudioSessionPlugin.swift:138-157, 161-172`). JS: `listenForPhoneSound` (`native/audio-session.ts:85-98`) registers two listeners at startup; `ToolFrame` subscribes per tool. On `began` and not `wasSuspended` it stops the tool and shows `Interrupted`. On route loss it may send `play` to a paused media/video element.
- FLAG: the note is a small status box (`MicBlocked.module.css` classes), not a cover. Calls from `notifyListeners` come from the notification's thread; Capacitor marshals to the web view. No main-thread blocking. Not a blank candidate.

Other 33->34 items worth knowing (not asked): M9 `W/native/haptics.ts:62-105` `feelFailedActions` puts a `MutationObserver` on `document.body` (`childList, subtree, characterData, attributes`) and, for 3 s after any `pointerdown/keydown/submit/change`, runs `document.querySelectorAll('[role="alert"]')` plus `textContent` on every mutation batch (`:71-89`). Cheap per call; on a page that re-renders 200 cards repeatedly (CommunityPage, A3) it multiplies the cost. `acted()` also runs the same query synchronously on every pointerdown (`:77-81`).

## A8. Other mechanisms that could leave the app blank across tabs

- Error boundary: `PageErrorBoundary` (`W/app/PageErrorBoundary.tsx:25-89`) never renders empty: it shows "Something went wrong" or "Practice Lab was just updated". `ChunkBoundary` (`:134-154`) renders `null` but wraps only the Help panel (`App.tsx` `Help`). Boundary resets on `pathname` change, so it cannot be stuck across tabs. (H)
- Chunk recovery reload loop: in the app `ReloadOnNavigate` is not mounted (`App.tsx:496` `{!IS_NATIVE && <ReloadOnNavigate />}`); `recoverFromStaleChunk` can still run from `vite:preloadError` (`main.tsx:22-24`) and calls `location.reload()` once per build per 10 minutes (`chunk-recovery.ts:65`, `:152-172`). Chunks are local files, so a missing chunk is unlikely. (H, low relevance)
- Stuck Suspense: `App.tsx:534` fallback `PagePlaceholder` (faint). A lazy part inside a page that never resolves keeps it. The other `Suspense fallback={null}` (SignInChooser `:498-502`, gate `:503-510`, `AppUpdateNote` `:517-520`) are overlays only.
- Full-screen overlays that can be left mounted: tool placeholder (A7), `NativeVersionGate` card (only when blocked), full page tool frame (`html.dataset.fullPage="on"`, removed on cleanup `full-page.tsx:89-94`), modal dialogs (`ConfirmDialog` etc.), `SignInChooser` dialog on first launch (lazy, `App.tsx:325-329`).
- `html.native-app body` rules: `padding-left/right: var(--safe-*)`, `user-select: none` (`global.css:281-287`); `padding-bottom` from `--tab-bar-height` (`:299-301`); nothing hides content.
- Splash: `SplashScreen.show()` sets `parentView.isUserInteractionEnabled = false` and only `tearDown()` re-enables it (`SplashScreen.swift:70, 112-114`). `hideSplash` returns early `if !isVisible { return }` (`:152`). Called once at start (`shell.ts:67-69`). If `hide()` ran while still fading in (`isVisible` false), the splash would stay and the web view would stay non-interactive; the 3 s auto-hide then handles it. Not a post-launch mechanism.
- Web content process termination: `CAP/WebViewDelegationHandler.swift:164-168`
  `open func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { ... bridge?.reset(); webView.reload() }`
  Capacitor 9.1.1 does reload (so it is handled; not left blank forever IF `reload()` works). During the reload there is no splash (the splash is shown only at launch); the user sees the web view's `backgroundColor` (dark in 34, light in 33) until the page loads and React renders (up to `START_WAIT_MS` 4 s after load). `bridge.reset()` drops all JS plugin listeners (`CapacitorBridge.swift:269-272`); the page re-registers them on its fresh start. All page state is lost (a running tool, a recording, unsaved work). `PracticeLabViewController` does not override this delegate. A reload resets `html.keyboard-open`. (H on code; L on whether `reload()` works when WebKit has cleared the URL after a crash)
- Network hang with no timeout: A3. The only "blank" body in the code is `CommunityToolPage.tsx:215`.
- Firestore client: persistent multi-tab cache in WKWebView and always-on listeners (A3). If a read hangs because of the client's own state, every Firestore-backed page waits (Community, library tools list when signed in); templates and Settings do not read Firestore for their first paint (not checked page by page: I did not read LibraryPage/TemplatesPage loading states beyond `LibraryPage.tsx:375` `mine === null ? (`).
- Version skew: the live sandbox is newer than build 34's embedded app code (`fafdb794` after 34 adds a sandbox->app message type; `packages/protocol/src/app-1.0.test.ts` guards 1.0 compatibility). An unknown message is dropped with a warning (`controller.ts` `safeParse` -> `#invalidMessages`), not an error. Not a blank cause.

## A9. Candidate mechanisms, ranked by how many of the four symptoms each explains
S1 = blank after Community->tool->`←`, 30 s or more, every time. S2 = then every tab blank for a while. S3 = rotating redraws the page but the tab bar is gone until restart. S4 = status-bar strip light over the dark page.

**C1. Keyboard-open stuck and/or web view frame wrong (native), raised by a Community tool focusing a field, or by the plugin's frame logic.** Explains S3 fully (class never removed, tab bar `display:none`, body padding 0, restart is the only reset), S4 and parts of S1/S2 (wrong frame leaves the window background showing; a garbage or stale `f` can put content off screen). Score: S3 strong, S4 plausible, S1/S2 weak-plausible.
- For: `shell.ts:94-99` asymmetric add/remove; `Keyboard.m:226-228` invalidates the hide timer; `Keyboard.m:309-311` ignores same-height updates; `Keyboard.m:337` uninitialised `f`; `CAPBridgeViewController.swift:321` lets scripts raise the keyboard; community tools are untrusted HTML; frame is also owned by SwiftUI (`CapacitorView.swift:5-11`); no rotation reset anywhere.
- Against: nothing in Bryan's report mentions a keyboard; Community/tool code has no autofocus of its own; the plugin and `shell.ts` keyboard code did not change in 33->34 (so it would have to be a long-standing bug that M6-M10 exposed); I have not seen a concrete path where WillShow arrives without WillHide.

**C2. Main thread / network saturation by the Community list, repeated on every return to Community, plus the always-on Firestore client.** Explains S1 and S2 (single JS thread is shared by all tabs; also the Firestore client is shared). Not S3 or S4. Score: 2 of 4.
- For: up to 200 full tool documents (`community.ts:336`), validated and written to the IndexedDB cache, then up to 200 unbounded parallel aggregate calls each triggering a full re-render and an O(N^2) dedupe (`CommunityPage.tsx:152-160`, `:169-207`); no timeouts anywhere; 33->34 added a body-wide `MutationObserver` that does a DOM query per mutation batch for 3 s after every tap (`haptics.ts:82-97`); "second visit hangs" fits a shared client in backoff; "every time" fits deterministic work; "30 s or more" fits the size of the data.
- Against: while loading, `CommunityPage` still draws its header and "Loading…", so it should not look blank unless the thread is blocked long enough that WebKit does not paint (possible); I did not find a number for how many tools exist; the same cost existed in build 33 (Bryan may or may not have seen it then); not S3 or S4.

**C3. Web content process killed (memory) then reloaded by Capacitor, with `reload()` slow or ineffective.** Explains S1 and S2 (blank dark view during the reload, no splash), S4 (native background colour showing; light on build 33, dynamic on 34). Not S3 (a reload clears `keyboard-open`), unless the web view comes back with a stale frame. Score: 2 to 3 of 4.
- For: `CAP/WebViewDelegationHandler.swift:164-168`; a tool iframe with audio plus Firestore plus 200 cards is heavy; M6-M10 added more per-page work.
- Against: 30 s is far longer than a reload (about 1 s plus up to 4 s `START_WAIT_MS`); "every time" would mean a crash every time, which would surface in Xcode Organizer or the device log (I have no data); the page would then fully restart (tab bar back).

**C4. Compositor/layer loss with the fixed, backdrop-filtered tab bar (a WebKit rendering bug).** Explains S3 (the bar vanishes after rotation), S1/S2 as "not repainted until something forces a repaint" (rotation did redraw the page), maybe S4. Score: 3 of 4 but entirely L.
- For: the tab bar is the only `position: fixed` element with `backdrop-filter: saturate() blur(20px)` (`TabBar.module.css:21-23`); "rotating redraws the page" is what a forced re-layout does for an unpainted layer; the `.tool-placeholder` fade (opacity transition) and big iframe teardown add layer churn.
- Against: no code change in 34 touches `backdrop-filter`; I can not verify the WebKit bug from the repository; "until a restart" would mean the layer stays lost, which a later rotation back would normally fix.

**C5. `CommunityToolPage` empty `<main className="page" />` while Firestore does not answer.** Explains S1 only if the "blank page" is the tool page itself (`CommunityToolPage.tsx:215`). Not S2-S4. Score: 1.
- For: exact "blank page" in the code, no timeout, two reads must both settle (`:113-123`), the page is only for Community (templates do not wait for Firestore).
- Against: needs a hang of 30 s or more; Bryan says the blank comes after `←`.

**C6. New opaque or near-invisible placeholders from 34 (tool placeholder, `PagePlaceholder`).** Explains S1 only in part (tool area, or a Suspense that never ends). Score: 1.
- For: new in 34; dark mode makes the sketch almost invisible; placeholder is opaque and `pointer-events: none`.
- Against: both are local to a region and are removed by status events/Suspense resolving; neither survives a tab change.

**C7. Status-bar strip independent of the blank page.** S4 only: native fallback colour (build 33's constant light colour; hosting/window background), or status-bar text style not applied through SwiftUI hosting (A6). Score: 1.

**Facts that would separate these (cheap for Bryan or a session with the phone):**
1. Safari Web Inspector on the phone when blank: `document.documentElement.className` (is `keyboard-open` there?), `window.innerHeight`/`visualViewport.height` versus the screen, `performance.now()` responsiveness (is the JS thread busy?). C1 vs C2 vs C4.
2. Xcode view debugger or `po webView.frame` and `view.window?.bounds`. C1.
3. Whether the Simulator reproduces with a Community tool that has a text field; whether it reproduces on a signed-out phone (C2/C5 are Firestore-bound).
4. The device log for "WebView process terminated" (`CAPLog`, `WebViewDelegationHandler.swift:165`) and an Organizer memory report. C3.
5. App's theme setting (Settings) vs phone mode when the strip is light. S4.

---------------------------------------------------------------------
# PART B. General audit

Files/areas read: `apps/mobile/**` (config, 6 Swift plugins, `CapacitorView.swift`, `AppDelegate/SceneDelegate/App.swift`, Info.plist, privacy manifest, entitlements, storyboard, Android manifest and Java), `W/native/shell.ts`, `audio-session.ts`, `haptics.ts`, `screen-awake.ts`, `W/main.tsx`, `W/platform.ts`, community pages, `W/app/App.tsx`, `TabBar`, `PageBack`, the `IS_NATIVE` list (grep), AASA file, Capacitor iOS/Keyboard/Splash sources. Not every `IS_NATIVE` branch was opened.

## Bug

**B-1. Keyboard plugin: uninitialised frame rect.** `KB:337` `CGRect f, wf = CGRectZero;` then `f = [window bounds]` only `if (window)` (`:340-342`); `currentKeyWindow` can be nil (`:61-72`). Native resize then sets the web view to `f.size.width - wf.origin.x` etc. (`:359`). User sees (rarely): a web view with a random frame, blank or off-screen content until a keyboard event or relaunch. Confidence M (code H, trigger L). Fix: `patch-package` to initialise `f = [UIScreen mainScreen].bounds`, or drop Native resize.

**B-2. `keyboard-open` can stick; no reconciliation.** `W/native/shell.ts:94-99` (quoted in A4). User sees the tab bar gone and the page one tab-bar shorter, until restart. Confidence H for the asymmetry, M for it happening. Fix: add the class only when `keyboardHeight > 0`; also remove it on `keyboardDidHide`, `visibilitychange` to visible, `focusout` when no editable element has focus, and after a short timer if `visualViewport.height` is full.

**B-3. A web content process kill reloads silently and loses the page's state.** `CAP/WebViewDelegationHandler.swift:166-167` `bridge?.reset(); webView.reload()`; `PracticeLabViewController` does not override it. User sees: a dark (or, on 33, light) blank view for 1 to 5 s with no splash, tool state/recording gone, sound stopped. Confidence M. Fix: subclass the delegate (or hook `capacitorDidLoad`) to show the splash again, log a counter, and `load` the start URL if `webView.url == nil`.

**B-4. Share sheet cap versus memory.** `M/SaveFilePlugin.swift:22` `static let maxBytes = 512 * 1024 * 1024` while the data arrives as one base64 string over the bridge (`:36` `Data(base64Encoded: base64)`). A few hundred MB of base64 through `WKScriptMessage` will exceed the process's memory budget long before the 512 MB check. User sees: a crash (app killed) when saving a long video take. Confidence M. Fix: lower the cap (for example 64 MB) or stream through a temp file written by chunks.

**B-5. Offline sandbox handler does file I/O on the main thread, ignores `Range`.** `M/CapacitorView.swift:163-174` `WKURLSchemeHandler.start` (called on the main thread) does `Data(contentsOf:)` per request (`:167`); no `Range`/206 handling in `respond` (`:178-183`). User sees: stutter when a tool loads many large sounds (21 MB of sounds ship, `apps/sandbox/public/sounds`), and `<audio>`/`<video>` elements pointed at `plsandbox://` may fail since WebKit's media stack asks for byte ranges (L). Confidence M. Fix: read on a background queue and call `didReceive` there (allowed), and add a 206 path.

**B-6. Sign in with Apple: a second request's completion can resolve the first call's slot.** `M/NativeSignInPlugin.swift:41-51`: a new `signInWithApple` rejects the old call and replaces `appleCall`/`appleController`, but the old controller's delegate is still `self`; its completion (`:176-205`) then settles the NEW `appleCall`. User sees: a sign-in that cancels itself if the person taps Apple twice quickly. Confidence M. Fix: ignore delegate callbacks whose `controller !== self.appleController`.

**B-7. Splash plugin leaves the web view non-interactive if hidden while fading in.** `splash-screen SplashScreen.swift:70` sets `parentView.isUserInteractionEnabled = false`; `hideSplash` returns early `if !isVisible { return }` (`:152`) so the re-enable in `tearDown` (`:113-114`) is skipped. `shell.ts:67-69` calls `hide()` once after the first render. If that happens before the 0-length fade-in completes, only the 3 s auto-hide saves it. Confidence L. Fix: call `hide` after a short delay, or set `launchFadeInDuration: 0` explicitly.

## Risk

**R-1. Credits and paid-AI copy reachable in the app (guideline 3.1.1 / 2.3.1).** `W/app/App.tsx:522-523` `<AnnouncementBanner />` and `<PromotionBanner />` render for everyone. `PromotionBanner.tsx` shows an admin-written banner to signed-in returning people whose action opens `/feedback?reward`, and `W/app/FeedbackPage.tsx:76` says "**$5 of free credits (500)** to your account for paid AI". Also `W/app/RewardFeedbackForm.tsx:211` links `/settings#billing`, which the app hides (`SettingsPage.tsx:86` `!IS_NATIVE && location.hash === "#billing"`). The banners come from Firestore after App Review, which also conflicts with 2.3.1 (changing behaviour after review). User/reviewer sees: a promotion about credits for an AI feature the app does not have. Confidence M (I did not confirm the live promotion is enabled). Fix: do not render `PromotionBanner` and the reward form in the native build; keep `AnnouncementBanner` but strip links.

**R-2. Firestore persistence in WKWebView with no timeouts.** `W/services/firebase.ts:82-83`; `CommunityToolPage.tsx:215`. IndexedDB persistence with a multi-tab primary lease is the usual source of "Firestore never answers" in embedded WebKit (L). User sees blank/"Loading" for as long as it takes. Confidence M. Fix: `memoryLocalCache()` plus `experimentalAutoDetectLongPolling: true` in the app build; wrap every Community read in a 10 s timeout with a Retry notice.

**R-3. Community page cost.** `W/services/community.ts:336` `limit(200)` of full tool documents, and `CommunityPage.tsx:152-160` one aggregate call per tool. User sees: slow Community on cellular, battery/data use, jank. Confidence H (code), M (impact). Fix: list a slim card document (title, owner, rating summary), 20 per page, and read the full tool only on the tool page; store `ratingAverage/count` on the card.

**R-4. Universal link claims pages that are dead ends in the app.** `apps/web/public/app-links/apple-app-site-association.json`: `{ "/": "/live/*" }` (also `/lessons/*`, `/calendar`, hidden behind Beta). A link to a live lesson opens the app on "On the website" (`App.tsx:158-167` `LIVE_ON_WEBSITE`) with only "Back to the library". User sees: a shared Live link opens a page that cannot open the lesson, and iOS will keep opening the app for that link. Confidence H. Fix: remove `/live/*` from AASA `components` (add an exclude), and offer "Open in Safari" on `LiveOnWebsitePage`.

**R-5. Delegates and observers (plugin hygiene).** `AudioSessionPlugin.load()` adds four observers (`:48-60`) and removes them only in `deinit`; Capacitor keeps plugin instances for the process life, so this is fine in practice. `ScreenAwakePlugin` same. No retain cycles found: `MainFrameGuard` holds the bridge weakly (`CapacitorView.swift:78`), the `SaveFilePlugin` closure captures `call` and `folder` only, `NativeSignInPlugin` uses `[weak self]`. Listed to say it was checked.

**R-6. Android as shipped would fail review and is unusable for sign-in.** `apps/mobile/android/app/capacitor.build.gradle:11-15` has app, app-launcher, browser, haptics, splash-screen only: no keyboard, no native sign-in, no save-file, no open-link, no audio, no screen-awake plugin. `AndroidManifest.xml` has no `CAMERA` permission, no `intent-filter` for app links, `android:allowBackup="true"`. `file_paths.xml:3` `<external-path name="my_images" path="." />` grants the whole external storage to the FileProvider (not exported, but broad). See "Android gap list" below. Confidence H.

**R-7. Not tested at all by me: the `MainFrameGuard` path for `plsandbox://` frames.** `isAppPage` checks `frame.isMainFrame` and the app origin (`CapacitorView.swift:97-101`); this is documented as tested (`ios-project.test.ts`). Listed as looked-at.

**R-8. Report/Block and published contact are present (guideline 1.2).** Report and Block on every Community tool page (`CommunityToolPage.tsx:448-490`), block list in Settings, "Rated 13+" label (`:350-352`). Guests are asked to sign in to report (`:463-480`). Not a finding; recorded because the brief asked.

## Friction

**F-1. Community tool page is the website's layout in the app.** `CommunityToolPage.tsx` has no `IS_NATIVE` branch at the render (compare `PracticePage.tsx:196`, `ToolPage.tsx:249`). User sees a card of 4-6 buttons and ratings above/below the tool, a different layout from every other tool, and an inline "Back to the community" link (`:307`) that pushes history, so `←` then returns to the tool. Confidence H. Fix: use the `tool-screen` + `ToolAbout` pattern and drop the crumb link in the app.

**F-2. Empty main for an unbounded time.** `CommunityToolPage.tsx:215` (see A3). Fix: `PagePlaceholder` immediately and a 10 s timeout with "Couldn't load, try again".

**F-3. Cold start waits up to 4 s for Firebase auth with the splash gone after 3 s.** `main.tsx:16,47-58` `Promise.race([ready, waited])` with `START_WAIT_MS = 4000`; `capacitor.config.ts:28` `launchShowDuration: 3000`. User sees: after 3 s the splash fades to the pre-rendered page, which is not yet interactive for up to 1 s. Confidence M. Fix: align (`launchShowDuration` 5000) since `hideSplash` is explicit.

**F-4. Every tool visit pays up to 8 s for the live sandbox before using the in-app copy when the network is poor.** `W/sandbox/offline-sandbox.ts:11`, `ToolFrame.tsx:311` (`liveSandboxFailed` is per mount). User sees the placeholder for 8 s each time on captive Wi-Fi (iOS reports online). Confidence H. Fix: remember the failure in a module variable for a few minutes.

**F-5. Offline behaviour (read from code, not run).** Templates and saved tools run from the embedded sandbox (docs say so; `chooseSandboxOrigin` `offline-sandbox.ts:62-75`). Signed in: library of saved tools comes from Firestore's persistent cache (`firebase.ts:82`), so it should show cached tools; new data not. Community and Live show `needsConnection` (`offline.ts:10-12, 21-23`). Version gate offline: `fetchAppVersions` failure is ignored (`NativeVersionGate.tsx` comment lines 12-14: "A failed check changes nothing"), so an old app that is offline is never blocked. Captive-portal Wi-Fi is "online" and none of the gates apply (F-4, R-2). Confidence M. Not verified by running.

**F-6. Side safe-area applied twice?** `global.css:178-181` `body { padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }` and `:281-284` `html.native-app body { padding-left: var(--safe-left); padding-right: var(--safe-right); }`: the second rule replaces the first for the app (same properties, later, higher specificity), so it is not doubled. Looked at; fine unless the `env()`-in-custom-property bug (A5) is real.

**F-7. Deep link while the web page is not ready.** `W/native/shell.ts:218-236` handles both launch and `appUrlOpen` by `pushState` plus a synthetic `popstate`. `PageBack` hides because `history.pushState(null...)` yields `location.key === "default"` (RR convention), so a page opened from a link has no `←`, and the swipe back may leave the app's history empty (the first entry is the launch page). Confidence M (L for the key detail). Fix: use the router's `navigate` through a tiny exported hook instead of pushState.

## Polish

- **P-1.** `Info.plist` has no `UIRequiresFullScreen`, so iPad Split View, Slide Over and Stage Manager are on (`UISupportedInterfaceOrientations~ipad` lists all four, `:79-85`). The Keyboard plugin has Stage Manager code (`KB:57,237-248`). Never checked on iPad at 1/3 width; M15 covers iPad layout.
- **P-2.** No localisation: strings are inline English (grep for `i18n`/`react-intl`/`useTranslation` found none; `CFBundleDevelopmentRegion` `en`, no `InfoPlist.strings`). Permission strings are English only. H.
- **P-3.** Hover rules (`TabBar.module.css:43-45` `.tab:hover`) apply on touch devices too; harmless but sticky after tap on iOS. L.
- **P-4.** Social images (`apps/web/public/social`, 4.4 MB) and `models` (988 KB) are in `public/`, which Vite copies into `dist-native`; I did not see an exclusion for `social/` in `vite.config.ts` or `scripts/build-prod.mjs`. The docs say the bundle is 39 MB, 23 MB of it the sandbox. Confidence L (I cannot see the built output). Fix: exclude `social/` from the native build.
- **P-5.** Splash storyboard declares `appearance="light"` for the design device and a fixed white in its colour resource; the dark launch is handled through the asset's dark variant (`Splash.imageset/Contents.json`). Fine, noted.

## Missing table-stakes (not in the plans)

Checked in code; none of these exist:
- **Rating prompt:** no `SKStoreReviewController` / `requestReview` anywhere in `M/*.swift` or `native/*.ts`.
- **What's new after an update:** the only update UI is the version gate and the "newer version is out" note (`NativeVersionGate.tsx` `AppUpdateNote`); nothing says what changed after the app is updated.
- **Import of a tool file in the app:** `W/library/YourToolsPage.tsx:153` `{!IS_NATIVE && (` hides Open a tool file; there is no Files/document picker path (the Files app only appears for export through the share sheet). iCloud/Files integration beyond the share sheet: none.
- **Siri Shortcuts / App Intents / widgets / Apple Watch / Spotlight / Handoff:** no `AppIntents`, `WidgetKit`, `CoreSpotlight`, `NSUserActivity` (beyond the browsing-web activity used for shortcuts) in `M/*.swift`. Quick Actions exist (M13).
- **Hardware keyboard discoverability (hold-Cmd overlay):** no `UIKeyCommand`; web keyboard handlers only (`W/sandbox/page-keys.ts`). M15 mentions shortcuts; the overlay is not in the plan.
- **Haptic metronome:** haptics are for the app's own controls only (`services/haptics.ts` header); the frame-wave pulse is planned (not repeated).
- **Support and marketing URLs:** present in the listing doc (`app-store-listing.md:74-76`); the in-app contact is Settings -> About and Send feedback. Fine.
- **Crash/performance reporting for the web view:** only Apple's Organizer (M14 waits on E23).

## Android gap list (from project files only)
Exists: Capacitor 9 project (`minSdk 26`, `target 37`, `versionCode 1`), `MainActivity` with edge-to-edge and `OfflineSandboxWebViewClient`, plugins app, app-launcher, browser, haptics, splash-screen; `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `INTERNET`; FileProvider.
Missing for parity: native sign-in (Credential Manager; web popup will not work), save-file/share plugin (downloads do nothing), open-link plugin, audio-session equivalent (audio focus; interruption handling M7), keep-screen-on plugin (`FLAG_KEEP_SCREEN_ON`), home-screen shortcuts, keyboard plugin and `Keyboard` styling (shell.ts calls it and swallows the rejection), `CAMERA` permission (file picker "take video"), App Links (`intent-filter` + `assetlinks.json`), signing config, a notification-less back-handling (exists in `shell.ts:102-118`), `allowBackup` decision, FileProvider scope (`file_paths.xml:3`), proguard rules beyond defaults, any run on a real device.

## 12 most important Part B findings (one line each)

1. R-1 `W/app/App.tsx:523` `<PromotionBanner />` + `FeedbackPage.tsx:76` "$5 of free credits ... for paid AI" reachable in the app (3.1.1 / 2.3.1).
2. B-2 `W/native/shell.ts:94-99` `keyboard-open` added on any will-show, removed only on will-hide, no reset.
3. B-1 `node_modules/@capacitor/keyboard/.../Keyboard.m:337` uninitialised `f` in `_updateFrame` (Native resize).
4. R-3 `W/services/community.ts:336` + `CommunityPage.tsx:152-160`: 200 full tool docs plus 200 aggregate calls on every Community mount.
5. R-2 `W/services/firebase.ts:82-83` persistent multi-tab cache in WKWebView and no timeouts on Community reads.
6. F-2/F-1 `W/community/CommunityToolPage.tsx:215` empty `<main>` while loading, and no app tool-screen layout (`:307` crumb pushes history).
7. B-3 `CAP/WebViewDelegationHandler.swift:166-167` web process kill -> silent reload, no splash, state lost; not overridden in `CapacitorView.swift`.
8. R-4 `apps/web/public/app-links/apple-app-site-association.json` claims `/live/*`, which the app answers with a dead-end page.
9. B-4 `M/SaveFilePlugin.swift:22` 512 MB cap through one base64 bridge message (memory kill).
10. B-5 `M/CapacitorView.swift:167` synchronous file reads on the main thread in the offline sandbox scheme handler, no `Range` support.
11. F-4 `W/sandbox/offline-sandbox.ts:11` + `ToolFrame.tsx:311` up to 8 s of live-sandbox wait on every tool visit when online but unreachable.
12. B-6 `M/NativeSignInPlugin.swift:41-51` a second Apple sign-in tap lets the old controller settle the new call.

## Looked at and found fine
- iPad share sheet: `SaveFilePlugin.swift:63-68` sets `popoverPresentationController.sourceView/sourceRect`; no crash on iPad. No other `UIActivityViewController` in `M/*.swift`.
- Export compliance: `Info.plist:29-30` `ITSAppUsesNonExemptEncryption` false. Tracking: `PrivacyInfo.xcprivacy` `NSPrivacyTracking` false, no tracking domains; the app has no analytics in its build (comment in the manifest, `app-review-risks.md`).
- Purpose strings: microphone, camera ("Take Video") and photo-add strings are specific and match use (`Info.plist:23-28`). No photo-library read string needed for the picker.
- Account deletion and Apple token revocation: `delete-account.ts` order, `firebase-auth.ts:252,309` keep the Apple code for revoke; documented in `capacitor-app.md:462`.
- Background modes: none declared (App Review 2.5.4) and tools pause in the background (`ScreenAwakePlugin.swift:41-45`).
- `MainFrameGuard`: drops bridge messages and device-permission requests from any frame but the app page (`CapacitorView.swift:103-128`).
- `OpenLinkPlugin.swift:49`: only https URLs; `HomeShortcutsPlugin.isAppPath` rejects `//`, spaces, `..` (`:25-29`).
- Screen awake: JS and Swift both release on background (`wake-lock.ts:34-47`, `ScreenAwakePlugin.swift:41-45`); no leak found.
- Audio session: category re-applied after interruption, route change, media-services reset and foreground; work is on a serial queue (`AudioSessionPlugin.swift:39,138-189`).
- Privacy: deep link allowlist only takes `https://practicelabmusic.com` (`shell.ts:159-175`).
- Accessibility basics: tab bar is a labelled `nav` with text labels and 48 px min height (`TabBar.tsx:79`, `TabBar.module.css:32`); `←` is a labelled `IconButton` "Back" (`PageBack.tsx:24-26`); reduced motion rule in `global.css:1675`. Dynamic Type follow-up is M8 (shipped). Contrast, landscape hit sizes and VoiceOver order not exercised.

## Not covered
- Nothing was run: no Simulator, no device, no tests. All behaviour of WebKit, UIKit and SwiftUI is from reading sources and my own knowledge, flagged L where it matters.
- I did not read `docs/plans/capacitor-app.md` in full (read the status bar, offline, version-gate and risk passages by search), nor `mobile-offline.md`, `mobile-performance.md`, `iphone-*.md` other than for dedupe; and I did not read `docs/human-tasks.md` sections A and C in detail.
- Not opened: `apps/sandbox/src/run.ts` (so whether a tool can send `ready` without `loaded` is unknown), the Worker, Firestore rules, `LibraryPage`/`TemplatesPage` loading states, `SettingsPage` content, `ToolAbout`, the `CommunityCard`, the SDK frame styles, `apps/mobile/ios-project.test.ts`, `pbxproj` build settings (device family `1,2`, deployment target 16.0, version 1.0 (34) were read by grep only).
- Not measured: number of published community tools, document sizes, the built bundle's size (no `dist-native` in the repo), memory.
- Not checked: Dark Mode of every screen, Dynamic Type at accessibility sizes, VoiceOver traversal, landscape hit targets, pointer hover on iPad, Android on a device.
