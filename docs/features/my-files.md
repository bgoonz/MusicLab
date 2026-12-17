# My files

Everything a musician saves from Practice Lab lands in one place, sorted into folders: takes and looper
bounces, a tool's MIDI, MusicXML, PDF or picture, tool files, backups and calendar files. Built 16 December
2026 on `claude/my-files` ([plan and Bryan's decisions](../plans/my-files.md)); not merged or live yet.

## Where it is

| Where | What backs it | How to get there |
| --- | --- | --- |
| **iPhone app** | The app's own Documents folder. The same files show in the Files app under On My iPhone › Practice Lab. | A row on Library (first screen), Settings › Your data, and the toast after every save. No tab of its own. |
| **Website, Chrome or Edge on a computer** | A folder the musician picks once. Practice Lab makes a `Practice Lab` folder inside it. | My files in the sidebar, Settings › Your data, the toast. After three plain downloads, a one-time toast suggests picking a folder. |
| **Website, Safari, Firefox, phones' browsers** | Nothing: saves are downloads, as before. My files says how to get the folder. | Same entry points. |
| **Android app** | Local preview. Files stay in app-private storage and are removed on uninstall. | Library, Settings or Show after saving. Share sends a copy to another app. |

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
- Tests: `files/*.test.ts` (layout, and the folder store over an in-memory folder),
  `tests/e2e/my-files.spec.ts` (Chromium's private folder stands in for the picker),
  `tests/app/app-build.spec.ts` (the fake `FileLibrary` in `fake-capacitor.ts`).
