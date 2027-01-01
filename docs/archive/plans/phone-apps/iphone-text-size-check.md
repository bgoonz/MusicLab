# iPhone: the app at your text size (a five-minute check)

> **Archived 29 December 2026.** Passed on Bryan's iPhone ([his answers](../../completed-owner-tasks-2026-12-16.md)).

Phone app plan task [M8](../../../plans/phone-apps/professional-phone-app.md#wave-2-the-habits-of-an-iphone-app-101). Needs the first
TestFlight build with M8, which the orchestrator uploads.

## What changed

- The app's text follows the iPhone's text size (Settings › Accessibility › Display & Text Size › Larger
  Text), as Bryan decided ([decision 3](../../../plans/phone-apps/professional-phone-app.md#decisions-for-bryan)). At the default
  size the app looks exactly as before.
- Page text grows to at most twice its size. The top bar (with Share and ?), the tab bar and a tool's own
  bar (its title, Settings, Reset, Full screen) grow at most 1.35 times, so their buttons stay on one row.
- Tools themselves (inside the tool's box) don't follow yet. The website doesn't change.

## The check (about 5 minutes)

1. **Your own setting.** Open the app as you normally use it and look at Library, Community, Templates,
   Settings and one tool. Expected: nothing looks different from the build before. If anything does, write
   down which page.
2. **The largest size.** Settings › Accessibility › Display & Text Size › Larger Text: turn on Larger
   Accessibility Sizes and drag the slider all the way right. Go back to the app (no restart needed; if the
   text didn't change, close the app and open it again, and write that down). Look at the same pages.
   Expected: page text is much bigger and wraps; nothing runs off the right edge; the tab bar's four
   labels fit under their icons on one line; Share and ? sit in the top bar; the tool's bar keeps its
   buttons on one row; the last thing on each page can be scrolled clear of the tab bar. The tool itself
   stays at its usual size.
3. **Put it back.** Drag the slider back to where it was (the middle mark is the default) and turn Larger
   Accessibility Sizes off if it was off.

Write down anything clipped, overlapping or hard to tap, with the page and a screenshot.
