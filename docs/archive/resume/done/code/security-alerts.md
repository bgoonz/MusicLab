---
status: done
updated: 2026-12-17T20:25:00Z
session: Bryan / Mac, T3 (Grok 4.7, security alerts)
branch: claude/security-alerts
worktree: .claude/worktrees/security-alerts
---

# GitHub secret and code scanning

## Goal

Clear the open GitHub secret-scanning alert and the CodeQL alerts that are not in files another session holds. Leave the local `secrets.md` in place (it is gitignored).

## Next

none

## Done

- Shortened the admin-chat test fixture so it no longer matches GitHub's Google API key pattern.
- Replaced the flagged scans, escapes and the layout-shift shell call outside other sessions' files.
- Left Song Studio 2's files alone. `secrets.md` was not edited.

## Tried

- Rewriting git history to drop the old fixture was not done: that needs a force push.

## Files

- See [the log](../../../../log/ways-of-working/2026-12-17-security-alerts.md).

## Leave alone

- `secrets.md`
- Song Studio 2's claims, including `pdf.ts`, `packages/sdk/src/song/`, `packages/sdk/src/ui/`, `packages/protocol/src/`, `templates/interaction-standard.test.ts` and `MediaPanel.tsx`

## Needs a person

- none

## Verify

- `npm run checks` on the commit, then close secret-scanning alert 1 as used in tests.
