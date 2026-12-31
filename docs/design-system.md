# Design system

One look for the whole site and every practice tool. Started 7 December 2026 from two audits
(the app had ~30 font sizes, 16 corner radii, 19 shadows, ~20 copies of the button and 81 card rules;
tools had their own copy of the colours, 16 radii and 30 font sizes).

**The rule:** a page or tool uses the shared pieces and the tokens below. It doesn't style its own button,
card, header, field, badge, notice or empty state, and doesn't write raw colours, radii, font sizes or
shadows. A module keeps only layout (grid, order, widths) and what is truly unique to that page.

How things behave (one bright button, where Start and Settings go, the words to use, Undo) is in the
[interaction standard](interaction-standard.md). This file is the look; that one is the behaviour.

## Tokens (`apps/web/src/global.css`, `:root`)

| Kind             | Tokens                                                                                                                                                                                                                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colour           | `--bg --surface --surface-2 --sunken --ink --muted --subtle --line --line-strong --accent --accent-hover --accent-ink --highlight --highlight-ink --good --good-soft --good-line --warn --bad --danger --rec --rec-ink --star --backdrop --art-placeholder --panel-*` (all have dark values) |
| Space (4px grid) | `--space-0` 2 · `-1` 4 · `-1h` 6 · `-2` 8 · `-3` 12 · `-4` 16 · `-5` 20 · `-6` 24 · `-8` 32 · `-10` 40 · `-12` 48                                                                                                                                                                            |
| Corners          | `--radius-xs` 4 (marks inside charts) · `--radius-sm` 8 (thumbnails, small chips) · `--radius` 12 (buttons, fields, small cards) · `--radius-lg` 16 (cards, dialogs) · `--radius-xl` 20 (big stages, admin sections) · `--radius-pill`                                                       |
| Type             | `--text-xs` 12 · `-sm` 13 · `-md` 14 · `-base` 15 (body) · `-lg` 16 · `-xl` 18 · `-2xl` 22 · `-3xl` 28 · `--title-page` · `--title-tool` · `--title-section` 24                                                                                                                              |
| Shadow           | `--shadow-xs` (a resting card) · `--edge` (a card's lit top edge, inset; pair it with a shadow) · `--shadow-sm` (a picked segment) · `--shadow` (a card lifted on hover) · `--shadow-pop` (menus, popovers) · `--shadow-modal` (dialogs)                                                     |
| Motion           | `--ease-out` · `--dur-1` 120ms (press) · `--dur-2` 200ms (hover, fades) · `--dur-3` 280ms (dialogs). Reduced motion turns all of it off in `global.css`.                                                                                                                                     |
| Fonts            | body Inter · `--display` Space Grotesk (headings, card titles) · `--mono` JetBrains Mono (eyebrows, badges, numbers that tick)                                                                                                                                                               |

Use the type tokens, never raw px, for text: in the iPhone app they follow the phone's text size, with caps
(`global.css`, phone app task M8). `--title-phone` is a page's title on a phone.

## The look: paper, ink and one strip of tape

Warm paper, near-black ink as the accent, and the logo's marigold (`--highlight`) as the **only** colour. Marigold
marks where you are and what to read: the picked sidebar item, a page eyebrow's leading tick, a notice's left strip,
selected text. Never use it for text (it is 1.6:1 on white). It fills the main
button of every view (`variant="primary"`, one per view) with `--highlight-ink` text (about 11:1), in the app and in the
tools (`--lab-highlight`: Start, the tempo's line, the beat or step that sounds). Picked tabs, chips and switches stay
ink (Bryan's mockups, 19 December 2026). Cards rest on the paper
(`--shadow-xs`, `--edge`) and lift on hover; the primary button is a key (a lit top edge and a short shadow) and is a
quiet outline when disabled; buttons sink 1px when pressed (`translate`, not `transform`). Headings use
`text-wrap: balance` and text uses `pretty`. Empty states carry a blank stave, the one drawn motif. Proposal and
before/after screenshots: [proposals/ui-polish.md](archive/plans/tools-and-templates/ui-polish.md).

**A glow at the top of a page** (Bryan, 20 December 2026: "be subtle about it"). The Library has a soft marigold glow
behind its top; other main pages have a quieter one (`PageHeader glow="marigold" | "peach" | "violet"`, the drawings'
hues), defined once as `.page-glow` / `--glow-image` in `global.css`. Dark paper takes about a third of it, and it
goes with `prefers-contrast: more`, `prefers-reduced-transparency` and forced colours. Not on tool pages, dialogs or
forms (Feedback, legal pages), and never inside a tool.

**As little text as possible** (Bryan, 19 December 2026). A page shows its title, at most one short line and what you
can do. Explanations go in a fold (`<details class="fold">`, a row that opens) or behind the page's **?**. An empty
list is not shown unless it is the page's point.

**Side by side means the same size** (Bryan, 30 December 2026). Buttons in one row share a height, and share a width when they
fill a phone's row; use one `size` for the row. A gear stands beside the button it belongs to, never on a line of its own. What can't be used
because there is nothing there (no next tool) is left out, not shown greyed. Every page's title starts on the same line: a
narrower page sets only its own `max-width` and ends sooner on the right (`.page`); messages and forms on `.page.narrow` stay centered. `tests/e2e/layout/page-polish.spec.ts` checks the ones that went wrong;
`scripts/shots/polish.config.ts` photographs every kind of page.

**Drawings** (`apps/web/src/art/`, `<Art drawing={…} />`): line art in ink and marigold on a soft blob, written as SVG
in code, so it is sharp at any size and follows the dark theme. `tools.ts`, `scenes.ts` and `pages.ts` hold them;
every page's header has one (`PageHeader art`). **Phones show none**, on the web or in the apps: `.art` and `.art-box`
are hidden at 720px and below (`art.css`), so never leave them a column there;
the template cards' are pen-and-ink engravings, one SVG file each in `art/engraved/` (`engraved.ts`; Bryan, 28 December 2026: [how they were made](plans/product/image-style-test.md)), and `templates.ts` gives every template one (a test fails for a new template without one) and `categories.ts` one to each
category. No photos or other illustration styles beside them. Tools people build get an engraving too,
drawn by an image model and kept as shapes only (`art/engraving.ts`, `<ToolPicture>`): [tool pictures](features/tools/tool-pictures.md).

Tool screens keep only what you play with, and the buttons stay put when you press Start. Level meters, input
gain or trim, and mixing controls belong in the tool's settings, never on its main screen; anything that can be
automatic (like the Looper's make-up gain) is, by default. Bryan's decisions:
[UX decisions](archive/plans/tools-and-templates/ux-decisions-2026-12-07.md).

## Components (`apps/web/src/ui/`)

| Component                                                                                                | Use for                                                                                                                                                                                                                                                                                                      | Classes it emits                                                                                  |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `Button`, `ButtonLink` (`variant` secondary/primary/danger/ghost/link, `size` sm/md/lg, `block`, `icon`) | every button and button-looking link. One primary per view.                                                                                                                                                                                                                                                  | `button` `.primary .danger .ghost .link .button-sm .button-lg .button-block`; links add `.button` |
| `IconButton` (`label`, `size`, `ghost`)                                                                  | "?", ×, ⋯, icon-only toolbar buttons. Stays round on phones with a 44px ring.                                                                                                                                                                                                                                | `.icon-button .icon-sm .icon-lg`                                                                  |
| `Card` (`as`, `tone` plain/sunken/muted/accent/panel, `pad` sm/md/lg, `interactive`)                     | any box with a surface and a border                                                                                                                                                                                                                                                                          | `.ui-card .tone-* .pad-* .interactive`                                                            |
| `Section` (`title`, `sub`, `action`)                                                                     | an h2 with a "See all" and its content                                                                                                                                                                                                                                                                       | `.ui-section .ui-section-head`                                                                    |
| `PageHeader` (`title`, `eyebrow`, `crumbs`, `lede`, `actions`, `art`, `size` page/tool/small, `glow`)    | the top of every page                                                                                                                                                                                                                                                                                        | `.page-header .crumbs .eyebrow .lede .page-header-actions`                                        |
| `Field`, `FieldRow` (`label`, `hint`, `error`)                                                           | every labelled input, select, textarea                                                                                                                                                                                                                                                                       | `.field .field-label .field-hint .field-error .field-row`                                         |
| `Badge` (`tone` neutral/accent/good/warn/bad/rec/highlight)                                              | categories, "Beta", "New", "Recording"                                                                                                                                                                                                                                                                       | `.badge .tone-*`                                                                                  |
| `Notice` (`tone` info/good/warn/bad, `action`, `role`)                                                   | a message on the page: a surface box with a 3px strip (marigold, or the tone's colour)                                                                                                                                                                                                                       | `.notice .tone-*`                                                                                 |
| `RetryNotice` (`message`, `detail`, `onRetry`; in `app/`) | something that failed and can be tried again: one small card floating at the bottom, over the page ([retries](retries.md)) | – |
| `EmptyState` (`title`, `action`, `art`)                                                                  | nothing here yet                                                                                                                                                                                                                                                                                             | `.empty-state`                                                                                    |
| `Segmented` (`label`, `options`, `value`, `onChange`)                                                    | one-of-a-few choices                                                                                                                                                                                                                                                                                         | `.segmented`                                                                                      |
| `Dictation` / `MicButton` (`value`, `onChange`, `label`)                                                 | every box where people talk to the AI: wrap the textarea in `Dictation` (mic in its corner) or put `MicButton` beside an input. Speech appears as it is heard; hidden in Firefox and the phone apps                                                                                                          | `.dictation .mic-button .listening`                                                               |
| `DataGrid` (`ui/DataGrid.tsx`: `rows`, `columns`, `rowId`, `label`, `search`, `pageSize`, `empty`)       | any list of records with columns. AG Grid Community, lazy-loaded (its own ~240 kB gzip chunk), themed from the tokens in `ui/data-grid.ts`; columns can `hideBelow` a width and the first one pins on phones. Import it from `ui/DataGrid`, not `ui/index`. See [ag-grid-tables](archive/plans/website/ag-grid-tables.md). | `.data-grid .grid-actions .grid-stack .grid-detail`                                               |

Dialogs use `app/interaction/dialogs/Modal.tsx` and get the shared box, shadow and backdrop from `global.css`; their module
sets only width and layout. Pop-ups use `app/interaction/dialogs/Popover.tsx` and the `.pop-surface` class.

Older global classes still work and now match: `.card`/`.cards` (tool tiles), `.tag` (≈ neutral badge),
`.banner` (≈ info notice), `.empty-shelf` (≈ empty state), `.small-button` (= `.button-sm`), `.tool-head`.

## Tools (`packages/sdk/src/ui/styles.ts`)

The SDK's `--lab-*` variables mirror the app's tokens (same colours light and dark, same space, radius and
type scale). Templates use the SDK classes (`lab-card`, `lab-primary`, `lab-readout`, `lab-choices`,
`lab-feedback`, `lab-stats`, …) and keep only layout that is truly theirs. Old SDK class names are never
removed: AI-made copies of templates still use them.

## Checking

Screenshots before and after, desktop and phone, light and dark: `scripts/shots/` screenshots the main pages
(phones in WebKit; Chromium's emulated 2× doesn't reach the tool iframe) and makes before/after pairs. Run it on
ports nobody else uses: `OUT=<dir> E2E_APP_PORT=5391 E2E_SANDBOX_PORT=5392 npx playwright test -c
scripts/shots/shots.config.ts pages`. Local runs use the real Firestore.
