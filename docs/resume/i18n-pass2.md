---
status: paused
updated: 2026-12-18T23:10:00Z
session: i18n pass 3 (claude/i18n-pass3)
branch: claude/i18n-pass3
worktree: .claude/worktrees/angry-wright-67f824
---

# i18n second pass: tool copy, Community, templates

## Goal

fr, de, es, pt and ja show no musician-facing English on Library, Templates, Community and the tool page, except
what the glossary keeps English (tool names, brand). Plan and glossary: [docs/plans/i18n.md](../plans/i18n.md),
inventory under "Second pass".

## Next

Group 5 is done except `sandbox/MediaPanel.tsx`: wrap it once Song Studio 3 merges and releases it (a short
follow-up). When U8 (`claude/u8-one-press`) merges, run
`npx tsx scripts/i18n.ts apply` with an empty `{}` file to drop its five unused texts. Groups 7 and 8 wait for
Bryan ([E29](../human-tasks.md)). This session can't copy `.env` into a deploy worktree: merge into main, then ask
the orchestrator to deploy. Method: wrap with `t()`, `npx tsx scripts/i18n.ts todo <file>`, translate by hand,
`apply`, `npx vitest run apps/web/src/i18n`; `tests/e2e/languages.spec.ts` checks pages in es-ES and ja-JP.

## English left on screen in fr/de (17 Dec), in order

Deliberately English: tool titles, "Practice Lab", Community titles/descriptions/names/reviews (user text), note
names, admin controls. Missing:

1. Template descriptions, category badges, card category (done, live in app `9af795d5`).
2. Tool-page chrome in `sandbox/`: done, live in app `3505a779` (36 new texts; the rest already existed).
3. Template `instructions` ("How to practice", 26; `ToolIntro.tsx`): done 18 Dec, commit `edc1019d`.
4. (done 18 Dec, live in `6efc8c9d`) Community: CommunityPage, CommunityToolPage, Ratings, PublishPanel, ReportForm, blocking, RatingBadge (~190),
   INSTRUMENTS/LEVELS enums, dates without `intlLocale()`.
5. (done 18 Dec except MediaPanel) Tool-page host panels: Takes, Markers, Looper, Video, MicTiming, OutputTiming,
   RecordInputPicker, and the output phrases in `services/output-device.ts` (93 texts).
6. (done 18 Dec, merged `b74796fc`) `/videos` (YouTubeLibraryPage and `videos/`, 114).
7. Inside the tool iframe: SDK controls, then 285 settings labels/help/options (needs the sandbox `lang`).
8. Pictures: card and practice-page images are English screenshots; re-shoot per language or keep.

## Done

- Group 1: the 26 template descriptions (Templates cards, tool page header, Library suggestion, search) and the
  category badges (TIME, PLAY…) and card category, in all five languages. Descriptions are read from
  `templates/*.html` by `i18n/shared.ts`, so editing a description makes the catalog check ask for it again.

- Group 2 (17 Dec): `tool-bar.tsx`, `ToolFrame.tsx` (bar, confirm dialogs, listening pills, mic notes, failure titles), `Interrupted`, `MicBlocked` (new `micBlockedNote` in `services/mic-access.ts`: the tool still gets English `micBlockedText`), `ToolTrouble`, `TunerDialog`; notes in `services/phone-sound.ts` and `keep-data.ts` are `msg()` and shown with `t()`. Words only. Checked in fr and de headless on `/practice/interval-ear-training`.

- Group 3 (18 Dec): the 26 "How to practice" texts, read from the manifests by `i18n/shared.ts`. In-tool button
  names stay English in quotes («Start», “Start”, « Start », „Start“, 「Start」), as in the first pass.
- Guides (18 Dec): `guides/messages.ts` marked with `msg()`, shown with `localize()`/`t()`; the guides FAQ and the
  glossary (protocol package) listed in `shared.ts`. App buttons not yet translated (Workshop, Lessons) stay
  English in bold. The developer guide's body stays English. Commit `da66235a`.

## Tried

- `e2e:changed` under load failed 4 specs (community 664, looper-overdub 469, merge-transcribe-helper 122, score-player 220) that all pass alone: load flakes.
- `community.spec.ts:308` ("open-copy" after goBack) fails about 1 run in 3, on main before this merge too: an older flaky test, not from i18n.

## Files

- `apps/web/src/i18n/shared.ts`, `locales/*.ts`; `library/ToolCard.tsx`, `TemplatesPage.tsx`, `LibraryPage.tsx`;
  `tool/ToolPage.tsx`.

## Leave alone

- Song Studio 3 holds `templates/song-studio.html`: if it changes that template's description or instructions,
  the catalog check asks for the new translation (`npx tsx scripts/i18n.ts todo`).

- `templates/` (U3 stage B holds it): manifest text is translated from the web side, never in the template.
- Titles (tool names), user-written Community text, admin pages.

## Needs a person

- none

## Verify

- `npx vitest run apps/web/src/i18n` passes.
- Headless Playwright, `locale: "de-DE"`, `/templates`: badges ZEIT/MIT, German descriptions.
