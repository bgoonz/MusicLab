---
status: blocked
updated: 2026-12-17T20:35:00Z
session: E27 stems setup (cool-spence)
branch: claude/cool-spence-28c00c
worktree: .claude/worktrees/cool-spence-28c00c
---

# E27: stems service on Modal, live in Song Studio

## Goal

Separation (vocals, drums, bass, other) works on practicelabmusic.com, its real cost per song is measured, E27 in
`docs/human-tasks.md` is ticked, and `docs/features/song-studio.md`, a `docs/log/` file and `docs/status.md` say so.

## Next

Wait for `claude/song-studio-2` to be in main (`git merge-base --is-ancestor claude/song-studio-2 main`), then merge
main into this branch, `npm run checks`, merge into main, rollback row, `node scripts/deploy.mjs app`. Then Bryan sets
the two Worker secrets (commands below), then check the live path.

## Done

- Bryan: Modal account (workspace `bryan-guner`), card on file, spend limit $20/month (17 Dec).
- Modal CLI 1.7.1 through `uv tool install --python 3.12 modal` (Mac's Python is 3.9; Modal needs 3.11+). Binary at
  `~/.local/bin/modal`; linked with `modal setup` (token in `~/.modal.toml`, profile `bryan-guner`).
- Modal secret `stems` (STEMS_SECRET, STEMS_ORIGINS = the five deploy.json appOrigins). The same secret is in the
  Mac's Keychain as `practice-lab-stems-secret` (account `practice-lab`), never printed.
- `services/stems/app.py` reviewed, fixed, deployed (commit e0ef9e1c). Address:
  `https://bryan-guner--practice-lab-stems-stems-web.us-east.modal.run` (endpoint `/separate`).
- Tested with a generated song: refusals (no/fake/reused ticket 401, foreign origin preflight 400, GET 405); 30 s song
  15 s warm, parts aligned and same length; 6.5 min song 121 s from cold (limit 150). Cold start ~11 s.
- Test cost on 17 Dec, all runs plus image build: $0.058 (T4 $0.041, CPU $0.012, memory $0.005).
- CSP connect-src has the address; `deploy.json` `stemsOrigin`; `apps/web/hosting-csp.test.ts` checks it. Committed,
  not deployed. (The CSP is report-only, so it does not block the upload either way.)

## Tried

- `modal deploy` does not print the URL of an asgi_app on a class; got it with
  `~/.local/share/uv/tools/modal/bin/python -c "import modal; print(modal.Cls.from_name('practice-lab-stems','Stems')().web.get_web_url())"`.
- After a redeploy, a warm container of the old version answered for up to the 30 s idle window.

## Files

- services/stems/app.py, services/stems/test_ticket.py, deploy.json, firebase.json, apps/web/hosting-csp.test.ts

## Leave alone

- Song Studio 2's files (templates/song-studio.html, packages/sdk/src/song/, apps/web/src/sandbox/) until it is merged.

## Needs a person

- 17 Dec: Bryan consented to a session running these for him ("I give consent to run them"). In `apps/worker`,
  after the CSP is live (this makes the feature visible):
  `printf %s "https://bryan-guner--practice-lab-stems-stems-web.us-east.modal.run/separate" | npx wrangler secret put STEMS_URL`
  and `security find-generic-password -s practice-lab-stems-secret -w | npx wrangler secret put STEMS_SECRET`.

## Verify

- `python3 services/stems/test_ticket.py`; `npx vitest run apps/web/hosting-csp.test.ts`;
  `~/.local/bin/modal billing report --for today --show-resources` for cost.
