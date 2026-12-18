---
status: active
updated: 2026-12-18T19:20:00Z
session: U8 one press (Opus)
branch: claude/u8-one-press
worktree: .claude/worktrees/u8-one-press
---

# U8: one press does it

## Goal

Rule 9 of docs/interaction-standard.md applied everywhere: a press does it at once; the second confirming
step goes, except for what can't be brought back (U5's list), money and someone else's access. Plan:
docs/plans/intuitive-app.md, "U8. One press does it". Ship it (review, merge, checks, deploy).

## Next

Finish the changes listed under Files, then `apps/web/src/app/one-press.test.ts` (the allowlist of kept
questions), then review `git diff main...claude/u8-one-press`.

## Done

- Inventory (18 Dec): every useConfirm/window.confirm site and two-step wording in templates, SDK, app.

## Tried

- none

## Files

- lab.export / takes save / looper save: one press in built-in templates (save-file.ts, controller.ts, takes.ts,
  looper.ts; ToolFrame.tsx is Song Studio 3's claim: asked them).
- One press: PromptComparison "Add to my tools", MyFiles "Stop using" folder, LiveRoom "Start recording"
  (the notice moves beside the button), AudioPractice "Keep section" (default name, rename after).
- Delete then Undo: `<lab-shelf>` (SDK), tab-riff-trainer "Tap again to delete".
- community/blocking.tsx and CommunityToolPage.tsx (report after sign-in) are i18n-pass3's claim: asked them.

## Leave alone

- templates/song-studio.html and every Song Studio 3 claim.

## Needs a person

- none

## Verify

- `npm run checks`; `npm run e2e:changed`; a built-in template's lab.export saves on one press.
