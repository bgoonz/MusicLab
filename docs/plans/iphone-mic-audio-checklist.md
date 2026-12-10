# iPhone microphone and sound: the fix and the checks for 1.0 (3) (10 December 2026)

On TestFlight 1.0 (2), Bryan found two problems:

- Calibration said "The microphone didn't hear the clicks… (Heard 2 of 8 clicks clearly.)"
- Gap Click Ramp in microphone mode played no count-in and no sound.

The audit is in [ios-mic-audio-inventory-2026-12-10.md](../investigations/ios-mic-audio-inventory-2026-12-10.md). This page covers what changed on branch `claude/app-final-review-9f4a59` and what to check on the phone.

## What was wrong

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

1. Open **Gap Click Ramp** and choose "Clap or play (microphone)". Allow the microphone if asked.
2. Calibrate. Expected: 8 loud clicks, then "Measured: N ms". N is usually 0–150.
3. If it fails, tap **Details** and screenshot it. The lines to look at:
   - `category` should be `PlayAndRecord`;
   - `mode` should be `Measurement`;
   - `outputs` should be `Speaker`;
   - `track echoCancellation` should be `false`;
   - `attacks` should be about 8.
4. Turn the **silent switch on** and calibrate again. Expected: still clicks, still measured.

### B. Gap Click Ramp, the reported tool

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
| Fretboard Finder                                         | the note hints                                | the notes played                         |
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
