# 16 December 2026: one audio-time conversion

Grok 4.7, branch `cursor/output-time` (worktree `output-time`). Not merged, not deployed.

**What changed.** The tool clock and the latency measurement shared one Web Audio formula, written twice. It now lives in `outputTimeToWallClock` (`packages/sdk/src/input/output-time.ts`), with no Tone import. `audioTimeToWallClock` still reads Tone's context and calls it. `heardAt` calls it with the calibration context. The host imports `@practice-lab/sdk/output-time`.

**Checked.** `output-time.test.ts`, `calibration.test.ts` in the SDK, and `apps/web/src/sandbox/calibration.test.ts`: 32 passed. Typecheck passed.

**Left.** Not committed yet. A later `npm run tool -- push` is unchanged and still needs Bryan's OK; this commit changes no document.
