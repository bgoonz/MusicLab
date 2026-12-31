# iPhone: tools that play sound while the microphone listens (10 December 2026)

Bryan on TestFlight 1.0 (2):
- In Gap Click Ramp, after choosing "Clap or play (microphone)", there was no count-in and no sound from the app.
- Calibration said "heard 2 of 8 clicks".

**Fixed on branch `claude/app-final-review-9f4a59` (10 December):** see [iphone-mic-audio-checklist.md](../../plans/phone-apps/iphone-mic-audio-checklist.md) for the changes and the device checks for 1.0 (3).

This is a read-only audit of the code. **Nothing was run on a device**, so the severities are guesses. The fixes go to the final app review chat (`claude/app-final-review`).

## Likely causes (host and SDK)

1. **The app never configures the iPhone's audio session natively.** `CapacitorView.swift` only grants the microphone. Nothing sets play-and-record, routing to the speaker, Bluetooth, or what happens with the silent switch.
2. **The SDK forces `navigator.audioSession.type = "playback"` on every tap** (`packages/sdk/src/sound.ts` `unlock()`, called on pointer and key events in `packages/sdk/src/index.ts`). It runs inside the tool frame, while the app page is capturing from the microphone. "Playback" doesn't allow capture, so the two frames keep switching one audio session back and forth. **This is the strongest suspect.** It should be `"play-and-record"` while the microphone is open (or `"auto"`), and `"playback"` otherwise.
3. **Nothing resumes an audio context after the microphone opens.** Tone's context only resumes on a tap. When the microphone starts after an `await` or a message to the app page, the count-in plays into a context that iOS may have interrupted, or whose sample rate changed (iOS switches between 48, 44.1 and 24 kHz when capture starts). Nothing listens for `statechange` or the `interrupted` state anywhere.
4. **Too many audio contexts.** Each microphone tool runs two: the tool's Tone context and the app's `InputBroker` context (`apps/web/src/sandbox/input.ts`). Calibration adds two more (`apps/web/src/sandbox/calibration.ts`: a second `InputBroker` and a click context, both resumed without a tap). The looper and the tuner popup add their own. Stopping any of them flips the session again.
5. **Other app-side paths:**
   - `/audio` creates an `AudioContext` after getUserMedia and never resumes it, so its count-in is silent.
   - Takes play their recordings with `audio.play()` outside a tap.
   - The looper's "Ask permission" opens and closes the microphone at once.
6. **Echo cancellation:** it's requested off (`raw-mic.ts`), but whether iOS honours that is unverified. Check `track.getSettings()` on a device.

## Tools affected (15 of 49)

The 34 tools that don't use the microphone are unaffected.

| Tool | Plays | Severity (guess) |
|---|---|---|
| Gap Click Ramp | clicks, count-in | blocks (reported) |
| Rhythm Reading | clicks, drums, count-in, calibration | blocks |
| Polyrhythm Trainer | pulse voices | blocks |
| Trade Fours | band backing | blocks |
| Play It as Written | count-in, clicks, passage playback | blocks |
| Sight-Reading Placement Test | count-in | blocks |
| Intonation Drone | drone | blocks |
| Vibrato and Range Coach | reference note, drone | blocks or degrades |
| Vocal Warm-Ups | exercises, chords, drone | blocks |
| Sing-Back | target melody, take playback | blocks |
| Looper Pedal | click, loops, monitoring | blocks |
| Chord-Change Minute | wood click | degrades |
| Chromatic Tuner (and the tuner popup) | reference tone | degrades |
| Fretboard Finder | note hints | degrades |
| Note Reader | keyboard sounds | degrades (minor) |
| Wait-Mode Play-Along (listens by default since 10 December, later) | the other hand, Hear it, count-in | blocks |

The tuner popup (`tuner-offer.ts`) opens a second microphone over any tool that is playing. That is a risk for the drone, the looper and the backing tracks.

## What a fix needs

- Set the audio session explicitly:
  - in the SDK: `"play-and-record"` while any microphone is open, from an app-to-tool message, and `"playback"` otherwise;
  - natively: `.playAndRecord`, mode `.measurement`, with `.defaultToSpeaker`, `.allowBluetoothA2DP` and `.mixWithOthers`.
- After the microphone starts or stops, resume every live audio context, and handle `statechange` and `interrupted`.
- Use fewer contexts: share one app-side `InputBroker` per page, and keep calibration on it.
- Tests:
  - vitest: the SDK switches the session type on mic start and stop, and contexts resume;
  - Playwright: a mocked `audioSession` and `AudioContext.state` across mic start and stop.
- Then check on a device, for each tool above, with the silent switch on and off, speaker, headphones and Bluetooth.
