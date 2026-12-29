# Pick up where we left off

**For Bryan:** open a new chat on either Claude account, or in Codex or Cursor, and say *"Pick up where we left off."* Nothing
has to be written beforehand, even if the other account ran out suddenly.

**For the agent:** the old chats can't be reached, but their work is on their branches. Work out what is left, tell Bryan, then
carry on.

1. Read [AGENTS.md](../AGENTS.md) and [HANDOFF.md](../HANDOFF.md), then run `git fetch` and `npm run who`. `who` also shows
   what is landing or signed up to land; the last lines of `.git/practice-lab/land.jsonl` say how recent landings ended.
2. Read [focus and parked work](focus-and-parked-work.md) for the order and what is on hold, and
   [human-tasks.md](human-tasks.md) for what waits on Bryan.
3. For each unfinished branch, read the **Next step** in its own `HANDOFF.md`: in its folder, or
   `git show <branch>:HANDOFF.md`. None written? Go by its commits, its uncommitted changes and its row in the focus list.
   Where that list and the branch disagree on the state, the branch is newer; a hold in either one stands.
4. Sort them:
   - **Leave alone:** active now, landing, signed up or listed as next to land; on hold, parked, or replaced by a newer branch.
   - **Ask Bryan first:** the account is `unknown` or there is no branch, as a chat `who` can't see may be on it; or the next step
     needs his yes or something only he can do. A yes he gave another chat counts only if the repository quotes it
     for that exact step.
   - **Ask before landing any branch you didn't write.** Idle isn't finished: the chat that signs up landings may be about to
     take it. If it changes what musicians see or use, tell Bryan whether the repository records his yes to it going
     live. Passing tests are not that yes; if none is recorded, ask for it.
   - **Take:** the rest, in the focus list's order.
5. Tell Bryan in a few lines what you will take, what you are leaving, and what you need from him. Then start.
6. Right before you touch a branch, run `npm run who` again: skip it if it has become active. Work in the folder it already
   has, or make a worktree for it. Look through any uncommitted changes and commit them by name before adding your own. One
   chat or agent per branch, never two on the same files.

This works only if unfinished work is committed with its next step as it goes ([rules](rules.md#starting-and-finishing)).
