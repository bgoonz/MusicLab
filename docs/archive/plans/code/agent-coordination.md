# Agent coordination: what is left

> **Archived 29 December 2026.** Dropped. Bryan retired path claims on 19 December ([rules](../../../rules.md)); nothing here is waiting to be built.

Status (16 December 2026): queued. Step 1 waits for Bryan's OK ([E26](../../../human-tasks.md#e26)); steps 2 and 3 for a free session after that.

The [agent coordination research](../../research/08-agent-coordination.md) recommended a local path-claim
board: claims taken in one transaction, a hook that refuses the second writer before the edit, and a one-line feed
a person can watch. Most of it was built on 16 December: `scripts/claim.mjs` (claims in SQLite, refusals naming the
holder, expiry), `scripts/claim-hook.mjs` (edit-time for Claude, commit-time for every tool through
`.githooks/pre-commit`), the feed (`node scripts/claim.mjs feed`) and the board (`npm run board`).

These steps are still open, in order:

1. **Switch on the edit-time hook for Claude.** The entries were in setup.md until 25 December (retired; see its git history),
   but they aren't in `.claude/settings.json` yet, because they change what runs on every Claude edit. Bryan's OK:
   [E26](../../../human-tasks.md#e26).
2. **Edit-time hooks for Cursor and Codex.** Today those two are only checked at commit time, after two sessions
   could already have edited the same file. The report says Cursor can refuse an edit with its `preToolUse` and
   `beforeShellExecution` hooks. It says Codex can refuse with `PreToolUse` once its hooks are trusted, but Codex
   gives no `file_path`, so the hook has to read the paths out of `apply_patch` and `Bash` commands. Give
   `claim-hook.mjs` an adapter for each, keep it failing open, and add cases to `scripts/coordination.test.ts`.
   Check both vendors' current hook docs first, because the report didn't open every install page. This also needs
   Bryan's OK (E26), for the same reason as step 1.
3. **A phone alert for a refusal or a decision only Bryan can make.** Optional: E26 asks whether he wants it. The
   report suggests ntfy, but on its public server anyone who knows the topic name can read the topic. A
   self-hosted server, or another channel Bryan already uses, is safer. Ordinary claims stay on the Mac.

Nothing needs building for the report's remaining point: two sessions can claim different files and still break a
contract the files share. The rules already cover it: give a shared contract one owner, and keep sequential work in
one session.
