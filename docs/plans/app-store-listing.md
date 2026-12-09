# App Store listing and submission answers (draft)

Drafted 9 December 2026 for the first iOS submission of Practice Lab Music (`com.practicelabmusic.app`).
**Draft for Bryan:** nothing here is entered in App Store Connect yet. Creating the App Store Connect
record, TestFlight and the submission are Bryan's (or done with his go-ahead). The app's scope and the
review background are in [capacitor-app.md](capacitor-app.md); the Terms and Privacy changes the app
needs are drafted in [app-store-legal-draft.md](app-store-legal-draft.md).

## Contents

1. [Listing text](#listing-text)
2. [URLs, category and other fields](#urls-category-and-other-fields)
3. [Age rating answers](#age-rating-answers)
4. [App privacy](#app-privacy)
5. [Export compliance, content rights, sign-in](#export-compliance-content-rights-sign-in)
6. [Screenshots](#screenshots)
7. [App Review notes](#app-review-notes)
8. [Before submitting: what's left](#before-submitting-whats-left)

## Listing text

Rules followed: no prices, credits or "buy on the website" wording (App Review 3.1.1/3.1.3); nothing the
app doesn't do (2.3.1); no other platforms named (2.3.10).

**Name (30 max):** `Practice Lab Music` (18). App Store names are unique: check it's free when creating the
record. The name under the icon is `CFBundleDisplayName`, also "Practice Lab Music"; see
[what's left](#before-submitting-whats-left) about shortening it.

**Subtitle (30 max):** `Metronome, ear & rhythm drills` (30). Shorter option: `Free music practice drills` (26).

**Promotional text (170 max; can change without a new review):**

> Over 50 free practice tools: metronomes that drop out, ear trainers, a tuner, a looper and rhythm
> drills. Open one and press Start. No account needed.

**Description (4,000 max):**

> Practice Lab Music is a set of focused practice tools for musicians. Each one does one job well: open it,
> press Start, and practice. No account and no setup.
>
> TEMPLATES: OVER 50 READY-MADE TOOLS
> • Metronomes that drop out for a few bars, so you learn to keep time on your own
> • Metric modulation, offbeat clicks and tempo switches
> • Ear training: intervals, chord qualities, scale degrees and functional ear
> • A tuner, a looper and a takes recorder that keeps your recordings on your phone
> • Rhythm drills, a 16-step drum machine and play-along tracks in every key
> • Sight-reading, fretboard and theory drills
>
> COMMUNITY
> Browse practice tools other musicians built and shared. Rate them, report a problem, and add the ones you
> like to your library.
>
> YOUR LIBRARY
> Keep the tools you use most in one place, with your settings and progress. Sign in with Apple or Google to
> keep your library on all your devices, or practice as a guest and everything stays on this device.
>
> MADE FOR PRACTICE
> • Works with the microphone where a tool listens to you, and asks first
> • Tap the beat to see whether you rush or drag
> • Your recordings stay on your device
> • No ads

Optional line, only if Bryan wants it and App Review accepts it under 3.1.3 (nothing is sold, but it
points at the website): "Tools you make on practicelabmusic.com appear in your library when you sign in
with the same account." Leave it out of the first submission.

**What's New (version 1.0):** `First release.`

**Keywords (100 max, comma-separated, no spaces after commas; words already in the name or category are
indexed anyway, so they're left out):**

`metronome,ear training,tuner,rhythm,looper,intervals,chords,sight reading,guitar,piano,drums` (92)

## URLs, category and other fields

| Field                    | Value                                                                                                                                           |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Support URL              | `https://practicelabmusic.com/about#contact` (the About page's contact form; it's also reachable in the app from Settings → About)              |
| Marketing URL (optional) | `https://practicelabmusic.com`                                                                                                                  |
| Privacy policy URL       | `https://practicelabmusic.com/privacy` (update it first: [legal draft](app-store-legal-draft.md))                                               |
| Licence agreement        | Apple's standard EULA, unless Bryan prefers our Terms; the draft has the Apple section either way                                               |
| Primary category         | Music                                                                                                                                           |
| Secondary category       | Education                                                                                                                                       |
| Price                    | Free; no in-app purchases                                                                                                                       |
| Availability             | All countries, or start with a few. EU: the trader declaration (individual account, decided 6 December) needs a contact address that isn't home |
| Copyright                | `2026 <Bryan's legal name or business name>`: Bryan fills it in                                                                                 |
| Version / build          | 1.0 (1), from `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` in the Xcode project                                                              |
| Devices                  | iPhone and iPad (`TARGETED_DEVICE_FAMILY = 1,2`). Untick "Make this app available on Mac" (Apple silicon) and Vision Pro for v1                 |
| Sign-in required?        | No: every template and the Community work as a guest                                                                                            |

## Age rating answers

Apple's questionnaire (the 2025 version with 4+, 9+, 13+, 16+ and 18+). Answers as the app ships today:

| Question                                                                                                                                          | Answer                                                                                                                                                                                        | Why                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parental controls                                                                                                                                 | No                                                                                                                                                                                            |                                                                                                                                                                                                                                                                 |
| Age assurance                                                                                                                                     | No                                                                                                                                                                                            |                                                                                                                                                                                                                                                                 |
| Unrestricted web access                                                                                                                           | **No**                                                                                                                                                                                        | No browser and no address bar. Links to other sites open in an in-app Safari view, and a tool can only open a YouTube or TikTok search or video (`lab.openLink`). Bryan's call: if a reviewer reads the Safari view as web access, the answer becomes Yes (18+) |
| User-generated content                                                                                                                            | **Yes**                                                                                                                                                                                       | Community tools, ratings and reviews. Filtered by the publish check, reportable in the app                                                                                                                                                                      |
| Messaging and chat                                                                                                                                | **No, unless Live lessons ships switched on.** It is off behind Settings → Beta features. If the build lets a reviewer turn it on, answer Yes: it's a video call with chat between two people |
| Advertising                                                                                                                                       | No                                                                                                                                                                                            |                                                                                                                                                                                                                                                                 |
| Violence, sexual content, nudity, profanity, horror, drugs, alcohol, tobacco, gambling, contests, medical or treatment information, mature themes | None for every one                                                                                                                                                                            | Practice exercises only. User-made tools could contain anything; the publish check and reports cover that, and it's what the UGC answer is for                                                                                                                  |
| Loot boxes, simulated gambling                                                                                                                    | No                                                                                                                                                                                            |                                                                                                                                                                                                                                                                 |

**Expected result: 13+** because of user-generated content. Choose 13+ even if the questionnaire comes out
lower: the privacy policy says Practice Lab isn't aimed at children under 13. Plan item 4.7.5 (an age label
on each published tool and an age gate) isn't built; see [what's left](#before-submitting-whats-left).

## App privacy

The App Store's "nutrition label". It must match the app's privacy manifest
(`apps/mobile/ios/App/App/PrivacyInfo.xcprivacy`, added on this branch) and the privacy policy.

**Do you or your third-party partners collect data from this app?** Yes.

**Tracking:** No data is used to track you. No IDFA, no App Tracking Transparency prompt, no ad SDKs.
The app has **no analytics**: Google Analytics and the daily usage counters only run on the website (they
check the host, and the app's page is `capacitor://localhost`).

**Data linked to you** (all only for signed-in accounts, all for **App Functionality** only):

| Category     | Data type          | What it is                                                                                                                                                                 |
| ------------ | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contact info | Email address      | From Apple or Google sign-in (with Apple it can be a private relay address). Used for the account and the one welcome email. The optional reply email on the feedback form |
| Contact info | Name               | From Apple (first sign-in, if shared) or Google. Shown as your first name on what you publish                                                                              |
| Identifiers  | User ID            | The account ID                                                                                                                                                             |
| User content | Other user content | Saved tools and their versions, settings, progress, routines, ratings and reviews                                                                                          |
| User content | Customer support   | Feedback sent from the app's About page                                                                                                                                    |

**Not collected:** location, contacts, health, financial info, purchases (nothing is sold in the app),
browsing or search history, diagnostics or crash data (no crash SDK; App Store Connect's own crash reports
don't count), audio (the microphone is processed on the device, and recordings stay on the device),
photos, device ID, product interaction, advertising data.

**Guest mode:** without signing in nothing above is sent to us; data stays in the app on the device.

If the app later adds analytics, crash reporting, purchases or AI, update all three: the label, the
manifest and the policy.

## Export compliance, content rights, sign-in

- **Encryption:** `ITSAppUsesNonExemptEncryption = NO` is now in `Info.plist`, so uploads skip the
  question. The app only uses HTTPS from the operating system, which is exempt. No annual self-classification
  report is needed for exempt-only use.
- **Content rights:** "Does your app contain, show, or access third-party content?" **Yes:** Community
  tools made by users, and YouTube videos shown through YouTube's own embedded player in the looper and
  video tools. We have the rights we need through our Terms (user content) and YouTube's embed terms.
- **Sign in with Apple:** offered next to Google (4.8). Account deletion is in the app (Settings → Delete
  your account), asks the person to sign in again, and revokes the Apple sign-in (5.1.1(v)). **Revoking needs
  Bryan's A17** (the Apple key in Firebase) before submission.
- **Privacy manifest:** the app's own declares no required-reason APIs: none of the app's Swift or the
  Capacitor plugins it uses call them (checked: no `UserDefaults`, file timestamps, disk space, system boot
  time or keyboard list). Capacitor's own framework ships its own manifest.

## Screenshots

Taken 9 December 2026 in the iOS 27.2 simulator from this branch's build, signed out, light theme, status bar
set to 9:41 with full signal and battery. Saved as JPEG (App Store Connect takes PNG or JPEG) in
[`docs/app-store/screenshots/`](../app-store/screenshots/):

| Slot                                      | Device                | Size (pixels) | Files                                            |
| ----------------------------------------- | --------------------- | ------------- | ------------------------------------------------ |
| iPhone 6.9″ (required)                    | iPhone 18 Pro Max     | 1320 × 2868   | `iphone-6.9/01-library.jpg` … `04-community.jpg` |
| iPhone 6.5″ (optional once 6.9″ is given) | iPhone 11 Pro Max     | 1242 × 2688   | `iphone-6.5/…`                                   |
| iPad 13″ (required: the app runs on iPad) | iPad Pro 13-inch (M5) | 2064 × 2752   | `ipad-13/…`                                      |

Order: 1 Library, 2 Templates, 3 a tool (Gap Click Ramp, the two-minute timing drill), 4 Community. They
are plain screens: no captions or device frames yet. Captions are optional; if Bryan wants them, put short
lines above each screen ("Over 50 ready-made tools", "Keep time when the click drops out", …).

Two layout bugs turned up while taking them and are fixed on this branch: template rows were squeezed
two-up on Pro Max-width phones, and on iPad the Share and ? buttons sat on the status bar.

**How to retake them:** build the app for the simulator, copy the `.app`, add
`<script src="/shot.js"></script>` at the top of the copy's `public/index.html`, re-sign the copy with
`codesign --force --sign -`, install it, and for each page write
`localStorage.setItem("practice-lab:sign-in-offered","1");history.replaceState(null,"","/templates")` into
the installed copy's `public/shot.js`, relaunch and run `xcrun simctl io <device> screenshot`. The copy
is never shipped; it only opens the app on a page without the first-launch sign-in sheet.

## App Review notes

Draft for the "Notes" box in App Review Information:

> Practice Lab Music is a set of music practice tools. No sign-in is needed: every template (Templates tab)
> and every Community tool works as a guest. Sign in with Apple or Google is optional and keeps the library
> on all of a person's devices.
>
> About the practice tools (guideline 4.7): each tool is a small HTML5/JavaScript practice exercise that
> runs in a sandboxed iframe with no access to native APIs, the account or other tools. The app does not
> generate, download or run code that changes the app's features: the templates are bundled in the binary,
> and Community tools are reviewed by an automated check before they're published, can be reported from
> each tool's page (Report), and can be removed by us. The app has no AI features.
>
> Age rating and Community tools (guideline 4.7.5): the Community is rated 13+, the same as the app. The
> Terms of use say nothing beyond 13+ may be published, and each Community tool's page says "Rated 13+,
> checked before publishing". Publishing runs an automated check that blocks sexual content, graphic
> violence, hate, harassment and instructions for harm, and sends mild profanity to a person. Anyone can
> report a tool from its page (it leaves search and we're emailed at once) or block its creator, which hides
> their tools, reviews and comments.
>
> Optional features: Settings → Beta features turns on Calendar, Lessons, the YouTube library and Live
> lessons. They're off by default.
>
> To delete an account: Settings → Delete → Delete account. The app asks you to sign in again, then deletes
> the account and its data and revokes Sign in with Apple.
>
> Demo account: <Bryan creates a Google or Apple test account and puts it here, or writes "Sign in is
> optional; all features work without an account.">

**Contact:** Bryan's name, phone and email go in App Review Information (not in this doc).

## Before submitting: what's left

Fixed on branch `claude/app-store-prep` (code):

- `ITSAppUsesNonExemptEncryption = NO` in `Info.plist`.
- `UIRequiredDeviceCapabilities` is `arm64` (it said `armv7`, which no supported device has).
- An app privacy manifest, `PrivacyInfo.xcprivacy`, matching the label above.
- Delete account in the app no longer mentions credits, refunds or the OpenRouter key, and says either
  sign-in may ask again.
- Tool frames can no longer reach native code or the microphone, camera and motion sensors: only the app's
  own page can (4.7.2, the security finding in the plan). `MainFrameGuard` in `CapacitorView.swift`.
- Two layout bugs found in the screenshots (above).

Already in place: app icon (1024 × 1024, no transparency), launch screen (`LaunchScreen.storyboard` with
the splash image), account deletion reachable in the app (5.1.1(v)), Sign in with Apple (4.8), a contact
form in the app (Settings → About).

**Still open, code (not done here, each is its own piece of work):**

1. **Block a user (1.2, 4.7.1). Built** on branch `claude/app-review-ugc`: Block on a creator's tool page,
   their profile, and beside each review and comment. It hides that person's tools, posts, reviews and comments
   from the blocker; Settings → Account lists them with Unblock. Guests now see Report too (it asks them to
   sign in).
2. **Age labels (4.7.5). Built** on branch `claude/age-labels` (Bryan chose option A, 9 December): "Rated 13+,
   checked before publishing" on each Community tool page, and the Terms' Community rules say nothing beyond
   13+ may be published. Review notes above. If App Review asks for an age gate, option B in
   [app-store-age-labels.md](app-store-age-labels.md) is next.
3. **Universal links and the index of tools (4.7.4). Half built** on `claude/app-review-ugc`: the website serves
   `/.well-known/apple-app-site-association` (a rewrite to `app-links/apple-app-site-association.json`), and the
   app sends a website link to React Router. Still needed: the Associated Domains capability in Xcode (A22), which
   changes the App ID on developer.apple.com.
4. **Reports reach a person within 24 hours. Built** on `claude/app-review-ugc`: a report emails Bryan at once
   through the daily alert's Email Routing binding (`POST /free/report-alert`). Needs a Worker deploy.

**Still open, Bryan's:**

- **A17:** the Apple key in Firebase's Apple provider, so deleting an account revokes Sign in with Apple.
  Required by 5.1.1(v) before submitting.
- **A18:** the Google consent screen's app name.
- **Sign in with Apple email relay:** people who hide their email get a `privaterelay.appleid.com` address.
  The welcome email (Resend) reaches it only if the sending domain is registered under Certificates,
  Identifiers & Profiles → Services → Sign in with Apple for Email Communication. Without it the welcome
  email to those people bounces; nothing else breaks.
- **Home screen name:** "Practice Lab Music" is too long for the space under the icon (the simulator shows it
  squeezed together as "PracticeLabMusic"). Option: set `CFBundleDisplayName` to "Practice Lab" and keep
  "Practice Lab Music" as the App Store name. Bryan's choice.
- **Live lessons in the review build:** decide whether it stays reachable under Beta features (then the age
  rating's "Messaging and chat" is Yes) or is left out of the store build.
- Create the App Store Connect record, the TestFlight build, the demo account and the review contact.
- Publish the Terms and Privacy changes ([draft](app-store-legal-draft.md)) before the privacy policy URL
  goes in the listing.
