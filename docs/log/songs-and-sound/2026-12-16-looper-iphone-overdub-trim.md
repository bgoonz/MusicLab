# Looper on the iPhone: Overdub's false interruption and the Free loop's end trim (16 December)

Bryan tested TestFlight 1.0.1 (37) ([C20](../../human-tasks.md#c20)). Branch `claude/nice-chaum-292510`, merged
as `e714c692`; app deployed at `bb008d10` (rollback row first), golden path 21/21.

**Overdub stopped "because the phone needed the sound".** Opening the microphone switches the iPhone's audio
session to play-and-record; iOS answers with its own "interruption began", which the page took for a call
(AudioSessionPlugin.swift → native/audio-session.ts → `stopsTheTool` → ToolFrame). The Looper's own code
already noted that a mic opening interrupts the sound on an iPhone (`#resumeSoon`). Now
`services/audio-session.ts` notes when the page asks for, opens or closes a microphone
(`ownSessionChangeAt()`), and `stopsTheTool` ignores a "began" within 2 s of that (`OWN_CHANGE_MS`). Calls,
Siri and alarms at any other time still stop the tool. Web only: no Swift, protocol or Worker change, so
1.0 (29) and 1.0.1 (37) are unaffected; the app gets it in its next build.

**The quiet at the end of a take.** Bryan's words: the 5 s stop trims, a press after 3 s doesn't. Reproduced
headless in Chromium and WebKit: Free closed by a press after 1.5 s of quiet trims (2.28 s for 2.0 s played)
on a clean desktop mic, so the cause is on the phone. The pedal ends on `pointerdown`, and the phone's mic
hears the finger land; that thump, in the take's last tenth of a second, made `#playedFrames` keep the loop
to the press. A faint knock in a very quiet room did the same. The end is now judged again without the last
0.25 s when 0.3 s of quiet came before it, and nothing 40 dB under the loudest moment counts as playing
there. A note begun after a rest and held to the press is kept. Unit tests reproduce both failures first.
With a click and By sound with "Round to whole bars" keep whole bars by design (A3): unchanged.

**Checks:** `npm run checks` on the branch and on merged main (3,143 unit, 302 Worker); the `looper*` e2e
specs 41/41 on spare ports 5773/5774 (new: `looper-trim-end.spec.ts`, also passed in WebKit under a
Safari device). **Not checked:** a real phone. Details: [looper-flow.md](../../features/tools/looper-flow.md#testflight-101-37-fixes-16-december-branch-claudenice-chaum-292510).
