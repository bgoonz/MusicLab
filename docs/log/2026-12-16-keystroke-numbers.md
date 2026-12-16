# 16 December 2026: number fields that clamp while typing

Grok 4.7, branch `cursor/keystroke-numbers` (worktree `keystroke-numbers`). Not merged, not deployed.

**What changed.** Settings' default tempo and a routine drill's minutes keep each digit as it is typed. A finished number inside the range is stored immediately. A number outside the range stays on screen until the field is left, then it is clamped. Typing 120 in the tempo box used to become 300, because the minimum is 40 and the first digit was clamped before the rest was typed.

**Checked.** `apps/web/src/ui/bounded-number.test.ts` (4). Playwright on spare ports: typing 120 reloads as 120; typing 200 minutes shows 200, then 120 on blur; the existing "practice preferences" test still passes. Typecheck passed.

**Left.** The rest of pass 3 package C2. Not committed yet.
