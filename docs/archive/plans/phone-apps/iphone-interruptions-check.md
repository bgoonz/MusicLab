# iPhone: the phone interrupts, and the app copes (a ten-minute check)

> **Archived 29 December 2026.** Passed on Bryan's iPhone ([his answers](../../completed-owner-tasks-2026-12-16.md)).

What [phone app task M7](../../../plans/phone-apps/professional-phone-app.md#wave-2-the-habits-of-an-iphone-app-101) changed, and the
check only a real iPhone can do. Nothing here can be checked headless, and the Simulator can't take a call.
Run it on the first TestFlight build with M7 (12 December or later), [C12](../../../human-tasks.md#c12).

## What changed

- **A call, Siri or an alarm stops the tool.** The app hears iOS take the sound
  (`AudioSessionPlugin.swift`) and stops whatever the tool runs, each through its own Stop: the tool's clock
  and sounds, the microphone, the Looper, a take, the media player and a video. A note at the bottom says
  "Stopped because the phone needed the sound (a call, Siri or an alarm). Start again when you're ready."
  iOS doesn't say which of the three it was. Nothing starts again by itself afterwards; the tool's Play
  (or Start) is ready, and the note goes on Close or when the tool plays again.
- **Headphones or AirPods going away leave the sound playing**, on the phone's speaker (Bryan's decision
  of 11 December). The tools' own sound already did. iOS may pause the app's media player or a video when
  that happens, as Safari does; the app then plays it on.
- **Going to the background and back** is unchanged: no note, and the tool's sound comes back on the next
  press as before (`sound-recovery.ts` in the SDK).

## Before you start (1 minute)

- The latest TestFlight build with M7. A second phone to call this one, or someone to call you.
- Volume at a level you're happy with; the speaker plays during the check. Wired headphones or AirPods.
- Settings › Display & Brightness › Auto-Lock at its usual setting.

## The check (about 10 minutes)

Write down anything that doesn't match, with the step number.

1. **A call while the metronome plays.** Open Standard Metronome and press Play. Call this phone from the
   other one; let it ring a few seconds, then decline.
   Expected: the clicks stop when it rings; the note appears at the bottom; the button says Play. After the
   call, nothing plays by itself. Press Play once: it plays straight away. The note goes.
2. **A call you answer, while the tuner listens.** Open Chromatic Tuner and start it. Call this phone and
   answer; talk for ten seconds; hang up and go back to the app.
   Expected: the tuner has stopped listening (the red listening sign is gone) and the note is there. Start
   it once: it hears you again.
3. **Siri while a drone sounds.** Open Intonation Drone and start a drone. Hold the side button for Siri,
   ask "What time is it?", then go back.
   Expected: the drone stopped and the note is there. If Siri doesn't stop the drone at all, that is iOS
   mixing it in; write it down, it's not wrong.
4. **An alarm while the Looper plays.** Clock app › Timer › 10 seconds, start it, go back to Looper Pedal and
   record a short loop so it plays. When the timer sounds, stop it.
   Expected: the loop stopped and the note is there; the loop's layers are still there; Play plays them.
5. **Headphones out while the metronome plays.** Plug in wired headphones (or connect AirPods), press Play
   in Standard Metronome, then pull the plug (or take both AirPods out and put them in the case).
   Expected: the clicks carry on from the speaker, in time, not twice, with no note. Press Stop and Play:
   both work first time.
6. **AirPods out while a video plays** (skip without a tool that plays a video or a file). In a tool with
   a video or your own audio file, play it on AirPods, then put them in the case.
   Expected: it keeps playing from the speaker. If it pauses and stays paused, write it down.
   Then put the AirPods back in, play it, press the player's Pause and take the AirPods out straight after.
   Expected: it stays paused; nothing starts on the speaker.
7. **Lock and come back.** In Standard Metronome press Play, press the side button to lock, wait ten
   seconds, unlock and go back to the app.
   Expected: no note. Either the clicks carry on or the button says Play; whichever it is, one press does
   what the button says. No stuck note, nothing twice.
8. **Another app and back.** Press Play, swipe up to the home screen, open Music or Photos for a few seconds,
   come back.
   Expected: as in 7.

Tell a session how it went: the step numbers that didn't match, and what you saw.
