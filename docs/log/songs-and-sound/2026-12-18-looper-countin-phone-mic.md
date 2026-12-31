# Looper: count-in on the heard click, the phone's microphone with headphones (18 December)

Bryan tested TestFlight 1.0.2 and asked for two Looper fixes. Branch `claude/looper-countin-mic-bd8ae1`
(Claude Opus 5.5). Details: [looper-flow.md](../../features/tools/looper-flow.md#testflight-102-fixes-18-december-branch-claudelooper-countin-mic-bd8ae1).

**Count-in out of step.** "The countin on the screen starts first and then the countin with the metronome
starts a bit later." Overdub on a playing loop ("Count in, add a layer") changed its numbers on timers
measured from `lab.clock.now()`, which runs 0.1 s ahead of the audio, with nothing for the output's delay.
Now they wait for `lab.clock.inputTime()` (what is heard, after the measured or reported output delay).
A new case in `looper-overdub.spec.ts` makes up 0.25 s of delay: the old code showed "4" 0.37 s before its
click; now each number changes within 0.12 s after. Template version 11, so saved copies are offered it.

**Recording with headphones in.** With no input chosen and a headphone's microphone as the default
(AirPods, a wired headset), the Looper opens the built-in microphone by its device id
(`services/phone-mic.ts`), reopening once when the names only appear after the first open. The layer's
delay adds the headphones' output delay (Measure's result, else iOS's figure for the route in the app) less
what the browser reports and the speaker's part already in the microphone measurement
(`headphoneDelay`, `services/output-device.ts`). Natively, `AudioSessionPlugin.swift` makes the built-in
microphone the preferred input whenever the route records from Bluetooth hands-free (WebKit's own
play-and-record category can allow it; it also drags AirPods' playback to call quality).

**What reaches whom.** The website gets all the web parts on the app deploy. The iPhone app bundles the
templates and the app's code, so both fixes, and the Swift change, reach phones only in the next TestFlight
build. No protocol, SDK or sandbox change, so 1.0 (29) and later builds keep working with the live sandbox.

**Checks.** `npm run checks` on the branch and on the merge with main (2b53f8cd); the Looper and microphone
e2e specs 86/86; the full Playwright suite on 2b53f8cd 1103 passed, 4 failed under load and passed alone
(ear-review:64, merge-transcribe-helper:128, settings:20, listening-latency wired). Merged into main at
2b53f8cd. Deployed in the orchestrator's combined release (sandbox, Worker, app) from main's tip.

**Limits.** On the website Safari can't say which output is in use, so AirPods' delay is allowed for only
after Measure with them. Where no input name says which is built in (Android, some Firefox setups) the
default input stays. Nothing was checked on a real phone.

**Swift check without a build:** the DerivedData module maps point at build worktrees that are gone; module
maps written to the scratchpad with `umbrella` at
`node_modules/.pnpm/@capacitor+ios@9.1.1_*/node_modules/@capacitor/ios/Sources/<CapacitorObjC|CapacitorObjCShims|Cordova>/include`
make the [phones gotcha's](../../gotchas/phones.md) `swiftc -typecheck` work again (it caught a planted typo).

**Live** 18 Dec 19:56 UTC in the orchestrator's combined release `e6d658d6` (sandbox, Worker, app); golden path 21/21.
