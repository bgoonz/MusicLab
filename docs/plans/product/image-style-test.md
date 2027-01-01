# Image style test: replacing the AI-looking artwork

**Status:** Bryan picked **B, the method-book engraving**, on 28 December 2026
(he first said A, then changed to B). All 26 template cards use it.
Compare: [private page](https://claude.ai/artifact/6hY32r4kTEtZeQXaW2gwRf), or
[the same page in the repository](../../proposals/image-style-test/index.html) (its 18 SVGs are in commit `8068ee7f`).

## Results

- **Starting point.** Bryan (28 December, by voice to the orchestrator chat) wanted better versions of the live site's own
  pictures, so no outside references were used. The six became template cards: Metronome, Tuner and Drone,
  Chord Play-Along, Ear Trainer, Looper Pedal and Groove Pads. This replaces the list of six and the draft scenes below.
- **Claude's pick is A, the gig poster:** strongest when small, good in dark, no new colour. Its weakest picture is the
  guitar neck. B is the most characterful but thin at 132px. C needs the brick colour, and its looper and pads are abstract.
- **Cost:** 52 pictures, 208 credits; the balance went from 1,030 to 822. No custom style was made and nothing uploaded.
- **Recraft's SVGs need cleaning.** They arrive as tracings of 15 to 875 KB with specks and stray shades. After snapping
  colours to the palette and dropping specks, the averages are A 11.6 KB, B 18.3 KB and C 7.6 KB (compressed 3.9, 6.7 and
  2.4). Today's drawings average 0.6 KB. Over the 15 KB goal: one of six in A (the looper), five of six in B, none in C.
- **It gets instruments wrong.** Guitar necks came with four or five strings and wrong dots, and forks with a ball on the
  prongs. Someone who plays must check every picture. The C chord dots were placed in code, and B's fork was turned over.
- **Provenance:** Recraft marks its files as AI-made (C2PA metadata). Cleaning removes that mark, so decide on it before
  any of this ships.

This is a test only. It ends in a page comparing new pictures with today's, and the live art stays as it is.

## The full template set in style B

All 26 template cards are drawn, 28 December 2026: [private review page](https://claude.ai/artifact/3R3H5h6wgU8gJQ3uqzeaeK),
or [the same page here](../../proposals/template-cards-engraving/index.html). The SVGs are in `apps/web/src/art/engraved/`. Bryan approved them for the live site the same day.

- **Cost:** 52 more pictures, 208 credits, inside the 320 Bryan allowed ("as long as it doesn't lead to another charge").
  Balance 822 to 614. 416 credits used in all.
- **AI mark:** Bryan wants it removed. The cleaned files carry none of Recraft's C2PA metadata.
- **Size:** 13 KB on average, 109 KB compressed for all 26 (today's average under 1 KB). Seven are over 15 KB. They are
  separate files, not part of the app's first download.
- **Objects, not notation**, because Recraft gets notation wrong. The staff lines, the sharp and the C chord's dots were
  placed by hand; the two trumpets are one drawing, mirrored.
- **Prompt that worked:** "Pen-and-ink engraving like a plate in an old instrument method book. Solid near-black #1D1F25 on plain
  off-white. Thick confident outlines that swell and thin, a few thick parallel hatching strokes on the right side only,
  no fine detail, no grey, no lettering, no border, no ornament. Bold enough to read at thumbnail size. Subject: ... filled flat
  marigold #FFC24B, the only colour in the picture."

**In the app:** `apps/web/src/art/engraved.ts`, one file per template in `art/engraved/`, on the Templates page, the home
page's five cards, the practice-page lists and tools made from a template. Colours follow the theme. Phones show no
drawings, so they
download none (`Art.tsx`; the pre-rendered pages leave the files out too, `prerender-snapshots.ts`). The old drawings in `tools.ts` stay for the category cards, page headers and the
Community picture style sheet; redrawing those comes later.

### Tools people made (Community and Your tools)

Bryan asked on 28 December 2026 whether these can change too, and whether OpenRouter can do it. Yes to both.
[Tool pictures](../../features/tools/tool-pictures.md) came from OpenRouter already (GPT Image Sunburst).

1. **Model:** `recraft/recraft-v4-styles-vector` on OpenRouter, tried on 29 December 2026 with eight of our cards as the style
   ([before and after](../../proposals/community-engraving/index.html)). It matches the cards closely and costs **$0.055** a
   picture (nine drawn, $0.495, on the free AI key). `POST /api/v1/images`, PNG references in `input_references`,
   `aspect_ratio: "3:2"`, `output_format: "svg"`; about 13 to 71 KB cleaned. Strip `<metadata>`: it holds an AI-content label.
   - With subjects written by hand, four of five were right. The guitar neck failed twice (three notes, then too few strings),
     so avoid fretboards or keep today's picture for them.
   - With only the name, category and description, one of three was right; the YouTube looper became a metronome. So a
     **text model must choose the subject first**: one or two real objects, one marigold part.
2. **New tools:** built on `claude/community-engravings` (29 December 2026): how it works is in
   [tool pictures](../../features/tools/tool-pictures.md). Bryan kept the limit at $4 a month (29 December). He asked for tests on his Recraft
   credits and OpenRouter on the live site. Six objects drawn from the list's own prompts ([light and dark](../../proposals/community-engraving/list-objects-test.png)):
   8 pictures, 32 credits, 582 left. The guitar took three tries (blank, neck cut off, right) and its wording on the list is
   now the one that worked; a small metronome came out odd. The connector has V4.1 Vector, not the live site's V4 Styles, so
   the OpenRouter call and the text model's choice were first tried together on the live site, where the first tool got no picture; fixed and confirmed by Bryan the same day.
3. **Published tools:** Admin's "Draw N missing pictures" only fills gaps. It needs a "redraw all" that keeps each old
   picture until the new one arrives (`redrawTool` does that for one tool). Changing live data needs Bryan's OK.
4. **Private tools:** only the owner can write to them, so each is redrawn when its owner next opens it.

This is paid from OpenRouter, not the Recraft plan. The $4 monthly cap covers about 65 pictures, shared with new tools.

## Today's artwork

There are two sets, and they don't look like the same product.

| Set                  | What it is                                                                                                                  | Where people see it                                                                              |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Line drawings**    | 59 SVG drawings written in code: 19 in `scenes.ts`, 14 in `pages.ts`, 26 in `tools.ts` (`apps/web/src/art/`)                | Page headers, Library, Templates, Community, Guides, Pricing. Hidden on phones (720px and below) |
| **Painted pictures** | 11 oil-style desk scenes, 1200×630 JPG (`apps/web/public/social/`: `home`, `about`, `guides`, `templates`, seven `guide-*`) | Link previews and search results only. `templates.jpg` has no use in the code                    |

`social/community.jpg` is a third style: hands on six instruments in black and marigold print. The other pictures in
`social/` are captures of the real tools. They stay out of this test, and so do the logo and app icons.

**What makes the painted pictures look AI-made**

- The same desk, window, plant and metronome return in nearly every one, with only the props changed.
- The "oil paint" is an even texture over a photo-like scene. Real brushwork changes with the shape it describes.
- Everything is golden brown and softly lit, with no person and nothing being played.
- The details fail up close. `home.jpg` has scribbles for notation and a metronome rod floating beside its case.

**What makes the line drawings look AI-made**

- One recipe is used 59 times: a rounded object, an even outline, a yellow fill, a pastel blob behind and three "shine" ticks.
- The subjects are stock symbols: laptop, cloud, folder, coins, speech bubbles, people with no faces.
- Every line has the same weight and every corner the same radius, so nothing looks drawn by a hand.
- Few of them show music being made. Most would suit any app with a note added.

## Three directions

All three keep the app's paper, ink and marigold, and all avoid laptops, blobs, shine ticks, faces and fake notation.

### A. Two-ink gig poster (recommended first)

- **Palette:** ink `#1D1F25` and marigold `#FFC24B` on paper `#FFFDF8`. Nothing else.
- **Line:** almost none; shapes are cut by light and shadow, with rough edges.
- **Texture:** coarse print wear and a slightly misplaced second ink.
- **Subject:** hands playing, cropped close.
- **Avoid:** fine grain (it makes a huge SVG), distressed lettering, whole figures.
- **Why:** it grows from `community.jpg`, the most distinctive picture we have, and shows people practicing.

### B. Method-book engraving

- **Palette:** ink on paper, with one marigold part in each picture.
- **Line:** fine and varied, with hatching for shade, like a plate in an old instrument manual.
- **Texture:** only the hatching.
- **Subject:** one real instrument or device, accurately built.
- **Avoid:** steampunk, ornament, parchment, labels.
- **Risk:** hatching can blur at 130px wide and makes larger files.

### C. Cut-paper record sleeve

- **Palette:** ink, marigold, warm grey `#CFC6B8` and one new colour, brick `#B5482F`.
- **Line:** none; big flat shapes with slightly uneven scissor edges.
- **Texture:** none.
- **Subject:** the musical idea (pulse, layers, distance between notes) more than the object.
- **Avoid:** gradients, drop shadows, random confetti shapes, copies of a known designer.
- **Risk:** brick breaks the design system's "marigold is the only colour" rule, so choosing C means changing that rule.
  It is the lightest file and the easiest to turn dark.

Bryan's reference images outrank these descriptions. If they point elsewhere, they replace the nearest direction.

## The six test pictures

Together they cover a large picture, a header, a card, a body part, a very small size and a share picture.

| #   | Today's picture                                  | Where it shows                                                                                                  | Size and format today                             | Ask Recraft for                                    |
| --- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | -------------------------------------------------- |
| 1   | `buildScene` in `apps/web/src/art/scenes.ts`     | Library, beside "Build your own" (1000px and wider); also some full-page notices, such as the page-error screen | SVG, 320×200 box, up to 340px wide                | SVG, 3:2                                           |
| 2   | `communityScene` in `apps/web/src/art/scenes.ts` | Community page header                                                                                           | SVG, 320×200 box, up to 340px wide                | SVG, 3:2                                           |
| 3   | `metronome` in `apps/web/src/art/tools.ts`       | Library daily tools, Templates card, and any Metronome tool without a picture                                   | SVG, 160×100 box, up to 168px wide on the Library | SVG, 3:2                                           |
| 4   | `earTrainer` in `apps/web/src/art/tools.ts`      | Library daily tools, Popular tools, Templates card, and any Ear training tool without a picture                 | SVG, 160×100 box, 132px wide in Popular tools     | SVG, 3:2                                           |
| 5   | `timerArt` in `apps/web/src/art/scenes.ts`       | "Practice with a gap click": its card in Guides and its page header; also a step on the Start page              | SVG, 120×72 box, the smallest set                 | SVG, 3:2                                           |
| 6   | `apps/web/public/social/home.jpg`                | Link previews and search results for the home page                                                              | JPG, 1200×630, 191 KB                             | SVG, 2:1, then cropped and saved as a 1200×630 JPG |

SVG sizes are set by shape only. Recraft has no 8:5, so Claude fits 3:2 art into the existing boxes.

## Draft prompts

Each prompt is the direction's style text followed by the picture's scene. V4.1 has no separate "avoid" field, so the
limits are written into the text.

**Style A**

> Two-colour screen print on warm off-white paper, using only near-black ink #1D1F25 and marigold #FFC24B. Bold shapes
> cut from light and shadow, rough hand-cut edges, a slight misregistration between the inks, a few large areas of
> print wear. Flat colour, no gradients, no outlines, no lettering. Plain paper background. One clear focal point.

**Style B**

> Fine pen-and-ink engraving in the manner of a plate from an old instrument method book. Near-black ink #1D1F25 on
> plain warm off-white, line weight that swells and thins, sparse parallel hatching for shade, mechanically accurate
> construction. Exactly one part filled in flat marigold #FFC24B. No ornament, no labels, no lettering, no border.

**Style C**

> Cut-paper collage for a mid-century record sleeve. Large flat shapes with slightly uneven scissor edges, in near-black
> #1D1F25, marigold #FFC24B, warm grey #CFC6B8 and brick #B5482F on warm off-white. Generous empty space, an off-centre
> composition, strong rhythm. No outlines, gradients, shadows, texture or lettering.

| #             | Scene for A                                                                                                                                     | Scene for B                                                                                                                                    | Scene for C                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1 Build       | Two hands fitting a large dial onto a half-built wooden practice box, a small screwdriver beside it, seen from above.                           | A wind-up metronome taken apart in an exploded view: case, spring, gear, rod and weight in line. The weight is marigold.                       | Five simple shapes, a wedge, disc, bar, half circle and square, coming together to form a metronome.                            |
| 2 Community   | Three pairs of hands from different edges, each playing: piano keys, a guitar neck, a snare drum. They nearly meet in the centre.               | A violin, a trumpet and a pair of drumsticks laid side by side as on a specimen plate. The trumpet's valve caps are marigold.                  | Three overlapping shapes suggesting a guitar body, a drum and a row of piano keys, sharing one marigold overlap.                |
| 3 Metronome   | A pyramid metronome in hard side light, its rod caught at the far end of the swing. A thumb and finger slide the weight.                        | A pyramid metronome with its front door off, seen straight on, the rod leaning right from its pivot. The weight is marigold.                   | A tall black wedge with one marigold bar leaning across it, and the bar's earlier positions as two grey bars.                   |
| 4 Ear trainer | A head in close profile from cheek to crown, a hand cupped behind the ear, the ear lit in marigold. No facial features.                         | A human ear drawn with anatomical care, a struck tuning fork beside it. The fork is marigold.                                                  | A large ear built from three nested curved shapes, facing two discs set at different heights.                                   |
| 5 Gap click   | A drumstick tip stopped just above a practice pad, the gap between them bright marigold. Very simple; it must read at 130 pixels wide.          | One drumstick above a round practice pad with a clear gap. The pad's centre is marigold. Few lines; it must read at 130 pixels wide.           | A row of four equal upright bars with the third missing, its place marked by a marigold disc. Very simple.                      |
| 6 Home share  | Wide view: hands on piano keys from the left, a guitarist's fretting hand from the right, a metronome between them. Keep the outer edges clear. | Wide view: an upright piano's open action, hammers and strings, with one hammer striking. That hammer is marigold. Keep the outer edges clear. | Wide view: a long run of piano-key shapes turning into a beat of discs and bars from left to right. Keep the outer edges clear. |

**Claude's part after each picture:** remove the background and stray paths, simplify, crop, map each flat colour to the
drawings' own colours so dark mode works, and check that keys, strings, valves and fingers are right. A picture with a
wrong instrument fails, however good it looks.

## What Recraft offers

From Recraft's own documentation, read on 28 December 2026:

- **SVG:** `recraftv4_1_vector` returns editable SVG
  ([V4.1](https://www.recraft.ai/docs/api-reference/models/recraft-v4-1)). It sets shape, not pixel size
  ([sizes](https://www.recraft.ai/docs/api-reference/appendix)).
- **Reference images:** 1 to 10 PNG, JPG or WebP images make a custom style, with no training. "Precise" follows it
  closely and "flexible" loosely ([styles](https://www.recraft.ai/docs/api-reference/styles)).
- **Through the connector:** `create_style` takes 1 to 5 images and is free. A style made for `recraftv4_vector` also
  works with V4.1 Vector, `recraftv4_1_vector`, in `generate_image` (the connector's own tool descriptions, 28 December).
- **Newer option:** V4 Styles, from August 2026, is built for matching references
  ([V4 Styles](https://www.recraft.ai/docs/api-reference/models/recraft-v4-styles)). The connector page doesn't list
  it, so the plan stays on V4.1. Check once connected.

## Cost

**$12, once: one month of Recraft Basic, plus any sales tax.** It includes 1,000 credits; no top-up is needed.

| Item                                                       | Credits |
| ---------------------------------------------------------- | ------- |
| 6 pictures × 3 directions × 2 tries = 36 SVGs at 4 credits | 144     |
| One round of fixes: 12 more SVGs                           | 48      |
| **Expected**                                               | **192** |
| **Claude stops and asks at**                               | **300** |

- Sources: [4 credits per V4.1 Vector picture](https://www.recraft.ai/docs/plans-and-billing/credits),
  [Basic at $12 a month](https://www.recraft.ai/docs/plans-and-billing/paid-plans), and
  [the connector uses plan credits](https://www.recraft.ai/docs/mcp-reference/remote-server). Making a style is free, by the connector's own
  description.
- **Choose monthly, not annual** ($120 at once), and cancel after the test. The plan runs to the end of the month, and
  the pictures stay ours.
- **Not the free plan.** Its 100 credits a month would cover 25 pictures, but they are public, belong to Recraft and
  can't be used commercially ([ownership](https://www.recraft.ai/docs/trust-and-security/ownership)).
- **The API would cost about $3** (36 at [$0.08](https://www.recraft.ai/docs/api-reference/pricing), $2.88, plus styles;
  about $4 with fixes). It needs a separate key that Bryan would have to create and paste, and units aren't refundable.
  The connector is simpler.
- If a direction wins, redrawing all 59 drawings with two tries each is about 472 credits, so it could fit in the same
  paid month.

## What Bryan needs to do

1. **Pick a direction:** A, B, C, a mix, or none. (Reference images were dropped: he wanted the site's own pictures
   improved.)
2. ~~**Connect Recraft yourself.**~~ **Done, 28 December:** Basic plan.
3. ~~**Say yes to the cost.**~~ **Yes, 28 December:** $12 for one month, plus any tax, with a stop at 300 credits.

## After his yes

1. Check the balance and the model list. Make one private style per direction from his references.
2. Generate picture 3 in all three directions first. If the SVGs are unusable, stop and tell Bryan, having spent
   about 12 credits.
3. Generate the rest, download at once (links last about 24 hours), and clean them up on this branch.
4. Build the comparison page: today's picture beside A, B and C at real size, light and dark, with file sizes and the
   credits used. The share picture is also shown at link-preview size.
5. Bryan picks one direction, a mix, or none.

**A direction passes** when instruments and hands are correct, pictures 3 to 5 read at real size, all six look like one
set, dark mode works, and a small drawing stays under about 15 KB and a large one under 40 KB.

Replacing the live art would be separate work. It would also cover the style sheet that pictures of people's own tools
copy (`apps/worker/src/pictures/picture-style.ts`), or those would keep today's look.
