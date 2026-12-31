---
status: done
updated: 2026-12-17T15:28:07Z
session: Bryan / Mac, T3 (Grok 4.7, bundle measurement)
branch: main
worktree: .
---

# Bundle measurement

## Goal

C0: a fresh source-map report of the homepage entry and `run-*.js`, and the homepage script budget.

## Done

- Measured on `936987e3`. Homepage 372.7 KiB Brotli (72.7 over 300). `run-*.js` 226.5 KiB Brotli, up from 136.5, because the SDK in that file grew from 121 KiB raw to 392.
- Wrote the table in [performance-next.md](../../../plans/website/performance-next.md#measurements-17-december-2026) and pointed [chapter 16](../../../../code-architecture/16-dependencies.md) at it.
- Not committed. Nothing deployed.

## Verify

- `node scripts/measure-home-js.mjs --report-only` against `apps/web/dist-e2e-speed`.

## Needs a person

- none
