# 16 December 2026 · Template and SDK easy wins

Local review on `codex/template-sdk-easy-wins`, using `5cdb8f23` as the baseline. The two versions run side by side using their own sandbox builds. The [comparison](http://localhost:5293/.cache/template-sdk-comparison.html?view=groove) runs on this Mac with Firebase disabled. Comparison edits are held in memory. The [worktree app](http://localhost:5293/practice/online-drum-machine) uses guest storage as usual.

- Groove Pads confirms which groove loaded and restores the preceding pattern with Undo groove load. Undo lasts until the next pad edit. Restoring uses the existing autosave path and the same pattern format.
- The shared pad playhead updates the outgoing and incoming columns. In a 10-by-16 grid this took 20 pad class operations per step, down from 160. Pad labels are also built from one parse of the row names per render.
- The shared pitch trace redraws its grid, target bands and note labels when their scale, targets or tolerance change. Over 64 steady readings after initialization, the two SDK versions replaced 192 and 0 background layers respectively. Both figures describe DOM work in the comparison fixture.

The [code reuse review](../../plans/code/code-reuse-2026-12-15.md) already identifies two follow-ups worth keeping separate from this pass. Staff Reader and Key Signatures still need mode-switch coverage before moving to the newer cleanup harness. Sharing the stave menu would reduce drift between in-tool sheets and the score player, and calls for checking both entry points. Groove Pads is also an AI-builder example, so a future release that embeds the changed template will include its new undo code in the example.

Typecheck, lint, 78 focused unit tests, 302 Worker tests and nine focused Chromium tests passed. The full root unit suite waited on another worktree's Playwright run. The comparison itself passed a separate Chromium check against both sandboxes, including undo, the SDK counters and the worktree's public tool route. The branch remains local for preview.
