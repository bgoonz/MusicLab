# Session handoff (retired 16 December 2026)

**Don't edit this file.** It was split so sessions stop colliding in one large file:

| What it held | Where it is now |
|---|---|
| A task's live state | its [resume file](resume/README.md) |
| Current state, Work in progress, Open tasks | [status.md](status.md) (under 10 KB), plus `npm run status` for live commits, worktrees, claims and locks |
| In flight lines | `node scripts/claim.mjs add "<session>" <paths>` (enforced path claims in the shared git folder, no commit) |
| Decisions and gotchas | [gotchas/](gotchas/README.md), one file per area |
| Log | [log/](log/README.md), one new file per session; the old log is [log/archive-to-2026-12-16.md](log/archive-to-2026-12-16.md) |
| Working rules | [rules.md](rules.md) |

The full file as it was is in git history (`git show 'HEAD~1:docs/session-handoff.md'` from the split commit).
