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
   A line the private work only repeats, which `main` already had where the two last met, is `main`'s own and holds nothing back.
2. **`Keep-Private: <why>`, starting a line of the commit message, is the backup,** for work already on another branch. It holds the commit back even
   after it is live, until Bryan says it may go.

Only Bryan decides that a marked commit may be public.

## What it can't see

- A push that skips the hook, or a script that uploads some other way.
- A security hole that nobody put on a `private/` branch or marked.
- A mark taken off again by amending the commit, or written oddly (in brackets, after other words).
- Private work already in this computer's `main` when the `private/` branch merges that `main`: it counts as `main`'s own. `main` itself must still
  have landed and be live.
- Marked work copied with its lines changed, or that only removes lines. On a `private/` branch the commits themselves are still held back.
- A key of a kind it doesn't know, standing alone with no name beside it, such as a bare Cloudflare token or AWS secret. A password
  shorter than 16 letters, unless it is in an address.
- Anything inside a compressed file.
- A landing record or a line in `land.jsonl` written by hand.

GitHub has its own check for known kinds of key, which is on.
