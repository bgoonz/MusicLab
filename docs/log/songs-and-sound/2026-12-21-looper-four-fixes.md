# Looper: false interruption, count-in, ring, layer names (21 December)

Bryan's phone test of TestFlight 1.0.2 (42), Free mode, headphones in. Branch `claude/looper-four-fixes`.
What changed and why: [looper-flow.md](../../features/tools/looper-flow.md#testflight-102-42-fixes-21-december-branch-claudelooper-four-fixes).

**Reproduced before fixing:**
- Interruption: unit tests drive `LooperHost.interrupt()` while a first layer is still getting its context
  (state "empty"), and while it waits for the first note; before, ToolFrame skipped the looper in both.
- Count-in: `looper-overdub.spec.ts` "…wait with the clicks while the phone pauses the sound" holds every
  audio context (tool and app) suspended 1.2 s after the press. On the old template the "4" showed 1.19 s
  before its click; now every number changes 0–0.12 s after its click is heard.
- Ring: `packages/sdk/src/looper.test.ts` gives the app page a wall clock 1.3 s off the frame's and
  uneven message delays; the place stays within 5 ms. `looper.test.ts` checks the heard position with
  0.25 s of output delay.
- Names: `looper.test.ts` (delete layer 2 of 3, record: Layer 2; undo/redo) and `looper.spec.ts` (after
  "Delete Layer 1" the one left reads "Layer 1").

**Not reproducible here:** iOS's own interruption with AirPods (the page side is tested with the fields
the Swift side now sends; the Swift file typechecks against the last archive). Whether both audio contexts
stall together on the phone is an assumption: if only the tool's stalls, the count-in now waits but the
overdub's start (the app's clock) doesn't. Bryan's check: [C27](../../human-tasks.md#c27).
