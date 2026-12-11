# Practice Lab

Several sessions (Claude, Codex, Cursor), on different accounts and computers, work on this project at once.
Before doing anything:

1. Read [docs/session-handoff.md](docs/session-handoff.md): what's live, who is changing what, open tasks.
2. Follow [docs/rules.md](docs/rules.md), the working rules. The short version: add an **In flight** line
   before editing; never switch the main checkout's branch; stage and commit only your own files, by name;
   don't push unless Bryan asks; a retired template or discarded tool is kept in
   [docs/archive](docs/archive/README.md), never just deleted; deploy only `main`'s commit with `node scripts/deploy.mjs`, after adding a row to
   [docs/rollback.md](docs/rollback.md). **Finished work ships as soon as it is checked:** review the committed
   code, merge, run the tests, and deploy if no issues are found (Bryan's standing OK, 9 December; steps in
   [rules.md](docs/rules.md#deploying)). Live data changes, secrets, spending and pushing still need his OK each time.

Bryan's own to-do list (only he can do these, ranked): [docs/human-tasks.md](docs/human-tasks.md). When he finishes one, tick it; add new human-only items there.

Which doc to open for what: [docs/README.md](docs/README.md). Setting up a computer:
[docs/setup.md](docs/setup.md). How the code fits together: [docs/code-architecture](docs/code-architecture/README.md).

**⚠️ Paid AI key.** Paid AI runs on its own OpenRouter key ($300 total limit, expires 31 May 2027); free AI is
capped at $15/month. Remind the person before either runs out, at the start of any payments or Worker work. See
[credits.md](docs/features/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026).
