# My files sync: through the musician's own Google Drive or Dropbox

**Not scheduled: Bryan, 21 Dec.** Plan only, nothing is built. Bryan decided (21 December 2026) that My files
syncs through the musician's own cloud storage, on the website and in the iPhone and Android apps: a file
saved in the app shows up on the website, and the other way round. Practice Lab stores none of the files.
Replaces the 20 December draft (a synced desktop folder first, built-in services only if needed).

## Today

- **Website** (Chrome, Edge): files go into a folder the musician picks on the computer
  (`apps/web/src/files/location.ts`, `directory-store.ts`). The account remembers the folder's name and offers
  it again after a cache clear (`remembered.ts`, live since `fcc3fd34`). Other browsers: each save is a download.
- **Apps:** files go into the app's own folder (`native-store.ts` → `FileLibraryPlugin.swift` / `.java`).
- Nothing moves between them. Every store implements `FileStore` (`store.ts`), so a cloud store is one more
  class behind the same page.

### What My files does in the apps today (read from the code, 21 Dec)

| Feature | iPhone | Android |
|---|---|---|
| Saves land in My files, in the same folders as the website (`layout.ts`) | Yes | Yes |
| My files page: folders, Recent, search, sort | Yes | Yes |
| Play a take in place (`convertFileSrc`, no bytes over the bridge) | Yes | Yes |
| Rename, move, delete | Yes | Yes |
| Share a file (share sheet: Save to Files, AirDrop, Mail) | Yes | Yes |
| Files visible outside the app | Yes: Files app › On My iPhone › Practice Lab (`UIFileSharingEnabled`) | No: app-private storage, lost on uninstall unless shared first |
| Import a tool file or backup from My files (`eligible.ts`) | Yes | Yes |
| Sort order kept with the account | No (this device only) | No |
| Pick a folder elsewhere (iCloud Drive, Drive, Dropbox) | No (no `UIDocumentPicker` folder) | No (no `ACTION_OPEN_DOCUMENT_TREE`) |
| Sync with the website or another device | No | No |
| Build without FileLibraryPlugin | Partly: share sheet only | Partly: share sheet only |

## The idea

The musician presses **Connect Google Drive** (or Dropbox) once on My files, on any device. Practice Lab
makes a `Practice Lab` folder there with the same folders as today: **Recordings, Sheet music & MIDI, Notes &
data, Tools, Backups, Calendar** (and Other), names from `layout.ts`, English and fixed. Every save goes to a
local copy first (as today) and is uploaded; My files lists the cloud folder merged with local copies.
Signing in to the same Practice Lab account on another device offers "Connect the same Google Drive" (the
account remembers which service, never the token in Firestore).

## Each service

### Google Drive (first)

- **Sign-in:** Google OAuth 2.0, asked only when the musician connects, separate from the Firebase Google
  sign-in. Website: code flow with PKCE, exchanged through the Worker for a refresh token. Apps: native
  Google sign-in (iOS `GoogleSignIn`, Android Authorization API) asking for the extra scope.
- **Scope:** `drive.file` only (files Practice Lab created or the musician opened with it). Non-sensitive:
  no restricted-scope security assessment, only brand verification of the consent screen. Never `drive` or
  `drive.readonly`. Consequence: a file dropped into the folder from Drive's own app is invisible to us
  until opened through the Google Picker; files Practice Lab made are always visible, which is all app ↔
  website sync needs.
- **Changes:** `changes.list` with a saved page token per device.
- **Size:** resumable uploads for takes; the musician's own quota (15 GB free).

### Dropbox (second)

- **Sign-in:** OAuth 2 code flow with PKCE, `token_access_type=offline` for a refresh token; browser and app
  (redirect back through a universal link / app link).
- **Scope:** an **App folder** app: it sees only `Apps/Practice Lab`. Scopes `files.content.read`,
  `files.content.write`, `files.metadata.read`.
- **Changes:** `list_folder` cursor and `list_folder/continue` (`longpoll` on the website).
- Production approval from Dropbox past 50 users (a free form).
- Files the musician drops into `Apps/Practice Lab` from Dropbox do show up.

### OneDrive (fits, later)

- Microsoft identity platform with PKCE, `Files.ReadWrite.AppFolder` (an app folder) and `offline_access`;
  delta queries for changes. Free Azure app registration and publisher verification. Only if musicians ask.

### iCloud Drive (partly fits)

- No web API for other companies, so the website can't reach it, except by picking a folder inside iCloud
  Drive on a Mac (Choose a folder in Chrome, works today).
- In the iPhone app an iCloud ubiquity container (an entitlement, no sign-in) syncs between the musician's
  Apple devices only. Not the main path; maybe later "Keep in iCloud Drive" for iPhone-only musicians.

## How saves cross over, and conflicts

- **Local first:** every save writes the local copy (website: the picked folder, or the browser's private
  folder if none; app: today's folder) and queues an upload. Offline works; the queue drains when online.
- **Picking up the other side's saves:** on opening My files, on app resume, and every few minutes while it
  is open, ask the service for changes since the saved cursor. New files are listed at once; a take's bytes
  download only when opened. Small files (notes, tool files, backups, calendar) download straight away.
- **Identity:** files are matched by cloud id; each device keeps a small index (cloud id, path, revision,
  local modified time) in IndexedDB or the app's folder.
- **Conflicts:** never overwrite. If both sides changed a file since the last sync, keep both: the incoming
  one as `Name (from iPhone).ext`, and say so once in a toast. Renames and moves follow by id. A delete goes
  to the service's own trash, so it can be brought back.
- **Backups:** whole-account snapshots, never merged, kept side by side by date.

## Cost to us

- **Storage:** nothing. Files use the musician's own quota.
- **API calls:** free (Drive and Dropbox don't charge for API use; quotas are far above our size).
- **Worker:** token exchange and refresh, a few requests per musician a day: within the current plan.
- **One-off:** Google brand verification and Dropbox production approval are free.

## App store rules

- **Apple:** third-party storage is fine. Sign-in through `ASWebAuthenticationSession` or the provider's
  SDK, never a web view (Google blocks web-view sign-in anyway). Sign in with Apple (4.8) is already met.
  Privacy label: we collect nothing new (files go to the musician's account), but the privacy policy must
  name the connection. No mention of paid storage tiers.
- **Google Play:** Data safety form: files are sent to the service the musician chooses, encrypted in
  transit. No storage permission needed (API, not the file system).
- **Google API user data policy:** `drive.file` used only for My files; the privacy policy says so
  (required for brand verification).

## Order of steps

1. **`CloudStore` behind `FileStore`**: local-first queue and sync index, tested against a fake service (like
   `fake-directory.ts`). Website only, no keys.
2. **Google Drive on the website:** OAuth client and consent screen (Bryan), Worker token exchange
   (secret: Bryan's OK), `GoogleDriveStore`, Connect button on My files, privacy policy line.
3. **Google Drive in the apps:** native sign-in plugin on iOS and Android, same `GoogleDriveStore` in the
   web view; an app release.
4. **Dropbox** on both (Bryan makes the Dropbox app; production approval).
5. **Polish:** the kept-both toast, retries, a quota-full message.
6. Later, only if asked: OneDrive; iCloud Drive for iPhone-only musicians.

**Bryan does:** the Google OAuth client, consent screen and brand verification; the Dropbox app; paste the
keys; OK the Worker secret and each app release.

## Not doing

- Practice Lab's own cloud storage for everyone (Firebase Storage costs grow with every take). If ever
  wanted: a paid extra with a per-account limit.

**Next step:** when Bryan schedules it, step 1 (`CloudStore` with a fake service), which needs no keys.
