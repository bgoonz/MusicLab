---
status: paused
updated: 2026-12-17T15:15:00Z
session: i1-security
branch: claude/blissful-hypatia-3a6ac2
worktree: .claude/worktrees/blissful-hypatia-3a6ac2
---

# I1 Security upkeep (pass 3)

## Goal

GA hosts in the app's CSP, HSTS complete (app `includeSubDomains`, sandbox sends HSTS), and the report-only CSP
shows no violations on the swept public pages. Do not switch it to enforce (that is phone plan W3).

## Next

After the next app deploy from main at or after `edbdceb4` (B1's), run `curl -sI https://practicelabmusic.com` (HSTS `max-age=31536000; includeSubDomains`, the three GA hosts in connect-src) and `scripts/heavy.sh npx tsx scripts/csp-sweep.ts` (0), then move this file to done/.

## Done

- Live sweep: every page, all 3 browsers, refused GA hits to analytics.google.com, stats.g.doubleclick.net, www.google.com/g/collect.
- Added those three to `connect-src`; candidate sweep (`--policy firebase.json`): 0 violations.
- HSTS `max-age=31536000; includeSubDomains` on the app and in the sandbox's `_headers` (not the bundled copy).
- Reached e2e specs (13, offline.spec included): 85 passed. Merged `edbdceb4`, checks passed.
- Sandbox deployed `e4232a1e`, golden path 21/21, live HSTS confirmed. App held for B1's deploy.

## Tried

- none

## Files

- firebase.json, apps/sandbox/headers.mjs (+ tests), apps/web/hosting-csp.test.ts, scripts/csp-sweep.ts

## Leave alone

- apps/web/src/ (b1-load-fail and song-studio-2 hold it). No switch to an enforced CSP.

## Needs a person

- none

## Verify

- `curl -sI https://practicelabmusic.com` and `curl -sI https://practice-lab-sandbox.pages.dev/run` show the HSTS
  and the new CSP; `npx tsx scripts/csp-sweep.ts` reports 0 report-only violations.
