# Professionalization, pass 3: what is wrong, and what would make it special

**Status, checked 29 December 2026: in progress.** A review of 12 December 2026 with a task list. What has shipped is under
[Shipped since the report](#shipped-since-the-report-16-december); the home page (G1) and most of the vocabulary (F2) then
shipped with the [intuitive app plan](../../archive/plans/tools-and-templates/intuitive-app.md), and D-1 to D-3 on 19 December. **Left:** the rest of C1
(D-4 to D-10), C2 and F1, and Bryan's [D4 and D5](#decisions-for-bryan). It adds to the
[professional tool plan](professional-tool.md), the [professional phone app plan](../phone-apps/professional-phone-app.md) and
[faster loading](../code/performance-next.md), and says so where an item is already in one of those.

**For the orchestrator:** the hand-out list is [Work packages](#work-packages). Each package names its files,
a suggested model and what "done" means. Decisions only Bryan can make are in [Decisions for Bryan](#decisions-for-bryan).

## The short version

The product works and the base is sound: security between page and tool, microphone settings, sound recovery,
search-engine pages and dialogs were all checked and found right. What keeps it from reading as professional is
not one big thing. It is about 170 small ones, and they fall into six groups:

1. **Failures are shown as something else, or not shown.** A failed load says "0 credits", "isn't published any
   more", "That practice page doesn't exist", or leaves an empty page for ever. Ten sign-in buttons swallow
   errors. This is the largest group and the cheapest to fix, with one shared pattern.
2. **A few real data-loss paths.** Importing a tool file can silently replace a tool. A failed settings read can
   overwrite the account's settings. A routine in progress lives only in memory. Recordings and guest progress
   can be removed by Safari after seven days because the site never asks to keep them.
3. **Musical details a musician notices in the first minute.** The tuner writes "A#" for a B♭ clarinet. The
   count-in ignores the chosen click sound. Tap tempo cannot read a tempo under 48 BPM. Play It as Written marks
   a B♭ or E♭ player wrong. Bluetooth headphones make the flash lead the click and bias tap scores.
4. **The phone app has one open blocker and one App Review risk.** The blank Community page on build 34 has no
   proven cause yet; [ranked causes and five checks](#the-blank-community-page-on-build-34) are below. A banner
   offering "$5 of free credits" for paid AI is reachable inside the app.
5. **The first screen sells the wrong thing.** The home page leads with lesson notes and a calendar that are
   hidden Beta pages, and with an AI prompt box. The five tools a musician opens daily are below the fold.
   Rivals win on the daily tool; ours are good and are not the headline.
6. **Pages jump while loading.** Layout shift measures 0.3 on every tool page and 0.8 on Community (good is
   under 0.1). This is the most visible "unfinished" signal on a desktop.

What would make it special is in [the last third](#what-would-make-it-special). In one line: no rival can make a
new tool from a sentence, and no rival logs practice without being asked. Put those two together with honest
measurement (say how accurate the tuner and the timing scores are) and it is a different product, not a
cheaper copy.

## How this was done, and how far to trust it

| Part           | Who             | Method                                                                                                         | Trust                                                                     |
| -------------- | --------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Website code   | Sonnet subagent | Read every route and page; 80 findings                                                                         | Static read. I checked 12 by hand; all 12 were right.                     |
| Phone app code | Sonnet subagent | Read the app shell, Swift plugins, Capacitor's keyboard plugin                                                 | Static read. I re-read the keyboard path and the Community page myself.   |
| Tools and SDK  | Sonnet subagent | Read the daily five and three signature tools closely, 19 others lightly; 57 findings                          | Static read. I checked 8 by hand; all right, one understated (tap tempo). |
| Live site      | Sonnet subagent | Headless, muted, signed out: 22 pages on desktop Chromium, phone WebKit light and dark, 320 px; 73 screenshots | Measured. I looked at the screenshots myself.                             |
| Competitors    | Sonnet subagent | Web research, sourced                                                                                          | Prices and ratings as of 12 December 2026. Reddit was blocked.            |

Marked **(checked)** below: I read the code myself. Everything else is a subagent's static read at
`01113582`; line numbers may have moved by a few lines since. Main has since taken sound fixes round 1 and phone
app M15; M15 already fixed one item (a zero-height keyboard no longer hides the tab bar).

## The blank Community page on build 34

Bryan's report: Community → a tool → ← gives a blank page for 30 s or more; then every tab is blank for a while;
rotating redraws the page but the tab bar is gone until a restart; the status-bar strip is light over the dark
page. Not reproduced in the Simulator.

No single cause is proven. These are the candidates, in order, with what each explains.

| #   | Cause                                                                                                                                                                                                                                                                           | Explains                                                                                                                                         | Evidence                                                                                                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | **The keyboard plugin leaves the web view the wrong size, or `keyboard-open` stays set.** The plugin resizes the native view ("Native" resize). A community tool can focus a text field by script and raise the keyboard without a tap.                                         | Tab bar gone after rotation (strongly); blank pages (a web view with a wrong frame shows empty space); light strip (the host view shows through) | `Keyboard.m:226-228` a show cancels the pending hide; `:309-311` same-height updates ignored; `:337` a frame variable is uninitialised when there is no key window; nothing resets the frame on rotation. `shell.ts:106` the class is removed only on `keyboardWillHide`. `global.css:304-309` hides the tab bar on that class. **(checked)** |
| C2  | **The Community list saturates the page.** Every visit reads up to 200 whole tool documents, then one rating count per tool, re-rendering and de-duplicating each time. Firestore's offline cache in the app uses the multi-tab manager, which a single web view does not need. | Blank for 30 s; other tabs blank "for a while" (they share the one Firestore client)                                                             | `services/community/community.ts:336`, `CommunityPage.tsx:152-160, 183-207`, `services/firebase.ts:82-83`                                                                                                                                                                                                                                               |
| C3  | **iOS killed the web content process and Capacitor reloaded it.** There is no splash during the reload.                                                                                                                                                                         | Blank pages, slow return. Cannot explain the missing tab bar.                                                                                    | `WebViewDelegationHandler.swift:166-167`                                                                                                                                                                                                                                                                                                      |
| C4  | The fixed, blurred tab bar loses its layer.                                                                                                                                                                                                                                     | Tab bar only                                                                                                                                     | Not checkable from code                                                                                                                                                                                                                                                                                                                       |
| C5  | The Community tool page renders an empty `<main>` while its two reads wait, with no time limit.                                                                                                                                                                                 | A blank tool page only                                                                                                                           | `CommunityToolPage.tsx:215` **(checked)**                                                                                                                                                                                                                                                                                                     |
| C6  | The status-bar strip follows the app's theme setting, not the phone's mode.                                                                                                                                                                                                     | The light strip                                                                                                                                  | Separate from the rest                                                                                                                                                                                                                                                                                                                        |

**Five checks that separate them** (one sitting with the phone on a cable; this is a human task, see
[D1](#decisions-for-bryan)):

1. Safari's Web Inspector attached to the app while blank: read `document.documentElement.className` and
   `visualViewport.height`, and see whether JavaScript answers. A stuck class or a short viewport is C1; a frozen
   console is C2; a fresh page with no history is C3.
2. Xcode's view debugger: the web view's frame against the screen. A short or offset frame is C1.
3. Repeat with a Community tool that has no text field, then one that has. Only the second failing is C1.
4. The device log for "WebView process terminated". Present is C3.
5. The app's Theme setting against the phone's mode. A mismatch is C6.

**Harden regardless of the answer** (each is right on its own; together they close C1, C2, C3 and C5):
package [A1](#work-packages).

## Must fix before the next TestFlight build or an App Store submission

| ID  | What                                                                                                                                                            | Where                                                                                              | Fix                                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| M-1 | A banner and the feedback form offer "$5 of free credits (500)" for paid AI inside the app. The app must not sell or promote credits (App Review 3.1.1, 2.3.1). | `app/App.tsx:523`, `app/banners/PromotionBanner.tsx` (no native check, **checked**), `FeedbackPage.tsx:76` | Hide both in the native build.                                            |
| M-2 | The blank Community page.                                                                                                                                       | above                                                                                              | Package A1, then the five checks.                                         |
| M-3 | The app claims `/live/*`, `/lessons/*` and `/calendar` links from the website, then shows a dead end for them.                                                  | `apps/web/public/app-links/apple-app-site-association.json`                                        | Claim only what the app shows, or open those in Safari.                   |
| M-4 | A killed web view reloads silently with no splash, and the reload is not counted.                                                                               | `WebViewDelegationHandler.swift:166-167`                                                           | Show the splash again and count it (a usage counter).                     |
| M-5 | A second tap on Apple sign-in while the first sheet is up.                                                                                                      | `NativeSignInPlugin.swift:41-51`                                                                   | Ignore the second call.                                                   |
| M-6 | Saving a file sends up to 512 MB as one base64 message; the offline tool handler reads files on the main thread and ignores `Range`.                            | `SaveFilePlugin.swift:22`, `CapacitorView.swift:163-183`                                           | Cap far lower or write in chunks; read off the main thread.               |
| M-7 | Every tool visit in the app waits up to 8 s for the live sandbox before falling back to the bundled one, each time.                                             | `sandbox/offline-sandbox.ts:11`, `ToolFrame.tsx:311`                                               | Remember the failure for the session; offline, go straight to the bundle. |

## Bugs

File paths are under `apps/web/src/` unless they start with `templates/` or `packages/`.

### Failures shown as something else (one pattern, one package)

| ID   | Where                                                                   | What the person sees                                                                                           |
| ---- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| E-1  | `app/credits/Credits.tsx:159,287,413` **(checked)**                             | A failed credits load shows "0 credits" and "Buying credits isn't open yet".                                   |
| E-2  | `community/CommunityToolPage.tsx:123,223`                               | A load error says the tool "isn't published any more".                                                         |
| E-3  | `library/templates/useTemplate.ts:23-25`, `PracticePage.tsx:110,117`              | A network failure says "That practice page doesn't exist".                                                     |
| E-4  | `library/LibraryPage.tsx:89`, `tool/ToolPage.tsx:103-116` **(checked)** | A failed read leaves "Loading your tools…" for ever.                                                           |
| E-5  | eleven pages                                                            | An empty `<main>` is the loading state.                                                                        |
| E-6  | ten sign-in buttons                                                     | Errors swallowed with `.catch(() => {})`; the button does nothing.                                             |
| E-7  | sign-out                                                                | A failure is silent.                                                                                           |
| E-8  | `services/ai/builds/generation.ts:263-270`                                        | A failed free-AI status is treated as "no free builds left".                                                   |
| E-9  | `app/services.tsx:324-326` **(checked)**                                | Services not ready after 4 s renders nothing; signed in and offline shows only "Connecting to cloud storage…". |
| E-10 | `sandbox/controller.ts:300-303` **(checked)**                           | A tool that fails to start says "Is it running (npm run dev)?" to a musician.                                  |
| E-11 | `sandbox/ToolFrame.tsx:617-626`                                         | A tool that throws and half-draws shows no message and no "Restart tool"; only a hung tool gets one.           |
| E-12 | `packages/sdk/src/sound/samples.ts:136`, `sound.ts:442`                       | A sample that fails to load plays a synth stand-in for ever, with no cue.                                      |
| E-13 | `sandbox/input.ts:380-384`                                              | iPhone and iPad users are told "Try Chrome or Edge" for MIDI; every browser there is WebKit.                   |
| E-14 | `community/PublishPanel.tsx:181-196`                                    | Unpublish can stay "busy" after a failure.                                                                     |
| E-15 | delete, restore, finish routine, add to library                         | No error path or busy state.                                                                                   |

The fix is one small shared piece: a load has three states (loading with a sketch, failed with the reason and
Retry, loaded), and an action has a busy state and a visible failure. The website audit found five different
"Not found" pages; they become one.

### Website

| ID   | Where                                                                           | What                                                                                                                                     |
| ---- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| W-1  | `app/settings/SettingsPage.tsx` **(fixed, live `8b8d470d`)**                            | The default-tempo box used to clamp on every keystroke, so typing "120" gave 300. It now keeps each digit and clamps when the field is left. The routine minutes box does the same. |
| W-2  | `firebase.json` **(checked; live site answers 404)**                            | `/tools` has no hosting rewrite: a reload or a shared link returns HTTP 404.                                                             |
| W-3  | `PricingPage` vs billing                                                        | "Prices include sales tax" against "Plus applicable tax".                                                                                |
| W-4  | `library/LibraryPage.tsx:276,280,330`, `HomeIntro.tsx:21`, `PricingPage.tsx:46` | Home and Pricing promise the calendar and lesson notes, which are hidden Beta pages.                                                     |
| W-5  | `app/account/SignInNudge.tsx:28-30` **(checked)**                                       | The sign-in nudge is retired before sign-in succeeds.                                                                                    |
| W-6  | `tool/ToolPage.tsx:48`                                                          | Every saved tool's tab is titled "Tool \| Practice Lab".                                                                                 |
| W-7  | Stripe return                                                                   | Back from Stripe leaves Buy disabled (no `pageshow` handler).                                                                            |
| W-8  | `calendar/Menu.tsx:57,68`, `app/account/Account.tsx:60,73`                              | `role="menu"` without arrow-key behaviour.                                                                                               |
| W-9  | `app/App.tsx:371-379`                                                           | No focus move or announcement on a route change.                                                                                         |
| W-10 | Templates page                                                                  | Search text and the URL drift apart; the "Templates" crumb is plain text.                                                                |
| W-11 | `firebase.json`                                                                 | Stale `/repertoire` rewrites.                                                                                                            |
| W-12 | billing                                                                         | Heading levels skip h1 to h3; a rating radio loses focus; a hover tip does not close on Escape; the phone drawer's focus is not trapped. |

### Tools and SDK

| ID   | Where                                                                                               | What                                                                                                                                                                                                                                    |
| ---- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-1  | `packages/sdk/src/theory/tuning.ts:53-65,160` **(checked)**                                                | Note names are sharps only, written with "#". A B♭ instrument reads "A#"; the Drone's orb says B♭ and its table says A#.                                                                                                                |
| T-2  | `packages/sdk/src/timing/clock.ts:397` **(checked)**                                                       | Count-in clicks ignore the chosen click sound.                                                                                                                                                                                          |
| T-3  | `packages/sdk/src/ui/elements/controls/tempo.ts:143-152` **(checked)**                                       | Tap tempo keeps taps from the last 2.5 s and needs three, so nothing under 48 BPM registers. No outlier rejection; whole numbers only.                                                                                                  |
| T-4  | `templates/chord-play-along.html:1360-1363`, `templates/chromatic-tuner.html:489-492` **(checked)** | A save on every slider or tempo step. The page allows 10 requests a second, so holding + or dragging hits "Too many requests", uncaught, and the last value may not be saved.                                                           |
| T-5  | `templates/chromatic-tuner.html:419-421, 453-454` **(checked)**                                     | "Breaks the hold forgives" covers silence only; one stray reading ends the hold. "Best" accepts a 0.1 s blip.                                                                                                                           |
| T-6  | `templates/chromatic-tuner.html:494`                                                                | The tuner downloads 0.96 MB of strings samples on open, for a button most people never press. Measured on the live site: the tuner page is 0.97 MB.                                                                                     |
| T-7  | `templates/standard-metronome.html:540-542`                                                         | The bar counter is never reset, so the result mixes runs at different tempos.                                                                                                                                                           |
| T-8  | `templates/chord-play-along.html:1072-1085`, `clock.ts:441-447`                                     | Clicking a bar or editing the loop mid-song restarts from the count-in. Count-in is fixed at one bar.                                                                                                                                   |
| T-9  | `templates/intonation-drone.html:613-614`                                                           | "Move through the keys" and the long-tone timer stop in a hidden tab or with the phone locked; the drone plays on.                                                                                                                      |
| T-10 | `templates/staff-writer.html:1149-1151`, `templates/note-reader.html:2274-2275`                     | The last wrong answer of a challenge is replaced by the result before it can be read.                                                                                                                                                   |
| T-11 | `templates/sight-reading-listen.html`                                                               | No transposing-instrument setting: a B♭ or E♭ player is marked against concert pitch.                                                                                                                                                   |
| T-12 | `clock.ts:184-186, 562-568`                                                                         | Visuals are not delayed by the output latency, and tap scoring uses a latency Safari does not report. With Bluetooth headphones the flash leads the click and taps score 100 to 250 ms off. The Timing Trainer has no "Measure" button. |
| T-13 | `packages/sdk/src/input/analysis.ts:253-262`                                                        | MIDI keeps note on and off only: no sustain pedal, no "all notes off" (a held note can stick).                                                                                                                                          |
| T-14 | `templates/spaced-repetition-quiz.html:434`                                                         | The save waits 1.5 s; closing the tab loses the last answers.                                                                                                                                                                           |
| T-15 | `templates/transcribe-helper.html:46-51`                                                            | Notes for all but the newest 25 recordings are dropped silently.                                                                                                                                                                        |
| T-16 | Tuner screen with the mic blocked (screenshot)                                                      | The blocked message shows twice (in the tool and as a toast), and the tool appends "· 0.0 s in tune" to it.                                                                                                                             |
| T-17 | 320 px wide                                                                                         | Tab Riff Trainer overflows by 14 px, Looper by 1 px (measured).                                                                                                                                                                         |

Musical gaps a rival's user would name, not bugs: no 2/2 or 7/4 in the metronome; no tempo names; no reference
presets (442, 415) or strobe view in the tuner, and its temperaments exist in code but are not offered; no
"transpose this chart for B♭" in Chord Play-Along and only a drum volume; no capo or tuning editor in Tab Riff;
no nudge or zoom in Transcribe; Timing Trainer stops at 40 BPM and has no compound meter.

## Data that can be lost

| ID   | Where                                       | What                                                                                                                                                       | Fix                                                                                     |
| ---- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| D-1  | `library/export/files.ts:118-133` **(checked)**    | Importing a tool file whose id matches an existing tool silently replaces it.                                                                              | Ask: replace or keep both. **Done 19 Dec** ([log](../../log/website/2026-12-19-recovery.md)).      |
| D-2  | `app/settings/settings.tsx:54-55` **(checked)**      | A failed cloud settings read can be followed by writing this device's settings over the account's.                                                         | Never write after a failed read. **Done 19 Dec** (`app/settings/settings-sync.ts`).              |
| D-3  | `practice/PlayRoutinePage.tsx:100-113`      | A routine in progress is only in memory; a reload loses it. A failed recap save has no catch.                                                              | Save progress as it goes. **Done 19 Dec** (`services/practice/routines/routine-progress.ts`).             |
| D-4  | nowhere                                     | No "you have unsaved work" guard on leaving, and routine edits wait 600 ms without a flush on page hide.                                                   | `pagehide` flush; a leave guard on the editor.                                          |
| D-5  | nowhere (`storage.persist` is never called) | Safari removes script-written storage after seven days without a visit for sites not on the Home Screen. Recorded takes and a guest's progress can vanish. | Ask for persistent storage when a take or first progress is saved; say so when refused. |
| D-6  | `services/tools/progress.ts:27-29`                | A full or blocked store makes a save throw; most tools do not catch it.                                                                                    | Catch in the SDK; tell the person once.                                                 |
| D-7  | `app/ai/ai.tsx:233`                            | A person's own OpenRouter key stays on the device after sign-out.                                                                                          | Clear on sign-out, or say it stays.                                                     |
| D-8  | Library page only                           | A guest's data moves to the account only when the Library page is opened after sign-in.                                                                    | Move on sign-in.                                                                        |
| D-9  | `app/frame/Sidebar.tsx:62` **(checked)**          | An unguarded storage read outside the error boundary: private mode can blank the sidebar.                                                                  | Guard it.                                                                               |
| D-10 | review delete, key removal                  | Destructive clicks with no confirm; elsewhere delete asks twice.                                                                                           | One confirm, everywhere.                                                                |

## Friction and look

From the screenshots (my own reading) and the audits.

**First impression**

- **The home page sells the wrong thing.** The headline is "From lesson notes to a daily routine", over a row
  reading "Lesson → Tools → Routine → Calendar". Lessons and Calendar are Beta and hidden. Below it is an AI
  prompt box, a disabled "Build tool" button and an empty "Your tools" card. The metronome and tuner, the tools
  that bring a musician back daily, are a scroll away. The [professional tool plan](professional-tool.md) item
  2.6 (essentials first) is the fix; this pass adds: make the headline true today.
- **Pages jump while loading (measured, desktop).** Layout shift: Community 0.80, Tab Riff page 0.49, Pricing
  0.43, Guides 0.36, every tool page 0.29 to 0.33. Good is under 0.1. Causes to look at: the tool frame growing
  to its content, pages that render an empty `<main>` first, late fonts.
- **On a desktop the tool is small in a large white box.** The tuner's needle is about 290 px wide on a 1440 px
  screen. Nothing reads from across a room. Plan item 2.7 (large display) covers it; the tuner and metronome
  should go first.
- **A tool page spends the first 210 px on the title, a description, two buttons and "How to practice"** before
  the tool. On a laptop the Start button of a tall tool is near the fold.
- **Template cards cut their description at two lines with "…"**, and the thumbnails are dark screenshots too
  small to read. The Metronome row holds two cards and a wide gap.
- **Community looks empty.** Fifteen tools, most by one author, "No ratings yet", cards of uneven height (one
  has no picture), and in dark mode the pictures are bright white tiles. Eleven picture links have no accessible
  name. Until there is more, lead with the best six and hide counts.
- **Settings opens on "Beta features".** A new person meets unfinished pages first. Move it last.
- **The `/new` page is a large empty white box** with one line of small grey text in the middle.

**Consistency**

- Names: "Practice Lab" and "Practice Lab Music"; titles joined by " | " on some pages and " · " on others.
- Verbs to start a tool: Play, Start, Start listening, Start drone, Start the take, Start session, Record. The
  Drone says "Press play" beside a button that reads "Start drone". (Vocabulary is plan item 2.3; the table of
  29 tools and their verbs from this pass should feed it.)
- "Tap the beat (Space)" on phones, in four tools. (Known; still there.)
- Full screen is named three ways. Contact is named three ways, and billing sends people to a form that posts
  publicly on GitHub.
- UK spellings (practise, licence, cancelled) in a US-priced product; a model's name ("Claude Opus 5.5 at medium
  effort") in billing copy; developer wording in a sign-in error.
- Dates and numbers use a fixed locale; weeks always start on Monday; zip file names use the UTC date.

**Touch and reading**

- Phone targets under 44 px (measured): 46 of 61 on About, 31 of 53 on Settings (22 px checkboxes), 30 of 38 on
  Guides, 24 of 73 on Community. The "?" help button is 26 px on every page; "Sign in" in the header is 20 px tall.
- Form-field borders are 1.40:1 in light and 1.70:1 in dark (3:1 is the bar). All text pairs pass.
- Text under 12 px in six tools (11 px labels; 10.4 px fret numbers in Tab Riff).
- The tuner's reading has no live region, so a screen reader gets nothing; the metronome announces every bar.
- No support for high-contrast or forced-colours modes; the metronome flash ignores "reduce motion".

**Flow**

- Pricing is linked only from About. The footer omits Templates, Community and Pricing.
- The prompt box submits three ways. Settings shows its "Saved" status at the bottom of a long page.
- The calendar's month view needs 720 px. The app uses the browser's own `prompt` and `alert` in places.
- The first click after any deploy is a full page reload.
- The video tool is the only daily tool with no Start button; the page waits for a pasted link.

## Speed

Already tracked in [performance next](../code/performance-next.md): the home page's script is 358 KiB against a 300
budget, and time to ready on a slowed phone is 5.5 s against 2.5 s. New from this pass:

| ID  | What                                                                                                                                                                      | Where                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| S-1 | Chord Play-Along makes 186 requests and loads 1.9 MB (desktop) to 4.7 MB (phone, cold) before it can play right. Play can start on synth stand-ins with no "loading" cue. | One file per sample note; pack each instrument into one file, or load the notes the chart needs first.  |
| S-2 | The tuner's 0.96 MB (T-6).                                                                                                                                                | Load on first press of "Play A4".                                                                       |
| S-3 | About (1.7 MB, 77 requests) and Guides (1.3 MB) are heavy for text pages.                                                                                                 | The embedded tool on About; pictures. Load on scroll.                                                   |
| S-4 | Community reads 200 whole tool documents and one rating count each (C2).                                                                                                  | A small card document, pages of 24, a stored rating summary.                                            |
| S-5 | Sounds are cached for 7 days and there is no service worker, so the website has no offline mode and re-checks samples weekly.                                             | Long-lived, versioned sound URLs; a service worker later (it also makes the site installable properly). |
| S-6 | Tool pages try to start sound before any tap: 2 to 10 browser warnings a page.                                                                                            | Create the audio context on the first press.                                                            |
| S-7 | Three failed cross-window messages on every tool page, to the dev project and to localhost.                                                                               | Post only to the origin the page is on.                                                                 |
| S-8 | The sandbox's `run.html` answers with a redirect to `/run`: one extra round trip per tool.                                                                                | Link to `/run`.                                                                                         |
| S-9 | Several Firestore reads are one-per-item on list pages.                                                                                                                   | Batch.                                                                                                  |

The tool's main button is ready 0.5 to 0.9 s after the page opens on a fast connection, which is good.

### E2 results (16 December; merged `5d5bfe07`, live)

Measured with `scripts/sounds/samples/measure-sound-load.ts`: production builds served locally with Brotli, headless muted
Chromium, a cold browser per run, two runs each. "Phone" is a Pixel 7 size on Lighthouse's Slow 4G with a 4x
slower processor. "Ready to play right" means the piano, bass and drums the first pass of the chart plays are
all sampled (`lab.sound.isLoaded`), counting the requests finished by then. Totals include the page itself,
about 860 KiB of script and styles, so "under 1 MB" is met by the sound bytes, not the page total.

| Measure                                                         | Before                                                 | After                                                                |
| --------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------- |
| Chord Play-Along, computer, ready to play right                 | 178 requests, 4452 KiB (sounds 123 requests, 3498 KiB) | 100 to 104 requests, 1.9 MB (sounds 49 to 51, 932 to 992 KiB)        |
| Chord Play-Along, phone, time from the press to ready           | about 11.7 s                                           | 4.4 to 6.5 s                                                         |
| Chord Play-Along, phone, ready to play right                    | 129 to 131 requests, 3190 KiB (sounds 66, 2236 KiB)    | 94 to 114 requests, 1.6 to 2.0 MB (sounds 33 to 53, 625 to 1037 KiB) |
| Chord Play-Along, everything settled                            | 182 to 190 requests, 4452 KiB (sounds 123, 3498 KiB)   | 144 to 150 requests, 2.8 to 3.1 MB (sounds 79 to 91, 1.9 to 2.1 MB)  |
| Tuner, opened, no press                                         | 80 requests, 1889 KiB (sounds 22, 949 KiB)             | 58 requests, 943 KiB (sounds 0)                                      |
| Tuner, after Play A4                                            | 112 requests, 3580 KiB (sounds 52, 2639 KiB)           | 60 to 62 requests, 991 KiB (sounds 2, 48 KiB)                        |
| Browser warnings before any press: Metronome, Play-Along, Tuner | 0, 2 to 10, 2                                          | 0, 0, 0                                                              |

What changed:

- **S-1.** The band works out, from the chart, which notes its first pass plays (a dry run of its arranger)
  and loads those sample notes and drums first. The rest of the registers, the fills' drums and the velocity
  layers follow in the background. Play waits for those first sounds, up to 8 s, with a spinning "Loading
  sounds…" on the play button. Nothing plays on synth stand-ins any more. Not packing: loading by priority
  met the target without new build steps. Packing could still cut the background requests.
- **S-2.** The tuner loads only the two string samples its reference note needs, on the first press of Play
  A4 (version 6).
- **S-5.** Sound addresses carry a version per folder (`?v=<hash of the folder>`) and are cached for a year.
  The old addresses still work.
- **S-6.** No audio context until the first press. The SDK starts Tone on a silent offline stand-in and makes
  the real context in the press.
- **S-7.** The sandbox posts to its parent's own origin (from `location.ancestorOrigins`); before the first
  host message, it falls back to the allowed list only where that origin is unknown.
- **S-8.** The app links to `/run`. The offline sandboxes and local tests keep `run.html`.
- **S-9.** Your tools reads which tools you published with one query instead of one read per card. Moderation
  reuses the 200 entries it has just read. Community was left to A1.

## Security and upkeep

- **No enforced content security policy on the website**, only report-only (phone plan W3). New: turning it on
  as written would block Google Analytics on Safari (`analytics.google.com` and `stats.g.doubleclick.net` are
  not in `connect-src`). Fix the list first.
- **Google Analytics starts with no consent step** (`app/services.tsx:163`). A legal question for Bryan
  ([D4](#decisions-for-bryan)).
- **Feedback is posted publicly on GitHub**; the notice is small and under the Send button.
- HSTS on the website lacks `includeSubDomains`; the sandbox origin sends no HSTS.
- `npm audit` (production): 0 known issues. A major version behind: `marked` 13 (latest 18), `ag-grid` 36 (37).
- Android: no native sign-in, file save, audio or keyboard plugins, no app links, backups allowed. It is a
  separate project, not a port.

## What rivals do

Full notes were sourced on 12 December 2026; the points that matter:

| Rival                                           | What makes people stay                                                                                          | What people complain about                                               |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Soundbrenner (metronome, 4.7 from about 49,000) | The metronome **is** the practice log: it counts minutes while it clicks, with weekly goals and widgets.        | Subscriptions for small features.                                        |
| Andante (practice journal, one developer, 4.9)  | Free core, nothing important paywalled, iCloud, Shortcuts, widgets.                                             | Little.                                                                  |
| Modacity                                        | Deliberate-practice timer and recording.                                                                        | The log is paywalled; rating pop-ups; a timer that starts by itself.     |
| Sight Reading Factory                           | A **fresh exercise for each student and each retry**; due dates; auto-marking with lenient, moderate or strict. | Dry sound.                                                               |
| iReal Pro ($21.99 once)                         | The chart library and its forums; transpose anything.                                                           | Few, stiff styles.                                                       |
| Strum Machine                                   | Recorded real instruments; "auto speed-up"; a trial with no card; prorated refunds.                             | A subscription.                                                          |
| Soundslice                                      | Speed training and seamless loops tied to notation.                                                             | Price for teachers.                                                      |
| Transcribe!                                     | Foot-pedal control; sells "100% free from AI".                                                                  | Dated look.                                                              |
| TonalEnergy, Peterson                           | A tuner trusted for steadiness, right octave and a strobe view.                                                 | None that matter.                                                        |
| Flowkey, Simply Piano, Yousician                | Polish.                                                                                                         | **Billing**: hard-to-cancel trials are the top complaint in every store. |

Ten things every credible practice app has, and where we stand: tap tempo (yes, weak below 48), saved presets
(planned 3.1), sound with the screen locked (planned 3.5 and M12), a practice log (planned 3.3), widgets or
shortcuts (M13 done; widgets no), a tuner that holds steady (yes), transposing instruments (tuner yes, elsewhere
no), a what's-new note after an update (no), a rating prompt at a good moment (no), offline use (app yes,
website no).

**Open-source code we may use** (licence checked where marked in the research; re-check before bundling): MIT,
BSD and Apache are fine. `signalsmith-stretch` (MIT) would replace Transcribe's warbling pitch shifter with a
proper time-stretch. `alphaTab` (MPL, credit required) reads Guitar Pro files. Not usable: anything GPL or AGPL
in the bundle; Ableton Link needs a paid licence.

## What would make it special

Rivals are each one tool done well. We have 29 tools, a builder and an account. The plan so far makes each tool
as good as its rival. That is necessary and will not be noticed. These seven are what a musician would tell
another musician about. Ranked by value for effort.

1. **Practice that logs itself.** (The log on the Library: declined by Bryan, 29 December 2026.) Every tool already knows when it is playing or listening. Count that time per
   tool and per day, with no timer to start, and show "this week: 2 h 10, metronome 40 min, tuner 15 min". This is
   Soundbrenner's hook across 29 tools instead of one. Never paywall it (Modacity's mistake). It also makes plan
   items 3.2 to 3.6 (Continue, log, share week, streaks) fall out of one data source. Streaks should forgive a
   missed day; the research on this is clear.
2. **Say how accurate we are.** A public page: the tuner's error in cents across the range, the timing score's
   error in milliseconds by device and by wired, speaker and Bluetooth, measured on the listening bench that
   already exists. In the tools: "Bluetooth headphones add about 180 ms; measure once" with a ten-second
   calibration, and a strictness choice (lenient, moderate, strict) wherever the mic judges. Nobody in this
   market publishes numbers. It turns T-12 from a weakness into the reason to trust us.
3. **A teacher sets a goal, each student gets a different exercise.** Sight Reading Factory's best idea, and the
   AI builder can do it for any drill, not only sight reading: one assignment link, a fresh instance per student
   and per retry, a due date, a completion note to the teacher. Start small: "Link with settings" already
   exists; add a seed and a result that comes back.
4. **The builder asks what "good" looks like, then tests itself.** Google's September 2026 "Learning
   Interactives" research has the teacher approve objectives before anything is generated, and the result checks
   itself against them. For us: before a build, two or three plain goals the person confirms ("counts clean
   changes per minute", "works on a phone"), and after it, the tool is run against them. Fewer wasted builds,
   which is also the cost problem.
5. **Hands stay on the instrument.** Headset and lock-screen buttons (Media Session), a foot pedal that sends
   keys, and one shared set of keys with a "?" overlay that lists them. Transcribe!'s users pay for pedal
   control alone. Media Session is small and makes plan 3.5 visibly better.
6. **Speed-up everywhere, one way.** "Three clean reps, then 5 BPM faster" exists in five tools in five forms.
   One shared control, the same words, in every tool with a tempo. Strum Machine and Soundslice both lead with
   this.
7. **Billing people can trust.** The largest complaint against the big apps is billing. We already have no
   subscription and a free core. Say it on the home page in one line, show the price of a build before it runs
   (done), and add "unused credits refunded on request". This costs almost nothing and is a real difference.

Deliberately not on the list: more templates (29 is enough; depth beats count), an AI chat tutor, social
feeds, Android (until iOS is in the store).

## Work packages

Ordered. Models: **Sonnet** for mechanical, pattern-following work (its output gets the moved-code check, an
Opus review and the full suite before deploy, per the standing rule); **Opus** where a wrong choice is costly
(audio timing, native code, data paths). One writer per set of files. Each package is one branch and one review.

## Shipped since the report (16 December)

Checked against `main`. A package not in this list is still open.

| Package | Where it stands |
| --- | --- |
| A1 | Merged `38b1baa1`, live in `079cd60c`. The signed-in phone check is [community-a1.md](../../archive/plans/website/community-a1.md). |
| A2 | Merged `c6f25429`. Written up in [app review risks](../phone-apps/app-review-risks.md). |
| B1 | Live in app `edbdceb4` (17 December): `app/load.tsx`, `app/interaction/action.tsx`, `app/load-state.ts` on every page that reads; tests in `tests/e2e/tool-page/b1-load-fail.spec.ts`. [Log](../../log/tools/2026-12-17-b1-load-fail.md). |
| B2 | Merged `ad5d2921`, live. |
| C1 | The save path shipped (`f2e98f7b`: coalesced `lab.save`, persistent storage, a full store said once). The rest of the package is open. |
| D1 | The SDK half shipped with [template quality](../../archive/plans/tools-and-templates/template-quality.md) (`49855030`, live `bfd14b52`): sharps and flats, the count-in click, tap tempo, sustain. |
| D2 | Merged `d7e16916`. Bryan's check is [C19](../../human-tasks.md#c19). |
| D3 | Eleven tools shipped with template quality. 320 px overflow is still open (that plan's Left for later). |
| E1 | Merged `1f2b7378`. Every swept page is under 0.1 in Chromium. |
| E2 | Merged `5d5bfe07` and live. The measurements are under [E2 results](#e2-results-16-december-merged-5d5bfe07-live). |
| F1 | Field borders, 12 px stat labels and forced colours shipped with template quality. The rest of the package is open. |
| H2 | Live at `bb250fd6`. |
| I1 | Live 17 December (app `edbdceb4`, sandbox `e4232a1e`): HSTS a year with includeSubDomains, GA hosts in the CSP, the live report-only sweep clean. Enforcing the CSP is the phone plan's W3. [Log](../../log/ways-of-working/2026-12-17-i1-security.md). |

| #   | Package                                             | Findings                                 | Files                                                                                                                                                                                              | Model                                                  | Done when                                                                                                                                                                                                                                                                                               |
| --- | --------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | **App: harden the Community path and the keyboard** | C1, C2, C3, C5, M-4                      | `native/shell.ts`, `community/CommunityToolPage.tsx`, `community/CommunityPage.tsx`, `services/community/community.ts`, `services/firebase.ts`, iOS `CapacitorView.swift`                                    | Opus                                                   | `keyboard-open` also clears on `keyboardDidHide`, app resume and rotation; the Community tool page has the app tool layout, a sketch and a 10 s limit with Retry; the list pages by 24 from card data; a process kill shows the splash and is counted; the app uses a single-tab cache. Tests for each. |
| A2  | **App: review blockers**                            | M-1, M-3, M-5, M-6, M-7                  | `app/banners/PromotionBanner.tsx`, `FeedbackPage.tsx`, app-links file, `NativeSignInPlugin.swift`, `SaveFilePlugin.swift`, `sandbox/offline-sandbox.ts`                                                    | Opus (Swift), Sonnet (web)                             | Each row's fix, with a test; [app review risks](../phone-apps/app-review-risks.md) updated.                                                                                                                                                                                                                           |
| B1  | **One way to load, fail and act**                   | E-1 to E-9, E-14, E-15, W-7              | a new shared hook and component in `app/`, then each page                                                                                                                                          | Sonnet, Opus review                                    | No page renders an empty `<main>`; every failed load says why and offers Retry; every sign-in failure is shown; one Not-found page. A test per page with the read forced to fail.                                                                                                                       |
| B2  | **Tool failures a musician can read**               | E-10 to E-13, T-16                       | `sandbox/controller.ts`, `sandbox/ToolFrame.tsx`, `sandbox/input.ts`, `packages/sdk/src/sound/samples.ts`, `sound.ts`                                                                                    | Sonnet                                                 | Plain wording; a throwing tool shows "Restart tool"; a failed sample says so once; the mic-blocked message shows once.                                                                                                                                                                                  |
| C1  | **Data safety**                                     | D-1 to D-10, T-4, T-14, T-15             | `library/export/files.ts`, `app/settings/settings.tsx`, `practice/PlayRoutinePage.tsx`, `services/tools/progress.ts`, `app/frame/Sidebar.tsx`, `packages/sdk/src/index.ts` (debounced, caught `lab.save`), the three templates | Opus                                                   | Each row's fix with a test. `lab.save` coalesces calls and never rejects unseen.                                                                                                                                                                                                                        |
| C2  | **Small website bugs**                              | W-1 to W-6, W-8 to W-12                  | as listed                                                                                                                                                                                          | Sonnet                                                 | Each fixed with a test; `/tools` answers 200 on a preview channel.                                                                                                                                                                                                                                      |
| D1  | **Musical correctness in the SDK**                  | T-1, T-2, T-3, T-13                      | `packages/sdk/src/theory/tuning.ts`, `clock.ts`, `ui/elements/controls/tempo.ts`, `input/analysis.ts`                                                                                                              | Opus                                                   | Names follow the key or instrument (flats for flat keys and B♭/E♭ instruments), with ♯ and ♭ signs; the count-in uses the tool's click; tap tempo reads 20 BPM, drops an outlier, shows from the second tap; sustain and all-notes-off handled. SDK tests; templates rebuilt.                           |
| D2  | **Latency: measure once, use everywhere**           | T-12, special 2                          | `clock.ts`, `sandbox/calibration.ts`, `MicTiming.tsx`, Timing Trainer, Trade Fours, Rhythm Reading                                                                                                 | Opus                                                   | One stored output offset per output device; visuals and tap scoring use it; a "Measure" button in every tool that scores taps; a notice when the output device changes. Checked on the listening bench.                                                                                                 |
| D3  | **Tool fixes**                                      | T-5 to T-11, T-17, the musical gaps list | one template each                                                                                                                                                                                  | Sonnet, one tool per session                           | Each fixed; the tool's own tests pass; 320 px has no overflow.                                                                                                                                                                                                                                          |
| E1  | **Layout shift under 0.1**                          | Friction: pages jump                     | `sandbox/ToolFrame.tsx` (reserve the frame's last known height per tool), page sketches, font loading                                                                                              | Opus                                                   | Chromium layout shift under 0.1 on all 22 swept pages; a test that fails above it.                                                                                                                                                                                                                      |
| E2  | **Speed**                                           | S-1 to S-9                               | sample packing script, the two templates, `apps/sandbox/headers.mjs`, About and Guides pages                                                                                                       | Sonnet; S-1 Opus                                       | Chord Play-Along ready to play right in under 1 MB; no console warnings on a tool page.                                                                                                                                                                                                                 |
| F1  | **Touch, contrast, reading**                        | Touch and reading list                   | `global.css`, SDK `styles.ts`, six templates                                                                                                                                                       | Sonnet                                                 | No target under 44 px on a phone on the swept pages; field borders at 3:1; no text under 12 px; the tuner has a polite live reading; forced-colours and reduce-motion handled. Add `axe-core` to the test tools so plan item 2.8 can run.                                                               |
| F2  | **One name, one vocabulary, one spelling**          | Consistency list                         | copy across `apps/web/src` and templates                                                                                                                                                           | Sonnet                                                 | After Bryan answers D5 and D6. A test that fails on the retired words.                                                                                                                                                                                                                                  |
| G1  | **Home and first screen**                           | First impression list                    | `library/LibraryPage.tsx`, `HomeIntro.tsx`, Templates and Community cards, Settings order                                                                                                          | Opus, as a proposal on its own branch for Bryan to see | After D2. Joins plan item 2.6; do not start both.                                                                                                                                                                                                                                                       |
| H1  | **Declined by Bryan, 29 December 2026.** **Practice that logs itself**                       | Special 1                                | builds on the usage counters (task 0.8) and `practice-time`                                                                                                                                        | Opus, plan first                                       | A plan Bryan approves, then plan items 3.2 to 3.6 read from it.                                                                                                                                                                                                                                         |
| H2  | **Hands-free**                                      | Special 5                                | SDK `ui/keys.ts`, a Media Session module, a "?" overlay                                                                                                                                            | Sonnet                                                 | Play and Stop from a headset and the lock screen on the daily five; the overlay lists every key.                                                                                                                                                                                                        |
| I1  | **Security upkeep**                                 | Security list                            | hosting headers, CSP list                                                                                                                                                                          | Sonnet                                                 | GA hosts added; HSTS complete; CSP ready to enforce (phone plan W3 then proceeds).                                                                                                                                                                                                                      |

Suggested order: A1 and A2 (they gate the next TestFlight build), then B1, C1 and D1 side by side (no shared
files), then C2, B2, E1, D2, then the rest. G1, H1 and F2 wait for Bryan's answers.

Already owned elsewhere, do not start twice: tuner finish and sound (plan 1.1, 1.2), frame wave and vocabulary
(2.1 to 2.3), essentials-first home (2.6), large display (2.7), accessibility test (2.8), setups and log (3.1 to
3.6), lock-screen sound (M12), app errors (M14), prettier (W1), CSP enforce (W3).

## Decisions for Bryan

- **D1. A sitting with the phone on a cable** for the [five checks](#the-blank-community-page-on-build-34).
  About 20 minutes. Without it A1 is hardening on a best guess.
- **D2. What the home page says.** Lead with the daily tools and "build your own" second, or keep the lesson
  story and take Lessons and Calendar out of Beta. Today it promises what is hidden.
- **D3. The credits promotion inside the app.** I recommend hiding it there (M-1). Confirm.
- **D4. Analytics consent.** Google Analytics starts without asking. Whether that is acceptable for visitors
  from the EU and UK is a legal call. Options: a consent step, or Cloudflare's cookieless analytics only.
- **D5. Spelling and name.** US or UK spelling throughout; "Practice Lab" or "Practice Lab Music" as the one
  name; one title separator.
- **D6. Note names.** Default to flats for flat keys and for B♭ and E♭ instruments, with a "sharps / flats / by
  key" setting. I recommend by key.
- **D7. Feedback in public.** Keep posting feedback to public GitHub issues with a clear notice above the box,
  or make it private. Billing questions should never go there.
- **D8. Which of the seven "special" items to fund first.** I recommend 1 (self-logging practice), then 2
  (published accuracy), then 5 (hands-free). 3 and 4 are larger and want their own plans.

## Not checked

- **Nothing was run on a real iPhone or iPad.** Every phone-app finding is from code. The blank page is undiagnosed.
- The three code audits were reads, not runs. Platform behaviour (Safari's seven-day storage rule, no output
  latency in WebKit, timers in a hidden tab) is from knowledge, not a test here.
- Read lightly only: Looper's overdub and undo logic, Play It as Written's matching, Tab Riff's editor, Staff
  Reader, Fretboard Shapes, Ear Trainer and eleven smaller tools.
- Not audited: the Worker, admin pages, live lessons, the signed-in flows on the live site (the sweep was
  signed out and submitted nothing), payments end to end.
- The sweep ran on a fast Mac and connection in one browser session per pass; byte counts are not cold loads.
  WebKit reported layout shift as 0, which likely means "not measured". No automated accessibility scan
  (`axe-core` is not installed). Firefox and Android were not used. Timing Trainer and Play It as Written were
  not opened on the live site.
- Competitors: Reddit was blocked; about 25 named apps were not researched (among them Time Guru, Tunable,
  GuitarTuna, Amazing Slow Downer, forScore, Songsterr, Noteflight Learn, MusicFirst, uTheory); some licences are
  unverified.
- The subagents' full notes (file and line for all 170 findings, the measurements, the sourced research) are kept
  in [the archive](../../archive/professionalization-pass-3-evidence/README.md). The 73 screenshots were not kept.
