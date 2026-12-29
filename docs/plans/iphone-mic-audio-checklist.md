# iPhone microphone and sound: the checks before submission

**17 December 2026.** Use these steps for the audio portion of the [physical device checks](mobile-offline.md#physical-device-checks). The fixes for builds 1.0 (2) through 1.0 (5) shipped. This file is the checks, run on the latest TestFlight build ([A24](../human-tasks.md#a24)), not a list of bugs to fix again. The original write-up was for 1.0 (3) to 1.0 (5) (10 December 2026).

On TestFlight 1.0 (2), Bryan found two problems:

- Calibration said "The microphone didn't hear the clicks… (Heard 2 of 8 clicks clearly.)"
- Gap Click Ramp in microphone mode played no count-in and no sound.

The audit is in [ios-mic-audio-inventory-2026-12-10.md](../archive/research/ios-mic-audio-inventory-2026-12-10.md). This page covers what changed on branch `claude/app-final-review-9f4a59` and what to check on the phone.

## No sound with the silent switch on (15 December)

Bryan (15 December): in the app there is sometimes no sound, and it happens when the ring/silent switch is on. Bluetooth looked involved but isn't the cause. iOS has no public way to read the switch, so the app can't know when to prompt; it plays through the switch instead, everywhere. Branch `claude/dreamy-mendel-2777f7`.

**What was wrong (from the code; not yet seen on a phone):**

1. **The app page stayed at "auto".** Its `navigator.audioSession.type` only changed when a microphone opened ("play-and-record") and closed ("playback"). Before that it was "auto", and WebKit plays Web Audio under "auto" as ambient sound, which the switch mutes. That covered the page's own sound: Looper playback, the musician's own file in Loop a Passage once transposed or focused (`sandbox/mediaGraph.ts`), a take's level boost (`sandbox/takes.ts`), a routine's chime, and a tool sounding before its first tap (the SDK sets "playback" in the tool frame only on a tap).
2. **The native session didn't come back.** When WebKit set the ambient category itself, `AudioSessionPlugin` ignored it on purpose (it skipped every `.categoryChange`, so the two wouldn't take turns). The app's `.playback` came back only on a headphone or Bluetooth change, a media services reset or the app becoming active: hence "sometimes", and why Bluetooth looked involved.

**What changed:**

- **The page** (`services/audio-session.ts`): `preferPlayback()` sets "playback" unless a microphone is open (then play-and-record stays). `installCaptureTracking` calls it at start-up, before anything plays; the Looper (each time it needs its context), the media graph (when built and on each resume), a take's boost and the routine chime call it just before their sound. /audio needs nothing: its count-in plays while its microphone is open (play-and-record ignores the switch) and its reference is a plain media element, which WebKit already plays through the switch.
- **Safari too, not only the app.** The SDK already sets "playback" in the tool frame in Safari on every tap, and the page and the frame share one audio session, so leaving the page at "auto" only made the same sound play or not depending on what was tapped first. On a computer `navigator.audioSession` changes nothing audible.
- **Native** (`AudioSessionPlugin.swift`): on a category change, the wanted setting is put back only if the category is now `.ambient` or `.soloAmbient`, never from `.playAndRecord` or `.playback` (WebKit's choice while it listens or plays, or the plugin's own), and at most 3 times in 10 seconds, so it can't loop with WebKit. Typechecked against Capacitor's API with the archive's modules (handoff gotcha); needs a new TestFlight build.
- **No prompt and no detection.** There is no public API for the switch, so nothing guesses at it.
- **Tests:** `services/audio-session.test.ts` (start-up, before the page's sound, never over an open microphone, no `audioSession`, a refusing setter); `apps/mobile/ios-project.test.ts` (only from the ambient categories, rate-limited, the page's start-up call); `tests/e2e/audio-session-phone.spec.ts` (the page asks for playback at start-up before any tap; a transposed own file asks again after something set "ambient"; it fails without the fix).

### Checks on the next TestFlight build, silent switch on (about 5 minutes)

Bryan's item is [C18](../human-tasks.md#c18). With the switch on (orange showing), volume up, and nothing else playing:

1. **Metronome:** open it from Library and press Start without touching anything else first. Expected: clicks.
2. **Looper:** record a short layer, then Play. Expected: the loop plays back.
3. **Loop a Passage, My recording:** open one of your own files, press Play, then transpose it by one step. Expected: sound before and after the transpose.
4. **Tuner drone:** turn on the drone. Expected: the tone.
5. Repeat 1 to 4 with Bluetooth headphones connected, then disconnect them mid-sound: it keeps playing on the speaker.
6. If anything is silent: which step, whether Bluetooth was connected, whether a microphone had been used since the app opened, and the iOS version. Then flip the switch off and say whether the sound comes back.

## 1.0 (5): the Looper records its own click, and the loop bleeds into overdubs

Bryan (10 December): now that the Looper records properly, it records its own metronome, and earlier layers come back into overdubs through the speaker. His plan: "do one and three", with two (cancelling the loop out of the microphone) prepared separately as future work.

- **1. The click counts in, then stops while recording.** `templates/looper.html`: the count-in bar always clicks (when the click or the count-in is on); after it, while the microphone records a layer (the first one or an overdub), the click is silent and the beat lights carry on. When the loop just plays, the Click switch works as before. **Advanced › Click while recording** (off by default) keeps the click on throughout. A free loop that starts on the first note never had a click and still doesn't; a free loop that starts on the press counts in, then records without the click. Tempo and bars are unchanged: the count-in sets them.
- **3. Headphones tip.** When there's a loop to overdub on and the sound comes out of the speaker, the app's loop strip under the tool says "Use headphones for clean overdubs: the speaker's sound gets into the microphone." with **Got it**, which hides it for good on this device. In the app the route comes from the native session (`AudioSessionPlugin.describe()`, output port `Speaker` or `Receiver`); in a browser only Chromium names its output, so elsewhere there's no tip. It's the last line of the strip, under the tool, so nothing in the tool or the strip moves.
- **2. Cancelling the loop out of the microphone:** future work, on its own branch (see the handoff's open tasks).
- **Tests:** `tests/e2e/looper-bleed.spec.ts` (the click counts in, is silent while the first layer records and comes back while it plays; the setting keeps it; the tip on the speaker, not with headphones, and the tool and the strip don't move when it goes); `services/output-route.test.ts`.

### Checks on 1.0 (5), click and tip (about 2 minutes)

1. Looper Pedal, With a click: press Record. Expected: four clicks of count-in, then no click while you play (the beat lights keep going), then the click again while the loop plays. Play the loop back: no click recorded in it.
2. Advanced › I'm wearing headphones on (it replaced Click while recording, 10 December): the click carries on while recording.
3. On the speaker, after the first layer: the headphones tip under the tool. With headphones in (wired or AirPods): no tip. **Got it** hides it.

## 1.0 (5): the Looper plays after the first layer, and Overdub counts in

Bryan (10 December): "The second it finishes recording the baseline loop it immediately hops into overdub." He wants the loop to play after the first layer, an Overdub button that counts in with the metronome, and a way to say he wears headphones so the click keeps playing.

- **After the first layer, it plays.** Nothing overdubbed by itself: the big button became Overdub as the loop closed, so a press meant for the end of the loop started an overdub. A press within 0.7 s after a layer closes is now ignored.
- **Overdub counts in.** While the loop plays, the big button says Overdub (and "Count in, add a layer"). A press counts in one bar of the loop's beats (four even beats in a free loop), with clicks even when the click is off, then records from the top of the loop: "Overdub in 4, 3, 2, 1", then "Overdubbing". It records the passes set under Advanced (1 by default), or until pressed again. Pressing during the count-in cancels it. Count in one bar off: no clicks, it still starts at the top.
- **Advanced › I'm wearing headphones** replaces Click while recording. On, the click keeps playing while recording and overdubbing, and the loop strip's headphones tip goes away. Until it's chosen it follows the app's output route (on in the iPhone app with headphones in; off on the speaker and in browsers that don't say).
- **Tests:** `tests/e2e/looper-overdub.spec.ts`; `tests/e2e/looper-bleed.spec.ts` uses the new setting.

### Checks on 1.0 (5), Overdub (about 2 minutes)

1. Looper Pedal, 1 bar: Record. Expected: the count-in, the bar records, then it plays and keeps playing. Press nothing for a few passes: no overdub.
2. Press Overdub. Expected: "Overdub in 4… 1" with four clicks, recording starts at the top of the loop, "Overdubbing", then it plays with two layers.
3. Press Overdub, then again during the count-in. Expected: cancelled, the same layers, still playing.
4. On the speaker: Advanced › I'm wearing headphones is off, the click stops while overdubbing. With AirPods in: it's on, the click carries on, no tip.

## Every tool: the sound comes back after another app (lab.sound and lab.clock recovery)

Bryan (10 December, Chrome on iPhone, the live site): Record worked once; after another app it did nothing, with no sentence. The first fix (`claude/looper-background-fix-2`) made the Looper say "The sound didn't start…" after 4 seconds. He wants Record simply to work.

- **Cause (from the code; not reproduced on a phone).** The Looper's own fix above recovered the app's AudioContext, but the tool in its frame has its own (Tone's), for the click, notes, drones and `lab.clock`. After another app, WebKit can leave it suspended or "interrupted", with `resume()` never answering, and only a new context can play again.
- **Fix, in the SDK, so every tool gets it** (`packages/sdk/src/sound-recovery.ts`; `lab.clock` in `clock.ts`, `rebind`):
  - When the page comes back (`visibilitychange`, `pageshow`) the tool asks its context to resume. If it hasn't within a second, the next press (any `pointerdown`, `touchend`, `click` or key) makes a fresh context inside that press, which is when a phone lets one start; a context found "interrupted" is replaced at the press straight away.
  - Starting sound (a press, or `lab.clock.start`) on a context that played before and doesn't resume within a second also makes a fresh one.
  - `lab.sound` stays the same object for the tool: the volume, the effects buses, the loaded samples and any drones still sounding carry over to the fresh context. `lab.clock` moves to the fresh transport with its tempo, meter, swing and every `onBeat`/`every` callback; a clock that was playing starts again from the top.
  - Only when even a fresh context won't start (1.5 seconds more) does `lab.clock.start` fail, and the Looper shows its sentence; the next press tries again.
  - Before the tool's sound has ever run, nothing changes: the browser decides when it starts, as before.
- **Tests:** `packages/sdk/src/sound-recovery.test.ts`; `tests/e2e/looper-background.spec.ts` (Record after the old context stops answering, waited for or pressed straight away; a playing clock beats again after a press; the sentence when no context can start). These are Chromium with a stand-in for WebKit's paused context; **not checked on a phone.**

### Checks on 1.0 (5), any tool after another app (about 3 minutes)

1. Looper Pedal: record a loop, Clear, go to another app that plays sound (a video) for 10 seconds, come back, press Record. Expected: the count-in, then it records. No reload.
2. Metronome (or the Timing Trainer): Start, go to another app for 10 seconds, come back, tap anywhere in the tool. Expected: the click again.
3. Intonation Drone: start a drone, leave and come back, tap. Expected: the drone again.

## 1.0 (5): the Looper won't record after leaving the app

Bryan (10 December, 1.0 (4)): "After I came back from this chat and clicked record, it wouldn't start recording again. But it did work the first time. I think the bug may be when I leave the app."

- **Cause (from the code; not reproduced on a phone).** The Looper keeps one AudioContext on the app page. When the app goes to the background, WebKit stops it ("suspended", or Safari's own "interrupted") and iOS takes the microphone back, and nothing in the Looper started it again. Its recordings run on that context's clock, so the next Record waited for a moment that never came: no samples, no layer, and "Already recording" for any later press. `lab.mic` already recovered (`keepRunning` in `sandbox/input.ts`), which is why the tuner wasn't affected.
- **Fix:**
  - Before every Record, Play or Check input, and when the page is shown again, the Looper resumes its context. If it doesn't run within a second, it makes a new one and the loop carries on playing from its start.
  - Going to the background during a recording ends that layer, with "Recording stopped because Practice Lab went to the background. Press Record to record again."
  - A microphone that ends (its track's "ended" event) or sends nothing for 2.5 seconds ends the recording with "The microphone stopped sending sound… Press Record to try again", so Record is never stuck.
  - Native: `AudioSessionPlugin` makes the session active again when the app becomes active (`didBecomeActiveNotification`), besides after an interruption ends, a route change or a media services reset.
- **Checked:** in the Simulator (debug build), record a layer, go to the home screen, come back, Overdub: 2 layers. The Simulator may not stop audio the way a phone does, so the phone check below still matters. Looper unit tests: background and back (the context resumed, then an overdub records), a context that won't resume (a new one, the loop plays, the overdub records), the background during a recording, a microphone that ends and one that goes quiet, then Record again. The other microphone paths: `lab.mic` has `keepRunning`; calibration resumes its context at the start; takes open a new microphone for each take; the takes' playback gain context resumes before playing.

### Checks on 1.0 (5), leaving the app (about 2 minutes)

1. Looper Pedal: record a layer. Go to the home screen (or another app) for 10 seconds, come back. Expected: press Record (overdub), it records.
2. Same, but leave the app while a layer is recording. Expected: on return, the message says the recording stopped because the app went to the background; press Record and it records.
3. Same, with a phone call or Siri in between.

## 1.0 (5): the Looper's quiet recordings

Bryan (10 December), on 1.0 (4) and on his Mac with an SM57: the Looper "records and it picks up my voice extremely faintly, but in playback you basically can't hear it."

- **Cause: the level that comes in, not the Looper.** The Looper keeps every sample exactly as heard (its tests check this sample by sample), and plays layers back at volume 1. What comes in is quiet on purpose: automatic gain is off for every tool (`services/raw-mic.ts`, so pitch and timing hear the real level), and on the iPhone the app records in `.measurement` mode, which gives a lower input level than voice memos or calls. A dynamic microphone like the SM57 into an interface with little preamp gain is quieter still (-30 to -40 dBFS). With "All inputs" chosen on a two-input interface and the microphone in one of them, the two are averaged, which costs another 6 dB.
- **Not measured on a real microphone:** the Mac mini this session runs on has no microphone input, and the Simulator uses the Mac's. The level figures above are typical values, not Bryan's.
- **Fix, automatic:** each microphone layer gets one make-up gain (`services/makeup-gain.ts`), up to its loudest sample at -6 dBFS, by at most +30 dB. It is never turned down, and it is the same gain for the whole layer, so nothing is compressed or clipped. -6 rather than -3 leaves room: two layers at -6 can't add up past full scale, and a saved loop that would is brought down as a whole. The gain is decided when the layer's preview starts (nearly all of it is in) and applied to the rest as it arrives; if the last moment was louder, the layer comes down to -6 again, never below the level it was played at. MIDI layers and audio files are left alone.
- **Start on sound:** "Playing" used to mean a sample at 0.04 (-28 dBFS), which a faint microphone may never reach. It is now 6 times the quietest 10 ms after the press, between 0.01 (-40 dBFS) and 0.04.
- **Takes (Sing-Back and every tool's takes):** a take stores a make-up gain worked out the same way, and plays through a gain on the app page's audio context (an audio element stops at full volume). If that context can't run, the take plays as recorded. The saved file stays as recorded. Older takes play as before.
- **Not changed:** the iPhone's `.measurement` mode. `.default` would raise the level but adds Apple's input processing, which the pitch, onset and calibration tools are tuned without; with the make-up gain it isn't needed. If the Looper is still too quiet on 1.0 (5), the next step is the native input gain (`AVAudioSession.setInputGain`, where the route allows it). /audio (Beta features) records quiet takes too and isn't changed.
- **Tests:** `services/makeup-gain.test.ts` (the gain, the cap, no clipping, one gain for every sample); `sandbox/looper.test.ts` (a quiet layer comes up to -6 dBFS, near silence by +30 dB only, a loud layer untouched, a louder last moment brought back down, a faint start heard); `sandbox/takes.test.ts` (a quiet take's gain, older takes at 1); `tests/e2e/looper-level.spec.ts` (a -30 dBFS microphone in Chromium comes back at -6 dBFS).

### Checks on 1.0 (5) (about 3 minutes)

1. **Looper Pedal, quiet:** speak or play softly, about an arm's length from the phone. Record 2 bars. Expected: the loop plays back clearly, about as loud as the click, without distortion.
2. **Looper Pedal, loud:** play loudly and close. Expected: no crackle or distortion in the loop.
3. **Two layers:** overdub over the loud layer. Expected: no crackle where they overlap.
4. **Sing-Back:** sing softly, let the take finish, play it back. Expected: clearly audible.
5. On the Mac with the SM57: the same, with the interface's gain where it usually is.

## 1.0 (4): the Looper's "error about using the microphone"

Bryan (10 December): "I was not able to use loop pedal in the app … Got an error about using the microphone." Reproduced in the Simulator on main `61b157c0`, which is what 1.0 (3) was built from: Record showed **"Couldn't open the microphone: AudioSession category is not compatible with audio capture.."**

- **Cause: the 1.0 (3) fix below, so this is build 3, not 2.** When the last microphone closed, `services/audio-session.ts` set the app page's `navigator.audioSession.type` back to `"playback"`. On a page set to playback, WebKit refuses any new microphone outright. The Looper opens and closes the microphone to ask permission and to list inputs, so its Record (and every overdub) was the second open, and failed. Any other tool that opened the microphone a second time (the tuner after Stop mic, a take after listening, calibration after a stop) could fail the same way. 1.0 (2) never set the app page's type, so it didn't have this.
- **Fix:** the getUserMedia wrapper sets `play-and-record` synchronously, just before every open that asks for audio (so the tap still counts). If the open fails and nothing else is listening, it goes back to playback. If WebKit still says the category is wrong, it sets it again and tries once more.
- **Messages:** every microphone path now uses one set of sentences (`services/mic-access.ts`): the Looper, takes, the record-input picker, `lab.mic`, /audio and live lessons. Each says what happened and what to do, in the app without "browser" or "address bar". Before, the Looper, takes and /audio printed "Couldn't open the microphone: " plus WebKit's own words. A busy or missing input no longer blocks takes for 10 seconds (only a refusal does). The Looper template's input text no longer says "the browser picks".
- **Checked in the Simulator (iPhone 18 Pro, debug build of this branch):** Looper: Record, the first layer loops, an overdub makes 2 layers, Check input shows a level. The tuner popup: Start listening, Stop mic, Start again, it shows the note. Sing-Back: the live mic and a take together. No microphone errors in the app log.
- **Tests:** `tests/e2e/mic-errors-phone.spec.ts`, 23 Playwright tests at 375 px: `lab.mic`, the Looper and takes, each against NotAllowedError, NotFoundError, NotReadableError, AbortError, OverconstrainedError, WebKit's session refusal and an unknown error. Two more play WebKit's playback rule: the Looper records then overdubs, and a tool's microphone opens, stops and opens again with a take. Both fail without the fix. vitest: the wrapper (`services/audio-session.test.ts`), every kind and message (`services/mic-access.test.ts`), takes and the Looper.

### Every path that opens a microphone or camera

| Path                                          | Opens with                                                                    | On an iPhone                                    | Errors                                                |
| --------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------- |
| `lab.mic` (tools), `sandbox/input.ts`         | raw audio, no device                                                          | Simulator: Gap Click Ramp, tuner                | `micProblem`                                          |
| Looper, `sandbox/looper.ts`                   | raw audio, saved device (`exact`), `channelCount` ideal 2                     | Simulator: record, overdub, Check input         | `micProblem`, plus "use MIDI or an audio file"        |
| Takes, `sandbox/takes.ts` + `record-input.ts` | the same as the Looper                                                        | Simulator: Sing-Back                            | `micProblem`; only a refusal pauses retries           |
| Record-input picker                           | the same                                                                      | not run (needs an interface)                    | the chosen input "isn't connected", else `micProblem` |
| Calibration                                   | the tool's open microphone, else its own                                      | Simulator (1.0 (3) checks)                      | Details screen                                        |
| Tuner popup                                   | `lab.mic`                                                                     | Simulator: start, stop, start                   | `micProblem`                                          |
| /audio                                        | raw audio                                                                     | not run (Beta features)                         | `micProblem`                                          |
| Live lessons, `live/useCall.ts`               | ideal 48 kHz stereo or voice, camera ideal 720p, saved devices with fallbacks | not run (Beta features)                         | `mediaProblem`, which now uses the same kinds         |
| Video pickers (Take Video)                    | the system camera, not getUserMedia                                           | covered by `NSCameraUsageDescription` (1.0 (3)) | iOS's own                                             |

Every constraint is `ideal` except a saved device, which is `exact`: if it's gone (an unplugged interface, or iOS gave it a new id) the message says to choose another input. No path fixes a context sample rate before the microphone opens.

### More checks on 1.0 (4) (about 5 minutes)

1. **Looper Pedal:** Record, play something for the 2 bars, let it loop. Press Overdub and play again: 2 layers. Open settings (sliders) › Check input: the bar moves. Expected: no error at any point.
2. **Takes recorder (Sing-Back):** Start, sing the note, let the take finish; tap Stop mic, then Start again. Expected: the take plays back, no error.
3. **Tuner popup:** open it over a tool, Start listening, Stop mic, Start listening again: the note shows each time.
4. If any of these shows an error, screenshot it: the sentence now says what kind of failure it was.

## What was wrong (1.0 (2))

On an iPhone, the app page and the tool's frame share **one audio session**.

- The tool's SDK set it to `"playback"` on **every tap**, so the metronome plays even with the silent switch on.
- "Playback" also turns the microphone off. So while the app page was listening for the tool, each tap in the tool deafened it: calibration heard 2 of 8 clicks.
- Nothing resumed the tool's sound after the microphone opened. iOS pauses (interrupts) audio contexts when it switches the session for recording, and only a new tap started them again, so the count-in never played.
- Calibration made its own click context. When the tool asked for calibration, that context was created with no tap on the app page, so on an iPhone it may never have started: no clicks to hear.

## What changed

| Where                                                             | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/services/audio-session.ts` (new)                    | Counts every microphone the app page opens: getUserMedia is wrapped once at start-up, so it covers tools, calibration, the tuner popup, the looper, takes, /audio and live lessons. While any is open, it sets the page to `play-and-record` and tells the native app and the tools; when the last one closes, it goes back to `playback`.                                                                                                                                 |
| `packages/sdk/src/audio-session.ts` (new), `sound.ts`, `index.ts` | A tap sets `play-and-record` while the app says a microphone is open (the new `capture` input event) or the tool's own `lab.mic` listens. Otherwise it sets `playback`. Whenever that changes, and whenever iOS interrupts or suspends the tool's context, the context is resumed: at once, after 250 ms and after 1 s. This only happens after the first tap.                                                                                                             |
| `packages/protocol/src/messages.ts`, `sandbox/controller.ts`      | New input event `{ kind: "capture", on }` from the app to the tool. It is also sent when a tool starts while a microphone is already open. Older sandboxes ignore it.                                                                                                                                                                                                                                                                                                      |
| `AudioSessionPlugin.swift` (new), `native/audio-session.ts`       | Native AVAudioSession, set at launch to `.playback` + `.mixWithOthers` (plays through the silent switch, and Music keeps playing). While a microphone is open it is `.playAndRecord`, mode `.measurement` (no voice processing), `.defaultToSpeaker`, `.allowBluetoothA2DP`, `.mixWithOthers`. The setting is restored after a call, a headphone change or a media services reset, but never in answer to a category change, so the app and the web view don't take turns. |
| `sandbox/calibration.ts`, `input.ts`                              | Calibration reuses the tool's open microphone when it's listening for attacks, so there is no second capture. It plays its clicks on the microphone's own running context (no new context, same clock), and the clicks are louder and longer: a square wave plus a triangle, full level, 90 ms.                                                                                                                                                                            |
| `sandbox/MicTiming.tsx`                                           | A failed measurement has a **Details** button. It shows the page's session type, the native category, mode, options, route and sample rate, the context state and sample rate, the microphone's applied settings (echo cancellation, auto gain, noise suppression) and how many attacks were heard. Screenshot it.                                                                                                                                                         |
| `audio/AudioPracticePage.tsx`                                     | The /audio count-in context is created inside the tap and resumed after the microphone opens (before, it was silent on an iPhone).                                                                                                                                                                                                                                                                                                                                         |

Tests:

- vitest:
  - `packages/sdk/src/audio-session.test.ts`
  - `templates/mic-audio-session.test.ts`: every one of the 15 tools, with a fake session that interrupts the context, plus a check that any new listening template must be added
  - `apps/web/src/services/audio-session.test.ts`
  - `apps/web/src/native/audio-session.test.ts`
  - `apps/web/src/sandbox/calibration.test.ts`
  - `apps/mobile/ios-project.test.ts`
- Playwright: `tests/e2e/audio-session-phone.spec.ts`, with a mocked `navigator.audioSession` in both frames.

**Checked in the Simulator:** Gap Click Ramp in mic mode counts in, clicks and listens. A failed calibration's Details show `pageSession: play-and-record`, `microphonesOpen: 1`, category PlayAndRecord, mode Measurement, output Speaker. The first build showed `microphonesOpen: 0`, because the iPhone's WebKit ignores a getUserMedia assigned on `navigator.mediaDevices`; the wrapper now goes on the prototype. If Bryan's Details ever show `microphonesOpen: 0` while a tool is listening, that wrapper has failed again.

**Not verified on a real iPhone.** The Simulator uses the Mac's microphone and speakers, and it has no silent switch. Whether WebKit respects the native category while it captures is exactly what the Details screen will show.

## Checks on 1.0 (3) (about 20 minutes)

Before you start:

- Volume about two-thirds up.
- No headphones unless a step says so.
- A quiet room.

If something fails, open **Details** (on a failed calibration) and screenshot it, or note the tool and the step.

### A. Calibration first (it shows whether the fix took)

1. Open the **Timing Trainer** (Gap Click Ramp until 11 December; Silent bars) and choose "Clap or play (microphone)". Allow the microphone if asked.
2. Calibrate. Expected: 8 loud clicks, then "Measured: N ms". N is usually 0–150.
3. If it fails, tap **Details** and screenshot it. The lines to look at:
   - `category` should be `PlayAndRecord`;
   - `mode` should be `Measurement`;
   - `outputs` should be `Speaker`;
   - `track echoCancellation` should be `false`;
   - `attacks` should be about 8.
4. Turn the **silent switch on** and calibrate again. Expected: still clicks, still measured.

### B. Timing Trainer's Silent bars (Gap Click Ramp), the reported tool

1. Microphone mode, then Start. Expected: a count-in you can hear, then clicks.
2. Clap along. Expected: the claps are scored, and the clicks keep going while you tap the screen.
3. Stop, then Start again. Expected: the count-in again.
4. Silent switch on, then Start. Expected: still audible.
5. Wired or Bluetooth headphones, then Start. Expected: the clicks come through the headphones and claps are still heard (through the phone's microphone or the headset's). Calibration through headphones is expected to fail: the microphone can't hear them.
6. Lock the phone while it plays, then unlock. Expected: it plays again after one tap.

### C. The other 14 tools (~1 minute each)

For each tool: allow the microphone, Start, and check that you hear its sound and that it hears you. Then tap a few things while it listens and check that it still hears you. Then Stop.

| Tool                                                     | You should hear                               | It should hear                           |
| -------------------------------------------------------- | --------------------------------------------- | ---------------------------------------- |
| Rhythm Reading                                           | count-in, clicks, drums                       | claps or taps                            |
| Polyrhythm Trainer                                       | both pulse voices                             | claps                                    |
| Trade Fours                                              | the band                                      | your four bars                           |
| Play It as Written                                       | count-in, clicks                              | the passage played                       |
| Sight-Reading Placement Test                             | count-in                                      | the notes played                         |
| Intonation Drone                                         | the drone                                     | a sustained note (the cents meter moves) |
| Vibrato and Range Coach                                  | the reference note or drone                   | your voice or instrument                 |
| Vocal Warm-Ups                                           | exercises and chords                          | your voice                               |
| Sing-Back                                                | the target melody, then your take played back | your singing                             |
| Looper Pedal                                             | the click, then your loop playing back        | the loop recording (not silent)          |
| Chord-Change Minute                                      | the wood click                                | the strums counted                       |
| Chromatic Tuner, and the tuner popup over a playing tool | the reference tone                            | the note, with a steady needle           |
| Fretboard Shapes, Find notes                             | the note hints                                | the notes played                         |
| Note Reader                                              | key sounds                                    | the notes played                         |

Also:

- With the **silent switch on**, run one sounding tool (Intonation Drone). It should still sound.
- With **Music or a podcast playing**, open a tool. Music should keep playing under it (mixing), and the tool should still work.

### D. If a tool fails

Note:

- the tool and the step;
- the silent switch position;
- speaker, wired headphones or Bluetooth.

If you can, also capture the Safari Web Inspector console (Mac Safari › Develop › your iPhone › Practice Lab), with the microphone open.
