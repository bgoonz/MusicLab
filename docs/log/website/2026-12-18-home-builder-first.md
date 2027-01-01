# 18 December 2026: Build your own first on home

Bryan, looking at the live home: "Build your own" should sit at the top of the landing page, "the main
differentiator of this site". U4 had put it last.

- **Live:** app `8f2afeeb` (merge `d04e3b1f`), golden path 21/21 (Chromium, WebKit, Firefox).
- **What changed:** `LibraryPage.tsx` renders the builder first, above Continue, on the website only. The app
  still has no builder (`useAiOff` is true there); its "Build your own on the website" card stays at the bottom.
- **Phones:** the builder is kept short (`LibraryPage.module.css`: a smaller box, Add a picture and Build tool
  on one row, the picture hint hidden), so a first visitor still sees the metronome card on the first screen
  (it sits at 530 px of 812 at 375 px wide). U4's "metronome in view" test still holds.
- **Test:** `u4-home.spec.ts` now checks that the first section is "Build your own" and its box is in view.
  23 home specs passed; `npm run checks` passed.
- **Memory:** builder-first-on-home, so no later cleanup moves it down again.
