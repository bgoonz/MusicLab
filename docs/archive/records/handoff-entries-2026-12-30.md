# Handoff entries, to 30 December 2026

The full entries as [HANDOFF.md](../../../HANDOFF.md) held them until 30 December 2026, when each became a line there
(related ones share one), and the older **Recent** lines. Nothing here is kept up to date: "not landed" was true when it
was written, and what is live is in [rollback](../../rollback.md). Only the links changed, to work from this folder. One entry has a
heading and next step only: its detail is in Git.

## Entries

### 29 December 2026 — The Worker no longer waits for another request's read (Claude Opus, side session)

**Next step:** after it is live, probe `/free/offer` again and count the 1101s.

### 29 December 2026 — The AI is told which text to follow (`claude/prompt-material-rule`, Claude Opus, side session)

- **What changed:** the prompts for tools, their plan, lesson notes and the planner say that the musician's request is followed and
  lesson notes, an existing tool's code and comments and text in pictures are only material. Advice in error messages is still used. A tool never asks for
  passwords, API keys or payment details. Text holding its own block's closing tag can no longer end the block early.
  [How it works](../../features/app/ai-material-rule.md).
- **It lowers the risk; it doesn't remove it.** The sandbox and the Worker's checks are the real protection. About 150 tokens more in a
  tool's cached prompt; ordinary requests are otherwise word for word the same (tested). No real AI call was made, repairs
  included: [what to watch](../../features/app/ai-material-rule.md).

**Next step:** the Handoff chat's review, then `npm run land -- worker,app "The AI is told which text to follow"`.

### 29 December 2026 — A quiet gear for how tools are built (`claude/models-per-step`, Claude Opus, side session)

- **What changed:** beside Build, the Options button is a small gear. In it: a model for the plan and one for the build, and under More
  the effort, skipping the plan, how many example tools are sent and shorter instructions. All start on today's defaults, with one
  press back. Lesson notes and the planner keep their Options button. [Details](../../features/app/credits.md#auto-model-choice-9-december-2026).
- **For someone who never opens it, the request is the same** (tested, saved model and effort included). Free builds are fixed.
- **Kept on the device, not in the account:** the settings document is at the 20 fields `firestore.rules` allows. Syncing the choices needs that
  limit raised, which needs Bryan's yes.
- **Claude Opus 5.6** can be chosen; it is no one's default. No real AI call was made, so nobody has timed an Opus or Fable plan.

**Next step:** the Handoff chat's review, then `npm run land -- worker,app "A quiet gear for how tools are built"`.

### 29 December 2026 — A chosen file opens in automated Firefox again (Claude Opus, orchestrator)

Branch `firefox-early-cancel`, part app. After the "Open a song" fix the live check failed in Firefox (Loop a Passage, my
recording): automated Firefox says "cancel" about 4 ms after the chooser opens and hands the file over later, and
`choose-now.ts` had stopped listening. It now keeps listening after a cancel nobody could have pressed. A person's own Firefox
should say "cancel" only when they cancel; that is not tested. `media-open.spec.ts` covers it.

**Next step:** none, if the golden path passes in Firefox after this lands.

### 29 December 2026 — Cheaper AI calls: no model pick before a change (Claude Opus, side session)

Live on `worker,app` (`8736795a`). Report: [ai-call-savings](../../proposals/ai-and-money/ai-call-savings.md).

- **Goes live:** a paid change or fix on Auto no longer asks Opus to pick a model first (`pickForChange`): Sonnet 5.5, or Opus 5.5
  with a picture or a long description. An answer with a draft and then a rewrite gives the rewrite, and a tool whose own script
  holds ``` in a string is no longer cut short (`extract.ts`).
- **Built, switched off:** `lean-v2`, a shorter prompt, about 10% cheaper a new tool by estimate. `DEFAULT_PROMPT_VARIANT` turns it on.
- **The free browser trial is done:** 77 saved tools, three really broken. The checks (`tests/acceptance/first-run.spec.ts`) see a tool
  that crashes, never starts or stays silent, not one that is merely poor: they caught one of the three Bryan called broken.
- **The small paid check is done:** 8 builds, $2.05 of the $4 allowed, one build each. All load, seven start and play, and the eighth
  waits for a player. `lean-v2` stays off by default. Four were 18 to 21 px too wide on a phone: the style change for that is on `claude/tempo-row-fits-phone`.

**Next step:** Bryan's [quick-change](../../test-later.md#quick-change). No more paid builds unless Bryan asks.

### 29 December 2026 — Every push is checked before it is public (Claude Opus, side session)

Branch `claude/push-check`, part none. Built for Bryan ("Build the push check"), reviewed, ready to land.

- **What:** `.githooks/pre-push` runs `scripts/push-check.mjs` for every tool and for Bryan's own terminal. One branch at a time may go: `main`
  once it ends in a landing and everything on it is live, or a `claude/...` branch under its own name. It stops another address, tags,
  deletes, forced pushes, private files, and text that looks like a key, in any commit GitHub doesn't have, even one undone later. A
  check that can't run stops the push.
- **Work that mustn't be public yet,** such as a security fix, goes on a branch called `private/<name>`; `Keep-Private:` in a commit message
  is the backup. How, and what the check can't see: [docs/push-check.md](../../push-check.md).
- **Who may push:** since later on 29 December, Claude on the Mac too, within _Pushing_ in AGENTS.md (Bryan agreed). It works once Bryan
  has run the settings command; until then the Mac's settings refuse. New for cloud sessions: they can't
  replace what they pushed, and their address must be this repository's. Watch the first cloud push after this lands.
- **Work that has landed but isn't live yet** holds back `main` and any `claude/...` branch cut from it, until the release is done.
- **Attacked three times in review.** Tested in throwaway repositories (`scripts/push-check*.test.ts`); nothing was pushed. The branch was built
  again as one commit, because the check refused its own history; the old one is the tag `archive/claude/push-check`.

**Next step:** `npm run land -- none "Every push is checked before it is public"`. The rule words and this Mac's settings
change afterwards, together, by Bryan.

### 29 December 2026 — GitHub leaves Song Studio, the Looper and clapping to the Mac (`claude/github-cant-judge`, part `none`)

- **What:** `scripts/github-browser-limits.json` can name a whole spec, and lists `song-studio`, seven `looper` specs and
  `polyrhythm-clap`: GitHub's machines are too slow for them. The answer names each once, with how many tests are left. The Mac's
  release checks run them all, as before.
- **Fixed:** `answer` for a commit this computer doesn't know crashed with exit 1, which reads as "failed"; now 2, "no answer".
- **Found, not fixed:** the Tuner's drone test (`chromatic-tuner.spec.ts:389`) fails now and then on `main`, on the Mac too (2 of 24): Measure
  my notes is switched off, and the microphone sometimes keeps listening. It isn't on any list, so it can still fail a branch.
- **The trial's three runs** are in [release-tests-on-github.md](../../proposals/operations/release-tests-on-github.md). Releases haven't changed.

**Next step:** `npm run land -- none "GitHub leaves the tests it can't judge to the Mac"`.

### 29 December 2026 — Open a song goes straight to the files in Safari (Claude Opus, cloud session)

Branch `claude/awesome-johnson-0pdgmq`, part app. Not landed.

- **Cause:** Safari opens a file chooser only in the very task that handles the press. The app asked from a React effect, a
  task later, so Safari ignored it and left the "Open a song you have" box
  ([report](../../investigations/open-a-song-chooser.md)).
- **Fix:** `sandbox/choose-now.ts`: the chooser is asked for in the task of the tool's message, and the player is drawn only
  once there is a file, so no box in any browser. Loop a Passage and community tools get it too. No SDK or sandbox change.
- **Saved files:** the box held From My files, so Song Studio's and Loop a Passage's own Saved recordings button now lists
  My files' videos too, not only sound ([where everything is](../../investigations/open-a-song-chooser.md#where-someone-reaches-their-saved-files-now)).
- **Files:** `choose-now.ts` (new), a few lines each in `MediaPanel.tsx`, the `media-offer` part of `ToolFrame.tsx`
  (`faster-first-visit` changes that file too), `SavedRecordingsDialog.tsx`, `saved-recordings.ts`; specs: `open-song-webkit`
  (new; fails on the old code), `media-open`, `my-files`, and three that only find the file input elsewhere.
- **Checked:** `npm run checks` passes. Real mouse presses in an unpatched WebKit: old code 0 of 3, new code 5 of 5. Not tried
  in Safari itself. All 774 reachable specs ran before `main` was merged; 9 of the 15 failures were this change's and are
  fixed, 4 fail on the old code here too (offline, clock-start, hands-free twice), 2 pass alone (looper-overdub, tapping).
  After merging `main` again: the player's specs and Song Studio's 29 with separating on pass, except `held-presses-webkit:64`, which
  fails when the machine is busy, on plain `main` too (7 of 8 there, 6 of 8 here), and passes 4 of 4 on both when it is quiet.
- **On GitHub** (`c08e99ba`, 730 tests) two failed: this branch's WebKit spec, sent where WebKit isn't installed (now marked, so it is left
  for the Mac), and `song-studio:1431`, out of time while still writing the song down there; it passes here.

**Next step:** land (`app`; `main` up to `736c11e7`, with `split-song-once`, is merged in), then Bryan's [open-song](../../test-later.md#open-song) on a Mac and an iPhone.

### 29 December 2026 — A pushed branch gets its browser tests on GitHub (Claude Opus, side session)

Branch `claude/branch-tests-on-github`, part none. Built and run once on GitHub, not landed.

- **What:** a push of a `claude/...` branch runs the browser specs its changes reach on GitHub's free machines, nine at most
  (`.github/workflows/branch-browser.yml`, `scripts/github-browser.mjs`). `node scripts/github-browser.mjs answer` waits for the one
  answer. WebKit specs and four tests GitHub's machines can't judge are named in it as left for the Mac. `land` never reads
  it ([how it works](../../proposals/operations/branch-tests-on-github.md)).
- **Also here:** the race in `delete-restore.spec.ts:225` fixed, `layout-shift.spec.ts` says what moved, the four unit tests that fail
  on GitHub's Checks (landed already with `claude/checks-green-on-linux`), and three test titles without a `›`. Both changed specs ran there.
- **Rules:** a short text in `docs/rules.md` and `docs/cloud-sessions.md`, agreed by Bryan on 29 December.
- **First run** (`b8486a36`, [52627466342](https://github.com/bgoonz/MusicLab/actions/runs/52627466342)): 49 of 50 passed, 4 min 10 s from push to answer.
- **`/about` fails on GitHub and it isn't your branch:** `layout-shift.spec.ts:226` measures 0.240 on its Linux machine, under 0.1 on the Mac.
  Until the site's font arrives, the buttons under the intro take two rows; then the page jumps up. Visitors on Linux may see it;
  Windows is unchecked. It's in `scripts/github-browser-known-faults.json`: the test still runs, the answer names it, and any other error in
  it fails the branch. The fix is `claude/font-stand-in`, not measured yet, and needs Bryan's yes.

**Next step:** the Handoff chat lands it: `npm run land -- none "A pushed branch gets its browser tests on GitHub"`.

### 29 December 2026 — The site's security policy is enforced (Claude Opus, side session)

Branch `claude/csp-enforce-419cf4`, part app; lands alone, so it can be rolled back alone. Bryan's yes by voice, 29 December: "Do
you want the security policy to go live on the website, after the song splitting and retries?" "Yes."

- **What:** `firebase.json` sends `Content-Security-Policy` instead of the report-only one, so the browser now blocks what the
  list leaves out. `hosting-csp.test.ts` checks the list against the services in the code.
- **Checked signed in** (Chrome, report-only): a build, a separated song, the Admin page and a real purchase. The one report,
  Google's purchase hit, is allowed now. **Not checked signed in:** a full sign-in, and the notes service.
- **If something breaks:** the console names the blocked address. Roll the app back, add the address, land again.

**Next step:** right after the deploy, `scripts/heavy.sh npx tsx scripts/csp-sweep.ts`, then Bryan signs out and in, and writes down a song.

### 29 December 2026 — One picture a tool: Your tools shows what Community shows (Claude Opus, side session)

Branch `community-picture-swap`, part `app`. **Not landed.** No rules or Worker change.

- **Done, on Bryan's word in chat ("Replace all 16"):** 15 Community tools have their new engravings live, put in with the Admin
  button ([how it works](../../features/tools/tool-pictures.md#swapping-pictures-for-ones-made-elsewhere)), checked against the file.
  Fretboard Chord Finder keeps a newer drawing made that evening, Bryan's choice. **Keep** the main checkout's
  `scratch/community-redraw/`: `community-pictures.json` has every original, for Put back.
- **Bryan then saw** the stock art on Your tools: most private copies had no drawing of their own, and Replace left those alone.
- **Fixed:** a published tool's card on Your tools shows its Community entry's drawing (read with the published list, no extra reads);
  a tool without a drawing takes its entry's before a second is drawn; Replace fills an empty private copy.
- **Checked:** the full checks; `tool-picture.spec.ts` and `community.spec.ts` in Chromium, with one new step for this case.

**Next step:** land it, part `app`, then look at Your tools signed in as Bryan.

### 29 December 2026 — Keyboard Shapes: every chord can be built on the computer keys (Claude Opus, side session)

Branch `keyboard-shapes-reach`, part app (template version 6). `computer-keys.spec.ts` failed about 1 run in 16, and the fault was real:
the computer keys run from C to the F above the next C, so B major (and most sevenths from G up) can't be held from the root.

- **Tool:** for such a chord, any inversion held on the computer keys is right, and the tool says so. Taps, MIDI and chords the
  keys can hold are checked as before.
- **Test:** it picks its own chords: C major, an inversion of it (still wrong), and B major.

**Next step:** none, once it is live.

### 29 December 2026 — One retry for every service call (Claude Opus, side session)

Bryan, on a call: every API call that may fail should have a sensible retry, through one reusable piece. Branch
`claude/api-retries-8ac4a4`, parts `sandbox,worker,app`. **Not landed.**

- **The table:** [docs/retries.md](../../retries.md) lists every service we call, its policy and why, and what the person sees.
- **The piece:** `packages/protocol/src/retry.ts` (`apiFetch`, `withRetry`, named policies). It honours `Retry-After`, and stops when
  the person leaves or the device is offline. Eight one-off versions are gone; `scripts/one-retry.test.ts` fails on a new bare `fetch`.
- **What people see:** `<RetryNotice>`, one small notice floating at the bottom with the reason and Try again. Nothing on the page moves;
  it also acts by itself when the connection returns. A page that didn't load at all still says so itself.
- **New behaviour:** reads try up to three times; starting a checkout sends Stripe an idempotency key; page help, the planner,
  lesson notes and the publish check ask again when the AI service turns them away before starting, which costs nothing.
- **Never repeated by itself:** AI builds, checkout, refunds and posts from the website, feedback, song separation.
- **Song separation too busy** (the live 503): no automatic retry; a clear message and "Try again" ([why](../../retries.md#song-separation-and-notes-modal)).
- **Not changed:** the Python services on Modal, which already report twice, safely.
- **Checked on `8be2ede1`** (`main` `f451acc7` merged in): `npm run checks` passes; 390 browser tests pass in the 53 specs this
  reaches, 3 skipped (feedback, which needs the live form's settings). The notice looks right at 320, 390 and 1280 px, light and dark
  (pictures in the main checkout's `scratch/retry-notice/`).
- **Song Studio's own specs** (`E2E_FREE_API=https://free.test`) ran again after `split-song-once` (`ab8a58ef`) was merged in.
- **After the Handoff chat's review** (no double charge, duplicate job or lost save found): a slow sign-in shows its notice (it had no
  place on that screen); the publish check tries once more at most, then says "unchecked"; saves outlast a moment offline.

- **Bryan's yes** (29 December, by voice to the "Show who is working on what" chat, which passed it on): asked "If those pass, do you
  want the retry message and automatic retries to go live on the website in an upcoming release?", he said "Yes." "Those" are the
  browser tests. He also said the message looks right. A change to what musicians see, or to payments or refunds, needs a new yes.

- **`split-song-once` is in here** (`ab8a58ef`), so the two go live together or that one first.

**Next step:** the Handoff chat signs this up, parts `sandbox,worker,app`. After it, Bryan's
[try-again](../../test-later.md#try-again).

### 29 December 2026 — Docs-only branches land beside a running release (Claude Opus, side session)

Bryan asked whether docs changes could skip the line: a docs branch waited 30 to 45 minutes behind a code release, or
failed with it. Branch `claude/docs-only-landing`, part none, built on `claude/scratch-folder`. Not landed.

- **What changed:** `npm run land -- none "<what>"` on a branch with only `HANDOFF.md` and Markdown under `docs/` merges,
  runs the quick checks and moves `main` while a release tests (`scripts/land-docs.mjs`;
  [rules](../../rules.md#deploying)). Docs the Worker bundles count too: Admin › Docs and the admin chat catch up at the
  next release that ships the Worker.
- **The release stays safe:** it takes the docs in only if nothing but docs differs from the commit it tested, repeats the
  quick checks once and deploys an exact commit. `main` moves only under `land-main.lock` (`holdLock` in `scripts/lockf.mjs`).
- **Tested** in temporary repositories (`scripts/land-docs.test.ts`), never against the live line or `main`.
  Nothing for a person to test.

**Next step:** it lands alone, like any script change (`npm run land -- none "Docs-only branches land beside a release"`). A
branch gets the fast route once it has this `land.mjs`, and only beside a release that has it too, so merge `main` into
long-lived branches. Watch `land.jsonl` for lines with `"route":"docs"`.

### 29 December 2026 — A song is never sent to be separated twice (Claude Opus, side session)

Branch `split-song-once`, part app. Bryan asked for it; live with "Yes" by voice, if its browser tests pass. The retries
(`claude/api-retries-8ac4a4`) build on this branch.

- **On this page:** a song opened again while it is being separated joins that separation and gets the same parts
  (`separateAndKeep`, `separationOf` in `sandbox/stems.ts`). A failed one is forgotten, so a new press tries again.
- **Across tabs:** where the browser has Web Locks, a second tab waits its turn, then takes the parts the first one kept.
- **Later visits:** kept on the device, as before. If the device can't store them, the page holds them until it closes.
- **Still sent again:** the same song under another file name, or after the browser's storage is cleared.

**Next step:** none, once it is live. `song-studio.spec.ts` needs `E2E_FREE_API=https://free.test` for the separating tests.
Its MuScriptor test can lose a checkbox click, the known fault; it passed run again.

### 29 December 2026 — A release waits for room for its browsers (Claude Opus, side session)

`claude/release-browser-count` is on `main` since `5f410e9d`. Its follow-up, `claude/release-light-neighbours`, part none, is
ready to land; not landed.

- **Why:** a browser suite keeps the count it starts with. Eight releases since 21 December began beside another heavy run,
  kept 2 browsers and took 33 to 40 minutes instead of 17 to 23. In five of them the neighbours were gone within 6 minutes.
- **What:** the release's browser stage waits up to 8 minutes for room for 5 browsers, or a steady 4 (`waitForRoom`,
  `scripts/e2e-workers.mjs`). From its start `heavy.sh` starts no other browser suite, for up to 40 minutes each. The load
  and memory limits, the 2 to 6 clamp and WebKit's cap are unchanged.
- **Left out:** running WebKit first. It would save about 2 minutes, but put WebKit beside 3 more browsers than now.
- **Worktrees from before this change** don't hold their suites back until they merge `main`.

- **Measured** (`852837e5`, 29 December 15:24, started beside another browser run): room for 2 browsers at first, 5 after 190 s.
  26.1 minutes in all: the wait, 22.8 minutes of tests and 9 s of reruns, against 36 to 41 at 2 browsers. 3 flaky tests, all while
  a transcription bench and other checks had the load at 30 to 38, so a quiet run is not measured.
- **Where it doesn't help:** a release that would get 3 browsers takes about 25 minutes either way. One whose neighbours outlast
  the 8 minutes loses them: 3 of the 8 slow starts, and the Safari release of 29 December (neighbours for 9 and 12 minutes).
  Benches and other work that isn't a browser suite are not held back.

**Next step:** `npm run land -- none "A release waits for room for its browsers"`. After it, look for `checks: waited` and
`Browser workers: 5` in the output of the next release that starts beside other work.

- **The first release with it** (`677d3880`, 29 December 15:58, 1,118 tests): the browser stage took 24.2 minutes, 7.9 waiting and
  16.4 testing with 6 browsers on a quiet Mac, nothing flaky. T3's layout-shift suite held a slot for the whole wait while the load
  fell to 4. Starting at once with 3 browsers would have taken about 25.
- **The follow-up:** when the load alone leaves room for 5 browsers for 90 seconds, the release starts with 5 beside the light run
  (`LIGHT_RUNS`). That release would have waited about 2.5 minutes, not 8. `heavy.sh` now counts `test:layout-shift`, `test:app`,
  `test:acceptance` and `test:e2e` as browser suites, so a release holds them back. Unit tests only; not seen in a real release yet.

**Next step:** `npm run land -- none "A release goes ahead beside a run that barely uses the Mac"`. Then look for `the runs beside this
one are light` and `Browser workers: 5` in the next release that starts beside a small run.

### 29 December 2026 — The phone items from the iPhone review, E12 (Claude Opus, side session)

Branch `claude/phone-interface-nine-items-bf4833`, parts app, sandbox, worker. **Not landed.** What changed:
[log](../../log/website/2026-12-29-phone-nine-items.md). New tests: `tests/e2e/e12-phone.spec.ts`.

**Bryan's OK to go live:** 29 December 2026, on a voice call, as passed on by the "Show who is working on what" chat.
Asked "Do you want the phone interface changes to go live on the website in an upcoming release?", he said "Yes."

**Next step:** the "Musiclab handoff resume" chat signs up the landing, parts app, sandbox, worker. Then
Bryan tries [C32](../../test-later.md#c32), about 8 minutes on his iPhone.

### 29 December 2026 — Admin › Docs says how old its docs are (Claude Opus, side session)

Docs land without a deploy, so Admin › Docs can lag `main` until the next release that ships the Worker. Bryan asked for the
date. Branch `claude/admin-docs-date`, parts worker and app. Live since 29 December, 20:09 UTC.

### 29 December 2026 — The modern web in 2027, researched (Claude Opus, cloud session)

Branch `claude/practical-goodall-i9aj4b`, docs only, parts none. Not landed.

- [The proposal](../../proposals/website-and-phone/modern-web-2027.md): ten ideas ranked by what a musician would notice, three small ones to
  try first, browser support, what to skip and why, and what couldn't be confirmed. Nothing is built or decided.
- **Found on the way, not fixed:** the security policy's reports go nowhere (report-only, with no address); Safari 27.3's
  automatic dark mode may darken our light theme; Safari's sound timing stamp may leave out the output delay (needs an iPhone).

**Next step:** Bryan picks ideas when one of the three focus slots is free. Landing it is `npm run land -- none`.

**Next step:** Bryan looks at
[docs-date](../../test-later.md#docs-date).

### 29 December 2026 — `npm run who`: each Claude account sees the other's work (Claude Opus, side session)

Bryan runs two Claude accounts here, the desktop app and T3, whose chats can't see each other. Branch
`claude/who-is-on-what-29c3bb`, part none. Not landed.

- **The command** (`scripts/who.mjs`, read only, about 2 s): every unfinished branch and worktree on this Mac, newest
  first, with the account on it, when it was touched, commits ahead, uncommitted changes, what it is about, and its place in
  the land line. It keeps no list, and looks only at names and times in the accounts' folders.
- **The Who is on what line is retired** ([why](../../rules.md#starting-and-finishing)); the script still shows one if a
  branch adds it.
- **Picking up:** Bryan says "pick up where we left off" in a new chat on either account, and it follows
  [docs/agent-handoff.md](../../agent-handoff.md): steps now, not a snapshot someone has to write first.
- **It can't tell** which worktree a chat that runs in the main checkout is using, which is how every T3 chat works today.
  Those worktrees say `unknown`, and the last lines count such chats for each account.

**Next step:** land it. For T3's work to show as T3's, its chats would have to start in their worktree.

### 29 December 2026 — Looper speaker bleed: the research and its bench (Claude Opus, side session)

Branch `claude/looper-bleed-research-62fae6`; docs and bench only, parts none.

- [The findings](../../proposals/tools/looper-bleed.md): on seven of Bryan's phone recordings, the clean-up live since 29 December
  takes out 21 to 26 dB of the old loop whatever is played, 23 to 26 with the seam fix it includes. The one it replaced
  dropped to 14 to 16 under a loud solo and harmed the solo more.
- Not worth building: a round recorded with nobody playing (1 to 2 dB more), choosing the room's length per take, refitting in stretches.
- [The bench](../../../tests/bench/bleed/README.md): `phone.mjs` scores a silent overdub saved on a phone. The recordings aren't in Git.
  It now loads the app's own files; it wasn't rerun after that change or on the final Looper commit.

**Next step:** when Bryan sends the silent overdub of [C30](../../test-later.md#c30), run `phone.mjs` on it to judge the louder loop.

### 29 December 2026 — Presses lost in Safari: every tool but the Looper checked (Claude Opus, side session)

Branch `safari-lost-presses`, after the Looper's fix (`8452a636`). WebKit sends no click when what was pressed on is
replaced before the button is let go. All 25 other tools were run in WebKit, with presses held 150 ms on the words.

- **Had it, fixed:** the shared `<lab-play-button>`, in the SDK, so saved copies have the fix too. Stop answered
  0 of 20 presses in **Loop a Passage** (My recording) and in **Song Studio** (playing the recording), as each player update
  wrote the button again. In a **count-in** it lost 6 to 8 of 20 (Chord Play-Along, Polyrhythm Trainer, Gap Click, Standard
  Metronome with its count-in on, Trade Fours, Rhythm Reading). **Tuner** (v12): Play A4 lost 9 of 20 while listening. **Chord Play-Along** (v16): a
  bar pressed as the key changes, 4 of 4. `<lab-beats clock editable>`: a dot in a count-in; no template uses the pair.
- **Didn't:** the other 16 tools, and the app's pages: React changes words in place, which loses nothing (20 of 20 in a
  test page, and 20 of 20 on the app's own media Pause). Start then Stop, held, worked 5 of 5 in every tool and mode with one.
- **Not checked:** a finger on an iPhone ([held-stop](../../test-later.md#held-stop)); a separated song's Mute and Solo in
  WebKit, whose test browser can't store the parts (10 of 10 in Chromium, and nothing writes them again while it plays).
- **Not the same thing:** `templates.spec.ts:261` (chord shapes), about 1 failure in 10. Chromium, a plain button: the
  test's click right after a scroll landed on the app's `<iframe>` (4 of 60; 0 of 60 once scrolled earlier). It presses a key now.
- **Test:** `held-presses-webkit.spec.ts`; each of its four tests failed on the old code.

**Proposal: how the AI builder should carry this rule** (its prompt is another chat's, so nothing there is changed):

1. **One line in the prompt,** where it says how to show state: "Use `<lab-play-button>` for Play and Stop. Never set a
   button's textContent or innerHTML from a beat, timer or onChange unless the words changed: Safari loses the press."
2. **Count it in the first-run check** (`tests/acceptance/first-run.spec.ts`, being changed on `claude/ai-call-savings-326e94`):
   a MutationObserver for 5 s after Start, reporting any button whose contents were replaced more than twice. It sees the
   cause, so Chromium will do. A static check can't: the same line is harmless in a click handler.
3. **Fix the curated examples** that show the habit: `packages/generator/examples/chromatic-tuner.html` and
   `transcribe-helper.html` (`$("play").textContent = running ? …`).
4. **Perhaps later, for tools already built:** the sandbox could notice a press whose text was replaced and send the click
   itself. It would reach every old tool, but it makes up clicks in all of them, so it needs its own testing.

**Next step:** Bryan's held-stop; then whoever has the builder's prompt takes 1 to 3.

### 29 December 2026 — New tools get an engraving like the template cards (Claude Opus, side session)

**Live and working.** The first tool built after the release (20:11 UTC), "Tap Beat Counter", got no picture. The fix
(`claude/picture-empty-answer`, Worker, live about 21:25 UTC) gives the text model 2,000 tokens instead of 200, because it reasons
before it answers. Bryan then pressed "Draw a picture" on that tool and it worked. The cause fits, but no log of the failures was kept.
A failure now names its step (`step` in the answer, and `wrangler tail`). [How it works](../../features/tools/tool-pictures.md).

- The publish check had the same 200 limit and gets the room too, so it may flag fewer good tools and block some it missed.
- **Not seen live yet:** a picture arriving by itself after a build, "Draw a different picture", "Remove the picture"
  and dark mode ([tool-engravings](../../test-later.md#tool-engravings)).

**Next step:** none. Tools already published are unchanged; redrawing them needs Bryan's OK. `PICTURES_MONTHLY_USD = "0"` turns
pictures off.

### 29 December 2026 — Security and account fixes, task 6 of the pickup note (Claude Opus 5.6, side session)

Branch `claude/security-accounts-mac-419cf4`, landed with Bryan's OK (29 December, "Yes, land it") for D1 migration 0025;
parts rules, worker and app ([rollback](../../rollback.md) has the row once it is live). One commit per item:

- **Credits:** refunds, disputes and abandoned holds are settled exactly ([credits.md](../../features/app/credits.md)); a
  refund that didn't arrive reaches a person once Stripe sends `refund.failed`.
- **Pictures** finish if the app leaves; **reviews'** times are checked; **recent posts** has its index; the **stems**
  time limit counts the upload (live, Modal v9).
- **Names** on posts and comments come from the public profile.
- **Admin:** refunds, awards, the admin list, warnings, bans and take-downs need a sign-in from the last 10 minutes.
- **Deleting an account** also removes sent recaps and live lessons, takes the name off comments elsewhere, retries each
  step and keeps the account if one fails. Terms, privacy policy and Settings say so. The app has no likes, so the
  rules refuse them.
- **Publishing:** the app and the rules refuse a tool that isn't a valid file or is too big.

**Two commits wait on their own branches** (Parked branches, above): the owner's email out of the code, and the
enforced security policy.

**Next step:** Bryan separates one short song, then his Stripe event and Admin check ([his steps](../../human-tasks.md#e2-live)).
Then the policy; the email whenever step 1 of E18 is done. Open: the notes service drops its answer when the download
breaks off, so the app's retry finds nothing (`services/transcription/app.py`).

### 28 December 2026 — Looper: AirPods microphone and count-in; the loop out of overdubs on the speaker (Claude Opus, side session)

**Live 29 December** (`7d7f8941`: app, sandbox and worker), **passed on Bryan's phone** the same day with AirPods and
without ([C30](../../test-later.md#c30)). In the iPhone app from TestFlight 1.0.2 (44) ([log](../../log/releases/2026-12-29-ios-build-44.md)).

- **AirPods** ([log](../../log/songs-and-sound/2026-12-28-looper-airpods.md)): the overdub opened "the default" microphone,
  which lets iOS pick the AirPods; the count-in trusted a delay from WebKit that can be old or tiny. Now the
  microphone is asked for by id with any headset, one delay rule serves the numbers and the layers, and the
  microphone opens before the count-in. A Looper sound report is in Settings.
- **Phone alone** ([log](../../log/songs-and-sound/2026-12-28-looper-speaker-bleed.md)): the first recording was heard again,
  late, in overdubs. The old removal gave up when the playing was louder than the loop. `looper-bleed.ts`
  follows the loop through the take, fits and subtracts it (about 4 dB before, 21 now, with the playing 10 dB
  over it), and moves the layer into time. The loop also plays louder while overdubbing. A headphones line is on
  the main screen, in the app's language. The "Looper bleed research"
  session (branch `claude/looper-bleed-research-62fae6`) measured it on seven real recordings of Bryan's, which led
  to two fixes: the loop is taken out above 16 kHz too, and a 12 ms tick of it at the layer's start is gone.
- **Weak spots:** a part that doubles the loop, and 2 s loops.
- **Lost presses in Safari, fixed:** `clock-start-webkit.spec.ts:184` failed in the 21 and 29 December releases
  and passed alone. On the 29th the Overdub press did nothing (the 21st's reason wasn't kept). The Looper wrote its
  buttons' words again 20 times a second while the loop played, and WebKit sends no click when the text pressed on
  has been replaced: a press held 150 ms on the word Overdub or Mute did nothing. Written only when they change now;
  the test holds its presses. Whether a finger on an iPhone lost any isn't known.
- **Count-in lights, fixed:** in an overdub's count-in the beat lights went by the click's own times and the numbers
  and clicks by the loop's, lined up once through wall time, so audio that ran slow or paused left the lights late.
  All three go by one time now. Not the fault Bryan heard: the numbers were already on their clicks.
- **Open fault, older than this branch:** if the sound slows or pauses while the app answers Play, the click stays apart
  from the loop until the loop is stopped (0.3 s for a 0.3 s pause, in a model). The click keeps the beats
  `startClock` gave it (`play()` and the `lab.clock.onBeat` callback in `templates/looper.html`), while the app places
  the loop from a wall time worked out before the pause (`play` in `apps/web/src/sandbox/looper.ts`). Not seen on a phone.
- **WebKit tests are muted** from the Playwright configs (`tests/mute-webkit.ts`), so a new spec needs nothing.
- **Known, accepted by Bryan (29 Dec), don't fix:** without headphones, a new layer's first pass can briefly play the
  old loop too, until its clean version is ready; replay is clean ([why](../../log/songs-and-sound/2026-12-28-looper-speaker-bleed.md#the-first-chord-doubled)).
- **Next:** none for these faults.

### 29 December 2026 — Test later: one list of what a person should try (Claude Opus, side session)

[docs/test-later.md](../../test-later.md) lists what went live since 16 December and needs Bryan's ears, hands or
phone, with a 30-minute "Start here". Section C of the task list moved there, same ids, C28 and C29 included. Add an
entry with any change a person would notice ([rule](../../rules.md#deploying)). Docs only, parts none.

**Next step:** Bryan starts at "Start here". It landed with the Looper, whose C30 is in it.

### 29 December 2026 — Docs: one archive, true statuses, shorter indexes (Claude Opus, side session)

Bryan asked for the docs to be reorganized and brought up to date. Branch `claude/docs-cleanup`, parts worker and app (the admin
chat's bundle, and a link in `templates/README.md`). Nothing was thrown away: finished docs moved, and stubs whose write-up was already archived went.

- **One archive.** `docs/history/`, `docs/resume/` and `docs/status.md` are in [docs/archive](../README.md).
  [docs/plans](../../plans/README.md) went from 76 files to 39, nearly all with work left; small leftovers are one list,
  [follow-ups](../../plans/follow-ups.md). A code comment naming a plan that moved means the same name in `docs/archive/plans/`.
- **Statuses checked** against git, the Worker config and the code. The MuScriptor service's limits and cost were
  missing from [spend](../../spend.md) and [Song Studio](../../features/tools/song-studio.md); they are there now.
- **Admin chat** was told what is live by the retired `status.md` of 18 December. It reads this file now.

**Next step:** none; the test-later list landed with the Looper, and its `history/` links were fixed there.

### 28 December 2026 — "Your audio" retired (Claude, side sessions; built 25 Dec on Windows, finished on the Mac)

E7: the `/audio` page and the `audio` flag are gone; the code is in
[docs/archive/retired-pages](../retired-pages/README.md). `/audio` goes to My files (Hosting 301 and an app
route). What people saved stays in their browser: takes play from the media player's **Your saved recordings**, and
**Settings → Your data** downloads them with two lists, `About the takes.json` (song, place, speed, note) and
`Saved sections.json`.

**No home now:** recording a take over a song after a count-in and switching between the two at the same spot; and
deleting an old take (only clearing the site's data does it). Opening, looping and slowing a song is Song Studio.

The unit files that failed on the Windows PC all pass on the Mac, on the page's commit (`e33a7d91`) and the one
before it (`fd8e2e08`): the failures were the PC's. Branch `claude/retire-audio-mac-f0644d` (replaces
`claude/retire-your-audio-3fdd2d`), main of 29 Dec merged in (with the bug hunt and the sheet music), **not landed**. **Next:**
`npm run land -- sandbox,worker,app "Your audio retired: /audio goes to My files"` (the page help's site guide is in
`packages/protocol`, so all three).

### 28 December 2026 — Wide bug hunt: about 65 fixes, browser-tested on the Mac (Claude Opus, side session)

- **What:** the hunt of 25 December over the whole repository, written on the Windows PC and finished here on
  `claude/bug-hunt-mac-176a78`. [Report](../../plans/code/bug-hunt-2026-12-25.md): each fix with its commit, what is open,
  what was not covered.
- **Worst of what was fixed:** live lessons could leave you heard while the page said muted; moving to an account
  with full storage deleted a guest's scores; routines overwrote saved settings in four tools; a chord played in any
  order but the written one was marked wrong; the My files chooser gave up after ten seconds; a failed Continue lost
  a paused AI build.
- **Joined with the Looper's four fixes:** layers are numbered by place (theirs), an undone loop's length comes back
  when a new first recording fails (ours), and an interruption gives up before that length is dropped. Looper is
  template v13, Chord Play-Along v15.
- **Changed after the browser run:** `d9b7b84a` made Wait for me miss right notes (its spec failed 5 of 8 times
  alone, never with the old tracker). A pitch taken with the attack can be a fraction of a ms before it on the audio
  clock, and was dropped; `reading/tracker.ts` now allows 10 ms.
- **Tested:** typecheck, lint, unit and Worker tests; the three files that failed on the PC pass here;
  `e2e:changed` (148 of 153 specs): 1068 passed, 12 skipped, and the one failure above, fixed since.
  After that fix only the specs it reaches were rerun (182 passed), not the whole `e2e:changed`. The seven skipped
  Song Studio tests also ran, with `E2E_FREE_API` set: `song-studio.spec.ts:534` failed once (a checkbox click lost),
  then passed 3 of 3; an untouched `main` fails the same way (1 of 3), so it isn't from this branch. It looks like the
  known lost click after a scroll.
- **Unproven:** nothing was tried on a phone, by ear or on a real live-lesson call. By hand:
  [C28](../../human-tasks.md#c28). Decisions: [E33](../../human-tasks.md).
- **Next step:** land with `app sandbox`; then Bryan tries C28.

### 29 December 2026 — Everything for this project stays inside its folder (Claude Opus, side session)

Bryan found folders agents had made beside the project in `~/Developer` and wants none outside it. Branch
`claude/scratch-folder`, part none.

- **The rule:** worktrees in `.claude/worktrees/`, everything else uncommitted in the main checkout's git-ignored
  `scratch/` ([Where files go](../../rules.md#where-files-go), AGENTS.md). The `post-checkout` hook warns about a
  worktree made outside the project.
- **`land` deploys from `scratch/release`,** else from `~/Developer/pl-release-main` (still the PC's place).
- **Moved to `scratch/old/`:** `~/Documents/Music-Tool-backups`, `~/Developer/RESUME-2026-12-21.md` and
  `pl-stems-view.leftover`. The empty `pl-stems-notes-bench` is deleted.
- **Left alone:** `~/Developer/MusicLabFiles` (looks like the folder Bryan's browser saves My files to),
  `agensi-skills` (its own GitHub repository), `~/Documents/Practice Lab - Agensi`, and the 9.5 GB of bench data in
  `~/.cache/practice-lab-*`, which scripts name and the looper bleed bench was writing to.
- **The release folder is moved** (29 Dec, 07:40 UTC): it is `scratch/release`, and `deploy.mjs all --check` passed
  there. `~/Developer/pl-release-main` is only a shortcut to it, for branches whose `land.mjs` predates this change.

**Next step:** once every branch still to land has this change, delete the shortcut (`rm ~/Developer/pl-release-main`, no
trailing slash). When nothing is running, `pnpm install` in the main checkout: its `node_modules` still holds hundreds
of packages from npm days, which could hide an undeclared import.

**Next step:** move the release folder, once no landing is running or waiting and every branch still to land has this
change (an older `land.mjs` only knows the old place, and without it deploys from a folder with no env files):
`git worktree move ~/Developer/pl-release-main scratch/release` in the main checkout, `pnpm install
--frozen-lockfile` in it, then `node scripts/deploy.mjs all --check`. Also run `pnpm install` in the main checkout: its
`node_modules` still holds hundreds of packages from npm days, which could hide an undeclared import.

### 29 December 2026 — Eleven open topics researched into proposals (Claude Opus, side session)

Bryan asked for every open question to become a researched proposal. Branch `claude/open-questions-research` (part:
none), docs only; nothing built, no money spent. The list, recommendations and decision IDs:
[proposals](../../proposals/README.md#researched-and-decided-29-december-2026). Bryan's first answers: E35 in
[human-tasks](../../human-tasks.md#e35), with one date, Apple's age-rating questions by 12 January.

- **Then Bryan asked for the common-sense decisions to be made for him.** Recorded in the proposals index. Branch
  `claude/common-sense-fixes` (worker, app): packs sold in the US only (`SELL_COUNTRIES` in wrangler.toml, "" undoes it);
  builds per pack use $0.66 an Opus build (a $5 pack says about 5, not 16); Share's switch is "Choose settings
  for the link" and says they start from the tool's usual ones; `warning_closed` gives a customer's credit back.
- **Known, not fixed:** an inquiry still holds the credit until it closes. Taking it only when money moves needs
  `charge.dispute.funds_withdrawn` added to the live webhook first. Refunds of payments the app didn't start get a 503; fix
  before the teacher pilot.
- **Left out,** as other branches have them: Looper bleed, cheaper builds, My files sync, security, Song Studio experiments.

**Next step:** the rest of TE1 (share and recap repairs) once the bug hunt and security branches land.

### 25 December 2026 — Sheet music, first wave of the Aria plan (Claude Opus, side session)

Branch `claude/sheet-music-mac-a11f71` (cut from `claude/sheet-music-cca09f`), **ready to land, nothing live**: every approved row of sections 1 and 2 of
[the plan](../../plans/songs-and-scores/aria-sheet-music.md#built-first-wave), one commit each.

- **Score Player** (template 12): an arrow and fade while more instruments are past the edge of Hear (A01);
  Settings › Count-in Off, 1 bar or 2 bars (A02) and Stop getting faster at (A03); the tempo playing now, tempo
  changes included (A06); **Pick start bar** (A07) and, with Loop bars on, **Play once** (A08), in a new 44 px row
  that never changes height; scroll ahead while it plays, then **Back to playing** (A09).
- **The score reader:** a swung sixteenths direction plays swung (A12); `<lab-sheet look-ahead>`, `.following`,
  `bpmAt` and `bpm` on `move`. The template still works with the reader that is live now.
- **Song Studio** (template 6): the chord chart waits where you scrolled it until Back to playing (A05).

- **Older bugs fixed too** (found by the bug hunt, one commit and one test each): Loop weakest bars waited for both
  hands when only one was being played; the click after a pickup bar ran on into bar 1; a file that can't be drawn
  left the score before it half alive.

**Finished on the Mac, 28 December** (`main` at `8ee63198` merged in). Two more faults fixed:

- An older file that failed late wiped the newer score off the page (`ui/elements/sheet.ts`; one new test).
- Wait for me, played within about a second of opening a score, could stop at "Too many requests": tools get about
  ten requests a second and opening a score uses most of them. `<lab-sheet>` now waits a moment and asks again,
  as `lab.memory` does. The fault was there before this branch; the loop test failed 6 of 16 times on it, then
  passed 24 of 24.

**Checks:** 334 Worker tests and all unit tests pass, the six that failed on the PC included (Windows paths).
Browser: the score, Song Studio, Stop and shelf specs, with `score-player-cursor` in WebKit, 68 passed and 7
skipped (they need a local Worker). `e2e:changed` widens to 1,094 tests because the SDK changed; it was stopped at
544 passed, none failed, to leave the Mac to a landing. The three separated-song tests pass here, so on the PC it was
time. "MuScriptor on this computer: asked" passes too (6 s, and with the browser slowed 6 times); slowed 25 times it
fails because the app stops a tool that hasn't answered for 4 seconds. That is the likely cause on the PC, not proven.

**Not proven:** a real phone, and nobody has listened ([C29](../../human-tasks.md#c29)).

**Seen, not changed:** on a touch screen Song Studio is 604 px tall against its test's 600 (the old code too); a
count-in before a pickup counts whole bars, then the pickup.

**Next step:** land it: `npm run land -- sandbox,worker,app "Score Player and Song Studio: nine sheet music
improvements"` (the Worker only for the AI builder's copy of REFERENCE.md and the template list). Then Bryan does
C29. Then the next wave: A17 first, by itself.

### 21 December 2026 — Song Studio: separating is free with daily limits, no credits (Claude Opus, side session)

Bryan (voice call, 21 Dec): no Song Studio feature is paywalled any more. Same branch as the Stems solo change
below, its own commit; parts worker and app.

- **Worker** (`apps/worker/src/song-studio/stems.ts`, `app.ts`, `config.ts`): a use is one song separated (a ticket, the step
  that costs Modal time); notes written on the device don't count. Per UTC day: signed out 2 per browser id and 2
  per network (IPv4 or IPv6 /56), so clearing localStorage on the same network doesn't start over; signed in 10 per
  account; everyone together 50 (failed songs too), refused with "Free separations are used up for today. Try
  again tomorrow." Each check is one `INSERT … SELECT … WHERE` so two requests can't both pass. A failure reported
  by the service gives the person's try back; an unreported ticket after 10 minutes. Nothing is charged: an old
  app's `expect: "credits"` is ignored, and a song paid for before the change gets its held credit back on its
  report. Settings `STEMS_VISITOR_PER_DAY`, `STEMS_ACCOUNT_PER_DAY`, `STEMS_ALL_DAILY` (new names, so an old
  `STEMS_*` value can't change meaning). No D1 migration, no Firestore change. `/free/offer` stems is now
  `{ perDay: 10, visitorPerDay: 2 }`.
- **App:** the player says "N of M free separations left today (without an account)"; the credit price, "Separate
  for 5 cents" and Buy credits are gone (`MediaPanel.tsx`, `stems.ts`, translations in five languages).
- **Docs:** feature doc's limits table, the plan's old rule marked replaced, spend.md, human-tasks A33.
- Tests: worker "Song Studio stems: free a day at a time, no credits" (14: the 2 and 10 a day, clearing the id,
  midnight UTC, the 50 for everyone, failures, old paid holds given back, the public offer), `stems.test.ts`, the
  Song Studio e2e mocks.

**Next step:** after it is live, separate a song signed out on the live site and read the count.

## Recent lines

- 29 Dec — The Worker's files grouped into folders, live (`a9d1c4ca`): [plan](../../plans/code/folder-grouping.md).
- 28 Dec — My files sync: plan checked against the official docs, and step 1 (the sync engine, `files/sync/`, flag `filesSync` off) built on `claude/my-files-sync-215bb3`, not landed. 104 tests, plus 3,640 random two-device runs with nothing lost.
- 29 Dec — Admin › Docs says how old its docs are, live (`bd405f05`). Next: Bryan looks at [docs-date](../../test-later.md#docs-date).
- 29 Dec — Looper live (`3a709363`): AirPods microphone, count-in on one clock, the loop taken out of speaker overdubs, presses lost in Safari ([AirPods](../../log/songs-and-sound/2026-12-28-looper-airpods.md), [speaker](../../log/songs-and-sound/2026-12-28-looper-speaker-bleed.md)). Not confirmed on a phone. Open fault: if the sound pauses while the app answers Play, the click stays apart from the loop until Stop. Next: a TestFlight build with Bryan's OK, then [C30](../../test-later.md#c30). Detail in `98973c3a`.
- 28 Dec — Release scripts work on Windows, and an interrupted landing is finished by the next one (`land-pending.json`), landed 29 Dec (`02684f38`). Next: the PC's own steps ([setup](../../setup.md#releasing-from-windows), [D13](../../human-tasks.md)); the first real deploy with these scripts.
- 28 Dec — Image style: Bryan picked B, the method-book engraving, and all 26 template cards are drawn ([plan](../../plans/product/image-style-test.md#the-full-template-set-in-style-b)), 416 of 1,030 Recraft credits. Live since 29 Dec 00:50 UTC: on the Templates page, home cards and practice pages (`art/engraved.ts`). New tools' pictures: see Latest.
- 21 Dec — Full entries for 20 and 21 December are in the [archive](handoff-entries-2026-12-21.md).
- 21 Dec — Sixteen new free sounds under Settings › Instrument sounds, and ten orchestral instruments from VSCO 2 CE with soft and loud layers. Next: Bryan listens to them.
- 21 Dec — Looper: four fixes from Bryan's phone test ([log](../../log/songs-and-sound/2026-12-21-looper-four-fixes.md)), in iOS build 43. Next: Bryan's [C27](../../human-tasks.md#c27).
- 21 Dec — Instrument sounds: choose each instrument's sound under Settings (`claude/sound-choices`, live): every past sound kept in `sets/`, guitar defaults to the recorded soft takes. See [band-sound.md](../../features/tools/band-sound.md#instrument-sounds-settings).
- 21 Dec — Chord Play-Along: Next chord, extension buttons, Ready-made shows its pick, Random progressions (template 13, app). Next: Bryan on his phone; the AI builder's copy is still the old picker.
- 20 Dec — My files: the account remembers the website's folder (`UserSettings.filesFolder`, `files/remembered.ts`). Next: Bryan's report after a cache clear.
- 21 Dec — Song Studio separation is BS-RoFormer only, Demucs gone (Modal `practice-lab-stems` v8). Next: Bryan separates a real song signed in.
- 21 Dec — Song Studio writes a separated song's band part by part (`takes=`), Modal notes redeployed. Nothing left.
- 21 Dec — `land` rides a merge train and resolves HANDOFF.md/rollback-row conflicts. Next: watch `land.jsonl` for `train` lines.
- 20 Dec — Page shimmer (`PageShimmer.tsx`), none on pages with a frame. Nothing left.
- 21 Dec — U8 one press does it: live since the 19 Dec 21:19 UTC release (`ebb83871`); its missing log written ([2026-12-18-u8-one-press](../../log/tools/2026-12-18-u8-one-press.md)), resume file moved to done. Nothing left.
- 20 Dec — About page wider on desktop: from 861px up /about is 1120px wide (hero beside a bigger drawing, cards in rows of three), CSS only in global.css (`.about-wide`), landed with the app part. Nothing left.
- 21 Dec — Agensi developer skills (Codex, `codex/agensi-docs`): three free developer skills submitted for review; next, check Creator Studio after moderation.
- 20 Dec — Song Studio: separate first, then notes? Measured on the eight band songs (bass and drums out is best; keys F1 0.63 → 0.80); Bryan decides whether to build it, after BS-RoFormer goes live. See tests/bench/band/README.md.
- 21 Dec — Admin directory and navigation live on app `d58ae3d7` (merged `49352163`). Next signed-in check is the workspace in Modal → Usage and billing. Details in `d865cd55`.
- 21 Dec — My files as the hub, the matching-file chooser and `lab.files` (`357a8d6e`). Desktop folder and Safari checks in `a6219ac0`.
- 20 Dec — Subtle page glow (`PageHeader glow=…`, `.page-glow` in `global.css`) on the main pages, live (app, `a737e870`). Next: a real-iPhone look in dark mode. Detail in the commit before `a737e870`.
- 20 Dec — Test-trim tool bugs (Timing Trainer listener leak, Loop a Passage keyboard resize loop, Rhythm Reading 1 px) and Polyrhythm Tap / Staff Reader phone fit, live on `7145e705`. Next: Song Studio's test cut. Detail in `c47090dd`.
- 20 Dec — Song Studio: Notes by MuScriptor live on `7145e705` (merged `0f163762`; Modal `practice-lab-notes`, free with caps, off switch `NOTES_MONTHLY_MAX`). Waiting for Bryan's live test; BS-RoFormer separation left uncommitted on `claude/muscriptor-local`. Detail in `9ea7e802`.
- 20 Dec — Bryan's decisions on section E of the task list, written under each item in
  [docs/human-tasks.md](../../human-tasks.md); eight items queued for their own branches. Detail in `4e040510`.
- 21 Dec — Land queue, landed as `4ae8851f`: `npm run land -- <parts|none> "<what>"` is the only way onto main (one
  landing at a time, release checks once on the landed commit, counted from the last passing release; one release
  suite at a time). On a branch run only `npm run checks` and `npm run e2e:changed`. Watch `land.jsonl` and
  `checks/flaky.log`; a full suite alone on a quiet Mac hasn't been timed yet (expected about 15 min).
- 20 Dec — Codex's [Aria sheet-music plan](../../plans/songs-and-scores/aria-sheet-music.md): 34 decisions by reach, the last
  seven studies; no product change. Next for Bryan is [E32](../../human-tasks.md#e32).
- 20 Dec — Test trim round 2 merged as `ba9b26ee`, full release checks passed. Song Studio test trim remains.
  The tool issues it found were addressed in `ea2311f8` and merged in `a0a7d4b2`. Prior detail in `33d9915b`.
- 20 Dec — Template round 4 (releases A and B) live on `62f462fd`: seven tools off the list, reworked templates, automatic sound check, every tool fits a phone. Left: Polyrhythm Trainer in Tap mode and Staff Reader after a wrong interval run ~56/~65 px past a phone screen; Key Signatures' grand-staff answers want a real-phone look. Detail in `80ae5c5f`.
- 20 Dec UTC — Test throughput merged (`c8085aeb`): heavy.sh load gate, suites size themselves (2–6 workers), failures rerun alone; watch `checks/flaky.log`. Detail in `f5cdc45f`.
- 20 Dec — Song Studio: Stems screen, MuScriptor (private, CC BY-NC weights), ringing notes on three branches in `~/Developer/pl-stems-view` (`claude/song-sustain` → `claude/stems-view` → `claude/muscriptor-local`), not merged; Modal service not deployed (E31.3). Detail in `793781b9`.
- 20 Dec UTC — Test trim merged (`claude/trim-tests`): smaller bench runs in the suites, no unit timeouts, five duplicate browser tests gone; larger cuts wait for the template refactor ([report](../plans/code/test-trim.md)).
- 20 Dec — Mic on every AI prompt and Customize with AI in the tool bar (`claude/voice-input`), released in the 20 Dec Library merge (`8beb70bd`). Not yet tried with a real voice in Safari or on an iPhone. Detail in `5068f61c`.
- 20 Dec UTC — Release checks run only the browser specs a change can reach (`scripts/release-select.mjs`); full suite when the map can't be trusted. Branch `claude/release-affected-tests-ef24d3` (since merged, `8acaa9f5`). Detail in `667e0297`.
- 19 Dec — New look, shorter pages, drawn tool pictures, live on `55b65ec5`; Community card fix `68a93b42` was
  waiting for its app deploy. Detail in `f7aa7357`.
- 20 Dec UTC — Codex's [live-band rhythm research](../../proposals/tools/live-band-rhythm.md) (report only).
- 20 Dec UTC — Guitar and ukulele chord shapes live on `0822a9e0`, golden path 21/21. Bryan's guitar check
  and the latency test notes are in `5925f75b`.
- 20 Dec UTC — Codex wrote [the Song Studio plan](../../plans/songs-and-scores/song-studio-transcription.md). Local fixes first,
  no spending or model distribution. The two timing probes are in `032c4cbe`.
- 20 Dec UTC — Song Studio Stop works during lead-sheet sample loading, live on app `17dddc29`.
  Phone build 42 is pending. Test details and prior open items are in `36fccdbb`.
- 19 Dec: Song Studio release B live on `ef0219b3` (T3 Code): one chord namer for the SDK, one instrument written
  as held chords, Play plays the page. [Feature note](../../features/tools/song-studio.md),
  [note-model research](../../proposals/tools/note-models.md).

## Moved here on 31 December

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
  "Add them here"; only that copies them to the new Drive ([how](../../plans/product/my-files-sync.md#steps)).
- **A folder that can't be read:** an earlier account is forgotten only when its folder is surely empty, and never stops today's Drive from
  opening. Deleting the account waits instead, because files could be lost.
- **The settings count:** `scripts/release/worker-settings.mjs` now has the 17 secrets that are live, by the names Bryan listed. The two for the live lessons'
  relay aren't set ([D1](../../human-tasks.md)); they are counted as still to come. The total stays 52.

**Next step:** land it after the leftovers branch. The Dropbox branch merges both; `EarlierFilesNotice` takes the service's name.

### 29 December 2026 — Signing out offers to remove the files that stay (Claude Opus, side session)

Branch `claude/offer-to-remove-leftovers`, part app. Bryan's choice for My files with Google Drive on a shared computer; Drive is still off.

- **What changed:** when signing out leaves files in the browser, a note says how many and why, that removing them can't be undone, and offers
  Keep or Remove from this browser. Nothing goes by itself, and Drive is never touched ([how](../../plans/product/my-files-sync.md#steps)).
- **Two gaps closed with it:** the note came only after a reload when somebody signed out offline, and not at all after disconnecting Drive.
- **Nothing changes for anyone who never connected Drive.**

**Next step:** land it (part app). The Dropbox branch changes the same files and merges this one.

### 30 December 2026 — Offline, a page says it needs a connection instead of going blank (`claude/offline-no-reload`, Claude Opus, side session)

**What was wrong:** with no network, opening a page whose code wasn't loaded yet made the app reload itself, as it does
after a deploy. The browser then showed its own blank offline page, and a running tool was gone.
**Now** (`app/chunk-recovery.ts`): nothing reloads while the browser says it is offline. The page shows "This page needs a
connection. It opens by itself when you're back online." and reloads its address once the site answers, never during a live lesson. Page
help and the dialogs say so in the banner, with Reload once online. After a deploy everything works as before.
**Tested:** `offline-page.spec.ts` and `offline-page-webkit.spec.ts` (both failed on the old code), unit tests, and the offline, stale-chunk
and help specs. **Not covered:** a network that is on but gets nothing through (`navigator.onLine` says yes): that still reloads, as before.
**Next:** review, then land with part `app`. No Worker, sandbox or data change.

### 30 December 2026 — Every stop always works (Claude Opus, side session)

Branch `claude/stops-always-work`, part app, cut from `claude/tuner-mic-stays-on` (the entry below). Not landed.

- **What was left:** "Stop recording" in Song Studio and Video Loop Practice, and pausing or hiding a song or video, could still be refused in
  a second with more than ten requests. All are now always answered (`STOPS` in `sandbox/controller.ts`). Play, open and seek are still refused.
- **A stop that fails anyway** (no answer, an older app) is no longer silent: both tools go on showing the recording and say "Still recording.
  Press Stop again." Their version numbers stay: saved copies get the app's fix without an update.
- **Tested:** unit tests that fail on the old code; a browser test in `media-open.spec.ts` for the message.

**Next step:** land it (part app), with or after the branch below.

### 30 December 2026 — The microphone goes off when you turn it off (Claude Opus, side session)

Branch `claude/tuner-mic-stays-on`, part app. Not landed. In the tuner's Drone, turning "Measure my notes" off sometimes left the
microphone on (`chromatic-tuner.spec.ts:389`, failing now and then since 20 December).

- **Cause:** the app answers a tool ten requests a second. Saves, starts and stops within one second used them up, the request to turn the
  microphone off was refused ("Too many requests"), and nothing asked again. The traces of two failed runs show it.
- **Fix:** requests that end listening or recording (microphone, MIDI, a take, the Looper) are always answered and never counted
  (`onlyStops` in `sandbox/controller.ts`). It was the same for every tool that listens, so they are all covered.
- **Tested:** a unit test and a browser test that fail on the old code. `packages/sdk/src/input/pitch.ts` and `sandbox/input.ts` are untouched
  (`claude/tuner-vibrato` is changing the first).
- **Left:** starting the microphone in such a busy second can still be refused; the tool then says so and the microphone stays off.

**Next step:** land it (part app).

### 30 December 2026 — Staff Reader's Scales always fits a phone (`claude/note-reader-fits-phone`, Claude Opus, side session)

- **Why:** `phone-fit.spec.ts` "note-reader in scales" failed now and then. The page was at fault: it picks a scale at random, and one on ledger
  lines drew a taller staff. Of 30 openings, 25 had 4 to 5 px to spare and 5 ran 1 to 4 px past the screen (C♯ minor was the tallest).
- **What changed:** on phones the staff keeps one height in Scales and a taller scale is drawn a little smaller, so the answers don't move
  between scales either (template version 14). The grand staff is as before.
- **Test:** "note-reader in scales keeps its height and fits, whatever scale is drawn" draws the lowest and highest on purpose.

- **Run on the Mac (muted):** 30 openings all end 3 px above the bottom of the screen; the two scales tests passed 20 times each in a row; the 48
  tests of `note-reader` and `phone-fit` that name a reader passed; the new test fails on the old page. Not measured: the grand staff.

**Next step:** `npm run checks` hasn't run on this branch (the Mac was kept quiet for a landing). Then review and `npm run land -- worker,app "Staff Reader's Scales always fits a phone"` (`land` checks the parts).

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

### 30 December 2026 — Teachers' links and unsent recaps (Claude Opus, cloud session)

Branch `claude/teacher-links`, part app, not landed. Two repairs of TE1 ([plan](../../proposals/practice-and-lessons/teaching-assignments-and-reminders.md)).

- **Links:** one drill and the whole routine each keep their own link; sharing one no longer writes over the other.
- **Recaps:** one that doesn't reach the teacher says so, with Try again, and the note and results stay, also after a reload.
- **Checked:** `npm run checks`, 79 browser tests here and on GitHub, and `tests/live/teacher-links.spec.ts` on the emulators.
- **Known gap:** a drill taken out of the routine keeps its link, and the panel can't stop it
  ([where](../../code-architecture/06-web-app.md#routines)).

**Next step:** on the Mac, `npm run test:e2e:live -- teacher-links --project chromium`, then land.

### 30 December 2026 — The tuner follows a wide vibrato (Claude Opus, cloud session)

Branch `claude/tuner-vibrato`, LI1 of [better listening](../../proposals/tools/better-listening.md#the-vibrato-fault-li1). Not landed.

- **What changed:** only `packages/sdk/src/input/pitch.ts`. When the 8192-sample window has no one period, short pieces of it are
  read and averaged, so a swing gives the note being sung. Slides, steps and noise still give nothing. The microphone window
  is as it was.
- **Not the plan's single short window:** that follows the swing, and the tuner then showed a wrong name 31% to 60% of the time at 100
  to 160 cents. The table and what is left out are in the proposal.
- **Same as before:** every reading the old code gave. **Costs:** a window with loud noise or wide vibrato takes two to two and a half times
  as long as it did, still less than a steady note's; a fast trill reads between its notes a little more often.
- **Not tried:** a real singer or a phone.

**Next step:** land it, parts `sandbox,app`; then [vibrato](../../test-later.md#vibrato) with a singer.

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
  browser's own folder. [Plan](../../plans/product/my-files-sync.md#automatic-and-no-folder-to-pick).
- **Off twice:** flag `filesSync`, and `CLOUD_SYNC = ""` in `wrangler.toml`.
- **After the Worker split and the shared retry** (main `84a4d518` merged in): Drive's requests go through `apiFetch` ([retries](../../retries.md)).
- **Migration and code go together:** `deploy.mjs` runs waiting migrations before every Worker deploy, so once this is on `main`, any
  Worker release would run `0026`. `land` asks for `--bryan-ok`. It only adds two empty tables.
- **Nothing for a person to test** while Drive is off.
- **No file is lost at sign-out,** and deleting an account drops Google's key first ([what was fixed](../../plans/product/my-files-sync.md#steps)). Browser
  tests haven't run on these fixes.
- **Browser tests before them,** on `216d6fc7`: on GitHub 960 browser tests, the three Drive ones included; on the Mac the 13 WebKit specs
  and 4 tests it left (150 passed; `phone-fit.spec.ts` "note-reader in scales" failed once, 8 px, then passed 5 of 5 alone). The Drive
  tests also pass in WebKit with a normal profile (`scratch/drive-webkit/`; [why](../../gotchas/testing.md)). **Not yet:** the real Drive.
- **With Drive never on, signing out and deleting an account do what they did before:** `apps/web/src/files/connect/account-files.test.ts` runs
  main's own code beside today's and compares the files left and the calls made (no connection, late or missing flags, Drive code
  that can't load). The steps are in `files/connect/account-files.ts`.
- **Step 1 alone** (the engine, nothing calls it) is commit `9dfd009d`, part app.

**Next step:** land switched off. Bryan said yes on 29 December, migration `0026` as it stands included. Before Drive is switched
on, two choices wait for Bryan ([plan](../../plans/product/my-files-sync.md#steps)). Then Bryan tries the real Drive, on his account only. The privacy wording is approved ([A34](../../human-tasks.md#a34)): put it in the policy with the change that turns Drive on.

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
- **The research behind it:** [speed after the first load](../../proposals/website-and-phone/speed-after-first-load.md). Pages and typing are quick; the
  waits are in the tools. Next there: a tool's code downloads again at every opening (after `faster-first-visit` lands), and
  Song Studio hears a song again from the start each time.

**Next step:** Bryan tries [first-key](../../test-later.md#first-key).

### 29 December 2026 — The Worker's app.ts and its tests split by area (Claude Opus, cloud session)

### 30 December 2026 — Files grouped into folders: the staff pages (Claude Opus, cloud session)

Bryan asked for every crowded folder to be grouped into subfolders. The Worker is live; this is the second, on `claude/group-admin`, parts
`worker,app`. **Not landed.** Moves and path fixes only, and one small fix.

- **Where the staff pages' files are now:** `apps/web/src/admin` has `people/`, `money/`, `system/`, `docs/`, `pictures/`, `models/` and
  `sound-review/`; the shell they share stays at the top.
- **The rest:** [folder-grouping.md](../../plans/code/folder-grouping.md) has the order and what each folder waits for. The places are in
  `scripts/group-folder.lists.mjs`, and `scripts/group-folder.mjs` moves a folder and fixes its paths, so each is redone on the newest
  main when its turn comes.
- **Fixed on the way:** Admin → Docs lists `apps/mobile/README.md`, which it always meant to.
- **A branch that changes the staff pages:** git follows the renames; new files and import lines are fixed by hand.

**Next step:** on the Mac, review, then `npm run land -- worker,app "The staff pages' files grouped into folders"`.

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

### 30 December 2026 — A monthly pool of free builds for anyone, on when it lands (Claude Opus, cloud session)

On `claude/free-builds-grouped` (it replaces `claude/free-builds-for-anyone` and `claude/modest-brahmagupta-duldlf`), parts **sandbox,worker,app**. **Not landed, nothing live.** [The plan](../../plans/ai-and-money/monthly-build-pool.md) has Anthropic's
terms with links, the limits and why, and the switch-on steps. Bryan's Claude plan comes with $100 of API credits a month; the tool
builder spends those first, for anyone, and is as today once they are gone.

- **Worker:** `src/build-pool/` calls Anthropic itself (new dependency `@anthropic-ai/sdk`), sets $2 aside for each run and settles to the real cost;
  `/free/generate` asks it first. Off, or in any trouble, the same request goes on by today's rules (tested for each kind of trouble).
- **App:** a visitor can build while there is room, keeps the tool in the browser and takes it into an account; Pricing and "How free AI
  works" name the pool only while it is on. Admin › Money has "Free builds for anyone".
- **Changed even while it is off:** the About FAQ, the build guide and the page-help facts no longer say every free build needs an account.
- **Not tried:** the real Anthropic (no key, no paid call). The builds-per-$100 figure is an estimate.
- **Reviewed with main's bug hunt merged in:** the pool is a row in `ai-payer.ts` `availability()`; credits follow the pool and the account's own free builds;
  one network may cost at most $10 a month (`POOL_NETWORK_USD`; Bryan, 31 December), about 12 builds, and a free fix it can't pay for gets a plain word in the Workshop, not an error; a visitor can collect a tool after a reload.
- **Rolling the Worker back** is safe with migration 0027 in place (two tables the old one never reads), but the old one doesn't do the 35-day forgetting:
  if it stays back for more than a few weeks, empty `person` and `network` in `pool_runs` by hand.
- **Privacy page and About FAQ** now name Anthropic and the 35 days; the Worker's daily job does the forgetting, pool on or off.

- **Later on 30 December:** the cloud branch's newer merge and today's main are in. A fix that names no purse is free when the pool made the tool, and otherwise goes to
  the person's credits on the model they chose. Prices checked again on Anthropic's page.

- **31 December:** brought into the grouped folders on top of bug hunt rounds 2 to 4. Someone with a key of their own goes on to it, never to credits, when neither the
  pool nor their free builds can pay; a signed-out visitor's key works the same way (`free-then-key.ts`).
- **Migration number:** `claude/brave-hypatia-pncnoy` (background builds) has a 0027 too. Whichever lands second takes the next free number:
  [how](../../plans/ai-and-money/monthly-build-pool.md#if-0027-is-taken).
- **Later on 31 December:** bug hunt rounds 5 to 9 merged in; only round 5's translation files overlapped.
  The pool's own requests load when first needed (`services/ai/build-pool.ts`). Then the lighter practice pages and Song Studio's models for each part.

**Next step:** the main chat merges what lands before it, then lands `sandbox,worker,app` with Bryan's words of 31 December in `--bryan-ok` (by voice, passed on
by the main chat): "Yes, it should, but it shouldn't be 30 from any one network. It should be like 10 from any one network." The migration hasn't run.
**Landing it switches the pool on:** the notes say Bryan stored the key and has the credits in an organization that can't be charged, so `POOL_LIVE` is
"true". Then one signed-out build on the live site, compared with the Console ([A36](../../human-tasks.md#a36)): the first call to the real Anthropic.
If it goes wrong, `POOL_LIVE = "false"` and land `worker`.

### 30 December 2026 — Song Studio: a model for each part, on Bryan's Mac (`claude/dettato-notes`, Claude Opus)

Bryan picked E31.4 (b), then asked for Auto to use the best model measured for each part, with others to choose in Song Studio's settings.
`services/transcription/trial.sh` starts it with a page to hear them in step ([README](../../../services/transcription/README.md#a-model-for-each-part-30-december-2026-never-deployed)).
The release is under Latest at the top; what follows was measured on the way. The live site shows no choice of models: only a server on this computer, with a development build, offers models (init's `mediaModels`).

- **Auto, Bryan's choice by ear** (30 December, version 6 of the Hozier song): Tsumugi for keys, tune, bass and drums (the drums went to MuScriptor on 31 December, by our tests); Dettato for guitar. The voice, which Bryan left to
  our tests: MuScriptor on the whole song (0.69 on real songs, Dettato 0.54), and Dettato when it hears no singer, as for Hozier. On the bench's real songs: 0.666, the Auto before it 0.662. One table: `AUTO` in `part_models.py`. The beat is MuScriptor's.
- **Tried with the real models:** every one offered ran on the neo-soul track (2 min). Electric piano: 254 notes today, 402 Dettato, 258 Tsumugi,
  167 Transkun. Which is best is for Bryan's ear; no written score of it exists. That track has no guitar, voice or tune, so those models were only shown to run.
- **Known:** an electric piano or organ the splitter leaves out of the piano part may be written worse than today.

- **Bryan's ear before that (neo-soul track):** Dettato for keys with Tsumugi for bass and drums.
- **Bar lines on the written page, corrected** (30 December, late). The earlier note here ("neo-soul starts every bar two beats off, Tsumugi's drums move none") was wrong: the
  test scripts left out the notes' `velocity`, which the app always sets (0.8, `local-parts.ts`). Measured again as the app writes it:
  - Neo-soul: right with any drum model (0.98 to 0.99 against the tracker's bars).
  - Hozier: Tsumugi's drums give 62 beats a minute, as the tracker hears it, MuScriptor's 124. From about 2:25 the page follows the band. From 1:00 to 2:25 it doesn't (drum hits on the
    written grid 0.30, with the tracker's beats 0.81; 1 is always, 0 is anywhere).
  - 11 real songs (`tests/bench/specialists/bar-lines.ts`, no model): the page's own beats follow the band in most: 0.87 with today's drums, 0.81 with Tsumugi's. The difference is mostly RWC_P034, which
    Tsumugi's sparser drums (177 hits, MuScriptor 447) turn from 186 beats a minute into 124. RWC_P055 starts its bars two beats off, tipped by where the test clip was cut.
  - So Tsumugi's drums can move the bar lines (also 99 % to 73 % on the four band scores). MuScriptor's drums setting the beat while Tsumugi's are written would put
    RWC_P034 right, but give Hozier 124 again, not the tracker's 62: no clear gain, so not built. Measure the tracker's beats first.
  - The tracker's beats on the page: not measured beyond the two songs; the 11 need a model run. Shipping them is Bryan's call (E30.2).

- **The page has every version ready** (Bryan asked, 30 December): each song's combinations are written once (`Song.every`, `POST /every`) and the
  page offers the ten likeliest (`best`; 864 were too many to hear; tested on 47 songs, [Picking ten](../../../tests/bench/specialists/README.md#picking-ten)); any other mix is under Change one part yourself. Only the neo-soul and Hozier songs are on it (Bryan's choice); the two RWC songs are in `off-the-page` beside them.
  Fixed on the way: Transkun failed whenever Tsumugi had loaded first.
- **Hozier's voice:** both MuScriptor ways wrote no voice notes on the whole five-minute song; Dettato wrote 196 and Tsumugi 81. Not explained.

- **Reviewed 30 December, one bug fixed:** Dettato chosen for the keys or the tune, where Auto has Tsumugi, and failing left that part empty; now Auto's model writes it (`test_part_models.py`).
- **Checked:** `npm run checks` passes on `2bc0330b`, which has `claude/stem-loudness` up to `8dec9d0f` merged in.
- **Unfinished:** the bar lines (above); the browser tests since the voice commit; a listen with the notes' loudness; the private DeFormer
  trial has no result. How to go on, with the commands: `scratch/split-specialists/HANDOVER.md` in the main checkout (git-ignored).

### 31 December 2026 — Bug hunt, round 5: the faults that lose people's work (`claude/bug-hunt-saved-work`, Claude Opus)

Six faults of the fifth reading, each with a test that failed first. What was wrong and why it was missed: [Round 5](../../plans/code/bug-hunt-2026-12-30.md#round-5).

- **To know:** a waiting save (`services/tools/offline-progress.ts`) now carries `base`, the account's copy it was made from, and `bestOfBoth` merges against it.
  A backup reads through `fromServer` (`services/firestore.ts`): a new kind of stored thing goes in `parts` there. `lowerTags` (protocol) is for finding tags in HTML,
  never `toLowerCase`. No migration, rule or limit changes, and nothing stored is deleted.
- **Next:** land parts **sandbox,worker,app**. Then the Stripe refund on its own branch, the other shares of round 5, and round 6.

### 31 December 2026 — Bug hunt, rounds 3 and 4 (`claude/bug-hunt-rounds-3-4`, Claude Opus)

Rounds 3 (138 findings by eight fresh readers) and 4 (about 150 by eleven), nearly all fixed, brought into the grouped folders as one branch and landing. It replaces
`claude/bug-hunt-round-3` and `claude/bug-hunt-round-4`. What was wrong, why it was missed and what is left on purpose: the hunt's
[Round 3](../../plans/code/bug-hunt-2026-12-30.md#round-3) and [Round 4](../../plans/code/bug-hunt-2026-12-30.md#round-4).

- **To know:** stored AI results are deleted after a day, and with their account (Bryan's yes). Every kept browser database opens again after Safari
  closed it (`services/kept-database.ts`: use it for new ones). Microphone and MIDI times now take off the output delay the browser reports, and takes made along with
  something the headphones' delay: undo `72aa44e8c` if good playing is judged early. The band counts the meter's own beats. In a live lesson a guest takes the seat on Join.
- **Checked:** `npm run checks` and `npm run test:rules`. Not run on the branch: the browser tests (`land` runs them all), anything by ear or on a phone.
- **Next:** land parts **sandbox,worker,app**. Then round 5, a full broad pass.

### 31 December 2026 — Song Studio: a visitor on a slow connection is asked what's playing too (`claude/song-studio-late-offer`, Claude Opus)

Found on the live site: the tool learned that MuScriptor is on offer only as it started, and the Worker's answer beat that by 0.1 s. When it came
later the visitor was never asked, and got the plainer notes. The app now tells a tool that is running (`media-parts`), and it asks while the song is
still being written down ([how](../../features/tools/song-studio.md)). Asking sends nothing; the free limits are as they were. Parts **sandbox,app**, in that
order: an older sandbox drops the message. Tests: "late" in `song-studio.spec.ts`, which need `E2E_FREE_API=https://free.test`.

**Next step:** land it, then `node scratch/live-check-loudness/asked.mjs <mp3> late` on the Mac should say "asked: true".

### 30 December 2026 — Song Studio: the notes play as loud as they were (`claude/stem-loudness`), live (`d9315fd8`)

In a separated song each note's loudness is measured in its own part and the score plays by it ([how](../../features/tools/song-studio.md)); checked on the
live site on 31 December. **Next step:** Bryan listens; a song written before it plays evenly until its notes are written again. Not built: a song that
isn't separated, and the lead sheet's chords, still play evenly.

### 30 December 2026 — Every crowded folder is grouped by subject (`claude/group-services`, Claude Opus, two sessions)

Bryan asked for all the folders, not only `services`. Moves, the paths that follow them, comments and docs; no code changed. Parts
**sandbox,worker,app** (the protocol's paths reach all three).

- **What:** `services`, `library`, `files`, `app` and `sandbox` in `apps/web/src`, `packages/protocol/src`, `scripts` and `tests/e2e`.
  Commands people type stay where they were (`scripts/land.mjs`, `checks.mjs`, `heavy.sh`). Where a file went, and the proof: [the plan](../../plans/code/folder-grouping.md).
- **Unfinished branches:** don't merge `main` into them. A new branch from `main`, then
  `sh scripts/group-folder-redo.sh branch <old branch>` ([how](../../plans/code/folder-grouping.md#a-branch-from-before)). Tried with bug hunt rounds 3 and 4.
- **Checked before landing:** compared file by file, only paths differ; the same tests are found. `land` runs the full browser suite.

**Next step:** bug hunt round 3, free builds and the other unfinished branches come over as above. Once none has files in the old places, delete the
three `scripts/group-folder*` files.

### 30 December 2026 — Page polish, second batch (`claude/page-polish-batch-2`, Claude Opus, side session)

Cut from the first batch (below), after bug hunt round 1. Parts **sandbox,app** (six tools' files and the shared tuner's look changed).

- **Two shared causes.** A link that looks like a button ignored its size and look (`a.button` outranked `.button-sm` and `.ghost`), so rows were
  uneven all over; and every page centered itself at its own width, so titles jumped sideways between pages. Both fixed in `global.css`.
- **Live lessons** had lost the gaps in every row (a class name made private by its stylesheet: `docs/gotchas/app-sdk-tools.md`).
- **Pages:** no big dash where a tool has no ratings; Settings' No AI box; Share beside Start and Delete on a routine; one bright button on the
  calendar; the YouTube library's search and filter in one row; "?" in the app's bar in line with the page.
- **Tools:** the tuner's note over its needle and its buttons centered; the metronome's tempo word on BPM's line; the Looper's Click in the middle; the Ear
  Trainer's two or three answers fill the row; Chord Play-Along's chord kinds as high as their neighbors; Groove Pads' Tap tempo no longer cut off
  in the editor.
- **Checked** with bug hunt round 2 merged in: `npm run checks` passes; `npm run e2e:changed` 1,193 passed, 1 failed (one lost click in `ear-review.spec.ts`,
  which then passed 18 of 18 alone). The phone home page and the tuner were looked at again.
- **Left:** "drill" and "step" name the same thing on different pages; Discover and profiles (hidden); most iPhone app pages not looked at.

**Next step:** land both batches from this branch with `sandbox,app`; then the pages under Left.

### 30 December 2026 — Page polish, first batch (`claude/page-polish-a7dd68`, Claude Opus, side session)

Bryan asked for pictures of every kind of page (desktop, phone, iPhone app) and for whatever looks uneven or odd to be fixed. Pictures and the
numbered findings are in the main checkout's `scratch/page-polish/` (`findings.md`, `before/`, `after/`). Part **app**; one line needs an iPhone build.

- **Fixed:** a tool's bar has buttons of one height; the editor's gear stands beside the main button and the buttons under it share a width; Your tools'
  file buttons are equal on phones; the phone footer lines up with the page; a tool in no list has no dead Previous and Next; Templates lost
  its TIME / RHY pills and its "Library /" line, and can clear a search; space between paragraphs on Terms and Privacy (no word changed); Guides'
  cards; "What it trains" folds like "How to practice"; a routine's steps and timer on phones.
- **iPhone app:** iOS drew a grey smudge behind the clock (its scroll-edge effect). Off in `CapacitorView.swift`; seen gone in the Simulator, not
  on a real iPhone. It reaches people with the next app build.
- **Tests:** `page-polish.spec.ts`. To photograph every page again: `scripts/shots/polish.config.ts`.
- **Left:** most iPhone app pages, and dark mode on many pages. It lands with the second batch (above), which was tested with it.

### 30 December 2026 — Bug hunt, round 2 (`claude/bug-hunt-round-2`, Claude Opus)

Round 1 is live (`68edb964`), and so are the private and Dropbox fixes; all of main is merged in here. About 180 findings, nearly all fixed; what was
wrong, why round 1 missed it and what is left on purpose: [the hunt's Round 2](../../plans/code/bug-hunt-2026-12-30.md#round-2).

- **To know:** "free" with an own key uses free AI, then the key, never credits (the app sends `ownKey`; either part can go first). Offline, a tool's saves go on
  after 4 seconds and public ones are refused. Guitar and bass from Guitar Pro and text tab are written an octave up, as they are read. A migration on its own now needs part worker.
  Progress saved on two devices is told apart by what each device last read or sent (`seen` in `offline-progress.ts`), not by the time.
- **Reviewed** by three fresh readers of the whole diff: 15 faults in the fixes, all fixed.
- **Checked:** unit tests only. Not run: `npm run checks`, the browser tests, anything by ear or on a phone. By reading, no browser test expects wording that went. The iPhone
  and Android file changes aren't compiled; they go out with the next app build.
- **Landing log:** docs that land beside a train, and a release finished by landing again, are logged with the commit main ends in, so the push check takes them.
- **Next:** land parts **sandbox,worker,app**. Then round 3, a full broad pass.

### 30 December 2026 — My files: an empty folder goes with its last kept file (`claude/dropbox-empty-folder`, Claude Opus)

**Live** since 31 December, 01:08 (merge `9c37d1a5`, app `7528e178`). Part **app** only; Dropbox is still staff only.

- A folder deleted in Dropbox stayed in My files as an empty one after its kept files were deleted here. It now goes with the last of them, unless anything
  else is in it, and Undo brings both back (`remove` in `cloud-store.ts`). No file was ever at risk.
- [Bryan's try](../../human-tasks.md#a35-try): step 13 now looks at a second browser, and step 15 says to look in the folder before deleting it.
- **Checked:** `npm run checks` (6,546 unit tests) and the My files browser tests (34 of 34). Not yet: the real Dropbox.

**Next step:** Bryan's second try of the real Dropbox. What it turns up gets a branch of its own.

### 31 December 2026 — The push check no longer takes main's own lines for private ones, corrected (Claude Opus, cloud session)

Branch `claude/focused-goldberg-ju54dn`, built on `5526863d`, part `none`. A push of `main` was stopped because a `private/` branch repeated
a few lines `main` already had. The first fix let private lines copied into `main` go once any `private/` branch met that `main`; Bryan sent it back.
Now each private commit is judged by what `main` had when that commit was made, and a line stays held while any private commit still holds it. A
file without lines that a merge on a `private/` branch wrote itself is now held too. [What it still can't see](../../push-check.md#what-it-cant-see).
Reviewed twice on the Mac; Bryan approved it knowing the two cases it can't tell apart. **Left:** nothing.

### 30 December 2026 — Lesson notes from a picture, researched and planned (Claude Opus, cloud session, then a side session)

Branch `claude/lesson-notes-from-a-picture-c1d507`, docs only, lands with `none`. Bryan asked for a report on turning a photo or screenshot of lesson
notes into a clean lesson. **Nothing is built or live**, and no AI was called.

- **The report:** [lesson-notes-from-a-picture.md](../../investigations/lesson-notes-from-a-picture.md). In short: one vision model returns data, our code
  draws and checks the diagrams, and the musician checks the doubtful spots beside a cut-out of the original. Website first; the iPhone app only shows the result.
- **Bryan's four answers are in it:** three free per account, once, then credits or an own key; the original stays on the device; handwritten from the start with a
  plain switch always in view; a trial of at most $5, only after Bryan gives their notes and says go.
- **Corrected against the code:** paid lesson requests set aside $1, too much for a picture that costs 4 cents; today's clean-up and Edit would destroy the
  diagrams; the copy of an answer in `run_results` can stay longer than a day.
- **Also here:** two model licence decisions in [E31.4](../../human-tasks.md#e31), from `claude/awesome-goldberg-lc10sw`.
- **Not checked:** Google's Gemini API terms, Mistral's training terms and Apple's rule, seen only as search extracts.

**Next step:** wait for Bryan's word to build, then step 1 of [the build plan](../../investigations/lesson-notes-from-a-picture.md#build-plan). It uses no AI.

### 30 December 2026 — Moving My files between Google Drive and Dropbox, planned (`claude/moving-plan-answers`, Claude Opus)

Part `none`: docs only. Bryan asked by voice for moving everything from Drive to Dropbox, and for splitting files between the two. A cloud chat wrote
[the plan](../../plans/product/move-between-clouds.md) (`claude/zealous-euler-0hulgc`); this branch adds [Bryan's answers](../../plans/product/move-between-clouds.md#bryans-answers).

- **Decided:** the move first, both directions, and the split only once people run out of room; Dropbox's limit of 50 people is fine; no extra permission for free space. The privacy
  paragraph is all right so far, and Bryan sees it once more in full before it's published.
- **How:** through the musician's browser, never our server. Each copy is checked by checksum; changing over and removing the originals (to the trash) are two separate presses.
- **Found in the code, a fault today:** the Worker can hold both connections and doesn't say which is in use, so a new device may open the other one. Step 1 fixes it.
- **Not checked:** nothing was tried with a real account. The API facts were read on Google's and Dropbox's own pages; the plan lists what only a try can show.

**Next step:** nothing to build until Bryan says so, after Dropbox is open to everyone. Then step 1 of the plan.

### 30 December 2026 — Accounts, Live lessons, page help and daily limits are stricter (Claude Opus)

Parts **rules, worker, app**, in that order; no migration, no new secret or setting, nothing in the sandbox.

- **What someone may notice:** opening a sign-in link for another account clears the first account from the browser, as signing out does; Song Studio says so when there
  were too many tries at separating a song in a day; page help reads less of what is private on a page. Admins sign in again with Google as before.
- **Feedback's daily limits** start over once, at the deploy.
- **Older open pages and app builds** keep working: what they write was compared with the new rules.
- **Going back:** each part can go back alone, the app first, then the Worker, then the rules. No data to undo.

**Next step:** none once it is live. Next is round 2 of the bug hunt, on `claude/bug-hunt-round-2`.

### 30 December 2026 — Bug hunt, round 1 (`claude/bug-hunt-2026-12-30-2ad61c`, Claude Opus, two sessions)

Every area of the website, its tools, the Worker and the iPhone app's web code read afresh, the beta features most deeply. 409 findings listed, 20 of
them High; 382 fixed with tests ([the list, and what waits for Bryan](../../plans/code/bug-hunt-2026-12-30.md)). Parts **sandbox,worker,app**; no
Firestore rules, no migration.

- **What hurt most:** a lesson, a post or a practice lost on the way to signing in; credits refused though bought; no camera in Live lessons from the
  app's own menu; routines replacing a tool's saved settings; right answers marked wrong; a blank site when storage is blocked.
- **Checked:** the browser tests the changes reach, and a second reading of the whole change by three reviewers.
- **Late fixes:** the last quick change in a tool is kept when the page is reloaded at once; signing in from your own tool, routine or lesson says it is
  still on this device, not that it may have been deleted; the Song Studio tapping test, which failed at random, taps on the beat.
- **Not tried:** a phone, by ear, a real call, real payments.
- **Decided (Bryan, 30 December):** when free AI is used up, paused or over budget, anyone with credits goes on with them, also someone who picked "free"
  ("it should automatically switch to paid credits"). The line at the AI box says so; an own key still comes first (`ai-payer.ts`, `run-engine.ts`).
- **Left:** the "Waiting for Bryan" list in the doc.

**Next step:** land it, then round 2 of the hunt (it repeats until a full pass finds nothing new).

### 30 December 2026 — My files: what vanishes from Dropbox stays (`claude/dropbox-vanished-files`, Claude Opus)

**Live** (`d15d2c6c`); Dropbox is still staff only. The first part of round 2 of the bug hunt. Part **app** only; no Worker, rules or migration.

- **Files that went from Dropbox are kept.** Dropbox calls a file moved out of our folder deleted, so nothing deleted or moved there deletes here any
  more. A delete in My files still reaches every device: it renames the file to `Name (deleted in My files k3f09a)` just before deleting it, and the others look
  for that name. The letters stand for the version, so a delete that lost to an edit, or was undone in Dropbox, deletes nothing later. A kept file is deleted in one press, with Undo. Google Drive's trash works as before.
- **Connect again** shows as soon as Dropbox or Google refuses the connection, also after a reload (deleting our folder in Dropbox ends it).
- **A folder emptied or renamed in the cloud** goes here too, unless anything else is in it.
- **Each picked folder has its own sync records.** With one set for all, an older copy in another folder went over the newer file in the cloud.
- **Also fixed:** "Stop using this folder" and picking it again made a second copy of files changed in between. The browser's newer copy now takes the
  older one's place in the folder first. (`2885b6ca` let it go and counted on Drive to bring it, also when disconnected; found in review, never live.)
- **Checked:** `npm run checks` and the My files browser tests. Not yet: the real Dropbox ([Bryan's try](../../human-tasks.md#a35-try),
  steps 10, 11, 15 and 16 are new).
- A page still open from before this deletes without the mark, so the other devices keep that file. Reloading ends it.

**Next step:** Bryan's try, and the rest of round 2 (`claude/bug-hunt-round-2`).

### 30 December 2026 — My files in the navigation on phones (Claude Opus, cloud session)

Branch `claude/my-files-on-phones` (from the cloud chat's `claude/funny-mccarthy-1ctrcm`), part `app`. Bryan, 30 December: he didn't see My files in the navigation, and it should be there in both
mobile versions too, above all because of Google Drive and Dropbox. **Not landed.**

- **The app:** My files is a tab between Templates and Settings, lit on `/files`, on iPhone and Android, in builds that have the file library. The five
  names always stay whole on one line: the bar measures them and shrinks them alike when a language or the phone's text size needs it.
- **The website:** always in the menu, in every browser and on computers too, signed in or not. One rule, `myFilesHere()`, known at once, so nothing
  moves when it comes.
- **The page says what is possible:** a visitor gets "Sign in to connect Google Drive"; an old browser is told which version it takes; a private
  window that cloud storage doesn't work there. On a computer with Chrome or Edge a visitor now sees signing in first and the folder second.
- **When Dropbox goes to everyone,** add it to `FOR_EVERY_ACCOUNT` (`files/connect/cloud-name.ts`); a test fails until it matches `wrangler.toml`.
- **Not switched on:** cloud storage in the iPhone app. [What is missing, step by step](../../plans/product/my-files-sync.md#switch-on-iphone).
- **Known, and the same on `main`:** the app test "turning the iPad" often fails in Chromium: it measures the page before it has drawn.
- **On a phone** the page no longer says "or drop files here": nothing can be dropped there. iPads and computers still say it.
- **Checked on the Mac:** `npm run test:app` in WebKit (47 of 47). The Drive tests in WebKit, from a temporary copy with a normal profile
  ([why](../../gotchas/testing.md)): all pass but the one about picking a folder, which WebKit can't do. The five tabs in the iPhone 18 Pro Simulator at
  normal, largest and largest accessibility text: every name whole, on one line, the lit tab right.
- **Not tested:** a real iPhone or Android phone, a real Google sign-in from the new button. Nobody has read the five translations.

**Next step:** land with part `app`, then a new TestFlight build for the tab.

### 30 December 2026 — The best note model for each instrument, researched (Claude Opus, cloud session)

[The report](../../investigations/instrument-transcription-models.md) extends the [bench](../../../tests/bench/specialists/README.md): one table (best to use, best to try
privately, today's, for each instrument), then scores, sizes and licences with links. Branch `claude/awesome-goldberg-lc10sw`, docs only, nothing to deploy.
No model was downloaded or run.

- **Keyboards:** Dettato stays the choice. The split looks like the limit, not the note model: five models tie on real keys. DeFormer (December, non-commercial) splits electric
  piano, organ and synth into a part of their own. No specialist for electric piano or organ exists that could be found.
- **Also new:** Harmonica has downloadable weights, rebuilt by a third party with no licence; SheetSage2 leads for the voice (non-commercial).
- **Corrects two beliefs:** Dettato's non-commercial training music is in the stage that names instruments and one drum model, not in the one that finds notes; and the
  Transkun the bench ran is already the hardened version.
- **Bryan listened to the localhost version** (`claude/dettato-notes`, on his Mac only) on 30 December: Dettato sounds better than today's notes. What is left before a release is in
  that branch's own entry. **Its author said yes on 30 December: free features only, with a credit and a link** ([E31.4](../../human-tasks.md#e31)). Left: try it without the
  stage that names instruments, whose training music is still an open point, then a timed Modal run with Bryan's OK to the amount.
- **Not confirmed:** listed at the end of the report (URMP's terms, GAME's weights, MIREX).

**Next step:** on the Mac, item 1 of [what to measure](../../investigations/instrument-transcription-models.md#what-the-mac-should-measure-next): DeFormer-M's piano and keys parts, then Dettato.

### 30 December 2026 — Song Studio: the notes play as loud as they were (`claude/stem-loudness`, Claude Opus, Bryan's ask)

Bryan: "if the guitar was loud in the recording at a certain point, it should be loud in the playback of the notes". MuScriptor gives no
loudness, so the full score played every note alike. In a separated song each note's is now measured in its own part and the score plays by it
([how](../../features/tools/song-studio.md)). The page is unchanged, note for note (tested). Measured on Bryan's neo-soul and Hozier songs: the parts now
differ, and it takes under 0.1 s. Imported scores play as before: `dynamics` counts only in a file Song Studio wrote (it now names itself in `software`). Parts **sandbox,worker,app** (REFERENCE.md is the worker's).

**Next step:** Bryan listens to a separated song's score with it. Not built: a song that isn't separated, and the lead sheet's chords, still play evenly.

### 30 December 2026 — Song Studio: the bar playing stays on the screen (`claude/song-studio-follow-bar`, Claude Opus, Bryan's ask)

The app makes the tool as tall as its content, so in a short window the chords' lower lines sat under the window's edge and the playing bar
went out of sight (100 to 124 px in the test). The page now follows it to the part of itself that shows, in the tool alone, as Safari lets
no tool scroll the app's page. The full score, played as written, now follows too and can be read ahead. Parts **sandbox,app** (`lab-sheet` has a
new `lineBox(bar)`). Tests in `song-studio.spec.ts`, "stays on the screen in a short window"; the score one passes in WebKit too.

**Next step:** Bryan tries it with a song of his. Not built: a marker on the lead sheet and the score while the recording plays.

### 30 December 2026 — Live lessons notice speakers that leak (Claude Opus, cloud session)

Branch `claude/lesson-echo`, part `app`. Not landed; accepted in review, and its tests passed on the Mac at `1bd64ecc`.

- **Built:** in music mode the app tells you when the other person hears themselves back through your speakers, and the test sound
  says whether your microphone heard it ([how](../../features/app/live-lessons.md#when-speakers-leak), [numbers](../../investigations/lesson-echo.md)).
- **Decided no:** removing the echo live, and [cleaning recordings afterwards](../../proposals/practice-and-lessons/lesson-recording-cleanup.md).
- **Chosen without asking:** a new test sound (four soft bells with a brush); dismissing lasts for that lesson.
- **Not tested:** real speakers and rooms, Bluetooth, a real call on a phone; nobody has read the five translations.

**Next step:** land it, then Bryan tries [lesson-echo](../../test-later.md#lesson-echo), also judging the test sound by ear.

### 30 December 2026 — Pictures and a microphone in the feedback form (Claude, cloud session)

Branch `claude/feedback-images`, parts worker and app. Bryan asked for both on 29 December. Not landed.

- **Built:** up to three pictures (choose, paste, drop) and speaking, with the home builder's own parts. Pictures go to the owner as
  attachments of a private email (`ALERT_EMAIL`); the public issue only counts them. No migration, setting or storage
  ([how, and why email](../../features/app/feedback-pictures.md)).
- **Left out on purpose:** the phone apps, the About page form and the feedback-for-credits form.
- **The builder:** its picture errors are now translated, and a HEIC file with no type gets the "Couldn't read" message.
- **Not tried:** a real email from the live Worker, a real phone, a real microphone.
- **Two requests:** the message goes first, as before; the pictures follow in `POST /feedback/pictures`, because three full ones come near the
  free plan's 10 ms of processor time ([measured](../../features/app/feedback-pictures.md#processor-time)).

**Next step:** land `worker,app`, the Worker first (with an older one the message goes and the form says the pictures didn't). The
privacy words are approved and in the policy. Run `feedback.spec.ts` on the Mac: GitHub skips it, having no form address. Then Bryan's
test message ([E36](../../human-tasks.md#e36)), and a look at the live processor time in Cloudflare's dashboard.

### 30 December 2026 — Reaching musicians, and Google Drive in the "Your data" guide (Claude Opus, cloud session)

- **Live:** Part A of the [adoption plan](../../plans/reaching-musicians/adoption-plan.md), A1 to A10. Part B is Bryan's, starting with B1. A11 waits for the first
  export (B3).
- **Not live, part `app`, on `claude/peaceful-shannon-gxibxe`:** the guide says what happens to files with Google Drive connected, in the privacy
  policy's words and all six languages. **Next step:** the review compares it with the policy, then land.
