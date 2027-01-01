# My files: move from Google Drive to Dropbox, and split between the two

**Status, 31 December 2026: steps 1 to 5 are built, switched off** ([as built](#as-built)). Step 6, going live, waits for Bryan ([A38](../../human-tasks.md#a38)). Bryan asked for both by voice on 30 December and [answered the four questions](#bryans-answers) the same day. Builds on
[My files sync](my-files-sync.md). Written from GitHub's `main` (`23e84ac3`); the sync fixes landing that night are taken into account where they matter.

## Recommendation

1. **Build the move first, in both directions.** One press copies everything My files has in Google Drive to Dropbox, or back. Each copy is
   checked by size and checksum. Then two separate questions follow: use Dropbox from now on? Remove the originals from Google Drive?
   Both directions share one piece of code, because Drive and Dropbox already sit behind the same interface (`CloudService`).
2. **The bytes go through the musician's own browser,** as they do today. Not through our server, and not directly between the services: neither way is
   possible without storing the files ourselves or making them public for a while.
3. **Split second, only if people run out of room.** The version to build is the plainest: both stay connected, one setting says where **new** files go,
   every row says where the file is, and **Move to Dropbox** on a file or folder moves it. No automatic rule.
4. **Does the move alone answer most of the need?** All of the first wish. For the second only the case where everything fits in one of the two: a full Google
   account and room in Dropbox, or the other way round. Someone whose files fit in neither needs the split. A free Dropbox holds
   [2 GB](https://help.dropbox.com/storage-space/over-quota), so that will happen to people with many recordings.
5. **It waited for Dropbox,** which Bryan approved for everyone on the website on 31 December.

## What is there today

**Can both be connected at once?** On the server yes, in My files no.

| Part                                                                 | What it does now                                                                                                                                                                                                                      |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Worker (`apps/worker/src/files/cloud.ts`, table `cloud_connections`) | One row per account **and service**, so Drive and Dropbox fit side by side. `/cloud/start`, `/token` and `/disconnect` name the service. Nothing stops two                                                                            |
| `drive-files.ts`                                                     | Follows **one**. With two rows it goes on with the one this browser knows, else the first in the answer. Connect for the other shows only after Disconnect                                                                            |
| `CloudStore`, `SyncEngine`                                           | One service each. Two of them could run side by side, but only on separate folders ([below](#split-what-the-code-needs))                                                                                                              |
| Sync record (`sync-index.ts`, IndexedDB, this browser only)          | Per file: its place, size and time here; its id, version, size, time and **that service's own checksum** there; what still has to be sent. Kept apart per connection and place (and per picked folder, with the fixes of 30 December) |

**What a musician can do today** (staff, or everyone once Dropbox is on): Disconnect, Connect Dropbox, then **Add them here**. That takes along only
files with a copy in this browser: up to 5 MB, or opened here. Bigger recordings stay in Drive and vanish from the list. So it isn't a transfer.

**By hand, without us:** download the `Practice Lab` folder on drive.google.com and put its contents in Dropbox's `Apps/Practice Lab`. That shows up in My files, since
we see all of that folder. The other direction doesn't work by hand: in Drive we see only [files Practice Lab made](https://developers.google.com/workspace/drive/api/guides/api-specific-auth).
Google's own export [can deliver to Dropbox](https://support.google.com/accounts/answer/3024190), but as archives, which My files can't read.

### Where the code assumes one cloud

| Assumption                                                                                                                       | What breaks with two                                                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `#check` picks `live[0]` when a browser knows none, and the Worker's answer has no order (`SELECT` without `ORDER BY`)           | **A new device could open Dropbox while the others use Drive.** Already possible for staff who connect one on each of two devices. So the server has to say which is in use |
| `known.id`, `known.service`: one connection per browser. Another one goes to `before`, and its files wait behind "Add them here" | After a move every other device would ask about files that are safely in Dropbox                                                                                            |
| A picked folder, or the app's, has one owner (`folder-owner.ts`)                                                                 | After a move it asks again: "This folder was synced with another account before."                                                                                           |
| The engine takes every file in the folder without a record as **an upload waiting**                                              | Two engines on one folder would upload everything to both                                                                                                                   |
| `disconnect()` without a service ends **every** key                                                                              | Every press has to name its service. Deleting the account should keep ending all                                                                                            |
| `FileStore.cloud`: one service for the whole list; the words on rows, deletes and sign-out come from it                          | It has to be known per file                                                                                                                                                 |
| Sign-out (`tidy`, `noteLeft`) and account deletion (`unsent`) look at one open store                                             | Both have to be asked before any copy goes                                                                                                                                  |
| Drive's SHA-256 and Dropbox's `content_hash` are different sums                                                                  | Two lists can't be compared by checksum. **Only somebody who reads the bytes can say that two files are the same**                                                          |

## The move

### Which files

- **From Google Drive:** every file in its `Practice Lab` folder that Practice Lab put there, also from other devices, and those too big or too deep in folders for
  My files to show. **Not** files the musician dropped in that folder in Drive (we can't see them, so we can't even count them), files they moved out of it, or Google Docs.
- **From Dropbox:** everything in `Apps/Practice Lab`, their own files too. Not Paper documents and links, which have no bytes to download.
- **What doesn't come along:** older versions, sharing and links, comments, stars, the day a file was made. The date that My files shows (last changed) does, to the second.

### How the bytes travel

| Way                                                     | Verdict                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Through the browser:** download, check, upload, check | **This one.** Uses what exists: `read`, `create`, `hash`, tokens in memory. The files never touch our server, so the privacy promise stays true                                                                                                                                                                                                                                                             |
| Through the Worker                                      | No. We would handle everyone's music, the privacy page says we don't, and long recordings don't fit a Worker's limits. Costs us per gigabyte in work and risk                                                                                                                                                                                                                                               |
| Directly: Dropbox fetches an address (`save_url`)       | No. [Dropbox](https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/save-url) has to open the address by itself, within 15 minutes, and we can't send a token along. A Drive file opens only with our token, or when it is **shared with anyone who has the link**. We won't make music public, even for a minute. The other way there is nothing: Drive doesn't fetch from an address |

**Time and data.** Every byte goes down and up once, so home internet's upload speed decides. Worked out, not measured:

| Files | 10 Mbit/s up | 20 Mbit/s up |
| ----- | ------------ | ------------ |
| 1 GB  | 13 min       | 7 min        |
| 5 GB  | 1 h 7 min    | 33 min       |
| 15 GB | 3 h 20 min   | 1 h 40 min   |

**Cost:** nothing at Google or Dropbox (Google: on the default tier, as [today](my-files-sync.md#google-drive-first)), and a few token requests to our Worker.

**When the page closes,** the copy stops. It goes on where it was after **Continue**, on the same device. Files finished stay finished, and a big one half way goes on from
there while the service still has its upload (Dropbox and Drive keep one for about a week). **On a phone** the browser stops the page soon after it's left or locked. So the page asks to keep it open, keeps the
screen on where the browser can, and suggests a computer. In the iPhone app the move isn't offered: its syncing is off.

**Memory.** The first version downloads a whole file before sending it, as opening one does today. 112 MB is the biggest tried. To measure in Safari and on a phone; files over 500 MB are left out and listed
until the version that copies in pieces (step 7).

### How one file is copied, safely

1. Look at the original: is it still the version in the list? If not, take the new one.
2. Download it. Its size and **the first service's own checksum** must fit. (Drive's `read` doesn't check this today; the copier does.)
3. Work out the checksum the second service will give those same bytes, and write down the upload's token before it starts, so a repeat makes no second file.
4. Upload, never over an existing file.
5. Compare size and checksum in the second service's answer with step 3. Only then is it **checked**. Different? The bad copy goes to that service's trash and the file is tried once more.
6. Write it down: both ids, both versions, both checksums.

Because one device computes both sums over one set of bytes, this proves that the two ends hold the same file. Small files go first, so if room runs out most are across.
While it runs My files goes on with Google Drive as usual. After the last file the list is asked again, and whatever is new or changed is copied too, until a look finds nothing.

**Started again elsewhere,** or after clearing browsing data: a file with the same place, size and time in Dropbox is probably ours, but only its bytes prove it. It is
downloaded and checked, not uploaded. So a second start is slower than going on, and never makes doubles.

### Use Dropbox from now on

- Offered only when every file is checked, or when the musician has seen the list of those that couldn't be and says so.
- The server remembers it for the account (`chosen_at`, [below](#data-changes)). Other devices change over when they next open My files, without asking about the files again.
- Files that hadn't gone up to Drive yet, here or on another device, go to Dropbox instead. Nothing waiting is dropped.
- Google Drive stays connected until the musician disconnects it. A device with an old page open, or offline for a week, may still put a file there. While both are connected My files looks
  for such late files and offers to copy them.

### Removing the originals

- A separate press, with its own question. Never by itself, never as part of the copy, and never offered before **Use Dropbox**.
- For each file, just before: is the original still the version we copied, and does Dropbox still have the copy with the checksum we wrote down? Both yes: it goes to **the trash**.
  Else it stays, and is counted.
- **Always the trash, never deleted for good,** though Google [would let us](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/delete). Google keeps it 30 days, Dropbox [30 or 180, by plan](https://help.dropbox.com/account-settings/data-retention-policy).
- Drive's trash [still counts as used room](https://support.google.com/drive/answer/2375102) until it's emptied. We can't empty it: that takes [permission for the whole Drive](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/emptyTrash).
  So the page tells the musician to. Dropbox's deleted files [don't count](https://help.dropbox.com/delete-restore/delete-files).
- Out of Dropbox, the delete is marked as ours like any delete in My files (the fix of 30 December), so other devices don't list the files as "kept".
- A device still on the old service sees them go and may remove its own copies too. Those are the versions already checked in the new place; a file changed there since is kept and goes up as new.

### Names, folders, changes

| Case                                                                                 | What happens                                                                                        |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Same place, same bytes already there                                                 | Counted as copied. Nothing is sent                                                                  |
| Same place, other bytes                                                              | Both stay. The one coming in is `Take (2).m4a`, and the end says how many got a new name            |
| Two names that differ only in capitals, or two files with one name (Drive allows it) | The second gets " (2)"                                                                              |
| A name Dropbox or a disk refuses (`a/b?.mid`, ending in a dot)                       | The safe name My files already shows (`safePlace`)                                                  |
| Folders                                                                              | The same path. Two `Recordings` in Drive become one. Empty folders don't come along                 |
| Changed during the copy                                                              | The new version is copied; an outdated copy we made is replaced only if nobody has touched it since |
| Deleted or moved during the copy                                                     | A delete is followed, to the trash; a rename too. Both only for copies this move made               |
| The copy was changed in Dropbox before the change-over                               | Left alone. Its original isn't removed                                                              |

## The screens

All in My files on the website. "Google Drive" and "Dropbox" change places for the other direction. The labels are exactly these.

**1. The bar.** Beside **Disconnect**: **Move to Dropbox**. It shows once Google Drive is up to date and Dropbox can be connected.

**2. The question.** A dialog, _Move My files to Dropbox_:

> 212 files, 1.4 GB, are copied from Google Drive to your Dropbox, and each copy is checked. Nothing is removed from Google Drive.
>
> The files go through this device, so keep this page open. 1 GB takes about 15 minutes on ordinary home internet. You can stop and continue later.
>
> Files you put in Google Drive's Practice Lab folder yourself aren't included: Practice Lab can't see them.

Buttons: **Connect Dropbox** (first time; comes back to this dialog), then **Start copying**, and **Cancel**. When the files are bigger than 2 GB: "A free Dropbox account holds 2 GB in all. Check
that yours has 3.2 GB free." On a phone: "This is easier on a computer: a phone stops copying when you leave the page."

**3. While it runs.** Under the bar: "Copying to Dropbox: 34 of 212 files, 0.3 of 1.4 GB" with **Pause**. Below: "Keep this page open." After a stop: "Copying to Dropbox stopped at 34 of 212
files. What is copied stays there." with **Continue** and **Stop**. Stop leaves the copies in Dropbox and says so.

**4. Copied.** "All 212 files are in Dropbox, and every copy was checked." Then: "Use Dropbox for My files from now on? New files then go there, on all your devices. The files in Google Drive stay
too." Buttons: **Use Dropbox**, **Keep Google Drive**.
If some failed: "209 of 212 files are in Dropbox. 3 couldn't be copied." with **Show them**, **Try again** and **Use Dropbox anyway**; the last one first says "My files stops showing these 3. They stay in Google Drive."

**5. Afterwards.** The bar says "Dropbox › Practice Lab". A note: "The 212 originals are still in Google Drive." Buttons: **Remove them from Google Drive**, **Keep them**.
Remove asks _Remove 212 files from Google Drive?_:

> Each one is first checked in Dropbox again. They go to Google Drive's trash, where you can get them back for 30 days. They take up room there until you empty it. People you shared them with can open them until they are gone for good.

The last sentence is Google's rule ([its help page](https://support.google.com/drive/answer/2375102)). For the other direction, try what a shared Dropbox link does after a delete before writing that sentence.

Buttons: **Move to Google Drive's trash**, **Cancel**. After it: "209 files went to Google Drive's trash. 3 stayed because they changed." Then **Disconnect Google Drive** is offered.

**6. Late files.** "2 files came into Google Drive since you moved." with **Copy them to Dropbox**.

## The split

### Rules compared

| Rule                                    | Easy to understand?                                                 | How it fails                                                                                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| By folder                               | Yes, for folders they made. Our own top folders are kinds already   | Recordings are nearly all the size, so one side fills and the other stays empty. Moving a file to another folder moves it to another cloud, over the internet |
| By kind (recordings here, scores there) | Yes, one sentence                                                   | The same: it hardly evens out the room. Good as tidiness, not as an answer to limited storage                                                                 |
| Fill one, then the other                | The rule yes, the result no: "where is my take?" depends on the day | Google's room also goes to Gmail and Photos, so it goes up and down, and devices disagree on when it was full                                                 |
| **The musician picks**                  | **Yes.** New files go to one place; a file moves when they say so   | They have to act when it's full. The full message does the work: one press changes where new files go                                                         |

**Pick the last one.** It also covers "fill one, then the other": when Google Drive is full, My files asks once instead of switching on its own. Later, if people ask, a folder could remember its cloud.

### How it looks

- **The bar** has two lines, one per service, each with its own status and **Disconnect**. Above them: **New files go to** with a choice, _Google Drive_ or _Dropbox_.
- **One list.** Every row ends with "in Google Drive" or "in Dropbox", whether or not a copy is here. Search and folders cover both. A choice above the list: **All**, **Google Drive**, **Dropbox**.
- **Two files with one name,** one in each: both show, each with its service. New names are checked against both, so My files itself never makes such a pair.
- **On a file or folder:** **Move to Dropbox**. "It's copied and checked first. Then the one in Google Drive goes to its trash." The same copier as above, for one file. That press is the yes for removing it.
- **Free space.** Google Drive gives it with the permission we have ([`about.get`](https://developers.google.com/workspace/drive/api/reference/rest/v3/about/get), `storageQuota`): "4.1 GB free". Dropbox gives it
  only with one more permission, for account details, which we don't ask for ([answer 3](#bryans-answers)). So the line says "Free space: see Dropbox", and we learn it's full when it refuses a file.
- **Full:** "Google Drive is full. Send new files to Dropbox?" with **Use Dropbox for new files** and **Not now**. Files waiting stay on the device. A file that already is in Drive and was edited stays Drive's and waits; it isn't moved.
- **Disconnected:** its files leave the list, except copies in this browser, and a line stays: "38 files are in Dropbox, which isn't connected." with **Connect Dropbox**. If it was the one for new files, the other takes over, and the page says so.
- **Another account of the same service:** as today. The files of the earlier account stay apart until a yes. The other service isn't affected.

### Split: what the code needs

- **In the browser's own folder** it is modest: each connection has a folder, records and an engine of its own already. A `JoinedStore` over two `CloudStore`s merges the lists, saves to the chosen one and sends each action to the store the file came from.
- **In a picked folder, or the app's one folder,** it is the hard part: there is one folder for both. Each engine has to see only its own files, and a file without a record belongs to the one for new files. When somebody moves a file in Finder, the
  worst case must be a file in both, never in neither. Start without it: with a picked folder the split isn't offered, and the page says why.

## Data changes

- **Worker, D1:** one nullable column `chosen_at` on `cloud_connections`, in the next free migration number (0027 is taken by a branch waiting to land). The connection chosen last is the one in use, or the one for new files. No row changed means as today.
- **Worker, routes:** `GET /cloud/connections` adds `inUse` to each connection and `canMove`, always in the same order. New `POST /cloud/use { service }`, for a connected service of that account only. Old pages ignore the new fields.
- **Worker, switch:** `CLOUD_MOVE` and `CLOUD_MOVE_EVERYONE`, like the others. Off hides the move, and never stops a copy from being used or a service from being disconnected.
- **This browser:** a new IndexedDB database `practice-lab-files-move`, so the sync records aren't touched. One line per file: both ids, versions and checksums, the upload's token, and how far it is. While it runs also the name.
  Signing out takes the names out and keeps the rest, so the same account can go on. Deleting the account deletes it.
- **Firestore:** nothing. **On our server:** no file, name, count or size. Only which service is in use, and since when.

## What can go wrong

| What goes wrong                                                    | What the musician sees                                                                                         | What is safe                                                                                                       |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Page closed, computer asleep, browser crash                        | "Copying to Dropbox stopped at 34 of 212 files." **Continue**                                                  | All originals; every checked copy                                                                                  |
| Offline                                                            | "Offline. It goes on by itself."                                                                               | The same                                                                                                           |
| No room at the other end                                           | "Dropbox is full. 180 of 212 files are there. The other 32 are still in Google Drive." **Try again**, **Stop** | Google Drive stays in use, with everything                                                                         |
| Too many requests                                                  | Nothing; it waits as long as the service says, and goes on                                                     | Everything                                                                                                         |
| A copy differs from its original                                   | Tried once more, then in the list of those that couldn't be copied                                             | The original; the bad copy is in the trash                                                                         |
| Google or Dropbox refuses one file                                 | "1 couldn't be copied." **Show them**                                                                          | The original. The rest goes on                                                                                     |
| Permission for one ended, or it was disconnected on another device | "Dropbox isn't connected any more." **Connect again**                                                          | Everything. A different account there: the move starts afresh                                                      |
| Signed out half way                                                | After signing in, **Continue**                                                                                 | Originals and copies. No names stay in the browser                                                                 |
| Two tabs or devices copy at once                                   | The second tab says "Copying in another tab". Two devices do double work                                       | Dropbox takes the same bytes under one name once. In Drive a double is found by the sync and one goes to the trash |
| `/cloud/use` got no answer                                         | "That didn't work. Try again." The server is asked which is in use before anything changes                     | Both sides have every file                                                                                         |
| Another device still saves to Google Drive                         | "2 files came into Google Drive since you moved."                                                              | Those files, in Drive. Remove never touches them                                                                   |
| The copy was deleted or changed before Remove                      | "3 stayed because they changed."                                                                               | Those originals                                                                                                    |
| Remove stopped half way                                            | The note comes back with the number left                                                                       | Each file is in Dropbox, and in Drive or its trash                                                                 |
| They regret it                                                     | **Move to Google Drive**, or the trash, for at least 30 days                                                   | Everything still there                                                                                             |
| We switch the move off meanwhile                                   | The button and the progress go; My files works with the one in use                                             | Everything                                                                                                         |
| Split: one full, one disconnected                                  | [Above](#how-it-looks)                                                                                         | Files on the device wait; none is sent elsewhere unasked                                                           |

**The rule behind the table:** at every moment each file is, checked, in at least one service, and a delete happens only after a press, only to the trash, and only right after both ends were looked at.

## API facts

Read on 31 December 2026 on Google's and Dropbox's own pages, linked here. Where something is still to be tried, it says so. Limits and prices change: look again before building.

| Question                  | Google Drive                                                                                                                                                                                                                                                                    | Dropbox                                                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Permission                | `drive.file`: files this app made or was given                                                                                                                                                                                                                                  | App folder: all of `Apps/Practice Lab`                                                                                                                                                                                      |
| Request limits            | [1,000,000 units a minute for all of us, 325,000 per person](https://developers.google.com/workspace/drive/api/guides/quotas). A download costs 200, an upload or change 50, a list 100, a look 5. About 1,500 files a minute per person, far above what a home connection does | [No numbers published](https://developers.dropbox.com/dbx-performance-guide). Counted per connection; 429 says how long to wait. Writing many files at once causes `too_many_write_operations`, so **one upload at a time** |
| A day                     | [750 GB up per person](https://developers.google.com/workspace/drive/api/guides/quotas), written for Workspace accounts. **1 TB down for all our musicians together,** not enforced yet                                                                                         | None found for personal accounts                                                                                                                                                                                            |
| Biggest file              | [5 TB](https://developers.google.com/workspace/drive/api/guides/quotas)                                                                                                                                                                                                         | [About 2 TB](https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/upload-session-start) in an upload session                                                                                          |
| Upload                    | One request to 5 MB, above that [resumable](https://developers.google.com/workspace/drive/api/guides/manage-uploads), a week                                                                                                                                                    | At most 150 MB a request. Sessions last 7 days, in multiples of 4 MB                                                                                                                                                        |
| Download in pieces        | [Yes, `Range`](https://developers.google.com/workspace/drive/api/guides/manage-downloads)                                                                                                                                                                                       | [Yes, `Range`](https://docs.dropboxapi.com/dropbox-api/docs/technical-reference/request-response-formats), one range a request                                                                                              |
| Checksum                  | [`sha256Checksum`](https://developers.google.com/workspace/drive/api/reference/rest/v3/files), "if available"                                                                                                                                                                   | [`content_hash`](https://www.dropbox.com/developers/reference/content-hash), SHA-256 of 4 MB blocks                                                                                                                         |
| Free space                | [`storageQuota`](https://developers.google.com/workspace/drive/api/reference/rest/v3/about); `drive.file` is enough. No limit in the answer means unlimited                                                                                                                     | [`users/get_space_usage`](https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/users/get-space-usage) needs `account_info.read`, which also gives name and email                                            |
| Adding a permission later | –                                                                                                                                                                                                                                                                               | Everyone connected has to allow again: a change [doesn't affect access already given](https://www.dropbox.com/developers/reference/developer-guide)                                                                         |
| Trash                     | 30 days, counts as used                                                                                                                                                                                                                                                         | [30 days on Basic, Plus and Family, 180 on the others](https://help.dropbox.com/account-settings/data-retention-policy), doesn't count                                                                                      |
| Price                     | [Free on the default tier](https://developers.google.com/workspace/guides/quota-pricing). From 1 April 2027 charges exist on the tier we never join                                                                                                                             | Free                                                                                                                                                                                                                        |

**Two numbers in context:**

- **1 TB a day** is about 70 people moving 15 GB each, or 1,000 moving 1 GB. Once Google enforces it, reaching it would also stop ordinary downloads in My files until midnight Pacific time. So before the move
  opens to everyone, check whether it's enforced; if we get close, we can switch the move off by hand.
- **5,000 requests a day** on Google's price page is about its [servers for AI agents](https://developers.google.com/workspace/guides/quota-pricing) (MCP), not about the requests My files makes.

**Rules and review:**

- **Google:** no new permission, so no new review. Its [user data policy](https://developers.google.com/terms/api-services-user-data-policy) allows passing data on for a feature the person sees and agrees to, which is this one. The strict part
  is written for the more sensitive permissions; we would meet it too.
- **Dropbox:** its [developer terms](https://www.dropbox.com/developers/reference/tos) ask that data is used only as the person authorizes. Sections 1.3 to 16 have nothing against copying someone's own files elsewhere. The opening sections didn't display here; read those before release.
- **Dropbox's review is the real limit.** At [50 connected people](https://www.dropbox.com/developers/reference/developer-guide) we have two weeks to be approved, or nobody new can connect. A button that says "Move to Dropbox" gets us there sooner.
- **Apple:** nothing now, since the app doesn't offer it. When it does, the review notes have to say so.

**To try with the real services** (staff, both directions): reading a 500 MB file in Safari; whether Drive always gives a SHA-256 right after an upload; how a full Dropbox answers in the middle of a big file; whether `Range` works from a browser at both (step 7); what a shared Dropbox link does after its file is deleted.

## Privacy and safety

- **No file passes through our servers,** in the move or the split.
- **The privacy page stays true** in "The files go directly between your device and Google" and the same for Dropbox. It needs one new paragraph. Bryan read it in full and approved it on 31 December ([answer 4](#bryans-answers)); that covers this wording and no other. It goes on the page with step 6, not before:

> **Moving files between Google Drive and Dropbox (only if you ask for it):** your device downloads the files from one and uploads them to the other. They don't pass through our servers. Your browser keeps a list of what is copied
> until you delete your account or clear its data; after you sign out, without the files' names. Our server remembers which of the two you use. Originals are removed only when you say so, and go to that service's trash.

- **The only copy can't be lost,** because a file counts as copied only after the second service's own checksum says so, originals go only after a second look and only to the trash, and an uncertain answer always means "keep".
- **Logs and analytics:** at most that a move started, finished or stopped. No names, numbers of files or sizes.

## Build steps

Sizes: S is under 200 lines, M 200 to 500, L more, tests not counted. Each step lands switched off. **Before step 1:** the sync fixes of 30 December are live, and Bryan's try of Dropbox for staff has passed.

| Step                                    | What                                                                                                                                       | Size            | Tests                                                                                                                                                                                                     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. The server knows which one is in use | Migration, `inUse`, `POST /cloud/use`, a fixed order, `CLOUD_MOVE`. `drive-files.ts` follows `inUse`. Fixes the new-device fault by itself | S               | Worker: not connected, someone else's, off, old page. Browser: a new device opens the one in use                                                                                                          |
| 2. The copier                           | `sync/moving/cloud-move.ts` and its records, over any two `CloudService`s                                                                         | L               | With the pretend Drive and Dropbox, both directions: every row of the names and failure tables. Random runs that stop anywhere, change files at both ends and go on: no file may ever be in neither place |
| 3. The change-over                      | After **Use Dropbox**, on this device and the others: copies here are linked, not asked about; waiting files go along; picked folder too   | M, the riskiest | Two devices, one offline; unsent and edited files; picked folder; an old page still saving to Drive; sign-out during it                                                                                   |
| 4. Screens 1 to 4 and 6                 | Bar, dialogs, progress, five translations                                                                                                  | M               | One browser test each way with a close half way, one with Dropbox full; keyboard and screen reader; phone width                                                                                           |
| 5. Removing the originals               | The second check, the trash, screen 5                                                                                                      | S               | Changed original, changed or missing copy, stop half way, late files stay. **No request that deletes for good, ever**                                                                                     |
| 6. Live                                 | Privacy paragraph, staff try with real accounts, then everyone after Dropbox                                                               | S               | By hand: 200 small files, one of 500 MB, closing the page, a full Dropbox, both directions                                                                                                                |
| 7. Big files in pieces                  | Download and upload a piece at a time, so memory stays small. Only if step 6 shows the need                                                | M               | Cut off in any piece; the checksum over all of them                                                                                                                                                       |

**The split, later:**

| Step                                   | What                                                                                     | Size | Tests                                                                                         |
| -------------------------------------- | ---------------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------- |
| 8. Two at once in the browser's folder | `JoinedStore`, both engines, **New files go to**, sign-out and account deletion for both | L    | The shared store tests over two; one name in both; one offline, full, disconnected or changed |
| 9. Rows and **Move to Dropbox**        | Service per file, the choice above the list, moving one file or folder with the copier   | M    | Move, stop half way, move back                                                                |
| 10. Picked folder and the iPhone app   | One folder, two services                                                                 | L    | Files moved or renamed outside, folder missing. Random runs as in step 2                      |

**The simplest thing worth having first is steps 1 to 5.** Leaving out step 5 is possible, but then nobody gets room back, which is half of why they'd move.

## As built

Where it differs from the plan above, or settles what the plan left open.

**The switch.** One setting, `CLOUD_MOVE`, in `apps/worker/src/settings.ts`: `""` for nobody (as now), `"staff"` or `"everyone"`. The plan had two in `wrangler.toml`, but
the Worker has 59 of the 60 settings we allow ourselves, and the fixed ones in that file don't count. Switching it needs a Worker deploy, or in a hurry a variable of the same name in Cloudflare's dashboard.

**Step 1, the server knows which one is in use.**

- Migration `0029_cloud_in_use.sql` adds `chosen_at` to `cloud_connections`, null for every row.
- `chosen_at` is set by nothing but `POST /cloud/use`, so a device can tell a move from "disconnected, then connected the other". The one chosen last is in use. If none was, it's the one connected longest, and
  connecting a service again no longer changes that date.
- `GET /cloud/connections` answers in a fixed order, with `inUse` and `chosenAt` for each connection, and `canMove` (only on the website, with both services on).
- A device opens the one that was chosen, else the one it already knows, else the one in use. So a new device opens the same as the others, and nobody's My files changes when this goes live. If the one in use has ended,
  a new device asks to connect it again instead of opening the other.
- **Disconnect** always names its service. Only deleting the account ends every key.
- If another device connected a service first, connecting the second says: "Dropbox is connected too. My files goes on with Google Drive, and what you save still goes there."
- **Going back:** the app and the Worker can go back separately, in any order. The column stays and does no harm: the Worker before it names its columns.

**Step 2, the copier** (`sync/moving/cloud-move.ts`, its records in `sync/moving/move-records.ts`). Nothing opens it yet.

- It goes round: ask the first service what changed, list the second, copy what is missing, until a round finds nothing to do. Each file is looked at once more just before it is read.
- `CloudService` has one new question, `look(id)`: the file as it is now, or null when it is in the trash or out of reach.
- **"Untouched"** means a copy this move made, that still has the checksum it was made with. New bytes and deletes go only to those; renames and deletes only while it is also where the move put it.
- Renames and deletes are followed while it is copying, and not once **Copied** has been said. A delete is followed only when the first service says "in the trash". Three or more at once, if also over half
  of what is copied, aren't followed, as in the sync.
- A bad copy goes to the trash only if this move just made it. A service that gives no checksum is asked again after 1, 3 and 10 seconds; a file without one is never counted as copied, and is listed.
- A free name is found among files and folders. A file that was given " (2)" is found again by its bytes when everything starts afresh, so there are no doubles.
- A file that fails is tried once more in the next round, then listed. Offline and "too many requests" are waited out, as long as the service says (at most 15 minutes at a time). Full, a lost permission and
  three unexpected errors in a row stop it, with everything noted.
- After **Use Dropbox** only late files are copied. One with the same place, size and time as a file in Dropbox isn't offered.
- After signing out the names go, and with them how far the first list was read and any upload cut off half way: that file is sent again from its beginning.

**Step 3, the change-over** (`sync/moving/change-over.ts`, opened by `drive-files.ts`). It starts by itself on a device whose files are with one service while the other one was chosen (`chosenAt`). Nobody can choose yet,
so it never runs today.

- **No file on the device is moved or written.** Only what is known of each changes: which file at the new service it is. The browser's own folder stays where it is and becomes the new connection's; the two
  connections swap folder names (`folders` in what the browser remembers). So a picked folder, the app's and the browser's go the same way, and an old page in another tab still saves to a folder that is synced.
- **What starts it is the mark in the folder** (`.practice-lab-sync`, which connection it belongs to). That is rewritten last, so one that was cut off is done again. A folder picked before the move goes along when it's picked again.
- Until the new service's list has been read, My files stays open with the old one, and tries again at the next look. The rounds of the old one stop first, in other tabs too.
- **What becomes of a file here:** the same bytes there, under any name: linked, nothing sent. Newer there: the newer one comes. Never went up: goes up. Edited, renamed or deleted here and not sent yet: that is sent, if the file
  there is surely the version it was done to; else both stay. Not there at all: it stays here and isn't sent unasked ("kept"), except when it was saved after the move: then it goes up.
- "Surely the version" is a matter of bytes. The device that copied knows from its records. Others download the file to compare, up to 20 MB; above that both stay.
- **A limit:** an edit that reached the old service only after the copying was done, from a device that then changes over, may give way on that device to a newer version at the new service. The edit is still in the old
  service, as a late file, and "Remove" never touches it. On the device that copied, an edit of a copy nobody touched goes up as its next version instead (1 January: before, the older copy came down over it).
- Another account of the same service is never a move: My files asks, as today.
- **Going back** to an app from before this step: it looks for the browser's files in a folder of the new connection's own name, finds none, and downloads what it needs again. What had not gone up yet waits as "files of
  another account" with **Add them here**.

**Step 4, the screens** (`connect/MoveFiles.tsx`; what the presses do is `sync/moving/mover.ts`). Loaded only when our server says `canMove`, so for nobody else does the page or its code change.

- The words are those of [the screens](#the-screens), with "Dropbox" and "Google Drive" changing places. For the way to Google Drive the note about room is "A free Google account holds 15 GB in all, with Gmail and Photos", above 15 GB.
- **Copying only starts from a press,** also after the page was closed: it says where it stopped, with **Continue**. Going to another page of the app doesn't stop it. The screen stays on where the browser allows that.
- **Use Dropbox** first copies what was saved since the copying ended. If one more file couldn't be copied then, it shows that instead of going on.
- **Use Dropbox anyway** is one press, as everywhere in the app where nothing is lost: what becomes of the files that couldn't be copied stands beside it.
- If the answer to **Use Dropbox** is lost, our server is asked what is in use, and the page goes by that.
- **Late files** are looked for once each time the page is opened, only in the browser that made the copies.
- **While both are connected** and nothing is going on, a line says so, with **Disconnect** for the one not in use.
- **Signing out** stops the copying and takes the names out of its records; if the page was closed too soon for that, the next page does it. Deleting the account deletes the records.
- Moving back clears the records of the first move, so its originals can't be removed any more after that.
- Not in the phone apps. The switch going off stops what is being copied; **Continue** is there when it is on again.
- Browser tests: `tests/e2e/library/move-clouds.spec.ts`, both ways.

**Step 5, removing the originals** (`remove` in `sync/moving/cloud-move.ts`; the note and its question are in `connect/MoveFiles.tsx`). Offered once the second service is in use, never before.

- Our server is asked which service is in use at the start and about each minute. No answer: it waits. The other one: it stops, and nothing more goes.
- An original goes only while it is the version that was copied and the copy still has the checksum noted then, both asked just before. A copy that was replaced by a file of the same name and bytes will do. Everything else stays, and is counted.
- **Late files never go,** nor does an original that changed after the change-over.
- Drive can't refuse to trash a file that changed in that very moment. As in the sync, a file that comes back with newer bytes is taken out of the trash again. New here: that also holds when Drive's answer was lost (`settle` in `google-drive.ts`).
- One they take out of the trash themselves stays out, also if the removing goes on after.
- **Stop**, or closing the page, leaves the rest where it is, and the note comes back with the number left. **Keep them** ends it for good.
  Stop lets the original that is just going finish, for 5 seconds at most: cut off half way, one in Dropbox kept the name "… (deleted in My files …)" after **Keep them**. Closing the page at that very moment can still do that; **Remove** finishes it.
- For Dropbox the question says "deleted files, at least 30 days, no room taken", and leaves out who can still open a shared file, until step 6 has tried it.
- Tests: 25 made-up histories each way are kept, with edits, deletes, lost answers and stops at random; 2,400 each way ran and passed on 31 December, and 3,000 on 1 January.

## Bryan's answers

By voice, 30 December 2026. **Building any of it still needs Bryan's word,** and Dropbox open to everyone.

1. **Order.** Asked "Should we build moving files first, and add splitting only once people run out of room?" "Yes." So steps 1 to 6 come first; steps 8 to 10 wait until people run out of room.
2. **Dropbox's limit of 50 people.** Asked whether it's fine that "Move to Dropbox" brings us there sooner, with two weeks to be approved. "Yes, that's fine." The icon and the approval
   text are ready beforehand.
3. **Free space in Dropbox.** The suggestion was no extra permission. "Yeah, do your recommendation." So the page says how much room the move needs, and stops cleanly when Dropbox is full.
4. **The [privacy paragraph](#privacy-and-safety).** "Yeah, that's okay", after hearing only its start. Shown all of it on 31 December, he approved it ("Privacy text approved"). It is published in step 6.
