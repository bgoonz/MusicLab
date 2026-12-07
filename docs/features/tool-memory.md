# Tool memory (`lab.memory`)

Tools keep things the musician makes or opens between visits, like saved riffs, scores they
opened, or a practice log. Built 7 December 2026 on `claude/tool-memory`. It isn't merged or
deployed yet.

## For tool authors

There's one interface for every tool: `lab.memory("shelf")` returns a named list of items, and
`<lab-shelf shelf="…">` shows that list to the musician with Open, Rename and Delete. An item has
three parts:

- a name;
- data, as JSON up to 100 KB;
- optionally one file, up to 10 MB.

The calls are `add`, `list`, `get`, `update`, `put` (by name), `remove`, `file`, `clear`,
`onChange` and `lab.memory.usage()`. The details are in
[REFERENCE.md](../../packages/sdk/REFERENCE.md#labmemory-things-kept-between-visits).

`lab.save` is still the place for a tool's own state (its settings, best score). Use
`lab.memory` for a list of the musician's things.

## Where things are stored

| | Guest | Signed in |
|---|---|---|
| Names and data | IndexedDB `practice-lab-memory`, owned by the guest | Firestore `users/{uid}/memory/{itemId}`, so the items reach every device |
| Files | IndexedDB on this device | IndexedDB on the device they were added on, owned by the account |

- **Files don't sync.** On another device, `item.file.here` is `false` and `file()` returns
  `null`. Syncing them would need Firebase Storage, which isn't set up (see Follow-ups).
- **The tool never chooses where things go.** The host files every item under the tool's storage
  key, the same key `lab.save` uses: the tool id, or `community:<published id>`. A tool can't
  reach another tool's items, and a published community tool gets its own items, separate from
  yours. Item ids are made by the app (`mem-…`).
- **Moving a guest's items.** When a guest signs in, Library → Move to your account moves their
  items into the account and hands their files over to it on this device. A guest tool that gets
  renamed keeps its items (`moveDeviceMemory`).
- **Template progress already moves.** What templates saved with `lab.save` was already moved by
  `moveDeviceProgress`, so that wasn't a gap.
- **Asking to keep storage.** The first time memory is opened, the app asks the browser
  (`navigator.storage.persist()`) not to clear this site's storage when space runs low.

## Limits and safety

The same rules run in the app and in a downloaded tool file:
`handleMemoryRequest` in [protocol/memory.ts](../../packages/protocol/src/memory.ts).

| Limit | Value |
|---|---|
| Shelf name | 1–40 characters: lower-case letters, digits, dashes |
| Item name | Up to 120 characters |
| Data per item | 100 KB |
| File per item | 10 MB |
| Items per tool | 200 |
| Data per tool | 5 MB |
| Files per tool | 50 MB |
| Files from all tools on the device | 500 MB |

How the rules keep things safe:

- **One request at a time.** Requests to one backend run in order, so two changes to the same
  item can't undo each other (for example, a rename and a speed save).
- **Retries when the app is busy.** The sandbox's limit of 10 requests a second still applies. The
  SDK tries a memory request again after 0.25, 0.5 and 1 second when the app answers
  "Too many requests".
- **Firestore rules.** In `firestore.rules`, `users/{uid}/memory/{itemId}` is owner-only. A write
  must have exactly the expected fields, within the limits above, and an item can't move to
  another tool or shelf.
- **What the musician sees.** Settings → Your data → *Kept by tools* lists each tool's items and
  files, with a Delete for each. Delete all tools and Delete account remove memory too. The
  export file includes the items' names and data but not their files; importing an export
  restores the items, without files. The tool bar's Reset leaves memory alone, and its message
  says so.

## Code

| Area | Files |
|---|---|
| Protocol | `packages/protocol/src/memory.ts`: schemas, limits, the handler, and an in-page backend. `"memory"` is in `REQUEST_METHODS`. |
| SDK | `packages/sdk/src/memory.ts` (`lab.memory`), `ui/elements/shelf.ts` (`<lab-shelf>`), and `standalone-memory.ts` (IndexedDB, for a downloaded tool file). |
| App | `services/memory.ts`: device items, the file store, the backend, moving a guest's items, and forgetting a tool's items. `FirestoreMemoryRepository` in `services/firestore.ts`. `services.memory` and `services.memoryFiles`. `ToolFrame` passes the backend to `SandboxController`. |
| Settings | `app/ToolMemory.tsx` |

Tests:

- unit tests: `protocol/memory.test.ts`, `sdk/memory.test.ts`, `web/services/memory.test.ts`;
- browser tests: `tests/e2e/score-player.spec.ts`.

## Score Player v3

Score Player is the first template to use memory. Every score opened from a file is kept under
**Your scores**: the MusicXML, gzipped, as the item's file, and that score's speed, loop and
speed trainer as its data. Opening the same file again updates it rather than adding a copy. The
last score opens by itself on the next visit. The one score version 2 kept with `lab.save` moves
onto the shelf once.

## Deploying

This change goes to the sandbox, Worker, app and Firestore rules together:

- the sandbox needs the SDK;
- the Worker needs the builder's `REFERENCE.md`;
- the app needs the protocol and the host side;
- the Firestore rules must be live before a signed-in person keeps anything.

## Follow-ups

- **Files in the cloud.** This needs Firebase Storage, which Bryan would set up in the console.
  It would also need storage rules, a per-person size limit and a cost check.
- **Other templates.** Tab Riff Trainer's *My riffs* (now inside `lab.save`, so 100 KB in all),
  Transcribe Helper's markers per file, Looper's saved loops, and a practice log in Practice
  Timer.
