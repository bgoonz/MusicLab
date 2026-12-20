# Tool pictures

Every tool someone builds gets a picture in the site's own drawing style, so Community and Your tools look like
one set (Bryan, 19 December 2026). Phones never show them. Built-in templates have hand-written drawings instead
([design system](../design-system.md#the-look-paper-ink-and-one-strip-of-tape)).

## What happens

1. A signed-in person builds a tool. Once it has run, the app takes its screenshot, as before
   (`apps/web/src/tool/useThumbnailCapture.ts`).
2. The app sends the screenshot, title, category and description to the Worker, `POST /free/picture`. Nothing
   waits for it. With **No AI** on, or signed out, it isn't sent.
3. The Worker (`apps/worker/src/picture.ts`) asks `openai/gpt-image-2.6-sunburst` on OpenRouter for a drawing. It
   sends our style sheet first (`picture-style.ts`, nine of the site's drawings), then the screenshot.
4. The app shrinks the answer to 720×480 and keeps it as `drawing` on the tool, and on its Community entry
   (`apps/web/src/services/drawings.ts`). The screenshot stays as `image`, for link previews and search.

A tool is drawn once; later versions keep the drawing. A tool published without one is drawn then. Whenever
there is none, the card shows its category's drawing.

## Who pays

The picture is part of what the tool cost (Bryan, 19 December 2026):

| The tool was built with | The picture is paid by |
| --- | --- |
| Credits | The person's credits: the real cost, about 7 credits, held before it is drawn and charged only if it arrives. It shows in Plan & billing as "A new tool's picture". |
| Free AI | Practice Lab, inside the monthly cap |
| The person's own key | Practice Lab, inside the monthly cap |

The app sends the id of the hosted run that built the tool, and the Worker looks up who paid for that run
(`run_results.paid`), so the app's word is never taken. No run, or someone else's: Practice Lab pays. Out of
credits: no picture then; publishing the tool later draws it at our cost.

## The monthly cap

`PICTURES_MONTHLY_USD` in `apps/worker/wrangler.toml` is **$4** (Bryan, 19 December 2026), about 75 pictures; `"0"` turns
pictures off, paid ones too. Our pictures use the free AI key, whose own limit is $20 a month, so keep this plus
`MONTHLY_CAP_USD` ($15) at or under that. Raising free AI first needs the key's limit raised
([A30](../human-tasks.md)). Pictures paid with credits use the paid key and don't count toward the cap
(`PICTURES_PAID_PER_DAY`, 20 an account).

Each account gets `PICTURES_PER_DAY` (5), staff 60. Each request holds $0.08 before it is sent and is settled to the
real cost after, so the cap holds even when many ask at once (D1 `picture_uses`, migration 0023).

## Drawing the tools that have none

Admin › Moderation › Published tools has **Draw N missing pictures**, with the cost on the button. It draws them
one at a time, writes only the `drawing` field, and can be stopped; press it again to carry on.

## Changing the style

Edit the drawings in `apps/web/src/art/`, then run `npx tsx scripts/picture-style-sheet.mjs` to make the sheet
again, and deploy the Worker.
