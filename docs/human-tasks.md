# Bryan's task list: things only you can do

_Compiled 7 December 2026 from a full sweep of `docs/` (111 files) plus the sessions' memory notes, then checked
against what is live: the Worker's secret list, `deploy-meta.json`, and merged branches. Items the docs still
call open but that are already done are listed at the bottom, so they don't come back._

**How it's ordered:** quick, high-impact things come first, and effort wins when impact and effort pull apart.
Anything with a deadline is in the dates table first. Testing that needs a real phone, two devices or your ears
is grouped into sittings, so one session clears many items. Tick items off here (`[x]`), or tell a session and
it will.

**Sessions:** add a human-only item here as soon as you know Bryan has to do it, in the same commit as
the work, using the next free id in the right section. Put only that id in the task's
[resume file](resume/README.md). Leave the steps out of `status.md`. When he finishes one, tick it here.

---

## Growth inputs AI needs from Bryan

- **Paused (10 Dec).** Bryan paused the Google Ads campaign until the product is better. Nothing to check while it's paused; [A5](#a5) waits until he turns it back on.
- **This week.** Supply aggregate Search Console landing page/query/device data, GA4 funnel and acquisition data, Ads delivery, and Stripe totals from the windows in the [first-week queue](plans/exposure-plan.md#phased-execution). Use an authorized session or exports with customer details removed. These inputs let AI reconcile the baseline without running a paid build or transaction.
- **At the first organic pilot.** Play the timing drill on an iPhone and Android handset, and approve the first three teacher invitations and tutorial separately. When a real participant tries the assignment, ask about the next lesson and request publishing permission separately if their words would help explain the workflow. [Teacher pilot](plans/tester-outreach.md#first-30-days-assignments-and-testimonials)

## Dates to know

| By                            | What                                                                                                  | Item      |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- | --------- |
| **paused 10 Dec** | Google Ads: paused by Bryan until the product is better; recheck when he turns it back on                     | [A5](#a5) |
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

<a id="a29"></a>

- [ ] **A29. Turn on sign-in links from the app to the website** (~10 min, free; added 16 December; **wait until a session says the sign-in links code is live**). Someone signed in inside the iPhone app (Apple or Google) who taps "Build your own on the website" then arrives signed in. The Worker needs a key that can sign people in; only you can make it. [The plan](plans/app-to-web-sign-in.md#what-bryan-does).
  - **16 December: steps 1 to 3 done.** The service account `practice-lab-sign-in-links` exists with no roles (a session created it in Bryan's Chrome at his request); Bryan made the JSON key and ran `wrangler secret put` himself ("Success! Uploaded secret SIGN_IN_HANDOFF_KEY"), and keeps a copy in the ignored `secrets.md`. Left: step 4 (a session sets `SIGN_IN_HANDOFF = "true"` and deploys the Worker) and step 5 (Bryan's check on TestFlight 38 or later).
  1. Google Cloud console › IAM & Admin › Service accounts, project `practice-lab-dev-9d0aa3` › Create service account, named `practice-lab-sign-in-links`. **Give it no roles**: skip both optional steps.
  2. Open it › Keys › Add key › Create new key › JSON. A file downloads (only once).
  3. In your terminal, in `apps/worker`: `npx wrangler secret put SIGN_IN_HANDOFF_KEY`, and paste the whole file's contents. Then delete the file, or keep it offline. Never paste it into a chat.
  4. Tell a session "turn sign-in links on": it sets `SIGN_IN_HANDOFF = "true"` and deploys the Worker.
  5. On TestFlight 38 or later, signed in with Apple: Library › Build your own on the website. The sheet opens signed in. Then, in the sheet, sign in as another Google account and tap the link again: it asks before switching.

<a id="a28"></a>

- [x] **A28. Give Apple your EU trader status** (~10 min, free; added 16 December). **Done 16 December:** Bryan chose **non-trader** ("I want to register as non trader"); App Store Connect › Business now shows "You have completed all regulatory requirements at this time." If the app ever sells anything itself, revisit this. App Store Connect shows a banner: without a trader status, the app is removed from the App Store in the EU and updates can't be submitted there (Digital Services Act). A trader's address, phone and email are shown on the EU product page, so decide first whether you count as a trader (you sell credits on the website; the app itself is free and sells nothing).
  1. App Store Connect › Business (or the banner's Learn More) › Digital Services Act: answer trader or non-trader.
  2. Tell a session it's done, so `status.md`'s iOS line drops this item.

<a id="a27"></a>

- [x] **A27. Sign Xcode back in to App Store Connect** (~2 min, free; added 12 December). The TestFlight upload of build 1.0 (34) failed: "App Store Connect access for “9DN5X6UGGU” is required. Ensure that your Apple Account usernames and passwords are correct in Accounts settings." Build 34 (all of phone app wave 2, M6–M10, and the settings layout fix) is archived and ready. **Done 12 December:** Bryan signed in; build 34 uploaded ~15:33 UTC. **Again 15 December:** the sign-in had expired and build 35's uploads failed with the same message; Bryan signed in again and 1.0 (35) uploaded. If an upload fails with this message, it's this step again.
  1. Xcode › Settings › Accounts: select your Apple Account; if it says to sign in again, do so.
  2. Tell the orchestrator chat it's done; it uploads build 34 (no rebuild needed).

<a id="a26"></a>

- [x] **A26. Get the AI build tests ready to run** (done 11 December: the key check matched and run 1 started) (~5 min, about $20 of test money, which you approved on 11 December; [plan](plans/ai-build-cost-and-speed.md#status-11-december)).
  1. OpenRouter › Keys: raise the **10 December test key's** total limit so about $20 is left on it.
  2. In your Terminal: `scripts/add-paid-key.sh "/Users/bryan/Developer/Music Tool/.claude/worktrees/ai-build-cost"` and paste that test key (the prompt says "MusicLabPaidAutoTopUp"; paste the test key instead). It checks the key before anything is spent, and no session sees it.
  3. Tell a session it's done. Each of the three runs still asks you first, with its cap.

<a id="a24"></a>

- [x] **A24. Submit the iPhone app for App Review** (done 11 December: build 1.0 (29) submitted, "Waiting for Review"; available in 174 countries, all except China mainland, which needs an AI-content filing and a security assessment; release is manual after approval. Bryan: "I think it is submitted") (~20 min, free; submit by about 17 December, because Apple's review slows from 18 to 25 December).
  - **Latest upload, 11 December:** 1.0 (32), built from `b53b86a0`. 1.0 (29) is the build in App Review; the newer builds go out as the first update after approval. They add the screen kept on natively while a tool sounds or listens (phone app plan M2, from 30), the version check, the version line in Settings and the Looper's Part A (31), and the Looper's Part B (32). The listing, screenshots, age rating, App Privacy, free price and review contact were entered on 9 December. Availability and submission remain Bryan’s steps.
  - **Check the screen on the latest build (5 min):** Settings › Display & Brightness › Auto-Lock › 30 Seconds. In the app, play Standard Metronome and leave the phone alone for a minute: the screen stays on. Press Stop: it dims and locks about 30 seconds later. Optional: let Chromatic Tuner listen for a minute; the screen stays on. Put Auto-Lock back. Tell a session how it went; the Simulator can't show this (it never locks).
  1. Install the latest available build in TestFlight. Check audio, microphone permissions, calibration, app switching, headphones and overdubbing on the phone. Also check sign-in, universal links, Report and Block, and export. **Done 11 December on 1.0 (28).** Bryan: "I checked the app and it's good." [Audio checks](plans/iphone-mic-audio-checklist.md) · [App Review checks](plans/app-review-risks.md#checks-only-a-real-iphone-can-do) · [Looper changes](features/looper-flow.md)
  2. Confirm the countries under Pricing and Availability, then select the tested build on the version page. The listing plan records the availability decisions and prerequisites. [App Store listing](plans/app-store-listing.md#before-submitting-whats-left)
  3. ~~Before submitting, ask a session to put back the Terms' first sentence ("a music practice service: a website and an iPhone and iPad app"; it was changed to the website-only wording on 10 December, bug hunt C) and deploy it, so App Review reads terms that name the app.~~ Done 11 December: live on the site (`12343cf6`) and in build 29.
  4. Choose **Add for Review** and **Submit** once those checks pass. Release is manual after approval.

- [x] **A23. Turn on 2-Step Verification for the Google account that owns Google Ads and Firebase** (**already on, checked 16 December:** Bryan's screenshot of the Security page shows "On since Nov 16, 2021"; worth the same glance on his second Google account, which holds GA4) (~5 min, free; Google Ads 541-016-8637 suggested it, 10 December). Go to https://myaccount.google.com/security › 2-Step Verification › Get started, and pick a passkey or the Google prompt on your phone; save the backup codes somewhere safe. If it's already on, tick this. A session can't do it: it changes your account's security and needs your password and phone.

- [x] **A19. Delete the Hugging Face Read token** (**done 16 December:** Bryan: "I deleted the token") (~2 min, optional). AI-generated jam tracks are parked ("Band for now", 9 December), so the token made for testing isn't needed: huggingface.co/settings/tokens › delete it. The research and options (an own Space needs HF PRO, about $9/month) are in `docs/proposals/music-gen-plan.md` on the unmerged branch `claude/music-gen-c13cb4`.

<a id="a2"></a>

- [x] **A2. Check the paid OpenRouter key's headroom** (~5 min). **Checked 16 December:** $54.00 of $300 used (18%), expiry 31 May 2027, balance $55.29; the free key used about $10.90 of its $20 month. Auto top-up is on and its threshold was raised from $10 to **$25** (adds $50), so it now sits above `UPSTREAM_LOW_USD` ($20), at Bryan's "Yes, set $25". The monthly recheck is G5. (9 December: $49.69 used, balance $86.95.)
  - Check usage: OpenRouter › Keys › "MusicLabPaidAutoTopUp". Use the key’s current usage and remaining limit for this check.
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

- [x] **A7. Approve the page-help privacy sentence** (**approved 16 December:** Bryan: "Approve as written". A session adds it to the privacy policy; switching page help on is E7, after a staff trial) (~10 min). It's `PAGE_HELP_PRIVACY_DRAFT` in `apps/web/src/legal/messages.ts`.
  - Why: the "?" help chat is built and deployed, but stays off until you approve this sentence.
  - Source: [page-help-chat.md](plans/page-help-chat.md).

- [x] **A9. `PRACTICE_CODE_SECRET`** (**done 16 December:** Bryan ran the command; Wrangler printed "Success! Uploaded secret PRACTICE_CODE_SECRET" for the Worker `practice-lab-free`) (~5 min): run `wrangler secret put PRACTICE_CODE_SECRET` with any long random string (it isn't set today).
  - Why: teachers' completion codes can't be verified on the live site without it.
  - Source: [teaching-and-lessons.md](proposals/teaching-and-lessons.md).

- [ ] **A10. GA4 key events** (~10 min, once the data appears). Property 566350845, on your second Google account.
  - ~~Star both as key events~~: done (`free_builds_used` 9 Dec, `begin_checkout` 12 Dec).
  - Left: in Google Ads, Goals › Conversions › New conversion › linked GA4 property › `begin_checkout`. The new setup only creates it as Primary (Secondary is greyed out), so open the action afterwards and switch it to **Secondary**.
  - Waits until you restart Ads (paused 12 Dec until the product is better). The daily check is paused; ask a session to resume it, or do the import yourself.
  - Source: memory note on the GA key events.

<a id="a11"></a>

- [x] **A11. Say when and where the build-reliability check may read D1** (~2 min). It's a read-only look at failed builds since the 7 December deploys. **Done 12 December:** Bryan said "OK" to a read-only D1 look, now; it also covers A25's three read-only D1 queries.
  - Source: [status.md](status.md), Open tasks.

- [ ] **A25. Build-quality numbers and four GA4 dimensions** (~20 min, after the delivered-stage deploy; free). Investigation 03 needs aggregate counts only: the Admin → Growth by-day grid, three GA4 Explore tables, and three read-only D1 queries (the same OK as A11 covers them). The exact list and SQL are in [03-build-quality.md](investigations/03-build-quality.md#3-what-i-need-from-bryan-aggregates-only-nothing-here-has-been-read).
  - In GA4 (property 566350845) › Admin › Custom definitions, add event-scoped dimensions `path`, `step`, `stage`, `next`, so the new `build_delivered` / `build_delivery_failed` events can be broken down. A session can't: it's a GA change.
  - Source: Investigation 03 wave 1, 10 December.

- [x] **A12. Give four tools their picture** (**done 16 December:** a session opened them in Bryan's signed-in Chrome at his request; all 15 tools on Your tools now show a picture. `unkink-log-a18947` no longer exists: "Tool not found", and it isn't in Recently deleted) (~5 min). (Its first part, a question in "Make the UI impeccable", went away with that chat; the UI polish is live.)
  - Sign in as yourself and open the four tools that still have no picture: the "From Community" Fretboard Intervals copies `04b3fa` and `3f1a62`, `chord-play-along-0ee3f3`, and `unkink-log-a18947`. Opening them gives them a picture.

- [ ] **A13. Narrow the GitHub feedback token** (~10 min).
  - Make it issue-creation only, on this one repository.
  - Note its expiry date here, so it gets renewed before feedback quietly stops becoming issues.
  - Sources: [security/remaining.md](security/remaining.md), [13-integrated-services.md](code-architecture/13-integrated-services.md).

- [x] **A14. Close GitHub issue #12** (**done 16 December:** replied and closed as completed, at Bryan's "Yes, post and close") (~5 min). The "$5 pack charged $5.33" report is the tax-inclusive price, which is now live. Reply and close.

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

<a id="c9"></a>

- [x] **C9. Blind-rate the AI build tests** (done 11 December: Bryan rated runs 1 and 2; run 3 was rated by the test session at his request in its chat. The smaller prompt, the brief and edits are all switched on. Tools kept in [the archive](archive/ai-build-tests-2026-12-11/README.md).) (~45 min a run, three runs; after each paid run of [A26](#a26)'s tests). Admin › System › Prompt comparison, blind mode: the 13 new-tool pairs and five of the eight change or fix pairs, as you chose on 11 December. **Add to my tools** keeps any tool you like. A step goes live only if you rate it no worse ([the gates](plans/ai-build-cost-and-speed.md#how-quality-is-protected)).

- [ ] **C1. Phone sitting, about 1 hour, with an iPhone (Safari) and an Android phone (Chrome).** Use the live site, signed out first, then signed in.
  - The silent-bar drill, opened the way the ads open it: hear the click drop out and come back, then stop and start again. Note the phone model and browser.
  - Google sign-in as the first tap of a fresh visit, and again on a returning visit.
  - **"Sign in to keep your score"**: finish a scored run signed out, sign in from the card, and check the score carried over.
  - Re-sign-in before deleting an account (use a throwaway account), Stop sharing, and the Share sheet.
  - The record gate and first take on a slow connection, and the Looper with headphones.
  - The inline Buy button, and checkout with App Check. A real purchase also confirms the GA4/Ads `purchase` event.
  - Score Player pinch zoom, the Tab Riff Trainer editor, wake lock, typing a tempo, taps not registering as swipes, full screen, Reset, `.ics` import, and YouTube, TikTok and Facebook links.
  - Sources: [performance-next.md](plans/performance-next.md), [mobile-performance.md](plans/mobile-performance.md), [exposure-plan.md](plans/exposure-plan.md), [former queue](history/handoff-snapshot-2026-12-10.md#open-tasks), tasks 8, 10 and 12.
<a id="c20"></a>

- [ ] **C20. Try TestFlight 1.0.1 (37) on your iPhone, then say "submit 1.0.1"** (16 December; uploaded 14:42 UTC). Bryan's decision, 16 December: submit it for App Store review **after he has tested it**. Check sound on the first tap, Community signed in, a Looper take and Pause then Play, and Timing Trainer's Measure (C19 can be done in the same sitting). When it's good, tell any session "submit 1.0.1 for review"; a session then does it in App Store Connect with his OK.
  - **Sitting of 16 December on 1.0.1 (37): submission on hold for 1.0.2.** Passed: sound on the first tap in the app ("Yes it does"); Community and a Community tool signed in ("the pages do not go blank"); a Looper take with Pause then Play ("It does"). Timing Trainer's Measure also passed, with AirPods ([C19](#c19)). The first tap in Safari makes sound too ("Both worked"). Every C20 check passes except the Looper's overdub, below.
  - **Looper overdub is broken, every time, even after force quitting** (blocks submitting). Bryan: "When I click overdub it gets ready to record and then says stopped because phone needed sound even though no event took place that would require it." and "the overdub is still not working even after force quitting the app." Output device not yet known.
  - **Looper silence at the end of a take.** Bryan: "it doesn't trim silence off the end of the recording which was a requested feature", then "it trims the silence off if I wait for 5 seconds... but it should do that even if I stop the recording after 3 seconds".
  - **Beat flash.** Bryan: "I don't want the screen to flash for each beat." Standard Metronome v8 defaults Flash to Off (website with the next release; the app from the build after 1.0.1). In 37: the Metronome's Settings › Flash › Off.

<a id="c21"></a>

- [ ] **C21. Headset and lock-screen Play and Stop, about 5 minutes** (16 December, pass 3 package H2; needs the sandbox and app deploy of its branch). On the website, not the app (the app has its own lock-screen controls).
  1. **iPhone Safari, AirPods or wired earbuds in:** open the Metronome, press Play. Squeeze the AirPods stem (or press the earbuds' button): **does it stop?** Again: **does it start?** Lock the phone: **does the lock screen show "Standard Metronome" with a working Pause?** Does the metronome keep clicking while locked (it may or may not; say which)?
  2. Same on the iPhone with the **Tuner and Drone** set to Drone, and with the tuner listening (the button should stop listening). Note anything odd with the microphone or the sound coming from the earpiece.
  3. **Mac, Chrome and Safari:** press the keyboard's ⏯ key while the Metronome plays, and again. Then press **?** on the page: a list of the tool's keys should open.
  Tell a session yes or no for each. If iPhone Safari misbehaves (sound from the earpiece, the click stopping when it shouldn't), say so: the silent loop that makes this work can be switched off for Safari only.
<a id="c19"></a>

- [x] **C19. Timing with AirPods on your iPhone, about 5 minutes** (**done 16 December on TestFlight 1.0.1 (37):** on the phone speaker Measure said "no delay to allow for on this device"; with AirPods, Bryan: "It worked with the airpods", and for the light, the taps and the output-change notice, "Yea it worked." The measured number was not noted.) (16 December, pass 3 package D2; needs the sandbox and app deploy of `claude/rhythm-timing-headphones-aa8f33`, in Safari or any TestFlight build). Silent switch off is not needed; AirPods in.
  1. Open **Timing Trainer**, press Play and watch the beat light for a few bars. Before measuring it will probably lead the click: that is the fault being fixed. Stop.
  2. Open **Advanced**, press **Measure** (in Safari pick "Bluetooth headphones"; the app may already know), press Start, listen to four clicks, then tap the big button on the next eight.
  3. Note the number it reports (AirPods are usually 150 to 250 ms).
  4. Press Play again. **Does the light now land on the click?**
  5. Tap the pad steadily on the beat through a clicked bar and a silent bar. **Does it say you are on time (within about 20 ms), not late?**
  6. Take the AirPods out. A notice under the tool should say the sound output changed (in Safari it asks what you are listening on). Play: the light should land on the phone speaker's click too.
  Tell a session the number from step 3 and yes or no for steps 4, 5 and 6. If the light is still early or late, say roughly by how much. Method and limits: [latency and accuracy](plans/latency-and-accuracy.md).
<a id="c18"></a>

- [x] **C18. Sound with the silent switch on, in the app, about 5 minutes** (**done 16 December on TestFlight 1.0.1 (37):** metronome, Looper playback, Loop a Passage, drone, then AirPods; Bryan: "All Worked") (15 December, your "no sound with the switch on"; needs the first TestFlight build with branch `claude/dreamy-mendel-2777f7`, which changes Swift). Switch on: the metronome straight away, Looper playback, Loop a Passage with your own file (and transposed), the tuner drone; then again with Bluetooth headphones, and pull them mid-sound. [The check](plans/iphone-mic-audio-checklist.md#checks-on-the-next-testflight-build-silent-switch-on-about-5-minutes). Nothing here can be checked headless.
<a id="c16"></a>

- [x] **C16. The app on an iPad, about 5 minutes, only if you have one** (**answered 16 December:** Bryan: "no iPad". Whoever makes the next TestFlight build runs the check in a silenced Simulator instead.) (12 December, phone app task M15; needs the first TestFlight build with M15). Upright, sideways, turning it, Split View and the keyboard. [The check](plans/ipad-check.md). If you have no iPad, say so: whoever makes the next TestFlight build runs it in a silenced Simulator instead.

<a id="c17"></a>

- [x] **C17. Sound with the screen locked, about 10 minutes** (**done 16 December on TestFlight 1.0.1 (37):** locked metronome, the lock screen card and its Pause, another app, a drone, his own file, Music beside it, headphones out, a listening tool; Bryan: "Yea it all works.") (15 December, phone app task M12; needs the first TestFlight build with M12, which waits for Apple's verdict on 1.0 (29)). Lock the phone while the metronome, a drone and a file play; the lock screen's Pause; Music beside it; headphones out; a call; a tool that listens. [The check](plans/iphone-lock-screen-check.md). Step 1 decides whether a native player is needed.
<a id="c15"></a>

- [x] **C15. Home-screen shortcuts in the app, about 2 minutes** (**done 16 December on TestFlight 1.0.1 (37):** Bryan: "Both worked", of the shortcuts and the Safari first tap) (12 December, phone app task M13; needs the first TestFlight build with M13). Hold the app's icon and choose Metronome from a closed app, Tuner from a running one, and the last tool you opened. [The check](plans/iphone-shortcuts-check.md). Only a real phone shows the menu.
<a id="c14"></a>

- [x] **C14. Dark launch, sideways and taps in the app, about 5 minutes** (**done 12 December on 1.0 (34)**: no light flash in dark mode, twice; no bounce at all; sideways fine both ways on Library and a template; switch, routine-step and delete taps all felt. The failed-import buzz couldn't be tried: the Files picker greys out files of the wrong type. Bryan: "All good.") (12 December, phone app tasks M9 and M10; needs the first TestFlight build with them). Open the app in Dark Mode (no light flash), turn it sideways (the top bar reaches both edges), and feel the taps on a switch, a routine step, a delete and a failed import. [The check](plans/iphone-small-finish-check.md). Nothing here can be checked headless.
<a id="c13"></a>

- [x] **C13. The app at your text size, about 5 minutes** (**done 16 December on TestFlight 1.0.1 (37):** his own size and the largest accessibility size; Bryan: "It worked") (12 December, phone app task M8; needs the first TestFlight build with M8). Look once at your own text size (nothing should look different) and once at the largest accessibility size. [The check](plans/iphone-text-size-check.md). Nothing here can be checked headless.
<a id="c12"></a>

- [x] **C12. Calls, Siri, alarms and headphones in the app, about 10 minutes** (**done 16 December on TestFlight 1.0.1 (37):** a declined call, an answered call, Siri, a timer (with the Metronome, since the Looper's overdub is broken) and headphones out; Bryan: "all worked") (12 December, phone app task M7; needs the first TestFlight build with M7, which the orchestrator uploads). Call the phone mid-tool from another phone, ask Siri, let a timer ring, pull headphones and take AirPods out, lock and come back. [The script](plans/iphone-interruptions-check.md). Nothing here can be checked headless.
<a id="c11"></a>

- [ ] **C11. The Looper on a phone, about 30 minutes, ** (11 December. Part A, the first four checks and the no-count-in check, is in TestFlight 1.0 (31); the press, the lines under the pedal, Measure and the wireless line (Part B, branch `claude/looper-seamless-9011e1`) need the next build; [the plan, Part C](plans/looper-seamless.md#part-c-checks-only-a-phone-can-make-for-bryan-after-the-testflight-build)). Nothing here can be checked headless.
  - **Your complaint:** With a click, 2 bars, 90 BPM. Strum from the count-in to past the end, then Play: no pause and no tick at the restart.
  - **Free:** play a phrase, wait a second, press. Play: it comes round straight after the last note rings.
  - **Free, "As soon as I press Record"** (Advanced): press, wait, play, press. The quiet at both ends is gone.
  - **An overdub ended by a press** (Overdub length "Until I press again"): no tick each pass.
  - **No count-in** (Advanced): the first note of the loop and of an overdub are there, or the line under the pedal says the microphone opened late.
  - **Speaker, then wired headphones, then AirPods:** one overdub each. Does it sit in time? With AirPods, does the "Wireless headphones" line show (it may not on an iPhone)? Try **Measure** under Advanced on the speaker.
  - **The loop's volume while overdubbing on the speaker:** does it drop when recording starts? (iOS halves the output while the microphone is open; if it bothers you, the fix is a native audio-session change, not in this plan.)
  - **The screen** stays on for 2 minutes while a loop plays with the click off.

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
  - **The changed band samples (11 December, about 10 minutes, once branch `claude/lucid-gauss-a67699` is live):** the organ from C2 to C4 and the Intonation Drone on organ. The organ's sub-octave and fifth drawbars were taken out so each note sounds at its key, which makes the low notes lighter. Does it still sound like a good organ, and should organ be the drone's default again? Also the piano's lowest (A0 to F#1) and highest (F#6 to C8) notes, moved from stretch tuning to exact pitch. The full list is in the [listening bench](features/listening-bench.md#what-the-bench-found-in-the-samples-themselves).
  - Strum a real chord into "Check my chord" and Transcribe by Ear's **Find the chords**.
  - The competitor-research templates: pure vs equal drones, subdivisions, and interval and chord ear v4.
  - Group D templates (polyrhythm, functional ear, chord-change minute, sight-reading).
  - Sources: [former queue](history/handoff-snapshot-2026-12-10.md#open-tasks), tasks 15 and 17; [template-competitor-research.md](plans/template-competitor-research.md), history/autonomous-tasks.md.
- [x] **C10. Sound review, 30–45 minutes, on headphones** (**done 12 December**: 51 keep, 22 fix, 1 cut; [ratings](features/sound-review-round-1.md)) ([professional tool plan](plans/professional-tool.md), task 1.2; **the page is live since 11 December**). 21 of the 74 clips carry a machine flag (clipping, loudness or a thin tone); the band styles' loudness spreads from −20.4 to −8.9 LUFS, so some will sound much quieter than others. Admin › System › Sound review: press **Start listening** and say Keep, Fix or Cut for each band style, instrument, drone sound and click, with a note where it helps. Keys K, F and C work too; Keep goes to the next one by itself. Nothing changes in the pickers until a later step, which acts on your ratings. When you're done, press **Copy ratings** and paste it into a chat. [How it works](features/sound-review.md)
- [ ] **C4. Hardware and files sitting, about 45 minutes.**
  - A USB MIDI keyboard in wait mode.
  - Real Guitar Pro files (GP3/4/5/GPX/GP8) and text tabs.
  - A teacher's real `.mxl` file.
  - About 10 of your own recordings with chords marked by hand, for Find the chords.
  - The Looper and takes through a real audio interface.
  - Sources: [song-chord-map-robust.md](plans/song-chord-map-robust.md), history/plans/alphatab-spike.md.
- [ ] **C5. Staff sitting, about 30 minutes, signed in as staff.**
  - Admin Home, Money, People and Growth; the AG Grid tables with real rows; the billing history panel.
  - The Page help table, and one real admin-chat question (it spends up to $10 a month).
  - Press Admin › Growth › "Tell search engines" once, then check Bing's IndexNow report the next day.
  - Send one real feedback message, to check the email and GitHub-issue split.
  - Feedback rewards end to end, with a second account.
  - Sources: [ag-grid-tables.md](archive/ag-grid-tables.md), [admin-and-operations.md](proposals/admin-and-operations.md), [former queue](history/handoff-snapshot-2026-12-10.md#open-tasks), task 16.
- [ ] **C6. Accessibility sitting, about 1 hour, on a phone with VoiceOver.**
  - `<lab-staff-input>`, the lyrics lanes and the staff.
  - Routine Play scrolling, export and save, and markers on real video embeds.
  - Bluetooth and MIDI disconnects.
  - Sources: [ux-and-accessibility.md](proposals/ux-and-accessibility.md), history/pending-work-branches.md (phase 20 checklist).

- [x] **C7. iPhone app after the plugin fix** (**done 16 December on TestFlight 1.0.1 (37):** sign-in, splash, Open in new tab and haptics; Bryan: "All worked") (~5 min, next iOS build after the 9 December security audit).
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

<a id="d10"></a>

- [x] **D10. Move the repository out of iCloud** (added 16 December). **Done 16 December by the orchestrator:** the repository is at `~/Developer/Music Tool`, and the old Documents path is a symlink to it. The old iCloud copy was deleted on Bryan's OK the same day (Finder could not trash it because parts were cloud-only).

## E. Decisions: one sitting each (5–30 minutes), product and risk

Quick yes/no calls a session can act on straight away. Sessions can bring these to you as a form.

<a id="e26"></a>

- [ ] **E26. Path claims at edit time: two yeses and one choice.** (5 min.) Today, Cursor and Codex sessions, and Claude sessions too until you say yes, only meet another session's claim when they commit, after both may have edited the same file. (1) Say yes to adding the Claude hook entries from [setup](setup.md#path-claim-hook) to `.claude/settings.json`. (2) Say yes to a session building the same check for Cursor and Codex. (3) Say whether you want a phone alert when an edit is refused or a session needs you, and through which channel (ntfy's public server lets anyone who knows the topic name read it).
  - Source: [agent-coordination.md](plans/agent-coordination.md), from the [16 December research](investigations/08-agent-coordination.md).

<a id="e25"></a>

- [x] **E25. Bug hunt of 15 December: twelve decisions.** (20 min; a session can bring them as a form.) The two that matter most: **paid builds that pause for credits cost the paid key and are never charged or counted** (A-2, no cap), and **the public-profile rules need checks before profiles are switched on** (B-2, B-3). Then: whose score wins after "Sign in to keep your score" (C-1); the Tuner's "A4 reference is shared" sentence (I-2); Ear Trainer review items clashing across modes (I-4); transposing parts in MusicXML (G-4); guards on routine drill time (C-5); account data left in the browser after sign-out (F-5); post delete leaving comments (F-4); saved data from retired tools (I-9, J-7); old practice links in the iPhone app (K-2); a paid build lost when its save fails (E-2).
  - **Decided 16 December, in a form** (A-2 had shipped on 15 December). Nothing is built yet; each needs a session.
    - **C-1, score after "Sign in to keep your score":** keep the best of both (not the suggestion, which was "the new score wins").
    - **I-2, the Tuner's A4 reference:** really share it between the modes.
    - **I-4, Ear Trainer review items:** fix as suggested (suffix new misses, read both for a while).
    - **G-4, `<transpose>` in MusicXML:** confirm with a real B♭ part, then fix.
    - **C-5, routine drill time:** add free play's guards.
    - **B-2, B-3, public-profile rules:** fix now, with profiles still off.
    - **F-5, account data in the browser cache:** clear it on sign-out and account deletion.
    - **F-4, deleting a post:** really delete its comments and likes, and a deleted comment's replies.
    - **I-9, J-7, saved data from retired tools:** carry over what maps cleanly.
    - **K-2, old practice links in the iPhone app:** fix in the app's router.
    - **E-2, a paid build whose save fails:** keep it and retry the save.
  - Source: [bug-hunt-2026-12-15.md](plans/bug-hunt-2026-12-15.md#not-fixed-bryan-decides).

<a id="e24"></a>

- [x] **E24. Professional phone app plan: four decisions.** Done 11 December, in a form: a build 30 or later with the version check and native keep-the-screen-on if both are merged and checked on your phone by 15 December, otherwise build 29 (build 28 plus the Terms sentence) ([A24](#a24)); headphones pulled out keep the sound playing (not the recommendation); the app follows the phone's text size, with a cap; unit checks on every push to GitHub (the repository is public, so free).
  - Source: [professional-phone-app.md](plans/professional-phone-app.md#decisions-for-bryan).

<a id="e23"></a>

- [x] **E23. Privacy wording for the two counters (return and errors).** Done 11 December: you said yes, and the sentence is in the privacy policy ("Last updated 11 December"). (2 min.) [Decision 5](plans/professional-tool.md#decisions-for-bryan) said yes after a session checks the policy. It did (11 December): the "Usage counts" bullet covers anonymous daily totals in general, but says nothing about failures, and nothing about the browser keeping two dates on your device to count people coming back. Yes or no to the [proposed sentence](plans/professional-tool.md#decision-5-the-privacy-check-task-08-11-december); on yes a session adds it to the policy, pins it with a test, then builds the counters. No change to the policy or the app until you answer.
  - Source: [professional-tool.md](plans/professional-tool.md#decision-5-the-privacy-check-task-08-11-december).

<a id="e22"></a>

- [x] **E22. Professional tool plan: nine decisions.** Done 11 December, in a form: agreed the audience and promise; the daily five as listed, with Tab Riff Trainer as the third signature; the home page leads with practicing, page title included (replaces the 10 December call that the copy stays); practice history on the Library; the two counters after a privacy check; only sound with the screen locked for the phone app after approval; fewer, better (cut sounds leave, no new templates until the daily five pass); a circle of five ([F15](#f15)); ads and outreach "not for another few weeks after the app is greatly improved".
  - Source: [professional-tool.md](plans/professional-tool.md#decisions-for-bryan).

<a id="e21"></a>

- [x] **E21. Free builds: Opus at high or medium effort?** Done 11 December: **medium** (Bryan). (5 min.) You chose Opus for free builds on 11 December. The one free-tier-style build in the records took 4 min 17 s at high effort (16.7k of its 30k output tokens were reasoning) and cost $2.74 with a cold cache, so the $15 a month covers about five free builds today, and about fifteen once the smaller prompt is live. Opus at medium effort took about 67 s a tool when it was last measured (30 November, four tools), and writes less reasoning, which is most of the output cost. The test runs don't cover Opus (Sonnet only, your budget), so this is a judgment call: how fast a new person's first tool arrives against the last bit of quality. [Plan](plans/ai-build-cost-and-speed.md#status-11-december)

<a id="e1"></a>

- [ ] **E1. Bug-hunt items still open (6 December):**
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
- [x] **E3. Free AI budget.** Stay at $15/month, or spend $75–250/month as acquisition cost. **Decided 16 December:** Bryan: "Raise it to 30 a month". Not applied yet: a session raises the Worker's cap, and the free OpenRouter key's $20 monthly limit has to go above $30 first (Bryan, or a session with his OK).
  - Source: [competition-and-monetization.md](plans/competition-and-monetization.md).
- [ ] **E4. More ad spend.** The $150 Google Search pilot (plus a $150 reserve) is unfunded, and Reddit Ads is linked but has no approved spend. The current budget is about $50 to 5 January.
  - The pilot's gate: the real-phone sitting C1 and GA4 attribution pass first.
  - Sources: [exposure-plan.md](plans/exposure-plan.md), [growth-and-search.md](proposals/growth-and-search.md).
- [ ] **E5. Approve the paid benchmark** of the new models (`npm run bench`), and how much it may spend.
  - Source: [former queue](history/handoff-snapshot-2026-12-10.md#open-tasks), task 5.
- [ ] **E6. One paid build with Worker logs** (about $1), to find out why OpenRouter reports no cost for some paid calls. Those calls are now charged nothing.
  - Source: [build-reliability.md](plans/build-reliability.md).
- [ ] **E7. Feature flags.** **Page help, decided 16 December:** a staff-only trial first, once the approved sentence (A7) is in the privacy policy; then Bryan says whether to open it to everyone. `profiles` and `audio` are still open.
  - Turn page help on once A7 is done and a staff trial has been run.
  - Turn `profiles` on once the author-name fix and an end-to-end trial are done.
  - Decide whether to keep `audio` hidden.
  - Sources: [page-help-chat.md](plans/page-help-chat.md), [community-and-social.md](proposals/community-and-social.md).
- [x] **E8. Feedback rewards:** keep or remove the current announcement, and republish it if the button isn't showing. **Answered 16 December:** the feedback banner was removed at Bryan's request (merged; goes live with the next deploy).
  - Source: handoff Open tasks.
- [x] **E9. Score Player:** (**decided 16 December:** not now; scores stay on the device, revisit with paid plans) is cloud storage for scores worth the cost (Pro or Teacher only)? Should phases 1–5 be free, or recording sync behind Pro?
  - Source: [score-player.md](plans/score-player.md).
- [x] **E10. Find the chords (was Song Chord Map):** (**decided 16 December:** research the cost first; a session prices the options and checks the Essentia.js licence, no spend yet) is a paid server-side model worth it? Check Essentia.js's AGPL licence before using it.
  - Source: [song-chord-map-robust.md](plans/song-chord-map-robust.md).
- [x] **E11. "Name it" twice in Fretboard Shapes.** (**16 December:** Bryan: "Whatever you recommend". The session's recommendation, in line with "fewer, better": keep Find notes' Name it and take Notes out of Shapes, if a session first confirms Notes offers nothing Name it lacks; otherwise keep both. Anything removed goes to the archive.) Round 2 put Fretboard Finder in Fretboard Shapes as its Find notes mode, whole. So naming a note on the neck is in Find notes (Name it) and in Shapes (Notes). Once you've tried both, keep both or say which goes.
  - Source: [template-reduction-2.md](plans/template-reduction-2.md), Task 4.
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
  - Sources: [iphone-review.md](plans/iphone-review.md), [former queue](history/handoff-snapshot-2026-12-10.md#open-tasks), task 11.
- [x] **E13. zod to zod/mini** (**decided 16 December:** defer) (about a week of session work for speed): approve or defer.
  - Source: [performance-next.md](plans/performance-next.md).
- [ ] **E14. Admin panel leftovers:**
  - ranked ideas 7 and 9–14;
  - whether the panel may ever start a refund itself (the default is no);
  - a GA4 Data API credential (deferred).
  - Source: [admin-panel.md](proposals/admin-panel.md).
- [x] **E15. Hosting rules:** (**decided 16 December:** a 1-day cache for `/social/**`; a session checks the leftover root files are unused, then removes them) a `/social/**` cache header (a 1-day stale picture or no-cache), and leftover root files (`app/`, `dist/`, `firebase-debug 2.log`) that can be deleted.
  - Sources: [performance-next.md](plans/performance-next.md), [02-repository-map.md](code-architecture/02-repository-map.md).
- [x] **E16. Open Music Theory proposal (Cursor):** (**answered 16 December:** Bryan: "Yes, it's finished"; its claim can be cleared) the [doc](proposals/open-music-theory.md) is committed, but the handoff still has a Cursor In flight line for it. Say whether that session is finished.


- [ ] **E18. Take your email out of the code** (security audit, 9 December). Your Google address is written into
  `firestore.rules` and the app's JavaScript (the admin check). Anyone reading the site's code can see it. It isn't a
  way in, but it is a phishing target. Say yes, and a session will:
  - add you to `admin/config.adminEmails` (a live Firestore write, so it needs your OK);
  - then remove the literal from the rules and the app.
  - Source: [audit finding 6](security/audit-2026-12-09.md#6-low-for-bryan-the-owners-email-address-is-in-the-code).


<a id="e20"></a>

- [x] **E20. Decide the 10 December improvement round's findings A–U.** Done 10 December: act on all of them. The batches, including the legal wording, were built and merged by 11 December. The write-up is in [history](history/plans/bug-hunt-decisions-2026-12-10.md).
  - Source: [bug-hunt-2026-12-10.md](history/plans/bug-hunt-2026-12-10.md).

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
    - ~~Create the App Store Connect record.~~ Done: builds are on TestFlight.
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
    - ~~Sign in with Apple Services ID and App ID~~ (done 9 December); the key is [A17](#a17).
    - ~~Native sign-in in the iOS app~~ (done 9 December: Apple and Google, offered at first launch; Bryan tested it on his iPhone). Device testing and submission are tracked in [A24](#a24).
  - Signing: an App Store Connect API key, a fastlane match passphrase, and the Android keystore with an offline backup.
  - Later:
    - the Phase 1 spike on real phones (days);
    - Apple's free-apps agreement;
    - Terms and Privacy changes, store listings, privacy labels and Data safety;
    - age ratings, a demo account, screenshots, TestFlight and Play closed test reviews, and launch posts.
  - Sources: [capacitor-app.md](plans/capacitor-app.md), [mobile-app.md](history/plans/mobile-app.md).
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
- [ ] **F11. Home page simplification:** approve the new order and the removals, then sign off. The one job was decided 11 December ([E22](#e22)): start practicing now, with the build box second.
  - Source: [home-page-simplification.md](plans/home-page-simplification.md).
- [ ] **F12. Pick what to build next** from the ranked proposals list, and approve starting the routine editor and lesson-context plan.
  - Sources: [proposals/README.md](proposals/README.md), [routine-editor-and-lesson-context.md](plans/routine-editor-and-lesson-context.md).
- [ ] **F13. Dev environment:** a second Firebase project, Stripe test mode, a $5 OpenRouter dev key, and the dev host and privacy choice.
  - Why: tests would stop touching real money and real users.
  - Source: [dev-environment.md](plans/dev-environment.md).
- [ ] **F14. Credit economics, later:** grow the free pool with revenue, and pay OpenRouter from the Stripe balance (a Stripe Issuing card).
  - Source: [credits.md](features/credits.md).
    <a id="f15"></a>
- [ ] **F15. The circle of five** (asking them, then ~15 min a week for three weeks; added 11 December; you chose five in [E22](#e22)). Five players and teachers you know use Practice Lab for their real practice. One short check-in a week; sessions fix what they report within days. Start asking while the trust work runs, so they arrive when the finish work lands. It is the plan's proof step and the only part no session can do.
  - Source: [professional-tool.md](plans/professional-tool.md#phase-6-proof-then-reach).

## G. Recurring (put these on a calendar)

- [ ] **G1. Google Ads, paused 10 December.** Resume the daily check only if Bryan restarts the campaign. Cost against the $50, search terms, network and device, and outcomes. Near the end, reconcile the final bill.
- [ ] **G2. Weekly, about 15 min: money.** Stripe payments, webhook deliveries, `refund_requests` and `credit_shortfalls`.
- [ ] **G3. Weekly, about 15 min: search.** Search Console impressions and queries, Bing Search and AI Performance, and the weekly scorecard (Ads, GA4, Stripe, admin counters).
- [ ] **G4. Every few weeks, about 15 min: ask Google AI mode, ChatGPT and Perplexity** about "practice lab music" plus a feature, and keep a dated log.
- [ ] **G5. Monthly, about 5 min: OpenRouter.** The paid key's total and expiry, and the free key's $20/month limit staying above the $15 cap.
- [ ] **G6. Quarterly: NJ ST-50** ([B1](#b1)).
- [ ] **G7. As alerts arrive**:
  - refund requests: refund in Stripe, then Admin › Money › Mark refunded;
  - **card disputes**: answer in Stripe before each deadline;
  - credit shortfalls: write off or adjust;
  - feedback rewards: Award or Not used;
  - community reports: Admin › Moderation, within 24 hours (also an App Store rule if the app ships).
- [ ] **G8. Daily while posts are live, about 15 min:** reply to comments on Reddit and forums, and update the posting log.
      <a id="g9"></a>
- [ ] **G9. 31 Dec, 2 min:** glance that the free AI cap moved from the launch counter to $15/month.
- [ ] **G10. As sales grow:** register with Stripe Tax in new jurisdictions when you cross their thresholds.

## Release authority and approvals

- Bryan authorized deploying reviewed, checked work from `main` on 9 December. A GitHub push, live data change, payment, refund or spend still needs his approval each time.
- **Secrets**: you paste every secret (`wrangler secret put`) and sign in to Firebase and Wrangler yourself. Sessions copy the ignored configuration files into new worktrees without opening them, as described in [rules](rules.md).
- **Deleting** a branch, worktree or stash.
- **Granting access**: add staff with the `STAFF_UIDS` secret and admins by email on the admin page, and give Bing access to any new maintainer.
- **Rollbacks** through the Cloudflare or Firebase dashboards, if a session can't do one.
- Sources: [rules.md](rules.md), [setup.md](setup.md), [rollback.md](rollback.md).

---

## Already done, but the docs may still say otherwise

The original setup instructions and decisions are in [completed owner tasks](history/completed-owner-tasks-2026-12-10.md).

- **Admin click-through after the refactor (11 Dec):** Home, People, Money, Messages, Growth, System and Docs on the live site. Bryan: "Admin clickthrough is done and good."
- **Intonation Drone instruments heard (11 Dec):** the real cello, double bass and clarinet recordings. Bryan: "This is working properly."
- <a id="a1"></a>**A1.** Admin alert delivery enabled.
- <a id="a8"></a>**A8.** OpenRouter balance reporting configured.
- <a id="a15"></a>**A15.** December worktree cleanup completed.
- <a id="a16"></a>**A16.** Welcome email delivery verified.
- <a id="a17"></a>**A17.** Apple provider key entered in Firebase.
- <a id="a18"></a>**A18.** Google consent branding published.
- <a id="a20"></a>**A20.** App Store copy, display name and live-lesson scope decided.
- <a id="a21"></a>**A21.** Welcome email sender registered for Apple relay.
- <a id="a22"></a>**A22.** Universal links configured.
- <a id="e17"></a>**E17.** Daily cap on uncharged paid runs chosen.
- <a id="e19"></a>**E19.** Paid prompt pilot completed. Hosted per-call records have a 90-day retention window.

Earlier completions:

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
