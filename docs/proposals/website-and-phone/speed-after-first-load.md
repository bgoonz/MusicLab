# Speed after the first load

29 December 2026, a cloud session. Research and measurements only: nothing in the app changed. Bryan asked where else the
site makes a musician wait once it is open, and what would fix it.

**In short:** moving between pages is quick, and so is typing. The waits are in the tools. A tool downloads all its code
again each time it opens, an instrument nobody asked for ahead of time arrives whole before one real note plays, and Song
Studio listens to a song from the start each time it is opened.

## The slowest places, in the order to fix them

"Phone" is a mid-range phone on a slow connection, imitated (see [how it was measured](#how-it-was-measured)). Times are
medians. **Gains marked (est.) are estimates**; the others were measured with a trial of the fix.

| #   | What a musician does                                                                          | Now: phone                                                                               | Now: desktop                                       | Why                                                                                                               | Fix                                                                                          | After, on the phone                                         | Effort | Risk   |
| --- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------ | ------ |
| 1   | Presses a first key in Keyboard and Scales; the real piano takes over from the stand-in sound | **9.0 s**                                                                                | 0.21 s                                             | A tool that hasn't named its instrument fetches all of it (1.7 MB), and nothing real plays until every file is in | Fetch the pressed note first, then the rest                                                  | **0.7 s** (measured for one note)                           | S      | Low    |
| 2   | Opens another tool, or the same one again                                                     | **2.3 to 2.7 s**, 337 to 363 KiB                                                         | 0.15 to 0.21 s                                     | The browser keeps nothing a tool's sealed frame downloads, so its code and fonts come again every time            | The page fetches them once, keeps them, and hands them to the frame                          | **0.9 to 1.3 s**, 2 to 20 KiB (measured with a prototype)   | M      | Medium |
| 3   | Opens a song in Song Studio that was heard before                                             | not measured                                                                             | **48.5 s** for a short test clip, no graphics chip | What was heard is not kept; only the musician's own fixes are                                                     | Keep the notes, beats and chords by the file's contents                                      | about 1 to 2 s on that desktop (est.)                       | M      | Low    |
| 4   | Goes to a page for the first time                                                             | tool page 1.6 s before its frame starts, Community 1.5 s, Workshop 1.3 s, Settings 0.7 s | 0.07 to 0.9 s                                      | The page's code is asked for only at the press, and the old page stays with no sign of loading                    | Fetch the code when a link is touched or pointed at, and the likeliest pages when idle       | 0.1 to 0.4 s, plus the database's time for Community (est.) | S      | Low    |
| 5   | Opens the first score in Score Player                                                         | **4.2 to 5.3 s**                                                                         | 0.22 s                                             | The engraver (337 KiB sent) is asked for only once a score is chosen                                              | Fetch it when the tool that shows scores is ready                                            | about 1 s (est.)                                            | S      | Low    |
| 6   | Opens a long score (128 bars, piano)                                                          | **2.5 s**, frozen for 2.0 s of it                                                        | 0.50 s, frozen 0.39 s                              | The whole score is drawn in one go                                                                                | Draw the first lines, then the rest in slices                                                | first lines in about 0.5 s (est.)                           | L      | Medium |
| 7   | Comes back to Community                                                                       | 0.31 s and 112 KiB                                                                       | 0.46 s                                             | The list is dropped on leaving; then two database answers are waited for, one after the other                     | Keep the last list in memory, show it at once, refresh behind it; show cards before pictures | under 0.1 s (est.)                                          | S      | Low    |
| 8   | Returns after a release                                                                       | about 1.2 s more (est.)                                                                  | small                                              | Every release renames the main file (226 KiB) and about half of the other files, even when little changed         | Stable names between files                                                                   | saves up to 1 MB over a visit to many pages (est.)          | M      | Medium |
| 9   | Signed in: opens one of their own tools or lists                                              | not measured                                                                             | not measured                                       | Four reads of the database, in two rounds, before the tool's frame starts (`ToolPage.tsx`)                        | One read of the tool, then its version; show the kept copy first                             | one round trip less, none with a kept copy (est.)           | S      | Low    |

Community's times include two made-up database answers of 200 ms each, so they show the page's shape, not Firestore's speed.

## The three to do first

### 1. Fetch the pressed note first

**Built 29 December, not live** (same branch as this file). Measured the same way: the first key went from 8,963 to **779 ms** on
the phone and from 210 to **60 ms** on desktop. The whole piano is in after 9.3 s instead of 9.0 s, because it now comes in
three steps: the pressed note, an octave either side, the rest. A key more than half an octave from anything loaded keeps the
stand-in sound until its own sample is in.

- **Cause:** `voice()` in `packages/sdk/src/sound/sound.ts` calls `library.load(name)` when an instrument hasn't been asked for.
  `loadSet` in `samples.ts` makes the sampler only after all its files are in. A search of the ready-made tools found
  only Keyboard and Scales doing this; so does any tool the AI builds that plays a note without loading it first.
- **Fix:** ask for the notes being played (`loadNotes`), then the rest quietly behind them. The pieces exist: `wantNotes`
  already does this for an instrument that is partly in. Keyboard and Scales can also name its visible keys.
- **Watch for:** until the rest arrives, a far-off note plays from a stretched sample. Ask for an octave either side of the
  first note. Follow [the audio rules](../../../.claude/skills/web-audio/SKILL.md) and have somebody listen.
- **Measure:** `npx tsx scripts/checks/speed/measure-journeys.ts --only notes --profile phone`, first key. Aim: under 1 second.

### 2. Stop downloading every tool's code again

- **Cause, proved:** a tool runs in a frame that is sealed off from the site (`sandbox="allow-scripts"`), and that seal must
  stay. Chrome gives each such frame its own private store of downloads and throws it away with the frame. The
  "keep for a year" header on the files does nothing there. A bare test page showed it: three frames with the seal asked
  the server for the same file three times, three without it asked once. Turning Chrome's separation off (which visitors
  can't) took the repeat metronome from 2.3 to 0.6 s. Sounds and scores are fetched again for the same reason.
- **Fix:** the page around the tool is ordinary, so its downloads are kept, even until the next day. It fetches the
  sandbox's code, styles and fonts and sends them to the frame, which runs them from memory (`blob:`, which the frame's
  policy already allows). A second step does the same for sounds.
- **Prototype** (not in the app; metronome and tuner only), against a run without it in the same conditions:

  | Phone                         | Without        | With                                                   |
  | ----------------------------- | -------------- | ------------------------------------------------------ |
  | First tool                    | 4.1 s, 485 KiB | 2.5 s, 150 KiB (fetched while the list was being read) |
  | Second tool                   | 2.7 s, 355 KiB | 1.3 s, 20 KiB                                          |
  | The same tool again           | 2.3 s, 337 KiB | 0.9 s, 2 KiB                                           |
  | First tool in a new tab later | 2.9 s, 337 KiB | 1.4 s, 2 KiB                                           |

- **Watch for:** the frame must check that the code comes from the app, as `run.ts` checks its messages now. Files the code
  asks for later (the engraver, sounds) need full addresses. If the page can't fetch the code, the frame loads it as today.
  A review of the sandbox's safety comes before landing. The iPhone app needs its own check.
- **Do it after `faster-first-visit` lands.** That branch changes how the same files are split and started.
- **Safari and Firefox are unknown.** They may keep the files already. One look at the Network list on Bryan's iPhone, opening the metronome twice, tells.
- **Measure:** `--only tools --profile phone`. Aim: the same tool again under 1 second and 10 KiB.
- **Later:** keep one spare frame started and waiting. It would take away most of the 0.9 s that is left (est.) but costs memory all the time, so only if 0.9 s still feels slow.

### 3. Keep what Song Studio heard

- **Cause:** `song-studio.html` saves the musician's fixes for 40 songs, but the notes, beats and chords live only while the
  tool is open. The test clip took 49.8 s to a drawn score the first time and 48.5 s the second.
- **Fix:** the app, not the tool, keeps the results on the device (IndexedDB), named by a fingerprint of the file's contents,
  the part of the song, the instruments and the listening model's version. Keep the newest 40 and drop the rest.
- **Watch for:** a new model or a changed reading must not use old results, so the version is part of the name. Store the
  results only, never the audio. Separated parts are not covered; check how they are kept first.
- **Measure:** `--only song --profile desktop --runs 1`, "after coming back: score drawn". Aim: under 3 seconds.
- **How long it is for people:** much less than 48 s with a graphics chip, longer for a whole song. Time one song on a real
  phone before and after.

## The next ones

- **Pages on touch (4).** `LAZY_PAGES` and `preloadPage` in `App.tsx` already load a page's code by address, so one listener for
  hover, focus and touch on links is most of the work. When idle after the first page: the tool page and Community. Skip the
  idle part when the browser says Save-Data. `faster-first-visit` probably covers a visit that _lands_ on a tool, not this one.
  The ceiling is known: pages already opened once come back in 0.04 to 0.07 s on the phone.
- **The engraver (5).** In the trial with a slow reader, 3.2 of 4.2 s was its download. With a quick one the piano's warm-up
  downloads at the same time and it takes 5.3 s. Fix 2 also makes it a one-time cost.
- **Long scores (6).** `view.render()` in `sheet.ts` draws everything on the tool's own thread, so nothing answers meanwhile.
  A worker can't do it: the engraver needs the page to measure text. Draw a few lines, let the tool breathe, continue. Tools must not
  change height, so the score's scrolling box keeps its size.
- **Releases (8).** Five releases in a row were built and compared. Even the one that changed Admin's docs renamed 103 of 189
  files (1.7 of 2.7 MB sent), and the first page needed 245 KiB again. Half of this is only names: when a shared
  file changes, so does every file that points to it. Vite has an option for this (`build.chunkImportMap`), but a bug where a file
  changes and its name doesn't was reported ([23225](https://github.com/vitejs/vite/issues/23225)); check that it is closed. It isn't enough alone: the short names the files use
  for each other shift too. Not tried. Landing fewer, larger trains helps for free.

## What is already quick, and what isn't worth doing

| Looked at                                                         | Phone                 | Desktop                             | Verdict                                                                              |
| ----------------------------------------------------------------- | --------------------- | ----------------------------------- | ------------------------------------------------------------------------------------ |
| Back to Templates from a tool                                     | 0.06 to 0.1 s         | 0.02 s                              | Fine                                                                                 |
| Pages opened before (Home, Templates, My files, Settings, Guides) | 0.04 to 0.07 s        | 0.01 to 0.02 s                      | Fine                                                                                 |
| Typing in Templates and Community search (200 tools)              | slowest key 0.07 s    | 0.02 s                              | Fine. Drawing only what is on screen would gain nothing now                          |
| Next day: Home, Templates, Settings                               | 0.75 to 0.93 s, 2 KiB | 0.16 to 0.21 s                      | Fine; the browser's own store works                                                  |
| Next day, straight to the metronome                               | 3.4 s, 341 KiB        | 0.37 s                              | Fix 2                                                                                |
| Another site, then Back                                           | 0.1 s                 | 0.05 s                              | Fine: Chrome keeps the page, tool included (signed out)                              |
| Chord Play-Along, Play                                            | 0.3 to 0.4 s          | 0.05 s                              | Fine: it names its sounds ahead                                                      |
| Looper: Record until recording                                    | 0.6 to 0.8 s          | 0.55 s                              | Opening the microphone, and the browser's pretend one at that. Judge on a real phone |
| Memory: 20 tools opened and closed (once, desktop)                | not measured          | 25 MB after 5 tools, 26 MB after 20 | No leak                                                                              |
| Memory: metronome left running                                    | not measured          | 18.3 to 19.4 MB over 3 minutes      | Too short to judge. Run it for an hour before calling it a leak                      |

- **A service worker**, for speed: pages already come back from the browser's store, and it can't serve a sealed frame. It would only add ways
  for an old version to stick.
- **Speculation Rules** (the browser loading the next page ahead): for sites where each page is a new document. This one isn't.
- **Loosening the frame's seal** (`allow-same-origin`): it would fix number 2 in one line and let tools reach the musician's account. No.
- **More work in workers:** listening to notes and chords already runs there.
- **AI builds:** pressing Build shows the Workshop in 1.3 s on the phone the first time (0.1 s on desktop); fix 4 covers it.
  With one's own key a further 616 KB of code loads at the first build. The model's own time needs a key and wasn't measured.

## How it was measured

`scripts/checks/speed/measure-journeys.ts`, beside `measure-ready.ts` and built on the same local copies of the finished site:

```bash
npx tsx scripts/checks/speed/measure-journeys.ts --only tools,notes --profile phone --runs 3
```

- Three runs each unless said, medians, one at a time on a four-core cloud machine, Chrome 159 for testing.
- **Phone:** a Pixel 7's screen, 1.6 Mbps, 150 ms delay, processor slowed four times. **Desktop:** no slowdown and no network delay,
  so real desktops wait longer than these numbers.
- Song Studio ran once, on desktop, without a graphics chip. The releases were compared by file, not timed.
- **Not measured:** real Safari and iPhone, Firefox, signed-in pages, the database's and server's real answer times, separated
  parts, AI builds and anything else that needs a key.
- **A disagreement:** [performance-next](../../plans/code/performance-next.md) recorded repeat visits to a tool at about 5 KiB on
  19 December. Here `measure-ready`'s own repeat visit moved 341 KiB and took 3.0 s. The reason for the difference isn't known.

## Sources

Read through search results on 29 December 2026; the pages themselves couldn't be opened from the cloud machine.

- Sealed frames and the browser's store: [Chromium 40288184](https://issues.chromium.org/issues/40288184),
  [how Chrome separates its store](https://developer.chrome.com/blog/http-cache-partitioning),
  [Safari's](https://webkit.org/tracking-prevention/), [Firefox's](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/State_Partitioning).
- Fetching on hover or focus: [React Router's `prefetch="intent"`](https://reactrouter.com/api/components/Link). It is for its
  framework mode, so here it is the pattern to copy, not a switch to turn on.
- Kept copies first: [Firestore offline data](https://firebase.google.com/docs/firestore/manage-data/enable-offline),
  [listening for updates](https://firebase.google.com/docs/firestore/query-data/listen).
- Names between files: [Vite's features](https://vite.dev/guide/features), [discussion 22703](https://github.com/vitejs/vite/discussions/22703).
- Back and forward: [web.dev, bfcache](https://web.dev/articles/bfcache). Drawing only what shows:
  [web.dev, content-visibility](https://web.dev/articles/content-visibility).
- Moving a running frame: [MDN, moveBefore](https://developer.mozilla.org/en-US/docs/Web/API/Element/moveBefore).
  Loading ahead: [MDN, Speculation Rules](https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API).

## What was assumed

- The phone matters most, so the order follows its numbers, then effort.
- Work starts only when one of the three slots in focus is free; these three would each be a separate branch.
- The session started in the Default cloud environment, not `Music Lab`; the same tools were installed by hand.
