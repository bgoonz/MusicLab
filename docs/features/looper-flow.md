# Looper Pedal: the flow, state by state

Bryan asked for this flow on 10 December, after testing iPhone 1.0 (7):

> After recording my first loop everything should pause and I should be able to click play to hear it.
> The circle that normally says record should now say Overdub but it should not be active. When I
> click that it should play the normal track and let me play over it. If I go over the length of the
> original recording it should stop the overdub but now play my two tracks. I should not be able to
> add another track without pressing overdub again.

Code:
- The template is `templates/looper.html` (the pedal, count-ins, click and display).
- The app's audio is in `apps/web/src/sandbox/looper.ts` (`LooperHost`).
- The requests are in `packages/protocol/src/looper.ts` and the SDK in `packages/sdk/src/looper.ts`.

Tests:
- `apps/web/src/sandbox/looper.test.ts` (host).
- `tests/e2e/looper-overdub.spec.ts` (every transition below, headless, muted, with Chromium's fake mic).
- `tests/e2e/clock-start-webkit.spec.ts` (WebKit: the loop is silent in the count-in and heard while
  overdubbing).

## The flow

1. **Record** (the big circle, filled when the loop is empty):
   - With a click, a bar of count-in (if Count in is on) leads into the loop's length in bars.
   - On a Free loop, Record starts it and a press closes it, or it starts on your first note.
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
- **"Until I press again"** (Overdub length) still records until the press, up to 8 passes.
- **The native iPhone audio session can't be tested headless.** The context-resume fix is reasoned
  from the code.
