# 16 December 2026: one audio-time conversion

Grok 4.7 built it on `cursor/output-time` (worktree `output-time`) and paused; Claude Opus 5.5 reviewed,
tested, merged and deployed it. Code-reuse item 4 in [the plan](../../plans/code/code-reuse-2026-12-15.md).

**What changed.** The tool clock and the latency measurement shared one Web Audio formula, written twice.
It now lives in `outputTimeToWallClock(context, time)` (`packages/sdk/src/input/output-time.ts`), with no
Tone import. `audioTimeToWallClock` still reads Tone's context and calls it; `heardAt` in
`apps/web/src/sandbox/calibration.ts` calls it with the calibration context. The host imports the new
`@practice-lab/sdk/output-time` export, which does not pull Tone in.

**Review.** The shared formula is the same as both old copies, term for term and in the same order:
`getOutputTimestamp` when it has both times and a performance time above zero, otherwise
`timeOrigin + now() + (time − currentTime + outputLatency) × 1000`. Neither copy used `baseLatency` or
rounded, so no listening score or latency result shifts. No protocol, Worker or host↔sandbox message
changed, so the iOS 1.0 (29) and 1.0.1 (37) builds are unaffected.

**Checked.** `npm run checks` (typecheck, lint, unit, worker) and the timing e2e specs
(`listening-clock`, `listening-latency`, `friction-timing`: 27 passed), headless and muted on ports
5673/5674.

**Deployed.** Merged into `main` as `602fee49`; rollback row `de9c6dbb` (sandbox, app). The sandbox went
out from a clean worktree of `de9c6dbb` (Cloudflare deployment `cb7ef8a7`); the golden path passed 21/21 in
Chromium, WebKit and Firefox. The Worker was not deployed: `REFERENCE.md` did not change. The app part
(`heardAt` calling the shared function, no behavior change) goes out with the orchestrator's next app deploy:
this session could not copy `apps/web/.env.local` into a deploy worktree (the guard denies reading it).

**Left.** `browserLooperEnv` in `apps/web/src/sandbox/looper.ts` has its own `getOutputTimestamp` reading
(`stampOf`) for the inverse conversion (wall clock → context time). It was not in this item; folding it in
is a possible follow-up once the Looper work is quiet.
