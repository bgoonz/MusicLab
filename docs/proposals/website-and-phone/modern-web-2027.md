# The modern web in 2027: what is worth using here

Researched 29 December 2026. Nothing built. Bryan asked how Practice Lab could use the most current web technology to
work, look and feel better. This is a list to choose from, not a plan to start: at most three things are being prepared
for release at once. No iPhone, iPad or Android phone was used, and nobody listened to anything.

Labels: **Checked** (read in our code or a primary source), **Reported** (someone else's claim or measurement),
**Estimate** (ours). Effort: S = a day or two, M = about a week, L = several weeks.

## Short answer

Practice Lab is already modern where it counts: current React, Vite and TypeScript, sound code off the main thread,
pages that arrive ready-made, sound with the screen locked in the app. The best gains left are **in the sound**, not in
the newest visual effects. Two parts are behind what browsers can now do: slowing and transposing a recording, and the
separated parts' faders. The most talked-about newcomers (AI built into browsers, WebMCP, shared-memory threads) do
little for a musician here.

### The ten best, ranked

Ranked by what a musician would notice, against effort and risk.

| # | Idea | What a musician would notice | Effort | Risk | Works in |
|---|---|---|---|---|---|
| 1 | [Better slow-down and transpose](#1-better-slow-down-and-transpose) | A recording moved to another key sounds less warbly; slowed music may sound cleaner | M | Medium | All, app included |
| 2 | [Faders on separated parts that answer at once](#2-faders-on-separated-parts-that-answer-at-once) | Mute, solo and volume change as you touch them, with no gap | M | Medium: phone memory | All, app included |
| 3 | [Tools that open sooner the first time](#3-tools-that-open-sooner-the-first-time) | Less waiting before the first Play, most on a phone | S, then M | Low, then medium | All |
| 4 | [Checked sound timing on iPhone](#4-checked-sound-timing-on-iphone) | Rhythm scores and loops that line up without calibrating | S | Low | iPhone, iPad, Safari |
| 5 | [A tool that keeps playing while you browse](#5-a-tool-that-keeps-playing-while-you-browse) | The metronome or drone goes on while you look for the next thing | L | Medium | All |
| 6 | [A small floating window](#6-a-small-floating-window) | Tempo and Stop stay on top of a PDF or a video | M | Low | Desktop Chrome, Edge, Firefox |
| 7 | [A card that grows into its tool](#7-a-card-that-grows-into-its-tool) | Opening a tool feels like one movement | S trial | Low | All, skipped on the iPhone app |
| 8 | [Measure real speed and sound dropouts](#8-measure-real-speed-and-sound-dropouts) | Nothing directly; it shows which phones are slow or crackle | S | Low: privacy wording | Speed: most. Dropouts: Chrome |
| 9 | [Bars found in a recording](#9-bars-found-in-a-recording) | "Loop bars 9 to 12" of your own recording without tapping them in | M | Medium: accuracy | All |
| 10 | [Tempo on the iPhone's lock screen](#10-tempo-on-the-iphones-lock-screen) | Tempo, bar and Stop at a glance | M | Medium: native code | iPhone app |

### Three small ones to try first

1. **Start the tool's frame sooner** (first half of idea 3). Try it, run `npm run speed:ready` before and after, and
   keep it only if the median drops.
2. **Test Safari's timing stamp on a real iPhone** (idea 4). One test page and one phone say whether there is anything
   to fix.
3. **Count real speed** (first half of idea 8). A few anonymous numbers from real visits, so later speed work goes where
   it matters.

Before building idea 1, a **listening test** is cheap too: the same three recordings at 50%, 75% and two semitones up,
ours against the new method. If Bryan can't hear a difference, drop it.

## Browser support

Versions out on 29 December 2026: Chrome 159, Safari and iOS 27.3, Firefox 162. Numbers are the first version with the
feature, from MDN's data ([8.1.14, 17 December 2026](https://www.npmjs.com/package/@mdn/browser-compat-data)).
**Baseline** is the date all the main browsers had it, from
[web-features 3.51.0, 18 December 2026](https://www.npmjs.com/package/web-features).

The **iPhone and iPad app** uses the phone's own WebKit, so it follows the iOS version, not the app's. The app runs on
iOS 16 and later, so anything newer needs a fallback there. The **Android app** uses Android's WebView, which follows
Chrome closely.

| Feature | Chrome | Safari, iPhone and app | Firefox | Baseline |
|---|---|---|---|---|
| Smooth change within a page (view transitions) | 111 | 18 | 144 | Oct 2025 |
| Smooth change between page loads | 126 | 18.2 | 162 | Dec 2026 |
| Scroll-driven animation | 115 | 26 | 159 | Oct 2026 |
| Springs through `linear()` | 113 | 17.2 | 112 | Yes |
| Anchor positioning (menus stick to buttons) | 125, complete in 151 | 26, complete in 27 | 147, complete in 151 | Dec 2026 |
| Skipping off-screen drawing (`content-visibility`) | 85 | 18 | 125 | Sep 2025 |
| Speculation rules (loading the next page early) | 109 | 27.3, in doubt ([below](#what-to-skip-and-why)) | No | No |
| Floating window for any content (Document PiP) | 116, desktop | **No** | 151, desktop | No |
| WebCodecs audio | 94 | 26 | 130 | Yes |
| WebGPU | 144 on all desktops, 121 Android | 26 | Partial from 141 | No |
| Web MIDI | 43 | **No** | 108 | No |
| Vibration | 32 | **No** | Removed in 129 | No |
| Audio `playbackStats` (counts dropouts) | 146 | No | No | No |
| Audio `renderSizeHint` (smaller sound blocks) | 153 | No | No | No |
| Security reports (Reporting API) | 69 | 16.4 | 149 | Mar 2026 |
| Service worker | 40 | 11.1 in Safari, **not in the app** | 44 | Yes |

Interop 2026, the browser makers' shared list for the year, had 20 areas
([WebKit, February 2026](https://webkit.org/blog/17818/)). Proposals for Interop 2027 closed on 23 September, and the
list is expected in early February 2027
([Microsoft Edge, 3 September 2026](https://blogs.windows.com/msedgedev/2026/09/03/calling-for-interop-2027-proposals/)).
We found no Web Audio proposal, so don't wait for browsers to agree on more sound features next year.

## High-performance audio

### 1. Better slow-down and transpose

**What it is.** One sound engine that changes speed and key separately, running off the main thread.
[Signalsmith Stretch](https://www.npmjs.com/package/signalsmith-stretch) is a small one: 232 KB unpacked, MIT licence,
version 1.3.2, last changed 27 June 2025. It is ready-made for the browser's audio thread (WebAssembly in an
AudioWorklet).

**What a musician would notice.** Transposed recordings lose the warble. Slowed ones may sound cleaner, but its author
rates it best between 0.75× and 1.5×, so at half speed it has to be compared with what we have.

**Do we do it?** Partly. Checked:

- Speed uses the browser's own stretching (`preservesPitch` in `MediaPanel.tsx`), which sounds different in each browser.
- Transpose uses a simple two-voice delay line (`pitchShifter()` in `mediaGraph.ts`), an old design known to flutter on
  sustained notes and chords.

**Support.** Chrome, Safari, Firefox, iPhone Safari and both apps: AudioWorklet and WebAssembly work in all of them.

**Risk.** Medium. It needs the decoded recording in memory, or a steady feed from the player. It adds delay that the
playhead and loop points must allow for. Processor and battery use on an iPhone is unmeasured. A fault is reported in its
`schedule()` call. When the site's security policy is enforced, it must allow `'wasm-unsafe-eval'`
([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src)).
Rubber Band, the best-known alternative, is GPL or paid, so it is out.

**Effort.** S for the listening test, M to build. Video keeps the browser's own stretching so picture and sound stay
together.

**Also worth knowing.** Safari 27 fixed speed and `preservesPitch` for sound that goes through Web Audio, which is how our
transpose works ([WebKit, 2026](https://webkit.org/blog/17967/)). Older iPhones still have the fault.

### 2. Faders on separated parts that answer at once

**What it is.** Play the separated parts side by side, each with its own volume, instead of writing a new sound file for
every change.

**What a musician would notice.** Mute the vocal and it is gone at once. Today the mix waits a quarter of a second,
decodes every part that can be heard, writes a new WAV, dips the sound and swaps the file (`mixStems()` in `stems.ts`,
called from `MediaPanel.tsx`). One part alone is already instant.

**Do we do it?** No.

**Support.** Everywhere for plain Web Audio. Decoding a part in pieces, so a long song doesn't fill the phone's memory,
uses WebCodecs audio: Chrome 94, Safari and iOS 26, Firefox 130
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API)). Older iPhones keep today's way.

**Risk.** Medium, all of it memory. Working: a 4-minute stereo song is about 85 MB for each decoded part, so four parts
take about 340 MB. An iPhone may close the page at that size. Decode a few seconds ahead instead, or keep today's way for
long songs on phones. All parts must run through one processor, so they can't drift apart.

**Effort.** M. It shares its engine with idea 1, so build them together: one player that mixes, slows and transposes.

### 4. Checked sound timing on iPhone

**What it is.** Browsers offer a stamp that says when a sound leaves the speaker. A WebKit developer's proposed fix says
Safari's stamp leaves out the output delay
([WebKit pull request 82236](https://github.com/WebKit/WebKit/pull/82236), still unreviewed when read). Others report the
same: one project measured about 13 ms on an iPhone 12 with iOS 27.2.1
([moq pull request 12847](https://github.com/moq-dev/moq/pull/12847)). On Bluetooth the missing part could be much larger.

**What a musician would notice.** Hits judged against the click they heard, without calibrating first.

**Do we do it?** We trust the stamp. `output-time.ts` in the SDK and `contextTime`/`wallTime` in `looper.ts` add the
reported delay only when there is no stamp (Checked). **This is not a proven fault here:** calibration corrects part of it,
and Bryan confirmed the Looper with AirPods on 29 December.

**Support.** Affects Safari, iPhone Safari and the iPhone app. Chrome and Firefox aren't part of the report. The stamp
itself is in all of them ([MDN, 23 May 2025](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp)).

**Risk.** Low to test. A fix must notice when Safari is repaired, or it would count the delay twice: compare the stamp
with the audio clock and add the delay only when they are nearly equal.

**Effort.** S: a test page showing the stamp, the clock and the reported delay, on the speaker, a cable and AirPods.

### 9. Bars found in a recording

**What it is.** A small model that marks beats and bar lines in the musician's own file, on their own device. "Beat This!"
has a browser version ([source](https://github.com/jgorset/beat-this)). The full model is 83 MB; a small one is about
10.6 MB ([files](https://huggingface.co/openmirlab/beat-this-onnx)). A version that works live is described in a
[2026 paper](https://arxiv.org/pdf/2611.34277).

**What a musician would notice.** Pick bars to loop instead of dragging handles.

**Do we do it?** Song Studio finds tempo and beats already. This would add bar lines. It feeds rows 10 and 14 of the
[ranked list](../README.md#ranked).

**Support.** WebAssembly everywhere. WebGPU makes it faster where it exists, and must not be required.

**Risk.** Medium. Music with changing tempo or odd metres will need fixing by hand, so tapped bars must always win. The
download happens only when asked for. The licence of the model files, apart from the code, needs checking.

**Effort.** M. Another chat is testing transcription models: agree with it first, so there is one model loader.

### Smaller audio ideas

| Idea | What a musician would notice | Do we do it? | Support | Risk and effort | Verdict |
|---|---|---|---|---|---|
| Smaller sound blocks, [`renderSizeHint`](https://chromestatus.com/feature/5078190552907776) | About 3 ms less delay in one informal test | No | Chrome 153 only | More dropouts on weak phones. S | Wait for Safari |
| Browser echo removal for all sound, [`echoCancellation: "all"`](https://developer.mozilla.org/en-US/docs/Web/API/MediaTrackConstraints/echoCancellation) (MDN, 8 Oct 2026) | Less click in a speaker recording | No; the Looper has its own clean-up | Chrome 141 only, reported unreliable on Macs | It can damage the instrument's tone. S | Skip; ours is measured |
| Choose the speaker for Web Audio | Click to one output, band to another | No | Chrome 110 only | S | Skip until Safari |
| Decode sound in pieces with WebCodecs | Long recordings open on a phone | No | Chrome 94, Safari 26, Firefox 130 | Needs a file reader too. M | Yes, inside idea 2 |
| MIDI keyboards on iPhone | Plug in and play | Website: not possible | Safari has [no Web MIDI](https://caniuse.com/midi) | Native code. M | Already decided ([gear](../tools/gear-midi-and-pedals.md)) |

Safari 27.3 fixed several sound faults: the audio thread's frame count, processors stopped too early, and the wrong
microphone track ([WebKit, 14 December 2026](https://webkit.org/blog/18661/)). Safari's preview fixes one more, sound
processors thrown away too soon ([17 December 2026](https://webkit.org/blog/18688/)). Before working around a Safari
sound fault, test it on 27.3.

## Speed

### 3. Tools that open sooner the first time

**What it is.** Two steps: start the tool's frame while the app is still loading, then send less code.

**What a musician would notice.** The first Play button sooner. On our slowed test phone a first visit takes about 5 s
against a goal of 2.5 s; a repeat visit takes about 0.8 s ([measurements](../../plans/code/performance-next.md)).

**Do we do it?** Fonts are preloaded and pages arrive ready-made. The tool's frame only starts once the app has loaded and
drawn it (Checked).

- **Start sooner (S).** On practice pages, let the ready-made HTML open the connection or a hidden copy of the frame, so
  the tool's code downloads beside the app's. The gain is a guess until measured: on a slow phone both may compete for the
  same line. Browsers keep separate caches for each site, so an ordinary preload from our page may not be reused inside the
  frame. That is why it needs the before-and-after test.
- **Drop old-browser code (S to M).** Tone carries a layer for browsers from years ago. Building Tone alone with and
  without it gave **68.0 against 42.2 KiB** compressed (our measurement, 29 December). That is about 26 KiB of the
  216–255 KiB still to cut. Tone uses the layer in just two files. Risk: every sound test has to be run again in Chrome,
  WebKit and Firefox, and the change repeated for each Tone update.
- **Smaller checks library (S).** Zod's small build saves about 15 KB, on the homepage and again in the tool's code.
- **Split the SDK (M).** Load rare parts only when a tool names them. It is the largest gain and already task C3 there.

**Support.** All browsers and both apps. In the iPhone app most files are on the phone already, so little changes.

**Risk.** Low for the first step, medium for the rest.

### Smaller speed ideas

| Idea | What a musician would notice | Do we do it? | Support | Risk and effort | Verdict |
|---|---|---|---|---|---|
| Skip drawing what is off screen ([`content-visibility`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/content-visibility), MDN 10 Nov 2026) | Smoother scrolling in long lists | No | Everywhere since Sep 2025; iOS 18 | Scroll position can jump without a size hint. S | Try on Templates; keep only if a trace improves |
| Animate only movement and fading | No stutter while a tool is busy | Mostly | Safari 27.3 runs these apart from the page's work ([WebKit, December 2026](https://webkit.org/blog/18684/)) | S | Make it a rule for new work |
| Let taps through long work (`scheduler.yield`) | Buttons answer while a file is processed | No; heavy work is in workers | Chrome 129, Firefox 142, not Safari | S | Only where idea 8 finds a slow tap |
| Draw canvases off the main thread | Steadier pitch trace | No | All current browsers | Text and theme handling move too. M | Only if a real phone stutters |
| Heavy sums on the graphics chip (WebGPU) | Faster note-finding | No; Basic Pitch uses the older WebGL | Safari 26, Chrome; Firefox partial | A second code path. M | With the model chat, never required |

## Look and feel

### 7. A card that grows into its tool

**What it is.** The picture on a card moves and grows into the tool's page. React 19.3 made this a built-in part,
`<ViewTransition>` ([React, 9 September 2026](https://react.dev/blog/2026/09/09/react-19-3)).

**What a musician would notice.** You see where you went, and where Back returns to.

**Do we do it?** No. Phone app task M10 dropped a page cross-fade on 12 December for two reasons: the router version of
it didn't fit, and the iPhone's edge swipe already slides the page. React's own version removes the first reason. The
second stands, so leave it off in the iPhone app and after a swipe back in Safari.

**Support.** Chrome 111, Safari 18, Firefox 144. Others change page plainly, as today.

**Risk.** Low. Page changes must be marked as transitions, and React can wait up to half a second for fonts and pictures
([React reference](https://react.dev/reference/react/ViewTransition)). It must be off for people who ask for less motion,
and it must never touch the tool's frame while it is running.

**Effort.** S for a trial on Templates only.

### Smaller look and feel ideas

| Idea | What a musician would notice | Do we do it? | Support | Risk and effort | Verdict |
|---|---|---|---|---|---|
| Springs with CSS `linear()` | Sheets and buttons settle naturally | No | Everywhere since 2023 | Too much of it gets tiring; off with reduced motion. S | Yes, two or three shared curves in the design system |
| Menus built from the browser's popover and [anchor positioning](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Anchor_positioning) | Menus never cut off; Esc and focus work alike everywhere | No; our own `Popover.tsx` | Popover since Jan 2025; anchoring only Dec 2026 and iOS 27 | Old iPhones need today's code for a long time. M | Later, about 2028 |
| Text boxes that grow with their text (`field-sizing`) | No inner scrollbars in notes | No | Baseline June 2026 | Falls back to a normal box. S | Yes, when next in that code |
| Close a dialog by tapping outside (`closedby`) | Same everywhere | Our own code | Baseline Dec 2026 | S | Later, replaces code |
| Headings centred in buttons (`text-box`) | Neater labels | No | Baseline Aug 2026 | S | Optional polish |
| Fallback font with matching size | Less text jump as fonts load | No | Baseline Dec 2026 | S | Only if idea 8 shows jumps |
| Scroll-driven effects | A header that shrinks as you scroll | No | Baseline Oct 2026 | Decoration; must never change a tool's height. S | One use at most |
| Wide colour (P3) | Richer accents on new screens | No | All current browsers | Contrast must be checked again. S | Skip; the engraved style is quiet on purpose |
| Glowing or 3D graphics, shaders, HDR | Show | No | Mixed; HDR limits not in Firefox | Battery, heat, fights with sound for the processor. L | Skip |
| Interface sounds | A tick on a button | No | All | It would be heard over an instrument and picked up by the microphone | Skip |
| Vibration on the website | A tap you can feel | App only | Not on iPhone; a workaround is reported to have stopped in iOS 26.5 | S | Skip; the app has it |

**Layouts that bend.** Safari 27.3's notes add vertical tabs and mention a folding iPhone
([WebKit, 14 December 2026](https://webkit.org/blog/18661/)). Keep sizing tools to the space
they get, not to a list of phones, and add one middle width, about 700 px, to phone checks.

**Dark mode.** Safari 27.3 can darken light sites by itself. It leaves sites alone that declare their own dark mode in the
page or its styles ([WebKit, 2026](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/)). Ours sets plain
`light` while it is light (`theme.tsx`), so someone who picks Light on a dark iPhone, and has turned this on, may see their
choice undone. WebKit's way out is `light only`. S; check it in Safari 27.3.

## App-like behaviour

### 5. A tool that keeps playing while you browse

**What it is.** The tool stays in one place in the app, and a small bar with its name, tempo and Stop shows while you are
on other pages, as in a music player.

**What a musician would notice.** The drone keeps sounding while they open their routine or look for the next tool.

**Do we do it?** No. Leaving the page ends the tool. Row 29 of the ranked list, the practice pill, is the small version for
routines.

**Support.** Any browser, if the tool's frame never moves in the page. Moving a frame restarts it. A new browser call that
avoids this, `moveBefore`, is in Chrome 133 and Firefox 144 but **not Safari**, so the design can't rest on it.

**Risk.** Medium. Two tools could sound at once, a hidden tool must not keep the microphone, and phones may stop a frame
they can't see. Start with sound-only tools and one rule: starting another tool stops the first.

**Effort.** L. The phone interface chat is in the same code, so it waits for that to finish.

### 6. A small floating window

**What it is.** A small window that stays above other programs, with our own buttons in it.

**What a musician would notice.** Tempo, beat and Stop above a PDF, a video or a recording program.

**Do we do it?** No.

**Support.** Desktop Chrome 116, Edge and Firefox 151. Not Safari, not phones, not the apps
([MDN, 21 August 2026](https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API)). Show the button
only where it works.

**Risk.** Low. Our app draws the window and sends the tool the same Start, Stop and tempo messages as now, so the strict
sandbox doesn't change. People's own code never runs in that window.

**Effort.** M. The tuner and metronome are the two that need it.

### 10. Tempo on the iPhone's lock screen

**What it is.** A Live Activity: a small live panel on the lock screen and in the Dynamic Island.

**What a musician would notice.** Tempo and Stop without unlocking.

**Do we do it?** Partly. The app already plays with the screen locked and has the normal media controls.

**Support.** iPhone app only. [Capacitor 9](https://ionic.io/blog/capacitor-9-now-generally-available) has community
add-ons for it. Buttons inside the panel need iOS 17.

**Risk.** Medium. It is Swift code in a separate extension. The panel can't move with each beat, so it must not pretend to
be a visual click.

**Effort.** M, plus a TestFlight build. The [app plan](../../plans/phone-apps/capacitor-app.md) says "only if people ask"; that still
holds, which is why it is last.

### Smaller app-like ideas

| Idea | What a musician would notice | Do we do it? | Support | Risk and effort | Verdict |
|---|---|---|---|---|---|
| Website that works offline | Practise with no signal | App: yes. Website: no | Service workers in all browsers, not inside the iPhone app | An old version can get stuck on people's devices. L | Skip now; look again if visitors ask |
| Notifications on the website | Reminders | No | iPhone only after adding to the Home Screen ([WebKit](https://webkit.org/blog/16535/)) | Few would get them. M | Use the app's own reminders (row 12) |
| Sign in with a passkey | No password | No | Browsers: all | Our sign-in service has none yet; a preview is hoped for in the first half of 2027 ([Firebase, 8 December 2026](https://github.com/firebase/firebase-ios-sdk/issues/11548)) | Wait; don't add a second service |
| Keep saved files safe | Recordings aren't cleared | Yes, `keep-data.ts` asks | All; Safari decides itself, and favours the Home Screen ([WebKit](https://webkit.org/blog/14403/)) | None | Done |
| Open files from other apps | Tap a MIDI file, it opens here | Decided for the app ([IP](iphone-and-ipad-next.md)) | Website: Chrome only | S | App only |
| A count on the app icon | A due routine shows | No | Chrome 81, iPhone Home Screen 16.4, not Firefox | Nags people. S | Skip |

## How we build

### 8. Measure real speed and sound dropouts

**What it is.** A few anonymous numbers from real visits: how long the page took, how slowly a tap answered, how much the
page jumped. In Chrome, also how often the sound broke up.

**What a musician would notice.** Nothing at first. Today we only measure one pretend phone, so nobody knows which real
phones are slow or crackle.

**Do we do it?** No real-visit speed numbers at all (Checked).

**Support.** The three standard measures work in Chrome, Firefox and Safari 26.2 or later
([WebKit, December 2025](https://webkit.org/blog/17640/)); page jumps are Chrome only. Moves between pages inside an app
like ours are measured in Chrome from 151
([Chrome, 20 September 2026](https://developer.chrome.com/docs/web-platform/soft-navigations)). Dropouts
([`playbackStats`](https://chromestatus.com/feature/5172818344148992)) are Chrome 146 only, so **iPhone crackle stays
unmeasured**.

**Risk.** Low. Send no names, tool contents or full addresses. The privacy page may need a line. Keep it to a small share
of visits, so storage stays free.

**Effort.** S. The `web-vitals` library is small and can load after the page.

### Smaller building ideas

| Idea | What a musician would notice | Do we do it? | Support | Risk and effort | Verdict |
|---|---|---|---|---|---|
| Collect security-policy reports ([Reporting API](https://developer.mozilla.org/en-US/docs/Web/API/Reporting_API), MDN 21 Dec 2026) | Nothing | The policy is in report-only mode with no address to report to, so reports go nowhere (Checked) | Baseline Mar 2026 | Reports hold page addresses: trim them, keep them briefly. S | Yes, before the policy is enforced |
| [Trusted Types](https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API) (MDN, 3 Dec 2026) | Nothing; blocks one kind of attack | No | Baseline Feb 2026; React 19.3 supports it | Google's sign-in scripts may break it. M | After that |
| React Compiler | Nothing we could measure | Declined 17 December | All | A faster version is still experimental ([Oxc, 18 August 2026](https://oxc.rs/blog/2026-08-18-react-compiler-support)). S | Still no: redrawing isn't what is slow |
| `Temporal` dates | Nothing | No | Baseline 14 Dec 2026 | Older iPhones need a large add-on. M | Wait about two years |
| Automatic clean-up (`using`) | Nothing | No | Baseline Dec 2026; TypeScript can convert it | S | Fine in new audio code |
| Vite, TypeScript, Vitest, Playwright | Nothing | Already current | – | – | Nothing to do |

## What admired apps do

- **Soundslice** (Reported by the company). It works out a device's sound delay by itself so notes and audio line up,
  plays separated tracks together, waits for the right note over MIDI, and remembers instrument volumes
  ([practice](https://www.soundslice.com/blog/practice), [player](https://www.soundslice.com/blog/player)). In 2021 it
  rebuilt slow-down and looping for quality ([post](https://www.soundslice.com/blog/199/)), and lately its engraving
  ([post](https://www.soundslice.com/blog/322/)). **Lesson:** the same order as this list, sound quality and timing first.
- **Linear** (Reported, mostly by others). It feels instant because data is on the device first and syncs later.
  **Lesson:** we already open from saved data on repeat visits. Copying its sync engine would be a rewrite musicians
  wouldn't notice.
- **What they share:** quick answers to every press, movement that explains where you went, and little decoration.

## What to skip, and why

| Skip | Why |
|---|---|
| **AI built into the browser** (Chrome's Prompt API) | Desktop Chrome only, wants 22 GB free and a strong computer ([Chrome, 21 October 2026](https://developer.chrome.com/docs/ai/prompt-api)). Breaks our rule on huge downloads. Firefox and Safari are against it |
| **WebMCP** (letting AI agents press our buttons) | Hype for us today: a Chrome trial whose names still change ([Chrome, 29 December 2026](https://developer.chrome.com/docs/ai/webmcp)); WebKit opposes it. No musician has asked |
| **Shared memory and audio threads** | Needs the whole site cut off from other sites' content, which breaks YouTube and sign-in frames, and our strict sandbox can't use it. Our sound work already fits in one thread |
| **Speculation rules** (load the next page early) | Our page changes don't load a new page. Safari's support is in doubt: data lists 27.3, but a [public report](https://github.com/jdevalk/specification.website/pull/503) says WebKit has since switched it off after blank pages |
| **Compression dictionaries** (send only what changed) | Repeat visits are already about 5 KiB, so it helps only just after a release. Not in Safari. Cloudflare's version is a beta ([30 April 2026](https://blog.cloudflare.com/shared-dictionaries/)), and we found nothing for Firebase Hosting |
| **WebNN** (AI chips from a web page) | Behind a switch in Chrome, nowhere else |
| **WebTransport for lessons** | Lessons use WebRTC, which is made for calls |
| **New CSS that isn't everywhere** (`corner-shape`, `if()`, `@function`, animating to automatic height) | Looks only. The height one also invites tools that change height, which we don't allow |
| **Web MIDI in Safari** | No sign it is coming. The app route is decided |
| **A sync engine, or a move to another framework** | A rewrite with no gain a musician would hear |

## What couldn't be confirmed

- **Safari's timing stamp:** whether WebKit accepted the fix, and whether it affects our tools. Nobody measured it here.
- **Speculation rules in Safari 27.3:** MDN's data and the report above disagree; WebKit's own notes don't settle it.
- **Signalsmith Stretch:** its sound at half speed, its cost on an iPhone, and whether the `schedule()` fault affects us.
  Its own site couldn't be opened, so the facts come from its npm package.
- **The memory limit of an iPhone page:** people report about 2 GB; Apple publishes no number. Older phones allow less.
- **The gain from starting the frame sooner,** until it is timed. Idea 3's 26 KiB is Tone alone, not our finished build.
- **"Beat This!" on real practice recordings,** and the licence of its model files.
- **How Moises, BandLab, Ableton's web tools, Strudel and Figma are built today.** We found no solid recent account, so
  none is described.
- **Vibration on iPhone websites:** that the workaround stopped in iOS 26.5 is reported by developers, not by Apple.
- **Undated pages** (npm, GitHub, Soundslice, React's reference) were read on 29 December 2026.

## If Bryan picks some

When a slot is free: the three small ones together, about a week in all. Then the listening test, and if it passes, ideas
1 and 2 as one piece of work. Ideas 5 and 7 wait for the phone interface, and idea 9 for the transcription tests.
