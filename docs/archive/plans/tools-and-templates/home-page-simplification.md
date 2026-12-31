# Home page simplification plan

> **Archived 29 December 2026.** Finished as U4 of the [intuitive app plan](intuitive-app.md), live 17 December.

6 December 2026. The owner finds the home page (https://practicelabmusic.com/, the Library) too busy. The goal:
**a simpler page that still does everything it does today.** This is the plan only; nobody has reviewed the
page against it yet. That review is step 1.

**11 December:** the one job (step 2) is decided: "start practicing now" with the daily five, the build box second, and the page title to match ([professional tool plan](../../../plans/product/professional-tool.md#decisions-for-bryan), decision 3). The rest of the plan stands.

## The rule: simplify, don't remove

Every thing a visitor can do on the page today must still be possible afterwards, at most one click away.
Things can move (into a disclosure, another page, or a menu), merge with a similar thing, or get shorter
words. Nothing is deleted without the owner's OK.

Use the eight rules in the [friction review](friction-review-leftovers.md#the-rules-were-designing-to) as the
checklist, most of all: one primary action per screen, ≤ 25 words before the first control, and 3–6 visible
controls with the rest behind one "More".

## Steps

1. **Inventory.** List everything on the page, top to bottom, signed out and signed in, on desktop and
   phone: each heading, paragraph, button, link, picture and card, with what it does and roughly how many
   words it takes. Note which ones need an account and which are AI-only (they hide with No AI).
2. **Decide the one job.** Agree with the owner on the single main thing a first-time visitor should do
   (likely: describe what to practice and build a tool, or open a ready-made one). That gets the only
   filled button, above the fold.
3. **Sort every item** from the inventory into one of four groups:
   - **Keep up top:** needed for the main job.
   - **Move lower:** useful, but after the main job (for example a returning musician's own tools).
   - **Fold away:** behind one "More" or "How it works" disclosure, or on its own page.
   - **Merge:** two things that do the same job become one.
4. **Draft the new order** as a short list (no design yet) and get the owner's OK.
5. **Build it** in small commits, one area at a time. Keep test ids where the element survives; update the
   tests and page tips that name what moved.
6. **Check nothing was lost:** walk the inventory from step 1 and confirm each item is still reachable,
   signed out and signed in, with AI on and off, on desktop and phone. Run the e2e tests.
7. **Measure the result** against step 1: words and controls before the main button, and whether the main
   button is visible without scrolling on a 375 px phone and a 1280×800 desktop.
8. **Ship** the usual way (rollback row, deploy from `main`), and note the before/after numbers in the
   handoff log.

## Done when

- One obvious first action, visible without scrolling on phone and desktop.
- Fewer words and controls above it than today (numbers from steps 1 and 7).
- Every item in the step 1 inventory is still reachable.
- The owner has seen it and is happy with it.
