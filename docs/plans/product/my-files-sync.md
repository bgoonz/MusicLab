# My files sync: through the musician's own Google Drive or Dropbox

**Status, 30 December 2026:** Google Drive works on the website for every account, live since 30 December, tried by Bryan with the real one.
[How to switch it off](../../rollback.md#how-to-roll-back). Step 3 (iPhone) is live switched off since 30 December.
**Dropbox, 31 December:** tried by Bryan with the real one ("It works") and approved for everyone on the website ("Have it go live for everyone", both by voice, passed on by
the main chat). The switch is on `claude/dropbox-for-everyone`, and **Enable additional users** is on at Dropbox ([A35](../../human-tasks.md#a35-everyone)). In the iPhone app it stays off.

**Moving everything from one to the other, and using both at once:** [planned](move-between-clouds.md) on 30 December, not built.

Bryan's decisions (21 December): My files syncs through the musician's own cloud storage, on the website and in the
apps. Google Drive first, then Dropbox. Practice Lab stores none of the files. The copy on the device stays: sync adds
to the folder on disk and doesn't replace it. **29 December:** connecting should be automatic for people who sign in with
Google, and nobody should have to pick a folder on disk.

## Automatic, and no folder to pick

**Google needs one Allow for `drive.file`;** signing in doesn't give it. Everything around it is automatic:

- **The offer.** Right after someone signs in with Google, a note offers **Connect Google Drive**, once, never on a
  build, edit or live lesson page. My files offers it always.
- **One press, then Allow.** The Worker reads the Google account from the verified sign-in and passes it to Google as
  [`login_hint`](https://developers.google.com/identity/protocols/oauth2/web-server), so there should be no account to
  choose. (That it also skips the chooser together with `prompt=consent` isn't documented: to try.) The page then goes
  back to where they were.
- **Every other device finds the connection by itself** after sign-in, and shows the files. No press, no Google screen.

**Not during sign-in itself.** We checked, and recommend against it:

- Google says apps [shouldn't ask for data when someone first signs in](https://developers.google.com/identity/protocols/oauth2/resources/best-practices),
  and [must ask in context where possible](https://developers.google.com/identity/protocols/oauth2/policies). Everyone who
  signs in would see a Drive request, most of whom never save a file.
- Asked together with sign-in, Drive is [a box people can leave unticked](https://developers.google.com/identity/protocols/oauth2/resources/granular-permissions).
  Asked alone, there is no box.
- It wouldn't save a step: [Firebase's Google sign-in](https://firebase.google.com/docs/auth/web/google-signin) is documented
  as giving only an access token, no lasting key, so sync would stop within the hour. And people already signed in
  would never be asked.

**What this changes about the folder on disk:**

| | Before | Now |
|---|---|---|
| Connected, no folder picked | Pick a folder first | My files works at once, in a folder the browser keeps to itself (`navigator.storage`), one per connection. Its files are in Drive too |
| Browsers | Chrome and Edge | Also Safari 26 and Firefox 111 or later. Older ones keep downloading |
| A folder already picked | Synced | Stays, and syncs after one yes that says how many files go up. **Stop using** moves on to the browser's own folder |
| Not connected | Pick a folder, or downloads | The same; picking a folder is now the second choice |
| Sign-out | Offer to remove the copies | What Drive has just confirmed goes from the browser's folder by itself. The rest stays there, for that account only, and the page says so. A picked folder is left alone |
| Disconnected or switched off | The plain folder is back | The files stay open in My files, each with a download; new saves are downloads again. Someone who then picks a folder gets them moved into it |
| Deleting the account | – | Stops first if a file is only in this browser, so that music isn't lost by surprise |

Someone who isn't connected can't see the browser's folder in Finder. With Drive connected, the files are in Drive's
`Practice Lab` folder, and in Finder with Google's own Drive app.

**Signed in with Apple** (possible only in the iPhone app; on the website, through the app's link): the same button in My
files, but Google asks which account to use, and it isn't offered by itself. The connection belongs to the Practice Lab
account, so after that one time their other devices find it too. In the iPhone app itself, sync comes with step 3.

## What changed in this plan on 28 December

| The 21 December plan said | What is true | What we do |
|---|---|---|
| Apps sign in with Google's own SDK or the Android Authorization API, each with its own OAuth client | Google doesn't document whether two clients in one project see the same `drive.file` files. The app has no Google SDK today and doesn't need one | **One web OAuth client, one sign-in flow for every platform**, through our own page and the Worker |
| "The account remembers which service" (in settings) | `users/{uid}/settings/prefs` is at the 20 fields its rule allows | The Worker's connection row is the memory. No Firestore change |
| iPhone and Android together | **Android has no sign-in at all** (`NativeSignInPlugin.swift` is iOS only), and a connection needs an account | iPhone first. Android waits for its sign-in |
| "We collect nothing new" | The Worker keeps an encrypted key to the musician's folder | Privacy policy, Apple's privacy label and Play's form each say so |
| API calls are free | True on Google's default tier. From 1 April 2027 its opt-in Scaled Tier is billed | Never enrol in the Scaled Tier. Over the limit we are slowed down, not charged |
| On a conflict the incoming file is renamed | Two devices would each rename the other's file and never agree | The device holding the unsent change renames **its own** copy |
| A delete follows everywhere | A folder on a disk that isn't plugged in, a second folder or a lost permission can all look like "everything was deleted" | Only **Delete in My files**, or the service's own trash, deletes elsewhere. See [Deletes](#deletes) |
| Browsers without a picked folder use a private one | True, but Safari writes to it only from version 26, and may clear it after 7 days without a visit | Such a copy counts as a cache. Uploads go at once and unsent files are shown |
| Dropbox approval past 50 users | At 50 there are two weeks to get approval; the hard limit before it is 500 | Not possible early: ask the day it reaches 50 ([Dropbox](#dropbox-second)) |
| (not covered) | **Two accounts on one computer share one folder**, so the second person would upload the first one's files | The folder itself remembers its connection, in a small hidden file; sync stops until the musician chooses |

## Today

- **Website** (Chrome, Edge on a computer): files go into a folder the musician picks (`location.ts`,
  `directory-store.ts`). The account remembers the folder's name (`remembered.ts`). Other browsers: each save is a
  download.
- **Apps:** files go into the app's own folder (`native-store.ts` → `FileLibraryPlugin.swift` / `.java`).
- Nothing moves between them. Every store implements `FileStore` (`store.ts`). It has no "overwrite" (a taken name gets
  " (2)") and no file ids, so sync keeps its own index.
- Takes a tool keeps (`tool-takes.ts`) live in IndexedDB, not in My files. **They don't sync** until saved to My files.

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

## How it works

The musician presses **Connect Google Drive** once on My files. Practice Lab makes a `Practice Lab` folder there with
the same folders as today (`layout.ts`, English and fixed). Every save goes to the local copy first, as today, and is
then uploaded. My files lists local files and those only in the cloud, together. On another device with the same
Practice Lab account the files are there after signing in, with no second Google screen: the connection belongs to the
account. Only a folder picked on disk that already holds files waits for a yes.

The files travel straight between the device and Google or Dropbox. They never pass through our Worker.

### The pieces

| Piece | Where | Does |
|---|---|---|
| `CloudStore` | `files/sync/cloud-store.ts` | A `FileStore` over the local one, so the page and every save work unchanged |
| `SyncEngine` | `files/sync/sync-engine.ts` | Finds what changed on each side and settles it |
| `SyncIndex` | `files/sync/sync-index.ts` | One record per file: the copy here, the file there, what is still to send. IndexedDB |
| `FolderOwner` | `files/sync/folder-owner.ts` | The hidden file `.practice-lab-sync` in the folder: an opaque id of the connection it belongs to |
| `CloudService` | `files/sync/clouds/cloud-service.ts` | What Drive and Dropbox each implement. `google-drive.ts` is the first |
| `DriveFiles` | `files/sync/drive-files.ts` | Follows who is signed in, and gives My files the right store: connected, disconnected, switched off or signed out |
| `/cloud/*` | `apps/worker/src/files/cloud.ts` | The connection and its key. [Below](#signing-in-and-the-key-we-keep) |

**The queue is the folder.** A file on disk without a record is an upload waiting, so a crash between saving and queueing
loses nothing. Work is repeated safely: a new file gets a token before its upload starts, and a repeat with the same
token can't make a second copy ([Drive's pre-made ids](https://developers.google.com/workspace/drive/api/guides/create-file)).

**One round:** look at the folder → ask the service what changed → send deletes, renames, edits and new files (small ones
first) → download small new files. When: opening My files, after a save, coming back to the page or app, coming back
online, and every few minutes while My files is open. One tab at a time does it (Web Locks).

**What downloads by itself:** files up to 5 MB. Bigger takes are listed at once and download when opened.

### First connect, with files on both sides

- Before the first upload the page says how many files and how much, and the musician confirms. The engine enforces it:
  a folder nobody has said yes for stays at "not started", and nothing leaves it.
- Same place and same bytes (by checksum): linked, nothing is sent. This is checked in every round, not only the first.
- Same place, different bytes: both are kept, and the one here becomes `Take (2).m4a`.
- Only here: uploaded. Only there: listed.
- The same file under two different names stays two files. We don't guess.

### Conflicts and renames

- **Both sides changed the bytes:** the cloud's version keeps the name. This device renames its own to
  `Name (from Chrome on Mac).ext`, uploads it as a new file and says so once.
- **Renamed or moved:** followed by id. If both sides renamed, the last to sync wins; no bytes are at stake. A file
  renamed in Finder is recognised by its exact size and time, if only one fits.
- **Two devices made the same new name at once** (Drive allows two files with one name): every device picks the same one
  to rename, by id.
- **The same bytes twice under one name** (two browsers uploading one shared folder) are one file; the extra goes to the
  service's trash.
- **Backups** are never merged. They are ordinary files with dated names.
- Names no disk allows (`a/b?.mid`) get a safe name here. The cloud's name is left alone.

### Deletes

| What happened | Here | In the cloud |
|---|---|---|
| Delete in My files | Deleted | To the service's trash ([30 days on Drive](https://developers.google.com/workspace/drive/api/guides/delete); [30 or more on Dropbox](https://help.dropbox.com/delete-restore/deleted-files)). If this device had only an older version, the newer one goes there too |
| Delete pressed on a row that another device's file has just replaced | Refused; the list refreshes | Untouched |
| Removed from the folder in Finder, or the folder is missing | Listed as "in your Drive"; downloads when opened | Untouched |
| Put in the trash in Drive | The copy here goes, if it hasn't changed since | In the trash |
| Deleted in Dropbox, or moved out of the Practice Lab folder there | **Stays**, and isn't uploaded again unless asked. Dropbox doesn't say which of the two it was | As they left it |
| Deleted for good, or access lost | **Stays**, and isn't uploaded again unless asked | Gone |
| 3 or more at once, and over half of all synced files (the whole Practice Lab folder put in the trash is one of these) | **All stay**, and the page says so, with **Upload again** | In the trash |
| Changed on one side, deleted on the other | The change wins | The change wins |

### When something goes wrong

| Case | What happens |
|---|---|
| Upload interrupted | Resumed from where it got to ([Drive: up to a week](https://developers.google.com/workspace/drive/api/guides/manage-uploads); [Dropbox: 7 days](https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/upload-session-start)), else started again |
| Offline | Everything local works; the round stops and tries later. Opening a cloud-only file says it needs a connection |
| Their storage is full | Saves still land on the device. Uploads stop; deletes and renames still go. One plain message, with no storage offers |
| This device is full | The file opens without being kept |
| Permission taken back or run out | Sync stops and My files offers Connect again. Files stay |
| Too many requests | Waits and retries, longer each time, up to an hour |
| One file keeps failing | Only that file waits; the rest carry on |
| Index lost (cleared browsing data) | Sync goes back to "not started" and asks before uploading anything, then rebuilds as on first connect. Unsent deletes and renames are lost; files aren't |

### Large takes and mobile data (step 3, built)

- Over mobile data, a hotspot or in Low Data Mode, only files under 20 MB go up by themselves. Bigger ones wait for Wi-Fi, and My
  files says how many, with **Send now**. A big upload under way stops when Wi-Fi goes and carries on from there when it is back.
  `CloudSyncPlugin.swift` tells the page (`network`); a web view can't tell. The website has no such rule. Downloads by themselves are 5 MB at most anyway.
- iOS pauses the web view soon after the app is left. A long upload then carries on at the next opening. My files says "Keep
  Practice Lab open while this uploads" from 50 MB, and the screen stays on meanwhile. A native background upload comes later, if it's needed.
- To measure on a real iPhone before release: memory while uploading a 200 MB take through `convertFileSrc`. If it isn't
  read in pieces, the upload moves into the plugin.

### Safari, Firefox and phones' browsers

They can't pick a folder, but they can sync: the local copy is the browser's private folder (`DirectoryStore` already
works on it). Writing to it needs [Safari 26 or Firefox 111](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable).
Safari [may clear it](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
after 7 days without a visit, so ask for `navigator.storage.persist()` and warn while anything is unsent. Older versions
keep downloading as today. Not connected: nothing changes.

In a private Safari window there is no such folder, so Drive isn't offered there.

Nobody can see that private folder in Finder, so **while it holds files, My files stays open there with a download for
each**, whatever the flag or the connection says. Otherwise switching sync off would hide someone's music.

## Signing in, and the key we keep

One flow for the website and the apps, for Drive and Dropbox:

1. The signed-in app asks the Worker to start (`POST /cloud/start`). The Worker makes a one-time `state` and a PKCE
   verifier, keeps the state's hash with the account id and the platform for 10 minutes, and returns Google's address,
   with `access_type=offline` and `prompt=consent`: without both, a second connect gets no refresh token. If none comes
   anyway, connecting fails with a plain message; it never half-connects. The website starts only from
   `practicelabmusic.com`, since the return page is there and the sign-in kept in the browser is per address.
2. The address opens: on the website in the same tab; on iPhone in the system sign-in window
   (`ASWebAuthenticationSession`, as `NativeSignInPlugin.swift` does); on Android in a Custom Tab. Never in the web view,
   [which Google blocks](https://developers.google.com/identity/protocols/oauth2/policies).
3. Google returns to one page of ours, `https://practicelabmusic.com/files/connect`. The platform is written
   in the state (`ios.…`); for an app the page hands the code to the app's one fixed address
   (`com.practicelabmusic.app://files/connect`, `files/connect/drive-return.ts`), never to one read from the URL. The system gives that address
   to the sign-in window that is waiting for it. No app registers the scheme, so outside that window it opens nothing.
4. The app sends code and state to the Worker (`POST /cloud/finish`) **with its sign-in token**. The Worker refuses it
   unless the same account started it. Without this, someone could send a musician a link that ties the musician's
   Drive to the sender's account.
5. The Worker swaps the code for tokens and checks that `drive.file` was really granted
   ([people can untick it](https://developers.google.com/identity/protocols/oauth2/web-server)). It keeps the refresh
   token encrypted. The device asks for a one-hour access token when it needs one (`POST /cloud/token`), held in memory
   only. The answer names the connection it is for, and a device whose folder belongs to another one stops before it
   calls Drive.

Why a server at all: a browser alone gets [no refresh token](https://developers.google.com/identity/oauth2/web/guides/choose-authorization-model)
from Google, so the musician would face a Google window about every hour. It also makes the second device one press.

Google's docs disagree on whether a web client must send its secret
([required](https://developers.google.com/identity/openid-connect/openid-connect),
[optional](https://developers.google.com/identity/protocols/oauth2/web-server)). We send it from the Worker, plus PKCE.

### Where the key lives

| Question | Answer |
|---|---|
| Stored | D1 table `cloud_connections`: account id, service, the refresh token encrypted (AES-GCM with the Worker secret `CLOUD_TOKEN_KEY`, bound to account and service), key version, a scrambled id of the cloud account (from Drive's [`about.get`](https://developers.google.com/workspace/drive/api/reference/rest/v3/about/get) `permissionId`; to confirm that it works under `drive.file`), dates, and since migration 0029 when the musician chose it over the other service ([moving](move-between-clouds.md#as-built)). **No email address, no file names** |
| Reach | Only files Practice Lab made in that Drive. It can't list or open anything else |
| On devices | Only the one-hour access token, in memory. Never in local storage, logs, analytics or a tool's sandbox |
| Disconnect | One press, on all devices: told to Google or Dropbox, then deleted. Google [cancels every token the project has](https://developers.google.com/identity/protocols/oauth2/web-server) for that Google account, so its next Google sign-in here asks again. Files stay on both sides |
| Two Practice Lab accounts, one Google account | Cancelling at Google would end both. Disconnecting one deletes only its row while the other still uses that Google account, and the message says "removed from this account", not "cancelled" |
| Sign-out | This device forgets the access token and the names of files that are only in the cloud. It keeps which file here is which in the cloud, and the yes to syncing, so the same account carries on after signing in again and nothing is uploaded twice. The connection stays with the account |
| Shared computer | Signing out removes the browser's own copies that are safely in the cloud. Anything unsent stays, and nobody else sees it in Practice Lab. The page names what stayed and offers to remove it |
| Account deleted | New builds call `/cloud/disconnect` first. The Worker also disconnects inside `POST /free/credits/refund` with `account_deleted`, which **every** build already calls, 1.0 included. That hook has to run **before** the route's balance checks and its AI-key check, or it is skipped for most accounts. If the call never arrives, the unused-key sweep removes the key |
| Unused | Google ends a token [after 6 months](https://developers.google.com/identity/protocols/oauth2); the sweep deletes ours then |
| Database leaked | Useless without the Worker secret. Secret leaked too: change the OAuth client's secret and the encryption key; everyone connects again |

### The Worker's endpoints

`POST /cloud/start`, `/finish`, `/token`, `/disconnect` and `GET /cloud/connections`, in their own file like
`handoff.ts`, with the same rules: verified Firebase token, our origins only, 1 to 4 KB bodies, per-account limits,
`Cache-Control: no-store`, nothing secret logged. The return page is fixed, so there is no open redirect. The state is used
once. `/files/connect` loads no analytics and clears its address first, because the code is in it. It needs its own page or
route and a rewrite in `firebase.json`.

**The switch.** `CLOUD_SYNC` lists the platforms that may sync (`web`, `ios`, `android`). While `CLOUD_SYNC_EVERYONE` is
`"false"`, only the accounts in `STAFF_UIDS` may. `GOOGLE_DRIVE_CLIENT_ID` has to be set too. `GET /cloud/connections` returns the answer for that account and platform, and
the page shows Connect only then. We need this because our flags are for everyone or nobody, and never reach the
apps. Off stops `/start`, `/finish` and `/token` only: **disconnecting, account deletion and the sweep always work.** A
device that already has an access token can go on for up to an hour.

### Accounts and devices

- **Guests** can't connect: the key needs an account. On the website My files offers them signing in for it (30 December). In the
  app it says nothing of the cloud to them until [it is switched on there](#switch-on-iphone).
- **Two accounts on one computer:** the hidden file in the folder keeps the id of the connection it was last synced with,
  past sign-out, cleared browsing data and picking the folder again. Another connection finds "These files were synced
  with another account" and nothing moves until the musician chooses. On a computer: pick another folder, or add them to
  mine too. In the iPhone app there is only one folder, so: add them to mine too, or don't sync on this iPhone.
- **A different Google account, or the other service, on reconnect:** a different connection, so the same question. Files the browser itself kept for the
  first one wait too, with a line in My files ([below](#steps)). The iPhone app keeps none apart: its one folder has the question above.

## Each service

### Google Drive (first)

- **Scope:** `drive.file` only: [non-sensitive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth),
  so no security assessment, and [no 100-user cap or warning screen](https://support.google.com/cloud/answer/15549945).
  Brand verification is done for this project (9 December); adding this scope may ask for it again
  ([minutes, or 2 to 3 working days](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification)).
- **Publishing status must be "In production".** In "Testing" the key
  [dies after 7 days](https://developers.google.com/identity/protocols/oauth2).
- **What it can't see:** a file the musician drops in the folder in Drive itself. The help text says "Add it in My
  files instead". Google's Picker can open single files later; not in step 2.
- **Changes:** [`changes.list`](https://developers.google.com/workspace/drive/api/reference/rest/v3/changes/list) accepts
  `drive.file` and its page tokens don't expire. `removed`
  [doesn't tell deletion from lost access](https://developers.google.com/workspace/drive/api/guides/about-changes), which is
  why it never deletes here; we act only on `trashed`.
- **Folders:** Drive thinks in folder ids, and a renamed folder may not report the files in it. The Drive class keeps a
  folder map, and merges two folders with one name (two devices connecting at once).
- **Edits:** Drive has no documented "only if unchanged" update. Check `headRevisionId` just before writing, and
  look again after: another device's version that arrived in that moment is taken from the file's version history and
  becomes a file of its own. (The random test runs caught this: without it, one of two edits was lost now and then.)
- **Uploads:** up to 5 MB in one request, above that [resumable](https://developers.google.com/workspace/drive/api/guides/manage-uploads)
  in multiples of 256 KB.
- **Limits:** [1,000,000 units a minute for everyone, 325,000 per person](https://developers.google.com/workspace/drive/api/guides/limits);
  asking for changes costs 100, an upload 50. That is about 10,000 checks a minute.
- **Cost:** the default Standard Tier
  ["never produces a charge"](https://developers.google.com/workspace/guides/quota-pricing). Charges from 1 April 2027 need
  someone to enrol the project in the Scaled Tier.
- **Upkeep:** Google [deletes OAuth clients](https://support.google.com/cloud/answer/15549257) unused for six months, so
  don't make the client long before step 2 starts.

### Dropbox (second)

**Built on 29 December, switched off, never tried with the real Dropbox** (`claude/my-files-dropbox-e27cb3`): `files/sync/clouds/dropbox.ts` with
a pretend Dropbox (`fake-dropbox.ts`), `files/dropbox.ts` in the Worker, and the choice in My files, on the website and the iPhone.

- **One service at a time.** My files offers both until one is connected; for the other one, Disconnect first. The files in the
  browser then stay apart until the musician presses **Add them here**, as with a second Google account; the ones in the first service stay there. Two at once would mean two
  "the cloud's version keeps the name" rules for one folder.
- **What the Worker lists is what is offered** (`available`), so with `CLOUD_SYNC_DROPBOX` empty My files shows only Drive, as before.
- **The five ways to lose a file at sign-out** ([below](#steps)) are tested for Dropbox as for Drive: the same tests run with each.

- **Access:** an **App folder** app sees only [`Apps/Practice Lab`](https://docs.dropboxapi.com/dropbox-api/docs/developer-resources/developer-guide).
  Files dropped there by the musician do show up.
- **Sign-in:** the same flow and the same `/files/connect`, with `token_access_type=offline`. `/cloud/start`, `token` and `disconnect` take
  `{ service: "dropbox" }`; left out, it is Drive. Access tokens last 4 hours. The key never runs out by itself, and
  [cancelling it](https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/auth/token-revoke) ends only that connection, so
  the Worker cancels the old one when somebody connects again, and an unused one after six months (15 a day).
- **Scopes:** `files.metadata.read`, `files.content.read`, `files.content.write`. No name or email address.
- **Settings:** `CLOUD_SYNC_DROPBOX` and `CLOUD_SYNC_DROPBOX_EVERYONE` in `wrangler.toml`, `DROPBOX_APP_KEY` in `src/settings.ts`, the secret
  `DROPBOX_APP_SECRET`, and Drive's `CLOUD_TOKEN_KEY`. No migration: `0026` already names the service.
- **Changes:** `list_folder` with a cursor; an expired one answers
  [`reset`](https://docs.dropboxapi.com/dropbox-api/docs/detecting-changes) and we list again. What went comes as a path, without an id,
  and a deleted folder as one path for all in it, so our cursor also carries which file was where. A rename is a delete and a new entry
  with the same id; the class turns it into one move. Waiting for changes (longpoll) isn't needed.
- **Only bytes count as a change:** Dropbox's `rev` also changes on a move, so the engine is given `content_hash` instead.
- **A new file whose answer got lost** is found again by its path, checksum and time (`list_revisions`), since Dropbox hands out no ids beforehand.
- **Uploads:** one request up to 8 MB, [sessions](https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/upload-session-start)
  above that. Dropbox takes 150 MB at once, but a request cut off would start again. "Only if unchanged" is built in (`update` with the revision).
- **Only the case of a name:** Dropbox can't, so it goes by way of `Name (renaming)`.
- **Deleted, or moved out of the folder?** Dropbox doesn't say: a file moved out has `server_deleted` too (Bryan's try, 30 December). So only a delete in
  My files deletes on the other devices. It renames the file to `Name (deleted in My files k3f09a)` first, which Dropbox remembers and the other devices look for
  (`list_revisions`); that is also the name under Dropbox's deleted files. The letters stand for the deleted version: a delete that lost to an edit, or was undone
  in Dropbox, says nothing about the file after that. Whatever went without a mark of its last version is kept. A page from before this
  doesn't rename, so what it deletes is kept on the others.
- **The whole app folder deleted:** every copy here is kept. Dropbox also ends the connection then, which our Worker isn't told: My files offers **Connect
  again** as soon as the service refuses it, and the next save after that makes the folder again.
- **A folder emptied or renamed there** goes here too, when nothing else is in it. The app's own top folders stay. A folder deleted there stays while
  kept files are in it, and goes with the last of them.
- **Approval, corrected 29 December:** asking early isn't possible. A new app connects only its owner until **Enable additional users**
  is pressed, then up to 500 people. Dropbox [reviews an app](https://docs.dropboxapi.com/dropbox-api/docs/developer-resources/developer-guide)
  only once 50 have connected, unless there is a reason for an early review. From 50 there are two weeks to ask **and be approved**, or
  no one new can connect. So: watch the count, and ask on the day it reaches 50. The name can't change afterwards; "Practice Lab"
  fits the [name rules](https://docs.dropboxapi.com/dropbox-api/docs/developer-resources/branding-guide).

**To switch Dropbox on**, in this order:

Steps 1 to 3 are live since 30 December. Step 4: Bryan's try and yes came on 31 December.

1. Bryan approves the [privacy text](#privacy-dropbox), and it goes on the page.
2. [A35](../../human-tasks.md#a35): the Dropbox app, its key in `src/settings.ts` and its secret.
3. Staff first, in one landing, parts worker and app: `CLOUD_SYNC_DROPBOX = "web"` with `CLOUD_SYNC_DROPBOX_EVERYONE = "false"`, and
   `https://api.dropboxapi.com https://content.dropboxapi.com` in `connect-src` in `firebase.json`. `hosting-csp.test.ts` fails when only one of the two
   is done. A page that was open before keeps the old policy: reload it.
4. [Bryan's try](../../human-tasks.md#a35-try) with the real Dropbox, made from the list below. Then Bryan's yes for everyone (`CLOUD_SYNC_DROPBOX_EVERYONE = "true"`),
   with **Enable additional users** pressed first: until then Dropbox lets only the app's owner connect.
5. **Watch the count.** Admin › Home shows how many Dropbox accounts are connected now, a number and nothing else, and warns from 35 people on and again at 50
   (`DROPBOX_PEOPLE` in `apps/web/src/admin/home.ts`; take it out once Dropbox has approved the app). People who disconnected aren't in it, and Dropbox may count them: the
   app's own page at Dropbox has the number that decides.

**To switch it off** once people use it: only `CLOUD_SYNC_DROPBOX = ""`. Keep `DROPBOX_APP_SECRET` and never go back to a Worker from before Dropbox
([why](../../rollback.md#dropbox-off)).

**To try with the real Dropbox, because the docs don't say:** what a deleted app folder answers; whether deletes carry `server_deleted` and files
moved out don't; whether a deleted or moved folder names its files; whether a file keeps its id; whether a move makes the
folders it needs; what `list_revisions` says of a path a file moved away from, and whether a delete in My files (a rename, then a delete) reaches a second device; whether `account_id` comes with only these scopes; whether a
browser may call both hosts, from the website and from `capacitor://localhost`.

### OneDrive and iCloud Drive

- **OneDrive** fits the same shape (an app folder and changes since a cursor). Only if musicians ask.
- **iCloud Drive** has no way in for a website, except picking a folder inside it on a Mac, which works today. An
  iPhone-only "Keep in iCloud Drive" stays a possible extra.

## Simpler ways, and why not

| Way | Good | Why it isn't the plan |
|---|---|---|
| Pick a folder that Drive, Dropbox or iCloud already syncs on the computer | **Works today**, free, no code | Nothing for the iPhone app, Safari or Firefox. Worth one line of help on My files now |
| iPhone app picks a folder in the Files app | No sign-in | Needs that service's own app, and folder picking there varies. Doesn't help the website |
| Browser-only Google sign-in, no Worker | No key kept | A Google window about every hour, and connecting again on every device |
| Upload only (a backup) | Much less to get wrong | Not what Bryan asked for. But it is the safe fallback: if incoming changes misbehave, sync can run upload-only |
| Practice Lab's own storage | Simplest to use | Bryan decided against it; cost grows with every take |

## Privacy and store rules

**Privacy policy, published together with Drive** (dated 30 December 2026). Bryan's yes is in [A34](../../human-tasks.md#a34). Checked
against the code and corrected on 29 December:

> **Google Drive (only if you connect it):** My files can keep a copy of what you save in your own Google Drive. The files
> go directly between your device and Google; we don't receive or store them. Practice Lab can see only the files it puts
> there. So you don't have to connect again each time, our server keeps an encrypted key for the connection. With it we keep
> your account ID, scrambled codes that stand for the connection and your Google account, when you connected, and when and how
> often it was last used. We don't keep your Google email address or your files' names there. A note of each time you press Connect
> is deleted within two days. We use all this only to run the connection, and we don't share it. If you haven't picked a
> folder on your computer, your browser also keeps a copy of the files; signing out removes the ones that are safely in your
> Drive. You can disconnect at any time in My files: we delete the key and ask Google to cancel it, and your files stay
> where they are. Deleting your account also deletes the key, and leaves the files in your Drive. A key nobody has used for
> six months is deleted too.

- **Checked again for everyone, 29 December:** still true with the folder button, the second-account question, the offer to remove leftovers and
  Disconnect. One thing it doesn't say: a folder you pick syncs everything in it, your own files too. My files says so before it starts ("Sync this folder too").

<a id="privacy-dropbox"></a>**Dropbox's part, published together with Dropbox for staff.** Bryan was shown this paragraph in full and typed "Yes, publish it" in
the main chat on 30 December (passed on by that chat), for staff only. Keep it word for word: any change needs a new yes. A paragraph after Google Drive's:

> **Dropbox (only if you connect it):** My files can keep a copy of what you save in your own Dropbox. The files go directly
> between your device and Dropbox; we don't receive or store them. Practice Lab can see only its own folder there (Apps › Practice Lab),
> with everything in it, also files you put there yourself. So you don't have to connect again each time, our server keeps an encrypted key for the
> connection. With it we keep your account ID, scrambled codes that stand for the connection and your Dropbox account, when you
> connected, and when and how often it was last used. We don't keep your Dropbox email address or your files' names there. A note of each time you
> press Connect is deleted within two days. We use all this only to run the connection, and we don't share it. If you haven't
> picked a folder on your computer, your browser also keeps a copy of the files; signing out removes the ones that are safely in
> your Dropbox. You can disconnect at any time in My files: we delete the key and ask Dropbox to cancel it, and your files stay
> where they are. Deleting your account also deletes the key, and leaves the files in your Dropbox. A key nobody has used for six
> months is deleted too.

And in three sentences of `legal/messages.ts` that name Google Drive now:

- "unless you connect Google Drive" (twice, about recordings) becomes "unless you connect Google Drive or Dropbox";
- Cloudflare runs "the key for a Google Drive you connect" becomes "the key for a Google Drive or Dropbox you connect".

**Compared with the code again on 30 December** (`files/cloud.ts`, `files/dropbox.ts`, `files/sync/`): each of these sentences is true, as long as the
Dropbox app is made as [A35](../../human-tasks.md#a35) says (**App folder**, named `Practice Lab`) and its secret stays set. One older sentence, not on this
list, wasn't true for anyone with Drive or Dropbox connected: under **Live lessons**, "Recordings you make stay on your device." A lesson's recording saved
as a download goes through My files (`live/recording/useRecorder.ts`, `RecordingPanel.tsx`) and so into the connected service. Corrected with Bryan's yes of 30 December: "Recordings you
make stay on your device, unless you connect Google Drive or Dropbox."

The page's date changes with it. For the iPhone app, "your browser also keeps a copy" doesn't apply: the app has its own folder, and signing out leaves it as it is.

- **What the check found** (`apps/worker/src/files/cloud.ts`, migration `0026`):
  - True as drafted: files never pass through the Worker, no email address or file name reaches the tables, and the key is encrypted.
  - Too strong: "the key is cancelled". We always delete ours, but Google may not answer, and we don't ask it while
    another Practice Lab account uses the same Drive.
  - Left out: the two codes, last use and the count, the Connect notes, the six months, the browser's own copy.
  - Dropbox is taken out: its own sentence goes in together with it, not with Drive.
  - Logs: our code writes only which step failed and why, such as Google's status number; no account, key or file name.
    `wrangler.toml` turns no stored logs on. The setting in Cloudflare's dashboard wasn't looked at.
  - Google's one-time code leaves the page address before analytics loads (`files/connect/drive-return.ts`).
- **Changed with it** (the page is in English only): "saved only on your device" (twice in `legal/messages.ts`) needs
  "unless you connect Google Drive", and the Cloudflare line under "Who else sees it" needs the Drive key.
- **Google:** the [user data policy](https://developers.google.com/terms/api-services-user-data-policy) asks for that
  disclosure and safe keeping. Its stricter Limited Use part is written for sensitive scopes; we meet it anyway.
- **Apple:** [connecting storage isn't an account login](https://developer.apple.com/app-store/review/guidelines/), so 4.8
  shouldn't apply (our reading). 5.1.1 wants consent and an easy way out: Connect and Disconnect. It also wants
  _social network_ keys kept only on the device; Drive isn't one, but the review notes explain the server-held key. The
  files aren't "collected", since we can't reach them; the account id we keep is already declared. **Checked at step 3: the label's
  answers don't change**; the wording is in [the listing](../phone-apps/app-store-listing.md#app-privacy). Never sell or advertise storage.
- **Apple, hidden features:** a released app must not hold something the reviewer can't see
  ([2.3.1](https://developer.apple.com/app-store/review/guidelines/#accurate-metadata)). So the release that brings this either has `ios` in `CLOUD_SYNC`
  for everyone when it is sent in, or the review notes say that it is there and off. Never switch it on after a review that wasn't told.
- **Google Play:** [transfers the person starts](https://support.google.com/googleplay/android-developer/answer/10787469)
  aren't "shared". Deleting an account must also work from the web; it does.

### The iPhone app's one folder (step 3)

The app has a single My files folder, also in the Files app, whoever is signed in. It is treated like a folder picked on a computer:

- Files already in it wait for one yes that says how many go up; an empty folder syncs at once.
- Signing out or deleting the account leaves the files in it. The app remembers which connection it belongs to
  (`practice-lab:files-owner` on the device), so somebody else signing in is asked first, and the same person isn't asked twice.
- The app has no flags, so it asks the Worker each time someone is signed in. While the Worker says no, My files is exactly as it was.
- **Android** uses all of this but has no plugin (`cloudSyncApp()` gives nothing), so it offers nothing.

<a id="switch-on-iphone"></a>

### Switching it on in the iPhone app

Not done. In this order (checked against the code on 30 December):

1. **A new TestFlight build** (a session on the Mac, with Bryan's OK). Build 44 is older than `CloudSyncPlugin.swift`, so it can't connect
   anything. The same build brings the My files tab.
2. **Bryan's yes, then `CLOUD_SYNC = "web, ios"`** (a session, part `worker`). There is no staff-only stage for Drive: `CLOUD_SYNC_EVERYONE` counts for
   every platform, so this opens it to every account in any build that has the sync code. App Store 1.0 has none, so nothing changes there. For
   a staff-only stage, the Worker first needs a setting of its own for `ios`.
3. **Bryan tries it on his iPhone:** [iphone-sync](../../test-later.md#iphone-sync). It also answers what no test here can: whether Google lets
   `capacitor://localhost` read a resumable upload's answers, and the memory a 200 MB take needs.
4. **Dropbox** (a session, then Bryan): after the website, the icon ([A35](../../human-tasks.md#a35)). The iPhone
   needs `ios` in `CLOUD_SYNC_DROPBOX` too, and everyone needs `CLOUD_SYNC_DROPBOX_EVERYONE`.
5. **Guests in the app** (a session): offer them signing in, as on the website (`NotConnected` in `MyFilesPage.tsx` leaves the app out). That
   needs another build, so best before the release build.
6. **The release** (a session prepares, Bryan sends it in): add the paragraph kept ready in the [review notes](../phone-apps/app-store-listing.md#app-review-notes), read
   the listing for sentences that say files stay on the device, and give the reviewer a way to try it. Have it on when it is sent in, or say in the
   notes that it is there and off ([why](#privacy-and-store-rules)).

Android waits for its sign-in (step 3b).

## The apps already out

App Store build 1.0 can't be told to update, and it doesn't need to. It has no sync code, its folder stays as it is, and
nothing it calls changes. The new endpoints are additions. After an update its files are uploaded once the musician
connects. Feature flags never reach the apps (`featureNow` is always off there, for App Review), so the way to stop
sync in a released app is the Worker's `CLOUD_SYNC`.

## Steps

Each lands switched off, and is turned on on its own.

| Step | What | Switched off by | Undo |
|---|---|---|---|
| **1. Engine** (built) | `CloudStore`, engine, index, a fake service, tests. Nothing in the app opens it | Flag `filesSync`, and no code calls it | Redeploy the app; nothing is stored |
| **2a. Worker** (built) | `/cloud/*`, D1 migration 0026, the sweep, the deletion hook | `CLOUD_SYNC` empty | Empty it again; the tables only add |
| **2b. Drive on the website** (built, except the privacy policy) | Drive class, `/files/connect`, Connect and Disconnect, first-connect count, the "another account" question, "in your Drive" and waiting marks, status messages, privacy policy. Listed accounts first, then everyone | `CLOUD_SYNC` | Empty it: the plain folder is back, files and all |
| **3. iPhone** (built, with 4; no TestFlight build yet) | System sign-in window for step 2's flow, mobile-data rule, resume on opening, privacy label. A TestFlight build, then a release | `CLOUD_SYNC` without `ios` | Same |
| **3b. Android** | The same, once Android can sign in | `CLOUD_SYNC` without `android` | Same |
| **4. Dropbox** (built, website and iPhone) | One more class and Worker entry, and the choice in My files | `CLOUD_SYNC_DROPBOX` empty | Same |

**Undoing 2a.** Migration `0026` only makes two new tables, `cloud_starts` and `cloud_connections`; it touches no other
data. To stop, empty `CLOUD_SYNC` or deploy the previous Worker: the tables can stay, unused. Removing them altogether is for after
that, and only when `cloud_connections` is empty, because each row is the only way to cancel its key at Google. Then:
`DROP TABLE cloud_starts; DROP TABLE cloud_connections; DELETE FROM d1_migrations WHERE name = '0026_cloud_connections.sql';`
(live data, so Bryan's OK).

**No file is lost at sign-out** (the review of 29 December found five ways; fixed on `claude/drive-never-loses-files`, with tests in
`drive-files.test.ts`; paths are in `apps/web/src/files/sync/` unless given):

- **A copy goes only when Drive has just said it has the file:** a whole round finished during this very sign-out (`ask` in
  `drive-files.ts`). Offline, after 5 seconds, or when a tab was closed halfway, everything stays, for that account only, and the page says
  so. On a shared computer that means copies can stay until that person signs in there again; nobody else sees them in Practice Lab.
- **Only the account that signs out is tidied,** never another one by old records. Disconnecting and switching off both set `on` to false.
- **Another account or service:** earlier connections are remembered (`before`) while the browser holds files of theirs, which go to the new one
  only after a yes (below).
- **Deleting the account** stops when Drive can't be asked, instead of guessing that nothing is only here.
- **Switched off while signed out:** the code loads wherever this browser remembers a connection (`mayHoldDriveFiles` in `files/flags.ts`).
- **Switched off with `CLOUD_SYNC` while a page is open:** the next token is refused with "off", and My files carries on without Drive, with the files the
  browser has (`drive-account.ts`).
- **A folder picked while Drive is connected** (Bryan asked in the try, 29 December): "Use a folder on this computer" is on the Drive bar too, or
  "Choose … again" with the folder this account used before. The browser's files go into the folder. One the folder has already, with the same name
  and bytes, isn't put there twice: Drive's file takes the folder's place for it (`handOver`), after "Sync this folder too".
- **Another folder picked later:** each picked folder has records of its own (`place` in `location.ts`), and one picked again is known. Until 30 December they
  shared one set, and an older copy in the new folder went over the newer file in the cloud. One that has files asks first, and keeps both versions.
  When the browser's copy is newer than the one in a folder used before, it takes that one's place there and only then leaves the browser (`replaceOlder`). It never counts
  on the service to bring it, which may be offline, ended or disconnected. When it isn't sure which is newer, both stay, and My files says so.
- **Waiting for the first list** (Bryan asked in the try, 29 December): after signing in or connecting, the place of the files shows the standard loading
  status, not an empty My files, until Drive's list is in or the first try has ended (`heard` in `sync-engine.ts`); at most 30 seconds. The list
  shows before the small files have been downloaded; until this it came only after the last of them.
  On My files the Drive code loads at once, not when the page is idle (up to 3 seconds later), and Google is asked for folders and files together.
- **The real Drive, tried by Bryan on 29 December 2026: everything worked.** Connecting, a small file and one of 112 MB, deletes in both directions, signing
  out and in, playing a 21 MB song. After Disconnect and Connect with the same Google account the app found the same `Practice Lab` folder, and
  each file was there once: a permission given again still reaches the files the app made before. Not tried: a rename in Drive, and a second
  browser profile.
- **Not tested:** a round stopped before it began, during a sign-out (`syncedAt` in `ask`).

**The key at Google:** deleting an account drops it as the last step before the refund (`endDriveKey` in `files/connect/account-files.ts`), and a
failure keeps the account, to try again. Where Drive is off and this browser never had it, the Worker does it in the background
(`forgetDeletedAccount`). Disconnect says so when Google didn't cancel the key; deleting an account doesn't. If a deletion stops after the
key has gone, the files here count as only here, and have to be downloaded or deleted before the next try.

**Needed before `CLOUD_SYNC` is set, for anyone, Bryan's account included:** Bryan's yes to switching on, and two choices that are
Bryan's ([asked with a recommendation](../../human-tasks.md#a34-try)):

1. **Files left on a shared computer: decided 29 December, offer to remove them** ("Yes, offer it", passed on by the Dropbox chat). Whenever
   signing out leaves files in the browser (Drive hasn't got them, couldn't be asked, or was disconnected), a note says how many and why, that removing
   them can't be undone, and offers **Keep** or **Remove from this browser** (`sayWhatStayed` in `drive-files.ts`). Nothing goes by itself. The note shows
   once, for a minute, and closes when somebody signs in. Remove takes exactly the files it counted, never one that has changed since, and never touches Drive.
2. **A second Google account: decided 29 December, ask first** ("Yes, ask first", typed to the orchestrator). Files of the account connected before stay
   apart in the browser. My files says how many there are, with **Add them here** (`earlier` in `drive-files.ts`): only that puts them with the others, and
   so in the Drive connected now. Not answering changes nothing, and connecting the first account again brings them back. They count as only
   here when the account is deleted, and are named at sign-out.

**Staff first, then everyone:** staff accounts from 29 December, when Bryan tried it. Then everyone on the website, with `CLOUD_SYNC_EVERYONE = "true"`
and no switch left in the browser: the flag `filesSync` is gone, from the admin page too. `driveHere` in `files/flags.ts` keeps it out of the Android app, which
loads none of its code and asks the server nothing. The iPhone app asks the server once it has steps 3 and 4, and is told no until `CLOUD_SYNC` has `ios`. A signed-out visitor doesn't load it either, unless the browser may still hold an
account's files (`wantsDrive`). Emptying `CLOUD_SYNC` is enough to stop it for everyone.

**Asked before 2b went to everyone,** because the docs don't say. The try answered the ones about our files, the trash, connecting again and uploads from the website; the rest is still open: whether `changes.list` under
`drive.file` lists only our files and reports the trash; whether old files come back after disconnecting and
connecting; whether a browser may read the resumable upload's answers (CORS), from the website and from the iPhone app's own address (`capacitor://localhost`); how a renamed folder is
reported; whether `about.get` gives the account's id; whether `login_hint` skips the account chooser; whether the version
history (`revisions`) opens under `drive.file`. If one
fails, the change is inside the Drive class.

**Step 2 also touches:** `location.ts` (wrap the store), `flags.ts` (My files opens in Safari, and a
save there stops being a plain download, once connected), the delete question in `FileList.tsx` ("This can't be undone"
becomes "It goes to your Drive's trash"), sign-out in `account-cache.ts`, the CSP in `firebase.json`
(`*.googleapis.com` and, since 30 December, Dropbox's two hosts).

## Tests

- **Step 1 (unit):** every rule above against a fake service that fails on demand, plus random runs of two devices
  that must end identical with nothing lost. The suite runs 60 of those; about 3,600 more were run by hand after the last fix,
  and each fault they found has its own fixed test.
- **Step 2:** the same contract tests against the Drive class with recorded answers; Worker tests for a wrong account, a
  reused or old state, a missing scope, `off`, limits and deletion; one browser test with a fake Drive. A live check by hand.
- **Step 3:** unit tests with a pretend app folder, sign-in window and network (`drive-files.test.ts`, `sync.test.ts`), and the app
  tests' fake plugin. [By hand on a real iPhone](../../test-later.md#iphone-sync): a 200 MB take, leaving the app halfway, flight mode, mobile data.

## Cost

Storage: the musician's own. Drive and Dropbox calls: free as above. Worker: a few requests per musician a day. Brand
verification and Dropbox approval: free.

## Bryan does

[A34](../../human-tasks.md#a34) before step 2: the OAuth client, the Drive scope, two Worker secrets, and a yes to the
privacy wording. Later: each app release, and the Dropbox app ([A35](../../human-tasks.md#a35)).
