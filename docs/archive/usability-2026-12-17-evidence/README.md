# Usability investigation, 17 December 2026: the evidence

Working notes behind [the intuitive app plan](../plans/tools-and-templates/intuitive-app.md). Written by three Sonnet subagents, so treat
each line as a lead to check, not a fact. The plan says which ones were checked by hand.

- [App patterns](app-patterns.md): words, navigation, overlays, saving, step counts, the Settings and tool page order.
  A static read of `apps/web/src` without Admin.
- [Tool inventory](templates-inventory.md): start, stop, tempo, settings, feedback, keys and microphone in all 26
  templates, with file and line. A static read.
- [Page measurements](page-measurements.md): 47 pages at 1280x800 and 375x812, and what pressing Start did. Headless
  Chromium, muted, signed out, dev server.
- `audit.mjs.txt`: the script that measured them, kept as the starting point for the plan's U7.

Known limits: the "filled buttons" count includes note and key buttons; the script pressed the wrong control in Looper,
Loop a Passage, Song Studio, Trade Fours, Sing-Back and Staff Writer; the community tool page was a fixture. The
screenshots were not kept.
