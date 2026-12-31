# 2026-12-17: U2 one tool page

Package U2 of the [intuitive app plan](../../archive/plans/tools-and-templates/intuitive-app.md#u2-one-tool-page-l-after-u1-done-17-december), built by an Opus 5.5
session (`u2-one-tool-page`) on branch `claude/upbeat-elbakyan-61e20f`, merged into main as `6653ca80`, rollback row
`2c0de0ef`. **Live in app `3ebeffa2`** (17 Dec 21:08 UTC), shipped by the Song Studio 2 session with its sandbox
`5b03f5b7` and Worker `3ebeffa2` (the new app needs that sandbox first, so this session's own app deploy was stopped
before upload). Golden path 20 of 21: all Chromium and WebKit pass; "Loop a Passage, my recording" fails in automated
Firefox, a Song Studio 2 issue that session is fixing. Its full suite on `3ebeffa2`: 1,004 passed, 8 failed under
load and passed alone.

## What changed

1. **One component for all four addresses.** `tool/ToolPageLayout.tsx` draws the page around a tool at `/t/:id`,
   `/templates/:file`, `/practice/:slug` and `/community/:id` (ToolPage, PracticePage, CommunityToolPage), web and
   iPhone app. The address only decides which commands apply.
2. **One bar:** back, name (the page's only `<h1>`), Settings (where the SDK panel exists: phones), Reset, Full
   screen, Share, ⋯. The bar parts go into `ToolFrame` as `bar` (lead and tail, `sandbox/tool-bar.tsx`). Phones
   keep the icon bar (44 px squares); the back link is in the app's top bar under 961 px.
3. **⋯ menu** (`tool/ToolMenu.tsx`, order in `tool/commands.ts`): Customize, Add to your tools, Publish, Export,
   Open tuner, About this tool, Report, Block, Delete, leaving out what doesn't apply. Delete sits after a rule.
4. **Share** is one panel (`tool/SettingsLink.tsx`): the link, a "With my settings" switch (with the settings form
   when on), Copy, the system share sheet. It replaces "Link with settings" and the community page's Copy link.
5. **Add to your tools** works on a template without changing it first (`tool/add-template.ts`, a copied version
   labelled "Added from Templates").
6. **One Publish form.** The card menu's Publish opens the tool page's form (`/t/:id#publish`); it no longer
   publishes without category and instrument.
7. **About this tool, under the tool:** How to practice, description, accuracy link, badges, (publish form, ratings,
   related practice), as text in the page. On the iPhone app it stays the "About this tool" sheet; ⋯ › About opens
   it there and scrolls to it on the web.
8. **No jump.** What sits under the tool waits until the frame knows the tool's height (`data-height-pending`,
   4 s at most), so it appears once instead of moving when the frame settles; the prerender snapshot drops the
   attribute so search engines get the text. Beside a video (side layout) the bar turns to icons in its column
   (container query), and on phones the listening sign keeps Stop on one line, so the bar stays one row.
9. 17 new strings in es, pt, fr, de, ja; 12 unused ones dropped.

## Measurements

- **Tool top at 1280x800:** `/templates/standard-metronome` bar at y = 41, tool at y = 90 (was 293 to 444 px down,
  plan finding 3). The test checks bar and tool ≤ 200 for the daily five on `/templates/…` and `/practice/…`.
- **No scrollbar inside the tool** at 1280x800 for the daily five (Standard Metronome, Chromatic Tuner, Chord
  Play-Along, Loop a Passage, Looper Pedal).
- **Layout shift** (`npm run test:layout-shift`, 22 pages, limit 0.1): highest 0.053 (`/practice/online-looper-pedal`);
  `/community/…` 0.023 (it was 0.155 before item 8 was added).
- **One test walks all four addresses** and finds the same bar: `tool-back`, name, `tool-reset`,
  `tool-full-screen`, `tool-share`, `tool-menu` (`tests/e2e/u2-one-tool-page.spec.ts`).
- iPhone: `tests/app/app-build.spec.ts` "About this tool opens as a sheet, from the row and from ⋯" passes, and the
  bar stays under 80 px at the largest accessibility text size.

## Tests

- `npm run checks`: passed on the merged branch (a first run timed out in `tuner.test.ts` and `looper-echo.test.ts`
  at load average 16 to 19; untouched files, both pass alone and on the rerun).
- Full Playwright suite on spare ports (5731/5732): 1001 passed, 1 failed under load (`looper-trim-end.spec.ts:66`),
  passing alone. After merging the newest main (Song Studio 2): its 9 changed specs, 67 tests, passed.
- `npm run test:app` (app build): 40 passed. Search-page tests (`public.spec.ts`) pass.
- Specs now open ⋯ items with `fromMenu(page, "<testid>")` (`tests/e2e/helpers.ts`).

## Screenshots

![tool page, desktop 1280x800](../../archive/u2-one-tool-page-shots/desktop-metronome.png)

![tool bar, phone 375](../../archive/u2-one-tool-page-shots/phone-bar.png)

![Share panel](../../archive/u2-one-tool-page-shots/share-panel.png)

## Notes

- Desktop has no Settings button in the bar: a tool's settings stay in its own closed Settings section; the bar's
  Settings appears where the SDK panel exists (phones).
- No host↔sandbox message changed (iOS 1.0 (29)).
