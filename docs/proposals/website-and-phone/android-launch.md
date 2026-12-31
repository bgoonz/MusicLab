# Launching on Android

Researched 29 December 2026. Nothing built for this proposal. It covers whether to put the app on Google Play, what
Google asks for today, how Android sound behaves, and which open Capacitor decisions are still open. Store rules were
read on Google's own pages on that date. Nothing here is legal advice. No Android phone was used.

Labels: **Checked** (read in the source or our code), **Reported** (someone's claim), **Estimate** (working shown).

## Short answer

**Not yet.** Keep the Android project building, and don't open a Play account now.

- Android musicians already have the website in Chrome, with every feature. The app adds offline use and a store
  listing. It does not yet have sign-in, and nobody has heard it on a real phone.
- It would be a fourth thing in focus. Bryan's rule of 28 December allows three, and phone interface and Looper
  work in those three helps Android too.
- Waiting costs nothing. **The 1 February and 1 March 2027 dates in our docs don't apply until a Play account exists.**
  A new account answers the trader question when it is created.
- One useful thing now: a 45-minute sound check on a real Android phone. It tests the website and the app's hardest
  risk together, and it is already on Bryan's list (C1 and [C24](../../human-tasks.md#c24)).

**What turns "not yet" into "go": all three of these.**

1. The phone interface work is live, so a focus slot is free.
2. The Android phone check passes (the pass marks are in [step 1](#build-plan)).
3. At least **15 named people** with Android phones say yes to a two-week test.

**What turns it into "no":** fewer than 15 people after a month of asking, or a tuner or timing tool that can't be
trusted on ordinary phones. Look again on **1 March 2027**. By then Google's address rule has started and may have
changed.

A Trusted Web Activity (a store app that opens our website in Chrome) is not a cheaper way in. See
[question 5](#5-a-web-app-or-trusted-web-activity-first).

## Decisions for Bryan

| ID | Question | Recommendation | Cost and effort |
| --- | --- | --- | --- |
| AN1 | Launch on Google Play now, or wait? | **Wait.** Look again on 1 March 2027 with the three conditions above | Nothing now |
| AN2 | When it launches: every country, or everywhere except the EEA and UK? | **Leave out the EEA and UK (31 countries) at first.** Google then lets you declare as a non-trader, which should keep your address and phone off the listing | Free. Android users there keep the website |
| AN3 | Wait for Google sign-in before the closed test, or test as guests? | **Sign-in first.** Without it, tools built on the website never reach the phone, and that is what sets Practice Lab apart | About a week of a coding session |
| AN4 | In the Android app, mention that tools are built on the website, with no link? | **Yes, words only.** Google allows the sentence but not a link that ends at our checkout | S |

Everything else below can be decided from the evidence, so it is not in the table.

## What exists today

**Checked in the code on this branch.**

- **The Android guest preview is merged.** Commit `2a16e80e` is in `main`'s history.
  [apps/mobile/README.md](../../../apps/mobile/README.md) still says it isn't.
- **It has:** microphone and camera permission for the app's own page only, screen kept on, My files with sharing, the
  offline copy of the sandbox, haptics and the back button. Code: `apps/mobile/android/app/src/main/java/`.
- **It targets Android 17** (API level 37, the number Google uses for an Android version) and runs on Android 8 and
  later (`apps/mobile/android/variables.gradle`).
- **It was only tested on a muted emulator** ([log](../../log/releases/2026-12-17-android-preview.md)).
- **Guests only.** `apps/web/src/app/services.tsx` forces a local guest account on Android.
- **No purchases.** The app build leaves out pricing, credits and AI. The Worker also refuses checkout from the
  app's address (`apps/worker/src/app.ts`).
- **Not there:** Google sign-in, handling of calls and headphone changes, background sound, verified web links
  (`assetlinks.json`), a release key, Play listing, and a public page for asking to delete an account.
- **The website** has an install manifest (`apps/web/public/site.webmanifest`) and no service worker, the browser
  feature that would let it work offline.

## 1. Google Play's rules today

| Topic | The rule, **Checked** on Google's pages | What our docs say |
| --- | --- | --- |
| Fee | $25 once | Correct |
| Identity | Legal name and address come from a Google payments profile, with government ID. A new personal account must also prove it has a **real, unrooted Android phone** (Android 10 or later) through the Play Console app | The phone check is missing |
| What is always public | Legal name, country and developer email | Not mentioned |
| Closed test | At least **12 testers opted in continuously for the preceding 14 days** when you apply. Then a form asks what testers used, what they said and what you changed. Review "usually" takes seven days or less | Correct, but it leaves out the form |
| What doesn't count | Someone who leaves early. If they come back, their 14 days start again. Google can also ask for more testing if testers barely used the app | Not mentioned |
| Android version | From 31 August 2026, new apps and updates must target Android 16 (API 36). We target 37. No 2027 date is published. API 37 from about 31 August 2027 is an **Estimate** from the yearly pattern | Fine |
| Trader status | Existing accounts by 1 February 2027. **New accounts at creation** | "Before 1 Feb" is wrong for an account that doesn't exist |
| Trader details | From **1 March 2027**, an individual trader's address and phone show to users everywhere | Correct |
| P.O. box | **Not accepted.** Google wants a physical address in the payments profile | **Wrong:** F6 and capacitor-app.md suggest one |
| Data safety form | Required for closed, open and production tracks, with a privacy policy link. The internal test track is exempt. Sound processed only on the phone need not be declared | Close enough |
| Account deletion | If people can make an account in the app, it needs a way to delete it in the app **and** a web page naming the app where they can ask without reinstalling | Correct, page not built |
| Community tools | Accept terms before posting, report content and people, block people. Community already has reporting and blocking | Correct |

**Trader status and the address.** A trader is someone acting for their business. Google's signs include regular
income, and the website sells credits. Assume **trader** if the app is offered in Europe. But Google's page also says:
"If you don't distribute apps in the European Economic Area or the United Kingdom, you can declare as a non-trader."
That is why AN2 leaves those countries out. Google also shows a full address for anyone who "monetizes on Google Play";
this app would not.

Three limits on that advice:

- The legal name is public either way.
- Whether a rented office or virtual address passes is unclear. Google asks for a real physical address and may ask for
  proof. Don't buy one for this.
- Google told the press in November that it is "exploring ways to minimize" what is shown (**Reported**). That is
  another reason to look again in March.

**Installing outside Play.** Developer checks began on 30 September 2026 for participating stores in Brazil,
Indonesia, Singapore and Thailand. They go worldwide "in 2027", with no date found for the US. Handing a test build
directly to a few people in the US still works now. A Play account covers these checks later. The free "limited
distribution" account (50 devices, no ID) is aimed at hobby apps with "no commercial intent", so don't use it.

**Don't open the account early.** Google closes accounts that are over a year old and inactive, and keeps the $25
(**Checked**).

## 2. Payments and what the app may say

The app can stay free with everything bought on the website. Google calls this "consumption only" and allows it.

| | iPhone app today | Android: allowed? |
| --- | --- | --- |
| No prices, credits or checkout in the app | Yes | Yes. Keep it |
| Using things made or paid for on the website after signing in | Yes | Yes |
| Words such as "Build your own on our website" | Yes, with no prices | Yes. Google even allows "Go to our website to upgrade" when it is not a link |
| A **link** that opens the website, where credits are sold | Yes, "Build your own on the website" opens it signed in | **Not as it is.** Links to help, privacy or account pages are fine only if the page doesn't "eventually lead to" another way to pay |
| Links to checkout | No | Only through Google's US or EEA programs, with reporting and fees |

So on Android:

- Show the "build on the website" words with no button (AN4). `BuildOnWebsite.tsx` hides the card there today.
- Keep the signed-in website link (the [handoff](../../plans/phone-apps/app-to-web-sign-in.md)) off on Android.
- Before launch, list every link from the app to our site. The site's own menu can reach credits, so point Android at
  plain pages for privacy, terms, help and account deletion with no route to buying. Nothing in the web code hides
  buying for `?from=app` today.
- Don't join the US program. For an enrolled app, purchases within 24 hours of a link are charged, commonly at 10% and
  up to 20% for some older installs. We would pay for sales the website makes anyway.

## 3. Sound on Android

**There is no good published measurement of sound delay for a web view or Chrome across current phones.** I found
native figures, single reports and old tests. A phone check is the only honest answer.

| What | Figure | Label |
| --- | --- | --- |
| Native apps, in and out, average of popular phones, 2021 | 39 ms | Reported by Google |
| Native best case, and the same phone with the slow setting | 20 ms and 205 ms | Reported by Google's Oboe guide |
| One low-cost Samsung A10 in Chrome, tap to sound | about 300 ms, against 70 ms in a native app | Reported, one user, old Android |
| Bluetooth headphones, average by codec on four phones | 308 to 369 ms | Reported by SoundGuys, tests from about 2019 |

**What Chromium's code says (Checked, December 2026 source):**

- It uses Android's modern low-delay audio path by default. Phones that say they don't support low delay get a buffer of
  2,048 samples or more, about 43 ms at 48 kHz, before the phone's own delay. **Cheap phones are the risk.**
- We ask for a raw microphone with echo cancelling off (`apps/web/src/services/sound/raw-mic.ts`). With input processing off,
  Chromium avoids switching the phone into call mode. That is right for us.
- **On phones, input and output are chosen as one pair.** Picking a Bluetooth microphone moves playback to the
  call-quality link. Chromium's own comment says a different input and output "wouldn't actually work".
- Our fix for the iPhone, using the phone's own microphone while Bluetooth headphones play
  (`apps/web/src/services/sound/phone-mic.ts`), looks for names such as "iPhone" or "built-in". Chromium's Android list used
  "Speakerphone" when last checked (November 2024 source), so the fix would not fire. Adding the word may not be
  enough, because choosing it can also move playback to the speaker.

**Sound with the screen off.** Android 17 needs a foreground service (a visible "this app is running" notice) for sound
in the background. Without one, sound fails **silently**, and may come back much later. Our app targets Android 17 and
has no such service. Android's web view also has no lock-screen media controls. So version 1 should **stop the
tool when the app leaves the screen** and say why. A media service, its Play declaration and demo video can come later
if people ask.

**Which tools are at risk:**

| Tool | Risk | Why |
| --- | --- | --- |
| Metronome, sight reading, ear training | Low | Sound is scheduled ahead. A steady delay doesn't matter |
| Tuner | Low to medium | Delay makes the needle late, not wrong. Phone noise filters could thin a held note |
| Timing Trainer, taps and speaker | Medium | A steady delay can be measured and removed. The sound check already does that (`apps/web/src/sandbox/sound-check/sound-check.ts`). A delay that wanders can't be |
| Timing Trainer, Bluetooth | High | Large delay that changes with phone and headphones |
| Looper, speaker or wired | Medium | It needs one correct delay number, and the speaker leaks into the next layer |
| **Looper, Bluetooth headphones** | **High** | The paired input and output problem above. For version 1, ask for wired headphones on Android |

**Recommendation:** promise the tuner, the metronome and wired or speaker timing if the phone check passes. Show a
plain note for Bluetooth. Don't write native audio code; it would only cover the app's own tools, not user-made ones.

## 4. The open Capacitor decisions

From the [decisions table](../../plans/phone-apps/capacitor-app.md#decisions-for-bryan). F6 lists #3 and #5 to #13 as open.
**Only #3 is really open.** The iPhone launch and later decisions settled the rest.

| # | Decision | State | Answer |
| --- | --- | --- | --- |
| 3 | Platforms and order | **Open for Android** | iPhone went first. Android waits for the triggers above |
| 5 | Age rating, live lessons | Settled 10 December | 13+; live lessons are website only (`apps/web/src/app/features.ts`). Do the same on Android |
| 6 | Community in the app | Built | Browse, run, rate, report and block; publish on the website |
| 7 | iPhone MIDI in version 1 | Not chosen 11 December | Later, only if people ask. On Android, the phone check should see if Web MIDI works by itself |
| 8 | Offline sandbox | Built on both | Keep |
| 9 | Lock screen | Built on iPhone | Android version 1 stops when it leaves the screen |
| 10 | Analytics | None in the app | Keep none. Play Console gives installs and crashes |
| 11 | Name and ID | Settled by the App Store listing | "Practice Lab Music", `com.practicelabmusic.app`. A trademark search is still separate |
| 12 | Purchases | None | Keep none, in the way described in [question 2](#2-payments-and-what-the-app-may-say) |
| 13 | Daily reminder | Not chosen 11 December | Later, only if people ask |

## 5. A web app or Trusted Web Activity first?

| | Website in Chrome (today) | Installed web app | Trusted Web Activity | Our Capacitor app |
| --- | --- | --- | --- | --- |
| Play account, ID, 12 testers | No | No | **Yes** | Yes |
| Sign-in, saved tools, AI builder | Yes | Yes | Yes, but see selling | Not yet, and never the builder |
| Selling credits | Yes | Yes | **Must use Google's billing or be hidden** | Hidden already |
| Works offline | No | No, until a service worker is built | Same | Yes |
| Microphone and sound | Chrome | Chrome | Chrome | Web view, same engine |
| Cost from here | Nothing | S for polish | M, mostly hiding purchases | L in total |

**The website is already installable (Checked against Chrome's list).** The manifest has a name, a start page,
"standalone" display and icons at 192 and 512 pixels. Chrome no longer lists a service worker as a requirement. So an
Android user can open the menu and add it to the home screen today. It has no address bar then, but it still needs a
connection.

**Recommendation: tell Android users about that first.** The website shows "Get the app" to iPhone browsers only
(`apps/web/src/app/banners/GetAppBanner.tsx`). A calm "Add to your home screen" for Android, shown after a finished practice,
is a small job. Add a cropped-safe icon (called "maskable") and an `id` to the manifest at the same time. This belongs
inside the phone interface work rather than as a new item, and it is worth doing only when that work is live.

**Skip the Trusted Web Activity.** It has the same account, testers and store rules, and then puts our shop inside a
Play app. The Capacitor app has already solved that part. **Skip offline for the website too.** A service worker can
serve old versions after a deploy, and needs its own careful plan.

## 6. Finding 12 testers fairly

Google suggests friends, family, colleagues, classmates, local groups and online communities. Its page doesn't say
whether paid testers are allowed. Bought or swapped testers are still a bad idea: they don't practise, Google asks
how testers used the app, and its policy bans faking or incentivizing installs, ratings and reviews.

1. **Count first.** Ask for a simple yes before paying $25. The needed answers are: has an Android phone, has a Google
   account, plays an instrument, is an adult, and can keep the app for three weeks. Aim for **20 names, start with at
   least 15**, so three can drop out.
2. **Ask in this order:** people Bryan plays or studies with; one or two teachers and their adult students; people who
   already wrote in using Android; then communities in the [adoption plan](../../plans/reaching-musicians/adoption-plan.md#part-b-steps-that-need-bryan) whose rules
   allow it.
3. **A line on the website for Android visitors** ("Want to test the Android app?") can link to the feedback form. Keep
   the email list out of the repository.
4. **Run it as a real test.** Send three small jobs: tune up, do a timing drill, use it with no signal. Ask one question
   at day 3, day 7 and day 14. Ship one update from what they say, because the form asks what changed.
5. **No payment, no credits for joining, and never anything for a rating.** A thank-you afterwards that isn't tied to
   installing or reviewing is fine, but the simplest choice is none.
6. Use Play's **internal test** first (up to 100 people, no waiting). Time there does **not** count towards the 14 days.

## Build plan

Nothing below starts until AN1 is "go", except step 1. S = a day or two, M = about a week, L = several weeks.

| Step | What | Files | How it is tested | Effort |
| --- | --- | --- | --- | --- |
| 1 | **Phone check** (can be done now): website and guest app on one mid-range phone | None; use the [checks](../../plans/phone-apps/mobile-offline.md#physical-device-checks) | Pass marks below | S, plus Bryan 45 min |
| 2 | Google sign-in with Android's Credential Manager; restore account prompts; delete the account in the app | A new Java plugin beside `MainActivity.java`; `services.tsx`; `sign-in-error.ts`; `apps/web/src/native/` | Unit tests; sign in, out and delete on a phone with a throwaway account | M |
| 3 | Stop on leaving the screen, on a call and when headphones go; Bluetooth note | A new Java audio plugin; `native/shell.ts`; `phone-mic.ts` | Unit tests; phone with a call and two headsets | S to M |
| 4 | Words-only website card; list and clean every outside link; public account deletion page | `BuildOnWebsite.tsx`; `native/shell.ts`; `App.tsx` | App-build browser test: no link reaches a checkout | S |
| 5 | Release build: upload key, version number, `assetlinks.json`, store text, pictures, Data safety and rating answers | `apps/mobile/android/app/build.gradle`; `firebase.json`; `app-versions.json` | Internal test install from Play | S to M |
| 6 | Closed test, one update from feedback, application | None or small fixes | Google's review | 3 weeks of waiting, little work |

**Step 1 pass marks** (proposed; the timing ones follow our
[device investigation](../../investigations/04-device-audio-offline.md)):

- Tuner: within 3 cents of a reference tone on A2, A3 and A4, and a held note stays for 5 seconds.
- Metronome: 32 clicks at 80 BPM with none missing, and 95% of gaps within 20 ms.
- Sound check: five runs on the speaker land within 15 ms of each other.
- Looper: two layers on wired headphones sound together on five tries.
- App: Timing Trainer starts in airplane mode; a microphone works after being refused once.

If the website passes and the app fails, fix the app. If both fail on timing, don't promise timing on Android.

### Dated checklist

Dates after 1 March are an **Estimate** and only apply if the answer that day is "go". Each slips with the one before.

| When | Coding session | Bryan |
| --- | --- | --- |
| By 31 January 2027 | Write the 45-minute phone check as one page, with the test build ready | Do it on any Android 10 or later phone, borrowed is fine. No account, no payment |
| February | Nothing new; focus stays as it is | Ask people. Count the yes answers |
| **1 March 2027** | Re-read the trader and address page. Report the three conditions | **Go, wait or no** (AN1). If go: AN2 to AN4 |
| 1 to 26 March | Steps 2, 3 and 4 | Register the Android app in Firebase; test sign-in |
| 29 March to 9 April | Step 5; internal test with 3 to 5 people | Open the Play account ($25, ID, phone check, trader answer). Keep the upload key and an offline copy |
| 12 April | Submit the closed test. Its first review can delay this | Add 15 to 20 testers and send the link |
| 14 full days after the **12th** tester joins, about 28 April | One update from feedback; draft the form answers | Message testers at days 3, 7 and 14. Send the form |
| About 5 to 14 May | Production release, website "Get it on Google Play", version file | Press publish |

Bryan's part is about 5 to 7 hours, mostly asking and answering people.

## Costs and risks

- **Money:** $25 once. A used mid-range phone is about $150 to $300 if none can be borrowed (figure from
  [the app plan](../../plans/phone-apps/capacitor-app.md#costs)). No yearly fee.
- **Session time:** about three to four weeks in total (**Estimate**: M + M + S + M from the table).
- **Upkeep:** a second store release for each app change, a target-version update most summers, and support for many
  more kinds of phone. This is the real cost, and it never ends.
- **Privacy:** legal name, country and developer email are public. Address and phone too if Bryan declares as a trader.
- **Trader answer:** the declaration must be true and kept up to date. If Europe is added, or Google asks, read it
  again before answering. A lawyer can answer this; we can't.

## Still not known

| Question | Smallest test |
| --- | --- |
| Real sound delay in our app and in Chrome | Step 1. Record a tap and its click with a second phone and count the gap; repeat ten times. Free |
| What plays and records with Bluetooth headphones on Android | In step 1, wear them, open the Looper, note the microphone's name, where sound plays and whether it turns thin |
| Whether sound really dies with the screen off in our build | In step 1, start the metronome, lock the phone, wait 2 minutes, unlock |
| Whether Web MIDI works in the Android web view | Plug in a USB keyboard during step 1. MDN's data says it follows Chrome; the app's permission code may still refuse it |
| Exact wording of the trader question, and whether excluding the EEA and UK hides the address | Read the screen when opening the account, before pressing submit. If it doesn't, stop there |
| How many visitors use Android | Read the device report in Google Analytics (Bryan, 2 minutes). Under about 10% of practising visitors would argue for "no" |
| US date for the sideloading checks | Re-read Google's verification page on 1 March |

## Sources

All read 29 December 2026 unless marked.

- Google Play: [testing for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465) ·
  [test tracks](https://support.google.com/googleplay/android-developer/answer/9845334) ·
  [trader status](https://support.google.com/googleplay/android-developer/answer/17594752) ·
  [what a new account needs and shows](https://support.google.com/googleplay/android-developer/answer/13628312) ·
  [phone check](https://support.google.com/googleplay/android-developer/answer/14316361) ·
  [physical address, no P.O. box](https://support.google.com/googleplay/android-developer/answer/7160669) ·
  [target version](https://support.google.com/googleplay/android-developer/answer/11926878) ·
  [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) ·
  [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111) ·
  [user-made content](https://support.google.com/googleplay/android-developer/answer/9876937) ·
  [ratings and installs](https://support.google.com/googleplay/android-developer/answer/9898684)
- Payments: [policy](https://support.google.com/googleplay/android-developer/answer/9858738) ·
  [questions and answers](https://support.google.com/googleplay/android-developer/answer/10281818) ·
  [US link program](https://support.google.com/googleplay/android-developer/answer/16470497)
- [Android developer verification](https://developer.android.com/developer-verification) ·
  [its FAQ](https://developer.android.com/developer-verification/guides/faq) ·
  [limited distribution](https://developer.android.com/developer-verification/guides/limited-distribution)
- Address reporting: [heise, 27 November 2026](https://www.heise.de/en/news/Play-Store-Google-requires-app-developers-worldwide-to-provide-addresses-11540312.html) ·
  [Android Headlines, 28 November 2026](https://www.androidheadlines.com/2026/11/google-play-force-developers-publish-home-addresses.html)
- Sound: [Android 17 background audio](https://developer.android.com/about/versions/17/changes/bg-audio) ·
  [foreground service declaration](https://support.google.com/googleplay/android-developer/answer/13392821) ·
  [Google on Android delay, 2021](https://android-developers.googleblog.com/2021/03/an-update-on-androids-audio-latency.html) ·
  [Oboe guide](https://developer.android.com/games/sdk/oboe/low-latency-audio) ·
  [SoundGuys on Bluetooth](https://www.soundguys.com/android-bluetooth-latency-22732/) ·
  [Chromium issue 40103372](https://issues.chromium.org/issues/40103372) (search summary only; the page needs a sign-in)
- Chromium source: [audio manager](https://chromium.googlesource.com/chromium/src/+/main/media/audio/android/audio_manager_android.cc) ·
  [audio features](https://chromium.googlesource.com/chromium/src/+/main/media/audio/audio_features.cc) ·
  [Bluetooth microphone change, November 2024](https://chromium.googlesource.com/chromium/src/+/78d0de138346e6edfc8c33bdd22c45b3eec4f3d0)
- Web apps: [Chrome's install list](https://web.dev/articles/install-criteria) (page dated 2024) ·
  [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity) ·
  [its payments](https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing) ·
  [MDN browser data](https://github.com/mdn/browser-compat-data)
- [Inactive accounts](https://support.google.com/googleplay/android-developer/answer/11605267)
