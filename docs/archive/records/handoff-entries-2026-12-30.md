### 29 December 2026 — Google Drive for everyone on the website (Claude Opus, side session)

Branch `claude/drive-for-everyone`, parts **worker,app**, on top of `claude/folder-while-connected` (`aaeabd6f`). Bryan's word, on the call after the
try worked.

- **What changed:** `CLOUD_SYNC_EVERYONE` is `"true"`, and the browser switch `filesSync` is gone, from the admin page too. Every signed-in account on the
  website can connect Drive, and is offered it once after signing in with Google. The phone apps load none of it, nor does a signed-out visitor.
- **The privacy page** has the words Bryan accepted on 29 December, dated 30 December. Change the date if it lands on another day.
- **Switching off:** empty `CLOUD_SYNC`, part worker alone. No file goes; [what people then see](../../rollback.md#how-to-roll-back). A page that is
  open notices too, instead of showing an error.
- **Not tested yet:** `tests/e2e/library/my-files-drive.spec.ts` in a browser. Not tried with the real Drive: a rename there, and a second browser.

**Next step:** run that spec on the Mac, then land. Then "Open in" a file's own tool, and the offer of Drive when a tool saves a file.

### 29 December 2026 — A folder can be picked while Google Drive is connected (Claude Opus, side session)

Branch `claude/folder-while-connected`, part app, on top of `claude/ask-before-second-account` (`407fb0fb`). Bryan asked for it in the try.

- **What changed:** "Use a folder on this computer" is on the Drive bar, connected or not, and names the folder this account used before. The Drive card
  names it too; before, that reminder was hidden there.
- **One file stays one:** a file in the browser and in the picked folder became "name (2)" and went up twice. Now the folder's copy stays, and
  Drive's file moves to where the folder keeps it.
- **Waiting for Drive's list:** after signing in, the place of the files shows "Opening your files…" until the list is in, or the first try has
  ended. The list now shows before the files are downloaded, not after.
- **Not tested yet:** the new browser test in `tests/e2e/library/my-files-drive.spec.ts` hasn't run anywhere.

**Next step:** it lands with `claude/drive-for-everyone`, above.

### 29 December 2026 — A second Google account gets no files without a yes (Claude Opus, side session)

Branch `claude/ask-before-second-account`, part app, on top of `claude/offer-to-remove-leftovers`. Bryan's choice ("Yes, ask first").

- **What changed:** when someone connects another Google account, files of the first stay apart in the browser. My files says how many, with
  "Add them here"; only that copies them to the new Drive ([how](../../plans/my-files-sync.md#steps)).
- **A folder that can't be read:** an earlier account is forgotten only when its folder is surely empty, and never stops today's Drive from
  opening. Deleting the account waits instead, because files could be lost.
- **The settings count:** `scripts/release/worker-settings.mjs` now has the 17 secrets that are live, by the names Bryan listed. The two for the live lessons'
  relay aren't set ([D1](../../human-tasks.md)); they are counted as still to come. The total stays 52.

**Next step:** land it after the leftovers branch. The Dropbox branch merges both; `EarlierFilesNotice` takes the service's name.

### 29 December 2026 — Signing out offers to remove the files that stay (Claude Opus, side session)

Branch `claude/offer-to-remove-leftovers`, part app. Bryan's choice for My files with Google Drive on a shared computer; Drive is still off.

- **What changed:** when signing out leaves files in the browser, a note says how many and why, that removing them can't be undone, and offers
  Keep or Remove from this browser. Nothing goes by itself, and Drive is never touched ([how](../../plans/my-files-sync.md#steps)).
- **Two gaps closed with it:** the note came only after a reload when somebody signed out offline, and not at all after disconnecting Drive.
- **Nothing changes for anyone who never connected Drive.**

**Next step:** land it (part app). The Dropbox branch changes the same files and merges this one.

### 29 December 2026 — The tempo fits beside Start on a phone (`claude/tempo-row-fits-phone`, Claude Opus, side session)

- **What changed:** on a phone, `<lab-tempo>` beside the wide Start button or a menu gives up its spare space, so an AI-built tool no longer
  runs up to 22 px past the screen or squashes the − and +. CSS only (`packages/sdk/src/ui/styles.ts`).
- **On the smallest phones** (375 px and under) a wide Start button beside a tempo is 24 px narrower, so three digits fit. Groove Pads and
  Trade Fours already had the narrower one: they don't change.
- **The slider** under the tempo takes its own line where the tap button leaves it no room.
- **The gear's More has its arrow back**, the same one as "What is Practice Lab?" on home, turning when open (`AiOptions`). `ai-auto-model.spec.ts`
  checks it and its 44 px.
- **Tests in `phone-fit.spec.ts`:** Start and a menu beside the tempo, at 393, 375 and 360 px. They use WebKit, so GitHub skips them.

- **Run on the Mac (muted, 272e67fb):** nothing sticks out sideways at 430, 412, 393, 390, 375 and 360 px at 500 BPM; both row tests pass; nine
  templates, before and after in Chromium and WebKit, move by 1.1 px at most (Chord Play-Along at 360 and 375 px); the phone, component, metronome,
  build and gear specs pass (95).

**Next step:** `npm run checks` hasn't run on this branch. Then review and `npm run land -- sandbox,app "The tempo fits beside Start on a phone"`.

### 29 December 2026 — Room for the Worker's settings (Claude Opus, side session)

Branch `claude/worker-settings-room`, part worker. Cloudflare refused the Worker deploy of the Drive round: 67 settings, and our plan
allows 64, secrets included.

- **What changed:** 17 fixed names and numbers moved from `wrangler.toml` to `apps/worker/src/settings.ts`, values the same. The environment
  still wins. 32 are left in `wrangler.toml`; with the deploy's commit, 17 secrets and 2 to come that is 52.
- **Checked:** all 49 settings and what `readConfig` makes of them are equal before and after. Both builds gave the same answers in
  Cloudflare's local runtime.
- **Can't happen halfway again:** `scripts/release/worker-settings.mjs` stops at more than 60, in `npm run checks` and in the Worker's preflight, before
  the database changes. A new secret goes in its list, by name.

**Live** since `682fefc4`, and My files with Google Drive with it, switched off.

**Next step:** [Bryan's own try of the real Drive](../../human-tasks.md#a34-try). With Bryan's yes, land `claude/drive-on-for-staff` (part worker,
one line); not before.

### 29 December 2026 — My files: Google Drive on the website, switched off (Claude Opus, side session)

Bryan wants Drive to connect by itself after a Google sign-in, with no folder to pick. Branch
`claude/drive-key-at-google` (it holds `claude/my-files-sync-215bb3` and `claude/drive-never-loses-files`), parts sandbox, worker and app (the sandbox only for a path comment in `packages/protocol`), D1 migration `0026`. Not landed.

- **Built:** the Worker's connection (`apps/worker/src/files/cloud.ts`), the Drive class, and My files on top
  (`files/sync/drive-files.ts`): one press and Google's Allow, then every device finds the connection and keeps the files in the
  browser's own folder. [Plan](../../plans/my-files-sync.md#automatic-and-no-folder-to-pick).
- **Off twice:** flag `filesSync`, and `CLOUD_SYNC = ""` in `wrangler.toml`.
- **After the Worker split and the shared retry** (main `84a4d518` merged in): Drive's requests go through `apiFetch` ([retries](../../retries.md)).
- **Migration and code go together:** `deploy.mjs` runs waiting migrations before every Worker deploy, so once this is on `main`, any
  Worker release would run `0026`. `land` asks for `--bryan-ok`. It only adds two empty tables.
- **Nothing for a person to test** while Drive is off.
- **No file is lost at sign-out,** and deleting an account drops Google's key first ([what was fixed](../../plans/my-files-sync.md#steps)). Browser
  tests haven't run on these fixes.
- **Browser tests before them,** on `216d6fc7`: on GitHub 960 browser tests, the three Drive ones included; on the Mac the 13 WebKit specs
  and 4 tests it left (150 passed; `phone-fit.spec.ts` "note-reader in scales" failed once, 8 px, then passed 5 of 5 alone). The Drive
  tests also pass in WebKit with a normal profile (`scratch/drive-webkit/`; [why](../../gotchas/testing.md)). **Not yet:** the real Drive.
- **With Drive never on, signing out and deleting an account do what they did before:** `apps/web/src/files/connect/account-files.test.ts` runs
  main's own code beside today's and compares the files left and the calls made (no connection, late or missing flags, Drive code
  that can't load). The steps are in `files/connect/account-files.ts`.
- **Step 1 alone** (the engine, nothing calls it) is commit `9dfd009d`, part app.

**Next step:** land switched off. Bryan said yes on 29 December, migration `0026` as it stands included. Before Drive is switched
on, two choices wait for Bryan ([plan](../../plans/my-files-sync.md#steps)). Then Bryan tries the real Drive, on his account only. The privacy wording is approved ([A34](../../human-tasks.md#a34)): put it in the policy with the change that turns Drive on.

### 29 December 2026 — The first key plays the real piano sooner; speed after the first load measured (Claude Opus, cloud session)

Branch `claude/vibrant-cannon-1wjxs7`, parts sandbox and app (downloaded tool files carry the same sound code). Landed with
the "Open a song" fix.

- **What changed:** a note played on an instrument nobody loaded beforehand is fetched first, then an octave either side, then
  the rest (`playedFirst` in `packages/sdk/src/sound/samples.ts`; `voice` in `sound.ts`). Keyboard and Scales does this, and AI-built
  tools that play without loading. A far-off key keeps the stand-in sound until its sample is in (`reaches`).
- **Measured** (`scripts/checks/measure-journeys.ts --only notes`, new): first key 8,963 to 779 ms on an imitated slow phone, 210 to 60 ms
  on desktop. The whole piano is in after 9.3 s instead of 9.0 s.
- **With the shared retry** (`docs/retries.md`): a file that keeps failing is asked for twice in all, not twice for each step, and
  keeps none of the others back. The note asks for it again the next time it is played. The piano's warm-up a second after the
  first press used to ask again too; it now leaves a piano that already plays alone.
- **Tested:** unit tests for a file failing once and always (the first note, one near it, a far one), and browser tests in
  `instrument-sounds.spec.ts`. `first-key-webkit.spec.ts` checks the first key in Safari's engine; it
  passes on the Mac.
- **The research behind it:** [speed after the first load](../../proposals/speed-after-first-load.md). Pages and typing are quick; the
  waits are in the tools. Next there: a tool's code downloads again at every opening (after `faster-first-visit` lands), and
  Song Studio hears a song again from the start each time.

**Next step:** Bryan tries [first-key](../../test-later.md#first-key).

### 29 December 2026 — The Worker's app.ts and its tests split by area (Claude Opus, cloud session)

### 29 December 2026 — Pages don't jump when the site's font arrives (Claude Opus, side session)

Branch `claude/font-stand-in`, part `app`. Not landed: it waits for its review and for Bryan's OK, as text looks slightly
different for the moment before the font loads.

- **Why:** on GitHub's Linux machine `/about` moved by 0.240 (limit 0.1): the buttons under the intro took two rows in the wider
  system font, then one. Whether Windows does the same hasn't been checked.
- **What:** `global.css` has a stand-in for Inter and one for Space Grotesk: Arial, or Liberation Sans on Linux, sized to match. Tool
  frames are unchanged.
- **Measured** (`layout-shift.spec.ts`, 23 pages): on Linux `/about` went from 0.2395 to 0.0071, `/guides/build-a-tool` from 0.083 to 0.001,
  `/community` from 0.028 to 0.0005. On the Mac `/about` went from 0.009 to 0.0004. No page got worse by more than 0.0005.
- `/about` comes off the known faults list with this.

**Next step:** the review, then Bryan's yes, then `npm run land -- app "Pages don't jump when the site's font arrives"`.
