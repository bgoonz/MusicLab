---
status: active
updated: 2026-12-17T16:58:48Z
session: U3 stage B (tools onto shared parts)
branch: claude/angry-wright-67f824
worktree: .claude/worktrees/angry-wright-67f824
---

# U3 stage B: every tool onto the shared parts

## Goal

Move the templates onto the stage A parts ([plan](../plans/intuitive-app.md#u3-shared-tool-parts-then-every-tool-l-two-stages))
until `templates/interaction-standard.test.ts`'s EXCEPTIONS list holds only named cases. Loop a Passage waits for Song Studio 2.

## Next

Convert `templates/interval-ear.html` (Ear Trainer): Settings, Start and Next as two buttons, answer words.

## Done

- Parts now build at once on connect (downloaded tool files run the tool's script before DOMContentLoaded).

## Tried

- none

## Files

- templates/ (not video-loop-practice.html), packages/sdk/src/ui/parts/

## Leave alone

- templates/video-loop-practice.html and song-studio.html (Song Studio 2 session).

## Needs a person

- none

## Verify

- `npx vitest run templates packages/sdk`; each template's e2e specs (`npm run e2e:changed`).
