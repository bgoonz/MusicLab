# 16 December 2026: Trade Fours difficulty and passage length

Grok 4.7, on `main`. Bryan asked for difficulty levels and passage lengths on
[Trade Fours](https://practicelabmusic.com/practice/trade-fours-rhythm-call-and-response).

**What changed.** Trade Fours v8. Difficulty (Easy, Medium, Hard, Advanced) sits with Mode, not under Advanced. Passage length is 1, 2, 4 or 8 bars. Harder levels use busier rhythms; in Play the notes they also leap more. A change still waits for the bandmate's next call. On a phone, Starting note stays hidden while tapping, because the settings sheet moves those labels out of the tool.

**Not deployed.** The live app is still `bfd14b52`. This commit is local on `main` only.

**Checked.** `templates/trade-fours.test.ts` (12). Playwright on spare ports, the Trade Fours tests in `friction-timing.spec.ts` and `templates.spec.ts`: 10 passed. The practice page at desktop and iPhone width: the four settings fit one row on a wide screen, and the phone sheet lists Difficulty and Passage length.

**Left.** The page's "Try this" still says "one bar each". That copy is in `apps/web/src/library/seo.ts`, which the localization session holds.
