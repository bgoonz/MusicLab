# Security and privacy

What is still open is [security work still open](../../security/remaining.md). That file is the combined list from the [1 December audit](../../security/audit-2026-12-01.md), GitHub issue 18, and the 4 December source pass. [Roadmap phase 21](../../archive/records/roadmap.md#phase-21--security-audit-fixes) is the audit checklist, with each item marked done or open. The sandbox threat model is [sandbox security](../../security/sandbox-security.md).

The release blocker and every high-priority audit item are fixed. This page no longer repeats that list. The rules below are the part that belonged here: how new SDK capabilities have to cross the sandbox boundary.

## Privacy rules for new SDK capabilities

The survey's proposals ([listening](../sdk/sdk-listening-and-analysis.md), [media and recording](../sdk/sdk-media-and-recording.md),
[tool data](../sdk/sdk-tool-data-and-host-bridge.md)) add new things that cross the sandbox boundary. Keep
these rules ([sandbox security](../../security/sandbox-security.md)):

- Raw microphone audio, recordings and the musician's files never enter a tool. Tools get events,
  derived features (low-rate, not reversible to speech) and playback handles.
- Every new capability is a manifest permission, shown on the tool page before use ("what the tool uses
  and what is shared"), and counted in the host's message budget.
- Exports and share links are confirmed by the musician in the app, never sent silently by a tool.
- Takes stay on the device unless the musician syncs or submits them; submissions to a teacher need
  retention limits and consent like live-lesson recordings.
- Scores a tool reports can be faked; anything ranked between people (leaderboards) needs a server-side
  check or must be labelled as self-reported.
