# My files

Everything a musician saves from Practice Lab lands in one place, sorted into folders: takes and looper
bounces, a tool's MIDI, MusicXML, PDF or picture, tool files, backups and calendar files. Built 16 December
2026 and live ([plan and Bryan's decisions](../../plans/product/my-files.md)).

## Where it is

| Where                                                         | What backs it                                                                                              | How to get there                                                                                                                       |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **iPhone app**                                                | The app's own Documents folder. The same files show in the Files app under On My iPhone › Practice Lab.    | Its own tab in the bottom bar (from the first build after 44), a row on Library, Settings › Your data, and the toast after every save. |
| **Website, Chrome or Edge on a computer**                     | A folder the musician picks once. Practice Lab makes a `Practice Lab` folder inside it.                    | My files in the sidebar, Settings › Your data, the toast. After three plain downloads, a one-time toast suggests picking a folder.     |
| **Website, signed in, with Google Drive connected**           | The musician's own Drive, in a folder `Practice Lab`. The browser keeps a copy, or the picked folder does. | My files offers Connect Google Drive; to a visitor, signing in for it.                                                                 |
| **Website, Safari, Firefox, phones' browsers, without Drive** | Nothing: saves are downloads, as before. My files says what is possible and offers the next step.          | My files in the sidebar, on a phone in the menu. Settings › Your data.                                                                 |
| **Android app**                                               | Local preview. Files stay in app-private storage and are removed on uninstall.                             | The same tab and rows as on the iPhone, or Show after saving. Share sends a copy to another app.                                       |

**One rule** (Bryan, 30 December): the website always shows My files, in every browser, signed in or not, and an app shows it
in every build with the file library. The page says what is possible there. A visitor is offered signing in to connect Google
Drive, once the browser has shown that it can keep files; a private window or an old browser gets the reason instead. In the
app a guest hears nothing of cloud storage, which is still off there.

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
- **Open in <tool>** opens the file in one of our own tools, in one press: recordings and videos in Song Studio, Guitar Pro
  files and .tab in Tab Riff Trainer, MusicXML in Score Player, MIDI and ABC in Play It as Written (`files/opening/open-in.ts`, one table; a test checks that each tool is in the list and takes
  those files). Loop a Passage isn't used, since it left the templates list. The file is read first (from Google Drive too),
  kept in memory for that tool only, and given once: a reload, Reset or another tool doesn't get it. Community, AI-built and
  changed tools never get one;
- **Share** in the app, **Download a copy** on the website. On the website, text and PDF files can also open
  in a new tab, as plain text; HTML and SVG never do, nor MusicXML and backups, which are only code;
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

- Every save goes through `downloadBlob(name, blob, { hint })` (`services/files/download.ts`). Never use your own
  `<a download>`: it does nothing in the app, and it skips My files. `hint` is `{ folder, sub }` from
  `files/layout.ts`: the top folder and the folder inside it, usually the tool's title. Without a hint the
  folder comes from the file's extension.
- With no folder picked on the website, `downloadBlob` still clicks the download link inside the click, as
  before. A localStorage flag (`files/flags.ts`) tells it a folder is picked without loading My files.
- `myFilesHere()` (`files/flags.ts`) decides whether the entries show. It answers at once, from the plugins the native side lists
  before the page's code runs, so no entry comes late and moves the others.
- `FOR_EVERY_ACCOUNT` (`files/connect/cloud-name.ts`) is what a visitor is told an account can connect. `cloud-name.test.ts` fails when it
  differs from the `..._EVERYONE` settings in `apps/worker/wrangler.toml`: change both together.
- The tab bar measures its labels and shrinks them all alike when a language or text size needs it (`useLabelFit`, `app/frame/TabBar.tsx`).
- `files/store.ts` is the interface. It has two backings: `directory-store.ts` (a File System Access handle)
  and `native-store.ts` (`FileLibraryPlugin.swift`). Both check every name, so a path can't leave My files.
- Opening: `files/opening/pick.tsx` (`usePickFile` for tools, `FromMyFiles` for pages; the dialog itself, `pick-dialog.tsx`, loads once the page is quiet) and
  `files/opening/eligible.ts`; matching is `acceptsFile` in `packages/protocol/src/storage/file-pick.ts`. Pass the same
  `accept` constant to your `<input type="file">` and to `FromMyFiles`; never a separate list. Tools: the
  SDK's `lab.files` (`packages/sdk/src/saving/files.ts`) and the `file.pick` request (`sandbox/controller.ts`).
- **The offer after a download** (Bryan, 29 December): someone signed in who has no My files here, and never connected a cloud, gets it with
  the note that says the file was downloaded (`offerDownload` in `files/sync/drive-files.ts`, `files/saving/offer.ts`). It waits until the tool is quiet
  (`services/tools/tool-busy.ts`) and goes when they play again. It has a button for each service that can be connected; the service opens in a tab of its own, so the tool stays as it is; that tab closes
  itself, and the files downloaded meanwhile go to My files too. Where the browser blocks the tab, the page stays and says so, and the same
  button works again; back without connecting, the offer comes once more with the same files, and "Not now" ends it. Every file is in Downloads first.
  At most once a day; "Not now" rests it for 30 days, and the second one for good. Never offline, in My files or in a live lesson. A visitor
  who isn't signed in sees nothing: they would first need an account, and signing in with Google offers Drive by itself.
  Until [Bryan's try](../../human-tasks.md#a34-new-try) it is only made in a browser that opened `/files?try-new`.
- While a file goes up, the bar says "Uploading 2 files, 40%" (all of them together, by size) and the file's row "Uploading, 40%" in
  place of its age, so nothing moves (`uploading` in `files/sync/sync-engine.ts`). It uses XMLHttpRequest
  (`send-with-progress.ts`), because fetch can't say how far an upload is.
  Until it has been tried on the real Drive ([the steps](../../human-tasks.md#a34-new-try)), it is only on in a browser that opened
  `/files?try-new`; everyone else uploads with fetch and sees "Syncing…" (`triesNew` in `files/flags.ts`).
  When the new way fails, the same upload is tried at once with fetch, which is then used until the page is loaded again (`orPlainly` in
  `files/sync/clouds/upload-sender.ts`, for Google Drive and Dropbox alike).
- Google Drive needs the browser's private file storage: Chrome and Edge 86, Chrome on Android 109, Firefox 111, Safari 26 (Mac, iPhone, iPad). In an older
  one Connect isn't offered and My files works as without Drive (`browserRoot` in
  `files/storage/browser-storage.ts`).
- **Whether this browser keeps files** (`files/storage/browser-storage.ts`): Connect is offered only after its storage has taken a small file and given it
  back. Where it refuses, as in many private windows, a line on My files says that cloud storage needs an ordinary one.
- **The same file here and in Drive** is found by its size, then by Drive's SHA-256, which we work out here half a megabyte at a time
  (`files/sync/sha256.ts`): the browser's own SHA-256 needs the whole file in memory. Dropbox's checksum is
  made of blocks of 4 MB, read one at a time (`files/sync/clouds/dropbox.ts`). When in doubt, both files stay.
- **How long Safari keeps files that aren't in Drive yet:** WebKit [deletes a site's script-writable storage](https://webkit.org/tracking-prevention/)
  after 7 days without the musician using the site; web apps on the Home Screen are exempt. Its page lists IndexedDB, where the sync keeps its
  records, but doesn't name the private file storage, so count on both going. Lasting storage is
  [granted by its own rules](https://webkit.org/blog/14403/updates-to-storage-policy/), and WebKit doesn't say whether that also stops the 7 days.
  We ask for it on connecting. Where it wasn't given and files have waited 10 seconds to go up, My files says to keep the page open
  (`useMayBeCleared` in `files/connect/DriveBar.tsx`).
- Both services can be connected; the Worker says which one is in use ([how](../../plans/product/move-between-clouds.md#as-built)).
- Sync with the musician's Google Drive or Dropbox, one at a time: `files/sync/`, for every account on the website and in the iPhone app, not on
  Android (`driveHere` in `files/flags.ts`). The Worker decides what is offered: Drive (`CLOUD_SYNC`) and Dropbox
  (`CLOUD_SYNC_DROPBOX`) are on for every account on the website, and the iPhone app ("ios" in either) is still off. For the app, `native/cloud-sync.ts` and `CloudSyncPlugin.swift` do the
  sign-in window and mobile data.
  `FilesSync.tsx` starts `sync/drive-files.ts`, which follows the signed-in account and hands `location.ts` a synced
  store. Without a picked folder that is the browser's private folder (state "cloud"). A copy there is only removed
  after Drive confirmed it during that sign-out.
  [Plan](../../plans/product/my-files-sync.md).
- Tests: `files/**/*.test.ts` (layout, and the folder store over an in-memory folder),
  `tests/e2e/library/my-files.spec.ts` (Chromium's private folder stands in for the picker),
  `tests/e2e/library/my-files-drive.spec.ts` (a pretend Worker, Allow screen, Drive and Dropbox),
  `tests/app/app-build.spec.ts` (the fake `FileLibrary` in `fake-capacitor.ts`).
