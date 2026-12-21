---
name: music-practice-app-architecture
description: Turn a music practice app idea into a buildable first release. Define a reusable exercise interface, playback ownership, saved progress and tests for the complete practice session.
---

# Build a Music Practice App from a Product Brief

Use when a developer wants to build or extend a music learning product. Start with one end-to-end experience. Preserve the requested stack and existing public interfaces. With only a brief, supply code in chat using typed pseudocode or TypeScript. If asked to change a project, work within the supplied project conventions and scope.

## Design the first playable session

1. Write one observable goal in the musician’s words. Trace input → setup → first sound or visual cue → attempt → feedback → repeat → reopen. Pick a minimal path that still works without an account or analysis service when possible. List deferred features separately.
2. Identify which facts survive closing the app. Distinguish immutable source assets, versioned exercise definitions, transient session state and append-only attempts. Give identifiers, units and a migration or rejection rule for unknown versions. Keep playback position, oscillator nodes and object URLs out of durable exercise data unless a separate resume bookmark is needed.
3. Sketch a typed exercise contract. Give the host responsibility for transport, storage, permission prompts and teardown. Exercises specify content, allowed actions and what constitutes a result. Use a second exercise as a design check. If adding it requires duplicating the player, narrow the interface. Avoid a plugin system until a second case justifies it.
4. Model transitions explicitly. Cover invalid inputs, interrupted permission requests, stale analysis after switching songs, Stop during loading, and missing local files. Give every asynchronous result a session identity. Reject stale work before it mutates the UI or starts sound. Make Stop idempotent.
5. Define a small implementation with a pure state transition or validator in the target language. Include a fixture and checks with expected outcomes. For implementation requests, connect the smallest complete path through the existing UI and report checks actually run. For design requests, return the contract, one walkthrough, tradeoffs and an ordered build plan.
6. Include keyboard and touch operation, a visible non-audio signal and a way to practice without granting microphone access. Keep raw recordings local unless the product explicitly calls for consented transfer. Distinguish player self-report from measured performance. Never infer improvement from time spent alone.

## Worked example

> Design Song Lab, a browser music practice app. A guitarist opens a recording, repeats a passage and saves a tricky change for tomorrow. How do I add a rhythm exercise later without building two players?

## Song Lab · First release

Ship one flow. Choose a local recording, mark two boundaries, press Play, then Stop and mark the passage “again” or “comfortable.” Reopen it tomorrow with the same boundaries. Defer automatic chord detection until manual practice works.

```ts
type Exercise =
  | { kind: "passage", assetId: string, fromMs: number, toMs: number }
  | { kind: "rhythm", bpm: number, onsetsInBeats: number[] }

type Card = { version: 1, id: string, revision: number, exercise: Exercise }
type Attempt = {
  id: string, cardId: string, revision: number,
  endedAt: string, selfRating: "again" | "comfortable"
}

function validPassage(x: Extract<Exercise, {kind: "passage"}>, lengthMs: number) {
  return [x.fromMs, x.toMs, lengthMs].every(Number.isFinite)
    && x.fromMs >= 0 && x.fromMs < x.toMs && x.toMs <= lengthMs
}
```

**Ownership.** A passage supplies a clip, a rhythm supplies timed hits. One session controller owns Play, Stop and the highlighted beat. Save cards and attempts by ID in local storage with a separate local asset store. Keep edited revisions so yesterday’s result still refers to yesterday’s passage.

**Build order**

1. Wire a file picker and numeric boundary inputs. Disable Play for invalid ranges. Show the current position in text.
2. Start from a button press. Stop cancels the session and releases its sources. On file change, invalidate the previous session before decoding again.
3. Save a rating once per attempt. If the recording is missing, offer to reconnect it and recheck the boundaries.

**Acceptance tests** — A 12–17 second range fits a 20-second clip. A 17–17 range fails. Open A then B and finish decoding A last. Only B can play. Stop twice, reopen the card and verify one rating and no autoplay.

## About the example

Song Lab is a sample project inspired by [Practice Lab](https://practicelabmusic.com/). The example uses illustrative interfaces. No Practice Lab account, source code or service is required.
