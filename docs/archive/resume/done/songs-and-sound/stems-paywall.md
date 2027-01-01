---
status: done
updated: 2026-12-18T00:20:00Z
session: E27 stems setup (cool-spence)
branch: claude/cool-spence-28c00c
worktree: .claude/worktrees/cool-spence-28c00c
---

# Stems behind credits, and one press separates

## Goal

Song Studio's song separation (a paid GPU at Modal) sits behind credits, as Bryan decided on 17 December. Signed
out: 5 free per browser and network, inside a daily pool of 30 for all visitors. With an account: 10 free, once.
Then 5 cents of credit a song. No exploits. Also, one press on Song Studio's "Separate the instruments" separates
the song at once; the rule is written down for the rest of the app, not enforced yet.

## Done

- Live in Worker and app `3ee6e09c` (18 December 00:10 UTC), the Modal service redeployed first. Code commits
  `9b86f28f`, `6167e5bc` (one press only in built-in templates), `5666684c` (review fixes), `d67322b0` (the app
  sends the price it showed). Migration 0022 `stems_uses`. Log: [2026-12-17-stems-paywall](../../../../log/songs-and-sound/2026-12-17-stems-paywall.md).
- Rule 9 "One press does it" in the interaction standard; the sweep is U8 in the intuitive app plan.

## Needs a person

- Bryan: paid songs add to Modal's bill. Raise the $20 Modal spend limit before paid use grows.

## Verify

- `npx vitest run apps/worker apps/web/src/sandbox/stems.test.ts`; `python3 services/stems/test_ticket.py`;
  `E2E_FREE_API=https://free.test npx playwright test tests/e2e/song-studio.spec.ts -g "one press on Separate|player's own button sends"`.
- Live: Song Studio, open a song, one press on "Separate the instruments"; the next song shows one fewer free song.
