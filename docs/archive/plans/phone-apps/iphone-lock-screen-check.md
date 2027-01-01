# iPhone: sound with the screen locked (a ten-minute check)

> **Archived 29 December 2026.** Passed on Bryan's iPhone ([his answers](../../completed-owner-tasks-2026-12-16.md)).

What [phone app task M12](../../../plans/phone-apps/professional-phone-app.md#wave-3-what-only-an-app-can-do) changed, and
the check only a real iPhone can do. The iOS Simulator showed the sound going on with the screen locked, but it
doesn't suspend apps the way a phone does, so whether a real iPhone lets it play on is the question here.
Run it on the first TestFlight build with M12, [C17](../../../human-tasks.md#c17).

## What changed

- **A tool that plays keeps playing with the screen locked**, or with another app in front: the metronome,
  a drone, a play-along or band, the media player. Before, the sound stopped when the screen locked.
- **The lock screen and Control Center show the tool**: its name, "Practice Lab" under it, and a Pause button.
  Pause stops the tool, as its own Stop would; the tool's Play is ready when you come back. There are no skip
  or seek buttons.
- **Nothing listens in the background.** A tool that listens while it plays (a play-along that grades you), or
  a take being recorded, stops when the app leaves the screen, with a note at the bottom: "Stopped when Practice
  Lab left the screen: it doesn't listen in the background. Start again when you're ready." A tuner that only
  listens waits, and hears you again when you come back. The Looper stops its recording, as before.
- **Unchanged:** a call, Siri or an alarm still stops the tool (M7); headphones going away leave the sound
  playing on the speaker; the screen still stays on while a tool plays in front of you (M2).

## Before you start (1 minute)

- The latest TestFlight build with M12. Wired headphones or AirPods.
- Volume at a level you're happy with; the speaker plays during the check.
- Music (or a podcast app) with something you can play.

## The check (about 10 minutes)

Write down anything that doesn't match, with the step number.

1. **Lock while the metronome plays.** Open Standard Metronome, press Play, press the side button to lock.
   Wait thirty seconds.
   Expected: the clicks carry on, steady, the whole time.
2. **The lock screen.** Wake the screen (don't unlock).
   Expected: a player card says "Standard Metronome" and "Practice Lab", with a Pause button. Write down
   anything else it shows (a time bar, skip buttons, a picture).
3. **Pause from the lock screen.** Press the card's Pause.
   Expected: the clicks stop within a second. Unlock and go back to the app: no note; the button says Play;
   one press plays straight away, and only once (not double clicks).
4. **Another app and back.** Press Play, swipe up to the home screen, open Photos for twenty seconds.
   Expected: the clicks carry on. Pull down Control Center: the same card. Go back to the app: still playing,
   in time, nothing twice; Stop works first time.
5. **A drone, locked for longer.** Open Tuner and Drone, pick Drone, start the drone, lock for two minutes.
   Expected: the drone holds the whole time. Then Pause from the lock screen: it stops.
6. **Your own audio file.** In Loop a Passage, open an audio file of your own (not a video), play it and
   lock.
   Expected: it plays on. A video file pauses when the screen locks; that's expected, write down what you see.
7. **Music beside it.** Start a song in Music, then go to Practice Lab and press Play in Standard Metronome.
   Expected: both play, mixed. Lock: write down which card the lock screen shows, and whether both still play.
8. **Headphones out while locked.** With headphones in, press Play in Standard Metronome, lock, then pull
   the headphones out (or put the AirPods in their case).
   Expected: the clicks carry on from the speaker. Unlock: no note; Stop works.
9. **A call while locked.** Press Play, lock, and have someone call you; decline.
   Expected: the clicks stop when it rings. Unlock and go back to the app: the call note is there; Play works.
10. **Listening while away.** Open Timing Trainer (it plays a click and listens to you), start it, and lock.
    Expected: it stops at once. Unlock: the "left the screen" note is there; Start works. Then open Tuner and
    Drone on Tuner, start listening, lock for ten seconds, unlock: it hears you again, with no note.

11. **Listening in front still works.** The tool's frame now really sets the phone's audio session (that is
    what lets it play on), so check the old trouble spot: in Timing Trainer, run the microphone calibration
    above the tool, with the screen on.
    Expected: it hears all the clicks (8 of 8, as before), and the trainer's count-in plays while it listens.

Tell a session how it went: the step numbers that didn't match, and what you saw. If step 1 fails (the clicks
stop when the screen locks), say how long they went on: that decides whether a native player is needed.
