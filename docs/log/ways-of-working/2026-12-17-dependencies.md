# Dependencies (17 December)

Reviewed whether a new package, TanStack Query in particular, would help. None would. The homepage is already 58.5 KiB Brotli over its 300 KiB script budget, and the jobs those libraries do are already done by the repositories, Firestore's persistent cache, and `useLoad`.

**What a reader gets.** [Dependencies](../../code-architecture/16-dependencies.md), linked from the architecture index, the stack table, the start-here list, and the conventions table. The published gzip sizes and the reasons are in that chapter. The byte cuts stay where they were: remeasure (refactor plan C0), then `sideEffects` (C1), then `zod/mini` when that week is wanted (C2, deferred 16 December as E13).

Nothing was deployed. Not committed. The admin chat bundles `code-architecture/*.md` by glob, so the new chapter is included on the next Worker deploy.
