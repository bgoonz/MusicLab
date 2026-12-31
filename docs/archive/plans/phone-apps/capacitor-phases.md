> Archived 11 December 2026 from [capacitor-app.md](../../../plans/phone-apps/capacitor-app.md). Phases 0–4 are the build that put the iPhone app on TestFlight. Not a task list. What is still open is in the plan.

## Delivery: phases, the spike, effort

Effort is in focused working days for a Claude session with Bryan doing the account steps. Calendar time is
longer because of reviews and the 14-day test.

### Phase 0: decide and register (Bryan; 1–30 days of waiting)

- Take the [decisions](../../../plans/phone-apps/capacitor-app.md#decisions-for-bryan).
- Open the developer accounts (D-U-N-S first if organization).
- Install Xcode 27 and Android Studio.
- Recruit 12+ Android testers if personal.
- Have one iPhone and one mid-range Android phone available, plus wired and Bluetooth headphones and a USB
  MIDI keyboard if possible.

### Phase 1: the spike (3–5 days)

A throwaway branch (`spike/capacitor`) with `apps/mobile` around the current build, run on a **real iPhone
and Android phone**, not simulators: audio and the bridge behave differently there. Nothing is committed to
`main` but the findings, written up in this plan.

#### The spike: what to prove first

| #   | Question                                                                                                 | Pass                                                                                                                                                             | Fail →                                                                                                      |
| --- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1   | The app (`capacitor://localhost`, `https://localhost`) frames the sandbox, and `run.ts` accepts the host | A template plays sound on both phones, with no CSP error in Safari / Chrome remote inspector                                                                     | `frame-ancestors *` on a native-only sandbox deploy, keeping the `__APP_ORIGINS__` pin                      |
| 2   | **A tool can't reach the native bridge**                                                                 | A test tool calling `webkit.messageHandlers.bridge.postMessage` and `androidBridge.postMessage` triggers nothing; the patched iOS handler logs the drop          | Must fix before going on. If the patch can't be made, the sandbox gets its own `WKWebView` with no bridge   |
| 3   | **A tool can't open the mic or camera itself**                                                           | Direct `getUserMedia` in a tool is refused after the app holds the mic                                                                                           | Patch the media-capture delegate to the main frame only (planned anyway)                                    |
| 4   | The microphone works from the app page                                                                   | Tuner reads A440 within ±2 cents; the system prompt shows the purpose string once, with no second WebKit prompt                                                  | Look at Capacitor's delegate and the Info.plist key                                                         |
| 5   | **Sound through the mute switch, on the speaker, with the mic open**                                     | Metronome audible with the ringer off; still on the loudspeaker (not the earpiece) after the tuner opens                                                         | Native audio-session plugin; if WebKit keeps overriding it, document "turn the ringer on" for v1 (weak)     |
| 6   | Timing                                                                                                   | Calibrated round trip within 10 ms of Safari on the same phone; the looper's overdub lines up within 5 ms; no audible clicks at 120 bpm sixteenths for 5 minutes | Raise the latency hint / buffer; profile                                                                    |
| 7   | Native Google + Apple sign-in into the web SDK                                                           | Signed in, Firestore library loads, sign-out clears both; account deletion re-auth works                                                                         | Check plugin version vs Capacitor 9; fall back to Capacitor 8                                               |
| 8   | App Check from App Attest / Play Integrity accepted by the Worker                                        | `/free/practice/start` returns a token from a TestFlight / internal-track build                                                                                  | Check registration and SHA-256; debug provider for the spike                                                |
| 9   | Offline sandbox (option 2)                                                                               | A template runs in Airplane Mode with sound                                                                                                                      | Fall back to bundling and running the sandbox on one platform first; decide whether v1 can ship online-only |
| 10  | Live lesson (beta) between the app and a desktop browser                                                 | Connected, both videos, music-mode audio both ways, full screen fills the phone                                                                                  | Ship v1 with Live lessons hidden on that platform                                                           |

Also measure:

- Basic Pitch time on the demo file;
- whether `webkitSpeechRecognition` exists;
- Web MIDI on Android WebView;
- Wake Lock in both web views;
- app download size with and without the sounds.

**Spike output:** a "Spike results" section added to this plan, with each row marked pass or fail and the
design changed where needed. If 1–3 fail with no fix, stop and rethink before phase 2.

### Phase 2: website groundwork (5–8 days; ships to the website, benefits it too)

1. `platform.ts`, the `native` build target, `siteUrl()` for shared links, and leaving out routes and AI
   on native (no effect on the web).
2. Sign in with Apple on the website (Firebase Apple provider) plus "Link another sign-in" in Settings.
3. **Block a user** in the Community; the report queue reaching a person within 24 h.
4. Age labels on published tools and the age gate.
5. Public `/delete-account` page; privacy policy and terms updates.
6. Universal-link files via Hosting rewrites; `app-versions.json`.
7. App origins in `deploy.json` and `APP_ORIGINS`; the Worker refuses checkout from them; sandbox and
   Worker redeployed (rollback rows as usual).

Done when deployed, Playwright passes, and `protected-requests.test.ts` still covers every guarded call.

### Phase 3: app v1 (10–15 days)

1. `apps/mobile` for real.
2. Native sign-in and App Check.
3. Bridge and permission patches.
4. Audio-session plugin.
5. Keep-awake and background pause.
6. Bundled sandbox (option 2).
7. Files in and out, share sheet, document types.
8. Universal links.
9. Daily reminder.
10. Haptics.
11. Status bar and safe areas.
12. External links to the Browser plugin.
13. MIDI on iOS (if decision 7 says v1).
14. Version gate.
15. Icons, splash and store screenshots.

Tests:

- Playwright keeps covering the web app, with the native build's route list checked by a unit test.
- A smoke suite on the iOS Simulator and Android emulator (Maestro, free) covers: start, sign in as a test
  account, run a template, open the tuner, run a template offline, schedule the reminder, and open a
  universal link.

### Phase 4: beta (14+ days)

- TestFlight external testing (Beta App Review first).
- Play closed track for 14 days with 12+ testers.
- Fix what they find.
- Track crash-free sessions in App Store Connect and Play vitals; no third-party crash SDK in v1.

Done when the 14 days are complete, there are no open crash or silent-audio reports, and both phones pass
the spike checks again on the release build.

### Phase 5: submit (2–10 days, mostly waiting)

- Fill in the privacy labels, Data safety and age ratings.
- Write the review notes and create the demo account.
- Add screenshots for iPhone 6.9″, iPad 13″ and Android phone.
- Do the store listing copy.

Expect at least one round of questions on 4.2 or 4.7 and budget for it.

### Phase 6: launch (1–2 days)

- Smart App Banner and "Get the app" on the website.
- Practice pages link to custom product pages.
- Featuring nomination three weeks ahead.
- Announcement.
- Add the "old app versions" rule to the handoff.

### Later

- v1.1: MIDI on Android if needed, Calendar reminders for planned sessions, and the ratings prompt.
- Then:
  - store purchases (if Pro or AI come to the app);
  - a native metronome for lock-screen play;
  - a home-screen widget;
  - Guitar Pro files.

**Total:** roughly 20–30 working days of building, and 6–10 weeks of calendar time from decisions to both
stores. The Play test and review rounds set the pace.

