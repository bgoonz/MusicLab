> Archived 11 December 2026 from `docs/plans/`. Store-rule research behind the Capacitor decision, which was made. Not a task list.

# Mobile apps: research notes

The findings behind the [mobile app plan](mobile-app.md), gathered 3 December 2026. Store rules are
paraphrased with short quotes; read the live pages before acting, because both stores change their rules
several times a year. Items marked _verify_ came from secondary sources or are still in court.

## Apple App Review Guidelines

Read from [developer.apple.com/app-store/review/guidelines](https://developer.apple.com/app-store/review/guidelines/);
the page showed "Last updated" 16 October 2026 (_verify_ the date on the page).

| Guideline                  | Requirement                                                                                                                                                              | Bearing on Practice Lab                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| 1.2 User-generated content | A filter for objectionable material, a report mechanism with timely responses, blocking abusive users, published contact details. Names "AI content creation apps"       | Community tools, ratings and reviews; AI builds                                     |
| 1.2.1 Creator content      | For creator communities; such content must not change the app's core features and is not "native apps"                                                                   | A poor fit for executable tools; rely on 4.7                                        |
| 1.3 / 5.1.4 Kids           | Kids Category apps can't link out or offer purchases without a parental gate; no third-party analytics or ads                                                            | Don't use the Kids Category                                                         |
| 2.3.1 Accurate metadata    | New features "described with specificity" in the review notes; no hidden features                                                                                        | Explain AI builds and the sandbox                                                   |
| 2.5.2 Self-contained       | Apps may not "download, install, or execute code which introduces or changes features or functionality of the app"                                                       | The core risk for AI-made tools                                                     |
| 2.5.6 WebKit               | Apps that browse the web use WebKit                                                                                                                                      | WKWebView satisfies it                                                              |
| 3.1.1 In-app purchase      | Unlocking features or functionality requires in-app purchase; purchased credits may not expire                                                                           | Credits used in the app                                                             |
| 3.1.1(a)                   | Outside the US storefront (and storefronts with an entitlement), no buttons, links or calls to action for other purchase methods; the US storefront needs no entitlement | US-only "buy on the website" link                                                   |
| 3.1.3(b) Multiplatform     | Content bought elsewhere may be used in the app "provided those items are also available as in-app purchases within the app"                                             | Web credits usable in the app only with IAP parity                                  |
| 3.1.3(d) Person-to-person  | Real-time one-to-one services such as tutoring may use other payment; one-to-few and one-to-many must use IAP                                                            | Live lessons stay 1:1                                                               |
| 3.1.3(f) Stand-alone       | Only VoIP, cloud storage, email and web hosting companions                                                                                                               | Doesn't apply                                                                       |
| 3.2.2(i), (x)              | No App Store-like catalogue of third-party apps; never force a rating or review                                                                                          | Keep the Community a focused practice catalogue; ratings prompt never gates         |
| 4.2, 4.2.2, 4.2.3          | "elevate it beyond a repackaged website"; not web clippings or link collections; works without another app; ask before big downloads                                     | Native features; offline templates                                                  |
| 4.2.6                      | Apps from a commercial template or app-generation service are rejected unless submitted by the content provider                                                          | About services that submit apps for clients; not this case, but be ready to explain |
| 4.7 Mini apps              | Apps may offer software not embedded in the binary, "specifically HTML5 and JavaScript mini apps", and chatbots; the developer is responsible for it                     | The route for tools                                                                 |
| 4.7.1                      | Mini apps follow privacy rules, filter objectionable material, report, block; follow 3.1 for digital goods                                                               |                                                                                     |
| 4.7.2                      | No native platform APIs exposed to mini apps without Apple's permission                                                                                                  | Keep the bridge out of the tool frame                                               |
| 4.7.3                      | No data or privacy permissions shared with a mini app without consent each time                                                                                          | Per-tool mic/MIDI prompts                                                           |
| 4.7.4                      | An index of the software in the app, with universal links to all of it                                                                                                   | Template and Community index with links                                             |
| 4.7.5                      | A way to identify software above the app's age rating, restricted by verified or declared age                                                                            | Tool age labels, age gate                                                           |
| 4.8 Login services         | Offering a third-party login such as Google requires an equivalent option limited to name and email, with a private email option and no ad tracking                      | Sign in with Apple                                                                  |
| 5.1.1(i)                   | Privacy policy linked in App Store Connect and in the app                                                                                                                | Exists on the site                                                                  |
| 5.1.1(v)                   | Account deletion in the app                                                                                                                                              | Exists (Settings)                                                                   |
| 5.1.2(i)                   | "You must clearly disclose where personal data will be shared with third parties, including with third-party AI", with explicit permission (added 13 November 2025)      | Consent screen before AI                                                            |
| 5.2.2                      | Use of a third-party service must be allowed by its terms                                                                                                                | OpenRouter and model providers' terms                                               |

There is no guideline specifically about generative AI or apps that make apps. The November 2025 update
brought HTML5/JavaScript mini apps explicitly into 4.7 and added the third-party AI wording to 5.1.2(i)
([Apple developer news](https://developer.apple.com/news/?id=ey6d8onl),
[TechCrunch](https://techcrunch.com/2025/11/13/apples-new-app-review-guidelines-clamp-down-on-apps-sharing-personal-data-with-third-party-ai)).

### The March 2026 freeze on AI app builders

On 18 March 2026 Apple blocked updates to Replit and Vibecode under 2.5.2. Apple's objection was generated
apps running in an in-app web view; the suggested fix for Replit was to open them in an external browser,
and Vibecode was asked to drop iOS app generation. Apple said it was "not targeting vibe coding as a
category". Later reports said both were close to approval with changes; no confirmed outcome was found
(_verify_). Sources: [MacRumors](https://www.macrumors.com/2026/03/18/apple-blocks-updates-for-vibe-coding-apps/),
[AppleInsider](https://appleinsider.com/articles/26/03/18/bad-vibes-apple-blocks-updates-for-some-ai-coding-apps-in-the-app-store),
[TechRepublic](https://www.techrepublic.com/article/news-apple-vibe-coding-app-store-rules/),
[Implicator](https://www.implicator.ai/apple-blocks-replit-and-vibecode-updates-over-how-generated-apps-run-inside-ios/),
[Adalo](https://www.adalo.com/posts/apple-app-store-vibe-coding-guideline-2-5-2/).

What differs for Practice Lab, to put in the review notes: tools are single-page practice exercises, not
general apps; they run under a fixed, reviewed SDK; they have no network, storage or device access except
through a validated protocol; mic and MIDI are asked per tool; and the app indexes, filters, reports and
blocks them as 4.7 asks.

### Web wrappers and 4.2

Developer forum threads through 2026 show Capacitor and other web-view apps rejected under 4.2 when they
behave like the website, sometimes even with a few native features; reviewers test offline behaviour.
Sources: [Apple forum 812889](https://developer.apple.com/forums/thread/812889),
[Apple forum 108931](https://developer.apple.com/forums/thread/108931),
[Capgo: passing review in 2026](https://capgo.app/blog/how-to-pass-app-store-review-2026/),
[MobiLoud](https://www.mobiloud.com/blog/app-store-review-guidelines-webview-wrapper),
[Superappp](https://www.superappp.com/blog/no-code-app-builder-app-store-approval) (vendor statistics,
anecdotal).

### Buying outside the App Store (US)

- April 2025: the court ordered Apple to allow US link-outs with no commission.
- 11 December 2025: the Ninth Circuit let Apple require parity of placement and charge _some_ commission,
  and sent the fee back to the district court.
- August 2026: Apple proposed 15% on link-out purchases (10% for some partner programs and renewals); Epic
  objected. No district court decision was found as of this research (_verify_ before adding a link-out).

Sources: [TechCrunch, 14 Aug 2026](https://techcrunch.com/2026/08/14/apple-proposes-to-take-a-15-cut-of-purchases-made-outside-the-app-store/),
[AppleInsider, 13 Aug 2026](https://appleinsider.com/articles/26/08/13/apples-latest-commission-rates-for-external-app-store-purchases-havent-satisfied-epic),
[Apple 10-Q, June 2026](https://www.sec.gov/Archives/edgar/data/0000320193/000032019326000020/aapl-20260627.htm),
[RevenueCat on the ruling](https://www.revenuecat.com/blog/growth/apple-anti-steering-ruling-monetization-strategy).

### Age ratings and state laws

Texas's App Store Accountability Act (SB 2420) is in force after the Fifth Circuit stayed the injunction;
stores verify age and share an age range, and developers must assign age ratings. Utah's enforcement was
narrowed; Louisiana and Alabama were reported pushed to 2027. Apple serves the age range through the
Declared Age Range API, Google through Play Age Signals (_verify_ both APIs' current terms). Sources:
[Morrison Foerster](https://www.mofo.com/resources/insights/251111-texas-targets-app-stores-with-new-accountability-law),
[Orrick](https://www.orrick.com/en/Insights/2025/07/Texas-and-Louisiana-Join-Growing-Trend-of-State-Age-Verification-Laws-for-App-Stores),
[McNees](https://www.mcneeslaw.com/insights/legal-alert/age-verification-laws-app-developers-compliance/),
[ppc.land on Apple's age controls](https://ppc.land/apple-tightens-app-store-age-controls-and-data-sharing-disclosure/).

## Google Play policies

| Policy                   | Requirement                                                                                                                                                                                                     | Source                                                                                                                                                                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Payments                 | Play Billing for digital goods, including virtual currencies; no leading users to other payment methods from the listing, web views, buttons or links, except under the US or EEA programs                      | [Payments](https://support.google.com/googleplay/android-developer/answer/9858738), [FAQ](https://support.google.com/googleplay/android-developer/answer/10281818)                                                                                                    |
| 1:1 services             | Live one-to-one sessions are exempt from Play Billing if not recorded for replay                                                                                                                                | Payments FAQ                                                                                                                                                                                                                                                          |
| US programs              | After _Epic v. Google_, US external links and alternative billing are allowed through enrolment; fees reported from 1 October 2026 (10% for renewing subscriptions, other rates reported differently: _verify_) | [AppleInsider](https://appleinsider.com/articles/26/06/25/googles-new-payment-policies-are-a-preview-of-what-could-come-to-apple-platforms), [NeonPay](https://www.neonpay.com/blog/google-plays-new-u.s.-billing-linking-policies-what-game-developers-need-to-know) |
| AI-generated content     | In-app reporting of offensive AI output without leaving the app; use reports for moderation                                                                                                                     | [AI-generated content](https://support.google.com/googleplay/android-developer/answer/13985936)                                                                                                                                                                       |
| Device and network abuse | No downloaded executable code, except code run by an interpreter "such as JavaScript in a webview or browser"; a web view with a JavaScript interface loading untrusted content is a violation                  | [Device and network abuse](https://support.google.com/googleplay/android-developer/answer/9888379)                                                                                                                                                                    |
| Minimum functionality    | No apps with very limited function or content                                                                                                                                                                   | [Spam and minimum functionality](https://support.google.com/googleplay/android-developer/answer/9898783)                                                                                                                                                              |
| UGC                      | Terms before posting, report content and users, block users, moderation                                                                                                                                         | [User generated content](https://support.google.com/googleplay/android-developer/answer/9876937)                                                                                                                                                                      |
| New personal accounts    | Closed test with at least 12 testers opted in for 14 days in a row before production; review usually a week or less                                                                                             | [Testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)                                                                                                                                                                       |
| Account deletion         | In the app and from a web page                                                                                                                                                                                  | [Account deletion](https://support.google.com/googleplay/android-developer/answer/10144311)                                                                                                                                                                           |
| Trader details           | Declare trader status by 1 February 2027; from 1 March 2027 an individual trader's phone and address are public worldwide                                                                                       | [Play Console Help](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en), [It's FOSS](https://itsfoss.com/news/google-play-developer-address-public/)                                                                                       |

Apple shows EU trader details (address or P.O. box, phone, email) to EU users only:
[App Store Connect Help](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements).

## Technical findings

| Question                                                | Finding                                                                                                                                                                                                             | Sources                                                                                                                                                                                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Capacitor vs React Native for an existing React web app | Capacitor reuses the web app; Expo/React Native suits new apps. Capacitor 8 needs Node 22+, Xcode 26+, Android SDK 36                                                                                               | [PkgPulse](https://www.pkgpulse.com/guides/react-native-vs-expo-vs-capacitor-cross-platform-mobile-2026), [Capgo](https://capgo.app/alternatives/react-native/), [issoh.co.jp](https://www.issoh.co.jp/tech/details/16026/)                             |
| Bridge in iframes                                       | iOS user scripts reach iframes only when `forMainFrameOnly` is false; Cordova-style bridges have leaked to iframes before. Capacitor's own setting wasn't confirmed: test it                                        | [Apple: isForMainFrameOnly](https://developer.apple.com/documentation/webkit/wkuserscript/isformainframeonly), [Capgo security guide](https://app.unpkg.com/@capgo/capgo-skills@1.2.1/files/skills/capacitor-security/references/webview-and-bridge.md) |
| Mute switch                                             | WKWebView Web Audio defaults to the ambient session and follows the mute switch; `navigator.audioSession.type = "playback"` works since iOS 17; background audio still stops                                        | [WebKit bug 237322](https://bugs.webkit.org/show_bug.cgi?id=237322), [WebKit bug 261554](https://bugs.webkit.org/show_bug.cgi?id=261554)                                                                                                                |
| Web MIDI                                                | Not in Safari or WKWebView (WebKit bug 107250 open); polyfills over CoreMIDI exist; Chrome for Android has it, Android WebView unclear                                                                              | [caniuse](https://caniuse.com/midi), [WebKit bug 107250](https://bugs.webkit.org/show_bug.cgi?id=107250), [MIDIWebView](https://swiftpackageregistry.com/bloxidge/MIDIWebView)                                                                          |
| Google sign-in in a web view                            | Google blocks OAuth in embedded web views (`disallowed_useragent`); use the native sign-in SDKs                                                                                                                     | [Google Developers Blog](https://developers.googleblog.com/upcoming-security-changes-to-googles-oauth-20-authorization-endpoint-in-embedded-webviews/), [Capgo guide](https://capgo.app/blog/how-to-sign-in-with-google-using-capacitor/)               |
| Native audio in React Native                            | `react-native-audio-api` (Software Mansion) offers Web Audio on native backends with scheduled playback                                                                                                             | [Docs](https://docs.swmansion.com/react-native-audio-api/)                                                                                                                                                                                              |
| Store purchases for credits                             | RevenueCat virtual currency: the backend can stay the balance's source of truth, crediting from validated webhook events; one-time purchases arrive as `NON_RENEWING_PURCHASE`; ignore sandbox events in production | [Virtual currency](https://www.revenuecat.com/docs/offerings/virtual-currency), [Balance source of truth](https://www.revenuecat.com/docs/offerings/virtual-currency/faq/balance-source-of-truth)                                                       |

## Adoption

- **Custom product pages** give a store page per audience with its own screenshots and deep link (iOS 18+);
  Apple's limit has been raised from 35 (sources disagree on the new number; _verify_), and keywords can be
  tied to a page since WWDC 2026. [Apple](https://developer.apple.com/app-store/custom-product-pages),
  [AppTweak guide](https://www.apptweak.com/en/aso-blog/guide-to-custom-product-pages-cpp),
  [Adapty](https://adapty.io/blog/custom-product-pages-app-store/).
- **In-app events** and featuring requests three weeks ahead: [Appfollow recap](https://appfollow.io/blog/webinar-recap-advanced-aso-strategies-for-2026),
  [AppTweak benchmarks](https://www.apptweak.com/en/aso-blog/aso-app-store-trends-benchmarks-report?lang=en-US).
- **Competitors** (Yousician, Simply Piano, GuitarTuna, flowkey, Melodics, Moises) are native apps with
  subscriptions; their prices are in [competition and monetization](../../../plans/reaching-musicians/competition-and-monetization.md).
  No independent 2026 download figures were found; market size needs Sensor Tower or similar.
- The audiences, user language and first destinations are in the [exposure plan](../reaching-musicians/exposure-plan.md) and
  [its research](../../research/exposure-research.md).

## Not researched yet

- Google's US program fee pages (answer/16470497, answer/16787536) and service-fee schedule.
- Apple's exact terms for live updates of web code in the Developer Program License Agreement.
- OpenRouter's and the model providers' terms for use inside mobile apps (5.2.2).
- Android developer verification (2026) details for sideloaded builds.
- Hands-on: every spike question in the plan's [technical design](mobile-app.md#the-sandbox-and-origins).
