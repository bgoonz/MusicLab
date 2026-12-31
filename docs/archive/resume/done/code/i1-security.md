---
status: done
updated: 2026-12-17T15:50:00Z
session: i1-security
branch: claude/blissful-hypatia-3a6ac2
worktree: .claude/worktrees/blissful-hypatia-3a6ac2
---

# I1 Security upkeep (pass 3)

## Goal

GA hosts in the app's CSP, HSTS complete, report-only CSP clean on the swept pages. Not enforced (W3).

## Done

- connect-src adds analytics.google.com, stats.g.doubleclick.net, www.google.com/g/collect (`e652794d`, merged `edbdceb4`).
- HSTS `max-age=31536000; includeSubDomains` on the app and the sandbox's `_headers`; bundled phone copy unchanged.
- `scripts/csp-sweep.ts`: 299 violations before, 0 after on the live site (23 pages × 3 browsers).
- Sandbox deployed `e4232a1e`; app deployed `edbdceb4` by B1. Both golden paths 21/21.

## Verify

- `curl -sI https://practicelabmusic.com` and `https://practice-lab-sandbox.pages.dev/run` show the HSTS.
- `scripts/heavy.sh npx tsx scripts/csp-sweep.ts` reports 0.
