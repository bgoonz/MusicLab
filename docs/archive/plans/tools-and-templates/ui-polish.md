# UI polish: paper, ink and one strip of tape

> **Archived 29 December 2026.** Merged and live. The look today is the [design system](../../../design-system.md).

**Status:** first pass built on `claude/ui-polish-ac8530` (7 December 2026), not merged. Bryan reviews it before
the merge; the orchestrator deploys it. It's app only: the SDK and tools don't change, so there's no sandbox deploy.

Bryan clarified the brief: theme changes and design tools are options, not requirements. So this pass changes only
what fixes something that looked unfinished. The accent, the colours and both themes stay as they are.

Bryan's request: make Practice Lab "stand out and look extremely professional", on phones and desktops, light and dark.

## What the audit found

Every main page was screenshotted at 390px (WebKit, 2×) and 1440px (Chromium), light and dark: Library, Community,
Templates, a practice page, the tool editor, Settings, Pricing, About, Guides, Lessons, Calendar, Videos, the admin
pages (`/dev/admin`, `/dev/grids`) and the 404 page. That's 60 screenshots. No page scrolls sideways on a phone.

The 7 December design system already fixed the big problems (one button, one card, one type scale). What was left
was mostly finish. Things looked flat, a little grey, and the same as many other sites:

1. **Disabled primary buttons were grey slabs.** "Build tool", "Change this tool" and "Post review" sit disabled
   until you type, so the biggest, darkest thing on the first screen was a mid-grey block that looked broken.
2. **Notices and the template banner were grey boxes with a dark border.** Their tint was mixed from `--accent`,
   so the change to a black accent turned every info notice into a heavy grey panel (the editor's "This is the Gap
   Click Ramp template" was the worst).
3. **Cards sat flat on the paper.** There was a hairline border and no depth, so the tool cards, plan cards and
   sidebar item looked like outlines.
4. **The sidebar's picked item** was a white box with no other marker, easy to miss at a glance.
5. **Dark mode is a cool blue-grey** (`#111317`, `#1a1d23`), while light mode is warm paper. It works and reads
   well, so it was left alone (a warm graphite option is under next steps).
6. **No motion system.** Dialogs and pop-ups appeared instantly, and every module used its own `0.15s`.
7. **Small typographic snags:** orphaned last words in ledes and card text, and lopsided two-line titles
   ("Interval Ear Training – Name the / Distance Between Notes").
8. **Links** were the browser's default heavy underline, glued to the text.
9. **The tool bar** above every tool was a solid grey band, heavier than the tool it frames.

Checked and fine: the logo and favicon, focus rings (2px ink, offset), icon set (one stroke family), touch targets
(44px), the type scale, spacing rhythm, empty states' wording, AG Grid tables, and the iPhone sheet dialogs.

A screenshot gotcha to know about: Chromium's emulated 2× pixel ratio doesn't reach the cross-site tool iframe, so
tools render at half width in Chromium phone screenshots. Real phones and WebKit are fine. Use WebKit for phones
(the harness in `scripts/shots/` does).

## The direction

**Paper, ink and one strip of tape.** The site stays warm paper with near-black ink as the accent (Bryan's
`#16181d`, dark `#f1f1ec`), with no new hues. The logo's marigold (`--highlight`, `#ffc24b`) becomes the one
colour, used like a strip of tape on a practice-room wall. It marks only _where you are_ and _read this_:

- the picked item in the sidebar,
- the start of a page's eyebrow,
- the left edge of a notice or banner,
- selected text.

It's never used for text or for something you press, because marigold on white is 1.6:1. Everything else stays
ink. That restraint is what keeps it from looking like a generic AI-made gradient site.

| Area                     | Before                                           | After                                                                                                                                                                                                                                                             |
| ------------------------ | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Colour**               | Black accent; info notices tinted from it (grey) | Unchanged palette in both themes. The existing marigold `--highlight` marks location and notes.                                                                                                                                                                   |
| **Surfaces and shadows** | Flat cards, hairline only                        | New `--shadow-xs` (a hairline shadow) plus `--edge` (a lit 1px top edge) on cards, the tool stage and the picked nav item. Hover lifts 2px to `--shadow`. Sunken and muted cards stay flat.                                                                       |
| **Buttons**              | Grey slab when disabled                          | The primary button is a key: a lit top edge and a short shadow. Disabled primary is a quiet outline (`--surface-2`, `--subtle` text). Every button sinks 1px when pressed (`translate`, so modules' own transforms are kept).                                     |
| **Notices**              | Grey box, dark border                            | Surface box, hairline border, a 3px strip on the left: marigold for info, then green, amber and red for the tones. `.banner` matches.                                                                                                                             |
| **Type**                 | Orphans, lopsided titles                         | `text-wrap: balance` on h1–h3 and `pretty` on paragraphs, list items and ledes. Links get a 1px underline at 0.22em, half-strength until hover.                                                                                                                   |
| **Motion**               | None                                             | `--ease-out` (a soft, quick curve), `--dur-1` 120ms (press), `--dur-2` 200ms (hover, fades), `--dur-3` 280ms (dialogs). Dialogs rise in, phone sheets slide up, pop-ups drop in, and backdrops fade. With reduced motion on, nothing moves (spinners still turn). |
| **Spacing rhythm**       | 4px grid                                         | Unchanged; it was already right.                                                                                                                                                                                                                                  |
| **Icons and logo**       | One stroke icon set; marigold logo               | Unchanged. The logo's tile in dark mode is warm to match.                                                                                                                                                                                                         |
| **Empty states**         | Dashed box                                       | A blank stave (five hairlines) above the title: the one drawn motif, and it's about music.                                                                                                                                                                        |
| **Tool frame**           | Solid grey bar                                   | A lighter bar (`--surface-2` mixed into `--surface`); the stage gets the resting shadow.                                                                                                                                                                          |

The new tokens (`--shadow-xs`, `--edge`, `--ease-out`, `--dur-*`) are app-only for now. No tool uses them, so the
SDK's `--lab-*` mirror is unchanged and its drift test still passes.

### Before and after

The library home (desktop, light): disabled Build is quiet, the sidebar marker and eyebrow tick, and cards rest on the paper.

![Library, desktop](../../../proposals/ui-polish/library-desk.jpg)

The tool editor: the template banner becomes a note with a marigold strip, and the disabled "Change this tool" stops shouting.

![Editor, desktop](../../../proposals/ui-polish/editor-desk.jpg)

The calendar in dark mode: the same colours, with resting cards and the eyebrow tick.

![Calendar, desktop dark](../../../proposals/ui-polish/calendar-desk-dark.jpg)

Phones: balanced titles, the eyebrow tick, a quiet disabled Build.

![Library, phone](../../../proposals/ui-polish/library-phone.jpg) ![Practice page, phone dark](../../../proposals/ui-polish/practice-phone-dark.jpg)

## Contrast (WCAG AA)

No text colour changed. These are the lowest ratios, on `--surface-2`, the darkest light background and the
lightest dark one:

| Theme | ink  | muted | subtle | good | warn | bad |
| ----- | ---- | ----- | ------ | ---- | ---- | --- |
| Light | 15.5 | 7.2   | 5.6    | 6.2  | 4.6  | 5.8 |
| Dark  | 13.5 | 7.6   | 6.4    | 9.1  | 7.9  | 6.7 |

Everything passes 4.5:1. Two things are already known and weren't changed here:

- Warn text on the light sidebar is 4.44:1. Nothing uses warn there today.
- Field borders (`--line-strong` on white) are 1.5:1, under the 3:1 that WCAG 1.4.11 asks for control edges.
  Fields are still told apart by their sunken fill and their label. Raising the border to 3:1 would make every form
  much heavier; see next steps.

Marigold only ever sits behind ink (11:1, e.g. selected text) or is decoration (the strips).

## Next steps (not built)

1. **Pricing:** feature the "Free account" card (the panel tone or a marigold strip), and use check marks instead
   of bullets. This is page-level work, so it was left out of this system pass.
2. **Tool bar on phones:** icon-only Reset and Full screen with labels for screen readers, saving about 40px
   above every tool.
3. **Field edges at 3:1:** darken `--field-line` only (not `--line-strong`) and check the forms still feel light.
4. **Templates:** once the template competitor work lands, give `lab-card` and `lab-primary` the same lit edge
   and key shadow. That means mirroring the new tokens in the SDK, and a sandbox deploy.
5. **Optional: warm graphite dark mode.** Tried and reverted: `--bg #121210`, `--surface #1b1b18`,
   `--muted #b9b6ad`, with the same contrast as today. It matches the paper and the logo better, but today's dark
   works, and the change needs the SDK mirror and a sandbox deploy.
6. **A sunburst pass** (the `sunburst-ui-test` skill) on Library, Pricing and a practice page, if Bryan wants AI
   mockups to react to. It spends a little OpenRouter money, so it wasn't run.

## How to re-check

`scripts/shots/`: `pages.shots.ts` screenshots the 15 pages × 4 views, `sheet.mjs` makes contact
sheets and `compare.mjs` makes before and after pairs. Run it on spare ports that nobody else uses (5283 is often
taken by another session):

```bash
OUT=<dir> E2E_APP_PORT=5391 E2E_SANDBOX_PORT=5392 npx playwright test -c scripts/shots/shots.config.ts pages
```
