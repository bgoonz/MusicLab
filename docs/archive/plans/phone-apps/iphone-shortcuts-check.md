# iPhone: home-screen shortcuts (a two-minute check)

> **Archived 29 December 2026.** Passed on Bryan's iPhone ([his answers](../../completed-owner-tasks-2026-12-16.md)).

Phone app plan task [M13](../../../plans/phone-apps/professional-phone-app.md#wave-3-what-only-an-app-can-do). Needs the first
TestFlight build with M13, which the orchestrator uploads. Only a real phone can show the shortcuts menu.

## What changed

Press and hold the Practice Lab icon on the home screen. Above the usual "Edit Home Screen" and "Share
App", the menu now offers:

- **Metronome**: opens the Standard Metronome's page, ready to press Play.
- **Tuner**: opens the Chromatic Tuner's page. It asks for the microphone the first time, as it does today.
- **The last tool you opened**, by its name, with "Last opened" under it. Metronome and Tuner never take
  this place, since they have their own. It appears once you have opened some other tool in this build.

## The check (about 2 minutes)

1. **Cold start.** Close the app fully (swipe it away in the app switcher). Press and hold its icon and
   choose **Metronome**. Expected: the app opens straight on the metronome's page, and Play works.
2. **Running app.** Go to the home screen with the app still running, hold the icon again and choose **Tuner**.
   Expected: the app comes back on the tuner's page, not on the page you left.
3. **Last tool.** In the app, open any other tool (Groove Pads, say), then go to Library. Leave the app,
   hold the icon: expected, a third item **Groove Pads** with "Last opened" under it. Choose it: the app
   opens on Groove Pads.
4. **Back.** After any of these, swipe in from the left edge (or tap ←). Expected: one step back goes to the
   page you were on before (Library, after a cold start), with no second copy of the shortcut's page.

Write down anything that looks wrong, with a screenshot or a short screen recording.
