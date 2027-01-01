> Archived 11 December 2026 from `docs/plans/`. The Capacitor decision was made and the iPhone app is on TestFlight. How the app works now is docs/plans/capacitor-app.md. Not a task list.

# Practice Lab Music mobile apps: plan

A plan for putting Practice Lab Music on the App Store and Google Play: what to build, whether the stores
will accept it, how the app and the website share accounts, tools, AI and credits, and how to get people to
install and keep it. Written on 3 December as the platform comparison. The iOS and Android projects are now in `apps/mobile`. See [current iOS submission tasks](../../../human-tasks.md#a24).

Store rules, quotes and sources are in [the research notes](mobile-app-research.md). Rules change often;
re-check anything marked _verify_ before acting on it.

> **6 December 2026: the build plan is [Capacitor app](../../../plans/phone-apps/capacitor-app.md).** It settles decision 1 (Capacitor,
> bundled) and follows Bryan's scope of the same day: **no AI in the app**; Library, Community and Templates,
> with Calendar, Lessons, YouTube library and Live lessons behind Settings → Beta features. Where the two
> differ, the newer plan wins (AI builder, purchases, the spike list, accounts).

## Contents

1. [The short version](#the-short-version)
2. [What a store app must add to the website](#what-a-store-app-must-add-to-the-website)
3. [How to build it: Capacitor or React Native](#how-to-build-it-capacitor-or-react-native)
4. [Will the stores accept it?](#will-the-stores-accept-it)
5. [Buying credits inside the apps](#buying-credits-inside-the-apps)
6. [How the app and the website connect](#how-the-app-and-the-website-connect)
7. [Technical design](#technical-design)
8. [Things that are easy to miss](#things-that-are-easy-to-miss)
9. [Getting it adopted](#getting-it-adopted)
10. [Phases](#phases)
11. [What the person has to do](#what-the-person-has-to-do)
12. [Costs](#costs)
13. [Decisions to make](#decisions-to-make)

## The short version

- **One codebase, both stores.** Wrap the existing React app with **Capacitor** to ship iOS and Android
  apps together. Android does not need React Native: Capacitor builds both platforms. A React Native rewrite
  costs months and still needs a web view for every tool, because tools are HTML. See
  [how to build it](#how-to-build-it-capacitor-or-react-native).
- **The biggest store risk is the AI builder, not the wrapper.** In March 2026 Apple froze updates to
  Replit and Vibecode under guideline 2.5.2 because they ran AI-generated apps inside an in-app web view.
  Practice Lab's tools are AI-generated HTML run in a web view. The way through is guideline **4.7**
  (HTML5 mini apps), which allows this if the app filters, reports, blocks, age-labels and indexes the
  tools. Design for 4.7 from the start, and keep a fallback ready. See [the store section](#will-the-stores-accept-it).
- **Credits need the stores' billing.** Both stores require their own in-app purchase for AI credits used
  in the app. Apple lets web-bought credits work in the app only if the same packs are also sold as in-app
  purchases (3.1.3(b)). The US App Store also allows a "buy on the website" link. Plan: **launch without
  buying in the app**, then add store purchases. See [buying credits](#buying-credits-inside-the-apps).
- **It needs features a website can't do**, or Apple rejects it as "a repackaged website" (4.2): practice
  reminders, works offline, MIDI keyboards on iPhone, audio past the mute switch, haptics, home-screen
  widget, share sheet.
- **One account, everywhere.** Same Firebase accounts, same tools, routines and credits. Sign-in moves to
  native Google sign-in plus **Sign in with Apple** (required on iOS when Google is offered, and Google
  blocks its sign-in page inside apps).
- **Google Play makes new personal accounts run a closed test: 12 testers for 14 days** before release.
  Recruit them early.
- **Adoption rides on the website.** The site already gets search traffic to its practice pages. Each
  page gets an "Open in the app" link, app links open the same page in the app, and practice reminders bring
  people back.

## What a store app must add to the website

Practice Lab already works in a phone browser. A store app is worth doing only for what the browser can't do
well. That list is also the case for App Review (4.2 minimum functionality):

| Feature                                                           | Why musicians care                                                         | Why the browser can't                                                                                |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Practice reminders** at the times planned in the Calendar       | The Calendar plans practice; nothing nudges you to do it                   | Web push on iPhone needs the site added to the Home Screen first; almost nobody does                 |
| **Works offline**: templates, sounds, your tools and routines     | Practice rooms, basements and flights have no signal                       | The site has no service worker; the sandbox loads from the network                                   |
| **MIDI keyboards on iPhone and iPad**                             | Note-reading race, chord tools and the note highway take MIDI              | Safari has no Web MIDI (WebKit bug 107250, still open); a native CoreMIDI bridge can feed `lab.midi` |
| **Sound with the mute switch on**                                 | A metronome that's silent because the ringer is off looks broken           | Safari's Web Audio follows the mute switch by default                                                |
| **Screen stays on** during a routine, and **haptic beats**        | Hands are on the instrument                                                | Wake Lock works in browsers now; haptics on iPhone don't                                             |
| **Home-screen widget**: today's routine, streak, one tap to start | Starting is the hardest part of practice                                   | Native only                                                                                          |
| **Share sheet and "Open in" files**                               | Send a routine to a student; open an MP3 or MusicXML from Files or AirDrop | Limited in the browser                                                                               |
| **Lock-screen play controls** for the media player (later)        | Looping a passage with the phone on the music stand                        | Needs native audio session work                                                                      |

The first five are the v1 set. The widget and lock-screen controls come after launch.

## How to build it: Capacitor or React Native

The person suggested React Native because the app should work on Android too. Both approaches ship iOS and
Android, so the question is which one fits this codebase.

**What has to run on the phone:** a React 19 app (about 28,500 lines with CSS Modules, React Router,
IndexedDB and the Firebase web SDK), Tone.js audio in the app itself (media player, mic analysis), abcjs
notation, WebRTC live lessons, and above all **tools: untrusted HTML files that run in a sandboxed iframe**
from a separate site ([04 — Sandbox and protocol](../../../code-architecture/04-sandbox-and-protocol.md)).
Every tool, template and AI build is HTML, so every approach needs a web view for tools.

|                                         | **Capacitor** (recommended)                                               | **React Native / Expo**                                                                                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| iOS and Android                         | Yes, one project                                                          | Yes, one project                                                                                                                                                         |
| Reuse of today's app                    | Nearly all of it; native code only for plugins                            | Logic, types and the protocol only. Every page rewritten in RN components; IndexedDB, Router, CSS Modules, Firebase web SDK, Tone.js in the host and WebRTC all replaced |
| Tools and templates                     | Same iframe sandbox, unchanged                                            | A `react-native-webview` per tool, and the sandbox protocol re-bridged through native messaging                                                                          |
| Effort to a first store build           | Weeks                                                                     | Many months, and two apps to keep in step with the website afterward                                                                                                     |
| App Review 4.2 ("just a website")       | Real risk; answered by the native features above                          | Lower risk                                                                                                                                                               |
| App Review 2.5.2 / 4.7 (AI-made code)   | Same risk                                                                 | **Same risk**: the tools are still web code in a web view                                                                                                                |
| Audio timing                            | Web Audio in WKWebView / Android WebView; same as Safari and Chrome today | Better for app sounds with `react-native-audio-api`, but tools still use Web Audio in the web view                                                                       |
| New features                            | Ship to web, iOS and Android at once                                      | Built twice: web and native                                                                                                                                              |
| Native extras (widget, MIDI, reminders) | Capacitor plugins, plus small Swift and Kotlin pieces                     | The same Swift and Kotlin pieces                                                                                                                                         |

**Recommendation: Capacitor.** React Native would cost months to rebuild screens that already work, would
not remove the main store risk (AI-made code in a web view), and would split every future feature into two
builds. Capacitor 8 is current; it needs Xcode 26+ and Android SDK 36, which the stores require anyway.

If a native feel matters more later, there are two middle paths, neither needed now:

- **Native screens where they count.** A Capacitor app can show a native screen for, say, the widget's
  routine launcher while the rest stays web.
- **Expo with DOM components.** An Expo (React Native) app can render existing React web components inside
  it with `'use dom'`, so screens move to native one at a time. Consider it only if the Capacitor app's feel
  disappoints testers.

## Will the stores accept it?

Short answer: **probably yes on Google Play, and likely on the App Store if the app is built around guideline
4.7 from the start.** The App Store's open questions are the AI builder and buying credits. Details and quotes
are in [the research notes](mobile-app-research.md#apple-app-review-guidelines).

### Apple: the guidelines that matter

| Guideline                      | What it says (paraphrased)                                                                                       | Practice Lab today                                     | What the app needs                                                                           |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| **2.5.2** Self-contained       | No downloading or running code that adds or changes the app's features                                           | Tools are HTML/JS downloaded and run                   | Rely on 4.7; never let a tool change the app itself                                          |
| **4.7** Mini apps              | Apps may offer HTML5/JavaScript mini apps not built into the binary, if they follow 4.7.1–4.7.5                  | Tools are exactly this                                 | All five below                                                                               |
| 4.7.1                          | Mini apps follow privacy rules, **filter** objectionable content, offer **report** and **block**                 | Publish runs an automatic check; tools can be reported | **Block a user**; filter AI builds too, not just published tools                             |
| 4.7.2                          | Mini apps get **no native APIs** without Apple's permission                                                      | The sandbox can't reach anything but the protocol      | Prove the Capacitor bridge is not injected into the tool iframe                              |
| 4.7.3                          | No sharing of data or permissions with a mini app **without consent each time**                                  | The host asks for mic/MIDI per tool                    | Keep the per-tool prompt; tools never see keys or tokens                                     |
| 4.7.4                          | An **index** of the mini apps in the app, with **universal links** to each                                       | Templates and Community pages exist on the web         | Universal links for `/practice/:slug`, `/community/:publishedId`, `/t/:id` and `/shared/:id` |
| 4.7.5                          | A way to spot mini apps above the app's **age rating**, with an age-based restriction                            | None                                                   | Age-rate published tools; age gate the Community                                             |
| **4.2** Minimum functionality  | More than a repackaged website                                                                                   | —                                                      | The [native features](#what-a-store-app-must-add-to-the-website)                             |
| **1.2** User content           | Filter, report, block, published contact details; applies to "AI content creation apps"                          | Report + check exist                                   | Block; contact line in the app                                                               |
| **3.1.1 / 3.1.3(b)** Purchases | Credits used in the app need in-app purchase; web-bought credits are allowed only if the same is sold in the app | Stripe on the website                                  | See [buying credits](#buying-credits-inside-the-apps)                                        |
| **3.1.1(a)** US link-out       | On the US storefront, buttons and links to the website's checkout are allowed                                    | —                                                      | Optional US-only "Buy on the website"                                                        |
| **3.1.3(d)** Person-to-person  | One-to-one real-time services (tutoring) may take outside payment; group sessions may not                        | Live lessons are 1:1                                   | Fine as long as lessons stay 1:1                                                             |
| **4.8** Login                  | An app offering Google sign-in must also offer a private, email-limited option                                   | Google only                                            | **Sign in with Apple**                                                                       |
| **5.1.1(v)** Deletion          | Delete the account in the app                                                                                    | Settings › Delete account                              | Already done                                                                                 |
| **5.1.2(i)** Third-party AI    | Say clearly where personal data goes, **including third-party AI**, and get permission                           | Privacy policy names OpenRouter                        | **An in-app consent screen before the first AI request**                                     |
| **3.2.2(x)**                   | Never require a rating to use a feature                                                                          | —                                                      | Ratings prompt only after a good session, never gating                                       |
| **1.3 / 5.1.4** Kids           | Kids Category bans outside links and purchases                                                                   | —                                                      | Don't choose the Kids Category                                                               |

**About the Replit freeze.** Apple's fix for Replit was to open generated apps in Safari instead of an
in-app web view. Those were general web apps that could do anything, which is the case 2.5.2 is written
for. Practice Lab's tools are small practice exercises with no network, run by a fixed SDK, which is what 4.7
describes. That argument should be made plainly in the review notes (2.3.1 asks for new features to be
described "with specificity"). Apple told reporters it is "not targeting vibe coding as a category", but
expect questions.

**Fallback ladder** if review objects to the AI builder. Each step is designed in from the start so a
rejection costs days, not a redesign:

1. **Full app** (what we submit): build, run, publish and share tools in the app.
2. **Build on the web**: the app runs templates, your tools and Community tools, and its Build button opens
   practicelabmusic.com in Safari. Tools built there appear in the app through the account.
3. **Templates only in the app**: the 25 reviewed templates bundled in the binary, routines, Calendar;
   your own and Community tools open in Safari.

The steps must be honest build-time choices, not a hidden switch flipped after review: features that appear
after approval are a common rejection ("hidden features", 2.3.1).

### Google Play

| Policy                             | What it says                                                                                                       | What the app needs                                                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Device and network abuse           | No downloaded executable code, except **JavaScript in a web view**                                                 | Allowed. But a web view with a JavaScript interface loading untrusted content is a listed violation: keep the native bridge out of the tool iframe |
| AI-generated content               | AI apps need **in-app reporting** of offensive output, used for moderation                                         | Report on every tool, including your own AI builds                                                                                                 |
| User generated content             | Terms accepted before posting, report, **block**, moderation                                                       | Block; publish terms                                                                                                                               |
| Payments                           | Play Billing for digital goods such as credits; outside links only through Google's US or EEA programs (with fees) | See [buying credits](#buying-credits-inside-the-apps)                                                                                              |
| Testing for new personal accounts  | **Closed test with at least 12 testers opted in for 14 days in a row** before production                           | Recruit testers at the start                                                                                                                       |
| Account deletion                   | In the app **and** on a web page                                                                                   | Add a public "delete my account" page                                                                                                              |
| Data safety, privacy policy        | Must match what the app does, including third-party AI                                                             | Fill in with the policy                                                                                                                            |
| Prominent disclosure               | Explain the mic before the permission prompt                                                                       | The host's mic purpose line (`MIC_PURPOSE`) already does this                                                                                      |
| Developer verification and address | From March 2027 an individual "trader" has their **address and phone shown publicly**                              | See [things easy to miss](#things-that-are-easy-to-miss)                                                                                           |

## Buying credits inside the apps

Today credits are bought on the website through Stripe and used by the Worker for paid AI. Free AI (the
launch builds and the monthly allowance), your own OpenRouter key and all practice features need no
purchase. The stores' rules give four options:

| Option                           | Apple                                                                                                                                             | Google                                                   | Effort                                            | Trade-off                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------- |
| **A. Nothing to buy in the app** | Credits from the website **can't be spent in the app** outside the US (3.1.3(b) needs in-app parity); free AI and own keys work                   | Same idea: no purchase flow, no "buy elsewhere"          | Least                                             | Paying customers can't use their credits on the phone                       |
| **B. US link-out**               | US storefront: "Buy credits on practicelabmusic.com" button allowed (3.1.1(a)); Apple has asked the court for a 15% fee on those sales (_verify_) | US external-links program, with Google's fees (_verify_) | Small                                             | US only; other countries still need option C                                |
| **C. Store purchases**           | Credit packs as consumable in-app purchases; web credits then usable everywhere                                                                   | Play Billing consumables                                 | Medium: purchase plugin, Worker endpoint, refunds | 15% to the store (both have a 15% rate below $1M a year); store-run refunds |
| **D. Own key only**              | Paid AI only with your own OpenRouter key                                                                                                         | Same                                                     | None                                              | Few musicians have a key                                                    |

**Recommended path:**

1. **v1: A, plus D.** Free AI and own keys work in the app. Signed-in customers with web credits see that
   paid AI runs on the website, with no prices, buttons or "cheaper on the web" text (all are refused outside
   the US). Practice features are all free, so the app is complete without purchases.
2. **v1.1: C on both stores, plus B on the US App Store.** Same three packs. Use **RevenueCat** (handles
   both stores; free at small revenue, _verify_) or the stores' own server APIs. The Worker adds credit from
   a verified purchase event, exactly once by transaction id, like the Stripe webhook.

What option C changes in the money rules ([credits.md](../../../features/app/credits.md)):

- **Margin.** Packs are AI cost + 40%. The store keeps 15% of the price (and pays its own card fees), so a
  pack earns about 19% over AI cost instead of 40% less Stripe's fee. Store prices come in fixed tiers per country; keep the credits per pack the same as the
  web and accept a slightly different margin per country, or give store packs slightly fewer credits. Either
  way, the app shows credits, never dollars of AI (an existing rule).
- **Refunds.** Apple and Google decide refunds, not us. The automatic-refund promise covers Stripe purchases
  only; the terms must say store purchases are refunded through the store. When a store refund arrives, the
  Worker takes back the credit; if it has been spent, it becomes a `credit_shortfalls` row (rule 6 in
  credits.md refuses a negative balance).
- **Tax.** Apple and Google collect and pay sales tax on store purchases, so they add nothing to the New
  Jersey returns.
- **Agreements.** Apple's Paid Apps Agreement, bank and tax forms; Google's payments profile.

> ⚠️ Paid AI runs on its own OpenRouter key: $300 total limit, expires 31 May 2027. More paying customers
> from the apps spend it faster. Free AI is capped at $15 a month (and $15 for the December launch window), and new app sign-ups share that cap.

## How the app and the website connect

| Thing                                                                                                       | How it works across both                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Account**                                                                                                 | The same Firebase account. Google sign-in on the site and natively in the app; **Sign in with Apple** in the app _and_ on the website (so an iPhone sign-up can use the site). Firebase's one-account-per-email setting links a Google and an Apple sign-in with the same address; a hidden Apple relay address makes a second account, so Settings needs a "link another sign-in" button |
| **Guest work**                                                                                              | Signed out, work lives on the device (IndexedDB inside the app). It doesn't move between app and site, and deleting the app deletes it: the app should nudge sign-in after the first saved tool, as the site does                                                                                                                                                                         |
| **Tools, routines, lessons, Calendar**                                                                      | Synced through Firestore, as today. A tool built on the laptop appears on the phone                                                                                                                                                                                                                                                                                                       |
| **Free AI allowance**                                                                                       | Per account, checked by the Worker. Unchanged                                                                                                                                                                                                                                                                                                                                             |
| **Credits**                                                                                                 | One balance per account in the Worker. v1: spent on the website only (see option A). v1.1: bought and spent anywhere                                                                                                                                                                                                                                                                      |
| **Own OpenRouter key**                                                                                      | Stored encrypted on each device, never synced. Must be entered again in the app (say so in Settings)                                                                                                                                                                                                                                                                                      |
| **Links**                                                                                                   | `practicelabmusic.com` links open in the app when it's installed (iOS universal links, Android App Links): practice pages (`/practice/:slug`), Community tools (`/community/:publishedId`), your tools (`/t/:id`),                                                                                                                                                                        |
| shared routines (`/shared/:id`), live lesson invites (`/live/:roomId`). 4.7.4 requires these for every tool |
| **Website → app**                                                                                           | Safari's Smart App Banner on the site; "Get the app" on practice pages and after a finished routine; QR code on printed teacher handouts                                                                                                                                                                                                                                                  |
| **App → website**                                                                                           | Things the app doesn't have open the site in the system browser: Admin, Plan & billing (outside the US, without any purchase wording), the public Terms and Privacy pages                                                                                                                                                                                                                 |
| **Checkout return**                                                                                         | Stripe checkout never runs inside the app. If the US link-out is added, it opens in Safari and a universal link brings the person back                                                                                                                                                                                                                                                    |
| **Notifications**                                                                                           | Planned practice in the Calendar becomes local notifications on the phone. They need no server and work offline                                                                                                                                                                                                                                                                           |
| **Updates**                                                                                                 | The site deploys whenever; the apps update through store review. The Worker and sandbox must keep working with the **oldest app version still in use** (see [easy to miss](#things-that-are-easy-to-miss))                                                                                                                                                                                |

## Technical design

### Shape

- A new workspace `apps/mobile` holds the Capacitor project (`ios/`, `android/`, `capacitor.config.ts`) and
  takes the web build of `apps/web` as its `webDir`. No second copy of the app.
- **Bundled, not remote.** The app ships the built site in the binary and does not load
  practicelabmusic.com in a web view. Remote loading passes the native bridge to whatever the site serves,
  breaks offline use, and raises the 4.2 risk.
- `apps/web` learns it may be inside the app: `Capacitor.isNativePlatform()` behind one small module
  (`platform.ts`) that the rest of the app asks, the same way `services.tsx` chooses storage.

### The sandbox and origins

The app's page runs at `capacitor://localhost` on iOS and `https://localhost` on Android, not at
practicelabmusic.com. Every allowlist that names the app's origin needs the app's origins too:

- the sandbox's `frame-ancestors` and `run.ts`'s `allowedOrigins` (`apps/sandbox/config.mjs`, `headers.mjs`);
- the Worker's `APP_ORIGINS` (CORS);
- Firebase Auth authorized domains, and the App Check setup;
- `deploy.json` `appOrigins`, which feeds the build.

**Must be proven in a spike before anything else**, because each one decides whether this design works:

1. A `capacitor://` page can frame the sandbox, and `frame-ancestors` accepts the custom scheme on iOS.
2. **The Capacitor bridge is not reachable from the tool iframe.** On iOS that depends on how Capacitor's
   WKUserScript sets `forMainFrameOnly`; on Android, an `addJavascriptInterface` object is visible in every
   frame, while `addWebMessageListener` can be limited by origin (the tool frame's origin is opaque, `null`).
   If any frame can reach it, the sandbox must move to its own web view with no bridge. This is
   both a security boundary and 4.7.2.
3. The microphone opens from the app page on iOS (`getUserMedia` in WKWebView, the app's
   `NSMicrophoneUsageDescription`, and no second WebKit prompt each time).
4. `navigator.audioSession.type = "playback"` plays through the mute switch in WKWebView; timing matches
   Safari; the latency calibration still holds.
5. YouTube, TikTok, Facebook and Instagram players still load inside the sandbox's player pages in an app.
6. WebRTC live lessons work in both web views (the app pauses them in the background).

### Offline

- Bundle the 25 templates and the SDK's sounds. The sandbox normally comes from the network; offline, the
  app needs a bundled copy of `run.html` that keeps an opaque origin (the `sandbox` attribute without
  `allow-same-origin`) and the same CSP via a `<meta>` tag. Opaque origin is the security line; site
  isolation (a separate process) isn't available inside one web view anyway. This needs its own design
  review against [04 — Sandbox](../../../code-architecture/04-sandbox-and-protocol.md) before building.
- Firestore's persistent cache already keeps account data offline. AI, Community and live lessons say
  plainly that they need a connection.

### Native pieces

| Need                             | Plugin or code                                                                                                                                                                                        |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google + Apple sign-in, native   | `@capacitor-firebase/authentication`, passing the credential to the Firebase web SDK. `initializeAuth()` without a popup resolver, as today, avoids the known hang                                    |
| App Check                        | `@capacitor-firebase/app-check` with **App Attest** (iOS) and **Play Integrity** (Android). The Worker checks the same Firebase token, so `appCheckHeaders()` only changes where the token comes from |
| Reminders                        | `@capacitor/local-notifications`, scheduled from the Calendar                                                                                                                                         |
| MIDI on iOS                      | A small CoreMIDI plugin that feeds the host's MIDI input (the host already forwards MIDI to tools); Android's web view may have Web MIDI (_verify_), otherwise the same plugin in Kotlin              |
| Screen on, haptics, share, files | `@capacitor-community/keep-awake`, `@capacitor/haptics`, `@capacitor/share`, file-open intents                                                                                                        |
| Store purchases (v1.1)           | RevenueCat's Capacitor SDK, or `cordova-plugin-purchase`                                                                                                                                              |
| Widget (later)                   | SwiftUI WidgetKit and an Android Glance widget, reading today's routine from shared storage                                                                                                           |
| Live updates                     | Skip for v1. Apple's licence allows downloaded web code only if the app's purpose doesn't change; ship through the stores                                                                             |

### Testing and release

- Playwright keeps testing the web app. Add an **iOS Simulator and Android emulator smoke test** (Maestro or
  Appium) for: start, sign in, run a template, mic tool, offline template, reminder scheduled.
- Real devices before each release: an iPhone and a mid-range Android phone, wired and Bluetooth headphones.
- `scripts/deploy.mjs` gains `ios` and `android` targets (build web → `npx cap sync` → archive), or a GitHub
  Actions macOS runner / Xcode Cloud. The handoff's release rules (deploy committed code only, the person's
  OK) apply to store uploads too.

## Things that are easy to miss

1. **Old app versions stay in use for months.** A website deploy reaches everyone; an app update doesn't.
   Every change to the sandbox protocol, the Worker API or Firestore rules must keep the oldest supported
   app working. Add a minimum-version check (the app asks the Worker; below it, it asks for an update).
   The sandbox already has `sdkVersion` in its handshake.
2. **Your name and address go public.** Apple shows an EU "trader" developer's address, phone and email on
   the product page in the EU. Google will show an individual trader's **address and phone to everyone** from
   1 March 2027 (declare by 1 February 2027). A **business entity (an LLC) with a business address** avoids
   publishing a home address and makes the seller name "Practice Lab" instead of a personal name. Apple
   needs a D-U-N-S number for an organization account; allow a couple of weeks.
3. **The store name.** "Practice Lab" alone is likely taken; App Store names are unique. Use "Practice Lab
   Music" (matches the domain and the exposure plan). Check trademarks before buying icons and screenshots.
4. **App Review needs a working account.** Reviewers need a demo sign-in and should be able to see an AI
   build happen. Give a staff demo account with credits (builds cost real money; the free cap is $10 a
   month), and explain the sandbox and 4.7 compliance in the review notes.
5. **Free AI abuse.** Sign in with Apple's hidden email makes new accounts cheap, and each gets free builds.
   App Attest / Play Integrity limit requests to real devices; consider free builds per device as well as per
   account, and watch the $10 monthly cap.
6. **AI consent and age.** 5.1.2(i) needs an in-app consent before data goes to third-party AI (prompts and
   lesson transcripts go to OpenRouter and the model's company). Apple's age ratings (13+, 16+, 18+ since 2025) and the Texas law (in force; developers assign ratings, stores share an age range through Apple's
   Declared Age Range and Google's Play Age Signals) apply. Expect **13+** for an app with community content
   and AI chat; the Community and live lessons may need 16+ or an age gate.
7. **Live lessons and minors.** A video call between strangers in an app rated 13+ draws attention.
   Consider an 18+ (or teacher-verified) requirement to start a live lesson in the app.
8. **Recording lessons.** Google's billing exemption for 1:1 sessions applies when the session is not
   recorded for replay. If live lessons ever charge money and keep a recording, that becomes a digital good.
9. **Privacy labels.** App Store privacy "nutrition labels", Google's Data safety form, and Apple's privacy
   manifest for each SDK (Firebase, RevenueCat) must match the privacy policy. Update the policy to name
   Apple, Google and RevenueCat.
10. **Encryption export question.** The app uses only HTTPS: set `ITSAppUsesNonExemptEncryption` to false.
11. **Background behaviour.** iOS suspends a web view in the background: the metronome stops when the screen
    locks unless the app keeps the screen on, or a native audio path is built (and Apple then checks the
    background-audio permission is used for audio). Decide what "lock the screen" should do.
12. **Bluetooth latency** is larger on phones; the existing latency calibration should be offered on first
    use of a timing tool in the app.
13. **iPad and Mac.** An iPhone app runs on iPad and, by default, on Apple-silicon Macs. Lay out for iPad
    from the start (it's where sheet-music readers practice), or untick Mac availability.
14. **Accessibility.** VoiceOver and TalkBack read the web view; check the tools' labels on a device, not
    only in the browser.
15. **Store reviews are public and sticky.** A launch with crashes or a silent metronome earns 1-star
    reviews that stay. TestFlight and the 14-day Play test are the place to find these.
16. **The `www` redirect and domain files.** Universal links need
    `/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json` served from
    practicelabmusic.com with the right content type (`firebase.json` headers), and they don't follow
    redirects.
17. **Analytics.** Count installs, first practice in the app, and reminders opened. No tracking across apps,
    so no App Tracking Transparency prompt is needed.

## Getting it adopted

The [exposure plan](../reaching-musicians/exposure-plan.md) already chooses who to reach and how. The app adds these:

**Turn web visitors into installs.**

- Smart App Banner on every page (one `<meta>` tag), plus "Practice offline and get reminders: get the
  app" after a finished routine or a third visit, never on the first.
- Practice pages (`/practice/:slug`) link to a matching **App Store custom product page** (screenshots for
  that tool: metronome, ear training, jam tracks). The silent-bar metronome Search pilot can send phones to
  the store page instead of the web page as a test.

**Store listing (ASO).**

- Name "Practice Lab Music", subtitle on the job ("Metronome, ear training, practice plans"). Keywords
  from the exposure research's user language: metronome, silent bars, ear training, intervals, sight
  reading, jam tracks, practice planner.
- Screenshots show real practice: a template on a phone on a music stand, a routine, the Calendar,
  then the AI builder. Short preview video of a silent-bar drill.
- **In-app events** in the store (a "30-day timing challenge", a new template set) give the listing
  something new each month.
- Ask for a rating only after a completed routine, at most a few times a year (Apple's prompt limits it).

**Teachers.** A teacher sends a routine link; it opens in the student's app; reminders do the nagging. This
is the clearest reason to install, and the [teacher pilots](../reaching-musicians/exposure-plan.md#distribution-without-ads) can
test it.

**Paid acquisition, later.** Apple Ads on "metronome" and "ear training" keywords once a week of organic
installs shows the store page converts. Same pause rules as the Search pilot.

**Featuring.** Submit the app to Apple's featuring nomination form in App Store Connect three weeks before
launch and before each notable update; music-education apps get seasonal features (back to school, New
Year's resolutions).

**What to measure.** Store page conversion, installs per source, **first practice in the app**, D1/D7/D30
retention, reminder opt-in and opens, crash-free sessions, ratings. Success for the first 90 days: more
weekly practicing accounts than the website alone, and a 4.5+ rating.

## Phases

Each phase ends with something checked. The person's tasks are in the [next section](#what-the-person-has-to-do).

| Phase                                             | Work                                                                                                                                                                                                                   | Done when                                          |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| **0. Decide and register**                        | Decisions below; developer accounts; entity question; recruit 12+ Android testers (14-day clock)                                                                                                                       | Accounts open, testers listed                      |
| **1. Spike**                                      | Bare Capacitor app around the current build; answer spike questions 1–6 on a real iPhone and Android phone                                                                                                             | All six answered, or the design adjusted           |
| **2. Website groundwork** (benefits the site too) | Sign in with Apple on the site; block a user; AI consent screen; age declaration and tool age labels; public account-deletion page; universal-link files; origins added to allowlists; Worker minimum-version endpoint | Deployed to the website, Playwright passing        |
| **3. App v1**                                     | `apps/mobile`, native sign-in, App Check providers, reminders, offline templates, iOS MIDI, keep-awake, haptics, share, mute-switch audio, credits hidden per option A, store assets                                   | Simulator smoke tests pass; checked on devices     |
| **4. Beta**                                       | TestFlight (external testers need a short Beta App Review) and Play closed test with 12+ testers for 14 days; fix what they find                                                                                       | 14 days done, crash-free, no silent-audio reports  |
| **5. Submit**                                     | Review notes for 4.7 and 2.5.2, demo account, privacy labels, Data safety, age ratings, screenshots                                                                                                                    | Approved on both stores                            |
| **6. Launch**                                     | Smart banner live, practice pages link to the store, featuring nomination, announcement                                                                                                                                | First week's numbers reviewed                      |
| **7. v1.1**                                       | Store purchases (option C) and US link-out (B); widget                                                                                                                                                                 | Purchase, refund and credit checked on both stores |

## What the person has to do

Sessions can't do these (accounts, money, legal identity, devices):

1. **Decide** the items below.
2. **Install Xcode** (Mac App Store, free, about 15 GB+) and **Android Studio**. Neither is on the Mac yet.
3. **Apple Developer Program**, $99 a year: as an individual, or as an organization (needs a legal entity
   and a D-U-N-S number). Then the Paid Apps Agreement, banking and tax in App Store Connect (before v1.1).
4. **Google Play Console**, $25 once, with identity verification. Declare trader status by 1 February 2027.
5. **Sign in with Apple** and **App Attest** setup in the Apple Developer account; the Apple provider in
   Firebase Auth; **Play Integrity** in the Play Console; an APNs key for notifications if server pushes are
   ever needed. The person pastes keys; sessions never handle them.
6. **Find 12+ Android testers** for 14 days (students, teachers, friends): the longest wait in the plan.
7. **Devices**: an iPhone and an Android phone for testing; ideally a MIDI keyboard and Bluetooth headphones.
8. **Approve** store listings, the privacy-policy and terms changes, and each submission.

## Costs

**Capacitor itself is free.** It is open source (MIT licence), with no licence fee or usage charge, commercial
apps included. Its official plugins and the community plugins this plan uses (Firebase sign-in, App Check)
are free too, and so are Xcode and Android Studio. Ionic, the company behind Capacitor, and others such as
Capgo sell optional add-ons (cloud builds, live updates), and a few plugin authors sell premium versions;
this plan needs none of them. The only required costs are the two store accounts, and they're the same
with React Native.

| Item                                                             | Cost                                                                                     |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Capacitor, its official plugins, the community plugins used here | Free                                                                                     |
| Xcode, Android Studio                                            | Free                                                                                     |
| Cloud builds or live updates (Ionic, Capgo)                      | Optional monthly fee; not needed (builds on the Mac, updates through the stores)         |
| Apple Developer Program                                          | $99 a year                                                                               |
| Google Play Console                                              | $25 once                                                                                 |
| LLC and registered agent, if chosen                              | Varies by state; NJ filing plus a yearly report                                          |
| D-U-N-S number                                                   | Free                                                                                     |
| RevenueCat                                                       | Free at small revenue (_verify_ current threshold)                                       |
| Store commission on credit packs                                 | 15% under $1M a year on both stores (Apple's Small Business Program must be applied for) |
| CI on macOS (optional)                                           | Xcode Cloud includes some free hours a month; GitHub macOS minutes cost more than Linux  |
| Test devices                                                     | Whatever is already owned, or a used phone of each kind                                  |
| AI                                                               | Review and beta builds spend real OpenRouter money; free AI is capped at $10 a month     |

## Decisions to make

1. **Capacitor (recommended) or React Native.** Settled: Capacitor, see the [Capacitor app plan](../../../plans/phone-apps/capacitor-app.md).
2. **Individual or company** developer accounts (public address; seller name).
3. **Purchases at launch**: option A (recommended), or wait to launch until store purchases (C) are built.
4. **Age rating and live lessons**: 13+ app with Community and lessons behind an age gate, or 16+/18+ overall.
5. **Platforms and order**: both stores together (recommended; Google's 14-day test runs while Apple
   reviews), or one first.
6. **Lock-screen behaviour**: keep the screen on during practice (v1), or build native background audio.
