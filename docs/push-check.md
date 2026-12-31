# The push check

The repository is public and a push can't be taken back. Every push from every tool, Bryan's own terminal included, goes through
`.githooks/pre-push`, which runs [`scripts/push-check.mjs`](../scripts/push-check.mjs). The top of that file says what it stops. When it stops a push,
nothing was published: do what it says, or tell Bryan. Never use `--no-verify` or another way past it.

This page doesn't change who may push: see [rules](rules.md).

## Work that must not be public yet

Such as the fix for a security hole, while the hole is still open on the live site.

1. **Do it on a branch called `private/<name>`.** That is the rule. The check never lets such a branch out, nor its commits or added lines under
   another name. Land it like any other branch: once it has landed and is live, it goes out with `main`.
   Until then a `claude/...` branch cut from `main` waits too, if it holds that work.
   A line or file that `main` already had when the private commit was made, where that commit's own history had last met `main`, is `main`'s
   own and holds nothing back. Each private commit is judged by itself: what one of them brought in first stays held, whatever later commits or
   other branches merge. Nothing counts as `main`'s own for a marked commit, or while `main` waits to go live.
2. **`Keep-Private: <why>`, starting a line of the commit message, is the backup,** for work already on another branch. It holds the commit back even
   after it is live, until Bryan says it may go.

Only Bryan decides that a marked commit may be public.

## What it can't see

- A push that skips the hook, or a script that uploads some other way.
- A security hole that nobody put on a `private/` branch or marked.
- A mark taken off again by amending the commit, or written oddly (in brackets, after other words).
- Private work that was in this computer's `main` before the private commit that adds it was made: it counts as `main`'s own. So commit on the
  `private/` branch first, and copy nothing from it into `main` or a `claude/...` branch.
- The same when that first private commit is gone, because its branch was deleted, or it was squashed or made again on a `main` that has a copy.
  A rebase or cherry-pick is seen through, as the commit keeps its first date, unless that date is reset.
- A `private/` branch merged into `main` by hand instead of by `land`: `main` itself is stopped, but a `claude/...` branch cut from it isn't.
- Marked work copied with its lines changed, or that only removes lines. On a `private/` branch the commits themselves are still held back.
- A key of a kind it doesn't know, standing alone with no name beside it, such as a bare Cloudflare token or AWS secret. A password
  shorter than 16 letters, unless it is in an address.
- Anything inside a compressed file.
- A landing record or a line in `land.jsonl` written by hand.

GitHub has its own check for known kinds of key, which is on.
