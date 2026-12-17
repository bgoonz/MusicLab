---
status: paused
updated: 2026-12-17T19:20:00Z
session: i18n pass 2 (claude/i18n-pass2)
branch: claude/i18n-pass2
worktree: .claude/worktrees/i18n-pass2
---

# i18n second pass: tool copy, Community, templates

## Goal

fr, de, es, pt and ja show no musician-facing English on Library, Templates, Community and the tool page, except
what the glossary keeps English (tool names, brand). Plan and glossary: [docs/plans/i18n.md](../plans/i18n.md),
inventory under "Second pass".

## Next

Group 1 is merged (`0d3e2246`) and goes live with U3 stage B's deploy (row `9af795d5`, `710bdfcc`); no separate
deploy. Once `/deploy-meta.json` shows `710bdfcc` or later, open `/templates` with `locale: "de-DE"` and check
the ZEIT badge and German descriptions. Then group 2: wrap `apps/web/src/sandbox/` tool chrome (tool-bar.tsx,
ToolFrame.tsx bar, states, dialogs, mic notices, ToolTrouble, Interrupted, MicBlocked, TunerDialog; about 60
strings) in a new worktree from main, `npx tsx scripts/i18n.ts todo <file>`, translate by hand, `apply`.

## English left on screen in fr/de (17 Dec), in order

Deliberately English: tool titles, "Practice Lab", Community titles/descriptions/names/reviews (user text), note
names, admin controls. Missing:

1. Template descriptions, category badges, card category (done, group 1).
2. Tool-page chrome in `sandbox/` (~60).
3. Template `instructions` ("How to practice", 26; `ToolIntro.tsx`).
4. Community: CommunityPage, CommunityToolPage, Ratings, PublishPanel, ReportForm, blocking, RatingBadge (~190),
   INSTRUMENTS/LEVELS enums, dates without `intlLocale()`.
5. Tool-page host panels: Takes, Markers, Looper, Media, Video, MicTiming, OutputTiming, RecordInputPicker (~250).
6. `/videos` (YouTubeLibraryPage, ~60).
7. Inside the tool iframe: SDK controls, then 285 settings labels/help/options (needs the sandbox `lang`).
8. Pictures: card and practice-page images are English screenshots; re-shoot per language or keep.

## Done

- Group 1: the 26 template descriptions (Templates cards, tool page header, Library suggestion, search) and the
  category badges (TIME, PLAY…) and card category, in all five languages. Descriptions are read from
  `templates/*.html` by `i18n/shared.ts`, so editing a description makes the catalog check ask for it again.

## Tried

- `community.spec.ts:308` ("open-copy" after goBack) fails about 1 run in 3, on main before this merge too: an older flaky test, not from i18n.

## Files

- `apps/web/src/i18n/shared.ts`, `locales/*.ts`; `library/ToolCard.tsx`, `TemplatesPage.tsx`, `LibraryPage.tsx`;
  `tool/ToolPage.tsx`.

## Leave alone

- `templates/` (U3 stage B holds it): manifest text is translated from the web side, never in the template.
- Titles (tool names), user-written Community text, admin pages.

## Needs a person

- none

## Verify

- `npx vitest run apps/web/src/i18n` passes.
- Headless Playwright, `locale: "de-DE"`, `/templates`: badges ZEIT/MIT, German descriptions.
