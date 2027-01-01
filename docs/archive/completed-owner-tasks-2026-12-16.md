# Completed owner tasks, archived 16 December 2026

Moved unchanged from [Bryan's task list](../human-tasks.md) on 16 December 2026, at his request, so the list shows only what still needs him. Each item keeps its letter and number; links were repointed for this folder. An earlier batch is in [completed owner tasks, 10 December](completed-owner-tasks-2026-12-10.md).

## A. Quick and high impact (15 minutes or less each): do these first

<a id="a28"></a>

- [x] **A28. Give Apple your EU trader status** (~10 min, free; added 16 December). **Done 16 December:** Bryan chose **non-trader** ("I want to register as non trader"); App Store Connect › Business now shows "You have completed all regulatory requirements at this time." If the app ever sells anything itself, revisit this. App Store Connect shows a banner: without a trader status, the app is removed from the App Store in the EU and updates can't be submitted there (Digital Services Act). A trader's address, phone and email are shown on the EU product page, so decide first whether you count as a trader (you sell credits on the website; the app itself is free and sells nothing).
  1. App Store Connect › Business (or the banner's Learn More) › Digital Services Act: answer trader or non-trader.
  2. Tell a session it's done, so `status.md`'s iOS line drops this item.

<a id="a27"></a>

- [x] **A27. Sign Xcode back in to App Store Connect** (~2 min, free; added 12 December). The TestFlight upload of build 1.0 (34) failed: "App Store Connect access for “9DN5X6UGGU” is required. Ensure that your Apple Account usernames and passwords are correct in Accounts settings." Build 34 (all of phone app wave 2, M6–M10, and the settings layout fix) is archived and ready. **Done 12 December:** Bryan signed in; build 34 uploaded ~15:33 UTC. **Again 15 December:** the sign-in had expired and build 35's uploads failed with the same message; Bryan signed in again and 1.0 (35) uploaded. If an upload fails with this message, it's this step again.
  1. Xcode › Settings › Accounts: select your Apple Account; if it says to sign in again, do so.
  2. Tell the orchestrator chat it's done; it uploads build 34 (no rebuild needed).

<a id="a26"></a>

- [x] **A26. Get the AI build tests ready to run** (done 11 December: the key check matched and run 1 started) (~5 min, about $20 of test money, which you approved on 11 December; [plan](../plans/ai-and-money/ai-build-cost-and-speed.md#status-11-december)).
  1. OpenRouter › Keys: raise the **10 December test key's** total limit so about $20 is left on it.
  2. In your Terminal: `scripts/add-paid-key.sh "/Users/bryan/Developer/Music Tool/.claude/worktrees/ai-build-cost"` and paste that test key (the prompt says "MusicLabPaidAutoTopUp"; paste the test key instead). It checks the key before anything is spent, and no session sees it.
  3. Tell a session it's done. Each of the three runs still asks you first, with its cap.

<a id="a24"></a>

- [x] **A24. Submit the iPhone app for App Review** (done 11 December: build 1.0 (29) submitted, "Waiting for Review"; available in 174 countries, all except China mainland, which needs an AI-content filing and a security assessment; release is manual after approval. Bryan: "I think it is submitted") (~20 min, free; submit by about 17 December, because Apple's review slows from 18 to 25 December).
  - **Latest upload, 11 December:** 1.0 (32), built from `b53b86a0`. 1.0 (29) is the build in App Review; the newer builds go out as the first update after approval. They add the screen kept on natively while a tool sounds or listens (phone app plan M2, from 30), the version check, the version line in Settings and the Looper's Part A (31), and the Looper's Part B (32). The listing, screenshots, age rating, App Privacy, free price and review contact were entered on 9 December. Availability and submission remain Bryan’s steps.
  - **Check the screen on the latest build (5 min):** Settings › Display & Brightness › Auto-Lock › 30 Seconds. In the app, play Standard Metronome and leave the phone alone for a minute: the screen stays on. Press Stop: it dims and locks about 30 seconds later. Optional: let Chromatic Tuner listen for a minute; the screen stays on. Put Auto-Lock back. Tell a session how it went; the Simulator can't show this (it never locks).
  1. Install the latest available build in TestFlight. Check audio, microphone permissions, calibration, app switching, headphones and overdubbing on the phone. Also check sign-in, universal links, Report and Block, and export. **Done 11 December on 1.0 (28).** Bryan: "I checked the app and it's good." [Audio checks](../plans/phone-apps/iphone-mic-audio-checklist.md) · [App Review checks](../plans/phone-apps/app-review-risks.md#checks-only-a-real-iphone-can-do) · [Looper changes](../features/tools/looper-flow.md)
  2. Confirm the countries under Pricing and Availability, then select the tested build on the version page. The listing plan records the availability decisions and prerequisites. [App Store listing](../plans/phone-apps/app-store-listing.md#before-submitting-whats-left)
  3. ~~Before submitting, ask a session to put back the Terms' first sentence ("a music practice service: a website and an iPhone and iPad app"; it was changed to the website-only wording on 10 December, bug hunt C) and deploy it, so App Review reads terms that name the app.~~ Done 11 December: live on the site (`12343cf6`) and in build 29.
  4. Choose **Add for Review** and **Submit** once those checks pass. Release is manual after approval.

<a id="a23"></a>

- [x] **A23. Turn on 2-Step Verification for the Google account that owns Google Ads and Firebase** (**already on, checked 16 December:** Bryan's screenshot of the Security page shows "On since Nov 16, 2021"; worth the same glance on his second Google account, which holds GA4) (~5 min, free; Google Ads 541-016-8637 suggested it, 10 December). Go to https://myaccount.google.com/security › 2-Step Verification › Get started, and pick a passkey or the Google prompt on your phone; save the backup codes somewhere safe. If it's already on, tick this. A session can't do it: it changes your account's security and needs your password and phone.

<a id="a19"></a>

- [x] **A19. Delete the Hugging Face Read token** (**done 16 December:** Bryan: "I deleted the token") (~2 min, optional). AI-generated jam tracks are parked ("Band for now", 9 December), so the token made for testing isn't needed: huggingface.co/settings/tokens › delete it. The research and options (an own Space needs HF PRO, about $9/month) are in `docs/proposals/music-gen-plan.md` on the unmerged branch `claude/music-gen-c13cb4`.

<a id="a2"></a>

- [x] **A2. Check the paid OpenRouter key's headroom** (~5 min). **Checked 16 December:** $54.00 of $300 used (18%), expiry 31 May 2027, balance $55.29; the free key used about $10.90 of its $20 month. Auto top-up is on and its threshold was raised from $10 to **$25** (adds $50), so it now sits above `UPSTREAM_LOW_USD` ($20), at Bryan's "Yes, set $25". The monthly recheck is G5. (9 December: $49.69 used, balance $86.95.)
  - Check usage: OpenRouter › Keys › "MusicLabPaidAutoTopUp". Use the key’s current usage and remaining limit for this check.
  - Make sure auto top-up is on, with its threshold above `UPSTREAM_LOW_USD`.
  - Why: when the limit runs out (31 May 2027 at the latest), paid AI stops for paying customers.
  - Sources: [credits.md](../features/app/credits.md), [build-reliability.md](../plans/ai-and-money/build-reliability.md), notes/maintenance.md.

<a id="a7"></a>

- [x] **A7. Approve the page-help privacy sentence** (**approved 16 December:** Bryan: "Approve as written". A session adds it to the privacy policy; switching page help on is E7, after a staff trial) (~10 min). It's `PAGE_HELP_PRIVACY_DRAFT` in `apps/web/src/legal/messages.ts`.
  - Why: the "?" help chat is built and deployed, but stays off until you approve this sentence.
  - Source: [page-help-chat.md](../plans/product/page-help-chat.md).

<a id="a9"></a>

- [x] **A9. `PRACTICE_CODE_SECRET`** (**done 16 December:** Bryan ran the command; Wrangler printed "Success! Uploaded secret PRACTICE_CODE_SECRET" for the Worker `practice-lab-free`) (~5 min): run `wrangler secret put PRACTICE_CODE_SECRET` with any long random string (it isn't set today).
  - Why: teachers' completion codes can't be verified on the live site without it.
  - Source: [teaching-and-lessons.md](../proposals/practice-and-lessons/teaching-and-lessons.md).

<a id="a11"></a>

- [x] **A11. Say when and where the build-reliability check may read D1** (~2 min). It's a read-only look at failed builds since the 7 December deploys. **Done 12 December:** Bryan said "OK" to a read-only D1 look, now; it also covers A25's three read-only D1 queries.
  - Source: [status.md](records/status-2026-12-19.md), Open tasks.

<a id="a12"></a>

- [x] **A12. Give four tools their picture** (**done 16 December:** a session opened them in Bryan's signed-in Chrome at his request; all 15 tools on Your tools now show a picture. `unkink-log-a18947` no longer exists: "Tool not found", and it isn't in Recently deleted) (~5 min). (Its first part, a question in "Make the UI impeccable", went away with that chat; the UI polish is live.)
  - Sign in as yourself and open the four tools that still have no picture: the "From Community" Fretboard Intervals copies `04b3fa` and `3f1a62`, `chord-play-along-0ee3f3`, and `unkink-log-a18947`. Opening them gives them a picture.

<a id="a14"></a>

- [x] **A14. Close GitHub issue #12** (**done 16 December:** replied and closed as completed, at Bryan's "Yes, post and close") (~5 min). The "$5 pack charged $5.33" report is the tax-inclusive price, which is now live. Reply and close.

## C. Test sittings: batch these (real phones, two devices, ears)

<a id="c9"></a>

- [x] **C9. Blind-rate the AI build tests** (done 11 December: Bryan rated runs 1 and 2; run 3 was rated by the test session at his request in its chat. The smaller prompt, the brief and edits are all switched on. Tools kept in [the archive](../archive/ai-build-tests-2026-12-11/README.md).) (~45 min a run, three runs; after each paid run of [A26](#a26)'s tests). Admin › System › Prompt comparison, blind mode: the 13 new-tool pairs and five of the eight change or fix pairs, as you chose on 11 December. **Add to my tools** keeps any tool you like. A step goes live only if you rate it no worse ([the gates](../plans/ai-and-money/ai-build-cost-and-speed.md#how-quality-is-protected)).

<a id="c19"></a>

- [x] **C19. Timing with AirPods on your iPhone, about 5 minutes** (**done 16 December on TestFlight 1.0.1 (37):** on the phone speaker Measure said "no delay to allow for on this device"; with AirPods, Bryan: "It worked with the airpods", and for the light, the taps and the output-change notice, "Yea it worked." The measured number was not noted.) (16 December, pass 3 package D2; needs the sandbox and app deploy of `claude/rhythm-timing-headphones-aa8f33`, in Safari or any TestFlight build). Silent switch off is not needed; AirPods in.
  1. Open **Timing Trainer**, press Play and watch the beat light for a few bars. Before measuring it will probably lead the click: that is the fault being fixed. Stop.
  2. Open **Advanced**, press **Measure** (in Safari pick "Bluetooth headphones"; the app may already know), press Start, listen to four clicks, then tap the big button on the next eight.
  3. Note the number it reports (AirPods are usually 150 to 250 ms).
  4. Press Play again. **Does the light now land on the click?**
  5. Tap the pad steadily on the beat through a clicked bar and a silent bar. **Does it say you are on time (within about 20 ms), not late?**
  6. Take the AirPods out. A notice under the tool should say the sound output changed (in Safari it asks what you are listening on). Play: the light should land on the phone speaker's click too.
  Tell a session the number from step 3 and yes or no for steps 4, 5 and 6. If the light is still early or late, say roughly by how much. Method and limits: [latency and accuracy](plans/tools-and-templates/latency-and-accuracy.md).

<a id="c18"></a>

- [x] **C18. Sound with the silent switch on, in the app, about 5 minutes** (**done 16 December on TestFlight 1.0.1 (37):** metronome, Looper playback, Loop a Passage, drone, then AirPods; Bryan: "All Worked") (15 December, your "no sound with the switch on"; needs the first TestFlight build with branch `claude/dreamy-mendel-2777f7`, which changes Swift). Switch on: the metronome straight away, Looper playback, Loop a Passage with your own file (and transposed), the tuner drone; then again with Bluetooth headphones, and pull them mid-sound. [The check](../plans/phone-apps/iphone-mic-audio-checklist.md#checks-on-the-next-testflight-build-silent-switch-on-about-5-minutes). Nothing here can be checked headless.

<a id="c16"></a>

- [x] **C16. The app on an iPad, about 5 minutes, only if you have one** (**answered 16 December:** Bryan: "no iPad". Whoever makes the next TestFlight build runs the check in a silenced Simulator instead.) (12 December, phone app task M15; needs the first TestFlight build with M15). Upright, sideways, turning it, Split View and the keyboard. [The check](plans/phone-apps/ipad-check.md). If you have no iPad, say so: whoever makes the next TestFlight build runs it in a silenced Simulator instead.

<a id="c17"></a>

- [x] **C17. Sound with the screen locked, about 10 minutes** (**done 16 December on TestFlight 1.0.1 (37):** locked metronome, the lock screen card and its Pause, another app, a drone, his own file, Music beside it, headphones out, a listening tool; Bryan: "Yea it all works.") (15 December, phone app task M12; needs the first TestFlight build with M12, which waits for Apple's verdict on 1.0 (29)). Lock the phone while the metronome, a drone and a file play; the lock screen's Pause; Music beside it; headphones out; a call; a tool that listens. [The check](plans/phone-apps/iphone-lock-screen-check.md). Step 1 decides whether a native player is needed.

<a id="c15"></a>

- [x] **C15. Home-screen shortcuts in the app, about 2 minutes** (**done 16 December on TestFlight 1.0.1 (37):** Bryan: "Both worked", of the shortcuts and the Safari first tap) (12 December, phone app task M13; needs the first TestFlight build with M13). Hold the app's icon and choose Metronome from a closed app, Tuner from a running one, and the last tool you opened. [The check](plans/phone-apps/iphone-shortcuts-check.md). Only a real phone shows the menu.

<a id="c14"></a>

- [x] **C14. Dark launch, sideways and taps in the app, about 5 minutes** (**done 12 December on 1.0 (34)**: no light flash in dark mode, twice; no bounce at all; sideways fine both ways on Library and a template; switch, routine-step and delete taps all felt. The failed-import buzz couldn't be tried: the Files picker greys out files of the wrong type. Bryan: "All good.") (12 December, phone app tasks M9 and M10; needs the first TestFlight build with them). Open the app in Dark Mode (no light flash), turn it sideways (the top bar reaches both edges), and feel the taps on a switch, a routine step, a delete and a failed import. [The check](plans/phone-apps/iphone-small-finish-check.md). Nothing here can be checked headless.

<a id="c13"></a>

- [x] **C13. The app at your text size, about 5 minutes** (**done 16 December on TestFlight 1.0.1 (37):** his own size and the largest accessibility size; Bryan: "It worked") (12 December, phone app task M8; needs the first TestFlight build with M8). Look once at your own text size (nothing should look different) and once at the largest accessibility size. [The check](plans/phone-apps/iphone-text-size-check.md). Nothing here can be checked headless.

<a id="c12"></a>

- [x] **C12. Calls, Siri, alarms and headphones in the app, about 10 minutes** (**done 16 December on TestFlight 1.0.1 (37):** a declined call, an answered call, Siri, a timer (with the Metronome, since the Looper's overdub is broken) and headphones out; Bryan: "all worked") (12 December, phone app task M7; needs the first TestFlight build with M7, which the orchestrator uploads). Call the phone mid-tool from another phone, ask Siri, let a timer ring, pull headphones and take AirPods out, lock and come back. [The script](plans/phone-apps/iphone-interruptions-check.md). Nothing here can be checked headless.

<a id="c10"></a>

- [x] **C10. Sound review, 30–45 minutes, on headphones** (**done 12 December**: 51 keep, 22 fix, 1 cut; [ratings](records/sound-review-round-1.md)) ([professional tool plan](../plans/product/professional-tool.md), task 1.2; **the page is live since 11 December**). 21 of the 74 clips carry a machine flag (clipping, loudness or a thin tone); the band styles' loudness spreads from −20.4 to −8.9 LUFS, so some will sound much quieter than others. Admin › System › Sound review: press **Start listening** and say Keep, Fix or Cut for each band style, instrument, drone sound and click, with a note where it helps. Keys K, F and C work too; Keep goes to the next one by itself. Nothing changes in the pickers until a later step, which acts on your ratings. When you're done, press **Copy ratings** and paste it into a chat. [How it works](../features/tools/sound-review.md)

<a id="c7"></a>

- [x] **C7. iPhone app after the plugin fix** (**done 16 December on TestFlight 1.0.1 (37):** sign-in, splash, Open in new tab and haptics; Bryan: "All worked") (~5 min, next iOS build after the 9 December security audit).
  Tools can no longer call the app's native code; the app's own page still can. On the phone, check that these
  still work:
  - Google and Apple sign-in;
  - the splash screen goes away;
  - a tool's **Open in new tab** (YouTube search) opens the browser sheet;
  - haptics.
  - Source: [audit finding 1](../security/audit-2026-12-09.md#1-medium-fixed-in-the-iphone-app-a-tool-could-call-any-native-plugin).

## D. Short dashboard and setup work (15–60 minutes, medium impact)

<a id="d10"></a>

- [x] **D10. Move the repository out of iCloud** (added 16 December). **Done 16 December by the orchestrator:** the repository is at `~/Developer/Music Tool`, and the old Documents path is a symlink to it. The old iCloud copy was deleted on Bryan's OK the same day (Finder could not trash it because parts were cloud-only).

## E. Decisions: one sitting each (5–30 minutes), product and risk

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
  - Source: [bug-hunt-2026-12-15.md](../plans/code/bug-hunt-2026-12-15.md#not-fixed-smaller-unassigned).

<a id="e24"></a>

- [x] **E24. Professional phone app plan: four decisions.** Done 11 December, in a form: a build 30 or later with the version check and native keep-the-screen-on if both are merged and checked on your phone by 15 December, otherwise build 29 (build 28 plus the Terms sentence) ([A24](#a24)); headphones pulled out keep the sound playing (not the recommendation); the app follows the phone's text size, with a cap; unit checks on every push to GitHub (the repository is public, so free).
  - Source: [professional-phone-app.md](../plans/phone-apps/professional-phone-app.md#decisions-for-bryan).

<a id="e23"></a>

- [x] **E23. Privacy wording for the two counters (return and errors).** Done 11 December: you said yes, and the sentence is in the privacy policy ("Last updated 11 December"). (2 min.) [Decision 5](../plans/product/professional-tool.md#decisions-for-bryan) said yes after a session checks the policy. It did (11 December): the "Usage counts" bullet covers anonymous daily totals in general, but says nothing about failures, and nothing about the browser keeping two dates on your device to count people coming back. Yes or no to the [proposed sentence](../plans/product/professional-tool.md#decision-5-the-privacy-check-task-08-11-december); on yes a session adds it to the policy, pins it with a test, then builds the counters. No change to the policy or the app until you answer.
  - Source: [professional-tool.md](../plans/product/professional-tool.md#decision-5-the-privacy-check-task-08-11-december).

<a id="e22"></a>

- [x] **E22. Professional tool plan: nine decisions.** Done 11 December, in a form: agreed the audience and promise; the daily five as listed, with Tab Riff Trainer as the third signature; the home page leads with practicing, page title included (replaces the 10 December call that the copy stays); practice history on the Library; the two counters after a privacy check; only sound with the screen locked for the phone app after approval; fewer, better (cut sounds leave, no new templates until the daily five pass); a circle of five ([F15](../human-tasks.md#f15)); ads and outreach "not for another few weeks after the app is greatly improved".
  - Source: [professional-tool.md](../plans/product/professional-tool.md#decisions-for-bryan).

<a id="e21"></a>

- [x] **E21. Free builds: Opus at high or medium effort?** Done 11 December: **medium** (Bryan). (5 min.) You chose Opus for free builds on 11 December. The one free-tier-style build in the records took 4 min 17 s at high effort (16.7k of its 30k output tokens were reasoning) and cost $2.74 with a cold cache, so the $15 a month covers about five free builds today, and about fifteen once the smaller prompt is live. Opus at medium effort took about 67 s a tool when it was last measured (30 November, four tools), and writes less reasoning, which is most of the output cost. The test runs don't cover Opus (Sonnet only, your budget), so this is a judgment call: how fast a new person's first tool arrives against the last bit of quality. [Plan](../plans/ai-and-money/ai-build-cost-and-speed.md#status-11-december)

<a id="e3"></a>

- [x] **E3. Free AI budget.** Stay at $15/month, or spend $75–250/month as acquisition cost. **Decided 16 December:** Bryan: "Raise it to 30 a month". Not applied yet: a session raises the Worker's cap, and the free OpenRouter key's $20 monthly limit has to go above $30 first (Bryan, or a session with his OK).
  - Source: [competition-and-monetization.md](../plans/reaching-musicians/competition-and-monetization.md).

<a id="e8"></a>

- [x] **E8. Feedback rewards:** keep or remove the current announcement, and republish it if the button isn't showing. **Answered 16 December:** the feedback banner was removed at Bryan's request (merged; goes live with the next deploy).
  - Source: handoff Open tasks.

<a id="e9"></a>

- [x] **E9. Score Player:** (**decided 16 December:** not now; scores stay on the device, revisit with paid plans) is cloud storage for scores worth the cost (Pro or Teacher only)? Should phases 1–5 be free, or recording sync behind Pro?
  - Source: [score-player.md](../plans/songs-and-scores/score-player.md).

<a id="e10"></a>

- [x] **E10. Find the chords (was Song Chord Map):** (**decided 16 December:** research the cost first; a session prices the options and checks the Essentia.js licence, no spend yet) is a paid server-side model worth it? Check Essentia.js's AGPL licence before using it.
  - Source: [song-chord-map-robust.md](../plans/songs-and-scores/song-chord-map-robust.md).

<a id="e11"></a>

- [x] **E11. "Name it" twice in Fretboard Shapes.** (**16 December:** Bryan: "Whatever you recommend". The session's recommendation, in line with "fewer, better": keep Find notes' Name it and take Notes out of Shapes, if a session first confirms Notes offers nothing Name it lacks; otherwise keep both. Anything removed goes to the archive.) Round 2 put Fretboard Finder in Fretboard Shapes as its Find notes mode, whole. So naming a note on the neck is in Find notes (Name it) and in Shapes (Notes). Once you've tried both, keep both or say which goes.
  - Source: [template-reduction-2.md](plans/tools-and-templates/template-reduction-2.md), Task 4.
  - **Result (16 December, orchestrator):** both kept. Shapes' Notes (in `templates/fretboard-shapes.html`) has what Name it lacks: banjo, German/fixed-do/Ut/number note names, both spellings, natural/all/own note sets with per-note accuracy, the 60-second challenge with best scores, misses asked again, frets to 15, hearing the answer, and screen-reader announcements. No code changed.

<a id="e13"></a>

- [x] **E13. zod to zod/mini** (**decided 16 December:** defer) (about a week of session work for speed): approve or defer.
  - Source: [performance-next.md](../plans/code/performance-next.md).

<a id="e15"></a>

- [x] **E15. Hosting rules:** (**decided 16 December:** a 1-day cache for `/social/**`; a session checks the leftover root files are unused, then removes them) a `/social/**` cache header (a 1-day stale picture or no-cache), and leftover root files (`app/`, `dist/`, `firebase-debug 2.log`) that can be deleted.
  - Sources: [performance-next.md](../plans/code/performance-next.md), [02-repository-map.md](../code-architecture/02-repository-map.md).

<a id="e16"></a>

- [x] **E16. Open Music Theory proposal (Cursor):** (**answered 16 December:** Bryan: "Yes, it's finished"; its claim can be cleared) the [doc](../proposals/tools/open-music-theory.md) is committed, but the handoff still has a Cursor In flight line for it. Say whether that session is finished.

<a id="e20"></a>

- [x] **E20. Decide the 10 December improvement round's findings A–U.** Done 10 December: act on all of them. The batches, including the legal wording, were built and merged by 11 December. The write-up is in [history](../history/plans/bug-hunt-decisions-2026-12-10.md).
  - Source: [bug-hunt-2026-12-10.md](../history/plans/bug-hunt-2026-12-10.md).

## Added 28 December: two test sittings

Moved unchanged when the testing checks went to [Test later](../test-later.md).

<a id="c20"></a>

- [x] **C20. Try TestFlight 1.0.2 (39) on your iPhone** ([upload log](../log/releases/2026-12-17-ios-build-39.md)). After testing, say “submit 1.0.2 for review” if you want it submitted. The Looper checks below and [C22](../test-later.md#c22) can be done together.
  - **Done 18 December: iOS 1.0.2 (38) submitted for App Review**, "Waiting for Review", manual release after approval ([log](../log/releases/2026-12-18-ios-1-0-2-submitted.md)). Build 39's extras (My files, the old practice links) and the Looper count-in and phone-microphone changes ([C25](#c25)) follow in a later build.
  - **18 December, on 1.0.2:** the Free-mode trim passes ("Yes this works") and so does the app in another language ("Yes this works"). Overdub passes too: "It works and it works with headphones too." **Every C20 check now passes. Bryan, 18 December: "Submit 1.0.2 now"; passed to the orchestrator to route (the Apple Store deployment session is archived). Tick this when a session confirms it is submitted.** Two new Looper requests from the same sitting, for a session (not blockers he named): the on-screen 4, 3, 2, 1 count-in starts before the metronome's count-in ("They should be in sync"); and with headphones in, the phone's own microphone should record while the headphones only play ("The headphones should just handle playback"), with the take lined up to what he heard.
  - **Both Looper faults are fixed (16 December), live on the website (app `bb008d10`) and in the iPhone app from build 1.0.2** ([log](../log/songs-and-sound/2026-12-16-looper-iphone-overdub-trim.md)). **Your check on 1.0.2, then say "submit":** press Overdub (it should record, with no "phone needed the sound" note), and in Free mode end a take with a press after about 3 seconds of quiet (Play should come round straight after the last note). The trim can be tried today in Safari on the iPhone; the Overdub fault was in the app only, so it needs 1.0.2.
  - **Sitting of 16 December on 1.0.1 (37): submission on hold for 1.0.2.** Passed: sound on the first tap in the app ("Yes it does"); Community and a Community tool signed in ("the pages do not go blank"); a Looper take with Pause then Play ("It does"). Timing Trainer's Measure also passed, with AirPods ([C19](#c19)). The first tap in Safari makes sound too ("Both worked"). Every C20 check passes except the Looper's overdub, below.
  - **Looper overdub is broken, every time, even after force quitting** (blocks submitting). Bryan: "When I click overdub it gets ready to record and then says stopped because phone needed sound even though no event took place that would require it." and "the overdub is still not working even after force quitting the app." Output device not yet known.
  - **Looper silence at the end of a take.** Bryan: "it doesn't trim silence off the end of the recording which was a requested feature", then "it trims the silence off if I wait for 5 seconds... but it should do that even if I stop the recording after 3 seconds".
  - **Beat flash.** Bryan: "I don't want the screen to flash for each beat." Standard Metronome v8 defaults Flash to Off (website with the next release; the app from the build after 1.0.1). In 37: the Metronome's Settings › Flash › Off.

<a id="c25"></a>

- [x] **C25. Looper count-in and the phone's microphone with headphones, about 10 minutes** (the TestFlight build after 1.0.2 (40); on the website after the 18 December release). [Log](../log/songs-and-sound/2026-12-18-looper-countin-phone-mic.md)
  - **21 December, on 1.0.2 (42):** the phone's microphone with headphones passes (recording from the phone, playback in the headphones, "much better quality"). The count-in was still out of step, now the other way, with three more problems: follow-up in [C27](../test-later.md#c27).
  1. Speaker, no headphones: record a 1-bar loop, press Play, then "Count in, add a layer". Each number (4, 3, 2, 1) should change on its click, not before. Also Record with "Count in one bar" on: the same.
  2. AirPods in: the same two count-ins. If the numbers still lead, run Measure (Timing Trainer or the Looper's Settings) with the AirPods and try again.
  3. AirPods in: record a take, then an overdub, playing along with clear notes (claps are fine). The playback in the AirPods should stay full quality (not phone-call sound) while it records, and the new layer should sit on the beat with the first, not late.
  4. Wired headphones with a microphone (if you have them): the same take and overdub. To tell which microphone recorded, tap the phone near its bottom microphone while recording: it should be loud in the layer; tapping the headset's microphone should be faint.
  Say which step, if any, was wrong, and on what (speaker, AirPods, wired).
