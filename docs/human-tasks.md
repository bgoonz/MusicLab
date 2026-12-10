# Bryan's task list: things only you can do

_Compiled 7 December 2026 from a full sweep of `docs/` (111 files) plus the sessions' memory notes, then checked
against what is live: the Worker's secret list, `deploy-meta.json`, and merged branches. Items the docs still
call open but that are already done are listed at the bottom, so they don't come back._

**How it's ordered:** quick, high-impact things come first, and effort wins when impact and effort pull apart.
Anything with a deadline is in the dates table first. Testing that needs a real phone, two devices or your ears
is grouped into sittings, so one session clears many items. Tick items off here (`[x]`), or tell a session and
it will.

**Sessions:** when you finish something, say so in chat and the orchestrator will update this file, the
handoff and memory. Sessions add new human-only items here, not only in the handoff.

---

## Growth inputs AI needs from Bryan

- **Paused (10 Dec).** Bryan paused the Google Ads campaign until the product is better. Nothing to check while it's paused; [A5](#a5) waits until he turns it back on.
- **This week.** Supply aggregate Search Console landing page/query/device data, GA4 funnel and acquisition data, Ads delivery, and Stripe totals from the windows in the [first-week queue](plans/exposure-plan.md#phased-execution). Use an authorized session or exports with customer details removed. These inputs let AI reconcile the baseline without running a paid build or transaction.
- **At the first organic pilot.** Play the timing drill on an iPhone and Android handset, and approve the first three teacher invitations and tutorial separately. When a real participant tries the assignment, ask about the next lesson and request publishing permission separately if their words would help explain the workflow. [Teacher pilot](plans/tester-outreach.md#first-30-days-assignments-and-testimonials)

## Dates to know

| By                            | What                                                                                                  | Item      |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- | --------- |
| **paused 10 Dec** | Google Ads: paused by Bryan until the product is better; recheck when he turns it back on                     | [A5](#a5) |
| **by ~17 Dec**                | Submit the iPhone app for App Review (Apple's review slows 18–25 Dec)                                  | [A24](#a24) |
| **before 21 Dec**             | Search Console: which page brand searches land on (two weeks after the domain move)                   | [D3](#d3) |
| **31 Dec 2026**               | Free AI launch period ends; the cap becomes $15/month automatically (no action expected, just glance) | [G9](#g9) |
| **1 Jan 2027**                | Download the NJ Business Registration and Sales Tax Certificate (not mailed)                          | [A3](#a3) |
| **20 Jan 2027**               | First NJ ST-50 sales tax return (Q4 2026), even if $0                                                 | [B1](#b1) |
| **1 Feb 2027**                | Google Play trader status (only if you go ahead with Android)                                         | [F6](#f6) |
| **1 Mar 2027**                | Play shows an individual's address and phone, so get a non-home address first (Android only)          | [F6](#f6) |
| **~1 Apr 2027**               | Paid OpenRouter key expiry alerts start (by email)                                                    | [A2](#a2) |
| **31 May 2027**               | Paid OpenRouter key expires, or sooner if the $300 runs out                                           | [A2](#a2) |

---

## A. Quick and high impact (15 minutes or less each): do these first

<a id="a24"></a>

- [ ] **A24. Submit the iPhone app for App Review** (~20 min, free; submit by about 17 December, because Apple's review slows from 18 to 25 December).
  - Where it stands (9 December, evening): App Store Connect is filled in except **availability**. Done there: listing text, screenshots, subtitle, categories, content rights, age rating 13+, App Privacy (published), price Free, review notes, review contact, copyright, manual release. Build **1.0 (2)** (`d62350f1`, adds the microphone permission) is uploaded and goes on the version page in place of 1.0 (1). TestFlight's internal group "Me" gets every new build automatically. Nothing is submitted.
  - Steps:
    1. **Test 1.0 (2) on your iPhone** (TestFlight app › Practice Lab Music › Update). Open Gap Click Ramp: iOS should ask "Allow microphone?", and after you allow it the tool should hear claps. Also check that a template plays, that Sign in with Apple works, that a Community tool page shows "Rated 13+" with Report and Block, and that a practicelabmusic.com link sent to yourself opens in the app. If the microphone still fails, tell the orchestrator (it wants the Safari Web Inspector console from the phone).
    2. **Wait for the final review pass** that the orchestrator started on 9 December (functionality, speed, looks, tests, especially the microphone). If it changes the app, a session uploads 1.0 (3) and selects it on the version page; repeat step 1 on that build.
    3. **App Store Connect › Pricing and Availability › Set Up Availability.** Suggested: every country except **China mainland** (it needs a security assessment and an AI-services declaration we haven't done) and, unless you declare yourself an EU trader (the EU then shows your address and phone on the store page), the **EU countries**. This is your call.
    4. **App Store Connect › iOS App 1.0:** check the Build section shows the newest build, then **Add for Review**, answer Apple's last questions, and **Submit**.
    5. Review usually takes a day or two. Tell a session what Apple says; a rejection usually means a small fix and a new build. After approval, press **Release this version** (release is manual).
  - **On 1.0 (4), first the microphone and sound checks** in [iphone-mic-audio-checklist.md](plans/iphone-mic-audio-checklist.md#checks-on-10-3-about-20-minutes) (~20 min). They cover calibration (a failed one now has a **Details** button to screenshot), Gap Click Ramp's count-in with claps, the silent switch, headphones and Bluetooth, and the other 14 tools that listen while they play. These are the fix for "heard 2 of 8 clicks" and the silent count-in on 1.0 (2).
  - On 1.0 (5) and the website: [any tool after another app](plans/iphone-mic-audio-checklist.md#checks-on-10-5-any-tool-after-another-app-about-3-minutes) (~3 min): Looper Record, a metronome and a drone come back after another app, with no reload.
  - On 1.0 (5): also the [click and headphones tip](plans/iphone-mic-audio-checklist.md#checks-on-10-5-click-and-tip-about-2-minutes) (~2 min).
  - On 1.0 (5): also [leaving the app](plans/iphone-mic-audio-checklist.md#checks-on-10-5-leaving-the-app-about-2-minutes) (~2 min): record, go to another app, come back, Record again.
  - On 1.0 (5): the quiet-recording checks in [Checks on 1.0 (5)](plans/iphone-mic-audio-checklist.md#checks-on-10-5-about-3-minutes) (~3 min): the Looper should play back a soft voice clearly, with no distortion when loud.
  - Also on 1.0 (4): the Looper, takes and tuner checks in [More checks on 1.0 (4)](plans/iphone-mic-audio-checklist.md#more-checks-on-10-4-about-5-minutes) (~5 min). 1.0 (3) refused the microphone the second time a page opened it, which is the Looper error you saw.
  - On 1.0 (3), also run the seven phone checks in [app-review-risks.md](plans/app-review-risks.md#checks-only-a-real-iphone-can-do) (~10 min): the microphone prompt, turning it off in Settings, a call, headphones, the mute switch, the orange dot, and Export.
  - For sessions: `project.pbxproj` says build 3 (branch `claude/app-final-review-9f4a59`); the next upload after that must be 4 or higher.
  - Source: [app-store-listing.md](plans/app-store-listing.md#before-submitting-whats-left).


<a id="a1"></a>

- [x] **A1. Turn on the alert email** (done 9 December: Email Routing on, address verified, ALERT_TO and ALERT_FROM set, Worker `05cd0619` has the binding).
  - Steps:
    1. Cloudflare › practicelabmusic.com › Email › Email Routing: enable it.
    2. Add your address and click the link in Cloudflare's verification email.
    3. Run `wrangler secret put ALERT_TO` and `ALERT_FROM`.
    4. Tell a session. It adds the `[[send_email]]` binding and redeploys the Worker.
  - Why: until then, refund requests, card disputes, low OpenRouter credit and key-expiry warnings reach no one. The check only writes to the logs.
  - Source: [admin-alerts.md](features/admin-alerts.md).

- [x] **A20. Three App Store choices** (~10 min, free; details in `docs/plans/app-store-listing.md#before-submitting-whats-left`, on branch `claude/app-store-prep` until it's merged). (1) Approve or change the draft listing text and the Terms/Privacy draft (`docs/plans/app-store-legal-draft.md`). (2) The name under the app's icon: "Practice Lab Music" is too long there; keep it, or use "Practice Lab" under the icon and "Practice Lab Music" in the store. (3) Live lessons in the store build: keep them under Beta features (the age rating then counts video chat) or leave them out. (4) ~~Age labels for Community tools (App Review 4.7.5)~~ **decided 9 December: option A** (`docs/plans/app-store-age-labels.md`), built on branch `claude/age-labels`. **Decided 10 December:** listing text as drafted; "Practice Lab" under the icon, "Practice Lab Music" in the store; Live lessons left out of the apps (all in code and the listing doc); Terms/Privacy draft approved and published in `messages.ts` 10 December ("Yes, publish it"); goes live with the next app deploy.
- [x] **A22. Turn on universal links in the iPhone app** (done 10 December by a session at Bryan's request: `applinks:practicelabmusic.com` in `App.entitlements`; a device build with `-allowProvisioningUpdates` turned the capability on for the App ID, and the new profile allows it; Apple's CDN serves the file) (~5 min, free; after branch `claude/app-review-ugc` is deployed, so the website serves the file first). Xcode › open `apps/mobile/ios/App/App.xcworkspace` › target App › Signing & Capabilities › **+ Capability** › Associated Domains › add `applinks:practicelabmusic.com`. Xcode then turns the capability on for the App ID on developer.apple.com, which is why a session didn't do it. After that, a link to a Community tool or template opens in the app. Check: https://practicelabmusic.com/.well-known/apple-app-site-association shows the app's ID (it showed Firebase's empty file until `appAssociation: "NONE"` went into `firebase.json`, 10 December).
- [ ] **A23. Turn on 2-Step Verification for the Google account that owns Google Ads and Firebase** (~5 min, free; Google Ads 541-016-8637 suggested it, 10 December). Go to https://myaccount.google.com/security › 2-Step Verification › Get started, and pick a passkey or the Google prompt on your phone; save the backup codes somewhere safe. If it's already on, tick this. A session can't do it: it changes your account's security and needs your password and phone.
- [x] **A21. Let Apple's hidden-email addresses get the welcome email** (done 9 December: domain and welcome@ registered, both pass SPF) (~10 min, free). People who choose "Hide My Email" in Sign in with Apple get a relay address; Apple only forwards mail from domains registered with it. developer.apple.com › Certificates, Identifiers & Profiles › Services › Sign in with Apple for Email Communication › add practicelabmusic.com and the address the welcome email is sent from (Resend), then follow Apple's SPF/DKIM check. Without it, only that welcome email bounces.
- [ ] **A19. Delete the Hugging Face Read token** (~2 min, optional). AI-generated jam tracks are parked ("Band for now", 9 December), so the token made for testing isn't needed: huggingface.co/settings/tokens › delete it. The research and options (an own Space needs HF PRO, about $9/month) are in `docs/proposals/music-gen-plan.md` on branch `claude/music-gen-c13cb4`, kept unmerged.

<a id="a18"></a>

- [x] **A18. Name the app on Google's sign-in page** (done 9 December: "Practice Lab" and the metronome logo, verified and published) (~5 min, free). Google's sign-in screen in the app says "to continue to project-138237056136" because the OAuth consent screen has no app name. Google Cloud console (project practice-lab-dev-9d0aa3, your second Google account) › APIs & Services › OAuth consent screen › Branding: set the app name to **Practice Lab** (and optionally the logo and practicelabmusic.com links), then Save. Or tell the mobile app session it may do it.

<a id="a16"></a>

- [x] **A17. Register the Sign in with Apple key** (done 9 December: Bryan entered it in Firebase). Apple sign-in in the iPhone app already works without it (Bryan tested it, 9 December). The key is what lets Practice Lab cancel someone's Apple sign-in when they delete their account (App Review 5.1.1); without it that step quietly fails. Needed before App Store submission, and for Apple sign-in on the website later.
  1. On developer.apple.com › Keys, the form is already filled in ("Practice Lab Sign in with Apple", primary App ID `com.practicelabmusic.app`): click **Continue**, **Register**, then **Download**. The `.p8` file downloads only once, so keep an offline copy.
  2. Firebase console › Authentication › Sign-in method › Apple › OAuth code flow configuration: enter team ID `9DN5X6UGGU`, the **Key ID** and the `.p8` contents, then **Save**.
  - Details: [capacitor-app.md](plans/capacitor-app.md#sign-in-with-apple-required-and-on-the-website-too).

- [x] **A16. Turn on the welcome email** (~20 min, free). Done 9 December: Resend set up, domain verified, both secrets on the Worker, and Bryan's test sign-up got the email.
  - Steps (details in [welcome-email.md](features/welcome-email.md#bryans-setup-once-20-minutes)):
    1. Make a free Resend account (resend.com). Don't add a card: the free plan stops at 100 a day instead of charging.
    2. Resend › Domains › add `practicelabmusic.com`, and add the DNS records it shows in Cloudflare DNS (or use its Cloudflare auto-configure). Wait for **Verified**.
    3. Resend › API Keys › create one with **Sending access** for that domain.
    4. In your own terminal: `cd apps/worker && npx wrangler secret put RESEND_API_KEY`, then `npx wrangler secret put WELCOME_REPLY_TO` (the address replies should go to).
    5. Sign up with a test Google account and check the email arrives; Admin › Home › Welcome email counts it.
  - Why: new accounts get a short welcome with the Library, Templates, Community and their 2 free AI builds.

<a id="a2"></a>

- [ ] **A2. Check the paid OpenRouter key's headroom** (~5 min). Checked 9 December: $49.69 of $300 used, balance $86.95, auto top-up on.
  - Check usage: OpenRouter › Keys › "MusicLabPaidAutoTopUp". The docs disagree on whether $276 is used or left.
  - Make sure auto top-up is on, with its threshold above `UPSTREAM_LOW_USD`.
  - Why: when the limit runs out (31 May 2027 at the latest), paid AI stops for paying customers.
  - Sources: [credits.md](features/credits.md), [build-reliability.md](plans/build-reliability.md), notes/maintenance.md.

<a id="a3"></a>

- [ ] **A3. Download the two NJ documents** (Business Registration, Sales Tax Certificate of Authority) from the NJ portal (~10 min).
  - Deadline: before **1 January 2027**. They aren't mailed, and may not be retrievable later.
  - Source: notes/maintenance.md.

- [ ] **A4. Search Console** (~15 min).
  - Resubmit `sitemap.xml`. It now lists 66 page images.
  - URL Inspection → Request indexing for `/`, `/about`, `/guides` and a few practice pages (structured data now names each page's picture, live 8 Dec, app `61ed8590`).
  - Run the Rich Results Test on a practice page.
  - Use **Change of Address** from the old `web.app` property, if you haven't already.
  - Why: this speeds up thumbnails and the site icon (the globe you saw) after the 30 November domain move. Our side checks out (favicon, og:image, image sitemap, robots). Google's refresh usually takes 1–3 weeks. Reddit results take their picture from Reddit, not us.
  - If thumbnails still don't show 2–4 weeks after the recrawl: decide whether to put one visible picture back near the top of the homepage and About (you removed them 4–6 Dec). That's the strongest remaining signal.
  - Sources: [search-and-indexing.md](features/search-and-indexing.md); memory note on the domain switch.

<a id="a5"></a>

- [ ] **A5. Google Ads: check before restarting the campaign** (~20 min). **Paused by Bryan on 10 December until the product is better.** Account 541-016-8637, "Practice Lab Campaign", $50 for 5–30 Dec.
  - Is the ad approved and serving?
  - What networks, AI Max, bidding and conversion goals are actually serving? Compare them with the narrower proposal before deciding whether to change the running campaign. The $1.25 CPC in the pilot is an illustration, based on a $5 learning target and assumed 25% activation.
  - Is the backup payment method assigned?
  - Which Google Cloud payments profile does the account bill?
  - Delete the leftover Performance Max draft.
  - Why: otherwise the $50 can go to untracked traffic.
  - Source: [google-ads.md](features/google-ads.md).

- [ ] **A6. Firestore 30-day deletion for live lessons** (~10 min): run the one `gcloud` TTL command in Google Cloud Shell.
  - Why: the privacy policy already promises 30-day deletion, but nothing enforces it yet.
  - Sources: [security/remaining.md](security/remaining.md), [live-lessons.md](features/live-lessons.md).

- [ ] **A7. Approve the page-help privacy sentence** (~10 min). It's `PAGE_HELP_PRIVACY_DRAFT` in `apps/web/src/legal/messages.ts`.
  - Why: the "?" help chat is built and deployed, but stays off until you approve this sentence.
  - Source: [page-help-chat.md](plans/page-help-chat.md).

- [x] **A8. `OPENROUTER_MANAGEMENT_KEY`** (done 9 December 2026: Bryan set the secret) (~10 min): create a management key at openrouter.ai → Settings → Management keys, then in your own terminal run `cd apps/worker && npx wrangler secret put OPENROUTER_MANAGEMENT_KEY` (it isn't set today).
  - Why: without it the Worker can't see the shared account balance, only the paid key's own limit. On 8 December the account fell to $2.82 and paid requests failed instead of pausing. Until it's set, admin Home and the daily alert warn "account balance not visible".
  - Sources: [credits.md](features/credits.md#money-limit-or-moderation-refusal-8-december-2026), [admin-panel.md](proposals/admin-panel.md), [bug-hunt](plans/bug-hunt-2026-12-06.md).

- [ ] **A9. `PRACTICE_CODE_SECRET`** (~5 min): run `wrangler secret put PRACTICE_CODE_SECRET` with any long random string (it isn't set today).
  - Why: teachers' completion codes can't be verified on the live site without it.
  - Source: [teaching-and-lessons.md](proposals/teaching-and-lessons.md).

- [ ] **A10. GA4 key events** (~10 min, once the data appears). Property 566350845, on your second Google account.
  - When `free_builds_used` and `begin_checkout` show under Admin › Events, star both as key events.
  - In Google Ads: Goals › Conversions › Import › GA4 › `begin_checkout`, set as **Secondary**.
  - You already OK'd this. It's only waiting for the events to arrive.
  - Source: memory note on the GA key events.

- [ ] **A11. Say when and where the build-reliability check may read D1** (~2 min). It's a read-only look at failed builds since the 7 December deploys.
  - Source: [session-handoff.md](session-handoff.md), Open tasks.

- [ ] **A25. Build-quality numbers and four GA4 dimensions** (~20 min, after the delivered-stage deploy; free). Investigation 03 needs aggregate counts only: the Admin → Growth by-day grid, three GA4 Explore tables, and three read-only D1 queries (the same OK as A11 covers them). The exact list and SQL are in [03-build-quality.md](investigations/03-build-quality.md#3-what-i-need-from-bryan-aggregates-only-nothing-here-has-been-read).
  - In GA4 (property 566350845) › Admin › Custom definitions, add event-scoped dimensions `path`, `step`, `stage`, `next`, so the new `build_delivered` / `build_delivery_failed` events can be broken down. A session can't: it's a GA change.
  - Source: Investigation 03 wave 1, 10 December.

- [ ] **A12. Give four tools their picture** (~5 min). (Its first part, a question in "Make the UI impeccable", went away with that chat; the UI polish is live.)
  - Sign in as yourself and open the four tools that still have no picture: the "From Community" Fretboard Intervals copies `04b3fa` and `3f1a62`, `chord-play-along-0ee3f3`, and `unkink-log-a18947`. Opening them gives them a picture.

- [ ] **A13. Narrow the GitHub feedback token** (~10 min).
  - Make it issue-creation only, on this one repository.
  - Note its expiry date here, so it gets renewed before feedback quietly stops becoming issues.
  - Sources: [security/remaining.md](security/remaining.md), [13-integrated-services.md](code-architecture/13-integrated-services.md).

- [ ] **A14. Close GitHub issue #12** (~5 min). The "$5 pack charged $5.33" report is the tax-inclusive price, which is now live. Reply and close.

- [x] **A15. Approve worktree and branch housekeeping** (done 9 December: the 10 worktrees removed, their branches kept; backup in `~/Documents/Music-Tool-backups/worktrees-2026-12-09`) (~2 min). These worktrees hold only work that is merged into `main` and live, and no open chat uses them (checked 9 December ~21:00): `ai-auto-model-progress-a899f9`, `app-review-ugc`, `e2e-three`, `fretboard-two-octaves`, `music-gen-34b074`, `paid-hold`, `randomizer-musical`, `template-competitors`, `tool-memory`, `tools-page-polish`. Say "OK to clean up" and a session removes them with their branches.
  - A session backs them up to a bundle first, as on 6 and 7 December.

## B. Money and legal with fixed dates (short, but can't slip)

<a id="b1"></a>

- [ ] **B1. File the NJ ST-50 every quarter, including $0 quarters** (~30–60 min each). The totals are in Stripe Tax › Reports.
  - The first one is Q4 2026, due **20 January 2027**.
  - Add the liabilities to Gov2Go reminders.
  - Why: Stripe collects the tax but doesn't file it, and missed filings bring penalties.
  - Sources: notes/maintenance.md, [billing-and-plans.md](proposals/billing-and-plans.md).
- [ ] **B2. Check a real invoice PDF and the refund path in Stripe** (~30 min): the tax-inclusive invoice wasn't checked in the sandbox.
  - Source: [billing-and-plans.md](proposals/billing-and-plans.md).
- [ ] **B3. Live-lesson recording consent** (~1–2 h, possibly a lawyer). Today only a banner tells the other person about recording. Some places require everyone's consent, and Chrome's transcript sends audio to Google.
  - Decide whether the Terms or Privacy wording needs changing, or whether calls need an explicit consent step.
  - Source: [live-lessons.md](features/live-lessons.md).

## C. Test sittings: batch these (real phones, two devices, ears)

Each sitting clears many items. Do them in this order, since earlier sittings cover the parts of the site people
pay for or land on.

- [ ] **C1. Phone sitting, about 1 hour, with an iPhone (Safari) and an Android phone (Chrome).** Use the live site, signed out first, then signed in.
  - The silent-bar drill, opened the way the ads open it: hear the click drop out and come back, then stop and start again. Note the phone model and browser.
  - Google sign-in as the first tap of a fresh visit, and again on a returning visit.
  - **"Sign in to keep your score"**: finish a scored run signed out, sign in from the card, and check the score carried over.
  - Re-sign-in before deleting an account (use a throwaway account), Stop sharing, and the Share sheet.
  - The record gate and first take on a slow connection, and the Looper with headphones.
  - The inline Buy button, and checkout with App Check. A real purchase also confirms the GA4/Ads `purchase` event.
  - Score Player pinch zoom, the Tab Riff Trainer editor, wake lock, typing a tempo, taps not registering as swipes, full screen, Reset, `.ics` import, and YouTube, TikTok and Facebook links.
  - Sources: [performance-next.md](plans/performance-next.md), [mobile-performance.md](plans/mobile-performance.md), [exposure-plan.md](plans/exposure-plan.md), handoff Open tasks 8, 10 and 12.
- [ ] **C2. Two-device live lesson, about 45 minutes: two Google accounts, ideally a computer and a phone on two different networks.**
  - Camera, mic, the pre-call check, and "Play a test sound" (it should come through the headphones, not the room).
  - The shared metronome in time on both ends.
  - Transcript opt-in, the recording notice, and recording in Chrome and Safari, including closing the tab mid-recording.
  - **The new pop-out window**: browse to another page mid-call, drag the window, use Back to lesson, and End.
  - Reload each side mid-call, and screen share.
  - An iPhone or iPad in full screen, and desktop Safari with a real camera.
  - Source: [live-lessons.md](features/live-lessons.md), its manual checklist and "still for a person" list.
- [ ] **C3. Listening sitting, about 1–2 hours, on headphones or speakers.**
  - Backing styles: country, funk, two-beat bass, Jam Tracks feel, and the Chart Play-Along examples.
  - Practice-speed presets at half speed, SDK effects (balance, drive loudness) and Vocal Warm-Ups with a real voice.
  - The vibrato coach sung live, and the tuner on a real instrument.
  - Strum a real chord into "Check my chord" and Song Chord Map.
  - The competitor-research templates once deployed: pure vs equal drones, subdivisions, and interval and chord ear v4.
  - Group D templates (polyrhythm, functional ear, chord-change minute, sight-reading).
  - Sources: handoff Open tasks 15 and 17, [template-competitor-research.md](plans/template-competitor-research.md), history/autonomous-tasks.md.
- [ ] **C4. Hardware and files sitting, about 45 minutes.**
  - A USB MIDI keyboard in wait mode.
  - Real Guitar Pro files (GP3/4/5/GPX/GP8) and text tabs.
  - A teacher's real `.mxl` file.
  - About 10 of your own recordings with chords marked by hand, for Song Chord Map.
  - The Looper and takes through a real audio interface.
  - Sources: [song-chord-map-robust.md](plans/song-chord-map-robust.md), history/plans/alphatab-spike.md.
- [ ] **C5. Staff sitting, about 30 minutes, signed in as staff.**
  - Admin Home, Money, People and Growth; the AG Grid tables with real rows; the billing history panel.
  - The Page help table, and one real admin-chat question (it spends up to $10 a month).
  - Press Admin › Growth › "Tell search engines" once, then check Bing's IndexNow report the next day.
  - Send one real feedback message, to check the email and GitHub-issue split.
  - Feedback rewards end to end, with a second account.
  - Sources: [ag-grid-tables.md](archive/ag-grid-tables.md), [admin-and-operations.md](proposals/admin-and-operations.md), handoff Open task 16.
- [ ] **C6. Accessibility sitting, about 1 hour, on a phone with VoiceOver.**
  - `<lab-staff-input>`, the lyrics lanes and the staff.
  - Routine Play scrolling, export and save, and markers on real video embeds.
  - Bluetooth and MIDI disconnects.
  - Sources: [ux-and-accessibility.md](proposals/ux-and-accessibility.md), history/pending-work-branches.md (phase 20 checklist).

- [ ] **C7. iPhone app after the plugin fix** (~5 min, next iOS build after the 9 December security audit).
  Tools can no longer call the app's native code; the app's own page still can. On the phone, check that these
  still work:
  - Google and Apple sign-in;
  - the splash screen goes away;
  - a tool's **Open in new tab** (YouTube search) opens the browser sheet;
  - haptics.
  - Source: [audit finding 1](security/audit-2026-12-09.md#1-medium-fixed-in-the-iphone-app-a-tool-could-call-any-native-plugin).
- [ ] **C8. First-practice study sessions** (8 × 10–15 min, investigations 01 and 05; added 10 Dec). Adult musicians new to Practice Lab, on their own iPhone or Android phone, signed out: four start on the homepage, four on the Gap Click link, plus Video Loop and Interval Ear for anyone with time left. Everything you need (links, word-for-word script, worksheet, a notes template with nothing identifying) is in the [study kit](investigations/01-05-study-kit.md). Only you can recruit and run them. Also covers the real-device checks the preflight couldn't: hearing the click on a phone speaker, mic allow and deny with the tap pad still working, and a real YouTube or TikTok clip in Video Loop. Then a session reads the worksheet against the [copy proposals](investigations/01-05-copy-proposals.md).

## D. Short dashboard and setup work (15–60 minutes, medium impact)

- [ ] **D1. TURN relay** (~20–30 min): create a Cloudflare Realtime TURN key, then run `wrangler secret put TURN_KEY_ID` and `TURN_KEY_API_TOKEN` (neither is set). Then make one call through the relay.
  - Why: calls on networks that block direct connections fail today, and the paid relay can't be sold.
  - Sources: [live-lessons.md](features/live-lessons.md), [13-integrated-services.md](code-architecture/13-integrated-services.md).
- [ ] **D2. GA4 cleanup** (~20 min).
  - Register `exercise_slug` as a custom dimension.
  - Make `practice_activated` count once per session.
  - Reconcile the `exposure_preflight` QA sessions, and start the 7-day organic baseline report.
  - Remove the unrelated 2023 `lambda-prep` link.
  - Source: [exposure-plan.md](plans/exposure-plan.md).
    <a id="d3"></a>
- [ ] **D3. Search Console recheck, around 21 December** (~15 min).
  - Which page do brand searches land on now?
  - Check the Page indexing report.
  - Run a `site:practicelabmusic.com` search.
  - Source: handoff Log.
- [ ] **D4. Bing** (~15 min).
  - Recheck `/community` in URL Inspection.
  - Look at the Search Performance and AI Performance reports.
  - Check the IndexNow report. Deploys now ping IndexNow automatically.
  - Source: [search-and-indexing.md](features/search-and-indexing.md).
- [ ] **D5. Compare the live config with the repo, once** (~1 h).
  - In the Firebase console: Firestore rules, TTL and App Check enforcement.
  - Also the Cloudflare, Stripe, OpenRouter and GitHub settings. They have never been opened for a check.
  - Sources: [security/audit-2026-12-01.md](security/audit-2026-12-01.md), [mobile-performance.md](plans/mobile-performance.md).
- [ ] **D6. Firestore quota** (~10 min to decide). The Admin page has shown "Quota exceeded" on the free Spark plan.
  - Decide whether to move to the pay-as-you-go Blaze plan with a budget alert.
  - Source: handoff Log.
- [ ] **D7. Add the canonical site link to the GitHub repo description and your social profiles** (~15 min).
  - Source: [growth-and-search.md](proposals/growth-and-search.md).
- [ ] **D8. Ask the three "Fretboard Intervals" publishers** to make their tools distinct or merge them (~15 min). The duplicates hurt search.
  - Source: [search-and-indexing.md](features/search-and-indexing.md).
- [ ] **D9. Practice-page exports for investigations 01 and 05** (~30 min; added 10 Dec). Aggregate only, customer details removed:
  - **Search Console**, last 28 days, for `/practice/metronome-with-silent-bars`, `/practice/loop-tiktok-instagram-video` and `/practice/interval-ear-training`: page × date × device clicks and impressions, then the queries for each page. In particular: do Instagram-loop searches land on the Video Loop page (its title doesn't say Instagram)?
  - **GA4**, same 28 days: sessions by landing page, date, source/medium and device, plus `practice_start` / `practice_activated` counts.
  - **After the investigation 01/05 branch is deployed:** register `exercise`, `entry` and `template_version` as event-scoped custom dimensions, and check one `practice_begin` / `practice_qualified` arrives in DebugView or Realtime (a tagged study or QA visit). Don't mark them key events yet.
  - Source: [investigation 05, measurement plan](investigations/05-practice-discovery.md#measurement-plan).

## E. Decisions: one sitting each (5–30 minutes), product and risk

Quick yes/no calls a session can act on straight away. Sessions can bring these to you as a form.

- [ ] **E1. Bug-hunt items still open:**
  - a non-JSON `/credits` answer skips the fallback (N);
  - takes copied from the community lose their restriction;
  - takes are keyed by device, not account;
  - App Check tokens aren't limited-use;
  - planner and page help accept a cut-off reply;
  - `/free/moderate` has no per-user rate limit.
  - Source: [bug-hunt-2026-12-06.md](plans/bug-hunt-2026-12-06.md).
- [ ] **E2. Security product calls:**
  - a non-AI publish gate, and mandatory vs advisory moderation;
  - reviewing feedback before it becomes a public issue;
  - author names taken from profiles;
  - separate admin roles, with a fresh sign-in for sensitive actions;
  - an account-deletion job that removes rooms, recaps, comments and likes;
  - session-only OpenRouter keys;
  - when to **enforce the CSP** (someone watches the live console first).
  - Sources: [security/remaining.md](security/remaining.md), history/roadmap.md.
- [ ] **E3. Free AI budget.** Stay at $15/month, or spend $75–250/month as acquisition cost.
  - Source: [competition-and-monetization.md](plans/competition-and-monetization.md).
- [ ] **E4. More ad spend.** The $150 Google Search pilot (plus a $150 reserve) is unfunded, and Reddit Ads is linked but has no approved spend. The current budget is about $50 to 5 January.
  - The pilot's gate: the real-phone sitting C1 and GA4 attribution pass first.
  - Sources: [exposure-plan.md](plans/exposure-plan.md), [growth-and-search.md](proposals/growth-and-search.md).
- [ ] **E5. Approve the paid benchmark** of the new models (`npm run bench`), and how much it may spend.
  - Source: handoff Open task 5.
- [ ] **E6. One paid build with Worker logs** (about $1), to find out why OpenRouter reports no cost for some paid calls. Those calls are now charged nothing.
  - Source: [build-reliability.md](plans/build-reliability.md).
- [ ] **E7. Feature flags.**
  - Turn page help on once A7 is done and a staff trial has been run.
  - Turn `profiles` on once the author-name fix and an end-to-end trial are done.
  - Decide whether to keep `audio` hidden.
  - Sources: [page-help-chat.md](plans/page-help-chat.md), [community-and-social.md](proposals/community-and-social.md).
- [ ] **E8. Feedback rewards:** keep or remove the current announcement, and republish it if the button isn't showing.
  - Source: handoff Open tasks.
- [ ] **E9. Score Player:** is cloud storage for scores worth the cost (Pro or Teacher only)? Should phases 1–5 be free, or recording sync behind Pro?
  - Source: [score-player.md](plans/score-player.md).
- [ ] **E10. Song Chord Map:** is a paid server-side model worth it? Check Essentia.js's AGPL licence before using it.
  - Source: [song-chord-map-robust.md](plans/song-chord-map-robust.md).
- [ ] **E11. Template merges.** Friction review section 8 lists overlapping templates; decide which to merge.
  - Source: [friction-review.md](plans/friction-review.md).
- [ ] **E12. iPhone review proposals not built yet:**
  - a Templates "Recently opened" strip;
  - Community cards two across;
  - the planner collapsible;
  - the Workshop with the tool first on phones;
  - the rhythm chart folded;
  - answer buttons only after Start;
  - a larger key-signature staff;
  - slider fill;
  - the faint disabled buttons.
  - Also the Apple report's "six larger bets".
  - Sources: [iphone-review.md](plans/iphone-review.md), handoff Open task 11.
- [ ] **E13. zod to zod/mini** (about a week of session work for speed): approve or defer.
  - Source: [performance-next.md](plans/performance-next.md).
- [ ] **E14. Admin panel leftovers:**
  - ranked ideas 7 and 9–14;
  - whether the panel may ever start a refund itself (the default is no);
  - a GA4 Data API credential (deferred).
  - Source: [admin-panel.md](proposals/admin-panel.md).
- [ ] **E15. Hosting rules:** a `/social/**` cache header (a 1-day stale picture or no-cache), and leftover root files (`app/`, `dist/`, `firebase-debug 2.log`) that can be deleted.
  - Sources: [performance-next.md](plans/performance-next.md), [02-repository-map.md](code-architecture/02-repository-map.md).
- [ ] **E16. Open Music Theory proposal (Cursor):** commit it or drop it once it's written.

- [x] **E17. Cancelled paid builds** (decided 9 December: (b), a daily limit, 3 uncharged cancelled or failed paid builds per account; **built 10 December** on `claude/e17-cancelled-build-cap-980dc2`, goes live with the next Worker and app deploy) (security audit, 9 December). Cancelling or dropping a paid build charges
  the user nothing, but the paid OpenRouter key has paid for the tokens used. Someone can repeat that to spend the
  key. Pick one:
  - (a) charge what a cancelled run cost, capped at the hold, and say so on the cancel button;
  - (b, suggested) allow a few uncharged failed or cancelled paid runs per account a day, then refuse until
    tomorrow. Normal use doesn't change.
  - Source: [audit finding 2](security/audit-2026-12-09.md#2-medium-fixed-a-cancelled-paid-build-is-free-for-the-user-not-for-us).
- [ ] **E18. Take your email out of the code** (security audit, 9 December). Your Google address is written into
  `firestore.rules` and the app's JavaScript (the admin check). Anyone reading the site's code can see it. It isn't a
  way in, but it is a phishing target. Say yes, and a session will:
  - add you to `admin/config.adminEmails` (a live Firestore write, so it needs your OK);
  - then remove the literal from the rules and the app.
  - Source: [audit finding 6](security/audit-2026-12-09.md#6-low-for-bryan-the-owners-email-address-is-in-the-code).
- [x] **E19. Token-spend pilot: ran 10 December** with Bryan's OK ("$15 cap, lighter models"): Sonnet 5.5 and Haiku 5.5 at medium effort, full prompt vs `curated-v1`, 12 fixtures each, on a separate OpenRouter key with a $15 total limit. **Spent $8.22** (OpenRouter's count; $8.30 by reported call costs) of $15. All 48 tools built; the smaller prompt cost about half on both models. Results and blind rating: Admin → System → Prompt comparison ([proposal](proposals/reduce-ai-token-spend.md#pilot-results-10-december)). Bryan rated all 24 pairs blind: smaller prompt better in 5, full in 6, the same in 13 (all 10 edits and repairs the same). **Still Bryan's:** which tools, if any, to publish (Publish… on each tool), and whether to run the next step (a larger comparison or an internal canary). Original ask, kept for reference: **E19. Token-spend pilot** (Investigation 07, 10 December). A smaller builder prompt (13 examples instead of 50, 61% less text) against today's, on 12 synthetic tools, same model. Estimate about $14, proposed hard cap **$40** (the runner stops before passing it), on the **paid** OpenRouter key ($300 total, expires 31 May 2027), never the free one ($15/month). Then about 45 minutes of blind review of 24 tools. Say yes with a cap, and a session runs `npm run bench -- --cap-usd <cap>`.
  - Also decide: may per-build call records (model, tokens, cost; no prompts or code) be stored for hosted builds, and for how long?
  - Source: [pilot plan](proposals/reduce-ai-token-spend.md#priced-pilot-plan-for-bryans-decision-not-run).

## F. Bigger pieces (hours to days): high impact, more effort

- [ ] **F1. Email the three drum educators** (~45 min; the notes are drafted): That Swedish Drummer, Confident Drummer and Drum Ambition. Start with a teacher you know, if there is one.
  - Source: [exposure-plan.md](plans/exposure-plan.md).
- [ ] **F2. Reply to comments on the three Reddit posts** (r/alphaandbetausers, r/SideProject, r/IMadeThis) and note device feedback.
  - Decide whether to post the generic draft in [reddit-post.md](plans/reddit-post.md).
  - Source: [outreach-posting-log.md](plans/outreach-posting-log.md).
- [ ] **F3. OSMD "Built with" showcase pull request** (~20 min): the fork is ready. Upload the screenshot and logo, then open the upstream pull request.
  - Source: [tester-outreach.md](plans/tester-outreach.md), item 141.
- [ ] **F4. Pricing: Pro (~$6/month) and Teacher (~$15/month)** (1–2 h to decide, then 30 min in Stripe).
  - Decide what each includes, whether to offer a trial, and student-pays.
  - Then a **10–20 teacher pilot**, which is your best first paying customer.
  - Sources: [competition-and-monetization.md](plans/competition-and-monetization.md), [billing-and-plans.md](proposals/billing-and-plans.md).
- [ ] **F5. Policies before the Teacher plan and international sales** (hours, possibly a lawyer):
  - minors and student accounts (only parents or teachers pay; data rules);
  - VAT and international tax from the first non-US sale;
  - later, FERPA and COPPA if schools ask;
  - CAN-SPAM (a postal address and opt-out) before any marketing email;
  - FTC disclosure of any paid creator endorsements.
  - Sources: [billing-and-plans.md](proposals/billing-and-plans.md), [exposure-research.md](plans/exposure-research.md).
    <a id="f6"></a>
- [ ] **F6. Mobile app track**, only if you're going ahead. Decided so far: Capacitor, Library/Community/Templates only, no AI builder, individual developer accounts.
  - Accounts and tools:
    - ~~Sign in to Xcode with your Apple ID.~~ Done 8 December: Xcode sees the paid individual team.
    - Create the App Store Connect record.
    - Open a Google Play Console account ($25 plus an identity check).
    - Recruit 12–20 Android testers for the 14-day closed test. This is the longest wait in the plan.
    - ~~Register your iPhone for development.~~ Done 8 December: Developer Mode on, the app installs on it.
    - Install Android Studio. Have a real iPhone, an Android phone, wired and Bluetooth headphones and a MIDI keyboard ready.
  - Decisions: the open Capacitor questions #3, #5–#13 ([capacitor-app.md](plans/capacitor-app.md) decisions table). The **bundle ID is permanent**.
  - Name: check "Practice Lab Music" is available as an App Store name and as a trademark.
  - Before **1 Feb 2027**: declare Play trader status.
  - Before **1 Mar 2027**: get a non-home address (P.O. box or virtual).
  - Console setup:
    - Firebase iOS and Android apps, App Attest, Play Integrity and SHA-256 keys;
    - the API key's restrictions, and Formspree's allowed domains;
    - ~~Sign in with Apple Services ID and App ID~~ (done 9 December); the key is [A17](#a16).
    - ~~Native sign-in in the iOS app~~ (done 9 December: Apple and Google, offered at first launch; Bryan tested it on his iPhone). Next for the app: the App Store Connect record, then TestFlight.
  - Signing: an App Store Connect API key, a fastlane match passphrase, and the Android keystore with an offline backup.
  - Later:
    - the Phase 1 spike on real phones (days);
    - Apple's free-apps agreement;
    - Terms and Privacy changes, store listings, privacy labels and Data safety;
    - age ratings, a demo account, screenshots, TestFlight and Play closed test reviews, and launch posts.
  - Sources: [capacitor-app.md](plans/capacitor-app.md), [mobile-app.md](plans/mobile-app.md).
- [ ] **F7. Content to publish:**
  - two 15–25 s vertical clips (silent click, four-second lick) and a YouTube Short;
  - a DEV article on the metronome with intentional silence (needs your sign-in);
  - a Medium lesson on keeping time through rests.
  - Source: [tester-outreach.md](plans/tester-outreach.md).
- [ ] **F8. Forum and teacher permission asks:**
  - Drummerworld, TalkBass, Jazz Guitar Online;
  - Midnight Music and Confident Drummer;
  - about 12 independent teachers, in batches.
  - Sources: [tester-outreach.md](plans/tester-outreach.md) "Start here", [exposure-plan.md](plans/exposure-plan.md).
- [ ] **F9. The rest of the 150-destination outreach checklist:**
  - forums, Discord servers, educator associations and publishers;
  - article sites, social, AI directories, NYC groups, pedagogy journals;
  - directories: AlternativeTo, WebCatalog, SaaSHub, Peerlist and others;
  - Product Hunt, once the builder demo is solid and you can answer comments that day;
  - r/VibeCodeDevs, which requires a human-written post.
  - All permission-first.
  - Source: [tester-outreach.md](plans/tester-outreach.md).
- [ ] **F10. Usability tests:** watch 5–8 people try a first visit, then three a month.
  - Paid tester services (BetaList, Maze, UserTesting and others) are a spend decision.
  - Sources: [ux-and-accessibility.md](proposals/ux-and-accessibility.md), [tester-outreach.md](plans/tester-outreach.md).
- [ ] **F11. Home page simplification:** pick "the one job", approve the new order and the removals, then sign off.
  - Source: [home-page-simplification.md](plans/home-page-simplification.md).
- [ ] **F12. Pick what to build next** from the ranked proposals list (39 rows), and approve starting the routine editor and lesson-context plan.
  - Sources: [proposals/README.md](proposals/README.md), [routine-editor-and-lesson-context.md](plans/routine-editor-and-lesson-context.md).
- [ ] **F13. Dev environment:** a second Firebase project, Stripe test mode, a $5 OpenRouter dev key, and the dev host and privacy choice.
  - Why: tests would stop touching real money and real users.
  - Source: [dev-environment.md](plans/dev-environment.md).
- [ ] **F14. Credit economics, later:** grow the free pool with revenue, and pay OpenRouter from the Stripe balance (a Stripe Issuing card).
  - Source: [credits.md](features/credits.md).

## G. Recurring (put these on a calendar)

- [ ] **G1. Daily until 30 Dec, about 10 min: Google Ads.** Cost against the $50, search terms, network and device, and outcomes. Near the end, reconcile the final bill.
- [ ] **G2. Weekly, about 15 min: money.** Stripe payments, webhook deliveries, `refund_requests` and `credit_shortfalls`.
- [ ] **G3. Weekly, about 15 min: search.** Search Console impressions and queries, Bing Search and AI Performance, and the weekly scorecard (Ads, GA4, Stripe, admin counters).
- [ ] **G4. Every few weeks, about 15 min: ask Google AI mode, ChatGPT and Perplexity** about "practice lab music" plus a feature, and keep a dated log.
- [ ] **G5. Monthly, about 5 min: OpenRouter.** The paid key's total and expiry, and the free key's $20/month limit staying above the $15 cap.
- [ ] **G6. Quarterly: NJ ST-50** ([B1](#b1)).
- [ ] **G7. As alerts arrive** (once A1 is done):
  - refund requests: refund in Stripe, then Admin › Money › Mark refunded;
  - **card disputes**: answer in Stripe before each deadline;
  - credit shortfalls: write off or adjust;
  - feedback rewards: Award or Not used;
  - community reports: Admin › Moderation, within 24 hours (also an App Store rule if the app ships).
- [ ] **G8. Daily while posts are live, about 15 min:** reply to comments on Reddit and forums, and update the posting log.
      <a id="g9"></a>
- [ ] **G9. 31 Dec, 2 min:** glance that the free AI cap moved from the launch counter to $15/month.
- [ ] **G10. As sales grow:** register with Stripe Tax in new jurisdictions when you cross their thresholds.

## Standing approvals (not tasks, but nothing moves without them)

- Every **deploy, push, live database change, payment or refund, and any spend**. "Cleanup" covers deploy and push for finished work.
- **Secrets**: you paste every secret (`wrangler secret put`) and sign in to Firebase and Wrangler yourself. On a new machine or worktree, copy `.env` and `apps/web/.env.local` by hand.
- **Deleting** a branch, worktree or stash.
- **Granting access**: add staff with the `STAFF_UIDS` secret and admins by email on the admin page, and give Bing access to any new maintainer.
- **Rollbacks** through the Cloudflare or Firebase dashboards, if a session can't do one.
- Sources: [rules.md](rules.md), [setup.md](setup.md), [rollback.md](rollback.md).

---

## Already done, but the docs may still say otherwise

So these don't come back onto the list:

- **Merged and live:**
  - the refund fix, build reliability, the paid hold ($2, retry within the hold, known cost only, visitor fixes not counted);
  - bug hunt 5, admin-decisions, purchase-conversion, community SEO;
  - reported tools leave search, search thumbnails, live lessons and the pop-out, and the six UX decisions (7 Dec).
- **Decided:**
  - bug hunt S (YouTube links: accept them) and Y ("-" after a rest extends the rest);
  - server rendering (not now);
  - AI crawlers allowed, an author name in structured data, and the 3-rating minimum.
- **Accounts:**
  - Google Search Console verified and the sitemap submitted (4 Dec);
  - Bing verified with its sitemap imported (5 Dec);
  - the Ads billing blocker cleared;
  - you already have the Apple Developer account.
- **Stripe live:** NJ registration, Stripe Tax, App Check, live keys and webhook, and a real $5 purchase and refund.
- **Java (openjdk@21) is installed**, so the rules and live-lesson emulator tests run without you.
- **"No sound" on your iPhone** was Bluetooth headphones, not a bug.
- **Competitor-research templates, UI polish and status visibility:** live 7 Dec (app `ef6c90ac`).
