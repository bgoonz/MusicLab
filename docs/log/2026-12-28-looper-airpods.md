# Looper with AirPods: the overdub's microphone and the count-in (28 December)

Bryan, TestFlight 1.0.2 (43), AirPods in: the first recording uses the iPhone's microphone, the overdub the
AirPods'; and the count-in's numbers still start before the heard clicks. Branch
`claude/looper-airpods-mic-countin-10cf04`. **With AirPods it works, says Bryan** (29 December, [C30](../test-later.md#c30) step 1).

WebKit was read on `main` and the `safari-7624`, `7625` and `7626` branches; the Simulator's iOS 27.2 is 625.

## Earlier attempts

| Attempt | Assumed | Tested | Why it didn't hold | Why tests or the Simulator couldn't show it |
|---|---|---|---|---|
| `f0d1f517`, 16 Dec: iOS's interruption for our own mic switch | The switch of audio session was the trouble | Unit tests of the 2 s rule | Did its job (the false stop), and left the count-in as it was | No interruption is sent for it there |
| `392c0d95`, 18 Dec: numbers wait for `inputTime()` | The delay it subtracts is right; Safari reports none, so iOS's figure is used | Browser test with a delay handed to `inputTime()` | WebKit reports a figure above 0, so iOS's was never used; the figure can be tiny or old | The test supplies the right delay. The Simulator says 0.08 ms and has no headphones |
| `392c0d95`, 18 Dec: phone's microphone by id if the headset's is listed first | The list's first entry is what "the default" will open | Unit tests, one of which required "iPhone first, headset second: use the default" | Right for take 1. Take 1 makes the iPhone's the input in use, so (inferred) it is listed first for take 2, which opened with no id | The test held the fault as a rule. The Simulator's microphones are mocks that lose WebKit's "default" mark |
| `392c0d95`/`97cf69cf`, 18 Dec: Swift prefers the built-in microphone | The app's audio session is the one WebKit records with | A text check of the Swift file | WebKit records in its GPU process with its own session; the app's never reaches it | Nothing compared the two sessions |
| `ebbf92e2`/`74593ed6`, 21 Dec: clicks and numbers on one clock | The clock stands still when the sound does, for both | Every context suspended 1.2 s | Fixes a full pause only. A wrong delay, or sound held up behind a clock that runs on, still leads | The test's stall is a suspended context, the one kind that shows on the clock |

## The microphone: causes weighed

- **In: an open with no device id lets iOS choose.** WebKit marks such a capture "default"
  (`RealtimeMediaSourceCenter::getUserMediaDevices`) and clears the preferred input
  (`CoreAudioCaptureUnit::captureDeviceChanged`; deliberate,
  [commit 8bc8b76f63](https://github.com/WebKit/WebKit/commit/8bc8b76f63), bug 284617). Its category always
  allows hands-free. Read in the source; that iOS then takes the AirPods, and that the list turns round after
  take 1, is inferred and matches what Bryan heard.
- **In (why nothing caught it): the Swift side steers another session.** Shown in the Simulator: the page's
  category changed in `com.apple.WebKit.GPU` while the app's stayed Playback.
- **In: the track's name right after opening** can still be the old microphone's; WebKit renames it later.
- **In, first use only:** the permission prompt opened the default, which can put AirPods in call mode.
- **Unlikely:** echo cancelling (off by default), a chosen AirPods input (would affect take 1), the exact open
  failing and falling back (the report would show "headphones").
- **Open:** whether iOS always obeys a request by id. Take 1 says it does.

## The count-in: causes weighed

- **In: WebKit's figure beat iOS's whenever above 0.** The page holds a copy of `outputLatency`, sent again
  when the session's active state changes, not when the route does (`RemoteAudioSessionProxy`).
- **In: the microphone opened after the count-in had begun** (first layer with a tempo; overdub on a stopped
  loop), so iOS changed the audio under the clicks.
- **In: the app's sound check timed whichever microphone was the default.** With AirPods that can be call mode,
  and a stored measurement beats every other figure. Whether Bryan's phone holds one isn't known.
- **Possible, not fixable from here:** iOS's own Bluetooth figure is low; or WebKit's playback buffer fell
  behind (each underrun adds delay that no figure shows, `RemoteAudioDestination::render`). The report's
  figures plus Bryan's ears tell these apart.
- **Out:** numbers on separate timers (since 21 Dec), Tone's 0.1 s look-ahead (`inputTime()` leaves it out),
  `getOutputTimestamp` (render time, used only to match the two pages' clocks).

## What changed

- `services/phone-mic.ts`: with a headset listed anywhere, always ask by id; look again after the first
  permission; renamed headphones known by the output's name. Used by the Looper, its permission prompt and the
  tools' listener (`sandbox/input.ts`), so the sound check too.
- SDK `outputDelay()` (`input/calibration.ts`): on Bluetooth the later of the browser's and iOS's figures, and
  160 ms (an estimate) when neither is believable (under 60 ms). A figure left over from Bluetooth is dropped
  on a speaker. The numbers and the layers' placing use the same rule; a measurement still wins.
- Sound checks of Bluetooth headphones made in the iPhone app before this are ignored, and asked for again.
- Template (v14 since main was merged, 29 December): the press opens the microphone (`lab.looper.monitor`), waits for a steady clock, then counts
  in; the app's recorder takes that microphone over. The count-in starts a little later ("Get ready").
- **Looper sound report**, Settings › Timing measurements: `services/looper-report.ts`. No sound, no names.
- Messages: one new looper action, `counted`; an older app refuses it and the SDK drops the refusal.

## 29 December: the numbers ahead of the beat lights

In a test recording on a Mac whose audio ran at about 0.58 of its speed, an overdub's 4-3-2-1 ran up to about half a
second ahead of the beat lights. The numbers and the count-in's clicks go by the loop's next top (`armOverdub`), each
shown when the audio clock reaches it; the lights went by the click's beats, set when Play started. The two are lined up
once through wall time (`lab.looper.play` and `nextLoopStart`), so audio that runs slow or pauses while Play is answered
leaves them apart until the loop is stopped. In a model, a 0.3 s pause then gives 0.3 s.

- Fixed: the count-in's lights come with its numbers and clicks (`countsItself`). `templates/looper.test.ts` holds
  the three together on a clock at 0.58 and through stalls.
- Not what Bryan heard: his numbers led the clicks, and those two shared one time already.
- Whether this is all of the half second isn't known: the recording doesn't show the audio clock.
- Left: after the count-in the click itself still goes by its own times, so after such a pause it stays apart from
  the loop until the loop is stopped.
