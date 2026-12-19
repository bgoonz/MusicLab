---
name: resume-work
description: >-
  Keeps a Practice Lab task resumable after a session stops or runs out of
  credits. Use at the start of coding work, before a long command or a deploy,
  when context or credits are running low, when pausing or handing off, and
  before the session ends.
---

# Resume the work

_Retired 19 December 2026: tasks hand off through [HANDOFF.md](../../../../HANDOFF.md) now._

The file shape, the size caps and the worked example live in
[docs/resume/README.md](../../../resume/README.md). Read that file and follow it.
The list below is only the moments, so they are not missed.

1. At the start, run `npm run status` (it includes every resume file). Read the one resume file for the task you are taking. An `active` file belongs to the session named in it.
2. Before the first edit, claim `docs/resume/<slug>.md` and claim its files: `node scripts/claim.mjs add "<session>" <path or dir/>... --intent "<slug>"`.
3. Rewrite **Next** before a long command, a deploy, or any step you could be cut off during. Commit that file with the work.
4. When the work needs Bryan, add the item to `docs/human-tasks.md` in that commit. The resume file gets the id only.
5. When behavior a person uses has changed, update the one feature or plan doc in that same commit.
6. Before you stop, or when the chat is running out of room, rewrite **Next**, **Done** and **Tried**. Then set the file to `paused`, or move a finished file to `docs/resume/done/`. When you stop, `node scripts/claim.mjs clear`, a new `docs/log/YYYY-MM-DD-<topic>.md`, and the changed lines of `docs/status.md`.

Rewrite those sections in place. Never write secrets, keys, emails or personal data.
