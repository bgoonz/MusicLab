# Open a song: why Safari showed a box instead of the files

29 December 2026. Bryan's report: one press on Open a song in Song Studio should open the computer's files, but on
another computer, probably in Safari, an "Open a song you have" box appeared and needed a second press.

**Cause:** Safari opens a file chooser only while it is still handling the press itself. The app asked a moment later
(from a React effect, the browser's next task), so Safari ignored it without a word and left the box.
**Fixed** on `claude/awesome-johnson-0pdgmq`, in the app only: no change to the SDK, the sandbox or any template. Merged with
`main` of 29 December (`f451acc7`); it still has to go on top of `split-song-once`, which wasn't on GitHub yet.

## What happened, step by step

1. The Open button in the tool calls `lab.media.offer({ open: "file" })`, which posts a message to the app.
2. The app saw the press correctly: `navigator.userActivation.isActive` was true and the tool's frame had focus.
3. `ToolFrame.tsx` then only set React state. `MediaPanel.tsx` drew the box, and an effect after that called
   `input.click()`. React runs that work through a `MessageChannel`, so it was a later task.
4. Safari's file input asks `UserGestureIndicator::processingUserGesture()`: "is this very task handling a press?".
   `postMessage` carries that mark to the app's listener; a `MessageChannel` doesn't. So the click did nothing.

`userActivation.isActive` lasts five seconds in WebKit's source, and says nothing about whether a chooser will open.

## Which browsers, and when

| Browser | Old code | Evidence |
| --- | --- | --- |
| Safari, Mac and iPhone, and the iPhone app's web view | The box, every time, on a fast computer too | WebKit's source, and a real WebKit below. Not tried in Safari itself |
| Chrome, Edge, Brave (Chromium) | Chooser opens, with the box drawn behind it until a file is chosen or it is cancelled | Measured in Chromium only |
| Firefox | Same as Chrome | Measured |
| Any browser, when the app hears of the press over 5 s late | The box | Measured: 5.5 s late in all three |

## Evidence

- **An unpatched WebKit** (Ubuntu's WebKitGTK 2.52.6, whose app is told when WebKit really asks for a chooser), with real
  mouse presses on Song Studio's own page:

  | | Chooser asked for | Box |
  | --- | --- | --- |
  | Old code | 0 of 3 | 3 of 3 |
  | New code | 5 of 5 | none after a cancel (see note) |

  Note: in three of the five the test cancelled the chooser within milliseconds, which the app reads as "the browser never
  showed it" and answers with the box. In the other two it waited 0.7 s, as a person would: cancelling left no box, and
  choosing a file opened it.
- **A bare page** with the same frame and message, same WebKit: `click()` in the message's task opened the chooser; after
  one `MessageChannel` hop it didn't, with `isActive` still true. After a timer of 0.9 s it opened, of 1.5 s it didn't.
- **WebKit's source:** `FileInputType.cpp` has that check in every Safari branch read, 7614 to 7625. WebKit
  [changed it on 3 November 2026](https://github.com/WebKit/WebKit/pull/79116) (325539@main), naming a `MessageChannel` hop as the case
  that failed. A Safari with that change would open the chooser on the old code too; no branch read has it.
  `postMessage` also carries the press between processes there, so the fix holds with Site Isolation on (off by default).
- **Playwright's WebKit can't show this bug.** Its patch reports the chooser before WebKit's check: it "opened" one 6 s
  after the press, with `isActive` false. The old tests ran in Chromium, and passed.

**Looked at and ruled out:** a slow computer, a first visit with nothing cached or slow requests, a press the moment the tool
shows, a held click, and Safari not focusing a button on click (the app's `activeElement` was the tool's frame in WebKit,
Chromium and Firefox). In Playwright's three browsers all of these open the chooser. **Not tested:** browsers without
`userActivation` (before Safari 16.4), an old cached app, and signed in against signed out; the code takes the same path for
the last two.

## The fix

The app now asks for the chooser in the message's own task (`apps/web/src/sandbox/media/choose-now.ts`), as Play already did, and
draws the player only once there is a file. So nothing shows behind the chooser, and a cancel leaves the tool as it was.
With a song already open, the player's own chooser answers, in the same task.

| Design | Verdict |
| --- | --- |
| **Ask in the message's own task** (built) | Meets the browsers' rule, keeps every sandbox rule, small |
| The tool's frame holds the file input | Can't expire, but the tool would hold the song itself, which today never leaves the app, and the SDK and sandbox change. WebKit also lists a [bug](https://bugs.webkit.org/show_bug.cgi?id=314257) about files chosen in such frames (seen in a search result; the page itself couldn't be read) |
| Prepare the input before the press | Not needed: making it takes no time |

A community tool still gets a chooser only after a real press in it, and still never sees a list of the musician's files.

**When the box can still appear:** the app hears of the press more than 5 s late; a browser closes its own chooser within a
quarter of a second; or a tool offers its player with no press. The box is then the only way in.
**If Safari hears of the press more than about a second late,** it shows nothing and says nothing: press again.

## Where someone reaches their saved files now

The box also held From My files, Saved recordings and, for some tools, Record. What becomes of them:

- **Song Studio and Loop a Passage:** their own **Saved recordings** button, beside Open. It lists takes, loops and the
  recordings in My files. It left out the videos in My files, which the box's From My files listed: they are in it now, for a
  player that takes video. So everything the box offered is one press away in the tool itself. Both have Record yourself too.
- **The browser's chooser** opens My files as well: From My files showed only on the website with a folder picked (Chrome or
  Edge on a computer), and that folder is an ordinary one on the computer.
- **With a song open,** the player keeps From My files and Saved recordings wherever it shows its controls (Loop a Passage; Song
  Studio with Show every player control).
- **An AI-built or community tool** reaches the folder through the chooser. Takes and loops kept inside the browser aren't in a
  folder: for a first song they need a Saved recordings button in the tool (`open: "saved"`). In Safari the stuck box used to
  offer them by accident; in Chrome it closed with the chooser, so nobody could press it. No such tool was looked at one by one.

## Everything else that waits for a press in the tool

All use `#pressedInTool()` in `controller.ts`. "Same task" means the browser is asked at once, as it now is for Open.

| Where | Asks the browser | State |
| --- | --- | --- |
| Loop a Passage: Open a recording, open another | File chooser | **Had the same fault, same fix** |
| Any AI-built or community tool with `lab.media.offer` or `lab.audio` | File chooser | **Same fault, same fix** |
| Looper: add an audio file | File chooser | Same task already |
| Song Studio, Loop a Passage: Record yourself | Microphone | A task later, as before. Not measured; check in Safari |
| Song Studio, Loop a Passage: Saved recordings | Nothing (the app's own list) | Fine; the box still shows behind the list |
| Song Studio: separate, save a part | Nothing, or a download | Fine |
| Save in Song Studio, Groove Pads, Staff Paper, Looper | A download | No chooser |
| Looper, Sing It Back: record, listen | Microphone | After the recorder's code loads. Not measured here |
| Loop a Passage: search links; load a pasted video | New tab; the video site's player | Same task on the website |
| Staff Writer, Loop a Passage: open in another tool | Nothing | Fine |
| `lab.view` full page | Full screen | Same task; the page is covered even if refused |
| Score Player, Tab Riff Trainer, Play It as Written: open a file | The tool's own file input, or the app's My files list | A real press on a real input |
| Sound check asked for by a tool | Microphone | Not measured here |

## Still to check in real Safari

[open-song](../test-later.md#open-song), on a Mac and an iPhone, after it is live.
