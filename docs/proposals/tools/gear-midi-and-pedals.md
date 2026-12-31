# Connecting gear: MIDI keyboards, pedals, clocks and the pulse

Researched 29 December 2026. Nothing built. This covers ranked rows 1, 5, 24 and 25 of the
[proposals list](../README.md#ranked) and row B02 of the [Aria plan](../../plans/songs-and-scores/aria-sheet-music.md). Facts are marked
**Checked** (source or code read), **Reported** (a vendor, forum or search summary) or **Estimate**.

## Short answer

Build two things, in this order.

1. **Foot pedal setup, small.** One setting: "Press your pedal", then each pedal is Start/Stop or Next. Most of the
   plumbing exists. It turns no pages, so Bryan's No on A10 stands.
2. **MIDI keyboards in the iPhone and iPad app, about a week.** Write our own small CoreMIDI plugin (CoreMIDI is
   Apple's MIDI system). Start with USB, and with Bluetooth keyboards iOS has already connected. Safari still has no
   Web MIDI, so nothing else will give iPhone players this.

Do not build these now:

- **Beat flash:** already decided. Bryan had it removed from every view on 19 December.
- **Phone vibration on the beat:** hard to feel from a music stand, switched off by iOS while the microphone
  listens, and impossible on iPhone websites.
- **MIDI notes out and MIDI clock out:** workable in Chrome, Edge and Firefox, but for few players. Wait for people to ask.
- **MIDI clock in and Ableton Link:** large jobs for a small group. Link can't run in a browser at all.

## Decisions for Bryan

| ID | Question | Recommendation | Cost and effort |
|---|---|---|---|
| GE1 | Add a foot pedal setting (Start/Stop and Next, no page turns)? | **Yes** | S, no money. Needs a five-minute test with a pedal or any Bluetooth keyboard |
| GE2 | Build MIDI keyboards for the iPhone and iPad app now? You said "wait" on 11 December | **Yes**, in the first build after 1.0.2 is released | M, no money. Needs your keyboard and iPhone for testing |
| GE3 | First MIDI version: (a) USB and already connected Bluetooth, or (b) also a "Connect Bluetooth keyboard" button? | **(a)**, then (b) after a real test | (a) needs no Bluetooth permission. (b) adds a permission prompt and about a day or two |
| GE4 | Drop the pulse (flash and vibration), Ableton Link and MIDI clock in from the ranked list? | **Yes** | None. MIDI notes and clock out stay at the bottom, "when people ask" |

On GE2: the [professional tool plan](../../plans/product/professional-tool.md) says to ask again once sound with the screen
locked is out. That work is built, so the question is due.

## What exists today

All **Checked** in the code.

| Part | State | Where |
|---|---|---|
| MIDI in, website | Works where the browser has Web MIDI. Every input, hot plug, sustain pedal, all-notes-off. Tools only get note events | `apps/web/src/sandbox/input.ts`, `packages/sdk/src/input/analysis.ts` |
| MIDI in, Looper | A second, separate copy of the Web MIDI code | `apps/web/src/sandbox/looper/looper.ts` |
| MIDI in, iPhone app | None. The app says keyboards can't connect and to use a computer | `apps/web/src/sandbox/sound-check/midi-support.ts` |
| MIDI out, clock, SysEx | None | no use of MIDI outputs anywhere |
| Keys in a tool | Space or K: Start/Stop. Enter: Next. 1 to 9: answers. ?: the list of keys | `packages/sdk/src/ui/keys/keys.ts`, `keys-overlay.ts` |
| Keys pressed on the page around a tool | Space, 1 to 9, ? and the piano keys are passed in, if nothing on the page has focus. **Enter is not** | `apps/web/src/sandbox/tool-view/page-keys.ts`, `KeyMessage` in `packages/protocol/src/messages.ts` |
| Headset and media keys, website | Play, Pause and Stop press the tool's Start/Stop. Bryan's real-device check (C21) is still open | `packages/sdk/src/timing/remote.ts`, [C21](../../human-tasks.md#c21) |
| Lock screen, iPhone app | Pause stops the tool while the screen is locked. The website's media-key code is off in the app | `packages/sdk/src/timing/lock-screen.ts` |
| Taps you can feel | iPhone app only, for the app's own switches and results. Tools can't use them | `apps/web/src/services/sound/haptics.ts`, `apps/web/src/native/haptics.ts` |
| Screen flash on the beat | Removed, with a test that keeps it out | `templates/standard-metronome.test.ts` |

So ranked row 1's "nothing like it in code" is out of date: about half is there. `lab.keys` also already exists,
but only to list a tool's keys.

## 1. MIDI keyboards on iPhone and iPad

### Is there still no Web MIDI?

Yes, still none. **Checked:**

- The WebKit request, [bug 107250](https://bugs.webkit.org/show_bug.cgi?id=107250), is still "NEW", with nobody assigned.
- WebKit names Web MIDI among features it has [decided not to implement yet](https://webkit.org/tracking-prevention/)
  because of fingerprinting (identifying someone by their device) and security.
- [Can I use](https://caniuse.com/midi) lists Safari and iOS Safari through 27.3 as unsupported. Apple's notes for
  27.0, 27.2 and 27.3 (14 December 2026) add no MIDI API.

### Our own plugin, or an existing one?

Versions and dates **Checked** on npm and GitHub on 29 December.

| Option | Licence | Last release | Verdict |
|---|---|---|---|
| **Our own, about 200 lines of Swift** (Estimate) | ours | n/a | **Choose this** |
| [`@eugabrielsilva/capacitor-midi-device`](https://github.com/eugabrielsilva/capacitor-midi-device) 8.0.1 | MIT | 11 June 2026 | The best of the rest, but not good enough (below) |
| [`capacitor-midi`](https://github.com/Dante1349/capacitor-midi) 0.0.16 | MIT | April 2024 | Archived; no iOS support (Reported) |
| [`capacitor-musetrainer-midi`](https://github.com/musetrainer/capacitor-musetrainer-midi) 0.2.3 | MIT | January 2023 | Made for Capacitor 4; we use 9 |
| [`cordova-plugin-webmidi`](https://github.com/recifra/cordova-plugin-webmidi) 1.0.1 | Apache 2.0 | May 2024 | An older plugin system; a stale fork |
| [MIDIKit](https://github.com/orchetect/MIDIKit) (Swift library) | MIT | active, September 2026 | Healthy, but far more than we need |

I read the leading plugin's Swift source. It:

- opens one keyboard at a time;
- drops the time each note was played;
- sends one event per packet, so notes that share a packet are lost;
- copies a packet list in a way that isn't safe when it holds several packets;
- has no Bluetooth pairing screen, and caps outgoing messages at 256 bytes, so no long SysEx.

Timing and chords are the reason to have MIDI here, so we would rewrite most of it. The app already has eight small
plugins of its own, so a ninth fits the pattern.

### The design

- **Swift:** `MidiInputPlugin.swift` with `start`, `stop` and a list of keyboards. It uses
  `MIDIInputPortCreateWithProtocol` in MIDI 1.0 mode (iOS 14 or later; the app needs 16), connects every source, and
  listens for keyboards coming and going. It sends notes, the sustain pedal and all-notes-off, and drops the rest.
  No SysEx (long maker-specific messages): nothing here needs it.
- **Web side:** one shared file, `midi-source.ts`, that uses Web MIDI if present and the plugin if not. `input.ts`
  and `looper.ts` both use it, which removes the duplicate. `createMidiNoteStream` still reads the raw bytes.
- **Tools don't change.** They get the same note events as on the website. The bridge guard in `CapacitorView.swift`
  already stops a tool's frame from calling a plugin.
- **Hot plug:** when a keyboard goes away, end its held notes, as the website does.

### Timing

CoreMIDI stamps each note when it happens and delivers it on a high-priority thread (**Checked**, Apple's docs).
Send that stamp across. At start, match the native clock to the page's clock with a few quick round trips and keep
the fastest. Repeat when the app returns to the front. A judged note then uses the time it was played, so a slow
bridge doesn't make the player look late. This is the same rule as in the
[web audio skill](../../../.claude/skills/web-audio/SKILL.md): compare on one clock, never on arrival time.

The bridge does delay sound the app plays in answer to a key. Nobody publishes that figure for our setup. MIDI Wait
and scoring don't mind a few milliseconds; playing a piano sound live does. So sell this as "the app hears your
keyboard", not "use your phone as a piano".

Bluetooth adds more. A [2019 study](https://www.nime.org/proceedings/2019/nime2019_paper006.pdf) measured about
4 ms over USB, and 7.5 to 19 ms over Bluetooth MIDI, on a Mac (**Checked**). It isn't an iPhone figure.

### Bluetooth keyboards

Bluetooth MIDI is not paired like headphones. A music app makes the first connection; iOS 16 and later then
reconnects a keyboard that supports pairing when it's switched on ([Apple](https://developer.apple.com/documentation/coremidi/midi-bluetooth),
[Korg](https://www.korg.com/download/global/html_manual/bt_midi_guide/us/Topics/1-1_connect_iphone_en-2.htm), **Checked**).
B02's test, "a Bluetooth one paired in iOS Settings", may therefore fail for a reason that isn't our bug.

- **First version (a):** use whatever CoreMIDI lists. A keyboard connected once through GarageBand or Korg's free
  Bluetooth MIDI Connect should show up. Say so in one help line.
- **Later (b):** show Apple's own picker, `CABTMIDICentralViewController`. It needs a Bluetooth reason in
  `Info.plist`. A [developer thread](https://developer.apple.com/forums/thread/850584) reports it crashes from SwiftUI on
  iOS 27 (**Reported**; I couldn't open the page). Test that before promising it.

### Permission and App Review

- I found no permission prompt documented for reading a USB keyboard through CoreMIDI. Confirm on a phone.
- Wording for (b): "Practice Lab uses Bluetooth to connect to the MIDI keyboard you choose, so practice tools can
  hear the notes you play."
- App Review rule [4.7.3](https://developer.apple.com/app-store/review/guidelines/) wants consent each time data goes to
  a mini app. On the website the browser asks, once per site. In the app nobody would. Treat pressing "Use a MIDI
  keyboard" in our own tools as the yes. For a Community tool, ask once per tool: "Let this tool hear your MIDI
  keyboard?"
- Rule 4.7.2 (no native features handed to mini apps without Apple's say) is met the way the microphone meets it:
  our page listens and the tool gets only notes. This is our reading, not Apple's ruling.
- It helps rule 4.2, "more than a website", because Safari can't do it.

## 2. Pedals and media keys

### What pedals send

| Pedal | Keys it can send | Source |
|---|---|---|
| AirTurn BT200S | Mode 2 (default): arrows, Return, Space. Mode 3: Page Up/Down and more. Mode 4: play/pause, tracks, volume. Mode 5: Space, Enter and more. Mode 7: MIDI | [Manual](https://www.fullcompass.com/common/files/35397-BT200S2UserManual.pdf), Checked |
| PageFlip Butterfly | Page Up/Down, Up/Down or Left/Right | [Quick start](https://cdn.shopify.com/s/files/1/2631/6592/files/quickstart_Butterfly_EN-DE-ES-FR_V2.pdf), Checked |
| iRig BlueTurn | Up/Down (its most common mode), Page Up/Down or Left/Right. Not editable | [Manual](https://media.discopiu.com/files/2018/10/4/539321-original.pdf), Checked |
| Donner DBM-50 | Left/Right, Up/Down, Page Up/Down, mouse clicks, Space/Enter | [Manual copy](https://manuals.plus/asin/B0F99DKT8N.pdf), Checked on a mirror site |

So most pedals are Bluetooth keyboards, and the common keys are the ones our tools don't treat as Start. Worse, Up and
Down change the tempo in the Standard Metronome (`templates/standard-metronome.html`), and Page Down scrolls the
page. A player with a BlueTurn in its normal mode changes the tempo and can't stop the click.

### How a press reaches a tool

- **Website:** the key goes to whichever document has focus. After a tap in the tool, that is the tool's frame, and the
  app's page never sees it. After a tap on the page, the page gets it and must pass it on.
- **The sandboxed frame** gets ordinary keys while it has focus. It can't talk to Bluetooth or MIDI hardware directly:
  `apps/sandbox/headers.mjs` blocks Bluetooth and USB, and the frame has no MIDI permission.
- **iPhone app:** the same rules inside the web view. WebKit reports suggest keys may only arrive after the first tap
  on the page (**Reported**). Players tap before practicing anyway, but it needs one real test.
- **Media mode:** on the website, Play/Pause reaches Start/Stop through the browser's media controls. Volume keys belong
  to the phone. In the app with the screen on, media keys don't reach a tool, so ask for a keyboard mode there.
- **MIDI mode:** the sustain pedal already works as sustain. Leave the rest.

A paired pedal can hide the phone's on-screen keyboard, because iOS thinks a real keyboard is attached. The BlueTurn
manual says to hold a pedal for three seconds to bring it back. Put that in the help text.

### The smallest version

**Settings › Foot pedal › "Press the pedal you want for Start and Stop."** Then the same for Next, which is optional.
Learning the key covers every brand without a list of models.

- It accepts arrows, Page Up/Down, Space, Enter and function keys. It refuses Tab, Escape, letters and numbers.
- It is off until set up. Page Down and arrows keep working for people who use a keyboard to scroll, which matters for
  accessibility.
- Once learned, the pedal wins over a tool's own use of that key, except while typing or with a dialog open. It works
  whether the page or the tool has focus.
- Start/Stop presses the same button Space does now. Next presses `button.lab-next`. Tools that make Next their one
  bright button already get Next from Start/Stop, so one pedal is often enough.
- The Looper keeps its meaning: Start/Stop is its record pedal and Next is play or pause.
- **Score Player:** the pedal starts and stops. It never turns a line or page. That is A10's No, kept.
- The "?" list shows "Pedal: Start or stop".

Leave out `lab.keys.onAction("previous")`. Our tools have no shared Previous, and A10 was the main reason for one.
Tools need no new code, so there is no new SDK name for the AI to learn.

One small fix belongs with it: pass Enter from the page into the tool, so Next works wherever focus is.

## 3. MIDI output, MIDI clock and Ableton Link

### What browsers can do

- Web MIDI output exists in Chrome and Edge 43 or later and Firefox 108 or later, but not Safari or any iPhone
  browser ([Can I use](https://caniuse.com/midi), **Checked**).
- `MIDIOutput.send(data, time)` takes a time in the future, so notes can be handed over early instead of from a jittery
  timer ([W3C draft, 22 December 2026](https://www.w3.org/TR/webmidi/), **Checked**).
- In Chromium's source, the Mac version passes that time to CoreMIDI, which does the waiting. The Windows version waits
  with an ordinary delayed task ([Mac](https://github.com/chromium/chromium/blob/main/media/midi/midi_manager_mac.cc),
  [Windows](https://github.com/chromium/chromium/blob/main/media/midi/midi_manager_win.cc), **Checked**). So expect
  better timing on a Mac. I found no trustworthy published jitter figures for either.
- Chrome has no `MIDIOutput.clear()`: notes already handed over can't be called back
  ([compatibility data](https://github.com/mdn/browser-compat-data/blob/main/api/MIDIOutput.json), **Checked**). Hand
  over at most 0.15 s ahead, as `cancelable.ts` does for sound, then send all-notes-off on Stop.

### Permission

Since [Chrome 124](https://developer.chrome.com/blog/web-midi-permission-prompt) one prompt covers all Web MIDI. The
browser won't ask separately about sending. If this is ever built, our app must ask: the musician picks one output by
name ("Play through Roland FP-30?"), per tool, off by default. Send only notes and all-notes-off. Never SysEx or
program changes, which can alter an instrument's settings. Limit the rate and end every note.

### Who it is for

| Feature | Who would use it | Verdict |
|---|---|---|
| Notes out | Pianists wanting the backing from their own piano; keyboards with guide lights | Real but small. M. Lights vary by maker and are unproven. **Wait for two or three requests** |
| Clock out (24 ticks a beat: one every 20.8 ms at 120 BPM) | Players with a drum machine or sequencer | S to M once notes out exists. **Wait** |
| Clock in | The same players, with our tools following | L. The clock would have to follow an uneven outside tempo, the hard part of ranked row 34. **Don't build** |
| Ableton Link | Electronic and band players | L. **Don't build** |

Soundbrenner and other rivals offer Link and MIDI. The repo records no request for them here.

### Is any Link route real?

- **Browser:** no. Link finds other devices over the local network in a way web pages aren't allowed to use. It would
  need a helper program on the musician's computer.
- **iPhone app:** possible, not cheap. [LinkKit](https://ableton.github.io/linkkit/) is free under
  [Ableton's licence](https://github.com/Ableton/LinkKit/blob/master/LICENSE.md) for iOS apps (4.1.3 is from October
  2026; 5.0 betas followed). It needs a networking entitlement that Apple must grant, a local-network prompt, and
  Ableton's own settings screen. We found no Capacitor plugin on npm. Our clock also runs in web audio, not native
  audio, so lining up the beat is most of the work.

## 4. Visual and haptic pulse

### The flash is settled

Bryan, 19 December: "it's still doing the thing where the page blinks. I hate that. I want that removed from every view
possible" ([record](../../log/tools/2026-12-20-template-refactor-state.md)). Drop `flash` from row 5. The steady beat dots stay.

If an AI-made tool adds one: [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)
allows no more than three flashes in any second unless they are small and dim. One flash per beat passes that line above
180 BPM; eighth notes pass it above 90 BPM (Estimate, arithmetic). A safe design marks only the first beat of the bar,
stays under three a second at every tempo, uses a small area with no red, and stops when the device asks for reduced
motion. Worth one line
in the AI builder's rules.

### Vibration

- **iPhone website:** impossible. iOS Safari has no Vibration API through 27.3
  ([Can I use](https://caniuse.com/vibration), **Checked**). A trick using a hidden switch was reportedly closed in
  iOS 26.5; don't rely on it.
- **Android Chrome:** works from our page after a tap, but not from the tool's frame, which is another origin
  (**Checked**, MDN data). Firefox removed it in version 129.
- **iPhone app, Capacitor Haptics:** made for button taps. [Its code](https://github.com/ionic-team/capacitor-haptics/blob/main/ios/Sources/HapticsPlugin/Haptics.swift)
  makes a new generator for each tap, doesn't warm it up, and takes no time to play at (**Checked**). Each beat would
  carry web timer, bridge and warm-up delays. No measured figure exists. At 240 BPM beats are 250 ms apart and
  sixteenths at 120 BPM are 125 ms, so uneven taps would show.
- **Core Haptics:** the right tool. It can schedule taps ahead. Apple says its clock
  [doesn't match other audio clocks](https://developer.apple.com/documentation/corehaptics/chhapticengine/currenttime), so we
  would convert between them. That is another plugin of our own, S to M.

The larger problem is use. A phone on a stand can't be felt. While the microphone records, iOS turns haptics off unless
the app opts in ([default false](https://developer.apple.com/documentation/avfaudio/avaudiosession/allowhapticsandsystemsoundsduringrecording),
**Checked**), and opting in lets the buzz into the recording. The survey counted two rival tools with this. Players who
want to feel a beat buy a wearable. **Don't build it.** If Bryan wants a "phone in the pocket" metronome later, do the
half-day test at the end first.

## Ranking

| Order | What | Value | Effort | Do it? |
|---|---|---|---|---|
| 1 | Foot pedal setting, and Enter from the page | Hands stay on the instrument, in every tool | S | Yes |
| 2 | MIDI keyboards in the iPhone and iPad app | Opens MIDI Wait, Note Reader and more to phone players | M | Yes |
| 3 | "Connect Bluetooth keyboard" button | Saves a trip through another app | S after 2 | After a test |
| 4 | MIDI notes out | Few players; not in Safari or on iPhone | M | When asked |
| 5 | MIDI clock out | Fewer | S to M after 4 | When asked |
| 6 | Vibration on the beat | Low; clashes with the microphone | S to M | No |
| 7 | MIDI clock in, Ableton Link | Low for this audience | L | No |

## Build plan

Each step is one session. Steps 1 and 2 don't depend on steps 3 to 6.

| Step | Work and files | Tests | Effort |
|---|---|---|---|
| 1. Enter from the page | Add Enter to `KeyMessage` (`packages/protocol/src/messages.ts`), `page-keys.ts` and the key switch in `apps/sandbox/src/run.ts`. Ship sandbox and app together | `page-keys.test.ts`; `tests/e2e/tool-page/hands-free.spec.ts` | Half a day |
| 2. Foot pedal | A learn-the-key row in `SettingsPage.tsx`, saved on the device. Learned keys go to the tool in the init message; `ui/keys.ts` acts on them first; `page-keys.ts` passes them on. Add the line to `keys-overlay.ts` and one help line | Unit tests: refused keys, typing, dialogs, repeats. Browser test in Metronome, Interval Ear, Looper and Score Player (a pedal must not turn a line). The same on the app build | S |
| 3. One MIDI source | New `apps/web/src/sandbox/midi-source.ts`, used by `input.ts` and `looper.ts`. No change anyone sees | Existing MIDI specs (`score-player-loop.spec.ts`, `score-player.spec.ts`) stay green | S |
| 4. The plugin | `MidiInputPlugin.swift`, registered in `CapacitorView.swift`; `apps/web/src/native/midi.ts`; clock matching | Vitest with a stand-in plugin: chords, unplugging mid-note, clock offset. In the Simulator, a virtual keyboard if CoreMIDI allows it | S to M |
| 5. Words and consent | New wording in `midi-support.ts` and `ToolIntro.tsx` ("your browser asks first" is wrong in the app). The one question for Community tools. Translations | Unit and app-build tests | S |
| 6. TestFlight | Build, then Bryan's check: USB keyboard, sustain, a chord, unplug and replug, lock and return, Score Player's Wait, the Looper | On his iPhone, about 15 minutes | – |

**Only Bryan can do:** GE1 to GE4; the pedal and keyboard checks on real hardware; approving the TestFlight build and App
Store release. No purchase is needed: any Bluetooth keyboard's arrow and Page Down keys stand in for a pedal.

## Costs and risks

- **Money:** nothing for steps 1 to 6. No new service, no new account.
- **Licences:** none for our own plugin, which uses Apple's frameworks. Don't copy code from the plugins above.
- **App Review:** low risk for USB MIDI. Bluetooth adds a permission text Apple reads closely, so leave it out at first.
- **Privacy:** notes stay on the device, as today. Keyboard names already go to the tool; keep it to names. No serial
  numbers or IDs.
- **Upkeep:** one more small Swift file to check on each iOS release. If WebKit adds Web MIDI, the shared source file uses
  it and the plugin can go.

## Still not known

| Question | Smallest test | Go or stop |
|---|---|---|
| Do pedal keys reach a tool in the iPhone app? | Pair any Bluetooth keyboard, open the Metronome in the current app, tap Play, press Space. Then relaunch and press Space without tapping. Five minutes | Works after a tap: go. Never works: website only until the web view is made to take focus |
| Delay across the Capacitor bridge | In step 4, a debug build logs native time against arrival time for 200 notes on Bryan's phone | Typical under 10 ms and 95% under 20 ms: fine for everything. Slower: keep to Wait and scoring |
| Is the matched clock right? | The same log: compare the spacing of notes by native time and by page time | Within 3 ms: turn on timing scores. Otherwise judge pitch only |
| Does USB MIDI show any iOS prompt? | First plug-in during step 4 | Any prompt: add its wording before TestFlight |
| Does a Bluetooth keyboard connected through another app reach ours? | Connect once in GarageBand, close it, open ours | Yes: ship (a) as described. No: say "USB only" and bring (b) forward |
| Does Apple's Bluetooth picker crash on iOS 27 from our app? | Present it once in a debug build, half a day | Crash: wait for Apple's fix |
| Do media-mode pedals work on the website? | Already on Bryan's list as C21 | If C21 passes, say so in the pedal help |
| Is vibration even enough for a metronome? | Only if GE4 is a no: a throwaway Core Haptics build, phone in hand at 60, 120 and 240 BPM, slow-motion video with sound. Half a day | Within 20 ms of the click every time: consider it. Otherwise stop |

## Sources

Read 29 December 2026. Most are linked where they are used. The rest:

- [Safari 27.3 notes](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes) and
  [features](https://webkit.org/blog/webkit-features-for-safari-27-3/), 14 December 2026
- [WebKit keyboard focus bug 151264](https://bugs.webkit.org/show_bug.cgi?id=151264) (2015, about a test tool)
- Apple: [Bluetooth MIDI picker](https://developer.apple.com/documentation/coreaudiokit/cabtmidicentralviewcontroller),
  [Bluetooth reason text](https://developer.apple.com/documentation/bundleresources/information-property-list/nsbluetoothalwaysusagedescription),
  [warming up haptics](https://developer.apple.com/documentation/uikit/uifeedbackgenerator/prepare())
- [MDN compatibility data](https://github.com/mdn/browser-compat-data) for vibration in frames and Firefox
- [Link's source and licence](https://github.com/Ableton/link)
