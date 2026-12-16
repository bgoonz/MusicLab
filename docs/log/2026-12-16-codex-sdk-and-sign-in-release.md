# Codex template-SDK release, output-time app, bug-hunt batch 1, sign-in links on (16 December, orchestrator)

- **Codex `codex/template-sdk-easy-wins`** (`0b7bfee7`, rebased to `ae70eaf6`): Groove Pads v7 can undo a groove load;
  `<lab-pads>` highlights the playhead with far fewer class changes, and `<lab-pitch-trace>` redraws its backdrop only
  when the scale or targets change. Reviewed by the orchestrator (no issues: the element builds once, so the
  backdrop key can't go stale). `npm run checks` all four, 99 e2e (friction-rhythm, input, quick-wins, templates).
- **Deploy** (Bryan: "Yes, deploy both"): rollback row `dcf75849`, sandbox then app from a clean worktree of it.
  It also carried output-time's app part (that session's rules blocked copying `.env.local`) and bug-hunt E25 batch 1
  (C-1, C-5, K-2, E-2, F-5; no rules, Worker or protocol change). Golden path 21/21 after each.
- **Sign-in links on** (Bryan: "Yes, turn them on"): `SIGN_IN_HANDOFF = "true"` (`0be1f815`), row `fd73e897`, Worker
  deployed from a clean worktree. `/handoff/redeem` now answers an empty request with 403 "refused" (was 503 "off").
  The Worker deploy also carried the 320 px template fixes (`20c4ece9`). Off again: set it back to "false" and deploy.
