# Looper Pedal: the flow, state by state

Bryan asked for this flow on 10 December, after testing iPhone 1.0 (7):

> After recording my first loop everything should pause and I should be able to click play to hear it.
> The circle that normally says record should now say Overdub but it should not be active. When I
> click that it should play the normal track and let me play over it. If I go over the length of the
> original recording it should stop the overdub but now play my two tracks. I should not be able to
> add another track without pressing overdub again.

Code:
- The template is `templates/looper.html` (the pedal, count-ins, click and display).
- The app's audio is in `apps/web/src/sandbox/looper/looper.ts` (`LooperHost`).
- The requests are in `packages/protocol/src/media/looper.ts` and the SDK in `packages/sdk/src/recordings/looper.ts`.

Tests:
- `apps/web/src/sandbox/looper/looper.test.ts` (host).
- `tests/e2e/tools/looper/looper-overdub.spec.ts` (every transition below, headless, muted, with Chromium's fake mic).
- `tests/e2e/tools/rhythm/clock-start-webkit.spec.ts` (WebKit: the loop is silent in the count-in and heard while
  overdubbing).
- `apps/web/src/sandbox/looper/looper-dsp.test.ts` (trim), `looper-bleed.test.ts` (the loop taken out of overdubs,
  with measurements, and the louder loop) and
  `tests/e2e/tools/looper/looper-round2.spec.ts` (the ring, By sound, the speaker options).
- `tests/e2e/tools/looper/looper-seam.spec.ts` (no silence at the seam of a loop played straight through) and
  `tests/e2e/tools/looper/looper-messages.spec.ts` (the line under the pedal after a silent take).

## The flow

1. **Record** (the big circle, filled when the loop is empty):
   - With a click, a bar of count-in (if Count in is on) leads into the loop's length in bars.
   - On a Free loop, Record starts it and a press closes it. **Free: starts when I play** starts on your
     first note and also closes by itself after 3 seconds of quiet (5 until 18 December; [round 3](#round-3-10-december-branch-claudelooper-echo-after-10-9)).
   - **When the loop closes, everything stops:** no playback, no click, no overdub. The tool sends
     `playAfter: false`.
2. **Stopped, with a loop:**
   - The circle reads **Overdub** in its "ready" look: not lit, not red.
   - **Play** plays the loop from the top, with the click if the Click switch is on.
3. **Overdub** (from Stopped, Paused or Playing):
   - It counts in a bar with the **click alone**. The loop is silent during the count-in.
   - The loop then plays **from its top** while the new layer records **one pass**. Overdub length
     under Advanced can set 2, 4 or "until I press again".
   - On a stopped loop with a tempo, lab.clock counts in. The loop starts on the clock's first downbeat.
   - On a playing loop, the overdub starts at the next top that leaves room for the count-in. The loop
     fades out on the count-in's first beat (`quietFrom`) and back in at the top.
   - During the overdub, the click plays only if you said you wear headphones.
4. **At the end of the pass:**
   - The layer stops recording by itself.
   - Every layer plays on and the click stops.
   - The circle goes back to its ready **Overdub** look.
   - Nothing else records until Overdub is pressed again. A press within 0.7 s of a layer closing is
     taken as meant for that layer and ignored.
5. **Pause** (the Play button while playing) stops the loop where it is. Play carries on from the
   start of the bar it paused in, so the click and the loop share their downbeats. A loop with no tempo
   carries on exactly where it was. **Stop** goes back to the top.

6. **Coming back:** the loop is kept on the device after every layer (`services/recordings/kept-loops.ts`, one per
   person), so after leaving, a reload or Reset it is there again, **Stopped** at its top. Clear takes it away for
   good. Undone layers don't come back. Leaving while a layer records asks first, and so does a loop the device has no
   room for. Any other tool's loop (a copy of the Looper, an AI-built one) isn't kept: the app asks before it is lost,
   and Reset puts it among the takes.

## State × control

| State | Big circle | Play / Pause | Stop | Undo | Mute a layer | Click switch | Leave the app |
|---|---|---|---|---|---|---|---|
| **Empty** ("Ready to record") | Record (filled) | hidden | hidden | hidden | n/a | on/off for the first loop | nothing to lose |
| **Count-in, first layer** ("Get ready…") | Cancel: back to Empty | hidden | cancels: Empty | cancels: Empty | n/a | can't change | the app drops the layer |
| **Listening** (Free, on first note) | Cancel | hidden | cancels | cancels | n/a | disabled (no tempo) | the app drops the layer |
| **Recording the first layer** | Stop early / Finish loop: keeps it, Stopped | disabled | keeps it, Stopped | throws it away: Empty | n/a | silent while recording without headphones | the app drops the layer and says why |
| **Stopped** (a loop, at its top) | Overdub (ready look): overdub count-in | Play: Playing | disabled | removes the last layer (Redo brings it back) | yes | on/off for the next Play | nothing playing |
| **Paused** | Overdub: count-in, records from the top | Play: carries on from the bar | back to the top: Stopped | removes the last layer | yes | on/off | nothing playing |
| **Playing** | Overdub (ready look): count-in to the next top | Pause: Paused | Stopped | removes the last layer | yes | on/off now; after an overdub it rests, and pressing it brings it back | iOS pauses the sound and it resumes on return |
| **Overdub count-in** ("Overdub in 4…1") | Cancel: as it was (a stopped loop stays stopped) | disabled | cancels and stops | cancels the overdub, never a recorded layer | yes | can't change | the app drops the overdub |
| **Overdubbing** | Finish overdub: keeps it, plays on | disabled | keeps the layer, Stopped | throws the overdub away, plays on | yes: the loop is heard as mixed | plays only with headphones | the app drops the overdub and says why |

The other controls:
- **Redo** puts back a layer Undo took away, whenever nothing is recording.
- **Clear** empties everything (Empty).
- **Half speed and Reverse** apply while not recording. The app refuses an overdub at half speed or in
  reverse, with a sentence. Pause after either carries on from the top.
- **The headphones setting** changes the click while recording, at any time. It is saved.
- **A MIDI keyboard** follows the same flow (its notes render into the layer). The app keeps a MIDI
  recording going when you leave it; only a microphone is taken away.
- **Audio file** is a different pedal. Each press adds a chosen file as a layer, and the first file
  sets the loop and plays.
- **A loop whose next top is more than 25 seconds away:** the overdub counts in now and starts on the loop's
  next bar line instead. The hint says it starts partway through.

## Audit, 10 December (branch `claude/looper-flow`)

Mismatches with the wanted flow, now fixed:
1. **The loop played straight after the first layer closed.** The app previewed it and started playing
   before the layer had finished. Now the tool sends `playAfter: false` and the loop stops.
2. **The circle looked active after the first layer:** a green face while playing, grey while stopped.
   Now it has a "ready" look with the accent ring and a faint face.
3. **Overdub on a stopped loop started the loop and the click first.** It then counted in at the next
   top, so you heard up to a pass plus a bar of loop and click before recording. Now it is a bar of
   click alone, then the loop from its top.
4. **The click came back after an overdub.** Now it rests until Play, or until the Click switch is
   pressed. The switch shows it as off while it rests.
5. **There was no Pause.** Now the Play button is Play/Pause, and play takes `from` so it can carry on.
6. Earlier, on `claude/overdub-hear-loop`: the loop went silent while overdubbing on the iPhone (its
   context was stopped by the mic opening and nothing resumed it), and the count-in had the loop in it.

Other bugs found, now fixed:
7. **Undo during an overdub's count-in could delete layer 1.** If Undo reached the app before the
   overdub's record request, it removed the last recorded layer. Now Undo during a count-in cancels the
   overdub.
8. **Stop during the count-in, before the app answered, didn't stop it.** The recording still began and
   the loop played. Now the overdub is thrown away when the app answers, and the loop stops.
9. **Cancelling an overdub begun on a stopped loop left the loop playing.** The app had started it for
   the overdub. Now an overdub undone before it begins stops the loop again (host).
10. **Cancelling a count-in kept by lab.clock left the pedal ignoring presses for 4 seconds**, then said
    "The sound didn't start". The clock start can now be cancelled.
11. **Every count-in kept by lab.clock clicked twice on each beat.** The clock clicks its own count-in,
    and the tool clicked the same beats again: one louder click, no flam. This was in the first layer's
    count-in since the start. Now the tool leaves the count-in to the clock.

Checked and left as they were:
- **Double presses:** the pedal ignores presses while the app answers. A press during an overdub's
  count-in cancels it. A press just after a layer closes is ignored.
- **Mute during an overdub:** the new layer records the microphone only, never the mix, so muting
  changes what you hear, not what is recorded.
- **Leaving the app mid-recording:** the app drops a microphone layer and says why. The tool's overdub
  plan clears itself when the app's status moves on.
- **"Until I press again"** (Overdub length) records until the press, however many passes that is
  (it sends `passes: null`; until bug hunt H on 10 December it stopped by itself after 8).
- **The native iPhone audio session can't be tested headless.** The context-resume fix is reasoned
  from the code.

## Round 2, 10 December (branch `claude/looper-round2`), after 1.0 (8)

Bryan asked to choose the loop's length on the main screen, for a loop that starts and stops with the
playing, for silence trimmed off every take, for the ring to be full when recording stops, and on a
speaker for the loop to play louder while overdubbing, with its bleed taken out of the overdub.

**The main screen (no settings sidebar):**
- **How to loop:** two chips since 18 December: With a click, and Free (starts when I play, stops after
  3 s of quiet). By sound was folded into Free (Bryan: "I just want the 5 second option really. Also make
  it 3 seconds"); a saved By sound setting opens as Free. The By sound notes below are history.
- **With a click:** the tempo, then 1, 2, 4 or 8 bars, or **Other** (1–32 bars).
- **By sound:** the tempo and **Round to whole bars**, on by default.
  - The app listens to the room while it waits. That is the baseline, learned all through the wait,
    not just the first 0.2 s.
  - It starts on the first note (6× the room, between −40 and −28 dBFS).
  - It closes after 2 s of quiet. "Quiet" means under that threshold, or 20 dB under the loudest
    moment so far, so a ringing note counts as the end.
  - The loop ends just after the last loud moment (+150 ms) and is rounded to whole bars at the tempo,
    leaning a quarter bar short, so a ringing last note isn't another bar.
  - Then it plays straight away, since your hands are on the instrument.
- Meters and mixing stay in settings, as before.

**Trimming every take** (`apps/web/src/sandbox/looper/looper-dsp.ts`, `gateSilence`):
- The quiet before the first note and after the last is set to silence, judged against the take's
  own floor: 10 ms windows, the quiet one in ten as the floor, playing ≥ 4× the floor and ≥ 2% of the
  peak.
- It keeps 20 ms of pre-roll, a 5 ms fade in, 120 ms of ring and a 30 ms fade out.
- The take keeps its length and its place in the loop, so a bar loop stays on its grid and an overdub
  stays in time. Undo removes the trimmed layer as before.
- It can be turned off under Advanced. MIDI takes aren't trimmed.

**The ring** was short because, while the first layer of a bar loop recorded, the app didn't know the
loop's length yet (`state.length` was 0). The ring then fell back to filling over a fixed 8 seconds:
a 2-bar loop at 90 BPM (5.3 s) closed with the ring at 67%. Now:
- The first layer is drawn from its start and length on the audio clock (`lab.clock.now()`), so the
  ring is full as the loop closes.
- An overdub of 1, 2 or 4 passes fills once over all its passes and is full as it finishes, with
  "pass n of m" in the numbers.
- A free loop has no end to count down to, so its ring goes round once a bar (By sound with rounding)
  or once every 4 s, like a second hand.
- Checked with `tests/e2e/tools/looper/looper-round2.spec.ts`: sampled every frame, the ring is past 97% at the
  last frame before the loop closes and about half way at the middle.

**On a speaker** (Advanced: "On the speaker", "Always" or "Never"; the default follows "I'm wearing
headphones", which follows the output route):
- **Loop louder while overdubbing:** the layers play 2× (+6 dB) from the overdub's top until it
  ends. The app's output now goes through the same soft clipper as `lab.sound` (knee 0.8, ceiling
  0.995), so it rounds off instead of crackling.
- **Take the loop out of overdubs** (`cancelBleed`):
  - The app knows exactly what it played (the unmuted layers × their volumes) and where, lined up by
    the calibrated round trip.
  - So it fits the speaker → room → microphone path to the whole take at once: least squares over
    −1.5 ms to +30 ms (an FFT correlation and a Toeplitz solve). It then subtracts the echo that path
    predicts.
  - It only does so when it is sure:
    - the fit, made on one half of the take, must take out at least half of the echo it predicts on
      the other half (both ways round);
    - the bleed must be no more than 10 dB under the take;
    - the overdub must have recorded a whole pass.
  - Otherwise the take stays as recorded. The pedal's message says when it was taken out.
  - It runs in a Web Worker (`looper-clean-worker.ts`), as it takes 0.3–1.7 s for a 4–24 s take at
    48 kHz. The cleaned take replaces the one playing a moment later.

**Bleed cancelling: the measurements** (synthetic: a bass-and-chords loop through a made-up phone
speaker and room with a 150 ms tail; `looper-dsp.test.ts`):

| Case | Bleed removed |
| --- | --- |
| Musician silent | 15.3 dB (the reverb tail past 30 ms is what's left) |
| Musician playing 4.5 dB over the bleed (4 s loop) | 8.0 dB, the playing intact |
| Musician 14 dB over the bleed (8 s loop) | left as recorded (the fit made it 1.6 dB worse, so the 10 dB rule skips it) |
| 2 s loop with playing | left as recorded |
| Musician doubling the loop's own part, 15–40 ms late | left as recorded, never worse |
| Headphones (no bleed) | left as recorded |

- Not yet measured on a phone: the e2e tests check the options reach the app and the overdub
  records, but the fake microphone doesn't hear the speaker.
- On by default on the speaker, because it fails soft. Turn it off under Advanced if a take ever
  sounds thin.

**Why not a library:**
- The earlier experiment (`claude/looper-echo-cancel-experiment`, d90ea63e) was an NLMS filter
  adapting sample by sample on the page's thread. It removed 32 dB with the musician silent, but only
  6–11 dB fresh while playing. A plain NLMS made an overdub 7 dB worse while the musician played. It
  was never tried on a device. The whole-take fit replaces it: the playing averages out of a fit over
  the whole pass, which a filter adapting as it goes can't manage.
- WebRTC's AEC3 (`@ennuicastr/webrtcaec3.js`, BSD, WASM) is built for speech on a call. Its
  nonlinear suppression gates and colours music, it is a lightly used port, and it has no AudioWorklet
  build.
- speexdsp's MDF echo canceller (BSD) is another adaptive filter of the NLMS family. It has no
  maintained WASM build (`@sapphi-red/speex-preprocess-wasm` has the noise suppressor only).
- Neither knows what the Looper knows: the exact reference and its alignment, and that it repeats
  every pass. No WASM or model is added; the clean-up is about 300 lines of TypeScript.

**Other considerations:**
- **Count-in vs modes:** By sound and Free (on sound) have no count-in; With a click keeps it.
- **Undo after trim or bleed cancelling** removes the whole layer, as before. A clean-up that finishes
  after the layer was undone or cleared is dropped.
- **MIDI:** never trimmed or bleed-cancelled (it is already clean). The louder loop on a speaker
  still applies.
- **Tempo changes in bar mode:** the tempo is locked once a loop exists, as before. By sound rounds
  to the tempo set when Record was pressed.

## Round 3, 10 December (branch `claude/looper-echo`), after 1.0 (9)

Bryan, on the speaker without headphones: the overdub still has the loop's echo in it. "Is there
really no algorithm we can use to subtract it from subsequent overdubs?"

**Why round 2 missed it** (found on a simulated phone, `looper-echo.test.ts`):
- **The delay.** Round 2 looked for the echo only 1.5 ms early to 30 ms late of where the app thought
  it would land: the speaker's latency plus the microphone's plus the calibration. WebKit doesn't
  report the speaker's latency (`outputLatency`), so on an iPhone that guess can be tens of ms out.
  With the echo 45 ms late, the fit found nothing and the take was left as recorded, every time.
- **The clipper.** While overdubbing, the loop plays twice as loud through the soft clipper. Round 2
  fitted the loop as mixed, before the clipper, so the clipped part could never be subtracted.
- **The room and the speaker.** A 30 ms path leaves the room's ring, and a linear fit can't model a
  small speaker's distortion.

**Round 3** (`looper-dsp.ts`; each stage left out when it isn't sure, any failure keeps the take):
1. **Where the echo lands** (`findDelay`): a cross-correlation of the take with what the speaker
   played, both whitened with the loop's own predictor (so its notes' pitches don't smear the peak),
   from 30 ms early to 250 ms late. It takes the earliest peak at least half as tall as the tallest,
   since the direct sound comes first. It is "sure" when that peak stands 8× over the correlation's
   median.
2. **The reference is what the speaker played** (`speakerFeed`): the mix through the same soft
   clipper at the level it played (the loop's volume × the louder loop).
3. **The room's path, fitted and subtracted** (`cancelBleed`): as in round 2, but from the found delay
   and trying three lengths, 30, 80 and 160 ms of the room. One Levinson solve gives all three. The
   length is chosen by what's left on the half of the take each fit didn't see. The bleed's level is
   judged by the 30 ms fit, because a longer one also fits a riff that repeats with the loop.
4. **What's left, band by band** (`suppressResidual`): a residual echo suppressor, as a call's echo
   canceller has after its filter, but learned from the take.
   - A short-time spectrum: 21 ms frames, 5 ms apart, round the loop.
   - The loop's expected sound in each band: its own power at the found delay, spread to the
     neighbouring bands (distortion) and rung out for 0.3 s (the room).
   - How much of it each band still carries: the take against the loop in the take's quietest frames
     where the loop is loud in that band (the quietest tenth), smoothed across bands with a median,
     so a held note can't pass for the room.
   - The gain: a Wiener gain with a decision-directed estimate (as in a noise suppressor), the expected
     leftover taken 1.5×, never below −26 dB. Where the playing stands well over the loop in a band,
     the band is left alone.
   - The parameters were chosen from a sweep of the trade-off between echo removed and the cost to the
     playing.

**The measurements** (simulated phone at 24 kHz, 4 s loop. The loop is played 2× through the clipper,
to a speaker with no bass below 450 Hz that distorts. The direct sound lands 45 ms late, with early
reflections and a room that rings for 0.4 s. The echo and the playing are measured apart, through
the same subtraction and band gains):

| Case | Round 2 | Round 3: echo removed | Round 3: cost to the playing |
| --- | --- | --- | --- |
| Musician silent | 5.8 dB | 26.2 dB | — |
| Playing about as loud as the bleed (+2.7 dB) | 0 dB | 13.2 dB | −0.1 dB level, distortion 28 dB under it |
| Playing 9 dB over the bleed | 0 dB | 9.4 dB | −0.8 dB, 15 dB under |
| Playing 17 dB over the bleed | 0 dB | 7.0 dB | −0.2 dB, 24 dB under |
| A live room (its ring louder than the direct sound) | 0 dB | 13.5 dB | 27 dB under |
| The speaker driven harder | 0 dB | 12.9 dB | 27 dB under |
| No delay error (well calibrated) | 9.0 dB | 11.1 dB | 23 dB under |
| Headphones (no bleed) | as recorded | as recorded | — |

- On round 2's own test room (`looper-dsp.test.ts`, no delay error), the fit alone now removes
  26.2 dB with the musician silent (it was 15.3).
- Cost: an 8 s take at 48 kHz takes 0.97 s, in the worker.
- Still synthetic. A real phone may differ, and that's what the next two items are for.

**Checking it on the phone** (Advanced, under "Take the loop out of overdubs"):
- A line saying what happened to the last overdub. Either the loop's sound was taken out (how many
  dB, and how late it reached the microphone), or it couldn't be told from the playing, or no clear
  loop sound was found.
- **Save the last overdub for checking:** a stereo WAV. On the left is the take as the microphone
  recorded it, before any clean-up; on the right is what the speaker played, lined up as the app lined
  them up. AirDrop it to the Mac, and the clean-up can be measured and tuned offline on a real
  phone's sound.
- The same report is in `state.layers[].bleed` and is logged with `console.info("[looper] …")` for
  Web Inspector.

**The phone's own echo cancelling** (Advanced, "The phone's own echo cancelling": Never by default;
On the speaker; Always):
- It opens the overdub's microphone with `echoCancellation: true`, with noise suppression and gain
  control still off. On an iPhone that is Apple's voice processing, which is tuned to the phone's own
  speaker and microphone.
- **Not measured:** this needs the phone (the tests are silent, and the Simulator has no real
  speaker).
- Known risks: it is made for calls. It may turn the loop down while recording ("ducking"), colour
  the instrument, and add a little latency. The report and the check WAV say what it left (with it
  on, the app's own clean-up still runs on what's left).
- So it stays off unless chosen. Try one overdub each way and compare the report line and the sound.

**Why still not a library** (looked at again):
- Speex's MDF and WebRTC's AEC3 do the same two stages (a partitioned frequency-domain adaptive
  filter, then a residual echo suppressor), but online: they adapt as the sound comes. That is weakest
  exactly when the musician plays over the loop. They also don't know the delay any better than a
  phone reports it (AEC3 has its own delay estimator; MDF needs the alignment).
- The Looper has the whole take and exactly what it played, so the fit (round 2) and the suppressor
  (round 3) are both learned from the whole pass.
- No WASM, no model.

**Free stops by itself** (Bryan, same round: "stop after a period of more than 5 seconds of relative
silence and then trim off the silence at the end"):
- "Free: starts when I play" now passes `stopOn: "silence", silenceSeconds: 5` (the same quiet test
  as By sound, against the room heard while waiting).
- The loop ends just after the last loud moment (+150 ms of ring), so the 5 s of quiet isn't in the
  loop, and the trim silences what's left of it.
- Free's own behaviour stays: no rounding to any beat, it stops rather than plays when it closes,
  and pressing the pedal still ends it sooner.
- The chip, the hint while waiting and recording, and the tool's instructions say so.
- Tests: `looper.test.ts` ("stops a free loop begun on sound after 5 s of quiet …") and
  `tests/e2e/tools/looper/looper-round2.spec.ts` ("Free: … stops by itself after 5 s of quiet").

**WebRTC's own audio processing** (Bryan asked about the standalone webrtc-audio-processing library,
AEC3):
- A current wasm build exists: `@ai-ecoverse/wasm-webrtc-audio-processing` 2.1.0-2. It is
  freedesktop's webrtc-audio-processing 2.1 compiled with Emscripten; BSD-3 and Apache-2; about
  600 KB unpacked; updated October 2026.
- It instantiates synchronously, so it runs in a Worker, an AudioWorklet or Node. `cancel(mic,
  reference)` takes any chunk length at 16 or 48 kHz. It reports AEC3's own delay estimate and echo
  reduction (`stats()`), and adds 19 ms of latency at 48 kHz.
- The older `@ennuicastr/webrtcaec3.js` (0.3.0, 2024, about 790 KB) is the same AEC3 with a more
  awkward API ("basically, use 48000").
- **How it would fit:** fed the loop as the far end, offline on the whole take in the clean-up
  worker. Run it round the take twice, since AEC3 adapts as it goes and the loop repeats, and keep
  the second pass. That would replace stages 1 and 3 (its delay estimator and its suppressor), with
  our own fit as a fallback.
- **Measured** (10 December, with Bryan's OK to download it; the package was kept out of the repo,
  and the comparison script is not committed). It ran in Node on the same simulated phone at
  48 kHz, fed the loop as the far end, round the take three times with the middle pass kept (it
  adapts as it goes). One number counts both the echo left and any harm to the playing: how much
  smaller the error from the playing alone got, in dB (higher is better; below 0 is worse than doing
  nothing).

  | Case | AEC3 | Round 3 |
  | --- | --- | --- |
  | Musician silent | 26.4 dB | 28.1 dB |
  | Playing about as loud as the bleed | −0.5 dB (worse) | 12.5 dB |
  | Playing 9 dB over the bleed | −6.8 dB | 4.1 dB |
  | Playing 17 dB over the bleed | −14.0 dB | 4.0 dB |

  - The playing alone, with the loop as the far end, measured level in 50 ms windows: AEC3 turned
    it down 12–18 dB on average, and 35–53 dB in the worst tenth. Round 3 left it untouched.
  - **Verdict:** AEC3 is a voice canceller. Its filter finds the echo as well as ours (and its
    delay, 40 ms of the true 45), but its suppressor treats an instrument as echo and gates it. It
    also high-passes at 80 Hz, and this wrapper offers no setting for music. It is not used.
- **Nothing better for instruments off the shelf:**
  - speexdsp's MDF is the same family (an online adaptive filter, then a speech-tuned suppressor).
    Its own author notes the reference must be sample-aligned, and that a linear filter can't model
    distortion.
  - Music-tuned echo cancelling exists only in research, without code (e.g. Neural Harmonium).
- The Looper's approach (the exact reference, the whole take, a check on the unseen half, a gentle
  per-band stage) is already what a music canceller needs.
- The remaining gains are acoustic rather than algorithmic:
  - Use the iPhone microphone farthest from the speaker, which the app could pick natively
    (AVAudioSession's data sources).
  - Play the loop less loud while overdubbing; at +6 dB the speaker distorts.
  - Wear headphones.

## Bug hunt G–J, 10 December (branch `claude/frosty-sanderson-7e8c2b`)

From the [improvement round](../../archive/plans/code/bug-hunt-2026-12-10.md#looper-the-looper-chat-owns-these-files-not-touched); Bryan chose all four.
Tests: `tests/e2e/looper-bug-hunt.spec.ts`, since folded into the other `looper*` specs (each fails on the template before the fix) and
`looper.test.ts` ("records an overdub of `passes: null` until finish").

- **G. The hints promised the first loop "starts looping".** It stops and waits for Play (Bryan's flow
  above), so the words changed, not the behaviour: the empty-state hints for With a click, Free and Free on
  sound, and the hints while the first layer records, now end "press Play to hear it". By sound still plays
  straight away and still says so.
- **H. "Until I press again" stopped by itself after 8 passes** (about 43 s for 2 bars at 90 BPM). The API
  gained `passes: null` (protocol, SDK, host and `REFERENCE.md`): the overdub has no end (`recording.endsAt`
  is null) and records sound on sound until `finish()` or a pedal press. The template sends it for that
  option; the saved setting is still "8", so nobody's settings change.
- **I. After a mouse click on a button, Z, C, T and 1–8 did nothing and Space pressed that button again.**
  The key handler skipped any focused button. Now only typing fields (text and number inputs, selects,
  textareas) are skipped. On a button, switch, chip or slider the shortcut keys work, and Space and Enter go
  to the pedal and Play, with the button's own press prevented. A control reached with the keyboard (Tab)
  keeps Space and Enter for itself. Which is which is tracked from the pointer press, since Chrome turns on
  `:focus-visible` for a clicked button as soon as any key is pressed.
  - Found on the way: every render re-appended each layer row, which took the focus off its Mute button or
    volume slider (a keyboard user lost their place on every state change). Rows now move only when out of
    order.
- **J. On a 393 px phone,** the "Other" bars chip was already fixed by the mobile polish (`b19a3193`): it
  sits on the lengths row, the same size as the rest. Play still overlapped Stop by 8.5 px after Record:
  `.transport #play`'s `min-width: 7.5em` (an id selector) beat the phone rule's `min-width: 0`. The phone
  rule now names `#play` too.

## Round 4, 11 December (branch `claude/looper-seamless-9011e1`)

Bryan: the loop "pauses awkwardly at the end before it restarts", even played straight through, and every mode
must be perfect. The cause, the decisions and the tasks are in [the plan](../../archive/plans/tools-and-templates/looper-seamless.md). Playback
was never the problem: each layer restarts exactly to the sample. A pause can only be silence inside the
recorded loop.

**The seam**

- **A1. The trim no longer mutes music.** Round 2's trim took the take's quietest tenth as the room's noise.
  When you never stop, that tenth is music, so the ring of the last strum was muted before the restart. A
  10 ms window is now silence only when it is both within 12 dB of the floor and at least 30 dB under the
  loudest window (`playingSpan`).

  Strums that never stop, 2 bars, 48 kHz (`looper-dsp.test.ts`): seconds muted before → after.

  | Notes die away, per beat     | 60 BPM       | 90 BPM       | 120 BPM      |
  | ---------------------------- | ------------ | ------------ | ------------ |
  | 6 or 12 dB                   | 0 → 0        | 0 → 0        | 0 → 0        |
  | 20 dB                        | 0.63 → **0** | 0.39 → **0** | 0.27 → **0** |
  | 30 dB                        | 0.41 → **0** | 0.25 → **0** | 0.17 → **0** |
  | 40 dB (silent between notes) | 0.33 → 0.14  | 0.19 → 0.07  | 0.13 → 0     |

  At 40 dB a beat what is still muted is under 3% of the loudest moment. In the browser
  (`looper-seam.spec.ts`, Chromium's fake microphone strumming without stopping) the 2-bar loop has no dead
  silence at its ends; with the old rule it had 0.044 s (one bucket of its waveform).

- **A2. A 12 ms crossfade at the seam.** Every take fades in over 12 ms, and the 12 ms heard after its end
  are faded out and added at their place in the loop: for a take that fills the loop, an equal-power
  crossfade of its end into its start (no tick at the restart); for an overdub ended by a press, a fade in
  and out. A layer begun on the first note keeps its attack. A held, in-phase tone is up to 2.5 dB louder
  for those 12 ms, and the first restart of a new loop plays its preview (the fade in only) for about 0.1 s.
- **A3. A free loop ends where the playing ends.** With no tempo to round to and the trim on, the quiet
  between the last note's ring (150 ms kept) and the press is cut, and on "As soon as I press Record" the
  quiet before the first note (30 ms kept). A loop in beats or bars never changes length. The switch is now
  "Trim the quiet at either end of a take" (a free loop gets shorter; a loop in bars keeps its length), and
  the pedal says "Loop recorded. The quiet at the ends was trimmed." Template version 6.
- **A4. The loop starts when the microphone is really listening.** With no count-in, a first layer begins
  at the first frame the microphone delivers, not at the press (a phone can take a few hundred ms). A take
  whose place was set keeps it, and its summary has `lateSeconds`: "The microphone took 0.4 s to open, so
  the start of that layer is missing. Count in one bar avoids it." An overdub with no count-in leads by
  0.6 s (was 0.15 s).

**The press**

- **B1. A press counts from the finger landing.** Ending a recording now happens on `pointerdown`, with
  that event's time (`finish({ at })`; the app uses it when it is under half a second old). Starting one
  stays on the click, since the browser allows the microphone only from a finished press. Space passes
  its key-down time too.
- **B2. One line under the pedal** after each layer, the most useful one: almost silent (the input under
  0.005, before make-up gain: `inputPeak`), too loud (0.98 or more), the microphone late, or the quiet
  trimmed.
- **B3. Overdub timing under Advanced:** "Overdub timing: measured, 38 ms" or "not measured on this
  device", with **Measure** (8 clicks from the speaker; since 19 December the sound check's chirps). The Looper now has the `"microphone"` permission
  for it.
- **B4. Wireless headphones:** once a visit, before the first overdub, when the output's name says
  AirPods, Bluetooth, Buds or wireless: "Wireless headphones add a delay the app can't see, so overdubs can
  land late. Wired headphones or the speaker stay in time." iPhone Safari can't read the name, so nothing
  shows there; the iPhone app reads its port types.

**Checks:** full vitest 2,450, Worker 286; the `looper*` browser specs, `clock-start-webkit` and the short
clock bench 56 of 57, the one failure (`looper-messages`, a click that missed under load) fixed and 6 of 6
since; the specs that open the Looper or the mic-timing strip, 55. `looper-overdub.spec.ts:154` ("Play
carries on") failed 2 of 8 alone, both on this branch and with the old Looper files (a second Play press
cancels the clock's start); it passed in the final run.

**Not checked:** anything on a real phone or by ear; WebKit beyond `clock-start-webkit`. Bryan's checks are
[C11](../../human-tasks.md#c11).

## TestFlight 1.0.1 (37) fixes (16 December, branch `claude/nice-chaum-292510`)

Bryan on his iPhone: Overdub "gets ready to record and then says stopped because phone needed sound", and
"it trims the silence off if I wait for 5 seconds... but it should do that even if I stop the recording
after 3 seconds".

- **Overdub stopped by the app's own microphone.** Opening the microphone switches the iPhone's audio
  session to play-and-record (AudioSessionPlugin.swift), and iOS answers with an "interruption began" of
  its own, which ToolFrame took for a call. `services/sound/audio-session.ts` now notes when the page itself asks
  for, opens or closes a microphone (`ownSessionChangeAt()`), and `stopsTheTool` in
  `services/sound/phone-sound.ts` ignores a "began" within `OWN_CHANGE_MS` (2 s) of it. A call, Siri or an alarm
  at any other moment still stops the tool. Web only: no native, protocol or Worker change.
- **Free loop closed by a press kept the quiet.** The pedal ends a recording on `pointerdown` (B1), and the
  phone's microphone hears the finger landing: that thump, inside the take's last tenth of a second, made
  `#playedFrames` keep the loop to the press (its end is cut only when the press came more than 0.1 s after
  the ring). In a very quiet room a faint knock in the wait did the same, the floor-based threshold being so
  low. Now the end is judged once more without the last 0.25 s before the press (`FREE_TAP_S`) and cut
  there when at least 0.3 s of quiet came before it (`FREE_TAP_QUIET_S`), so a note begun after a rest and
  held to the press stays; and nothing 40 dB under the loudest moment counts as playing at the end
  (`minOfPeak`, `FREE_END_MIN_OF_PEAK`). The 5 s stop and the gate on every take are unchanged.
- **By design, unchanged:** With a click keeps the bars chosen, and By sound with "Round to whole bars" (on
  by default) rounds up to a whole bar, so quiet after the last note stays in both (A3: a loop in beats or
  bars never changes length).
- Tests: `phone-sound.test.ts`, `audio-session.test.ts`, three in `looper.test.ts` (the tap, the faint
  knocks, the held last note) and `tests/e2e/tools/looper/looper-trim-end.spec.ts` (a hissy microphone and a tap; passed
  in Chromium and, under a Safari device, WebKit).
- **Not checked:** a real phone. Bryan's check is in the next build (1.0.2).

## TestFlight 1.0.2 fixes (18 December, branch `claude/looper-countin-mic-bd8ae1`)

Bryan on his iPhone: "the 4,3,2,1 countin on the screen does not match the metranome. The countin on the
screen starts first", and "If you are recording with headphones in. It should not use the headphones as the
input device too... what you record from the phone should be correctly superimposed over where you were
hearing it in the headphones."

- **The count-in numbers change as each click is heard.** Overdub on a playing loop ("Count in, add a
  layer") changed its 4, 3, 2, 1 on timers measured from `lab.clock.now()`, the scheduler's time, which runs
  0.1 s ahead, and with no allowance for the output's delay: on the phone the numbers led the clicks by
  0.1 s plus the output's delay (more on AirPods). They now wait for `lab.clock.inputTime()` (the audio time
  being heard: measured for these speakers or headphones by Measure, else the phone's or browser's own
  figure) to reach each click (`heardAt` in the template); the clicks are still handed over by the
  scheduler's time. The first layer's count-in and Overdub on a stopped loop already drew on the clock's own
  `ui()`, which allows for the same delay. `looper-overdub.spec.ts` makes up 0.25 s of output delay: the old
  code showed "4" 0.37 s before its click was heard.
- **With headphones in, the phone's own microphone records.** When no input is chosen and the default
  input is a headphone's microphone (AirPods, a wired headset, "External Microphone" on a Mac), the Looper
  opens the device's built-in one by its `deviceId` (`services/sound/phone-mic.ts`). On an iPhone WebKit then makes
  it the session's preferred input, and AirPods stay on full-quality playback instead of hands-free call
  audio. Device names come only once the microphone is allowed, so a first open may get the headset's: its
  track names it, and it is reopened on the built-in one. A chosen input (an interface, or the headset on
  purpose) opens as chosen. The app also sets the built-in microphone itself whenever the input would be
  Bluetooth hands-free (`AudioSessionPlugin.swift` `preferBuiltInMicrophone`, next build).
- **The layer is placed where it was heard.** The recording's delay now adds, with headphones, their output
  delay less what the browser reports and less the speaker's own unreported delay already in the
  microphone's measurement (`headphoneDelay` in `services/sound/output-device.ts`): the AirPods' Measure result,
  else iOS's own figure for the route (the app), else nothing. Before, a layer recorded with AirPods sat late
  by their whole delay (0.15–0.25 s).
- **What a browser allows.** Chrome and Edge (Mac, Windows) name their inputs after the microphone is
  allowed, so the choice works there. Safari on a Mac and on an iPhone names them too once allowed. Where no
  name says which input is built in (Android, some Firefox setups), the default stays. Safari can't say
  which output is in use, so on the website AirPods' delay is allowed for only once Measure was run with
  them; the iPhone app knows the route and uses iOS's figure until then.
- **Not checked:** a real phone (needs the next TestFlight build: the app bundles templates and the app's
  code, and the Swift change).

## TestFlight 1.0.2 (42) fixes (21 December, branch `claude/looper-four-fixes`)

Bryan's phone test, Free mode ("starts when I play, stops after 3 seconds of quiet"), headphones in. The
phone microphone with headphones (18 December) works and stays. Log:
[2026-12-21](../../log/songs-and-sound/2026-12-21-looper-four-fixes.md).

- **False interruption, then it recorded anyway.** Two faults. (1) iOS posts an "interruption began" when
  the app's own session changes (the AirPods moving to the phone's microphone), seconds after the page's
  own microphone change, past the 2 s the page allowed for. `AudioSessionPlugin.swift` now notes every
  change of its own or the route's (a category set, the built-in microphone preferred, any route change)
  and sends `sinceChangeMs` with each interruption; `stopsTheTool` ignores a "began" within 2 s of one, and
  one whose reason is a route gone (iOS 17's `routeDisconnected`). (2) The stop asked the looper only when
  its last state wasn't "empty", and a first layer still opening its microphone says "empty": so the note
  showed and the layer began when Bryan played. ToolFrame now calls `LooperHost.interrupt()`, which drops
  any recording that hasn't begun (also one still getting its context or microphone, or waiting for the
  first note) and stops playing.
- **Count-in.** An overdub's 4, 3, 2, 1 ran on timers set at the press while the clicks went to the audio
  clock; when the phone paused its sound as the microphone opened, the audio clock stood still and the
  numbers finished first. Both now go by `lab.clock`, polled every 15 ms: a click is handed over 0.15 s
  ahead of its time, its number shows when `heardNow()` reaches it. The count-in also starts 0.5 s later
  (`MIC_OPEN_S`), so the microphone is usually open before the first click. The first layer's count-in and
  an overdub on a stopped loop with a tempo already used the clock's own count-in and `ui()`.
- **The ring.** `lab.looper.position()` worked out the place from `state.start`, a wall-clock time from the
  app's page, against the tool frame's wall clock; the two documents' clocks need not agree on an iPhone
  (`performance.now()` stops while the phone sleeps). It now follows `state.position` on the frame's own
  clock (forward at once, back 0.1 ms a message, anew when 50 ms out), and the app sends the place being
  heard (less the output's delay: `heardDelay`, the reported figure plus the headphones' measured or known
  one). The ring is one turn per loop also during an overdub of several passes (the passes are counted in
  the text).
- **Layer names.** A layer is numbered by its place: a new one after those there, and all renumbered after
  a delete, undo or redo. Template v12.
- **Not checked:** a real phone. The interruption fix needs the next TestFlight build (Swift); the rest is
  in the app's and the sandbox's code, also bundled in the app.

## With AirPods, 28 December (TestFlight 1.0.2 (43))

The microphone is asked for by id whenever a headset is listed, and a press opens it before the count-in
("Get ready"); the recording takes it over. Causes, evidence and what isn't proven on a phone:
[log](../../log/songs-and-sound/2026-12-28-looper-airpods.md).

## On the phone's speaker, 28 December (replaces the bleed cancelling of rounds 2 and 3)

An overdub's take goes through `looper-bleed.ts`: find the loop in it and follow its delay all the way
through (`followDelay`), fit the path from speaker to microphone in each band and subtract it (`fitEcho`),
turn down what is left (`suppressResidual`), then move the take earlier by the delay found, so the layer lands
in time. Takes ended early and sound on sound are covered. While an overdub records on a speaker the loop
plays through `loudness` (a limiter that sees peaks coming), and the same gains make the reference. Without
a clear loop in the take nothing changes. The headphones line at the top (`#wear`) is the app's sentence. Why, numbers and limits:
[log](../../log/songs-and-sound/2026-12-28-looper-speaker-bleed.md).
