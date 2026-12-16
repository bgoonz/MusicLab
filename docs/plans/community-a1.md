# Community A1: the Community path and the keyboard (pass 3)

**Status, 16 December 2026:** live. Merged at `38b1baa1` and in the 15 December release (`079cd60c`). The write-up is in [the archive](../archive/archive-community-a1.md).

## Still to confirm on a phone

Not reproduced signed in on a device. On a TestFlight build that contains this (36 or later), signed in: Community, open a tool, then go back, a few times, with and without rotating. If a page is still blank, read `document.documentElement.dataset` (restarts) and `className` (`keyboard-open`) in Safari's Web Inspector.

The five cable checks in the [pass 3 report](professionalization-pass-3.md#the-blank-community-page-on-build-34) are still the way to separate the causes. The fixes do not depend on that confirmation.
