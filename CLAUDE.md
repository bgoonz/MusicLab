# Practice Lab

Several sessions (Claude, Codex, Cursor and others), on different accounts and computers, work at once
and cannot see each other's chats. The files in this repo are the shared memory.

Before editing:

1. Run `node scripts/resume-status.mjs`. The steps are in [docs/resume/README.md](docs/resume/README.md).
2. Read [docs/session-handoff.md](docs/session-handoff.md) through **Open tasks**, then stop. Search
   **Decisions and gotchas** for your area.
3. Claim the task in `docs/resume/<slug>.md` and add one **In flight** line. Leave another session's files alone.
4. Follow [docs/rules.md](docs/rules.md). Short version: never switch the main checkout's branch; commit
   only your own files, by name; don't push unless Bryan asks; a retired template or discarded tool is kept
   in [docs/archive](docs/archive/README.md); deploy only `main`'s commit with `node scripts/deploy.mjs`,
   after a row in [docs/rollback.md](docs/rollback.md).

Rewrite that file's **Next** before a long or risky step, and again before you stop or run out of room.
The next session continues from the file. Something only Bryan can do goes in
[docs/human-tasks.md](docs/human-tasks.md) in the same commit; the resume file stores the id.

**Finished work ships as soon as it is checked:** review, merge into `main`, run the checks, and deploy
if nothing is wrong (Bryan's standing OK, 9 December; steps in [rules.md](docs/rules.md#deploying)).
Live data, secrets, spending and pushing still need his OK each time.

Which doc to open: [docs/README.md](docs/README.md). Setup: [docs/setup.md](docs/setup.md). Code map:
[docs/code-architecture](docs/code-architecture/README.md).

**Paid AI key.** Paid AI uses its own OpenRouter key ($300 total, expires 31 May 2027). Free AI is capped
at $15/month. Remind Bryan before either runs out, at the start of payments or Worker work. See
[credits.md](docs/features/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026).
