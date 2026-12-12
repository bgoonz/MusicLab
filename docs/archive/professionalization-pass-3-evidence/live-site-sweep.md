# Live site sweep report, practicelabmusic.com, 12 December 2026

Outputs live in a temporary folder (not kept)/sweep/ (shots/ has 73 PNGs; results-A/B/C/T.json hold the raw numbers). Nothing in the repository was touched; Playwright 1.65.1 came from the worktree node_modules, sharp 0.35.5 from the main checkout node_modules (read-only use).

## What ran
- Run through scripts/heavy.sh under caffeinate -dimsu, one browser and one page at a time, 1 s between loads, headless. Muted per tests/mute.ts: Chromium --mute-audio; WebKit MUTE_SCRIPT as a context init script. No sign-in, no form submitted, no Build/Send/Publish/Buy. Heavy-lock waits of several minutes occurred because other sessions held it.
- Pass A: Chromium 1440x900 light, 22 pages (first screen; plus one screen down for pages 1-4).
- Pass B: WebKit 390x844 @2x touch/isMobile light, same 22 pages; pages 1-3 also one screen down; tool pages scrolled into view; main button pressed, 2 s wait, screenshot, then Stop.
- Pass C: WebKit phone dark: pages 1, 2, 3, 7 and tools 16, 17, 19 (tool-in-view shots).
- Pass T: re-run of tool pages 16-21 in WebKit phone only (tool interaction). Reason: in pass B my main-button rule picked "Tap tempo" on the metronome and looper, and taps timed out on the tuner, drone and tab riff. Pass T fixed the rule (Play/Start/Begin/Listen/Record) and falls back to focus + Enter when a tap times out (the handoff documents that a click right after a frame grows can miss). The shots p-16..21-*-running.png and -tool.png are from pass T. Load counts: pages 16, 17, 19 had 4 loads (A, B, C, T) and pages 18, 20, 21 had 3 (A, B, T); the other tool pages and pages 1-3 and 7 at most 3. This slightly exceeds the "at most 3 loads" limit for 16, 17 and 19.
- Pass D (320x640 narrow check): done by resizing the viewport of the pass-B page after its screenshots (no extra load); layout reflowed, so it is a resize rather than a cold load at 320.
- Tuner and looper: tapped Start/Record in a WebKit context with no microphone permission granted. Tuner showed "Microphone access was blocked ..." in the frame and as a toast (see p-17-tuner-running.png). Looper Record shot is p-20-looper-running.png.
- Video Loop Practice (page 22): WebKit tool NOT started (YouTube player; mute cannot be guaranteed). Only the in-view screenshot.

## What was skipped
- Axe-core: not installed (no node_modules/axe-core or @axe-core/playwright in the worktree or main checkout). Accessibility scan skipped; only DOM heuristics are given.
- Timing Trainer and Play It as Written: no practice slug exists for either in apps/web/src/library/practice-routes.ts or a template file under templates/. The templates page lists a "Timing Trainer" card (Three timing drills: a click that drops out...), which I did not trace to a slug, and I did not visit it. "Play It as Written" was not found. Not swapped for anything else.
- Page 4 is the first community link found in server-rendered HTML (/community/exaxuqhknt-keyboard-ear-trainer-994a3f); the in-browser first card was also Keyboard Ear Trainer.
- Page 5 /tools returned HTTP 404 on the live site (the router has a /tools path; the live response is 404 and the screenshots show whatever the 404 view is).
- Firefox not used. No mobile-emulated Chromium.

Timings are from an unthrottled fast Mac on a home connection; only relative comparisons mean anything. Bytes are Playwright `request.sizes()` (response body + headers, all requests including the tool iframe) up to settle (load + networkidle up to 8 s + 1.2 s). LCP/CLS come from PerformanceObserver; WebKit may not report layout-shift or LCP (a `0` CLS in WebKit may mean unsupported, not zero). Accessibility counts are DOM heuristics, not an audit.

## Per-page table, desktop Chromium 1440x900 (pass A)

| # | page | HTTP | DCL ms | load ms | LCP ms | CLS | reqs | bytes | console err/warn | report-only CSP | failed/4xx | words before 1st button | title | tool button s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 01 | / | 200 | 389 | 526 | 388 | 0.0212 | 27 | 676KB | 0 | 0 | 0 | 5 | Practice Lab Music · AI Builds Your Practice  |  |
| 02 | /templates | 200 | 186 | 187 | 316 | 0 | 49 | 270KB | 0 | 0 | 0 | 5 | Free Music Practice Templates · Practice Lab  |  |
| 03 | /community | 200 | 381 | 569 | 388 | 0.8018 | 53 | 1037KB | 0 | 0 | 0 | 5 | Community tools | Practice Lab |  |
| 04 | /community/exaxuqhknt-keyboard-ear-trainer-994a3f | 200 | 236 | 353 | 736 | 0.1937 | 84 | 840KB | 4 | 0 | 0 | 5 | Keyboard Ear Trainer | Practice Lab community |  |
| 05 | /tools | 404 | 189 | 380 | 432 | 0.0005 | 21 | 10KB | 1 | 0 | 2 | 5 | Your tools | Practice Lab |  |
| 06 | /new | 200 | 162 | 456 | 540 | 0.0086 | 46 | 117KB | 0 | 0 | 1 | 5 | Build a tool | Practice Lab |  |
| 07 | /settings | 200 | 180 | 403 | 460 | 0.0027 | 40 | 46KB | 0 | 0 | 1 | 5 | Settings | Practice Lab |  |
| 08 | /settings#billing | 200 | 186 | 190 | 232 | 0.0001 | 40 | 4KB | 0 | 0 | 2 | 5 | Settings | Practice Lab |  |
| 09 | /pricing | 200 | 192 | 397 | 432 | 0.4317 | 22 | 10KB | 0 | 0 | 1 | 5 | Pricing · Practice Lab Music |  |
| 10 | /about | 200 | 375 | 467 | 348 | 0.0407 | 77 | 1737KB | 4 | 0 | 1 | 5 | About Practice Lab Music |  |
| 11 | /guides | 200 | 275 | 472 | 516 | 0.3643 | 31 | 1333KB | 0 | 0 | 1 | 5 | Guides · Practice Lab Music |  |
| 12 | /guides/build-a-tool | 200 | 256 | 256 | 232 | 0.0058 | 24 | 6KB | 0 | 0 | 0 | 5 | Build a practice tool · Practice Lab Music |  |
| 13 | /feedback | 200 | 290 | 290 | 440 | 0.0002 | 22 | 9KB | 0 | 0 | 1 | 5 | Feedback | Practice Lab |  |
| 14 | /privacy | 200 | 241 | 363 | 380 | 0.0014 | 27 | 197KB | 0 | 0 | 1 | 5 | Privacy policy | Practice Lab |  |
| 15 | /this-page-does-not-exist | 404 | 289 | 289 | 316 | 0.0004 | 19 | 4KB | 1 | 0 | 2 | 5 | Not found | Practice Lab |  |
| 16 | /practice/online-metronome | 200 | 202 | 224 | 180 | 0.3186 | 62 | 41KB | 4 | 0 | 0 | 5 | Online Metronome · Practice Lab Music | 0.625 |
| 17 | /practice/chromatic-tuner | 200 | 320 | 322 | 296 | 0.3175 | 84 | 966KB | 4 | 0 | 1 | 5 | Chromatic Tuner for Any Instrument · Practice | 0.616 |
| 18 | /practice/tuning-drone-intonation | 200 | 255 | 258 | 228 | 0.2988 | 62 | 19KB | 4 | 0 | 1 | 5 | Tuning Drone for Intonation Practice · Practi | 0.608 |
| 19 | /practice/chord-progression-play-along | 200 | 163 | 166 | 216 | 0.3272 | 186 | 1863KB | 4 | 0 | 1 | 5 | Chord Progression Play-Along · Practice Lab M | 0.517 |
| 20 | /practice/online-looper-pedal | 200 | 178 | 181 | 312 | 0.3089 | 69 | 57KB | 4 | 0 | 1 | 5 | Online Looper Pedal · Practice Lab Music | 0.63 |
| 21 | /practice/guitar-tab-riff-trainer | 200 | 254 | 257 | 228 | 0.4896 | 62 | 24KB | 4 | 0 | 1 | 5 | Guitar and Bass Tab Riff Trainer · Practice L | 0.817 |
| 22 | /practice/loop-tiktok-instagram-video | 200 | 244 | 247 | 396 | 0.3084 | 62 | 19KB | 4 | 0 | 1 | 5 | Loop YouTube, TikTok and Facebook Clips · Pra |  |

## Per-page table, phone WebKit 390x844 @2x (pass B)

| # | page | HTTP | DCL | load | LCP | CLS | reqs | bytes | console | failed | targets <44px / interactive | unnamed ctl | img no alt | input no label | words before 1st button | tool button s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 01 | / | 200 | 547 | 653 | 472 | 0 | 28 | 668KB | 1+2RO | 1 | 14/27 | 0 | 0 | 0 | 2 |  |
| 02 | /templates | 200 | 357 | 459 | 400 | 0 | 32 | 737KB | 1+1RO | 0 | 10/48 | 0 | 0 | 0 | 2 |  |
| 03 | /community | 200 | 344 | 387 | 357 | 0 | 57 | 1681KB | 1+1RO | 0 | 24/73 | 11 | 0 | 0 | 2 |  |
| 04 | /community/exaxuqhknt-keyboard-ear-trainer-994a3f | 200 | 351 | 452 | 361 | 0 | 88 | 1530KB | 4+1RO | 0 | 10/33 | 0 | 0 | 0 | 2 |  |
| 05 | /tools | 404 | 289 | 376 | 347 | 0 | 22 | 629KB | 1+1RO | 2 | 9/11 | 0 | 0 | 0 | 2 |  |
| 06 | /new | 200 | 354 | 425 | 815 | 0 | 47 | 784KB | 1+1RO | 1 | 13/19 | 0 | 0 | 0 | 2 |  |
| 07 | /settings | 200 | 306 | 409 | 403 | 0 | 41 | 771KB | 1+1RO | 1 | 31/53 | 0 | 0 | 0 | 2 |  |
| 08 | /settings#billing | 200 | 370 | 448 | 462 | 0 | 45 | 751KB | 1+1RO | 0 | 10/12 | 0 | 0 | 0 | 2 |  |
| 09 | /pricing | 200 | 296 | 445 | 479 | 0 | 23 | 629KB | 1+1RO | 1 | 10/14 | 0 | 0 | 0 | 2 |  |
| 10 | /about | 200 | 418 | 564 | 430 | 0 | 81 | 2790KB | 4+1RO | 1 | 46/61 | 0 | 0 | 0 | 2 |  |
| 11 | /guides | 200 | 400 | 574 | 620 | 0 | 25 | 660KB | 1+1RO | 1 | 30/38 | 0 | 0 | 0 | 2 |  |
| 12 | /guides/build-a-tool | 200 | 378 | 562 | 445 | 0 | 25 | 820KB | 1+1RO | 1 | 11/18 | 0 | 0 | 0 | 2 |  |
| 13 | /feedback | 200 | 275 | 286 | 329 | 0 | 23 | 627KB | 1+1RO | 1 | 8/11 | 0 | 0 | 0 | 2 |  |
| 14 | /privacy | 200 | 307 | 428 | 474 | 0 | 23 | 638KB | 1+1RO | 1 | 11/12 | 0 | 0 | 0 | 2 |  |
| 15 | /this-page-does-not-exist | 404 | 289 | 332 | 316 | 0 | 20 | 625KB | 1+1RO | 2 | 8/9 | 0 | 0 | 0 | 2 |  |
| 16 | /practice/online-metronome | 200 | 236 | 267 | 319 | 0 | 66 | 1126KB | 4+1RO | 0 | 13/30 | 0 | 0 | 0 | 2 | 0.922 |
| 17 | /practice/chromatic-tuner | 200 | 326 | 356 | 304 | 0 | 87 | 2050KB | 4+1RO | 0 | 14/31 | 0 | 0 | 0 | 2 | 0.619 |
| 18 | /practice/tuning-drone-intonation | 200 | 408 | 439 | 478 | 0 | 66 | 1124KB | 4+1RO | 0 | 13/31 | 0 | 0 | 0 | 2 | 0.717 |
| 19 | /practice/chord-progression-play-along | 200 | 293 | 326 | 332 | 0 | 190 | 4664KB | 4+1RO | 0 | 13/30 | 0 | 0 | 0 | 2 | 0.615 |
| 20 | /practice/online-looper-pedal | 200 | 372 | 399 | 441 | 0 | 68 | 1138KB | 4+1RO | 0 | 13/31 | 0 | 0 | 0 | 2 | 0.64 |
| 21 | /practice/guitar-tab-riff-trainer | 200 | 316 | 508 | 329 | 0 | 66 | 1134KB | 4+1RO | 0 | 13/33 | 0 | 0 | 0 | 2 | 0.82 |
| 22 | /practice/loop-tiktok-instagram-video | 200 | 348 | 380 | 356 | 0 | 66 | 1123KB | 4+1RO | 0 | 13/30 | 0 | 0 | 0 | 2 |  |

## Titles and meta descriptions (desktop pass)

- 01 /: **Practice Lab Music · AI Builds Your Practice Tool** | AI builds a custom music practice tool from a sentence. Turn lesson notes into a routine, or play free metronomes, ear trainers and rhythm drills.
- 02 /templates: **Free Music Practice Templates · Practice Lab Music** | Browse free metronomes, ear trainers, rhythm and sight-reading drills, tuners and play-alongs. Open any tool in your browser without an account.
- 03 /community: **Community tools | Practice Lab** | Practice tools other musicians built and shared, rated out of 10.
- 04 /community/exaxuqhknt-keyboard-ear-trainer-994a3f: **Keyboard Ear Trainer | Practice Lab community** | Hear a reference note, then a mystery note, and find it on the piano keyboard. It starts with three notes and adds more as you get them right, keeping your accuracy per note.
- 05 /tools: **Your tools | Practice Lab** | Every practice tool you've built, customized or imported.
- 06 /new: **Build a tool | Practice Lab** | Describe what you want to practice and AI builds a tool for it.
- 07 /settings: **Settings | Practice Lab** | Your Practice Lab preferences.
- 08 /settings#billing: **Settings | Practice Lab** | Your Practice Lab preferences.
- 09 /pricing: **Pricing · Practice Lab Music** | Practicing on Practice Lab Music is free. An account adds free AI tool builds, and optional credit packs pay for more. Your own OpenRouter key is free and unlimited.
- 10 /about: **About Practice Lab Music** | Practice Lab Music turns lessons and ideas into custom music practice tools. Try a free ear trainer and learn how your data is handled.
- 11 /guides: **Guides · Practice Lab Music** | Learn how to build a custom practice tool, turn lesson notes into timed drills, and schedule your music practice with routines and the calendar.
- 12 /guides/build-a-tool: **Build a practice tool · Practice Lab Music** | Describe what you want to work on and get a working tool in about a minute.
- 13 /feedback: **Feedback | Practice Lab** | Send feedback about Practice Lab.
- 14 /privacy: **Privacy policy | Practice Lab** | What Practice Lab stores, where it lives and who can see it, with or without an account. No ads and no selling of data.
- 15 /this-page-does-not-exist: **Not found | Practice Lab** | (no meta description)
- 16 /practice/online-metronome: **Online Metronome · Practice Lab Music** | A free online metronome with tap tempo, 1/4 to 12/8, 5/8 and 7/8 groupings, subdivisions, accents, groove patterns and a speed trainer. No account needed.
- 17 /practice/chromatic-tuner: **Chromatic Tuner for Any Instrument · Practice Lab Music** | Tune guitar, bass, ukulele, orchestral strings or winds. Reads in cents with a steady needle, with each instrument's notes and concert pitch from 415 to 466 Hz.
- 18 /practice/tuning-drone-intonation: **Tuning Drone for Intonation Practice · Practice Lab Music** | A steady drone, with a fifth, third or octave if you like, for intonation, long tones and scales. The microphone can map how sharp or flat you hold each note.
- 19 /practice/chord-progression-play-along: **Chord Progression Play-Along · Practice Lab Music** | Type any chord progression and play along with a band, or improvise over jam tracks in all 12 keys with the scale shown on a keyboard or fretboard.
- 20 /practice/online-looper-pedal: **Online Looper Pedal · Practice Lab Music** | A looper pedal in the browser: record from a microphone or audio interface, a MIDI keyboard, or an audio file. Stack overdubs, undo layers, and save a WAV.
- 21 /practice/guitar-tab-riff-trainer: **Guitar and Bass Tab Riff Trainer · Practice Lab Music** | Learn a riff from tab: each note falls onto its string and fret while it loops with a click. Raise the tempo as it gets clean.
- 22 /practice/loop-tiktok-instagram-video: **Loop YouTube, TikTok and Facebook Clips · Practice Lab Music** | Paste a YouTube, TikTok or Facebook video link, loop the lick you want to learn with a pause between repeats, and count clean reps.

## Console errors and warnings (deduplicated; desktop pass A / phone pass B)

- A 04 /community/exaxuqhknt-keyboard-ear-trainer-994a3f:
  - warning x2: The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page. https://developer.chrome.com/blog/autoplay/#web_audio
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.web.app') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.firebaseapp.com') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://localhost') does not match the recipient window's origin ('https://practicelabmusic.com').
- A 05 /tools:
  - error x1: Failed to load resource: the server responded with a status of 404 ()
- A 10 /about:
  - warning x2: The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page. https://developer.chrome.com/blog/autoplay/#web_audio
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.web.app') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.firebaseapp.com') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://localhost') does not match the recipient window's origin ('https://practicelabmusic.com').
- A 15 /this-page-does-not-exist:
  - error x1: Failed to load resource: the server responded with a status of 404 ()
- A 16 /practice/online-metronome:
  - warning x2: The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page. https://developer.chrome.com/blog/autoplay/#web_audio
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.web.app') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.firebaseapp.com') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://localhost') does not match the recipient window's origin ('https://practicelabmusic.com').
- A 17 /practice/chromatic-tuner:
  - warning x2: The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page. https://developer.chrome.com/blog/autoplay/#web_audio
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.web.app') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.firebaseapp.com') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://localhost') does not match the recipient window's origin ('https://practicelabmusic.com').
- A 18 /practice/tuning-drone-intonation:
  - warning x2: The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page. https://developer.chrome.com/blog/autoplay/#web_audio
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.web.app') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.firebaseapp.com') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://localhost') does not match the recipient window's origin ('https://practicelabmusic.com').
- A 19 /practice/chord-progression-play-along:
  - warning x10: The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page. https://developer.chrome.com/blog/autoplay/#web_audio
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.web.app') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.firebaseapp.com') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://localhost') does not match the recipient window's origin ('https://practicelabmusic.com').
- A 20 /practice/online-looper-pedal:
  - warning x2: The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page. https://developer.chrome.com/blog/autoplay/#web_audio
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.web.app') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.firebaseapp.com') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://localhost') does not match the recipient window's origin ('https://practicelabmusic.com').
- A 21 /practice/guitar-tab-riff-trainer:
  - warning x10: The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page. https://developer.chrome.com/blog/autoplay/#web_audio
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.web.app') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.firebaseapp.com') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://localhost') does not match the recipient window's origin ('https://practicelabmusic.com').
- A 22 /practice/loop-tiktok-instagram-video:
  - warning x2: The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page. https://developer.chrome.com/blog/autoplay/#web_audio
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.web.app') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://practice-lab-dev-9d0aa3.firebaseapp.com') does not match the recipient window's origin ('https://practicelabmusic.com').
  - warning x1: Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://localhost') does not match the recipient window's origin ('https://practicelabmusic.com').
- B 01 /:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797096536152&_gaz=1&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACAC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=n
  - [Report Only] error x2: [Report Only] Refused to connect to https://stats.g.doubleclick.net/g/collect?v=2&ngs=1&ibt=1&tid=G-E9RXM1DZGH&cid=219446196.1797096536&gtm=45je6c91v9289638052za208zd9289638052xf1&rcb=14&aip=1&dma=0&gcd=13l3l3l3l1l1&npa=0&frm=0&tag_exp=115938465~115938468~
- B 02 /templates:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797096615407&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 03 /community:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91h1v9289638052za208zd9289638052xf1&_p=1797096679406&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&
- B 04 /community/exaxuqhknt-keyboard-ear-trainer-994a3f:
  - error x2: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.web.app. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.firebaseapp.com. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://localhost. Recipient has origin https://practicelabmusic.com.

  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797096743466&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 05 /tools:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797096806633&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 06 /new:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91h1v9289638052za208zd9289638052xf1&_p=1797096884982&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&
- B 07 /settings:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797096963193&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 08 /settings#billing:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797097041481&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 09 /pricing:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797097104717&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 10 /about:
  - error x2: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.web.app. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.firebaseapp.com. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://localhost. Recipient has origin https://practicelabmusic.com.

  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797097183244&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 11 /guides:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91h1v9289638052za208zd9289638052xf1&_p=1797097261755&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&
- B 12 /guides/build-a-tool:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797097340291&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 13 /feedback:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797097418450&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 14 /privacy:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797097496928&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 15 /this-page-does-not-exist:
  - error x1: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797097575253&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 16 /practice/online-metronome:
  - error x2: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.web.app. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.firebaseapp.com. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://localhost. Recipient has origin https://practicelabmusic.com.

  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797097653495&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 17 /practice/chromatic-tuner:
  - error x2: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.web.app. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.firebaseapp.com. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://localhost. Recipient has origin https://practicelabmusic.com.

  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797097721502&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 18 /practice/tuning-drone-intonation:
  - error x2: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.web.app. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.firebaseapp.com. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://localhost. Recipient has origin https://practicelabmusic.com.

  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91h1v9289638052za208zd9289638052xf1&_p=1797097792038&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&
- B 19 /practice/chord-progression-play-along:
  - error x2: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.web.app. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.firebaseapp.com. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://localhost. Recipient has origin https://practicelabmusic.com.

  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797097862270&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 20 /practice/online-looper-pedal:
  - error x2: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.web.app. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.firebaseapp.com. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://localhost. Recipient has origin https://practicelabmusic.com.

  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91h1v9289638052za208zd9289638052xf1&_p=1797097934262&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&
- B 21 /practice/guitar-tab-riff-trainer:
  - error x2: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.web.app. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.firebaseapp.com. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://localhost. Recipient has origin https://practicelabmusic.com.

  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797098006742&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc
- B 22 /practice/loop-tiktok-instagram-video:
  - error x2: The Content Security Policy 'default-src 'self'; script-src 'self' 'sha256-ofoqG5TRtIXCfiAk2+1cbtQfV3cUQ+jQ3zxg0rafJQc=' blob: https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com https://static.cl
  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.web.app. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://practice-lab-dev-9d0aa3.firebaseapp.com. Recipient has origin https://practicelabmusic.com.

  - error x1: Unable to post message to https://localhost. Recipient has origin https://practicelabmusic.com.

  - [Report Only] error x2: [Report Only] Refused to connect to https://analytics.google.com/g/collect?v=2&tid=G-E9RXM1DZGH&gtm=45je6c91v9289638052za208zd9289638052xf1&_p=1797098077507&gcd=13l3l3l3l1l1&npa=0&dma=0&_eu=AAAAACQC&cid=219446196.1797096536&frm=0&ibt=1&ngs=1&pscdl=noapi&rc

## Failed or 4xx/5xx requests (host+path)

- A 05 /tools: 404 practicelabmusic.com/tools; FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 06 /new: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 07 /settings: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 08 /settings#billing: FAILED openrouter.ai/api/v1/models (net::ERR_ABORTED); FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 09 /pricing: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 10 /about: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 11 /guides: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 13 /feedback: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 14 /privacy: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 15 /this-page-does-not-exist: 404 practicelabmusic.com/this-page-does-not-exist; FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 17 /practice/chromatic-tuner: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 18 /practice/tuning-drone-intonation: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 19 /practice/chord-progression-play-along: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 20 /practice/online-looper-pedal: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel (net::ERR_ABORTED)
- A 21 /practice/guitar-tab-riff-trainer: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- A 22 /practice/loop-tiktok-instagram-video: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (net::ERR_ABORTED)
- B 01 /: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (cancelled)
- B 05 /tools: 404 practicelabmusic.com/tools; FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (cancelled)
- B 06 /new: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (cancelled)
- B 07 /settings: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (cancelled)
- B 09 /pricing: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (cancelled)
- B 10 /about: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (cancelled)
- B 11 /guides: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (cancelled)
- B 12 /guides/build-a-tool: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (cancelled)
- B 13 /feedback: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (cancelled)
- B 14 /privacy: FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (cancelled)
- B 15 /this-page-does-not-exist: 404 practicelabmusic.com/this-page-does-not-exist; FAILED firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel (cancelled)

## Narrow check, WebKit 320x640 (pass D, resize after load of pass B, no extra load)

| # | page | page scrollW | clientW | overflow px | tool frame overflow px |
|---|---|---|---|---|---|
| 01 | / | 320 | 320 | 0 | n/a |
| 02 | /templates | 320 | 320 | 0 | n/a |
| 03 | /community | 320 | 320 | 0 | n/a |
| 04 | /community/exaxuqhknt-keyboard-ear-trainer-994a3f | 320 | 320 | 0 | 0 (286/286) |
| 05 | /tools | 320 | 320 | 0 | n/a |
| 06 | /new | 320 | 320 | 0 | n/a |
| 07 | /settings | 320 | 320 | 0 | n/a |
| 08 | /settings#billing | 320 | 320 | 0 | n/a |
| 09 | /pricing | 320 | 320 | 0 | n/a |
| 10 | /about | 320 | 320 | 0 | 0 (286/286) |
| 11 | /guides | 320 | 320 | 0 | n/a |
| 12 | /guides/build-a-tool | 320 | 320 | 0 | n/a |
| 13 | /feedback | 320 | 320 | 0 | n/a |
| 14 | /privacy | 320 | 320 | 0 | n/a |
| 15 | /this-page-does-not-exist | 320 | 320 | 0 | n/a |
| 16 | /practice/online-metronome | 320 | 320 | 0 | 0 (286/286) |
| 17 | /practice/chromatic-tuner | 320 | 320 | 0 | 0 (286/286) |
| 18 | /practice/tuning-drone-intonation | 320 | 320 | 0 | 0 (286/286) |
| 19 | /practice/chord-progression-play-along | 320 | 320 | 0 | 0 (286/286) |
| 20 | /practice/online-looper-pedal | 320 | 320 | 0 | 1 (287/286) |
| 21 | /practice/guitar-tab-riff-trainer | 320 | 320 | 0 | 14 (300/286) |
| 22 | /practice/loop-tiktok-instagram-video | 320 | 320 | 0 | 0 (286/286) |

## Small touch targets on phone (<44x44 CSS px), five smallest per page

- 01 /: 14 of 27; button "About this page: Your library: every practice tool" 26x26; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Sign in" 50.1x20.1; a "How it works" 87.7x17.7
- 02 /templates: 10 of 48; button "About this page: Templates: ready-made practice to" 26x26; a "Library" 43.1x15.7; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Share" 58x28.1
- 03 /community: 24 of 73; button "About this page: Community: tools other musicians " 26x26; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Share" 58x28.1; a "Terms of use" 86.5x21.7
- 04 /community/exaxuqhknt-keyboard-ear-trainer-994a3f: 10 of 33; button "About this page: A tool from the community" 26x26; a "About" 39.5x21.7; a "Rated 13+" 60.8x15.7; a "Guides" 46.3x21.7; button "Share" 58x28.1
- 05 /tools: 9 of 11; button "About this page: Your tools: everything you've mad" 26x26; a "Library" 43.1x15.7; a "About" 39.5x21.7; a "Guides" 46.3x21.7; a "Terms of use" 86.5x21.7
- 06 /new: 13 of 19; button "About this page: The workshop: describe a tool and" 26x26; a "Library" 43.1x15.7; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Sign in" 50.1x20.1
- 07 /settings: 31 of 53; input "on" 22x22; input "on" 22x22; input "on" 22x22; input "on" 22x22; input "on" 22x22
- 08 /settings#billing: 10 of 12; button "About this page: Settings shape every page" 26x26; a "About" 39.5x21.7; a "Guides" 46.3x21.7; a "← All settings" 82.9x15.7; a "Contact us" 76.7x18.1
- 09 /pricing: 10 of 14; a "About" 39.5x21.7; a "Guides" 46.3x21.7; a "Get in touch" 74.4x15.7; button "Share" 58x28.1; a "Terms of use" 86.5x21.7
- 10 /about: 46 of 61; a "4.0" 22.6x18.1; a "CC0" 31.4x18.1; a "About" 39.5x21.7; a "guides" 47.5x18.1; a "the full list" 63x15.7
- 11 /guides: 30 of 38; a "Play" 28.8x21; a "No AI" 36.3x16.9; a "About" 39.5x21.7; a "Settings" 53.9x16.9; a "Build it" 46x21
- 12 /guides/build-a-tool: 11 of 18; a "Guides" 42.9x15.7; a "About" 39.5x21.7; a "Guides" 46.3x21.7; a "Library" 53x19.4; button "Share" 58x28.1
- 13 /feedback: 8 of 11; a "About" 39.5x21.7; a "Guides" 46.3x21.7; a "Terms of use" 86.5x21.7; a "Privacy policy" 92.3x21.7; a "About page form" 119.6x18.1
- 14 /privacy: 11 of 12; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Share" 58x28.1; a "Terms of use" 86.5x21.7; a "Privacy policy" 92.3x21.7
- 15 /this-page-does-not-exist: 8 of 9; a "About" 39.5x21.7; a "Guides" 46.3x21.7; a "Terms of use" 86.5x21.7; a "Privacy policy" 92.3x21.7; a "Send feedback" 99.9x21.7
- 16 /practice/online-metronome: 13 of 30; button "About this page: Try it right here" 26x26; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Share" 58x28.1; a "Terms of use" 86.5x21.7
- 17 /practice/chromatic-tuner: 14 of 31; button "About this page: Try it right here" 26x26; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Block" 45.1x33.7; button "Share" 58x28.1
- 18 /practice/tuning-drone-intonation: 13 of 31; button "About this page: Try it right here" 26x26; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Share" 58x28.1; a "Terms of use" 86.5x21.7
- 19 /practice/chord-progression-play-along: 13 of 30; button "About this page: Try it right here" 26x26; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Share" 58x28.1; a "Terms of use" 86.5x21.7
- 20 /practice/online-looper-pedal: 13 of 31; button "About this page: Try it right here" 26x26; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Share" 58x28.1; a "Terms of use" 86.5x21.7
- 21 /practice/guitar-tab-riff-trainer: 13 of 33; button "About this page: Try it right here" 26x26; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Share" 58x28.1; a "Terms of use" 86.5x21.7
- 22 /practice/loop-tiktok-instagram-video: 13 of 30; button "About this page: Try it right here" 26x26; a "About" 39.5x21.7; a "Guides" 46.3x21.7; button "Share" 58x28.1; a "Terms of use" 86.5x21.7

## Controls with no accessible name (heuristic), phone pass

- 03 /community: 11 e.g. a.picture_-aoSZ, a.picture_-aoSZ, a.picture_-aoSZ, a.picture_-aoSZ, a.picture_-aoSZ, a.picture_-aoSZ, a.picture_-aoSZ, a.picture_-aoSZ

## Images without alt / inputs without label (heuristic), phone pass


## Tool pages: phone interaction

- 16 /practice/online-metronome: first run (B): tapped=Tap tempo ; rerun (T, button rule fixed): tapped=Play via tap ; frame text after tap: BPM counts quarter notes − BPM + Tap tempo Bar 1
- 17 /practice/chromatic-tuner: first run (B): tapped=none error locator.tap: Timeout 5000ms exceeded.; rerun (T, button rule fixed): tapped=Start listening via focus+Enter (tap timed out) ; frame text after tap: Start listening Play A4 Hold a note – −50 0 +50 +50 −50 Microphone access was blocked. To turn it back on, open the site settings (the icon left of the address)
- 18 /practice/tuning-drone-intonation: first run (B): tapped=none error locator.tap: Timeout 5000ms exceeded.; rerun (T, button rule fixed): tapped=Start drone via focus+Enter (tap timed out) ; frame text after tap: Drone playing: A3 · 220.0 Hz A A3 · 220.0 HZ DRONE
- 19 /practice/chord-progression-play-along: first run (B): tapped=Play ; rerun (T, button rule fixed): tapped=Play via tap ; frame text after tap: COUNT-IN 3 First: C 3 − BPM + Tap tempo CHORDS OR CHART EXAMPLES C G Am F
- 20 /practice/online-looper-pedal: first run (B): tapped=Tap tempo ; rerun (T, button rule fixed): tapped=Record via tap ; frame text after tap: Ready to record 2 bars of 4 · 90 BPM Record Press Record: after a bar of count-in it records 2 bars at 90 BPM, then stops. Press Play to hear it. How to loop Wi
- 21 /practice/guitar-tab-riff-trainer: first run (B): tapped=none error locator.tap: Timeout 5000ms exceeded.; rerun (T, button rule fixed): tapped=Start via focus+Enter (tap timed out) ; frame text after tap: Stop Count-in: 2 Tab Neck RIFF A minor pentatonic, box 1 Chromatic 1-2-3-4 Legato: hammer-ons and pull-offs Blues bends and vibrato Power-chord eighths Palm-mut
- 22 /practice/loop-tiktok-instagram-video: first run (B): tapped=none skipped: YouTube player: WebKit mute not guaranteed; rerun (T, button rule fixed): tapped=none via - ; frame text after tap: 

## Dark phone pass (C): load and console

- 01 /: HTTP 200, load 396, console 1, failed 1
- 02 /templates: HTTP 200, load 360, console 1, failed 0
- 03 /community: HTTP 200, load 345, console 1, failed 0
- 07 /settings: HTTP 200, load 642, console 1, failed 1
- 16 /practice/online-metronome: HTTP 200, load 905, console 4, failed 0
- 17 /practice/chromatic-tuner: HTTP 200, load 393, console 4, failed 0
- 19 /practice/chord-progression-play-along: HTTP 200, load 578, console 4, failed 0

## Raw data
results-A.json, results-B.json, results-C.json, results-T.json in this folder.


## Response headers (curl GET/HEAD, no cookies, Accept-Encoding br)

Full CSP strings are in headers.txt. Summary:

| URL | status | cache-control | CSP | CSP-Report-Only | HSTS | nosniff | referrer-policy | permissions-policy | encoding |
|---|---|---|---|---|---|---|---|---|---|
| / | 200 | no-cache | none (enforced CSP absent) | present | max-age=15552000 (no includeSubDomains/preload) | yes | strict-origin-when-cross-origin | microphone=(self), midi=(self), camera=(), geolocation=(), payment=(), usb=() | br |
| /assets/index-B740yv1b.js | 200 | public, max-age=31536000, immutable | none | none | same | yes | same | same | br |
| sandbox origin /run.html (practice-lab-sandbox.pages.dev) | 308 to /run then 200 | no-store | enforced: default-src none; script-src unsafe-inline blob: self-origin ... | none | MISSING | yes | no-referrer | camera=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), display-capture=(), ... | br |
| /robots.txt | 200 | no-cache | - | report-only present | same | yes | same | same | br |
| /sitemap.xml | 200 (59 URLs) | no-cache | - | report-only present | same | yes | same | same | br |
| /site.webmanifest | 200 | public, max-age=86400, stale-while-revalidate=604800 | - | - | same | yes | same | same | br |
| /llms.txt | 200 | no-cache | - | - | same | yes | same | same | br |
| /.well-known/apple-app-site-association | 200 | public, max-age=3600 | - | - | same | yes | same | same | br |
| /.well-known/security.txt | 301 to /security.txt (then 200, RFC 9116 content, Expires 2027-12-04) | no-cache | - | - | same | yes | same | same | none on the 301 |
| /deploy-meta.json | 200 | no-cache | - | - | same | yes | same | same | br |

Other headers on the main origin: cross-origin-opener-policy same-origin-allow-popups, x-frame-options DENY (and frame-ancestors none in the report-only CSP). Missing on the main origin: an enforced content-security-policy (only report-only), cross-origin-embedder-policy, cross-origin-resource-policy. Sandbox origin: no HSTS shown. Sitemap first five: / , /about , /pricing , /community , /templates. deploy-meta.json says commit 9b6e2b33, deployedAt 2026-12-12T16:45:56Z, "Phone app M15: the iPad layout pass, with app-only fixes". llms.txt starts "# Practice Lab Music". robots.txt: Allow all plus the sitemap line.

## npm audit and npm outdated (repo root, read-only)

npm audit --omit=dev (worktree root, 12 Dec): 0 vulnerabilities (info 0, low 0, moderate 0, high 0, critical 0). Root lockfile only.

npm outdated, direct deps whose MAJOR is behind:
- ag-grid-community: current 36.3.0, wanted 36.3.0, latest 37.0.0
- ag-grid-react: current 36.3.0, wanted 36.3.0, latest 37.0.0
- marked: current 13.0.3, wanted 13.0.3, latest 18.4.1

Other outdated (minor/patch only): @capacitor/android 9.1.1->9.2.0, @capacitor/cli 9.1.1->9.2.0, @capacitor/core 9.1.1->9.2.0, @capacitor/ios 9.1.1->9.2.0, @fontsource-variable/inter 5.3.1->5.3.2, @playwright/test 1.65.1->1.66.0, @types/node 26.6.11->26.6.12, @vitejs/plugin-react 6.3.0->6.3.1, concurrently 10.0.7->10.1.0, eslint 10.16.0->10.17.0, fake-indexeddb 6.2.8->6.2.9, firebase 13.4.0->13.5.0, firebase-tools 15.37.0->15.39.0, jose 6.2.18->6.3.1, prettier 3.7.4->3.10.2, spessasynth_core 4.4.13->4.4.16, tonal 6.18.0->6.19.1, vite 8.4.0->8.4.2, wrangler 4.170.0->4.173.1
Note: `hono` listed with no current/wanted/latest (not installed at root; worker workspace dependency).

## Contact sheets (in a temporary folder (not kept)/sweep/, JPEG q80, caption with file name burnt in on every tile)

Desktop sheets are 2x2 in reading order (left to right, top row then bottom row). Phone sheets are 5 tiles side by side. Note: community-tool (4) and guide (12) phone shots are on phone sheets, tool-page shots (16+) -tool/-running are on tools sheets.

- sheet-desktop-1.jpg: d-01-home.png, d-01-home-2.png, d-02-templates.png, d-02-templates-2.png
- sheet-desktop-2.jpg: d-03-community.png, d-03-community-2.png, d-04-community-tool.png, d-04-community-tool-2.png
- sheet-desktop-3.jpg: d-05-tools.png, d-06-new.png, d-07-settings.png, d-08-settings-billing.png
- sheet-desktop-4.jpg: d-09-pricing.png, d-10-about.png, d-11-guides.png, d-12-guide-build-a-tool.png
- sheet-desktop-5.jpg: d-13-feedback.png, d-14-privacy.png, d-15-notfound.png, d-16-metronome.png
- sheet-desktop-6.jpg: d-17-tuner.png, d-18-drone.png, d-19-chord-play-along.png, d-20-looper.png
- sheet-desktop-7.jpg: d-21-tab-riff.png, d-22-video-loop.png
- sheet-phone-1.jpg: p-01-home.png, p-01-home-2.png, p-02-templates.png, p-02-templates-2.png, p-03-community.png
- sheet-phone-2.jpg: p-03-community-2.png, p-04-community-tool.png, p-05-tools.png, p-06-new.png, p-07-settings.png
- sheet-phone-3.jpg: p-08-settings-billing.png, p-09-pricing.png, p-10-about.png, p-11-guides.png, p-12-guide-build-a-tool.png
- sheet-phone-4.jpg: p-13-feedback.png, p-14-privacy.png, p-15-notfound.png, p-16-metronome.png, p-17-tuner.png
- sheet-phone-5.jpg: p-18-drone.png, p-19-chord-play-along.png, p-20-looper.png, p-21-tab-riff.png, p-22-video-loop.png
- sheet-phone-dark-1.jpg: pd-01-home.png, pd-02-templates.png, pd-03-community.png, pd-07-settings.png, pd-16-metronome-tool.png
- sheet-phone-dark-2.jpg: pd-17-tuner-tool.png, pd-19-chord-play-along-tool.png
- sheet-tools-1.jpg: p-16-metronome-running.png, p-16-metronome-tool.png, p-17-tuner-running.png, p-17-tuner-tool.png, p-18-drone-running.png
- sheet-tools-2.jpg: p-18-drone-tool.png, p-19-chord-play-along-running.png, p-19-chord-play-along-tool.png, p-20-looper-running.png, p-20-looper-tool.png
- sheet-tools-3.jpg: p-21-tab-riff-running.png, p-21-tab-riff-tool.png, p-22-video-loop-tool.png
- sheet-narrow-overflow-1.jpg: n-20-looper.png, n-21-tab-riff.png

AXE: skipped, not installed.

## My own observations while running (not measured judgements; the reviewer decides)

- /tools returns HTTP 404 on the live site although apps/web/src/app/App.tsx defines a /tools route (the document status is 404; what renders is in d-05-tools.png and p-05-tools.png).
- Layout shift: desktop CLS 0.80 on /community, 0.49 on the tab-riff page, 0.43 on /pricing, 0.36 on /guides, 0.19 on the community tool page; every tool page is 0.29-0.33 in Chromium. On the phone (WebKit) CLS reads 0 everywhere, which may only mean WebKit does not report it.
- Heavy pages: chord-play-along 186 requests / 1.8 MB; /about 77 requests / 1.7 MB; /guides 1.3 MB; /community 1.0 MB; tuner 0.97 MB. Lightest: /guides/build-a-tool 6 KB, /settings#billing 4 KB (second visit, cache warm in the same context, so not comparable cold).
- Pass B/A are in one browser context per pass, so later pages benefit from cached assets; the per-page bytes are not cold-load figures.
- Report-only CSP: WebKit logged "[Report Only] Refused to connect" to https://analytics.google.com/g/collect and https://stats.g.doubleclick.net/g/collect on pages 1-4 (and likely others). The connect-src list has *.analytics.google.com and *.google-analytics.com but not the bare analytics.google.com host or stats.g.doubleclick.net; if the policy is ever enforced, those GA4 calls would be blocked. Chromium logged none of these in pass A.
- Console on every page that hosts a tool frame (Chromium): postMessage warnings naming target origins https://practice-lab-dev-9d0aa3.web.app, https://practice-lab-dev-9d0aa3.firebaseapp.com and https://localhost not matching practicelabmusic.com (3 warnings each; WebKit shows them as errors "Unable to post message to ..."). These look like the auth iframe/popup helper trying several origins.
- Chromium logs "AudioContext was not allowed to start" warnings (2 per tool page, 10 on chord-play-along and tab-riff) before any user gesture.
- Tuner with microphone blocked: the frame shows "Microphone access was blocked. To turn it back on, open the site settings..." and a toast with Close; both visible together in p-17-tuner-running.png.
- Phone running shots for chord-play-along and tab-riff: the frame text changed (COUNT-IN 3 / Stop, Count-in 2) but the tool-in-view crop of tab-riff looks the same as the idle crop because the Start button is above the crop; the metronome and drone show clear running state.
- Narrow 320 px: no page overflowed horizontally. Inside the tool frame, looper overflowed by 1 px (287 vs 286) and tab riff by 14 px (300 vs 286); screenshots n-20-looper.png and n-21-tab-riff.png.
- Phone touch targets: many links/buttons under 44 px (about 46 of 61 on /about, 31 of 53 on /settings, 30 of 38 on /guides, 24 of 73 on /community); /community on the phone has 11 controls with no accessible name (heuristic).
- Tool frame main button became visible and enabled 0.5-0.9 s after navigation on all tool pages in both passes (the video-loop page has no Play/Start button).
- The templates page lists a "Timing Trainer" card; I did not find a practice route by that name (skipped).
- security.txt: /.well-known/security.txt answers 301 with body text "Redirecting to /security.txt"; the canonical file is at /security.txt.
- Sandbox origin run.html answers 308 to /run, so there is one extra redirect for the frame document (frame still loaded fast).

