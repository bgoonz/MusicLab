# Gotchas

What another session would trip over, one file per area. Read a file only when you touch its area; a
question, research or a subagent needs none of them.

| Area | File |
|---|---|
| Browser tests, e2e ports, emulators, CI on Linux, screenshots, benches | [testing.md](testing.md) |
| iPhone and Android apps, TestFlight uploads, WebKit audio sessions, phone layouts | [phones.md](phones.md) |
| Web app, SDK, templates, AI builder examples, video, notation, design system | [app-sdk-tools.md](app-sdk-tools.md) |
| Worker, D1, Firestore rules, Stripe, Wrangler, CSP, deploys | [worker-and-deploys.md](worker-and-deploys.md) |
| Bundled scores and tabs | [scores-and-tabs.md](scores-and-tabs.md) |
| Working beside other sessions and agent worktrees | [sessions-and-worktrees.md](sessions-and-worktrees.md) |

**Adding one:** search first (`grep -ri <word> docs/gotchas`), then add one dated bullet to the closest file,
in the same commit as the work. Keep it to what to do and why. **Removing one:** when a test enforces it
with a failure message that says what to do, delete the bullet; the test is the reminder. Moved here from
the old session handoff on 16 December 2026; five bullets that tests already enforce were dropped then
(regenerating `sdk-names.ts`, card thumbnails, `cap sync`'s `Package.swift`, `npm ci` in a worktree, which
[rules.md](../rules.md) also says, and the `Rollback row` subject rule, which the change log no longer needs).
Older retired gotchas are in [history](../history/README.md).

Code-level invariants (things that must stay true in the code) are in
[conventions and invariants](../code-architecture/11-conventions-and-invariants.md).
