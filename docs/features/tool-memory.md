# Tool memory (`lab.memory`)

Tools keep things the musician makes or opens between visits, like saved riffs, scores they
opened, or a practice log. Built 7 December 2026 on `claude/tool-memory`, readied for deploy 8 December (main merged in, rules
tested on the emulator). It isn't merged or deployed yet.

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

On phones a shelf isn't part of a round, so its card is marked `data-lab-settings` and goes into the
Settings panel with the other settings (Score Player does this). A `<lab-shelf>` kept on screen with
`data-lab-inline` shows about three items and scrolls in its own box; its rows and buttons are 44px tall.

`lab.save` is still the place for a tool's own state (its settings, best score). Use
`lab.memory` for a list of the musician's things.

## Where things are stored

|                | Guest                                               | Signed in                                                                |
| -------------- | --------------------------------------------------- | ------------------------------------------------------------------------ |
| Names and data | IndexedDB `practice-lab-memory`, owned by the guest | Firestore `users/{uid}/memory/{itemId}`, so the items reach every device |
| Files          | IndexedDB on this device                            | IndexedDB on the device they were added on, owned by the account         |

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

| Limit                              | Value                                               |
| ---------------------------------- | --------------------------------------------------- |
| Shelf name                         | 1–40 characters: lower-case letters, digits, dashes |
| Item name                          | Up to 120 characters                                |
| Data per item                      | 100 KB                                              |
| File per item                      | 10 MB                                               |
| Items per tool                     | 200                                                 |
| Data per tool                      | 5 MB                                                |
| Files per tool                     | 50 MB                                               |
| Files from all tools on the device | 500 MB                                              |

How the rules keep things safe:

- **One request at a time.** Requests to one backend run in order, so two changes to the same
  item can't undo each other (for example, a rename and a speed save).
- **Retries when the app is busy.** The sandbox's limit of 10 requests a second still applies. The
  SDK tries a memory request again after 0.25, 0.5 and 1 second when the app answers
  "Too many requests".
- **Firestore rules.** In `firestore.rules`, `users/{uid}/memory/{itemId}` is owner-only: no other
  account, guest or admin can read it, also not by a collection-group query. A write must have
  exactly the expected fields, each of the right type: an id of `mem-` and 8–40 lower-case letters
  or digits that matches the document, `ownerId` the owner, a shelf name as `lab.memory` takes it,
  name 1–120 characters, data at most 100,000 characters, file name 120, type 100, file size
  0–10 MB. An item can't move to another tool or shelf. The per-tool limits (200 items, 5 MB) are the
  app's; the rules only keep each write small, as for `progress`. Tested on the emulator (below).
- **What the musician sees.** Settings → Your data → _Kept by tools_ lists each tool's items and
  files, with a Delete for each. Delete all tools and Delete account remove memory too. The
  export file includes the items' names and data but not their files; importing an export
  restores the items, without files. _Download your files_ (same section) saves this device's files
  as a zip, `Kept by tools/<tool>/<file name>`, beside takes and lesson recordings; it's a copy to
  keep, not something import reads. The tool bar's Reset leaves memory alone, and its message
  says so.

## Code

| Area     | Files                                                                                                                                                                                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Protocol | `packages/protocol/src/memory.ts`: schemas, limits, the handler, and an in-page backend. `"memory"` is in `REQUEST_METHODS`.                                                                                                                                                         |
| SDK      | `packages/sdk/src/memory.ts` (`lab.memory`), `ui/elements/shelf.ts` (`<lab-shelf>`), and `standalone-memory.ts` (IndexedDB, for a downloaded tool file).                                                                                                                             |
| App      | `services/memory.ts`: device items, the file store, the backend, moving a guest's items, and forgetting a tool's items. `FirestoreMemoryRepository` in `services/firestore.ts`. `services.memory` and `services.memoryFiles`. `ToolFrame` passes the backend to `SandboxController`. |
| Settings | `app/ToolMemory.tsx`                                                                                                                                                                                                                                                                 |

Tests:

- unit tests: `protocol/memory.test.ts`, `sdk/memory.test.ts`, `web/services/memory.test.ts`;
- rules: `apps/web/src/services/firestore-rules.test.ts`, run with `npm run test:rules` (starts the
  Firestore emulator, needs Java: on this Mac `export PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH"`).
  The plain `vitest run` skips it. It covers the owner, another account, a guest and an admin; ids,
  sizes and shape; tool and shelf fixed; and the neighbouring rules (tools, progress, settings, admin
  reads, Community, the catch-all);
- browser tests: `tests/e2e/score-player.spec.ts`, `tests/e2e/shelf-phone.spec.ts` (iPhone, WebKit);
- with an account: `tests/live/tool-memory.spec.ts` in the live suite (`npm run test:e2e:live`,
  Auth and Firestore emulators): a guest's score moves into the account on sign-in, a second device
  sees it as "file on another device", and Settings → Kept by tools deletes it.

## Score Player v3

Score Player is the first template to use memory. Every score opened from a file is kept under
**Your scores**: the MusicXML, gzipped, as the item's file, and that score's speed, loop and
speed trainer as its data. Opening the same file again updates it rather than adding a copy. The
last score opens by itself on the next visit. The one score version 2 kept with `lab.save` moves
onto the shelf once. On a phone, Your scores is in the Settings panel.

## Deploying

This change goes to the sandbox, Worker, app and Firestore rules together, in this order: Firestore
rules first, then sandbox → Worker → app.

- the sandbox needs the SDK;
- the Worker needs the builder's `REFERENCE.md`;
- the app needs the protocol and the host side;
- the Firestore rules must be live before a signed-in person keeps anything.

## Follow-ups

- **Files in the cloud.** This needs Firebase Storage, which Bryan would set up in the console.
  It would also need storage rules, a per-person size limit and a cost check.
- **Other templates.** Tab Riff Trainer's _My riffs_ (now inside `lab.save`, so 100 KB in all),
  Transcribe Helper's markers per file, Looper's saved loops, and a practice log in Practice
  Timer.
