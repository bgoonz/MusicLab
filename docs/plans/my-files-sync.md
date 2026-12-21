# My files everywhere: one set of files on the website and in the apps

Plan only, 20 December 2026. Nothing is built. Asked for by Bryan on a voice call: files saved on the website
should be there in the app and the other way round, without Practice Lab paying to store everyone's files.

## Today

- **Website** (Chrome, Edge): files go into a folder the musician picks on the computer
  (`apps/web/src/files/location.ts`, `directory-store.ts`). The browser keeps the folder only on that computer.
  Since 20 December the account remembers its name and offers it again after a cache clear (`remembered.ts`).
- **Other browsers:** each save is a download.
- **iPhone and Android apps:** files go into the app's own folder (`native-store.ts`, `FileLibraryPlugin`).
  On iPhone they also show in the Files app.
- Nothing moves between the two. Every store implements the same `FileStore` interface (`store.ts`), so a new
  place to keep files is one more class behind the same page.

## Cost: why not keep the files ourselves

Firebase Storage would be the obvious place (it fits Firestore and sign-in). Storage costs about 2–3 cents per
GB a month, and downloads about 12 cents per GB. Recordings are nearly all the bytes; MIDI, notes and sheet
music are tiny. A musician who keeps 2 GB of takes and opens them a few times costs us a few cents a month.
A thousand such musicians cost tens of dollars a month, and it grows with every take. So the files should
live in the musician's own cloud, and we pay nothing for them.

## Step 1: a synced folder on the computer (no code, do now)

On the website, "Choose a folder" can already pick a folder inside Dropbox, Google Drive, OneDrive or iCloud
Drive on the computer. Their desktop apps sync it, and on the phone the Files app (iPhone) or the Drive or
Dropbox app shows the same files. Practice Lab's own app doesn't see them yet.

- Add one sentence to the Choose a folder card: "Pick a folder in Dropbox, Google Drive or iCloud Drive to
  have your files on your other devices too."
- Add the same to the guides.
- Cost to us: none.

## Step 2: the apps open the same cloud folder (small)

- **iPhone:** the app's files already show in the Files app. Add "Open from Files" and "Save to Files"
  (`UIDocumentPicker`) so the musician can pick the Practice Lab folder in iCloud Drive, Dropbox or Drive.
  iOS keeps a security-scoped bookmark to it, so the app keeps using it. This is the iPhone version of the
  website's folder picker: a new `FileStore` beside `NativeStore`.
- **Android:** the same with the Storage Access Framework (`ACTION_OPEN_DOCUMENT_TREE`, persisted URI
  permission).
- Both need Swift and Java work and an app release.
- After this, a musician who picks the same cloud folder on each device has one set of files. The cloud
  apps do the syncing.

## Step 3: built-in Google Drive and Dropbox (bigger, only if step 2 isn't enough)

Connect accounts in Practice Lab itself, so the files sync on every device, including Safari, Firefox and
phone browsers, without a desktop app.

- New `FileStore` classes, `GoogleDriveStore` and `DropboxStore`, that talk to the services' APIs from the
  browser and the app.
- **Google Drive:** use the `drive.file` scope (only files Practice Lab made or opened). It avoids Google's
  restricted-scope security review. It needs an OAuth client and a consent screen in Google Cloud.
- **Dropbox:** an "App folder" app (Apps/Practice Lab), with PKCE sign-in from the browser and the app.
- Tokens: refresh tokens kept per account. The Worker would hold or exchange them, so this touches secrets
  (Bryan's OK).
- Offline: keep a local copy (the browser's private folder, the app's own folder) and upload when online.
  When the same file changed in two places, keep both copies ("Take (2).m4a"), never overwrite.
- Cost to us: none for storage. The API calls are free at our size.
- Bryan does: create the Google OAuth client and consent screen, and the Dropbox app; paste the keys.

## Not doing

- Practice Lab cloud storage for everyone (cost, above). If it's ever wanted, make it a paid extra with a
  per-account limit, and sync only small files (MIDI, notes, backups) for free.

## Order and next step

1. Step 1 now: one sentence on the card and in the guides.
2. Step 2 with the next app release.
3. Step 3 only if musicians ask for files in Safari or on a phone browser.

**Next step:** Bryan says whether to do step 1 now and plan step 2 into the next app release.
