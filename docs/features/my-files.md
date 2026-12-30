# My files

Everything a musician saves from Practice Lab lands in one place, sorted into folders: takes and looper
bounces, a tool's MIDI, MusicXML, PDF or picture, tool files, backups and calendar files. Built 16 December
2026 and live ([plan and Bryan's decisions](../plans/my-files.md)).

## Where it is

| Where                                                         | What backs it                                                                                              | How to get there                                                                                                                   |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **iPhone app**                                                | The app's own Documents folder. The same files show in the Files app under On My iPhone › Practice Lab.    | A row on Library (first screen), Settings › Your data, and the toast after every save. No tab of its own.                          |
| **Website, Chrome or Edge on a computer**                     | A folder the musician picks once. Practice Lab makes a `Practice Lab` folder inside it.                    | My files in the sidebar, Settings › Your data, the toast. After three plain downloads, a one-time toast suggests picking a folder. |
| **Website, signed in, with Google Drive connected**           | The musician's own Drive, in a folder `Practice Lab`. The browser keeps a copy, or the picked folder does. | My files offers Connect Google Drive.                                                                                              |
| **Website, Safari, Firefox, phones' browsers, without Drive** | Nothing: saves are downloads, as before. My files says how to get the folder.                              | Same entry points.                                                                                                                 |
| **Android app**                                               | Local preview. Files stay in app-private storage and are removed on uninstall.                             | Library, Settings or Show after saving. Share sends a copy to another app.                                                         |

The browser asks again for the folder after it restarts. The first save then asks for it, or Allow access on
My files does. Stop using puts saves back to Downloads. The files stay on disk.

## The folders

```
Recordings/<tool>/, Recordings/Your audio/, Recordings/Lessons/
Sheet music & MIDI/<tool>/
Notes & data/<tool>/
Tools/   Backups/   Calendar/   Other/
```

Names on disk are always English, so a folder never splits in two when the language changes. The page shows
them translated. A name already taken gets " (2)". A tool's folder is deleted when its last file is moved or
deleted.

## The page (`/files`)

The top of the page shows the folders as cards, each with a count and when its last file came, then the 8
newest files (Recent). Search covers every file name. Files sort by Newest or Name. Tapping a file opens it
in place:

- takes play, pictures show, and a tool file opens in the Library;
- **Share** in the app, **Download a copy** on the website. On the website, text and PDF files can also open
  in a new tab, as plain text; HTML and SVG never do;
- Rename (the extension stays), Move to another folder, Delete (asks first).

**Adding files** (20 December): **Add files**, or drop files on the page or on a folder card. From the top of
My files each file goes in the folder for its kind (audio in Recordings, scores, tabs and MIDI in Sheet music &
MIDI, text and CSV in Notes & data, tool files in Tools); inside a folder, or dropped on one, it goes there.
**New folder** makes a folder of the musician's own (the website's folder only; the phone apps can't hold an
empty one), shown as Empty until something is in it.

**Opening a file in a tool** (20 December): wherever a tool opens a file, the app's chooser offers **From My
files**, listing only the files that tool can open (a score player sees MusicXML, a player sees sound, Tab Riff
sees Guitar Pro, MusicXML and text tab; MIDI is never "audio"), beside **From this device**. The tool gets only
the file picked. App pages with their own Open button (the media player, Import tool file, the
passage picker, a lesson's scores, Import a backup) get a From My files button beside it. Website with a folder
only; the phone apps and Safari keep their own choosers.

The toast after a save says where the file went, with **Show** (opens My files at that file) and, in the app,
**Share**. If My files can't take a file, it is downloaded or shared instead, and the toast says why.

## For developers

- Every save goes through `downloadBlob(name, blob, { hint })` (`services/download.ts`). Never use your own
  `<a download>`: it does nothing in the app, and it skips My files. `hint` is `{ folder, sub }` from
  `files/layout.ts`: the top folder and the folder inside it, usually the tool's title. Without a hint the
  folder comes from the file's extension.
- With no folder picked on the website, `downloadBlob` still clicks the download link inside the click, as
  before. A localStorage flag (`files/flags.ts`) tells it a folder is picked without loading My files.
- `files/store.ts` is the interface. It has two backings: `directory-store.ts` (a File System Access handle)
  and `native-store.ts` (`FileLibraryPlugin.swift`). Both check every name, so a path can't leave My files.
- Opening: `files/pick.tsx` (`PickFileDialog`, `usePickFile` for tools, `FromMyFiles` for pages) and
  `files/eligible.ts`; matching is `acceptsFile` in `packages/protocol/src/file-pick.ts`. Pass the same
  `accept` constant to your `<input type="file">` and to `FromMyFiles`; never a separate list. Tools: the
  SDK's `lab.files` (`packages/sdk/src/files.ts`) and the `file.pick` request (`sandbox/controller.ts`).
- **Whether this browser keeps files** (`files/browser-storage.ts`): Connect is offered only after its storage has taken a small file and given it
  back. Where it refuses, as in many private windows, a line on My files says that cloud storage needs an ordinary one.
- **How long Safari keeps files that aren't in Drive yet:** WebKit [deletes a site's script-writable storage](https://webkit.org/tracking-prevention/)
  after 7 days without the musician using the site; web apps on the Home Screen are exempt. Its page lists IndexedDB, where the sync keeps its
  records, but doesn't name the private file storage, so count on both going. Lasting storage is
  [granted by its own rules](https://webkit.org/blog/14403/updates-to-storage-policy/), and WebKit doesn't say whether that also stops the 7 days.
  We ask for it on connecting. Where it wasn't given and files have waited 10 seconds to go up, My files says to keep the page open
  (`useMayBeCleared` in `files/DriveBar.tsx`).
- Sync with the musician's Google Drive or Dropbox, one at a time: `files/sync/`, for every account on the website and in the iPhone app, not on
  Android (`driveHere` in `files/flags.ts`). The Worker decides what is offered: Drive is on for the website (`CLOUD_SYNC`), Dropbox
  (`CLOUD_SYNC_DROPBOX`) and the iPhone app ("ios" in either) are still off. For the app, `native/cloud-sync.ts` and `CloudSyncPlugin.swift` do the
  sign-in window and mobile data.
  `FilesSync.tsx` starts `sync/drive-files.ts`, which follows the signed-in account and hands `location.ts` a synced
  store. Without a picked folder that is the browser's private folder (state "cloud"). A copy there is only removed
  after Drive confirmed it during that sign-out.
  [Plan](../plans/my-files-sync.md).
- Tests: `files/*.test.ts` (layout, and the folder store over an in-memory folder),
  `tests/e2e/my-files.spec.ts` (Chromium's private folder stands in for the picker),
  `tests/e2e/my-files-drive.spec.ts` (a pretend Worker, Allow screen, Drive and Dropbox),
  `tests/app/app-build.spec.ts` (the fake `FileLibrary` in `fake-capacitor.ts`).
