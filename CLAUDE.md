# Practice Lab

Several Claude sessions, on different accounts and computers, work on this project. Before doing anything,
read [docs/session-handoff.md](docs/session-handoff.md): where things stand, who is changing what, open
tasks, and the working rules. Add yourself to its **In flight** list before editing, and update it before
you finish.

**Before every deploy**, add a row to [docs/plans/rollback.md](docs/plans/rollback.md): what was live before, what goes live,
and how to roll it back. **Deploy only `main`'s commit**, with `node scripts/deploy.mjs`: merge first; the script
refuses anything not on `main` or missing what's live. `--rollback "<reason>"` is for real rollbacks only.

Setting up a computer: [docs/handoff.md](docs/handoff.md). How the code fits together:
[docs/code-architecture](docs/code-architecture/README.md).

**⚠️ Paid AI key.** Paid AI runs on its own OpenRouter key ($300 total limit, expires 31 May 2027); free AI is
capped at $15/month. Remind the person before either runs out, at the start of any payments or Worker work. See
[credits.md](docs/features/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026).
