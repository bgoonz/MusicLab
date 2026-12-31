# iPad: a five-minute check

> **Archived 29 December 2026.** Never run on a real iPad: Bryan has none ([C16](../../completed-owner-tasks-2026-12-16.md#c16)).

Phone app plan task [M15](../../../plans/phone-apps/professional-phone-app.md#wave-3-what-only-an-app-can-do). Needs the first
TestFlight build with M15. The app's own build was checked in a headless browser at iPad sizes; this is the
look a real iPad (or the Simulator) adds: the status bar, the home indicator, the keyboard and turning it.

## What changed

- **How the app decides.** By width, as on the website: up to 960 points wide it uses the phone layout with
  the tab bar (an iPad mini or Air held upright, and Split View or Slide Over); wider, the sidebar (any iPad
  held sideways, a 13-inch iPad Pro upright). Turning the iPad or resizing a split switches between them.
- **With the sidebar, the page now starts below the status bar.** Before, the page ran under the clock and
  battery, and Share and ? sat on a tool's Full screen button. A strip of the page's colour now covers the
  status bar, and the page, its banners and ← start below it.
- **The sidebar's Sign in** keeps clear of the home indicator at the bottom.
- **Long lines** in the app stop at a readable length when the screen is wide.
- **A hardware keyboard** (or a floating one) no longer hides the tab bar: only a keyboard that takes room
  at the bottom of the screen does.

## For Bryan, if you have an iPad (about 5 minutes)

1. **Upright.** Open the app. Expected: the tab bar at the bottom, as on the iPhone (on a 13-inch iPad Pro,
   the sidebar instead).
2. **Sideways.** Turn the iPad. Expected: the sidebar on the left, no tab bar. Scroll Library: the text
   passes under a plain strip at the top, never under the clock. Open Standard Metronome: Share and ? sit
   above the tool, clear of its Full screen button. Sign in, at the bottom of the sidebar, is clear of the
   home indicator line.
3. **Turn it back and forth** on Settings and on the metronome. Expected: one of the two navigations at a
   time, never both, nothing cut off at the sides.
4. **Split View.** Open Safari beside the app and drag the divider through its positions. Expected: the
   same; the narrow sizes look like the iPhone app.
5. **Keyboard.** Upright, tap Community's search box. Expected: the tab bar steps aside for the on-screen
   keyboard and comes back when it goes. With a hardware keyboard attached, the tab bar stays.

Write down anything that looks wrong, with a screenshot.

## If Bryan has no iPad: the Simulator, for whoever makes the next TestFlight build

The same five steps on an iPad Air 11-inch Simulator, after the TestFlight archive, from the release
checkout. **Silence the Mac first:** the Simulator plays through its speakers. Never press Play in it.

```sh
was=$(osascript -e 'output muted of (get volume settings)')
osascript -e 'set volume output muted true'
# ... build and run on the iPad Simulator, do steps 1 to 5 (Hardware › Rotate, and the Split View menu
# at the top of the app's window; step 5 with I/O › Keyboard › Connect Hardware Keyboard on and off) ...
osascript -e "set volume output muted $was"
```

Note in the handoff log what you saw, and anything that differed from the headless check.
