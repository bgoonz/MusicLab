# 17 Dec 2026: GitHub secret scanning and CodeQL

Not deployed. `secrets.md` was left as it is: gitignored, untracked, not in history.

- Secret scanning alert 1 is a synthetic Google-style key in `apps/worker/src/admin-chat.test.ts` (first committed in `9737b66`). The fixture is now 31 characters after `AIza`, so it still trips `scrubSecrets` (30 or more) and no longer matches GitHub's 35-character pattern. The old string remains in that commit. Close the alert as used in tests after this is on `main`. It is not a live project key.
- CodeQL: linear scans replace the flagged regular expressions (manifest and script extraction, publish text, doc sanitizer, heading slugs, welcome address, style text, help links). HTML escaping now includes `'`. Host checks use an exact name or a leading dot. The layout-shift build passes arguments to `pnpm` instead of a shell string. Rollback cells escape backslashes. Two archived build samples no longer assign `innerHTML`.
- Left open on purpose: CodeQL in files Song Studio 2 holds (`packages/sdk/src/pdf.ts`, `packages/sdk/src/song/score.ts`, `packages/sdk/src/ui/parts/answer.ts`, `packages/protocol/src/export.ts`, `guide.ts`, `tool-file.ts`, `templates/interaction-standard.test.ts`, `apps/web/src/sandbox/MediaPanel.tsx`). Audio and video `src` alerts are blob URLs from local files, not HTML; dismiss those two as false positives.
- Checks: typecheck, lint, and the unit tests for the edited packages passed before commit. `npm run checks` records the full run on the commit.
