# App Store listing and submission answers

The first iOS listing for Practice Lab Music (`com.practicelabmusic.app`) went live with 1.0 on 16 December (174 countries). It was entered in App Store Connect on 9 December. The copy and review answers below are the submission record. [Submission checklist](../../human-tasks.md#a24) · [Published Terms and Privacy changes](../../archive/plans/phone-apps/app-store-legal-draft.md)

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

The promotional text and description below were corrected on 30 December 2026. They said over 50 tools; 19 are on the
templates list now (26 files, 7 of them [off the list](../../../templates/catalog-status.ts)), so they no longer give a
number. The App Store keeps the old words until Bryan enters these in App Store Connect: the promotional text at any
time, the description with the next version.

**Promotional text (170 max; can change without a new review):**

> Free practice tools: a metronome that drops out, an ear trainer, a tuner, a looper and rhythm drills.
> Open one and start practicing. No account needed.

**Description (4,000 max):**

> Practice Lab Music is a set of focused practice tools for musicians. Each one does one job well: open it,
> press Start, and practice. No account and no setup.
>
> READY-MADE TOOLS
> • A metronome that drops out for a few bars, so you learn to keep time on your own
> • A speed trainer that raises the tempo as you play, and grooves to use as the click
> • Ear training: intervals, chord qualities, scales and modes, and chord progressions
> • A tuner with a drone, and a looper that saves your mix as a WAV
> • Rhythm drills, a drum machine and a band that plays your chords in any key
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
| Privacy policy URL       | `https://practicelabmusic.com/privacy` (update it first: [legal draft](../../archive/plans/phone-apps/app-store-legal-draft.md))                              |
| Licence agreement        | Apple's standard EULA, unless Bryan prefers our Terms; the draft has the Apple section either way                                               |
| Primary category         | Music                                                                                                                                           |
| Secondary category       | Education                                                                                                                                       |
| Price                    | Free; no in-app purchases                                                                                                                       |
| Availability             | All countries, or start with a few. EU: the trader declaration (individual account, decided 6 December) needs a contact address that isn't home |
| Copyright                | `2026 <Bryan's legal name or business name>`: Bryan fills it in                                                                                 |
| Version / build          | 1.0, from `MARKETING_VERSION`; each upload takes a higher `CURRENT_PROJECT_VERSION`                                                             |
| Devices                  | iPhone and iPad (`TARGETED_DEVICE_FAMILY = 1,2`). Untick "Make this app available on Mac" (Apple silicon) and Vision Pro for v1                 |
| Sign-in required?        | No: every template and the Community work as a guest                                                                                            |

## Age rating answers

Apple's questionnaire (the 2025 version with 4+, 9+, 13+, 16+ and 18+). Answers as the app ships today:

| Question                                                                                                                                          | Answer                                                                                                                                    | Why                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parental controls                                                                                                                                 | No                                                                                                                                        |                                                                                                                                                                                                                                                                 |
| Age assurance                                                                                                                                     | No                                                                                                                                        |                                                                                                                                                                                                                                                                 |
| Unrestricted web access                                                                                                                           | **No**                                                                                                                                    | No browser and no address bar. Links to other sites open in an in-app Safari view, and a tool can only open a YouTube or TikTok search or video (`lab.openLink`). Bryan's call: if a reviewer reads the Safari view as web access, the answer becomes Yes (18+) |
| User-generated content                                                                                                                            | **Yes**                                                                                                                                   | Community tools, ratings and reviews. Filtered by the publish check. Published tools can be reported in the app; a review's writer can be blocked, but a review can't be reported yet                                                                           |
| Messaging and chat                                                                                                                                | **No.** Live lessons (a video call with chat) is left out of the iOS and Android apps (Bryan, 10 December); it stays on the website only. |
| Advertising                                                                                                                                       | No                                                                                                                                        |                                                                                                                                                                                                                                                                 |
| Violence, sexual content, nudity, profanity, horror, drugs, alcohol, tobacco, gambling, contests, medical or treatment information, mature themes | None for every one                                                                                                                        | Practice exercises only. User-made tools could contain anything; the publish check and reports cover that, and it's what the UGC answer is for                                                                                                                  |
| Loot boxes, simulated gambling                                                                                                                    | No                                                                                                                                        |                                                                                                                                                                                                                                                                 |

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

**Google Drive and Dropbox in My files** (built, switched off; [plan](../product/my-files-sync.md)): the answers above stay as they are when it is
switched on. Apple counts as collected what is sent off the device in a way that we or a partner can reach beyond the moment.

- **The files** go from the phone to the musician's own Drive or Dropbox and never through our server, so audio and other files stay "not collected".
- **Our server keeps** the account ID (declared above as User ID, linked, App Functionality) and an encrypted key for the connection. No
  email address or file name of theirs.
- **Change the sentence** "recordings stay on the device" above to "recordings stay on the device, or go to the person's own Google Drive or
  Dropbox if they connect it".

**Song Studio's separating and notes services: check the audio answer before submitting** (31 December 2026). "Not collected" for audio
holds only while no song leaves the phone. Modal, whose computers both services run on, can hold what was sent and what came back for up
to 7 days ([its security page](https://modal.com/docs/guide/security)), which is longer than the moment Apple allows.

- **The apps offer neither** (`SENDS_SONGS` in `apps/web/src/sandbox/media/stems/stems.ts`, 31 December 2026). They are built without the App Check
  key (`scripts/build-prod.mjs native`), and the Worker gives no ticket without App Check, so a press could only be refused. Audio stays "not
  collected". Tested in code, not looked at on a phone.
- **If App Check is made to work in the app** and the offers come back: declare audio, in the label, the manifest and the sentence "recordings
  stay on the device" above, before that build is submitted.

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
- **Privacy manifest:** the app's own declares the two required-reason APIs its Swift uses (checked 30 December
  2026): `UserDefaults` for the app's own settings (CA92.1) and the modification dates of the files in My files,
  inside the app's container (C617.1). No disk space, system boot time or keyboard list. Capacitor's own
  framework ships its own manifest. `ios-project.test.ts` compares it with the Swift.

## Screenshots

Taken 9 December 2026 in the iOS 27.2 simulator from this branch's build, signed out, light theme, status bar
set to 9:41 with full signal and battery. Saved as JPEG (App Store Connect takes PNG or JPEG) in
[`docs/app-store/screenshots/`](../../app-store/screenshots/):

| Slot                                      | Device                | Size (pixels) | Files                                            |
| ----------------------------------------- | --------------------- | ------------- | ------------------------------------------------ |
| iPhone 6.9″ (required)                    | iPhone 18 Pro Max     | 1320 × 2868   | `iphone-6.9/01-library.jpg` … `04-community.jpg` |
| iPhone 6.5″ (optional once 6.9″ is given) | iPhone 11 Pro Max     | 1242 × 2688   | `iphone-6.5/…`                                   |
| iPad 13″ (required: the app runs on iPad) | iPad Pro 13-inch (M5) | 2064 × 2752   | `ipad-13/…`                                      |

Order: 1 Library, 2 Templates, 3 a tool (Gap Click Ramp, the two-minute timing drill; the Timing Trainer since
11 December 2026, so screen 3 shows the old name until it is re-taken), 4 Community. They
are plain screens: no captions or device frames yet. Captions are optional; if Bryan wants them, put short
lines above each screen ("Ready-made practice tools", "Keep time when the click drops out", …).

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
> and Community tools can be reported from each tool's page (Report) and removed by us. The app has no AI features.
>
> Age rating and Community tools (guideline 4.7.5): the Community is rated 13+, the same as the app. The
> Terms of use say nothing beyond 13+ may be published, and each Community tool's page says "Rated 13+". An
> automated check reads most tools as they're published; it blocks sexual content, graphic violence, hate,
> harassment and instructions for harm, and sends mild profanity to a person. Anyone can
> report a tool from its page (it leaves search and we're emailed at once) or block its creator, which hides
> their tools, reviews and comments.
>
> Optional features: Settings → Beta features turns on Calendar, Lessons and the YouTube library. They're
> off by default.
>
> To delete an account: Settings → Delete → Delete account. The app asks you to sign in again, then deletes
> the account and its data and revokes Sign in with Apple.
>
> **Only from the release that has it switched on:** My files can sync with the person's own Google Drive or Dropbox (My files → Connect). It's
> optional, and only after they allow it in the system sign-in window. The files go straight to their storage; our server never receives
> them. It keeps an encrypted key that reaches only the files Practice Lab put there, so they don't have to allow it again every hour.
> Disconnect, on the same page, deletes that key, and so does deleting the account.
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

**Implemented for submission**

1. **Block a user (1.2, 4.7.1). Built** on branch `claude/app-review-ugc`: Block on a creator's tool page,
   their profile, and beside each review and comment. It hides that person's tools, posts, reviews and comments
   from the blocker; Settings → Account lists them with Unblock. Guests now see Report too (it asks them to
   sign in).
2. **Age labels (4.7.5). Built** on branch `claude/age-labels` (Bryan chose option A, 9 December): "Rated 13+"
   on each Community tool page (linking to the Terms), and the Terms' Community rules say nothing beyond
   13+ may be published. Review notes above. If App Review asks for an age gate, option B in
   [history](../../archive/plans/phone-apps/app-store-age-labels.md) is the fallback if a later review asks for an age gate.
3. **Universal links and the index of tools (4.7.4). Built:** the website serves
   `/.well-known/apple-app-site-association` (Apple's CDN has it), the app sends a website link to React Router, and
   `App.entitlements` has `applinks:practicelabmusic.com` (A22, 10 December).
4. **Reports reach a person within 24 hours. Built** on `claude/app-review-ugc`: a report emails Bryan at once
   through the daily alert's Email Routing binding (`POST /free/report-alert`).

**Account and listing setup**

- Bryan completed the Apple provider key (A17), the Google consent screen name (A18) and Apple’s relay registration for welcome email (A21) on 9 December. [Account checklist](../../human-tasks.md#a17)
- **Home screen name (decided 10 December):** "Practice Lab" under the icon (`CFBundleDisplayName`, Android
  `app_name`); "Practice Lab Music" stays the App Store name.
- **Live lessons (decided 10 December):** left out of the apps (`/live` is web-only in `app/features.ts`, and
  its Beta features switch isn't shown there), so "Messaging and chat" is No.
- ~~Create the App Store Connect record, the TestFlight build, the demo account and the review contact.~~
  Done 9 December: the record, listing, age rating 13+, App Privacy, price Free, review notes and contact
  are in App Store Connect. No demo
  account: sign-in is optional, and the notes point the reviewer to Sign in with Apple. 1.0 (29) was approved and released on 16 December. [Submission checklist](../../human-tasks.md#a24)
- The Terms and Privacy changes were published on 10 December. [Approved wording and publication adjustments](../../archive/plans/phone-apps/app-store-legal-draft.md#adjustments-when-published)
