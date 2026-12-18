---
status: active
updated: 2026-12-18T19:55:00Z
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

Blocked on two claims (asked both sessions 18 Dec ~19:30 UTC). When Song Studio 3 says yes or releases
`apps/web/src/sandbox/ToolFrame.tsx`: run `python3 <scratchpad>/toolframe_patch.py apps/web/src/sandbox/ToolFrame.tsx`
(or redo by hand: `onePressSave` wrapping both `createExportGate`, `onePress` on TakeHost), plus four lines of
`packages/sdk/reference.md`. When i18n-pass3 says yes: drop five unused texts from `apps/web/src/i18n/locales/*`
(`npx tsx scripts/i18n.ts apply <empty.json>`) and decide blocking.tsx / report-after-sign-in.

## Done

- Inventory (18 Dec): every useConfirm/window.confirm site and two-step wording in templates, SDK, app.
- Commits 5298642c, cab5bc20: save gate/takes/looper take the press; one press for comparison Publish, folder
  Stop using, live Start recording, Save this section; `<lab-shelf>` and riff trainer delete with Undo.
- `apps/web/src/app/one-press.test.ts` lists every kept question with its reason; usability.spec.ts checks one-press save.
- 17 reached e2e specs pass (score-player, my-files, shelf-phone, tab-riff-phone, sight-reading-listen).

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
