# Bryan's task list: things only you can do

_Compiled 7 December 2026 from a full sweep of `docs/` (111 files) plus the sessions' memory notes, then checked
against what is live: the Worker's secret list, `deploy-meta.json`, and merged branches. Items the docs still
call open but that are already done are listed at the bottom, so they don't come back._

**How it's ordered:** quick, high-impact things come first, and effort wins when impact and effort pull apart.
Anything with a deadline is in the dates table first. Testing that needs a real phone, two devices or your ears
is in its own list, [Test later](test-later.md). Tick items off here (`[x]`), or tell a session and
it will.

**Sessions:** add a human-only item here as soon as you know Bryan has to do it, in the same commit as
the work, using the next free id in the right section. Put only that id in [HANDOFF.md](../HANDOFF.md).
When he finishes one, tick it here.

---

## Reaching musicians

**The steps, ready to use and ranked, are [Part B of the adoption plan](plans/reaching-musicians/adoption-plan.md#part-b-steps-that-need-bryan)** (30 December). The
first is one minute. The items about it below only point there. The Google Ads campaign stays paused ([A5](#a5)).

## Dates to know

| By                            | What                                                                                                  | Item      |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- | --------- |
| **paused 10 Dec** | Google Ads: paused by Bryan until the product is better; recheck when he turns it back on                     | [A5](#a5) |
| **before 21 Dec**             | Search Console: which page brand searches land on (two weeks after the domain move)                   | [D3](#d3) |
| **31 Dec 2026**               | Free AI launch period ends; the cap becomes $30/month automatically (no action expected, just glance) | [G9](#g9) |
| **1 Jan 2027**                | Download the NJ Business Registration and Sales Tax Certificate (not mailed). Bryan has this: no reminders | [A3](#a3) |
| **12 Jan 2027**               | Apple: answer the two new age-rating questions, Shared Location and Dating (both No), for the app     | [E35](#e35) |
| **20 Jan 2027**               | First NJ ST-50 sales tax return (Q4 2026), even if $0                                                 | [B1](#b1) |
| **1 Feb 2027**                | Google Play trader status (only if you go ahead with Android)                                         | [F6](#f6) |
| **1 Mar 2027**                | Play shows an individual's address and phone, so get a non-home address first (Android only)          | [F6](#f6) |
| **~1 Apr 2027**               | Paid OpenRouter key expiry alerts start (by email)                                                    | [A2](#a2) |
| **31 May 2027**               | Paid OpenRouter key expires, or sooner if the $300 runs out                                           | [A2](#a2) |

---

## A. Quick and high impact (15 minutes or less each): do these first

<a id="a33"></a>

- [ ] **A33. Show Song Studio to everyone again** (1 min; added 20 December). Song Studio is on the admin "hidden"
  list of the live template catalog (Firestore `templateCatalog/status`, set 17 December), so only admins see it in
  Templates; signed-out visitors don't. You decided on 20 December it should be listed for everyone (since
  21 December nothing in it is paid: separating has daily limits only). Open practicelabmusic.com/admin, find the
  Templates list, and press **Restore** beside Song Studio. Only an admin account can write it.

<a id="a34"></a>

- [x] **A34. My files sync: let Practice Lab connect to Google Drive** (free; added 28 December). **Done 29 December: the setup, [your try of the
  real Drive](#a34-try), and your yes to everyone on the website** ("I would actually like to turn on the Google Drive feature and have it go live for
  everyone", on the call, passed on by the orchestrator). Branch `claude/drive-for-everyone`. [How to switch it off](rollback.md#how-to-roll-back),
  [the plan](plans/product/my-files-sync.md).
  - **Done 29 December.** Steps 2 to 4 by a session in Bryan's Chrome, with their yes: Drive API on, In production,
    `drive.file` the only scope, branding verified, no further check needed. Steps 5 and 6 by Bryan: the client `Practice Lab My files`
    (its ID is in `apps/worker/src/settings.ts`) and both Worker secrets.
  - **Step 7, yes, 29 December.** By voice, relayed by the orchestrator: "I don't really care about the Google Drive wording. I
    trust that whatever you wrote is accurate." So it was checked against the code, and [corrected](plans/product/my-files-sync.md#privacy-and-store-rules)
    where it said too much or too little. It is published together with Drive.

  <a id="a34-try"></a>**Your own try of the real Drive** (sessions: give Bryan one step at a time)

  **First, two choices**, one sentence each:
  - **Leftover files on a shared computer:** when Drive can't be reached as someone signs out, their files stay in that browser and the
    page says so; should it also offer to remove them? **Decided 29 December: yes, offer it.** Built on `claude/offer-to-remove-leftovers`.
  - **A second Google account:** connecting another one copies the files in this browser into that account's Drive too; should it ask first?
    **Decided 29 December: yes, ask first.** Built on `claude/ask-before-second-account`. Until that is live, use one Google account in the try.

  **1. Check Google's side** (2 min). All of it was done on 29 December, so only look. In
  [Google's console](https://console.cloud.google.com), with the project `practice-lab-dev-9d0aa3` at the top:
  - Google Auth Platform › Audience: publishing status **In production**.
  - Google Auth Platform › Data access: `/auth/drive.file` is there, and no other Drive line.
  - Google Auth Platform › Clients › `Practice Lab My files`: the redirect address is exactly `https://practicelabmusic.com/files/connect`.
  - APIs & Services › Enabled APIs: **Google Drive API** is in the list.

  **2. Check the two secrets are there** (1 min). In your own terminal, in the main folder. This shows names only, never the values:

  ```bash
  cd "/Users/bryan/Developer/Music Tool/apps/worker" && npx wrangler secret list
  ```

  `GOOGLE_DRIVE_CLIENT_SECRET` and `CLOUD_TOKEN_KEY` should both be in the list. If they are, go to step 3. Only for one that is missing:

  - Google's secret. Run this, and paste the secret when it asks. If you no longer have it, make another one in Google's console, on the
    page of that client.

    ```bash
    cd "/Users/bryan/Developer/Music Tool/apps/worker" && npx wrangler secret put GOOGLE_DRIVE_CLIENT_SECRET
    ```

  - The key that scrambles the connections. This makes one and hands it straight to Cloudflare, so it is never shown and there is nothing to
    copy. Don't run it again later: everyone would have to connect again.

    ```bash
    cd "/Users/bryan/Developer/Music Tool/apps/worker" && openssl rand -base64 32 | npx wrangler secret put CLOUD_TOKEN_KEY
    ```

  Each should answer "Success! Uploaded secret". Never paste either value into a chat.

  **3. Say yes to switching it on for staff accounts only.** A session then lands the branch `claude/drive-on-for-staff` (part worker). It
  changes one line, `CLOUD_SYNC = "web"`. `CLOUD_SYNC_EVERYONE` stays `"false"`, so the server refuses everybody who isn't staff.

  **4. Try it** (15 min), once the session says it's live. Use Chrome on your Mac with a **new Chrome profile** (your picture at the top right ›
  Add Chrome profile), so your own My files folder isn't part of it.
  1. Open [My files](https://practicelabmusic.com/files). (During the try it also needed a switch in the browser; not any more.)
  2. Sign in with the account that opens the admin page, and go back to My files. It should offer **Connect Google Drive**.
  3. Press it, and allow it at Google. You should come back to My files, with "Google Drive › Practice Lab" and "Up to date".
  4. Press **Add files** and add one small file, then a song bigger than 5 MB. In [your Drive](https://drive.google.com) there should be a
     `Practice Lab` folder with both, in folders by kind.
  5. In Drive, rename the small file. Back in My files the new name should show within a few minutes.
  6. Delete the small file in My files. It should be in your Drive's trash.
  7. Make a second new Chrome profile and do 1 and 2 there. The song should be there **without** a Google screen.
  8. In the first profile, sign out: the song should go from the page. Sign in again: it should come back.
  9. Do this last. Look in Drive that every file is there, and open the song once in My files: after step 8 a file over 5 MB is only in Drive until
     it is opened. Press **Disconnect**. The song should stay in both places. Press Connect again: it should be there once, not twice.

  **Done 29 December: everything worked.** After Disconnect and Connect each file was there once, in the same `Practice Lab` folder. Not tried: step 5
  (a rename in Drive) and step 7 (a second browser profile).

  <a id="a34-new-try"></a>**The new upload and the offer from a tool, tried once with the real Google** (15 min; sessions: only once
  `claude/offer-drive-on-save` is live, one step at a time). Both go live switched off: they are on only in a browser that opened the link in step 1,
  and everyone else keeps today's way. Nobody has to be staff for it. Use the Chrome profile from the try above, still connected.

  The upload:
  1. Open [this link](https://practicelabmusic.com/files?try-new).
  2. Press **Add files** and add one small file. The bar should end at "Up to date".
  3. Add a file over 100 MB, such as the 112 MB one from last time. The bar and the file's row should count up in percent.
  4. At about half, turn the Mac's Wi-Fi off, wait 20 seconds, and turn it on. It should go on by itself, from about where it was, to "Up to date".
     This can take a few minutes.
  5. Look in [your Drive](https://drive.google.com): both files are there once, and the big one plays.

  The offer, which only someone who isn't connected sees:
  1. In the same profile, press **Disconnect** in My files. The files stay in both places.
  2. Make a new Chrome profile, open [the same link](https://practicelabmusic.com/files?try-new) there and sign in.
  3. Open [Groove Pads](https://practicelabmusic.com/practice/online-drum-machine), change something, and press **Save MIDI** in its settings.
  4. The file downloads, and a note offers **Connect Google Drive**. Press it. Google opens in a new tab.
  5. Close that tab without allowing. Back in Groove Pads your change is still there, and the offer comes again.
  6. Press it again and allow it. The tab should close by itself, the note should say where the file went, and it should be in your Drive.

  Tell the session "it worked", or what was different. If it worked, a session turns both on for everyone.
  [This link](https://practicelabmusic.com/files?try-new=off) switches them off in that browser.

  Tell the session what was different, and where. Leave your usual Chrome out of this try: if it has a My files folder, "Sync this folder too" sends
  everything in it to your Drive.

  **5. Switch it off again.** Press **Disconnect** in My files: that deletes our key and asks Google to cancel it. Then tell the session
  "switch Drive off": it lands `CLOUD_SYNC = ""`, and nobody can connect or sync. A page that is already open can go on for up to an hour.
  No file is deleted, in the browser or in your Drive. If you're done with the two Chrome profiles, delete them.

  **The setup, done 29 December:**
  1. Open [console.cloud.google.com](https://console.cloud.google.com) and pick the project
     `practice-lab-dev-9d0aa3` at the top.
  2. **Turn on Drive:** APIs & Services › Library, search "Google Drive API", press **Enable**. If anything offers a
     paid or "Scaled" tier, say no: the standard one never charges.
  3. **Check it's published:** Google Auth Platform › Audience. Publishing status must say **In production**. If it says
     Testing, press Publish app. (In Testing, everyone's connection would stop after 7 days.)
  4. **Add the permission:** Google Auth Platform › Data access › Add or remove scopes. Tick the one ending in
     `/auth/drive.file` ("only the specific Google Drive files you use with this app"), press Update, then Save. Tick no
     other Drive line: the others need a longer Google review, some of them paid. If Google asks you to verify the brand
     again, press yes; it takes minutes, or up to 3 working days.
  5. **Make the client:** Google Auth Platform › Clients › Create client.
     - Application type: **Web application**. Name: `Practice Lab My files`.
     - Authorized JavaScript origins: leave empty.
     - Authorized redirect URIs: add `https://practicelabmusic.com/files/connect`, exactly that.
     - Press Create. The **client secret is shown only once**: copy it now, or download the file and keep it offline.
  6. **Give the server its two secrets.** In your own terminal, in `apps/worker`:
     - `npx wrangler secret put GOOGLE_DRIVE_CLIENT_SECRET`, then paste the client secret.
     - `openssl rand -base64 32 | npx wrangler secret put CLOUD_TOKEN_KEY`. This makes the key that scrambles
       everyone's connection and hands it straight over, so there is nothing to copy. If it is ever lost, people only
       have to connect again.
     - Each should answer "Success! Uploaded secret". Never paste either one into a chat.
  7. **Read the privacy wording** in [the plan](plans/product/my-files-sync.md#privacy-and-store-rules) and say yes, or what to change.
  8. Tell the session: "A34 is done", the **client ID** (it ends in `.apps.googleusercontent.com`, and isn't secret), and
     your answer on the wording. It then tries it with your account only, and asks you before anyone else sees it.

<a id="a35"></a>

- [x] **A35. My files sync: make the Dropbox app** (~15 min, free; added 29 December; **done 30 December**). [The plan](plans/product/my-files-sync.md#dropbox-second).
  - **Done, as the main chat passed on:** the App folder app `Practice Lab` in Bryan's Dropbox account, with the three permissions and the redirect address below; its app key
    is in `apps/worker/src/settings.ts`, and Bryan stored `DROPBOX_APP_SECRET`. **The try is done** (31 December, by voice: "I've already tested it. It works"), and so is the yes for everyone on the website.
  1. Open [dropbox.com/developers/apps](https://www.dropbox.com/developers/apps), sign in with the Dropbox account you will also try it with (only
     that account can connect until **Enable additional users**, below), and press **Create app**.
  2. Choose **Scoped access**, then **App folder**, and name it `Practice Lab`. The name can't change once Dropbox has approved the app.
     If it is taken, stop and tell the session.
  3. **Permissions** tab: tick `files.metadata.read`, `files.content.read` and `files.content.write`, and press **Submit**. Leave the rest.
  4. **Settings** tab › OAuth 2 › Redirect URIs: add `https://practicelabmusic.com/files/connect`, exactly that.
  5. In your own terminal, run this, then paste the **App secret** from the Settings tab when it asks. It should answer "Success! Uploaded
     secret". Never paste it into a chat.

     ```bash
     cd "/Users/bryan/Developer/Music Tool/apps/worker" && npx wrangler secret put DROPBOX_APP_SECRET
     ```

  6. Tell the session: "A35 is done", and the **App key** (it isn't secret). It then tries it with your account only.
  - <a id="a35-everyone"></a>**Enable additional users: done 31 December,** by a session with Bryan signed in ([your Dropbox apps](https://www.dropbox.com/developers/apps) › `Practice Lab` ›
    Settings). It showed 1 of 500 users then. Still open, and it can wait: the icon on the Branding tab.
  - **At 50 people:** press **Apply for production** the same day. Admin › Home shows how many are connected and warns from 35 on; the app's page at Dropbox has the exact number. From then there are two weeks to be approved, or nobody new
    can connect. Asking before 50 isn't possible without a special reason.

  <a id="a35-try"></a>**Your own try of the real Dropbox, done 31 December** (25 min; kept for trying it again; sessions: only once Dropbox for staff is live, and give Bryan one step at a time).
  Use Chrome on your Mac with a **new Chrome profile** (your picture at the top right › Add Chrome profile). Changes made in Dropbox can take up to five
  minutes to show in My files; reloading My files shows them sooner.

  Connect:
  1. Open [My files](https://practicelabmusic.com/files) and sign in with the account that opens the admin page.
  2. If it says "Google Drive › Practice Lab", press **Disconnect**. Your files stay in both places. Only one service can be connected at a time.
  3. If a note then offers **Add them here**, leave it alone during the try: it would copy those files to Dropbox.
  4. Press **Connect Dropbox** and allow it. You should come back to My files, with "Dropbox › Practice Lab" and "Up to date".

  Save:
  5. Press **Add files** and add three small files and one bigger than 10 MB. Wait for "Up to date".
  6. Open [your Dropbox](https://www.dropbox.com/home). In `Apps` › `Practice Lab` all four should be there once, in folders by kind.
  7. In My files, open one small file's menu, press **Move**, and choose **Calendar**. In Dropbox a new `Calendar` folder should appear with the file in it.

  Change things in Dropbox, and look in My files after each:
  8. Rename the second small file. My files should show the new name, and the file once.
  9. Rename the `Calendar` folder to `Gigs`. The file should move to Gigs in My files.
  10. Delete the `Gigs` folder. Its file should **stay** in My files, with a note that 1 file went from Dropbox and was kept here. Delete that file in
      My files: it should go at once, with **Undo**, and so should the Gigs folder (a Gigs folder left empty by an earlier try stays).
  11. Move the third small file out of `Practice Lab`, to the top of your Dropbox. It should **stay** in My files, with the same note and
      a button **Upload again**. Don't press it.
  12. Put any small file from your Mac straight into the `Practice Lab` folder. It should show up in My files.

  Delete, and sign out:
  13. Open My files in a second browser too, signed in with the same account, and wait until it shows the file from step 12. Delete that file in the first
      browser. In Dropbox it should be under **Deleted files**, and it should go from the second browser as well.
  14. Sign out. A note should offer to remove the file from step 11, which isn't in Dropbox (and any files left from Google
      Drive): press **Keep**. Sign in again: the files should come back by themselves,
      without a Dropbox screen.

  Last:
  15. Look in the `Practice Lab` folder in Dropbox. Anything you want to keep? **Copy** the folder somewhere else first: big files may be only there. Then
      delete the whole folder. That also ends the connection: My files should say "Not connected any more" and show **Connect
      again**, with the files that are in this browser still there.
  16. Press **Connect again** and allow it. Then add one new small file in My files. Dropbox should have a `Practice Lab` folder again, with that file in it.
  17. Press **Disconnect**. On Dropbox's [connected apps page](https://www.dropbox.com/account/connected_apps) Practice Lab should be gone.
  18. Want Google Drive back? Press **Connect Google Drive**.

  Tell the session "it worked", or the number of the step that went differently and what you saw. The yes for everyone came on 31 December.

<a id="a37"></a>

<a id="a38"></a>

- [ ] **A38. Moving My files between Google Drive and Dropbox: try it** (~45 min, once it is live and switched off for others; added 31 December). [What it is](plans/product/move-between-clouds.md).
  1. ~~Read [the privacy paragraph](plans/product/move-between-clouds.md#privacy-and-safety) in full.~~ **Approved by Bryan, 31 December,** in that wording. It is published when the move goes live.
  2. The session sets `CLOUD_MOVE` to `"staff"`: only staff accounts see **Move to Dropbox** in My files.
  3. In Chrome on a computer, with about 200 small files: move to Dropbox, close the page half way, open it again and press **Continue**. Then **Use Dropbox**, and look on your phone's browser too.
  4. In Safari on the Mac: the same with one file of about 500 MB. Watch whether the page stays up.
  5. With a Dropbox that has less room than the files need: it should stop in plain words, and go on after you make room.
  6. **Remove them from Google Drive**, and look in Drive's trash. Then move everything back the other way.
  7. Before removing originals from Dropbox, share one of them with a link, and see whether the link still opens afterwards. The question should then say so.

- [ ] **A37. Builds that finish after the page is closed: try it** (~15 min, once it is live; added 31 December). [What it is](plans/ai-and-money/builds-outlive-the-page.md). It goes
  live switched off, then on for everyone who is signed in, with the sentence in step 4. Your yes to all four steps is below; left is [the try](#a37-try).
  - **31 December, Bryan: "OK to land switched off"**, knowing the Worker can't go back past that deploy. That covers steps 1 and 2, which come with the landing. Still his: steps 3 and 4.
  - **31 December, about 12:30, by voice on the Mac, as the Main Chat session passed it on:** "Yes, it can actually go live switched on." That answers steps 1 to 3, with no staff-only trial first. Then, about 12:33, asked whether the sentence in step 4 may go into the privacy policy: "Yes, it should." Later, by voice, the same way, yes to its new opening ("When you're signed in and build with our AI, …"). That covers the wording below and no other; it goes in with the switch-on commit.
  1. **The database change** (`0028_background_builds.sql`): two empty columns on the table of build results, applied by the Worker's deploy. Nothing existing changes and it needs no undoing.
     **Suggested answer: yes.**
  2. **Cost:** $0 a month on today's Cloudflare free plan, with room for about 430 builds a day. Over that, builds run as they do today. The catch: after this deploy the Worker can't be
     [rolled back](rollback.md#background-builds) to a version from before it; switching the feature off always works. **Suggested answer: yes.**
  3. **Switch it on for staff, then for everyone.** Say "turn background builds on for staff". A session sets `BACKGROUND_BUILDS = "staff"` in `apps/worker/wrangler.toml` and lands part worker.
     Do [the try](#a37-try), publish the sentence in step 4, then say "turn background builds on for everyone" (`"everyone"`).
  4. **A sentence in the privacy policy**, under "What Practice Lab stores", before it is on for everyone: "**Tools built by our AI service:** When you're signed in and build with our AI, you can close the page while a tool is being built. The finished
     tool then waits on our server, under your account, until you next open Practice Lab, which saves it to your tools. Our copy is then deleted within two days; one you never come back for is deleted after
     30 days. Deleting your account deletes them all." **Suggested answer: yes, as it is.**

  <a id="a37-try"></a>**The try** (15 min, once it is on; each build is a real one and uses a free build or credits):
  1. On your phone, signed in, ask for a new tool and press Build. When "You can close this page" shows, close the tab at once and lock the phone.
  2. After about five minutes open practicelabmusic.com **on your computer**, on any page. "Your tool … is ready" shows, and the tool is in Your tools, once.
  3. Open it on the phone too: still one tool, and the balance or the number of free builds went down once (Settings › Plan & billing).
  4. On the computer, change a tool of yours with AI, close the tab when it says you can, and open that tool a few minutes later: the change waits for Keep or Undo.
  5. Start one more and leave the page open: progress, Cancel and the finished tool are as before.
  6. If a tool never comes: tell a session the time. It looks for `build_interrupted` in the Worker's log.

<a id="a29"></a>

- [x] **A29. Turn on sign-in links from the app to the website** (~10 min, free; added 16 December; **wait until a session says the sign-in links code is live**). Someone signed in inside the iPhone app (Apple or Google) who taps "Build your own on the website" then arrives signed in. The Worker needs a key that can sign people in; only you can make it. [The plan](plans/phone-apps/app-to-web-sign-in.md#what-bryan-does).
  - **Done 18 December on TestFlight 1.0.2:** sign-in links went live on 16 December (Bryan to the orchestrator: "Yes, turn them on"), and of step 5 Bryan says: "This works".
  - **16 December: steps 1 to 3 done.** The service account `practice-lab-sign-in-links` exists with no roles (a session created it in Bryan's Chrome at his request); Bryan made the JSON key and ran `wrangler secret put` himself ("Success! Uploaded secret SIGN_IN_HANDOFF_KEY"), and keeps a copy in the ignored `secrets.md`. Left: step 4 (a session sets `SIGN_IN_HANDOFF = "true"` and deploys the Worker) and step 5 (Bryan's check on TestFlight 38 or later).
  1. Google Cloud console › IAM & Admin › Service accounts, project `practice-lab-dev-9d0aa3` › Create service account, named `practice-lab-sign-in-links`. **Give it no roles**: skip both optional steps.
  2. Open it › Keys › Add key › Create new key › JSON. A file downloads (only once).
  3. In your terminal, in `apps/worker`: `npx wrangler secret put SIGN_IN_HANDOFF_KEY`, and paste the whole file's contents. Then delete the file, or keep it offline. Never paste it into a chat.
  4. Tell a session "turn sign-in links on": it sets `SIGN_IN_HANDOFF = "true"` and deploys the Worker.
  5. On TestFlight 38 or later, signed in with Apple: Library › Build your own on the website. The sheet opens signed in. Then, in the sheet, sign in as another Google account and tap the link again: it asks before switching.


<a id="a36"></a>

- [ ] **A36. Free builds for anyone, on your Claude plan's API credits** (~5 min left; added 30 December). Built, and on
  from the moment it lands. What Anthropic allows, the limits and the privacy words are in [the plan](plans/ai-and-money/monthly-build-pool.md).
  - Done 30 December: the credits are claimed, in an organization with no payment method, so it can't be charged; the key from that organization's API keys
    page is stored as the Worker secret `CLAUDE_API_KEY`. Keep auto-reload off and buy no credits there.
  - **Your yes, 31 December,** by voice, passed on by the main chat, to going live with migration 0027 (two empty tables) and on for everyone: "Yes, it should,
    but it shouldn't be 30 from any one network. It should be like 10 from any one network." So one network gets at most $10 a month. The
    [privacy words](plans/ai-and-money/monthly-build-pool.md#what-visitors-read) and the limits were left to the session, which kept them as proposed.
  1. **After it lands:** build one tool signed out on practicelabmusic.com. Admin › Money › "Free builds for anyone" and the Console's usage should show the same cost.
  2. **On 6 January:** look in the Console that new credits came. If they come on another day, tell a session: it changes `POOL_RENEWS_DAY`.

<a id="a31"></a>

- [x] **A31. Give the raw-deploy deny rules their pnpm twins** (~2 min, free; added 17 December; **done 17 December**, `24f77b60`). The repo
  switched from npm to pnpm, and Claude sessions may not edit `.claude/settings.json`. In its `deny` list, next to
  `"Bash(npx wrangler deploy*)"`, `"Bash(npx wrangler pages deploy*)"` and `"Bash(npx firebase deploy*)"`, add:
  `"Bash(pnpm exec wrangler deploy*)"`, `"Bash(pnpm exec wrangler pages deploy*)"`, `"Bash(pnpm exec firebase deploy*)"`,
  `"Bash(pnpm wrangler deploy*)"`, `"Bash(pnpm wrangler pages deploy*)"`, `"Bash(pnpm firebase deploy*)"`,
  `"Bash(pnpm dlx wrangler*)"` and `"Bash(pnpm dlx firebase*)"`. Keep the `npx` ones (npx still works).
  `node scripts/deploy.mjs` is unaffected. Nothing else in the Cloudflare or Firebase dashboards runs npm: the
  sandbox is a Direct Upload Pages project and the Worker and Hosting deploy from `scripts/deploy.mjs`.

<a id="a3"></a>

- [x] **A30. Raise the free OpenRouter key's monthly limit above $30** (~2 min; added 16 December). **Done 29 December:** the key's limit is $35 a month and the $30 cap is live. Before: You chose a $30 a month free AI budget ([E3](#e3)), but the free key "MusicLab" stopped at $20 a month. OpenRouter › Keys › MusicLab: set the monthly limit to about $35 (it may email a code). Then give the orchestrator your OK for the $30 cap, which a session builds and deploys. Until both are done the cap stays $15. Since 19 December tool pictures use up to $4 more of that key ([tool pictures](features/tools/tool-pictures.md)), so $15 + $4 = $19 of its $20: raise the key's limit before the cap.
  - **20 December: step 1 done.** Bryan raised the MusicLab key's monthly limit on OpenRouter to $35, and gave his OK for the $30 cap ("Yes, I approve it"). **Built 25 December, in the landing of 29 December**: both caps are $30, December's and the monthly one that takes over on 1 January, so with $4 of pictures the most is $34 of the key's $35. **Live 29 December,** with the security work's Worker deploy ([rollback](rollback.md)).

- [ ] **A3. Download the two NJ documents** (Business Registration, Sales Tax Certificate of Authority) from the NJ portal (~10 min).
  - **Bryan handles this without the AI** (29 December 2026). Agents: leave it out of reminders, plans, status reports and health checks.
  - Deadline: before **1 January 2027**. They aren't mailed, and may not be retrievable later.
  - Source: notes/maintenance.md.

- [ ] **A4. Search Console** (~15 min).
  - Resubmit `sitemap.xml`. It now lists 66 page images.
  - URL Inspection → Request indexing for `/`, `/about`, `/guides` and a few practice pages (structured data now names each page's picture, live 8 Dec, app `61ed8590`).
  - Run the Rich Results Test on a practice page.
  - Use **Change of Address** from the old `web.app` property, if you haven't already.
  - Why: this speeds up thumbnails and the site icon (the globe you saw) after the 30 November domain move. Our side checks out (favicon, og:image, image sitemap, robots). Google's refresh usually takes 1–3 weeks. Reddit results take their picture from Reddit, not us.
  - If thumbnails still don't show 2–4 weeks after the recrawl: decide whether to put one visible picture back near the top of the homepage and About (you removed them 4–6 Dec). That's the strongest remaining signal.
  - Sources: [search-and-indexing.md](features/operations/search-and-indexing.md); memory note on the domain switch.

<a id="a5"></a>

- [ ] **A5. Google Ads: check before restarting the campaign** (~20 min). **Paused by Bryan on 10 December until the product is better.** **New landing page needed (19 December):** the ads open `/practice/metronome-with-silent-bars`, the Timing Trainer, which left the templates list. Before you restart them, point them at `/practice/online-metronome` (it has Go silent, the same drill). Account 541-016-8637, "Practice Lab Campaign", $50 for 5–30 Dec.
  - Is the ad approved and serving?
  - What networks, AI Max, bidding and conversion goals are actually serving? Compare them with the narrower proposal before deciding whether to change the running campaign. The $1.25 CPC in the pilot is an illustration, based on a $5 learning target and assumed 25% activation.
  - Is the backup payment method assigned?
  - Which Google Cloud payments profile does the account bill?
  - Delete the leftover Performance Max draft.
  - Why: otherwise the $50 can go to untracked traffic.
  - Source: [google-ads.md](features/operations/google-ads.md).

- [ ] **A6. Firestore 30-day deletion for live lessons** (~10 min): run the one `gcloud` TTL command in Google Cloud Shell.
  - Why: the privacy policy already promises 30-day deletion, but nothing enforces it yet.
  - Sources: [security/remaining.md](security/remaining.md), [live-lessons.md](features/app/live-lessons.md).


- [ ] **A10. GA4 key events** (~10 min, once the data appears). Property 566350845, on your second Google account.
  - ~~Star both as key events~~: done (`free_builds_used` 9 Dec, `begin_checkout` 12 Dec).
  - Left: in Google Ads, Goals › Conversions › New conversion › linked GA4 property › `begin_checkout`. The new setup only creates it as Primary (Secondary is greyed out), so open the action afterwards and switch it to **Secondary**.
  - Waits until you restart Ads (paused 12 Dec until the product is better). The daily check is paused; ask a session to resume it, or do the import yourself.
  - Source: memory note on the GA key events.


<a id="a25"></a>

- [ ] **A25. Four GA4 dimensions now; the build-quality tables later** (~5 min now; updated 17 December). With the Google Ads campaign paused for the foreseeable future (since 10 December), the visits after the fixes are mostly yours and a few organic ones, so a before/after table from GA4 would be too small to read. Until traffic returns, build quality is judged from the server numbers ([results](plans/ai-and-money/build-reliability.md#server-results-17-december-2026), read on 17 December with your "Yes, read-only") and the paid test in [A32](#a32).
  - Now: in GA4 (property 566350845) › Admin › Custom definitions, add event-scoped dimensions `path`, `step`, `stage`, `next`, so the `build_delivered` / `build_delivery_failed` events can be broken down once there is traffic. A session can't: it's a GA change.
  - Later, once ads restart or about 30 builds have been started by people other than you: the Admin → Growth by-day grid (8 December onward), the three GA4 Explore tables listed in [03-build-quality.md](investigations/03-build-quality.md#3-what-i-need-from-bryan-aggregates-only-nothing-here-has-been-read), and which timezone they use. A session turns them into the comparison with `scripts/bench/a25-compare.ts`.
  - Source: [Build reliability](plans/ai-and-money/build-reliability.md).

<a id="a32"></a>

- [x] **A32. Yes or no to a capped paid test of AI builds** (~2 min to decide; added 17 December). **Decided 20 December: no, skipped.** Bryan: skip all the AI comparisons; he has done many already and is happy with how builds work now. The free dry runs of the acceptance corpus are done. The next step builds the 8 test requests with real models (Opus and Sonnet) and grades them, so we learn how often a build does the musical job. Suggested: a pilot of 16 builds with a **$15 cap** (typical about $7), then maybe 48 builds with a $40 cap. Say "yes, pilot, $15 cap" (or another cap) to the orchestrator. Afterwards, about 45 minutes of blind listening to judge the 16 tools. [Proposal](plans/ai-and-money/build-reliability.md#proposal-a-capped-paid-run).

- [ ] **A33. Raise Modal's $20 spend limit only if separating often stops for the month** (~2 min; added 17 December,
  changed 21 December). Since 21 December separating is free with no credits: 2 songs a day signed out, 10 per
  account, at most 50 a day for everyone (about $30 a month at 2 cents a song, inside Modal's $30 monthly credit plus
  the $20 limit). When the limit is reached, separating stops for everyone until the next month. On modal.com, Usage &
  Billing (`/settings/usage`). [Log](log/songs-and-sound/2026-12-17-stems-paywall.md)

- [ ] **A13. Narrow the GitHub feedback token** (~10 min).
  - Make it issue-creation only, on this one repository.
  - Note its expiry date here, so it gets renewed before feedback quietly stops becoming issues.
  - Sources: [security/remaining.md](security/remaining.md), [13-integrated-services.md](code-architecture/13-integrated-services.md).


## B. Money and legal with fixed dates (short, but can't slip)

<a id="b1"></a>

- [ ] **B1. File the NJ ST-50 every quarter, including $0 quarters** (~30–60 min each). The totals are in Stripe Tax › Reports.
  - The first one is Q4 2026, due **20 January 2027**.
  - Add the liabilities to Gov2Go reminders.
  - Why: Stripe collects the tax but doesn't file it, and missed filings bring penalties.
  - Sources: notes/maintenance.md, [billing-and-plans.md](proposals/ai-and-money/billing-and-plans.md).
- [ ] **B2. Check a real invoice PDF and the refund path in Stripe** (~30 min): the tax-inclusive invoice wasn't checked in the sandbox.
  - Source: [billing-and-plans.md](proposals/ai-and-money/billing-and-plans.md).
- [ ] **B3. Live-lesson recording consent** (~1–2 h, possibly a lawyer). Today only a banner tells the other person about recording. Some places require everyone's consent, and Chrome's transcript sends audio to Google.
  - Decide whether the Terms or Privacy wording needs changing, or whether calls need an explicit consent step.
  - Source: [live-lessons.md](features/app/live-lessons.md).

## C. Test sittings: batch these (real phones, two devices, ears)

<a id="c1"></a><a id="c2"></a><a id="c3"></a><a id="c4"></a><a id="c5"></a><a id="c6"></a><a id="c11"></a><a id="c21"></a><a id="c22"></a><a id="c23"></a><a id="c24"></a><a id="c26"></a><a id="c27"></a><a id="c28"></a><a id="c29"></a><a id="c30"></a>**Every testing check (C1 to C6, C11, C21 to C24 and C26 to C30) is now in [Test later](test-later.md)**, in plain steps, with a 30-minute "Start here". Add new ones there, not here.

<a id="c8"></a>

- [ ] **C8. First-practice study sessions** (8 × 10–15 min plus optional follow-up). After [D9](#d9), recruit eight new adult musicians on their own phones. Four start on the homepage and four on Timing Trainer. Try Loop a Passage and Ear Trainer if time permits. Use the [study kit](investigations/01-05-study-kit.md) and ask willing participants about days 2–7. Share anonymous observations for the [adoption plan, step B4](plans/reaching-musicians/adoption-plan.md#b4).

## D. Short dashboard and setup work (15–60 minutes, medium impact)

- [ ] **D1. TURN relay** (~20–30 min): create a Cloudflare Realtime TURN key, then run `wrangler secret put TURN_KEY_ID` and `TURN_KEY_API_TOKEN` (neither is set). Then make one call through the relay.
  - Why: calls on networks that block direct connections fail today, and the paid relay can't be sold.
  - Sources: [live-lessons.md](features/app/live-lessons.md), [13-integrated-services.md](code-architecture/13-integrated-services.md).
- [ ] **D2. GA4 cleanup** (~20 min).
  - Register `exercise_slug` as a custom dimension.
  - Make `practice_activated` count once per session.
  - Reconcile the `exposure_preflight` QA sessions, and start the 7-day organic baseline report.
  - Remove the unrelated 2023 `lambda-prep` link.
  - Used by: [the adoption plan, step B3](plans/reaching-musicians/adoption-plan.md#b3).
    <a id="d3"></a>
- [ ] **D3. Search Console recheck, around 21 December** (~15 min).
  - Which page do brand searches land on now?
  - Check the Page indexing report.
  - Run a `site:practicelabmusic.com` search.
  - Source: handoff Log.
- [ ] **D4. Bing** (~15 min).
  - Recheck `/community` in URL Inspection.
  - Look at the Search Performance and AI Performance reports.
  - Check the IndexNow report. Deploys now ping IndexNow automatically.
  - Source: [search-and-indexing.md](features/operations/search-and-indexing.md).
- [ ] **D5. Compare the live config with the repo, once** (~1 h).
  - In the Firebase console: Firestore rules, TTL and App Check enforcement.
  - Also the Cloudflare, Stripe, OpenRouter and GitHub settings. They have never been opened for a check.
  - Sources: [security/audit-2026-12-01.md](security/audit-2026-12-01.md), [mobile-performance.md](archive/plans/website/mobile-performance-follow-up.md).
- [ ] **D6. Firestore quota** (~10 min to decide). The Admin page has shown "Quota exceeded" on the free Spark plan.
  - Decide whether to move to the pay-as-you-go Blaze plan with a budget alert.
  - Source: handoff Log.
- [ ] **D7. Add the canonical site link to the GitHub repo description and your social profiles** (~15 min).
  - Why: links from pages we own help people and Google tell us from other "Practice Labs".
- [ ] **D8. Ask the three "Fretboard Intervals" publishers** to make their tools distinct or merge them (~15 min). The duplicates hurt search.
  - Source: [search-and-indexing.md](features/operations/search-and-indexing.md).
<a id="d12"></a>

- [ ] **D12. Reconcile paid orders and delivered credits.** Choose a UTC window and use the [read-only plan](plans/ai-and-money/credit-reconciliation.md) to compare Stripe, D1 and GA4. Keep raw exports local. Share only aggregated counts and discrepancies. No purchase or refund is needed.

<a id="d9"></a>

- [ ] **D9. Practice-page exports for investigations 01 and 05** (~30 min; added 10 Dec). Aggregate only, customer details removed:
  - **Search Console**, last 28 days, for `/practice/metronome-with-silent-bars`, `/practice/loop-tiktok-instagram-video` and `/practice/interval-ear-training`: page × date × device clicks and impressions, then the queries for each page. In particular: do Instagram-loop searches land on the Loop a Passage page (its title doesn't say Instagram)?
  - **GA4**, same 28 days: sessions by landing page, date, source/medium and device, plus sessions with `practice_begin` and `practice_qualified` by exercise and entry where available. Report `practice_start` / `practice_activated` separately.
  - **Tracking live since 10 December.** Verify or register `exercise`, `entry` and `template_version` as event-scoped custom dimensions, and check each route sends one `practice_begin` and one `practice_qualified` in DebugView or Realtime (a tagged study or QA visit). Don't mark them key events yet.
  - Source: [investigation 05, measurement plan](investigations/05-practice-discovery.md#measurement-plan).


- [x] **D11. Trash the old iCloud copy of the repository** (added 16 December). **Done 16 December:** at Bryan's OK the orchestrator deleted `~/Documents/Music Tool (old, iCloud)` (Finder couldn't trash it: parts were cloud-only).

- [ ] **D13. Finish setting up the Windows PC for releases** (~15 min). [Steps and reasons](setup.md#releasing-from-windows)
  1. On the Mac, push `main`. The site runs commit `fd9f5aa6` (21 December, 21:53 UTC), which isn't on GitHub, so every deploy from the PC is refused until it is.
  2. On the PC, copy `.env` and `apps/web/.env.local` from `C:\MY-WEB-DEV\MusicLab` into `C:\Users\bryan\Developer\pl-release-main`.
  3. Open the copied `.env.local` yourself and check its Firebase project, API key and app ID (step 5 of the setup).
  4. Say yes or no to installing Playwright's WebKit and Firefox on the PC, and answer the Windows prompt when Git is updated.

## E. Decisions: one sitting each (5–30 minutes), product and risk

Quick yes/no calls a session can act on straight away. Sessions can bring these to you as a form.

<a id="e37"></a>

- [x] **E37. Translate the tools' guides? Decided 31 December: wait for search data.** They stay in English until Search Console
  shows which guides are found; then translate those first. The 19 guides are in English; in another language the page says so. All of
  them come to 1,487 pieces of text and about 27,200 words, so about 136,000 words over the five languages, and every later change to a tool's controls then means six texts. It needs a file per language that only the guide's
  own page loads, so no page gets heavier, and pre-rendered pages in each language. The buttons inside the tools are still English (E29.1), so
  their names would stay English in the text.

<a id="e36"></a>

- [ ] **E36. Pictures in feedback: one test message (3 minutes, once it is live).** The privacy page's words are **approved**
  and on the branch. Send yourself feedback with a picture and check that the email arrives. The page says picture emails are deleted once the
  feedback is dealt with, so delete each one then ([how it works](features/app/feedback-pictures.md#privacy-page)).

<a id="e35"></a>

- [ ] **E35. The 29 December research: what only you can do.** The other choices are **decided 29 December** ("Make
  all common sense decisions on my behalf"): [the list](proposals/README.md#researched-and-decided-29-december-2026).
  1. **By 12 January, 5 minutes:** in App Store Connect, answer Apple's two new age-rating questions (Shared
     Location, Dating and Relationships): No to both. [Details](proposals/ai-and-money/policies-minors-and-tax.md)
  2. **Before the 20 January return:** an hour with an accountant (PO7, estimated $150 to $400). Ask whether New Jersey taxes AI
     credits, and about any past sales outside the US.
  3. **Stripe Managed Payments** (PO3): read and accept its terms if you want to sell outside the US again. 3.5% extra a sale.
  4. **Analytics** (TR1, 10 minutes): visitors by language and country, last 28 days. Send a session the numbers.
  5. **Smart Disputes** (OP5, 2 minutes): turn on auto-respond in Stripe, after reading the win fee it shows.
  6. **Missing AI cost** (OP1): OK the free read-only count, in place of E6.
  7. **A street-address mailbox** (PO6) for email, when convenient.

<a id="e34"></a>

- [x] **E34. Image style test: pick a direction.** **Decided 28 December: B, the method-book engraving.**
  [What comes next](plans/product/image-style-test.md#the-full-template-set-in-style-b).

<a id="e32"></a>

- [ ] **E32. Choose which sheet music ideas to pursue.** Review the [Aria plan](plans/songs-and-scores/aria-sheet-music.md)
  one row at a time, starting with A01. Say yes or no to each idea. Record answers in the plan.
  The last phase asks only whether to investigate each idea.

<a id="e30"></a>

- [ ] **E30. Song Studio accuracy: two yes/no calls** (5 min; 18 December). The new [full-score benchmark](archive/plans/songs-and-scores/song-studio-3.md#the-benchmark-a-full-score-through-song-studio-and-back) scores a separated band song at 66 % and an unseparated one at 18 % (32 % after the Fix timing presses).
  1. ~~**Run the benchmark's four songs through the real separation service, once?**~~ **Decided 20 December: no.** Bryan has been testing the localhost version and says it is working really well, so this run is skipped. (It would have cost about six minutes of service time, a few cents against the $20 limit. Today's 66 % uses perfect parts, so it stays a ceiling.)
  2. **Decided 20 December: (b), measure it on the benchmarks only; Bryan decides on shipping after seeing the results.** Not started yet. **Try the Beat This! beat tracker?** It is the best open-source fix for the unseparated case (half or double tempo, wrong beats in a bar). MIT licence, 8 MB; its own README warns that some of its training recordings were copyrighted or under limited licences. (a) No. (b) Measure it on the benchmarks only, nothing shipped (recommended). (c) Measure, and ship it on the separation service if it wins.

<a id="e31"></a>

- [ ] **E31. Better note models for Song Studio: which, if any** (10 min; 19 December). Six models were run on your Mac against known answers ([report](proposals/tools/note-models.md)). Basic Pitch, the one in the browser today, was the weakest on almost everything. The gains are swaps of single parts on the Modal service you already have, about 1 to 3.5 cents more a song; nothing needs a rework. The catch is licences: the guitar and bass models say MIT but were trained on YouTube performances matched to commercial scores, and their authors say further use "may require express permission".
  1. **Decided 20 December: dropped.** MuScriptor, live for band songs since 20 December, already scores note F1 0.94 on the bass part (band bench), above this model's 74 %, so Bryan dropped it. (Earlier the same day he had chosen a localhost experiment, before hearing that.) **A bass model on the separated bass part** (notes right 32 % → 74 %, the biggest gain measured). (a) No. (b) Measure it on the full-score benchmark only (recommended). (c) Measure and ship if it wins.
  2. **Decided 20 December: a localhost experiment.** Used only when the musician answers "What's playing in this song?" with one guitar alone (today that goes the usual way, Basic Pitch: `templates/song-studio.html`, the band check); bands and MuScriptor untouched. Its own branch, apart from the ongoing Song Studio work; measured on the GuitarSet bench against Basic Pitch; Bryan tests it on localhost and it ships only if it works, and only after the authors answer about the licence. Not started yet. Licence email sent from Bryan's Gmail on 20 December to the two addresses on the GAPS paper (j.x.riley and s.e.dixon at qmul.ac.uk), saying the feature would be free (not behind the paywall); waiting for their reply. **A guitar model for a recording of one guitar** (on your take: 11 wrong-pitch notes against Basic Pitch's 34). Same three choices.
  3. ~~**A guitar part in Instruments.**~~ **Done 21 December: guitar and piano parts are live, from BS-RoFormer-SW in place of Demucs** (Bryan, after a side-by-side listen; [README](../services/stems/README.md)). Earlier: **Decided 20 December: you want guitar and piano parts** (Song Studio's Stems screen). Built on `claude/stems-view`: the service runs the six-part model (`htdemucs_6s`) and sends seven files, the old four (`other` is guitar + piano + the rest added, so transcription and older apps get what they know) and guitar, piano and the rest. Left for you: deploy and time it (the commands are in [song-studio.md](features/tools/song-studio.md#stems-live-17-december-2026), under "Six parts"), and say whether a session should measure the six-part model's vocals, bass and drums on the full-score benchmark against the four-part one's (the score is now written from the six-part model's parts). **Decided 20 December: skip that measurement.** Bryan: what's live works really well and he doubts the four-part model beats it.
  4. **Measured 30 December: the best transcriber for each separated part** (your idea of 29 December; [results](../tests/bench/specialists/README.md)). It beats what's live. The simplest version adds one model, Dettato, for the guitar, keys and tune: on four band scores 58 % of notes are written exactly right against 46 % today; on 11 real songs it did better on 9. It showed no gain on eight rendered songs. Its licence is Apache-2.0, but its authors say some of its training music has non-commercial terms. **Decided 30 December: (b), a localhost version**, built on `claude/dettato-notes` ([how to open it](../services/transcription/README.md#a-model-for-each-part-30-december-2026-never-deployed)). **Your later choice the same day:** Auto uses the best model for each part, and Song Studio's settings may choose another; built on the same branch, on your Mac only. **Your ear, 30 December, on the neo-soul track:** best so far is Dettato for the keys with Tsumugi for the bass and the drums (one song; the page plays notes, so it can't show Tsumugi's shifted bar lines). **Decided the same day:** Tsumugi is Auto's bass on your Mac; before a release its makers must say what music it learned from. **Found 31 December:** [its author has](https://github.com/anime-song/tsumugi/issues/1), and some of it is non-commercial. **Dettato's author said yes** (by LinkedIn, as Bryan told a session on 30 December): for free features only, with a credit and a link on the site. So notes from Dettato must stay free: no paywall, paid plan or credits without asking again. The author did not answer the questions about training music, so the stage that names instruments (trained partly on MUSDB18 and IRMAS, non-commercial) isn't used in the release (measured: nothing lost on a guitar or a voice). **Tsumugi, decided 30 December:** Bryan accepts the risk that its maker doesn't say what music it learned from, and uses it under its MIT licence, on the code and on the model page, without asking first. Ship its copyright and licence notice, and keep MuScriptor ready to take its parts back. **31 December: you said to prepare it for release.** Left for you, in the [release plan](plans/songs-and-scores/song-studio-transcription.md#release-a-model-for-each-part): (1) ~~with or without Tsumugi~~ **decided: with**, the full Auto mix, built and switched off; (2) ~~the timed run on Modal~~ **done**: a 5-minute song with every part was billed 7.2 cents, a 2-minute one 2.2, so about 200 songs a month in today's budget. **31 December: you said "Go on" at that cost.** (3) ~~whose drums~~ **MuScriptor's, by our tests** (it can be switched back); (4) ~~your yes~~ **your go-ahead, 31 December about noon**, the paid service included. Left for you: try it once it is live. No messages to the makers are needed. Other models worth a private try, 30 December: [report](investigations/instrument-transcription-models.md#what-the-mac-should-measure-next).

<a id="e27"></a>

- [x] **E27. Song Studio stems: make the Modal account, set its spend limit, add two secrets** (about 20 min; chosen
  16 December). **Done 17 December:** account `bryan-guner`, $20 spend limit, service live and tested, both Worker
  secrets set; separation works on the live site ([log](log/songs-and-sound/2026-12-17-e27-stems.md)). You chose the server route: Demucs on a pay-per-second GPU, the song uploaded then deleted. The host
  is [Modal](https://modal.com): a T4 GPU is $0.00015 a second (about half a cent a song) and the Starter plan lists
  $30 of free credit a month. Open point you accepted as a risk: the weights were trained on MUSDB18
  (non-commercial data) and their authors haven't said whether that limits them. The service
  (`services/stems/app.py`) has **never run**; the Worker's ticket route and the app's side (player, score with a
  drum part) are live and stay hidden until step 4 is done. A session has to be with you for step 4: it also adds
  the service's address to the site's CSP and deploys the app.
  1. Sign up at modal.com, then on Usage & Billing (`/settings/usage`) set a **spend limit** (suggested $20 a month).
  2. In a terminal: `pip install modal`, then `modal setup` (opens the browser to link the computer).
  3. Pick a long random secret (`openssl rand -hex 32`), then
     `modal secret create stems STEMS_SECRET=<it> STEMS_ORIGINS=https://practicelabmusic.com,capacitor://localhost,https://localhost`.
  4. `modal deploy services/stems/app.py` and tell the Song Studio session the address it prints. The session then
     tests it, and you run `npx wrangler secret put STEMS_URL` (that address plus `/separate`) and
     `npx wrangler secret put STEMS_SECRET` (the same secret) in `apps/worker`.
  - Limits you can change (Worker variables, since 21 December): 2 songs a day signed out
    (`STEMS_VISITOR_PER_DAY`), 10 per account (`STEMS_ACCOUNT_PER_DAY`) and 50 a day for everyone (`STEMS_ALL_DAILY`). Until the two Worker secrets exist the route answers "not set up" and
    nothing is spent.
  - [Findings](archive/plans/songs-and-scores/song-studio.md#findings-stems-16-december-2026),
    [design](archive/plans/songs-and-scores/song-studio.md#design-stems-on-a-server-17-december-2026-not-built).

<a id="e26"></a>

- [x] **E26. Path claims at edit time: two yeses and one choice.** **Obsolete since 19 December:** Bryan's simpler workflow dropped path claims altogether ([rules](rules.md)), so there is nothing left to decide. (5 min.) Today, Cursor and Codex sessions, and Claude sessions too until you say yes, only meet another session's claim when they commit, after both may have edited the same file. (1) Say yes to adding the Claude hook entries from the setup page (removed 25 December) to `.claude/settings.json`. (2) Say yes to a session building the same check for Cursor and Codex. (3) Say whether you want a phone alert when an edit is refused or a session needs you, and through which channel (ntfy's public server lets anyone who knows the topic name read it).
  - Source: [agent-coordination.md](archive/plans/code/agent-coordination.md), from the [16 December research](archive/research/08-agent-coordination.md).


<a id="e1"></a>

- [ ] **E1. Bug-hunt items still open (6 December):** **Decided 20 December:** fix the three that touch security or cost now (copied takes losing their restriction, App Check tokens not limited-use, no per-user rate limit on `/free/moderate`); takes keyed by device and the cut-off replies wait until later. **Built 25 December, in the landing of 29 December** ( the Worker needs D1 migration 0025, so its landing needs your OK: [steps](#e2-live)).
  - ~~takes copied from the community lose their restriction~~ (built; copies made earlier stay unrestricted);
  - takes are keyed by device, not account;
  - ~~App Check tokens aren't limited-use~~ (built);
  - planner and page help accept a cut-off reply;
  - ~~`/free/moderate` has no per-user rate limit~~ (built: 30 a day per account).
  - Source: [bug-hunt-2026-12-06.md](plans/code/bug-hunt-2026-12-06.md).
- [ ] **E2. Security product calls:**
  - a non-AI publish gate, and mandatory vs advisory moderation; **Decided 20 December: yes, if it is an easy change.** Do the small part (size limits and a valid tool file, checked where the publish is written; the AI check stays advisory and No AI still skips it). If the exact-version record turns out bigger than a small change, stop and bring it back to Bryan. **Built 28 December**, in the landing of 29 December: the app and the rules both refuse a tool that isn't a valid file or is too big. The exact-version record (publishing only the very version the check saw) isn't built: it needs the Worker to sign each result, so it is Bryan's call.
  - reviewing feedback before it becomes a public issue; **Decided 20 December: keep it as it is** (feedback posts at once; keys and private paths are already filtered, security reports go through the private form).
  - author names taken from profiles; **Decided 20 December: fix it** (names come from the profile, not the browser). **Built 28 December**, in the landing of 29 December.
  - separate admin roles, with a fresh sign-in for sensitive actions; **Decided 20 December: the fresh sign-in only** (before refunds, deleting someone's data and other sensitive admin actions). No separate roles: Bryan has no other managers planned and will add roles if that changes. **Built 28 December**, in the landing of 29 December: refunds, awards, admins, warnings, bans and take-downs need a sign-in from the last 10 minutes.
  - an account-deletion job that removes rooms, recaps, comments and likes; **Decided 20 December (Bryan, the rule):** a tool that only exists in the account is deleted with it. A tool the person published to Community stays in Community, and copies or remixes other people added to their own accounts stay theirs. Comments stay, shown as "deleted user"; likes, live-lesson recaps and live rooms are deleted. Update the privacy policy to say so, and build the deletion job (sign in again first, retries) to match. **Built 28 December**, in the landing of 29 December; nothing in the app adds likes, so the rules now refuse them instead.
  - session-only OpenRouter keys; **Decided 20 December: keep as it is** (keys stay encrypted in the browser between visits); enforcing the CSP is the protection.
  - when to **enforce the CSP** (someone watches the live console first). **Decided 20 December: enforce it.** First check the signed-in pages in report-only (sign-in, building, Song Studio, checkout), then deploy with a docs/rollback.md row ready and watch the live console. **Ready 28 December** on its own branch, `claude/csp-enforce-419cf4`, waiting for your check of the signed-in pages ([steps](#e2-live)).
  - Sources: [security/remaining.md](security/remaining.md), archive/records/roadmap.md.

  <a id="e2-live"></a>**Putting the 28 December security work live** (branch `claude/security-accounts-mac-419cf4`, with E1 and A30;
  about 20 minutes of yours):
  1. ~~Say yes to landing it with D1 migration 0025.~~ **Done 29 December** ("Yes, land it"). The new indexes take a
     few minutes to build; until then deleting an account says it isn't finished and to try again.
  2. ~~Say yes to redeploying the stems service on Modal.~~ **Done 29 December**, v9 is live. Left: separate
     one short song (about 30 seconds) in Song Studio.
  3. ~~In Stripe: Developers → Webhooks → the Practice Lab endpoint → add the event `refund.failed`.~~ **Done 29 December.**
  4. ~~Sign in to the Admin page and change something small.~~ **Done 29 December:** it asked for the sign-in, and
     changed nothing when the window was closed.
  5. **Then the site's security policy** (`claude/csp-enforce-419cf4`): in Chrome with the console open (View → Developer →
     JavaScript Console), sign in, build a tool, separate a song in Song Studio and open the credits checkout. No
     line may say "[Report Only]" for practicelabmusic.com; send any that does to a session. If it is clean, say yes.
     A session lands it (`app`) and you watch the console once more.
     **Checked 29 December** in Chrome, signed in: a build, a separated song and the Admin page gave no report. Checkout
     (a real $5 purchase) gave one, Google's purchase hit, now allowed on the branch. Not covered: a full sign-in, and
     the notes service. **Your yes, 29 December** (by voice): it goes live by itself, after the song splitting and
     the retries. Left: once it is live, sign out and in again, and write down one song in Song Studio.
- [ ] **E4. More ad spend.** **Waits (Bryan, 17 December):** ads and outreach wait until the app is greatly improved, so nothing to decide now. The $150 Google Search pilot (plus a $150 reserve) is unfunded, and Reddit Ads is linked but has no approved spend. The current budget is about $50 to 5 January.
  - Recommended 30 December: no ([why](plans/reaching-musicians/adoption-plan.md#decisions-only-you-can-make)). The old pilot is [archived](archive/plans/reaching-musicians/exposure-plan.md#google-search-pilot).
- [x] **E5. Approve the paid benchmark** of the new models (`npm run bench`), and how much it may spend. **Decided 20 December: no, skipped** (with A32: no more AI comparisons).
  - Source: [former queue](archive/records/handoff-snapshot-2026-12-10.md#open-tasks), task 5.
- [ ] **E6. One paid build with Worker logs** **Decided 29 December: replaced by a free count and a code fix ([OP1](proposals/operations/operations-open-questions.md)); don't run it.** Before: (about $1), to find out why OpenRouter reports no cost for some paid calls. Those calls are now charged nothing. **Decided 20 December: yes** (one build, about $1, on the paid key). Queued; not started.
  - Source: [build-reliability.md](plans/ai-and-money/build-reliability.md).
- [ ] **E7. Feature flags.** **Page help, decided 16 December:** a staff-only trial first, once the approved sentence (A7) is in the privacy policy; then Bryan says whether to open it to everyone. `profiles` is still open.
  - Turn page help on once A7 is done and a staff trial has been run.
  - Turn `profiles` on once the author-name fix and an end-to-end trial are done.
    **Not now (Bryan, 31 December): planned for later.** Two things come first, before the flag goes on: the privacy
    policy says that anyone can read profiles, posts and comments, and people can report posts, comments and reviews
    the way they can report a tool.
  - ~~Decide whether to keep `audio` hidden.~~ **Decided 20 December: retire "Your audio"** (`/audio`, flag `audio`); Song Studio and My files replace it. **Done on branch `claude/retire-audio-mac-f0644d` (28 December), not landed yet** ([what was kept](archive/retired-pages/README.md)). After landing, an `audio` value left in the live flags document does nothing.
  - Sources: [page-help-chat.md](plans/product/page-help-chat.md), [community-and-social.md](proposals/practice-and-lessons/community-and-social.md).
- [ ] **E12. iPhone review proposals not built yet:** **Going through them one by one with Bryan, 20 December:**
  - "Recently opened" strip in Templates: **yes**. Community cards two across on phones: **yes**. Workshop on phones with the tool first (the prompt below or in a bottom sheet): **yes**.
  - Bryan also wants the **build panel** (the request and plan while a tool is built) open while building, then folded away automatically once the tool is ready, with a way to open it again: **yes**. (This came from a mix-up: the review's "planner" item is the Calendar's practice planner, asked separately.)
  - Rhythm Reading's timing chart ("Your timing"): **the most recent take stays open; earlier takes are folded**, each openable.
  - The Calendar's practice planner on phones: **no, leave it open** (not foldable).
  - Answer buttons only after Start (interval and chord ear): **no.** Bryan: the tool shouldn't change height mid-use; it fits on one phone screen and its size shouldn't jump around.
  - A larger staff on touch screens for "Key Signatures: Read and Write" (`lab-staff-input`, always that size, so nothing jumps): **yes**.
  - Slider fill on phones (Safari and Chrome: the track coloured up to the handle, as on a computer): **yes**.
  - Clearer disabled buttons (more visible, still clearly greyed out): **yes**.
  - **Timing feedback, a new rule from Bryan (20 December), for Rhythm Reading and every similar tool that scores early or late:** when a note is close to the target, give positive feedback ("You got it"), with a green circle around the line they were meant to hit and no milliseconds figure. Show "N ms late/early" only when the note is considerably off. Suggested threshold: the tool's existing "good" window (30 ms at Moderate, set by How strict); a session lists the tools it touches.
  - **Built 29 December** on `claude/phone-interface-nine-items-bf4833`: everything above marked yes, and the timing rule. Try it with [C32](test-later.md#c32) once it's live.
  - Also the Apple report's "six larger bets". **Parked 20 December** (all six, "later"): bring them back when choosing what to build next ([F12](#f12)).
  - Sources: [iphone-review.md](archive/plans/phone-apps/iphone-review.md), [former queue](archive/records/handoff-snapshot-2026-12-10.md#open-tasks), task 11.
- [x] **E14. Admin panel leftovers:** **Decided 29 December: closed ([OP4](proposals/operations/operations-open-questions.md)).** Before: **Still open (20 December).** Suggested to Bryan, not yet answered: yes to 9 (one admin list, with E18), 10 (daily alert emails) and 14 (Stripe disputes on Home); later for 7, 11, 12 and 13; the panel never starts a refund itself.
  - ranked ideas 7 and 9–14;
  - whether the panel may ever start a refund itself (the default is no);
  - a GA4 Data API credential (deferred).
  - Source: [admin-panel.md](proposals/operations/admin-panel.md).


- [ ] **E18. Take your email out of the code** (security audit, 9 December). **Decided 20 December: yes. Built 28 December**
  on its own branch, `claude/owner-email-419cf4`. **It must not go live before step 1, or you lose admin access.**
  1. Firebase console → the live project → Firestore → `admin` → `config` → field `adminEmails` (an array; add the field
     if it isn't there) → add the Google address you sign in to Admin with, in lower case. Leave the others as they
     are. (The Admin page can't do this today: it says you are already an admin.)
  2. Open Admin → Admins on the live site: your address should now be listed twice, once as Owner and once as Admin.
  3. Tell a session it's done. It lands the branch (`rules,app`), and you check that Admin still opens.
  - Undo: roll back the rules (`docs/rollback.md`); your address in the list does no harm.
  - Your address stays in the public repository's history; removing it there would mean rewriting history.
  - Source: [audit finding 6](security/audit-2026-12-09.md#6-low-for-bryan-the-owners-email-address-is-in-the-code).
- [x] **E29. Translating inside the tools and the pictures: five questions (10 minutes).** **Decided 29 December: answered in [the proposal](proposals/tools/translating-the-tools.md).** Before: The website's pages
  are in five languages; what's still English is the tools themselves and their pictures
  ([plan](plans/product/i18n.md#second-pass-what-is-still-english-inventory-17-december), groups 7 and 8).
  - **20 December: left open** (Bryan). He asked whether machine translation (Google Translate, DeepL or an AI model) could do the words rather than translating by hand: yes, most of the several days is the plumbing (the tool told the language, its words pulled out of the 26 templates); music terms want a check by a speaker.
  1. **Inside the tools (group 7):** translate the tools' own buttons and settings (about 285 settings, plus
     the SDK's built-in controls)? It means the app tells each tool the language (an optional field, so the
     iPhone builds 29, 37 and 38 keep working), then a pass over all 26 templates. Several days of work; yes, no
     or later?
  2. **Tools the AI builds:** should newly built tools come out in the musician's language? That is a prompt
     change in the Worker and the generator, and the AI's words can't be checked by hand like ours.
  3. **Until then, button names in instructions stay English** ("press «Start»"), so they match what the tool
     shows. Keep that, or translate them now even though the tool still says Start?
  4. **Pictures (group 8):** the card and practice-page pictures are screenshots of the English tools.
     Re-shoot them per language (26 × 5 pictures, a script can do it once group 7 is done), or keep English
     pictures?
  5. **The developer guide** stays English (its title and summary are translated). OK?


- [ ] **E33. Bug hunt of 25 December: three small decisions (5 minutes).** [Report](plans/code/bug-hunt-2026-12-25.md)
  1. **Groove Pads inside a routine** no longer saves edits to the routine's groove, so the routine can't overwrite your own pattern. The tool's text still says "your pattern saves itself". Keep it this way (and reword), or save a routine's groove edits somewhere of their own?
  2. **A change to a tool's `.html` template** deploys the website only. Should it deploy the Worker too?
  3. **English-only text** on the live lesson, help, planner and workshop pages: meant, or should it go into the five languages?

## F. Bigger pieces (hours to days): high impact, more effort

- [ ] **F1. Ask teachers to try one exercise.** Start with one you know: [step B2](plans/reaching-musicians/adoption-plan.md#b2), text ready. The three drum
  educators found in December come after that; their notes are [archived](archive/plans/reaching-musicians/exposure-plan.md#ready-to-share).
- [ ] **F2. Reply to comments on the three Reddit posts** of 6 December ([links](plans/reaching-musicians/adoption-plan.md#what-has-been-posted)) and note device feedback.
  <a id="f3"></a>
- [ ] **F3. OSMD "Built with" showcase pull request** (~20 min): the fork is ready. Upload the screenshot and logo, then open the upstream pull request.
  - Source: [tester-outreach.md](archive/plans/reaching-musicians/tester-outreach.md), item 141 (archived).
- [ ] **F4. Pricing: Pro (~$6/month) and Teacher (~$15/month)** **Decided 29 December: no Pro; Teacher by hand first, when outreach reopens ([proposal](proposals/ai-and-money/pro-and-teacher-pricing.md)).** Before: (1–2 h to decide, then 30 min in Stripe).
  - Decide what each includes, whether to offer a trial, and student-pays.
  - Then a **10–20 teacher pilot**, which is your best first paying customer.
  - Sources: [competition-and-monetization.md](plans/reaching-musicians/competition-and-monetization.md), [billing-and-plans.md](proposals/ai-and-money/billing-and-plans.md).
- [ ] **F5. Policies before the Teacher plan and international sales** (hours, possibly a lawyer):
  - minors and student accounts (only parents or teachers pay; data rules);
  - VAT and international tax from the first non-US sale;
  - later, FERPA and COPPA if schools ask;
  - CAN-SPAM (a postal address and opt-out) before any marketing email;
  - FTC disclosure of any paid creator endorsements.
  - Sources: [billing-and-plans.md](proposals/ai-and-money/billing-and-plans.md), [exposure-research.md](archive/research/exposure-research.md).
    <a id="f6"></a>
- [ ] **F6. Mobile app track** **Decided 29 December: Android not yet; look again on 1 March 2027 ([proposal](proposals/website-and-phone/android-launch.md)). Play refuses PO boxes.** Before:, only if you're going ahead. Decided so far: Capacitor, Library/Community/Templates only, no AI builder, individual developer accounts.
  - Accounts and tools:
    - ~~Sign in to Xcode with your Apple ID.~~ Done 8 December: Xcode sees the paid individual team.
    - ~~Create the App Store Connect record.~~ Done: builds are on TestFlight.
    - Open a Google Play Console account ($25 plus an identity check).
    - Recruit 12–20 Android testers for the 14-day closed test. This is the longest wait in the plan.
    - ~~Register your iPhone for development.~~ Done 8 December: Developer Mode on, the app installs on it.
    - ~~Install Android Studio.~~ Verified on this Mac on 17 December. Try the guest build on a real Android phone with wired and Bluetooth headphones and a MIDI keyboard. Check the tuner, camera, playback after a call, and saving and sharing a long take.
  - Decisions: the open Capacitor questions #3, #5–#13 ([capacitor-app.md](plans/phone-apps/capacitor-app.md) decisions table). The **bundle ID is permanent**.
  - Name: check "Practice Lab Music" is available as an App Store name and as a trademark.
  - Before **1 Feb 2027**: declare Play trader status.
  - Before **1 Mar 2027**: get a non-home address (P.O. box or virtual).
  - Console setup:
    - Firebase iOS and Android apps, App Attest, Play Integrity and SHA-256 keys;
    - the API key's restrictions, and Formspree's allowed domains;
    - ~~Sign in with Apple Services ID and App ID~~ (done 9 December); the key is [A17](#a17).
    - ~~Native sign-in in the iOS app~~ (done 9 December: Apple and Google, offered at first launch; Bryan tested it on his iPhone). Device testing and submission are tracked in [A24](#a24).
  - Signing: an App Store Connect API key, a fastlane match passphrase, and the Android keystore with an offline backup.
  - Later:
    - the Phase 1 spike on real phones (days);
    - Apple's free-apps agreement;
    - Terms and Privacy changes, store listings, privacy labels and Data safety;
    - age ratings, a demo account, screenshots, TestFlight and Play closed test reviews, and launch posts.
  - Sources: [capacitor-app.md](plans/phone-apps/capacitor-app.md), [mobile-app.md](archive/plans/phone-apps/mobile-app.md).
- [ ] **F7. Clips and articles.** Not now: the [adoption plan](plans/reaching-musicians/adoption-plan.md) puts teachers and a few communities first. The December ideas
  (two short clips, a DEV article, a Medium lesson) are [archived](archive/plans/reaching-musicians/tester-outreach.md#copy-ready-starts).
- [ ] **F8. Ask forum staff, then post one exercise:** [steps B5 to B7](plans/reaching-musicians/adoption-plan.md#b5), texts ready.
- [x] **F9. The 150-destination checklist.** Dropped 30 December for the ten steps of [Part B](plans/reaching-musicians/adoption-plan.md#part-b-steps-that-need-bryan). AlternativeTo is B8,
  Show HN B9. The full list is [archived](archive/plans/reaching-musicians/tester-outreach.md).
- [ ] **F10. Usability tests:** watch 5–8 people try a first visit, then three a month.
  - Paid tester services (BetaList, Maze, UserTesting and others) are a spend decision.
  - Sources: [ux-and-accessibility.md](proposals/website-and-phone/ux-and-accessibility.md), and [step B4](plans/reaching-musicians/adoption-plan.md#b4), which comes first.
- [x] **F11. Home page simplification:** **Done 17 December** (the practice-first home page, live after Bryan's OK, [log](log/website/2026-12-17-u4-home.md)). Was: approve the new order and the removals, then sign off. The one job was decided 11 December ([E22](#e22)): start practicing now, with the build box second.
  - Source: [home-page-simplification.md](archive/plans/tools-and-templates/home-page-simplification.md).
- [ ] <a id="f12"></a>**F12. Pick what to build next** from the ranked proposals list, and approve starting the routine editor and lesson-context plan.
  - Sources: [proposals/README.md](proposals/README.md), [routine-editor-and-lesson-context.md](plans/product/routine-editor-and-lesson-context.md).
- [ ] **F13. Dev environment:** a second Firebase project, Stripe test mode, a $5 OpenRouter dev key, and the dev host and privacy choice.
  - Why: tests would stop touching real money and real users.
  - Source: [dev-environment.md](plans/code/dev-environment.md).
- [ ] **F14. Credit economics, later:** grow the free pool with revenue, and pay OpenRouter from the Stripe balance (a Stripe Issuing card).
  - Source: [credits.md](features/app/credits.md).
    <a id="f15"></a>
- [ ] **F15. The circle of five** (asking them, then ~15 min a week for three weeks; added 11 December; you chose five in [E22](#e22)). Five players and teachers you know use Practice Lab for their real practice. One short check-in a week; sessions fix what they report within days. Start asking while the trust work runs, so they arrive when the finish work lands. It is the plan's proof step and the only part no session can do.
  - Source: [professional-tool.md](plans/product/professional-tool.md#phase-6-proof-then-reach).

## G. Recurring (put these on a calendar)

- [ ] **G1. Google Ads, paused 10 December.** Resume the daily check only if Bryan restarts the campaign. Cost against the $50, search terms, network and device, and outcomes. Near the end, reconcile the final bill.
- [ ] **G2. Weekly, about 15 min: money.** Stripe payments, webhook deliveries, `refund_requests` and `credit_shortfalls`.
- [ ] **G3. Weekly, about 15 min: search.** Search Console impressions and queries, Bing Search and AI Performance, and the weekly scorecard (Ads, GA4, Stripe, admin counters).
- [ ] **G4. Every few weeks, about 15 min: ask Google AI mode, ChatGPT and Perplexity** about "practice lab music" plus a feature, and keep a dated log.
- [ ] **G5. Monthly, about 5 min: OpenRouter.** The paid key's total and expiry, and the free key's $35/month limit staying above the $30 cap plus $4 of pictures.
- [ ] **G6. Quarterly: NJ ST-50** ([B1](#b1)).
- [ ] **G7. As alerts arrive**:
  - refund requests: refund in Stripe, then Admin › Money › Mark refunded;
  - **card disputes**: answer in Stripe before each deadline;
  - credit shortfalls: write off or adjust;
  - feedback rewards: Award or Not used;
  - community reports: Admin › Moderation, within 24 hours (also an App Store rule if the app ships).
- [ ] **G8. Daily while posts are live, about 15 min:** reply to comments on Reddit and forums, and update the posting log.
      <a id="g9"></a>
- [ ] **G9. 31 Dec, 2 min:** glance that the free AI cap moved from the launch counter to $30/month.
- [ ] **G10. As sales grow:** register with Stripe Tax in new jurisdictions when you cross their thresholds.

## Release authority and approvals

- Bryan authorized deploying reviewed, checked work from `main` on 9 December. A GitHub push, live data change, payment, refund or spend still needs his approval each time.
- **Secrets**: you paste every secret (`wrangler secret put`) and sign in to Firebase and Wrangler yourself. Sessions copy the ignored configuration files into new worktrees without opening them, as described in [rules](rules.md).
- **Deleting** a branch, worktree or stash.
- **Granting access**: add staff with the `STAFF_UIDS` secret and admins by email on the admin page, and give Bing access to any new maintainer.
- **Rollbacks** through the Cloudflare or Firebase dashboards, if a session can't do one.
- Sources: [rules.md](rules.md), [setup.md](setup.md), [rollback.md](rollback.md).

---

## Already done, but the docs may still say otherwise

The original setup instructions and decisions are in [completed owner tasks](archive/completed-owner-tasks-2026-12-10.md).

- **Admin click-through after the refactor (11 Dec):** Home, People, Money, Messages, Growth, System and Docs on the live site. Bryan: "Admin clickthrough is done and good."
- **Intonation Drone instruments heard (11 Dec):** the real cello, double bass and clarinet recordings. Bryan: "This is working properly."
- <a id="a1"></a>**A1.** Admin alert delivery enabled.
- <a id="a8"></a>**A8.** OpenRouter balance reporting configured.
- <a id="a15"></a>**A15.** December worktree cleanup completed.
- <a id="a16"></a>**A16.** Welcome email delivery verified.
- <a id="a17"></a>**A17.** Apple provider key entered in Firebase.
- <a id="a18"></a>**A18.** Google consent branding published.
- <a id="a20"></a>**A20.** App Store copy, display name and live-lesson scope decided.
- <a id="a21"></a>**A21.** Welcome email sender registered for Apple relay.
- <a id="a22"></a>**A22.** Universal links configured.
- <a id="e17"></a>**E17.** Daily cap on uncharged paid runs chosen.
- <a id="e19"></a>**E19.** Paid prompt pilot completed. Hosted per-call records have a 90-day retention window.

Archived 16 December ([full text](archive/completed-owner-tasks-2026-12-16.md)):

- <a id="a28"></a>**A28.** Give Apple your EU trader status. [Details](archive/completed-owner-tasks-2026-12-16.md#a28)
- <a id="a27"></a>**A27.** Sign Xcode back in to App Store Connect. [Details](archive/completed-owner-tasks-2026-12-16.md#a27)
- <a id="a26"></a>**A26.** Get the AI build tests ready to run. [Details](archive/completed-owner-tasks-2026-12-16.md#a26)
- <a id="a24"></a>**A24.** Submit the iPhone app for App Review. [Details](archive/completed-owner-tasks-2026-12-16.md#a24)
- <a id="a23"></a>**A23.** Turn on 2-Step Verification for the Google account that owns Google Ads and Firebase. [Details](archive/completed-owner-tasks-2026-12-16.md#a23)
- <a id="a19"></a>**A19.** Delete the Hugging Face Read token. [Details](archive/completed-owner-tasks-2026-12-16.md#a19)
- <a id="a2"></a>**A2.** Check the paid OpenRouter key's headroom. [Details](archive/completed-owner-tasks-2026-12-16.md#a2)
- <a id="a7"></a>**A7.** Approve the page-help privacy sentence. [Details](archive/completed-owner-tasks-2026-12-16.md#a7)
- <a id="a9"></a>**A9.** `PRACTICE_CODE_SECRET`. [Details](archive/completed-owner-tasks-2026-12-16.md#a9)
- <a id="a11"></a>**A11.** Say when and where the build-reliability check may read D1. [Details](archive/completed-owner-tasks-2026-12-16.md#a11)
- <a id="a12"></a>**A12.** Give four tools their picture. [Details](archive/completed-owner-tasks-2026-12-16.md#a12)
- <a id="a14"></a>**A14.** Close GitHub issue #12. [Details](archive/completed-owner-tasks-2026-12-16.md#a14)
- <a id="c25"></a>**C25.** Looper count-in and the phone's microphone with headphones. [Details](archive/completed-owner-tasks-2026-12-16.md#c25)
- <a id="c20"></a>**C20.** TestFlight 1.0.2 on your iPhone. [Details](archive/completed-owner-tasks-2026-12-16.md#c20)
- <a id="c9"></a>**C9.** Blind-rate the AI build tests. [Details](archive/completed-owner-tasks-2026-12-16.md#c9)
- <a id="c19"></a>**C19.** Timing with AirPods on your iPhone, about 5 minutes. [Details](archive/completed-owner-tasks-2026-12-16.md#c19)
- <a id="c18"></a>**C18.** Sound with the silent switch on, in the app, about 5 minutes. [Details](archive/completed-owner-tasks-2026-12-16.md#c18)
- <a id="c16"></a>**C16.** The app on an iPad, about 5 minutes, only if you have one. [Details](archive/completed-owner-tasks-2026-12-16.md#c16)
- <a id="c17"></a>**C17.** Sound with the screen locked, about 10 minutes. [Details](archive/completed-owner-tasks-2026-12-16.md#c17)
- <a id="c15"></a>**C15.** Home-screen shortcuts in the app, about 2 minutes. [Details](archive/completed-owner-tasks-2026-12-16.md#c15)
- <a id="c14"></a>**C14.** Dark launch, sideways and taps in the app, about 5 minutes. [Details](archive/completed-owner-tasks-2026-12-16.md#c14)
- <a id="c13"></a>**C13.** The app at your text size, about 5 minutes. [Details](archive/completed-owner-tasks-2026-12-16.md#c13)
- <a id="c12"></a>**C12.** Calls, Siri, alarms and headphones in the app, about 10 minutes. [Details](archive/completed-owner-tasks-2026-12-16.md#c12)
- <a id="c10"></a>**C10.** Sound review, 30–45 minutes, on headphones. [Details](archive/completed-owner-tasks-2026-12-16.md#c10)
- <a id="c7"></a>**C7.** iPhone app after the plugin fix. [Details](archive/completed-owner-tasks-2026-12-16.md#c7)
- <a id="d10"></a>**D10.** Move the repository out of iCloud. [Details](archive/completed-owner-tasks-2026-12-16.md#d10)
- <a id="e28"></a>**E28.** Intuitive app: five decisions. Yes to all five, 17 Dec ([decisions](archive/plans/tools-and-templates/intuitive-app.md#decisions-for-bryan)).
- <a id="e25"></a>**E25.** Bug hunt of 15 December: twelve decisions. [Details](archive/completed-owner-tasks-2026-12-16.md#e25) Built and live 16 Dec ([log](log/website/2026-12-16-bug-hunt-e25.md)).
- <a id="e24"></a>**E24.** Professional phone app plan: four decisions. [Details](archive/completed-owner-tasks-2026-12-16.md#e24)
- <a id="e23"></a>**E23.** Privacy wording for the two counters (return and errors). [Details](archive/completed-owner-tasks-2026-12-16.md#e23)
- <a id="e22"></a>**E22.** Professional tool plan: nine decisions. [Details](archive/completed-owner-tasks-2026-12-16.md#e22)
- <a id="e21"></a>**E21.** Free builds: Opus at high or medium effort? [Details](archive/completed-owner-tasks-2026-12-16.md#e21)
- <a id="e3"></a>**E3.** Free AI budget. [Details](archive/completed-owner-tasks-2026-12-16.md#e3)
- <a id="e8"></a>**E8.** Feedback rewards. [Details](archive/completed-owner-tasks-2026-12-16.md#e8)
- <a id="e9"></a>**E9.** Score Player. [Details](archive/completed-owner-tasks-2026-12-16.md#e9)
- <a id="e10"></a>**E10.** Find the chords (was Song Chord Map). [Details](archive/completed-owner-tasks-2026-12-16.md#e10)
- <a id="e11"></a>**E11.** "Name it" twice in Fretboard Shapes. [Details](archive/completed-owner-tasks-2026-12-16.md#e11)
- <a id="e13"></a>**E13.** zod to zod/mini. [Details](archive/completed-owner-tasks-2026-12-16.md#e13)
- <a id="e15"></a>**E15.** Hosting rules. [Details](archive/completed-owner-tasks-2026-12-16.md#e15)
- <a id="e16"></a>**E16.** Open Music Theory proposal (Cursor). [Details](archive/completed-owner-tasks-2026-12-16.md#e16)
- <a id="e20"></a>**E20.** Decide the 10 December improvement round's findings A–U. [Details](archive/completed-owner-tasks-2026-12-16.md#e20)

Earlier completions:

- **Merged and live:**
  - the refund fix, build reliability, the paid hold ($2, retry within the hold, known cost only, visitor fixes not counted);
  - bug hunt 5, admin-decisions, purchase-conversion, community SEO;
  - reported tools leave search, search thumbnails, live lessons and the pop-out, and the six UX decisions (7 Dec).
- **Decided:**
  - bug hunt S (YouTube links: accept them) and Y ("-" after a rest extends the rest);
  - server rendering (not now);
  - AI crawlers allowed, an author name in structured data, and the 3-rating minimum.
- **Accounts:**
  - Google Search Console verified and the sitemap submitted (4 Dec);
  - Bing verified with its sitemap imported (5 Dec);
  - the Ads billing blocker cleared;
  - you already have the Apple Developer account.
- **Stripe live:** NJ registration, Stripe Tax, App Check, live keys and webhook, and a real $5 purchase and refund.
- **Java (openjdk@21) is installed**, so the rules and live-lesson emulator tests run without you.
- **"No sound" on your iPhone** was Bluetooth headphones, not a bug.
- **Competitor-research templates, UI polish and status visibility:** live 7 Dec (app `ef6c90ac`).
