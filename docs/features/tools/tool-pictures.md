# Tool pictures

Every tool someone builds gets a picture like the template cards, a pen-and-ink engraving with one marigold part, so
Community and Your tools look like one set (Bryan, 19 December 2026; engravings since 29 December). Phones never show
them. Built-in templates have their own ([design system](../../design-system.md#the-look-paper-ink-and-one-strip-of-tape)).

## What happens

1. A signed-in person builds a tool. Once it has run, the app sends its title, category and description to the Worker,
   `POST /free/picture`. Nothing waits for it. With **No AI** on, or signed out, it isn't sent.
2. The Worker (`apps/worker/src/pictures/picture.ts`) runs the publish check on those words. Blocked, or no answer: no picture.
3. A low-cost text model picks one or two objects from our own list (`picture-subjects.ts`, 51 of them). It is told to
   prefer the instrument the tool names. If nothing fits: no picture.
4. `recraft/recraft-v4-styles-vector` on OpenRouter draws them, with eight of our engravings as the style
   (`picture-style.ts`). It gets only our own words for the objects, never the person's.
5. `engraving.ts` keeps the shapes and drops the rest of the SVG (its AI-content label too). Anything it doesn't know:
   no picture. The app checks it again before showing it (`apps/web/src/art/engraving.ts`).
6. The app keeps it as `drawing` on the tool and on its Community entry (`apps/web/src/services/tools/drawings.ts`). It takes
   the theme's colours, so it goes dark with the app.

**One picture a tool.** It is stored twice, on the private tool and on its Community entry. Your tools shows the
entry's once a tool is published, and a tool without one takes its entry's before anything new is drawn.

A tool is drawn once; later versions keep the drawing. A tool published without one is drawn then, after the publish
check. Whenever there is none, the card shows its category's drawing. Pictures from before 29 December are JPEGs in the
flat style and stay as they are.

**No fretboards, keys or staves on the list.** The image model can't count: in the test a guitar neck came back with
three notes when asked for two, then with too few strings. Whole instruments come out right.

**When none comes**, the Worker's answer (`step`, in the browser's network list) and one line in `wrangler tail` say where it
stopped: `check` or `choice` (the text model didn't answer), `nothing_fits`, `drawing` (OpenRouter refused or didn't answer) or
`unreadable`. The text model reasons before it answers and that counts toward its token limit: at 200 it could answer nothing, so
it has 2,000 (`SHORT_ANSWER_TOKENS`, the publish check's too).

## When a picture is wrong

On **Your tools**, a tool's ⋯ menu has **Draw a different picture** and **Remove the picture**. Each works at once, on the
tool and on its Community entry. A new picture never costs credits, but counts toward the person's day; the old one stays
until it arrives. Taken off, the card shows its category's drawing, and nothing is drawn again by itself (`drawing` is
kept as `""`). An admin can take the tool out of Community, as before.

## Who pays

The picture is part of what building a tool costs (Bryan, 19 December 2026), never a charge of its own on screen:

| The tool was built with | The picture is paid by |
| --- | --- |
| Credits | The same credits, as part of the build: its real cost (about 8 credits), only if it arrives |
| Free AI | Practice Lab, inside the monthly cap |
| The person's own key | Practice Lab, inside the monthly cap |

- **One total.** Every figure for a build includes the picture: "about N tool builds" on the credit packs
  (`credit-math.ts`), the Workshop's "Cost N credits" (it waits for the picture, at most 2 minutes) and the one line in
  Plan & billing (`CreditLedger.history` joins the two). The ledger keeps them apart: the picture's ref is
  `picture:<the build's ref>`.
- **Who paid** comes from the Worker's own record of the run (`run_results`), never from the app. No run, or someone
  else's: Practice Lab pays.
- **Once a build.** A build's picture is never charged twice. One that failed, or never reached the app, is drawn again
  at our cost. Too few credits
  left: no picture then; publishing the tool later draws it at our cost.

## The monthly cap

`PICTURES_MONTHLY_USD` in `apps/worker/wrangler.toml` is **$4** (Bryan, 19 December 2026), about 65 pictures; `"0"` turns
pictures off, paid ones too. Our pictures use the free AI key, whose own limit is $35 a month, so keep this plus
`MONTHLY_CAP_USD` ($30) at or under that. Raising free AI first needs the key's limit raised
([A30](../../human-tasks.md)). Pictures paid with credits use the paid key and don't count toward the cap
(`PICTURES_PAID_PER_DAY`, 20 an account).

Each account gets `PICTURES_PER_DAY` (5), staff 60. Each request holds $0.08 before it is sent and is settled to the
real cost after, so the cap holds even when many ask at once (D1 `picture_uses`, migration 0023).

## Drawing the tools that have none

Admin › Moderation › Published tools has **Draw N missing pictures**, with the cost on the button. It draws them
one at a time, writes only the `drawing` field, and can be stopped; press it again to carry on.

## Swapping pictures for ones made elsewhere

Admin › Moderation › Published tools has **Open a pictures file**: JSON, `{"format": "practice-lab-pictures-1",
"pictures": [{"id", "title", "original", "replacement"}]}`, with `id` the Community entry's and both pictures as the
app keeps them (`drawing`). Untick any to leave alone, then **Replace** or, from the same file, **Put back**. A tool
whose picture is no longer the one in the file is left alone and named. Your own private copies change with their
cards, and one without a picture gets the card's; another account's can't, and the report names those tools. The code is `admin/pictures/picture-swap.ts`.

## Changing the style

Change the engravings in `apps/web/src/art/engraved/`, then run `npx tsx scripts/pictures/picture-style-sheet.mjs` to make the
style pictures again, and deploy the Worker. To add an object, add it to `picture-subjects.ts` with its one marigold part.

## Releasing it

Worker and app together, the Worker first. An app from before the engravings gets no picture (it couldn't show one), and
nothing is spent on it.
