# UX, onboarding and accessibility

Proposals for how the app feels to use: first visits, help, layout on phones, and accessibility.
Shipped so far: the 2 December redesign (sidebar, Library, Templates page, Calendar), page tips behind
a "?" in each page's corner, Guides, phase 20's keyboard, screen-reader and phone fixes, and No AI mode.

Sources: [Apple design report](../../archive/ideation/reports/Apple%20intuitive%20design%20principles.md) (A),
[UI improvements](../../archive/ideation/ui-improvements.md) (U), [roadmap](../../archive/records/roadmap.md) (R),
the retired session handoff (H). Status: **Open** unless marked.

## Quick fixes (A, "do first")

Fixes 1, 2 and 4 are in [Workshop and AI generation](../ai-and-money/workshop-and-ai-generation.md); 5 and 6 are in
[practice planning](../practice-and-lessons/practice-planning-and-progress.md). The rest:

- **Stale help text and the `/templates` 404** (A, fix 3; H): **shipped 2–3 December**. `/templates` is
  pre-rendered, the Library tip and Guides name pages as the sidebar does, Guides has a "Words we use"
  glossary, and `guidance.spec.ts`/`tour.test.ts` check help wording against `app/nav.ts`.
- **One quiet "saved on this device" status** (A, fix 7): **shipped 3 December**: one "Saved on this
  device" line under Sign in and a one-time `SignInNudge`.
- **Ask for the mic and calibrate only when it matters** (A, fix 8): **built 3 December**: the
  calibration tip shows only in timing tools, once the mic opens, under the tool; while the browser asks
  for the microphone (and only if it wasn't already allowed), the app says why above the tool
  (`MIC_PURPOSE` in `sandbox/ToolFrame.tsx`; `5b5d7e7`, deployed in `d7b9909`).
- **Escape closes the OpenRouter key guide** (H): **shipped 3 December**: a signed-out Build now opens the
  "Build your first tool" sign-in card, which Escape, ✕ and a click outside close.

## Larger changes (A, bets)

- **Tips triggered by what people do** (bet 1): a host tip registry, each tip with an eligibility rule,
  an event that retires it for good, one or two sentences, a "Show me" button and an inline place. At
  most one tip a day across the app. "How to use this page" stays behind the "?".
- **Undo instead of "Are you sure?"** (bet 6): deletes happen at once with an Undo toast and go to a
  30-day Recently deleted area (tools, routines, calendar blocks, lessons).
- **Main knobs and safe defaults** (bet 2): see [tool data and the bridge](../sdk/sdk-tool-data-and-host-bridge.md).
- **A design habit** (bet 5): many rough variants of a new screen, tried on a phone on a music stand,
  keep three, refine one; check each screen for empty, loading, error and signed-out states; watch
  three musicians try a first visit once a month.

## Phones and layout (U)

The 30 November and 2 December work fixed the issues in [UI improvements](../../archive/ideation/ui-improvements.md)
(header, Library prompt, section headers). Keep its checklist as the standard for new screens:
320, 390, 768 and 1440 px; both themes; no horizontal overflow; nothing hidden behind the phone
keyboard; tools inside the sandbox checked too, not only the app. **Open:** a check on real phones
(R20 lists iOS and Android audio, Bluetooth and MIDI disconnects, and screen readers as a release
checklist).

## Help and guides

- **Embedded product demo on About** (R18): **shipped** as a live Interval Ear Trainer (decision 2).
- **A first-visit path** (R, `feature/guided-experience`): **shipped** as Guides and page tips.
- **Ask about this page** (a chat behind each "?", paid with credits): built and deployed, switched off
  behind the `help` flag. Open items are in the [page help plan](../../plans/product/page-help-chat.md).
