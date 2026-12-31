---
status: done
updated: 2026-12-17T22:20:00Z
session: u4-home
branch: claude/fervent-sanderson-6df882
worktree: .claude/worktrees/fervent-sanderson-6df882
---

# U4: home that starts practice

## Goal

Build U4 of [the intuitive app plan](../../../plans/tools-and-templates/intuitive-app.md#u4-home-that-starts-practice-m-live-17-december-in-app-8ae0f3cb): Continue, Start
practicing (daily five), Your routines with New routine, Your tools, Build your own.

## Done

- Live in app `8ae0f3cb` (merge `a912f141`, rollback row to app `f991c57f`); golden path 21/21.
- Bryan said "Ship it" after the before and after screenshots (17 Dec).
- Press counts: first visit to the metronome's Start 1; return visit to yesterday's tool 1; three-tool routine 6.
- Full suite 1016 passed; the failures were flakes or failed on main too ([log](../../../../log/website/2026-12-17-u4-home.md#shipped-17-december)).

## Needs a person

- Bryan: routines on the iPhone app's home (shown only with the Calendar beta for now; `!IS_NATIVE || calendarShown`
  in `LibraryPage.tsx`).

## Verify

- `npx playwright test tests/e2e/u4-home.spec.ts`; the live `/` title is "Practice Lab Music · Metronome, Tuner and
  Practice Tools".
