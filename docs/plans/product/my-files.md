# My files: one organized home for everything you save

**Live** on the website and in the iPhone app since the 1.0.2 TestFlight builds (39 on); Android has it in the guest preview.
Built 16 December 2026, made the hub for every tool that uses files on 20 December, and the account remembers the
website's folder since 21 December. How it works now is [My files](../../features/app/my-files.md). Left: Bryan's phone check
([C22](../../human-tasks.md#c22)), and syncing between devices, which has [its own plan](my-files-sync.md).

Bryan (16 December): "In the mobile app there should be a my files in the navigation where you can save all
of your exports too in an organized way. On the website version you should be able to pick a folder on disk
that will store your exports from using the website. In either case it should be organized and have an
intuitive ui experience." Then: "You might not want to add it to app navigation... but if not... then it
should still be very very easy to find."

**20 December: My files is the hub** (Bryan: "You should be able to add to your files from this interface… pull
files and store files from any tool that uses files… not show ineligible options"). Branch `claude/my-files-hub`:

- **Add files** on `/files`: a button and drag-and-drop onto the page or a folder card. From the top each file
  goes in the folder for its kind (`placeAdded`, layout.ts); inside a folder, or dropped on one, into it. **New
  folder** (inline name field) where the store can hold an empty folder (`FileStore.makeFolder`: the website's
  folder; not the phone apps' plugin). Folders the musician made show while empty; the app's own top folders
  show only while they hold files.
- **One chooser for opening** (`files/opening/pick.tsx`): `PickFileDialog` (`pick-dialog.tsx`, loaded once the page is quiet) lists only the files an opener's `accept`
  takes (`acceptsFile` in `packages/protocol/src/storage/file-pick.ts`, by extension and media type; "audio/\*" never
  takes MIDI), newest first, with search past eight. Tools get it through `lab.files.pick({ accept })` and their
  own `<input type="file">` (the SDK answers it while the app says My files is there), with From this device
  beside it; the tool gets only the file picked. App pages get a **From My files** button beside their own Open
  (`FromMyFiles`): the media player, Your audio, Import tool file, the passage picker, lesson scores, Import a
  backup. Website with a folder only (`canPickFromMyFiles`); the phone apps and Safari keep their own choosers.
- **Saving** was already routed (every save through `downloadBlob` with its folder); `lab.files.save` is
  `lab.export`, and the ask-before-saving rule is unchanged.

## Bryan's decisions (16 December, a short question form)

| Question                        | Decision                                                                                                                                                                                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where My files lives in the app | **A My files row on Library, a row in Settings → Your data, and a toast after every save** ("Saved to My files › Recordings › Looper", with Share and Open). No fifth tab. **Changed 30 December: its own tab in the app, and always in the website's menu.** |
| What a save does in the app     | **It goes straight into My files** and the toast offers Share. The share sheet opens only from Share, on the toast or later from My files (today it opens at once).                                                                                           |
| How files are organized         | **By kind, with a folder per tool inside where that helps**, the same in the app and in the website's folder. My files adds search and a Recent list on top.                                                                                                  |
| The iPhone Files app            | **Yes:** the app's My files is its Documents folder, shown in Files under On My iPhone › Practice Lab (`UIFileSharingEnabled`, `LSSupportsOpeningDocumentsInPlace`).                                                                                          |

## What gets saved today

Every save goes through `downloadBlob` (`services/files/download.ts`): a `blob:` link on the website, the share
sheet in the iOS app (`native/save-file.ts` → `SaveFilePlugin.swift`). The callers:

| What                                                                                 | Where it's saved from                     | File                                                                                        |
| ------------------------------------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| A tool file (`.html`), every tool (`practice-lab-tools.zip`)                         | Tool page, Your tools                     | `library/export/files.ts`                                                                   |
| A tool's own file (`lab.export`: MIDI, MusicXML, ABC, SVG, PNG, CSV, text, WAV, PDF) | Inside a tool, after "Save Groove 3.mid?" | `sandbox/save-file.ts`, `sandbox/ToolFrame.tsx`                                             |
| A take recorded in a tool, a looper bounce                                           | The tool's takes panel                    | `sandbox/ToolFrame.tsx` (`TakeHost`, `LooperHost`)                                          |
| A take on the Your audio page (retired 28 December)                                  | `/audio`                                  | `audio/AudioPracticePage.tsx` (its own `<a download>` today, which does nothing in the app) |
| A lesson recording, a live lesson's transcript                                       | Live lessons                              | `live/recording/useRecorder.ts`, `live/recording/RecordingPanel.tsx`, `live/LiveRoomPage.tsx`                   |
| Export my data (`practice-lab-YYYY-MM-DD.json`), Download your files (zip)           | Settings → Your data                      | `services/data.ts`, `app/settings/SettingsPage.tsx`                                         |
| A calendar file (`.ics`)                                                             | Calendar                                  | `calendar/AddToCalendar.tsx`                                                                |

Live lessons' "record to a folder" (`useRecorder.ts`, Chrome and Edge) writes pieces into a folder it asks
for itself. It stays as it is in phase 1. Phase 4 offers My files' folder as the default.

## The layout

The same folders everywhere. Names on disk are English and fixed, so a folder never splits in two when the
musician changes language; the page shows each known folder's name translated.

```
Recordings/
  <Tool name>/          takes and looper bounces from that tool, a tool's exported WAV
  Your audio/           takes from the Your audio page
  Lessons/              lesson recordings and transcripts
Sheet music & MIDI/
  <Tool name>/          a tool's MIDI, MusicXML, ABC, PDF, SVG and PNG
Notes & data/
  <Tool name>/          a tool's CSV and text files
Tools/                  tool files (.html) and the all-tools zip
Backups/                Export my data (.json), Download your files (.zip)
Calendar/               .ics files
Other/                  anything else
```

`files/layout.ts` decides the folder from a hint the caller gives (`{ kind, tool }`), else from the file's
type and extension. A name already taken gets " (2)", " (3)". Names are made safe for Windows, macOS, iOS
and Linux (the rules in `device-files.ts` and `protocol/export.ts`).

## Where the files live

One interface, `FileStore` (`files/store.ts`): list a folder, list everything (for Recent and search), save,
read, rename, move, delete, and share or download one file. Three ways to back it:

| Where                                             | Backed by                                                                  | Notes                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **iPhone app**                                    | The app's Documents folder, through a new plugin `FileLibraryPlugin.swift` | Writes in 2 MB pieces like `SaveFilePlugin` (M-6). Reads through `Capacitor.convertFileSrc`, so a take plays and a file opens without its bytes crossing the bridge. Share opens the share sheet on the file itself. Every path is checked to stay inside Documents. Also in the Files app.                                                                                                     |
| **Website, Chrome and Edge on a computer**        | A folder the musician picks (`showDirectoryPicker`)                        | The handle is kept in IndexedDB. Picking a folder not named "Practice Lab" makes a `Practice Lab` folder inside it, so picking Documents doesn't scatter folders there. After a browser restart, Chrome asks again: the first save or a visit to My files shows "Allow access to Practice Lab", one click. Rename uses `FileSystemHandle.move` where the browser has it, else copy then delete. |
| **Website, Safari, Firefox and phones' browsers** | Nothing: saves are downloads, as today                                     | My files says so and how to get the folder (Chrome or Edge on a computer).                                                                                                                                                                                                                                                                                                                      |
| **Android app**                                   | App-private storage through `FileLibraryPlugin.java`                       | The same `FileStore` and chunked writes as iPhone. Share grants temporary read access to one file.                                                                                                                                                                                                                                                                                              |

A save to the folder that fails (permission refused, disk full, the folder moved) falls back to a download
and the toast says why, so nothing is ever lost silently.

## The page: `/files`

- **Header:** "My files". In the app the lede adds that the files are also in the Files app. On the
  website a bar under it shows the folder ("Documents › Practice Lab") with Change folder and Stop using.
- **Website, no folder yet:** one card: "Keep everything you save in a folder on this device", with
  Choose a folder and a preview of the folders it makes. Until then saves are downloads.
- **Folders:** cards for the top folders that hold files, with an icon, the translated name, how many files
  and when the last one came. A first visit shows "Nothing saved yet".
- **Recent:** the eight newest files from any folder, each with its folder, so "where's what I just saved?"
  is one look. Under it, the total count and size.
- **Search:** filters every file by name and folder, across all folders. **Sort:** Newest or Name.
- **Inside a folder:** breadcrumbs (My files › Recordings › Looper), its tool folders, then its files.
- **A file row:** type icon, name, size, date. Tapping it opens it in place (no hidden menu): takes play, a
  picture shows, then the actions: Open in Library (a tool file), Share (app) or Download a copy (website;
  text and PDF also open in a new tab as plain text, MusicXML and backups not since 30 December), and Rename, Move, Delete (asks first).
- **The toast after a save:** "Saved to My files" (or "Saved to Practice Lab", the website's folder), the
  folder path and file, with **Show** (My files at that file, opened) and, in the app, **Share**. If the
  folder couldn't take it, "couldn't be saved in My files" and what happened instead.

**Easy to find** (since 30 December also a tab of its own in the app, and in the website's menu in every browser): in the app, a My files row in Library's first screen (under Start from a
template, with the count), a row at the top of Settings → Your data, and every save's toast. On the website,
My files sits in the sidebar's main list (not under More), and after three plain downloads a one-time toast
suggests picking a folder.

## Phases

1. **Website and the page** (this branch): `files/` (layout, store, folder store, toast, page), `/files`
   route, every caller through `downloadBlob` with a hint, the Your audio page's own link fixed, the Settings
   row and the sidebar entry. Unit tests for the layout and the folder store (over a fake handle); an e2e
   spec that stands in a private folder for the picker.
2. **The iPhone app** (this branch): `FileLibraryPlugin.swift`, registered in `CapacitorView.swift`; the two
   `Info.plist` keys; `files/storage/native-store.ts`; the fake plugin in `tests/app/fake-capacitor.ts` and an
   app-build test; checked in the Simulator. Ships in the next TestFlight build (a human task for Bryan's
   phone check).
3. **Android** is in the local guest preview (17 December).
4. **Afterwards:** live lessons record into My files' folder by default; the Library row once the i18n
   session's claim on `apps/web/src/library/` ends (or with its owner's OK).

## Checks

- `npm run checks` (typecheck, lint, unit tests, Worker tests), the new `tests/e2e/library/my-files.spec.ts`, every
  spec that waits for a download (they keep passing: with no folder picked, saves are still downloads), and
  `npm run test:app` for the app build.
- Simulator: save a take, find it in My files and in the Files app, share it, rename, move and delete it.
