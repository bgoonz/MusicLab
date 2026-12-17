---
status: done
updated: 2026-12-17T21:10:00Z
session: u2-one-tool-page
branch: claude/upbeat-elbakyan-61e20f
worktree: .claude/worktrees/quizzical-shtern-c31692
---

# U2: one tool page

## Goal

Package U2 of [the intuitive app plan](../plans/intuitive-app.md#u2-one-tool-page-l-after-u1): one component
(`tool/ToolPageLayout.tsx`) draws the page around a tool at `/t/:id`, `/templates/:file`, `/practice/:slug` and
`/community/:id`; one bar (back, name, Settings, Reset, Full screen, Share, ⋯); the ⋯ menu; one Share panel;
Add to your tools on a template; one Publish form; description, badges and How to practice under the tool.

## Next

Nothing for this session. Live with the Song Studio 2 combined release (sandbox, Worker, app); rollback row
`2c0de0ef` on main.

## Done

- `tool/ToolPageLayout.tsx` used by ToolPage, PracticePage, CommunityToolPage; bar parts passed into ToolFrame.
- ⋯ menu (`tool/ToolMenu.tsx`, order in `tool/commands.ts`), Share panel (`tool/SettingsLink.tsx`), Add to your
  tools on templates (`tool/add-template.ts`), card Publish opens `/t/:id#publish` (one form).
- 17 new strings in five languages; specs updated to use `fromMenu` (helpers.ts); new `u2-one-tool-page.spec.ts`.
- Phone listening sign: Stop stays on one line, level meter gives way (bar keeps its height).

## Tried

- none

## Files

- `apps/web/src/tool/`, `library/PracticePage.tsx`, `community/CommunityToolPage.tsx`, `community/PublishPanel.tsx`
- later: `sandbox/tool-bar.tsx`, `sandbox/ToolFrame.tsx` (held by i18n-group2 until it says so)

## Leave alone

- host↔sandbox messages: add only (iOS 1.0 (29) can't update)

## Needs a person

- none

## Verify

- `tests/e2e/u2-one-tool-page.spec.ts`; tool top ≤ 200 px at 1280x800; CLS < 0.1; search-page tests
