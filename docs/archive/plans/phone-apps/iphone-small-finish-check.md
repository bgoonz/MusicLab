# iPhone: the small finish (a five-minute check)

> **Archived 29 December 2026.** Passed on Bryan's iPhone ([his answers](../../completed-owner-tasks-2026-12-16.md)).

Phone app plan tasks [M9 and M10](../../../plans/phone-apps/professional-phone-app.md#wave-2-the-habits-of-an-iphone-app-101). Needs
the first TestFlight build with them, which the orchestrator uploads. None of this can be checked headless.

## What changed

- **Dark mode at launch.** Before the page draws, the app showed one light colour behind it, in dark mode
  too. It now uses the page's own dark background in dark mode.
- **Held sideways.** The top bar stopped short of the screen's edges beside the Dynamic Island, leaving a
  strip of page. It now runs edge to edge, like the tab bar, with its logo and ← clear of the island.
- **Taps you can feel (M9).** A tick when you turn a setting on or off, a tap when you finish a routine's
  step, a warning tap when you confirm a delete, and an error buzz when something you did fails.
- Already fine, no change: the page doesn't rubber-band under the top bar and tab bar (the app turns the
  web view's bounce off). Dropped: a cross-fade between pages (see the plan's M10 row).

## The check (about 5 minutes)

1. **Dark launch.** Put the phone in Dark Mode (Control Centre, or Settings › Display & Brightness). Close
   the app fully (swipe it away in the app switcher) and open it. Expected: dark from the first moment to
   the first page, with no light flash. Do it twice; a flash can be one frame. Then put the phone back in
   your usual mode.
2. **No bounce.** On Library, pull the page down at the top and push it up at the bottom. Expected: the
   page stops at its ends without stretching under the top bar or the tab bar. (A list inside a pop-up
   may still bounce on its own; that's normal on iPhone.)
3. **Sideways.** Turn the phone sideways on Library, then on a template's page (the one with ← at the top
   left). Try both ways round, so the island is on the left and then the right. Expected: the top bar's
   colour reaches both edges of the screen; the logo, ← and ☰ are not under the island; the tab bar is the
   same.
4. **Taps.** Settings: turn a switch (Compact library, say) on and off: a light tick each time. Play a
   routine and tap Done on a step: a short tap (Skip gives none). Make a routine called "Test" and
   delete it: a warning tap when you confirm the delete (Cancel gives none). Settings › Import file and
   pick a photo or any file that isn't an export: an error buzz with the error message. With
   Settings › Sounds & Haptics › System Haptics off, none of these should happen.

Write down anything that looks or feels wrong, with the page and a screenshot or a short screen recording.
