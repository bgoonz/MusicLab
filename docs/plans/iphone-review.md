# iPhone website review (6 December 2026)

How every page and tool of the **website** looks in iPhone Safari (not the Capacitor app), and what was
fixed. Bryan's report: "the question mark icon is an oval rather than a circle, stuff like that."

## How it was checked

- **Browser:** Playwright **WebKit** (Safari's engine) with Playwright's iPhone profiles: touch, mobile
  viewport, `pointer: coarse`. iPhone SE (375×667), iPhone 15 (393×659 visible), iPhone 15 Pro Max
  (430×739), iPhone 15 landscape (734×343 visible). Light and dark (`prefers-color-scheme`). Signed out.
- **What:** 24 app pages (Library, Your tools, Workshop, Templates, Community, Settings, Feedback (twice),
  About, Guides, a guide, Terms, Privacy, Live, Calendar, Lessons, Add a lesson, YouTube library, a
  routine, Admin, 404, a missing tool, a template tool page, the template edit page), all **40** public
  templates under `/practice/*` running in their sandbox frame, and 11 pop-up flows (menu, sign-in, the
  "?" tip on two pages, Share, banner More, Full screen, community tool, Workshop typing, a tool's
  Advanced, ratings). 4 views each: **289 screenshots**, every one looked at (pages and pop-ups by the
  reviewing session, the 40 tools by two reviewer agents, with the main claims re-checked).
- **Measured in every view, page and tool frame:** sideways overflow, elements past the right edge,
  fields under 16px, round buttons that aren't round, buttons under 32px, selects with the native look,
  console errors (none locally; the live check found item 26).
- **Not covered:** a real iPhone (Playwright WebKit renders native controls the macOS way, so the native
  select and date styling was judged from what iOS is known to do); Safari's toolbar showing and hiding;
  signed-in pages (Your tools with tools, Publish, Admin content); the feedback form, which isn't set up
  on a local copy. The harness lives in `.cache/iphone/` (git-ignored); the screenshots are in the shared
  session-notes folder, `iphone-review/before` and `after`.

## Findings

Screenshot names are `<page>--<view>.png` (views: `i15`, `se`, `i15-dark`, `max`, `land`).

| # | Page or tool | Issue | Screenshot | Severity | Fix |
|---|---|---|---|---|---|
| 1 | Every page with a page tip (all but legal/404) | The "?" page-tip button is a 26×44 oval: the touch rule `button { min-height: 44px }` stretched its height but not its width. Open, it's a black (dark: white) oval. | `library--se`, `dialog-page-tip--i15` | High | Fixed. `global.css`: on touch screens the "?" keeps 26×26 (`min-height: 0`, `aspect-ratio: 1`, `flex: none`) and gets an invisible 44px ring (`::after`) as its finger target. |
| 2 | Settings → AI | The "Which model should I use?" "?" is a 28×44 oval, same cause. | `settings--i15` | Med | Fixed in `ModelGuide.module.css`, same way. |
| 3 | All app pages | Fields at 15px (the root size): the Workshop prompt, Add a lesson, Settings fields and selects, the Templates and Your tools searches, the review box under every tool, Community filters. iPhone Safari zooms the page in when one gets focus. | `settings--i15`, `lesson-new--se` | High | Fixed. `global.css`: on touch screens every text field, select and textarea is at least 16px. Desktop keeps 15px. |
| 4 | All app pages and all 40 tools | Selects drawn by iOS (grey, its own arrow, padding ignored); text fields get iOS's inner shadow. 75 different selects, in 38 tools and 3 pages. | `settings--i15`, `practice-interval-ear-training--i15` | Med | Fixed. On touch screens selects and text fields drop the native look (`appearance: none`) and selects get a drawn chevron (theme-coloured), in `global.css` and the SDK's `ui/styles.ts`. |
| 5 | Every page | With the menu open, the page's Share and "?" buttons float above the dimmed backdrop. | `dialog-menu-open--i15` | Med | Fixed. `Sidebar.module.css`: the header's stacking level rises above them while the menu is open. |
| 6 | Practice pages, Templates, Community, Library | The breadcrumb or eyebrow runs under Share; long titles run under the "?" (e.g. "Online Drum Machine for Practic…", "Polyrhythm Trainer – 3 Against 2, 4…"). | `practice-online-drum-machine--se`, `practice-polyrhythm-trainer--i15` | Med | Fixed. On phones the first line (breadcrumb, eyebrow, or a leading h1) stops 104px short of the corner, and the round "?" (item 1) no longer reaches the title's first line. |
| 7 | Workshop (`/new`), template edit page | The "?" sits on the corner of the prompt box. | `workshop--i15`, `template-edit--i15` | Med | Fixed. On phones the Workshop page leaves 52px at the top for it. |
| 8 | Every page with a tool | The ten "Rate this tool" buttons are 24–26px wide at 375–393px. | `practice-interval-ear-training--se` | Med | Fixed. `Ratings.module.css`: two rows of five up to 420px. |
| 9 | Share button | 58×28 tap target. | all pages | Low | Fixed. Invisible ring to 44px tall (size unchanged). |
| 10 | Site banners | The More link and × got the 44px minimum, which pushes one-line banner text below the icon's line (wide phones, landscape). | `practice-online-drum-machine--land` | Low | Fixed. `SiteBanner.module.css`: they keep their size with a larger invisible target. |
| 11 | Drum machine, Polyrhythm, Rhythm reading, Chord play-along, Jam tracks, Wait mode, Silent bars | "Tap tempo" spills past its pill: the button shrank in its row while its label can't wrap. | `practice-online-drum-machine--se` | Med | Fixed in the SDK: `lab-tempo .lab-tempo-tap { flex: none }`. |
| 12 | Scale and mode ear training | Overflows 5px at 375px: the long Scales select won't shrink, cutting off the answer buttons and Advanced. | `practice-scale-and-mode-ear-training--se` | Med | Fixed. SDK `select { max-width: 100% }`; the template's `.field` and its select can shrink. |
| 13 | All tools with Advanced (33) | The Advanced summary is a ~24px tall target. | any tool `--i15` | Low | Fixed. SDK: `summary` gets 10px vertical padding on touch screens (about 44px). |
| 14 | Chord voicings (◀ ▶), Practice timer (− +1), One-minute changes (⇄) | One-symbol buttons become wide pills (50–60×44) next to round ones. | `practice-chord-voicings-guitar-ukulele-piano--i15` | Low | Fixed in each template: no side padding on touch screens, so the 44px minimum makes them round. |
| 15 | Key dialog (Settings → OpenRouter key) | `max-height: 100vh` is taller than the visible area when Safari's toolbar shows. | code | Low | Fixed: `100dvh`, with `100vh` as the fallback. |
| 16 | All pages and tools, landscape | The header and two banners take about 190 of the 343 visible pixels, so a tool starts below the fold. | `*--land` | Med | **Not fixed.** The banners close with ×, and making them smaller is a design decision (banner layout, copy length). Item 10 fixes their alignment. |
| 17 | Interval, Chord, Functional ear training; Video loop | Disabled answer buttons are very faint, in both themes. | `practice-functional-ear-training--i15-dark` | Low | Not fixed: the same on desktop, a design choice rather than an iPhone problem. |
| 18 | Sight-reading test, Song chord map, Transcribe by ear, Scale ear | 100–170px of empty space inside the frame under the content. | `practice-sight-reading-level-test--i15` | Low | Not fixed: the tools' own layout, the same on desktop. |
| 19 | Accidental practice | An empty bordered box below the answers. | `practice-accidental-practice--i15` | Low | Not a bug: the staff shows only after an answer (`hidden` until then). |
| 20 | Calendar | "Start the 10-minute warm-up" breaks at the hyphen ("warm-" / "up") at 375–393px. | `calendar--se` | Low | Not fixed (cosmetic). |
| 21 | Random chord progression | At 393px the Key and Chords selects in their two-column grid truncate their value ("Any common ke…"). | `practice-random-chord-progression--i15` | Low | Not fixed: truncation with the full value on tap is how a select behaves; at 375px they stack. |
| 22 | Vibrato and range | The pitch graph's top and bottom labels touch the canvas edge. | `practice-vibrato-and-vocal-range-test--i15` | Low | Not fixed (cosmetic, same on desktop). |
| 23 | Piano tools | Black keys are 18–24px wide. | `practice-piano-keyboard-notes--se` | Low | Not fixed: a real keyboard's proportions; the keyboard already shows one octave at a time on phones. |
| 24 | Polyrhythm | The first dot on "your" row (thick dashed border) looks broken in WebKit. | `practice-polyrhythm-trainer--i15` | Low | Not fixed (how WebKit draws a thick dashed circle). |
| 25 | Library, Templates | Some card pictures are blank in full-page screenshots. | `templates--i15` | — | Not a bug: lazy-loaded images below the fold. |
| 26 | Every practice page (Safari only) | The tool frame threw `SyntaxError: The string did not match the expected pattern` while loading: its "ready" broadcast to each allowed origin hit `capacitor://localhost`, which WebKit rejects. Found in the live check. | live `practice-*` | Med | Fixed (`de0a14d`): each post is tried on its own. |

No page or tool scrolled sideways at 375px other than item 12, and no console errors came up.

**After the fixes** (same 295 views): no oval buttons (22 before), no field under 16px (54), no native
select (96), no sideways overflow; the only small targets left are buttons whose drawn size is small but
whose finger target is the invisible 44px ring (the "?", Share, banner More), and piano keys and frets.
Desktop (Chromium, 1280px) checked on the drum machine, Polyrhythm and Scale ear: unchanged. Untyped
`<input>`s in tools keep the native look: the SDK only restyles the fields it already draws.

## Checks added

`tests/e2e/iphone.spec.ts` runs in WebKit as an iPhone SE: no sideways scrolling on 21 app routes and on
every available template's `/practice` page (page and tool frame); the "?" and the model-guide "?" are
round; no field under 16px on Settings, Workshop, Add a lesson, Templates, Community, a practice page and
inside a tool.

## Release

Live 7 December 2026: app `3e5a31e` (Firebase Hosting), sandbox `d8aaa406` (from `3e5a31e`), then
`658d63bd` (from `9a753b3`, item 26). Rollback: app `3d50a63`, sandbox `6d633939`.

## Part 2: every iOS browser, short screens, mobile first (7 December 2026)

Bryan: "Not just safari", then "I just want the website to look like it was designed mobile first."
Every iPhone browser (Chrome, Firefox, Edge, in-app browsers) is WebKit underneath; what differs is
the bars around the page, so the visible height. Added views: **h560** (375×560, an in-app browser with
both bars), **h660**, **h720** (393 wide), and **chr** (Chromium, Pixel 7 at 393×760, the Android
cross-check). Chromium drew every page and tool the same as WebKit; no engine-only bug was found.

Source column: **all** = every view; **short** = h560/h660 (the in-app browsers); **iPhone** = found on
Bryan's own phone.

| # | Page or tool | Issue | Source | Severity | Fix |
|---|---|---|---|---|---|
| 27 | Every page | Two banners took 175px: on a 560–660px screen the title started at ~280 and a tool at ~470 (item 16). | short | High | Each banner is one 48px row on phones (text cut with "…", More opens the rest); the title starts at ~170. |
| 28 | Every tool page | Breadcrumb, title, a description, category and badges came before the tool. | all | High | On phones the title stays above the tool; the description, category and badges move just under it. |
| 29 | Every tool | Tool bar (Open tuner, Reset, Full screen) wrapped to two rows at 375. | all | Med | One slim row on phones. |
| 30 | Full screen, every tool | The Exit bar and the Reset bar were two rows, and the tool's last row sat under the iPhone's rounded corners and home bar. | iPhone | High | One bar (title, Reset, Exit full page); a 24px gap at the bottom on touch screens. |
| 31 | All dialogs (sign-in, key, tuner, calendar, confirm) | Centred cards, buttons mid-screen. | all | Med | Bottom sheets on phones (full width, from the bottom, 24px under the buttons). The menu, help panel and live call also keep 20–24px off the bottom. |
| 32 | Help panel ×, key dialog ×, Workshop picture ×, calendar mini-month days, Settings "AI" pill | Stretched into ovals or tall rectangles by the 44px touch minimum (as item 1). | all | Med | Keep their drawn size with an invisible 44px ring; pills get a minimum width. |
| 33 | Settings, Account and other sentences | Inline link buttons ("Sign in with Google") opened 44px gaps inside paragraphs. | all | Low | Inline link buttons keep the line height, with a ring as the target. |
| 34 | App pages | Squeezed desktop layouts: Settings nav in two wrapped rows, small checkboxes, Templates cards 245px tall (3 a screen), Calendar view switch, Community filters, Library and Workshop buttons, Terms/Privacy with no paragraph spacing. | all | Med | Phone layouts (≤720px) for each: scrolling pill rows, 22px checkboxes in 44px rows, compact template rows (~6 a screen), full-width main buttons, segmented calendar switch, readable legal text. |
| 35 | All tools (SDK) | Main controls small: Play 64px, tempo slider ~110px, Start/Check ordinary pills, sliders different in Safari and Chrome, only the word "Advanced" tappable. | all | High | On phones: Play 76px, tempo control full width (52px steppers), primary buttons 52px, one 28px slider thumb in every engine, the whole Advanced header tappable, answer grids 52px. |
| 36 | 26 templates | Start squeezed beside selects, answers in loose columns, narrow sliders, empty lines holding space. | all | Med | Per-template phone blocks: Start on its own row, answers two or three per row at 52px+, sliders full width, empty status lines collapse (no copy or behaviour changed). |
| 37 | Gap Click Ramp | No sound on Bryan's iPhone. | iPhone | — | **Not a bug:** the sound was going to Bluetooth headphones. The SDK change made while checking stays (audio also resumes on a finger lift, click or after an interruption), which is harmless. |
| 38 | Every page, after moving between pages | The ← back arrow sat on the title or breadcrumb (it only shows after in-site navigation, which the sweeps never did). Tapped, it stayed filled black. | iPhone | High | Phones start the page below the ←/Share/? row; ← and ? hover fills only with a real pointer. |
| 39 | Banners, opened with More | The text squeezed into a ~110px column beside Give feedback and ×. | all | Med | On phones the text takes the row and the action moves under it. |
| 40 | Confirm and calendar sheets; dialogs held sideways | Small Cancel/OK pushed right; in landscape a dialog ran past the screen's bottom. | all | Med | Two big equal buttons on phones; dialogs scroll inside a short screen. |

Not changed (proposals): Gap Click Ramp's tap pad is below the fold while playing on small phones (Full screen shows it); Templates "Recently opened" strip; Community two-up compact cards; Calendar
planner in a collapsible panel; Workshop on phones with the tool first and the prompt in a bottom sheet;
Rhythm reading's timing chart folded under "Your timing"; answer buttons shown only after Start (interval
and chord ear); a larger staff on touch screens for Key signature (`lab-staff-input` scale); slider fill
in Safari/Chrome (needs the elements to set a fill value); pitch-trace labels cut at the edges (item 22).

Checks added to `tests/e2e/iphone.spec.ts`: full page is one bar and leaves the bottom clear; dialogs
are bottom sheets.
