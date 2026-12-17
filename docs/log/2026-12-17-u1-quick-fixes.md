# 2026-12-17: U1 quick fixes

Package U1 of the [intuitive app plan](../plans/intuitive-app.md), built by a Sonnet 5.5 session (`u1-quick-fixes`)
on branch `claude/quizzical-shtern-c31692`. Not merged, not deployed: an Opus review comes first.

## What changed

1. **Customize is quiet.** On the tool page (`/t/:id`, `/templates/:file`) the Customize / Change with AI button
   was the filled accent button; it is now outlined like Export. The public practice page already had it outlined
   ("Customize with AI"), so nothing changed there; the test covers both. (`tool/ToolPage.tsx`)
2. **The "?" covers nothing.** On screens over 960 px the "?" (and Share on public pages) float over the page's
   top-right corner, where Export sat at 1100 to 1280 px. The buttons beside the title now keep 38 px clear (102 px
   where Share shows), so nothing is covered at any width. Under 961 px they were already in the top bar.
   (`global.css`; confirmed by measuring: at 1280 px the "?" sat on Export's last 26 px.)
3. **`priceLabel` shows nothing for a negative price.** OpenRouter's router models report -1000000; the label
   was "$-1000000/$-1000000". (`workshop/ModelGuide.tsx`, now exported for its test)
4. **"Practiced" reads the practice record.** The Library, Your tools and Templates cards say "Practiced {when}"
   only when a free-play sitting is recorded for that tool, otherwise "Opened {when}". The finding "even one that
   failed to load" was **confirmed**: `PracticePage` remembered the tool as opened as soon as its manifest was
   known, before the tool downloaded, so a failed load still counted. It now waits for the tool. (`services/practiced.ts`,
   `library/useLastPracticed.ts`, `ToolCard`, `TemplatesPage`, `LibraryPage`, `YourToolsPage`, `PracticePage`.)
   The tool page (`/t/:id`, `/templates/:file`) already waited for the load.
5. **Settings order:** Account, Practice, Appearance, AI, Timing, Your data, Beta features, Delete, and the side
   list has Timing. `/settings#beta` still lands on Beta features. (`app/SettingsPage.tsx`, `.messages.ts`)

New string: "Opened {when}" (all five languages). "Timing" was already in the catalogs.

## Tests

- `tests/e2e/u1-quick-fixes.spec.ts` (14 tests): quiet Customize on both pages; "?" against Export and Customize at
  1280, 1100, 961, 768 and 375 px, and against Share on a practice page; "Practiced" after five minutes in the
  metronome vs "Opened" for a tool only opened; a failed load is not recorded as opened (fails without the fix);
  Settings section order, side list, the Timing link and `/settings#beta`.
- `workshop/model-choices.test.ts`: `priceLabel` and no `$-` in any menu. `services/practiced.test.ts`: the record
  lookup and `lastUse`.
- `tests/e2e/resume.spec.ts` changed: two assertions expected "Practiced just now" after only opening a tool; they now
  expect "Opened just now".

## Screenshots

Desktop 1280 px, the "?" clear of Export and Customize quiet:
![tool page, desktop](../investigations/u1-quick-fixes-shots/question-mark-desktop.png)

Phone 375 px (the "?" is in the top bar; Customize and Export follow the tool):
![tool page, phone](../investigations/u1-quick-fixes-shots/question-mark-phone.png)

Other widths: [1100](../investigations/u1-quick-fixes-shots/question-mark-laptop.png),
[961](../investigations/u1-quick-fixes-shots/question-mark-narrow-desktop.png),
[768](../investigations/u1-quick-fixes-shots/question-mark-tablet.png).

Cards: "Practiced just now" on a tool played for five minutes (a tool only opened says "Opened"):
![templates cards](../investigations/u1-quick-fixes-shots/cards-practiced-opened.png)

Settings, desktop and phone:
![settings desktop](../investigations/u1-quick-fixes-shots/settings-desktop.png)
![settings phone](../investigations/u1-quick-fixes-shots/settings-phone.png)

(The pictures are made by `U1_SHOTS=<folder> npx playwright test tests/e2e/u1-quick-fixes.spec.ts`.)

## Not done or not checked

- Customize on the Community tool page: there is none in the code (`grep Customize` finds ToolPage and PracticePage only).
- A signed-in account's practice record is read the same way (the `sessions` store), but no signed-in run is
  possible on this Mac (no Java for the emulators).
- Not merged or deployed. Needs a web `app` deploy only.
