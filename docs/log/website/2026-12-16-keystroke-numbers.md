# 16 December 2026: number fields that clamp while typing

Grok 4.7, branch `cursor/keystroke-numbers` (worktree `keystroke-numbers`); paused, then finished by the bug-hunt E25 session (Claude Opus 5.5) at Bryan's request. Merged `00bfcce9`, live in the app at `8b8d470d` (golden path 21/21).

**What changed.** Settings' default tempo and a routine drill's minutes keep each digit as it is typed. A finished number inside the range is stored immediately. A number outside the range stays on screen until the field is left, then it is clamped. Typing 120 in the tempo box used to become 300, because the minimum is 40 and the first digit was clamped before the rest was typed.

**Checked.** `apps/web/src/ui/bounded-number.test.ts` (4). Playwright on spare ports: typing 120 reloads as 120; typing 200 minutes shows 200, then 120 on blur; the existing "practice preferences" test still passes. Typecheck passed.

**Agrees with C-5.** A drill's planned minutes stay 1–120 (`DRILL_PLANNED_MAX_MINUTES`, the routine editor and the planner schema); C-5 counts a drill's time up to three hours, so a drill can run over its plan and is never cut short of it. A unit test ties the three together. Routine, Settings and calendar e2e: 136 passed; `npm run checks` passed on `00bfcce9`.

**Left.** The rest of pass 3 package C2 (W-2 to W-6, W-8 to W-12).
