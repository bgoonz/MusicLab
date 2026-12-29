# Agent handoff: pick up the work from here

**For Bryan:** when you switch to another Claude account, from Claude to Codex or Cursor, or back, tell the new
agent: *"Read `docs/agent-handoff.md` and pick up the work from there."*

**For the agent writing it:** this file holds one snapshot, which replaces the last one. Whenever the work in
flight changes a lot, and above all when Bryan says he's about to switch accounts or run out of usage,
**overwrite everything below the line** with what is true now:
- what is in flight;
- where each piece lives;
- the exact next step for each;
- what waits on Bryan.

Keep it short: point to branches, worktrees, plans and HANDOFF.md, not to the code itself. Commit it on your own
branch and land it with `npm run land -- none "Agent handoff snapshot"`, which takes about 30 s for docs only.
If land is blocked, leave it committed and tell Bryan. No history is kept here: git has the old snapshots.

**For the agent picking it up**, whatever the provider:
1. Read [AGENTS.md](../AGENTS.md), then [HANDOFF.md](../HANDOFF.md), then the snapshot below.
2. Run `git fetch`, `git log --oneline -10 main`, and `npm run who`: the unfinished branches and worktrees, which
   account was on each, and what is landing or signed up to land. The last lines of `.git/practice-lab/land.jsonl`
   say how recent landings ended.
3. After a switch, the old chats and their background agents are out of reach. When both accounts are in use, one
   marked "active now" is still being worked on: leave it alone. Their work is on their **branches
   and worktrees**, as listed below. Nothing is lost unless a branch is missing.
4. Continue each item from its **Next step**. Start one chat or agent per item where your tool allows it, each
   in its own worktree. Never two writers on the same files: the snapshot says which items touch which files.
5. Rewrite this snapshot when you stop.

---

## Snapshot: 29 December 2026 (Claude Opus, docs session)

Everything in the 21 December snapshot has landed. The work in flight is the batch in the
[pickup note](plans/pickup-2026-12-28.md), which names each task's branch; each branch's own `HANDOFF.md` has its next step.
Its worktrees are under `.claude/worktrees/` (`npm run who`). Nobody has written a fuller snapshot since.

One leftover: worktree `agent-a42b47b5449dbe75d` (`claude/chord-chart-overflow`) has uncommitted changes from an earlier fix
of the Chord Play-Along chart. The fix that shipped is another one, so it can go once Bryan agrees.

What waits on Bryan is in [human-tasks.md](human-tasks.md).
