# Resume files

> **Retired 19 December 2026.** The running note is now [HANDOFF.md](../../../HANDOFF.md) and the rules are [AGENTS.md](../../../AGENTS.md) and [rules.md](../../rules.md). This file is kept until the last sessions that used it finish, then moves to docs/archive.


A session is one chat with one model. Several sessions work on Practice Lab at once, on this Mac and on others, and none of them can see the others' conversations. A chat also ends when its credits or its context run out. The record of a task has to be a file, or the next session starts from nothing.

Each task in progress has one file in this folder. Rewrite the file as the work moves so it stays short. The status command prints every file in every checkout on this machine, including work that has not been committed:

```bash
npm run status
```

(`node scripts/resume-status.mjs` prints the resume part alone.)

Read the one file for the task you are taking. Before editing, read [status.md](../records/status-2026-12-19.md); gotchas are in [docs/gotchas](../../gotchas/README.md), by area. The steps for committing, deploying and secrets stay in [rules.md](../../rules.md).

`node scripts/resume-status.mjs --check` exits with an error when a file is missing a required part. The template is [_template.md](_template.md). Copy it; the leading underscore keeps the blank copy out of the list.

## Find work

- `active` means that session is in the task now. Leave it alone.
- `paused` means the next session can take it. The **Next** section is the start.
- `blocked` means **Next** is waiting on a person or on another task.
- A file with no update for 36 hours while still `active` is marked STALE. Treat it as paused unless that session still has a claim (`node scripts/claim.mjs`).
- A claim (`node scripts/claim.mjs`) with no file yet is still a claim.
- Two copies of the same slug: trust the newer `updated` time, and say so if you take it over.
- `docs/resume/done/` is history. The command skips it.

On this Mac the command reads every worktree, so a crashed chat is visible here even when the last edit was not committed. Another computer sees a file once that branch has been fetched. Pushing still needs Bryan's OK. If the branch is only on this Mac, say `local only` in its status.md Work in progress row.

## Claim a task

Do this before the first edit:

1. Run the status command. If the task already has an `active` file, it is taken.
2. Copy `_template.md` to `docs/resume/<slug>.md` in your worktree. The slug is short, lowercase, with hyphens: `template-first-use`.
3. Set `status` to `active` and `updated` to now in UTC (`2026-12-16T15:35:00Z`). `session` is the same label you gave `scripts/claim.mjs`. `branch` and `worktree` are where the work actually is (`.` for the main checkout).
4. Replace every "Replace this sentence." **Next** is one step a stranger can start with no chat: a command, a file, or a decision.
5. Claim its files: `node scripts/claim.mjs add "<session>" <path or dir/>... --intent "<slug>"` (it records the branch and worktree; no commit needed; an edit to a file another session holds is refused). The detail stays in the resume file.

## Keep it current

Rewrite the file at these moments, and not on a timer:

- before a long command, a deploy, or any step you could be cut off during
- when you commit the work (the resume file goes in that commit, on the task branch)
- when you are blocked, or when Bryan has to do something
- when you stop, or when the chat is running out of room

Rewrite **Next**, **Done** and **Tried** in place. **Done** stays at five bullets and **Tried** at three. Drop the older bullets; git has the rest. A file past about 3,500 characters is too long for the next session to read in full.

**Tried** is only for dead ends: what you already ruled out, in one line, so the next session does not repeat it.

**Next** is one step. "Continue the work" is not a step. "Run `npm run typecheck` in this worktree, then fix the staff-input error" is a step.

## When Bryan has to do something

His list is [human-tasks.md](../../human-tasks.md), and it stays the list. Add the item there, in the same commit, in the shape already used: an id, a checkbox, and the steps only he can do. In the resume file, one line with the id:

```markdown
## Needs a person

- A29. Turn on sign-in links once the Worker is live
```

Do not copy those steps into status.md. When he finishes one, tick it in `human-tasks.md`. The resume file does not get a second copy.

Filing the item is part of the work. A session that is low on context writes the line and moves on, rather than dropping the discovery or trying to do his step itself.

## Docs while the work is moving

One doc follows the behavior, in the same commit as the change:

- a feature a person uses: that feature's doc under `docs/features/`
- a plan you are carrying out: that plan's status line
- a gotcha another session would hit: one bullet in that area's file in `docs/gotchas/`, after a search

If nothing a person uses changed, do not open a doc to describe the session. The resume file is the note until you stop.

## Stop, pause, or finish

When you stop with work left: `status: paused`, **Next** still the real next step, `updated` set to now. Leave the file in this folder. Run `node scripts/claim.mjs clear`. Write a new `docs/log/YYYY-MM-DD-<topic>.md`. If the branch is not merged, keep its row under status.md's **Work in progress**.

When you are blocked: `status: blocked`, and the reason in **Blocked** or **Needs a person**.

When the task is finished: move the file to `docs/resume/done/<slug>.md`, set `status: done`, and cut it down to the frontmatter, **Goal**, **Done** (commits and what shipped), **Verify**, and any ids under **Needs a person**. Clear your claim. Update status.md's **Current state** and **Open tasks** if they changed.

Commit your log file and status lines with your last commit. Unfinished work is either merged into `main` or named in status.md's **Work in progress** and in a resume file.

## What stays out

No secrets, keys, account emails, or personal data. No transcript. No list of every file you opened. **Files** names the ones the next session will edit or read first. **Leave alone** names the ones that belong to someone else, or the approaches already rejected when **Tried** needs a pointer.

## The shape of a file

The frontmatter is one line per field:

| Field | What to write |
| --- | --- |
| `status` | `active`, `paused`, `blocked`, or `done` |
| `updated` | UTC, to the second, with `Z` |
| `session` | Who has it, in the same words as the claim |
| `branch` | The git branch the edits are on |
| `worktree` | Path from the main checkout, or `.` |

Then a `#` title and these sections, each with something under it (`none` when it is empty):

| Section | What goes there |
| --- | --- |
| **Goal** | What is true when the task is finished. One or two sentences. |
| **Next** | The one next step. |
| **Done** | What already happened. Five bullets at most. Newest first. |
| **Tried** | Dead ends only. Three bullets at most. |
| **Files** | Where the next session looks first. |
| **Leave alone** | Files and ideas it must not pick up. |
| **Needs a person** | Ids from `human-tasks.md`, or `none`. |
| **Verify** | The command or the check that shows the task is done. |

**Blocked** is optional. Add it when **Next** cannot be done yet.

[_template.md](_template.md) is the empty copy. [done/template-first-use.md](done/tools-and-templates/template-first-use.md) is a finished task: first-use guidance, shipped with the 16 December release. A done copy also stays in this folder so an older paused copy in another worktree is not the one to open.

## Why this shape

Skip this section if you are here to resume a task. It is for the next person who wants to change the process.

Standing instructions (`AGENTS.md`, `CLAUDE.md`, `rules.md`) stay short because they are read on every run. Claude's project-memory guidance is to keep that kind of file under about 200 lines, and to put a changing task somewhere else. The task file is rewritten rather than appended. The fields that earn their place, from handoff write-ups and from [Beads](https://yegge.ai/essays/introducing-beads-a-coding-agent-memory-system/) (a git-backed issue tracker built for coding agents), are the goal, what is done, what was tried and failed, the one next step, what to leave alone, and how to check.

Beads also fits the moment a session is almost out of room: the agent drops problems it noticed, unless writing them down is cheaper than solving them. Here that write-down is one item in `human-tasks.md`, or one bullet in **Tried**.

Beads itself is not installed. It is a separate database and a `bd` command, and every model on this project already reads Markdown. A status command over plain files sees uncommitted work in every worktree, which is the case a credit limit usually leaves behind.

One shared `HANDOFF.md` is the wrong fit. Several sessions write at once, and one shared file is how the session handoff grew past what a new chat can read. Task state stays in these files. Since 16 December `docs/status.md` keeps what is live and what is open, claims say who is in, and `docs/log/` has one file per session.
