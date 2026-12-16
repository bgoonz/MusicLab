---
status: paused
updated: 2026-12-16T15:44:33Z
session: Codex, handed off 16 Dec to save credits
branch: main
worktree: .
---

# First use of the 25 practice templates

## Goal

Ship the first-use hints and six playable examples that are already merged (`9b9b02f9`) once their checks have run on the merged tree.

## Next

Read **In flight** in the handoff. If a release of `main` is already running and its commit contains `9b9b02f9`, let that release cover this and do not start a second heavy run. Otherwise run the specs in [the plan's pickup list](../plans/template-first-use.md#pickup-before-deployment) through `scripts/heavy.sh` on spare ports, then ship the app together with whatever else is already on `main`.

## Done

- Merged to `main` at `9b9b02f9` on 16 Dec. That session did not deploy.
- Before the merge: typecheck, lint, unit tests, Worker tests, and a 25-page Chromium sweep. Queued reruns were stopped on purpose.

## Tried

- Don't repeat the pre-merge browser sweep as if this were still an unmerged branch. The merge is inside `62d008ce` and later commits on `main`.

## Files

- The behavior is already on `main`. The write-up is [docs/plans/template-first-use.md](../plans/template-first-use.md).
- Screenshots from that session: `.claude/worktrees/template-first-use/.cache/first/`.

## Leave alone

- Template HTML and the SDK. Template quality owns those files.
- Localization's files. It is waiting to wrap these pages after this ships.

## Needs a person

- none

## Verify

- The spec names in the plan's pickup section, plus layout shift and the revised menu in WebKit.
- After a deploy, live `/deploy-meta.json` for the app is `9b9b02f9` or a later commit that contains it.

## Blocked

The combined release of `main` is in flight (Claude, 16 Dec): checks, then sandbox, Worker (migration 0020) and the app. This change is already on `main`, so it ships with that release. Start the pickup checks only if that **In flight** line is gone and the live app still does not contain `9b9b02f9`.
