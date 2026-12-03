# UX, onboarding and accessibility

Proposals for how the app feels to use: first visits, help, layout on phones, and accessibility.
Shipped so far: the 2 December redesign (sidebar, Library, Templates page, Calendar), page tips behind
a "?" in each page's corner, Guides, phase 20's keyboard, screen-reader and phone fixes, and No AI mode.

Sources: [Apple design report](../ideation/reports/Apple%20intuitive%20design%20principles.md) (A),
[UI improvements](../ideation/ui-improvements.md) (U), [roadmap](../roadmap.md) (R),
[session handoff](../session-handoff.md) (H). Status: **Open** unless marked.

## Quick fixes (A, "do first")

Fixes 1, 2 and 4 are in [Workshop and AI generation](workshop-and-ai-generation.md); 5 and 6 are in
[practice planning](practice-planning-and-progress.md). The rest:

- **Stale help text and the `/templates` 404** (A, fix 3; H): **shipped 3 December** (branch
  `claude/project-thread-3m8n5d`): `/templates` is pre-rendered with its own title and is in the sitemap; the
  Library tip says "below the box"; Guides' Good to know says "Sign in (bottom of the sidebar)". Still open:
  a short glossary (tool, template, routine, drill, session) and an end-to-end check that Guides wording
  matches the sidebar.
- **One quiet "saved on this device" status** (A, fix 7) instead of repeated "Sign in to keep…" notes;
  ask once, at the first saved tool or finished routine.
- **Ask for the mic and calibrate only when it matters** (A, fix 8): no calibration bar by default; one
  sentence of purpose with the browser prompt; a calibration tip only in timing tools, or when the
  latency reading suggests it.
- **Escape closes the OpenRouter key guide** when it opens from a signed-out Build (H): **shipped 3 December**
  (same branch); the generate e2e test checks it and that the typed request is kept.

## Larger changes (A, bets)

- **Tips triggered by what people do** (bet 1): a host tip registry, each tip with an eligibility rule,
  an event that retires it for good, one or two sentences, a "Show me" button and an inline place. At
  most one tip a day across the app. "How to use this page" stays behind the "?".
- **Undo instead of "Are you sure?"** (bet 6): deletes happen at once with an Undo toast and go to a
  30-day Recently deleted area (tools, routines, calendar blocks, lessons).
- **Main knobs and safe defaults** (bet 2): see [tool data and the bridge](sdk-tool-data-and-host-bridge.md).
- **A design habit** (bet 5): many rough variants of a new screen, tried on a phone on a music stand,
  keep three, refine one; check each screen for empty, loading, error and signed-out states; watch
  three musicians try a first visit once a month.

## Phones and layout (U)

The 30 November and 2 December work fixed the issues in [UI improvements](../ideation/ui-improvements.md)
(header, Library prompt, section headers). Keep its checklist as the standard for new screens:
320, 390, 768 and 1440 px; both themes; no horizontal overflow; nothing hidden behind the phone
keyboard; tools inside the sandbox checked too, not only the app. **Open:** a check on real phones
(R20 lists iOS and Android audio, Bluetooth and MIDI disconnects, and screen readers as a release
checklist).

## Help and guides

- **Embedded product demo on About** (R18): **shipped** as a live Interval Ear Trainer (decision 2).
- **A first-visit path** (R, `feature/guided-experience`): **shipped** as Guides and page tips.
