# iPhone and iPad: what to build next

Researched 29 December 2026. Nothing built. This covers the open rows B01, B03, B04, B06 and B07 of the [Aria
plan](../../plans/songs-and-scores/aria-sheet-music.md#6-lessons-for-the-whole-app), sound with the screen locked, and the two My files
gaps in the app. MIDI keyboards (B02) are in another proposal. **Checked** means read in the code or in the source
linked. **Reported** is someone else's claim. **Estimate** is ours.

## Short answer

1. **Release 1.0.2 when Apple approves it.** Sound with the screen locked is already built, and Bryan confirmed it
   on his iPhone on 16 December. The App Store still serves 1.0, which doesn't have it. Pressing Release gives
   musicians more than anything below, for no work.
2. **Check resizable windows (B07), half a day.** No iPad needed. Resizing can no longer be refused, and the layout
   already follows the window's width.
3. **Build "open in Practice Lab" (B03), about a week, as the reason for the next app release.** Start with the web
   half, an "Open in…" button in My files. It helps the website at once and needs no app release.
4. **Put the small things in that same release:** the rating prompt (B06) and New folder.
5. **Don't build the share extension (B04) or the 100% haptic (B01) now.** B03 should cover most of what B04 is
   for. B01 has no slider to live on: no built-in tool has a percent speed slider today.

| Rank | Item | Value to a practising musician | Work | App release |
| --- | --- | --- | --- | --- |
| 1 | Locked-screen sound | High: metronome or drone with the phone on the stand | None left | 1.0.2, already uploaded |
| 2 | B03, scores, tabs and MIDI | High: a teacher's `.mxl` from Mail opens in one tap | 3 to 4 days | Next one |
| 3 | B03, audio | High for Song Studio and Loop a Passage | 1 to 2 days more | Same one |
| 4 | B07, windows | Medium on iPad, none on iPhone; cheap insurance | Half a day | Only if it finds a fault |
| 5 | New folder in the app | Low to medium | Half a day to a day | Same one |
| 6 | B06, rating prompt | None directly; helps others find the app | 1 day | Same one, never its own |
| 7 | B04, share extension | Low once B03 exists | 5 to 8 days | Later, if at all |
| 8 | Add to Calendar in the app | Low: the Calendar page is a beta, off by default | 1 to 2 days | Later |
| 9 | B01, haptic at 100% | Very low | 1 to 2 days, plus a slider first | Not now |

## Decisions for Bryan

| ID | Question | Recommendation | Cost |
| --- | --- | --- | --- |
| IP1 | Build "open in Practice Lab" for scores, tabs, MIDI and audio (B03)? | **Yes** | About a week, one app release, no money |
| IP2 | Build a share extension (B04)? | **No for now.** Look again only if the phone test in step 5 shows a common app that can't reach us | Saves 5 to 8 days and a second app target |
| IP3 | Add Apple's rating prompt (B06)? It wasn't chosen on 11 December. | **Yes, inside the IP1 release only** | 1 day |
| IP4 | Add the tap at 100% speed (B01)? | **No** | Saves 1 to 2 days and a permanent new message |
| IP5 | Add New folder to the app in the IP1 release? | **Yes** | Up to 1 day |

B07 needs no decision: it is a check, and what it finds gets fixed. Locked-screen sound needs none either.

## What exists today

- **App status (Checked).** [Apple's public lookup](https://itunes.apple.com/lookup?id=6845307652&country=us) on 29
  December: version 1.0 live since 16 December, one rating, iOS 16 or later. 1.0.2 (38) was [submitted on 18
  December](../../log/releases/2026-12-18-ios-1-0-2-submitted.md) with manual release. Build 42 is on TestFlight.
- **File sharing is half on.** [Info.plist](../../../apps/mobile/ios/App/App/Info.plist) has `UIFileSharingEnabled`
  and `LSSupportsOpeningDocumentsInPlace`, both on, for My files. It declares no document types, so no app offers
  us files.
- **URLs already arrive.** [App.swift](../../../apps/mobile/ios/App/App/App.swift) passes every opened URL to
  Capacitor, and Capacitor 9.1.1 holds it until the web view is up. Then
  [shell.ts](../../../apps/web/src/native/shell.ts) drops anything that isn't a link to our website, files included.
- **My files works natively.** [FileLibraryPlugin.swift](../../../apps/mobile/ios/App/App/FileLibraryPlugin.swift)
  saves, lists and moves files up to 512 MB. The page reads them through a local address, not over the bridge.
- **A file in My files can't be sent to a tool.** Only a tool-file row has an open button
  ([FileList.tsx](../../../apps/web/src/files/FileList.tsx)). On the website a tool can pick from My files. In the app
  it can't: [pick.tsx](../../../apps/web/src/files/opening/pick.tsx) turns that off, so tools use iOS's own chooser.
- **Locked-screen sound** is in [AudioSessionPlugin.swift](../../../apps/mobile/ios/App/App/AudioSessionPlugin.swift)
  and [lock-screen.ts](../../../packages/sdk/src/timing/lock-screen.ts).
- **Haptics** exist for the app's own controls ([haptics.ts](../../../apps/web/src/services/sound/haptics.ts)), never for
  tools.
- **Not there at all:** a rating prompt, an app group, a second target, any Android file handling.

## 1. Opening files from other apps (B03)

### What to declare

iOS knows MIDI and common audio but not MusicXML or Guitar Pro. **Checked** by asking the system for each extension
on this Mac (Xcode 27.2, the same type system): `.musicxml`, `.mxl`, `.gp` and `.gp5` come back as unknown.

| Files | Type to list | Must we define it? |
| --- | --- | --- |
| `.musicxml` | `com.recordare.musicxml` | Yes, conforming to `public.xml` |
| `.mxl` | `com.recordare.mxl` | Yes, conforming to `public.zip-archive` |
| `.gp`, `.gp3`, `.gp4`, `.gp5` | one type, for example `com.practicelabmusic.guitar-pro` | Yes, conforming to `public.data` |
| `.mid`, `.midi` | `public.midi-audio` | No |
| Audio | `public.mp3`, `com.apple.m4a-audio`, `com.microsoft.waveform-audio`, `public.aiff-audio`, `public.aac-audio`, `org.xiph.flac` | No |

One entry of each kind; the rest follow the same shape:

```xml
<key>CFBundleDocumentTypes</key>
<array><dict>
  <key>CFBundleTypeName</key><string>MusicXML score</string>
  <key>CFBundleTypeRole</key><string>Viewer</string>
  <key>LSHandlerRank</key><string>Alternate</string>
  <key>LSItemContentTypes</key>
  <array><string>com.recordare.musicxml</string><string>com.recordare.mxl</string></array>
</dict></array>
<key>UTImportedTypeDeclarations</key>
<array><dict>
  <key>UTTypeIdentifier</key><string>com.recordare.mxl</string>
  <key>UTTypeDescription</key><string>Compressed MusicXML score</string>
  <key>UTTypeConformsTo</key><array><string>public.zip-archive</string></array>
  <key>UTTypeTagSpecification</key><dict>
    <key>public.filename-extension</key><array><string>mxl</string></array>
    <key>public.mime-type</key><string>application/vnd.recordare.musicxml</string>
  </dict>
</dict></array>
```

- **The two MusicXML names are Aria's, not an official standard.** The file endings and media types are official
  ([W3C](https://www.w3.org/2021/06/musicxml40/tutorial/compressed-mxl-files/)). We found no published Apple type
  name. MuseScore for Mac matches by file ending. "Imported" means "someone else's format", which is right here.
- **Traps (Checked).** iOS thinks `.gpx` is a GPS track and `.abc` is a 3D file, so leave both out. Leave out plain
  `.xml` too: we would be offered for every XML file. All three still open from inside a tool.
- **Say `Viewer` and `Alternate`.** We open a copy and shouldn't take over from MuseScore, GarageBand or Music.
- **Voice Memos (Reported).** Its "Editable" export is `.qta`, "Rendered" is `.m4a` ([developer
  post](https://developer.apple.com/forums/thread/839811)). Don't declare `.qta` until one has played in the app.
  Nothing in our code knows that ending.

### Copy, never in place

With "open in place" on, a file from the Files app is the musician's original, perhaps in iCloud. The app may read
it only between a start and a stop call
([Apple](https://developer.apple.com/documentation/foundation/url/startaccessingsecurityscopedresource())).
Developers report that files from Mail, Messages and AirDrop come as a copy in `Documents/Inbox`. Our Documents
folder is My files, so that Inbox would show up there.

Turning the key off would remove My files from the Files app. So keep it, and always copy: ask for access, copy,
release access, delete the Inbox copy. Never write to the original. That also meets B05's rule. If the file is
already inside My files, open it where it is. If the same name and bytes are already kept, open that one rather
than making "Song (2)".

### What breaks with a bundled web app and sandboxed tools

1. **The page can't read the file itself.** Capacitor's `appUrlOpen` gives JavaScript a `file://` address, but
   Capacitor's file server doesn't ask for access to an outside file. The copy must happen in Swift.
2. **A cold start delivers the address twice**, as the launch URL and as an event, and the launch URL is still
   there after a reload. File opens need their own event, answered once, by an ID.
3. **A tool can't be handed a file today.** It gets one only when the musician picks one. Audio is easier: the app
   itself plays it in its media panel, and the tool never sees the file.
4. **Several tools can open a score.** The app must ask, or remember.
5. **Large files.** The bridge isn't the limit, because bytes never cross it. Memory is: iOS may stop the web view.
   Tools already refuse files over 128 MB. Keep that for scores and 512 MB for audio, checked before copying.

### How it should work

Swift copies the file into the right My files folder and sends the page `{ id, path, name, size }`. The page opens
My files at that file with "Open in…" buttons. A kind with only one tool goes straight there.

| Kind | Tools that read it today (from each template's `accept`) |
| --- | --- |
| MusicXML | Score Player, Tab Riff Trainer, Sight-Reading |
| Guitar Pro | Tab Riff Trainer |
| MIDI | Sight-Reading only. Score Player does **not** read MIDI. |
| Audio | Song Studio, Loop a Passage (through the media panel) |

To hand a score over, add one host-to-tool input event, `open-file`, with the name, type and bytes. The SDK gives
it to the tool's own file input with `giveToInput`, which [files.ts](../../../packages/sdk/src/saving/files.ts) already has.
The templates don't change. Only built-in templates get it, only after the musician presses the button. Old
sandboxes ignore unknown events, as they did for M7's `interrupted`.

An unsupported file should say why: "Practice Lab can't open PDF files. It opens MusicXML, Guitar Pro, MIDI and
audio."

**Options compared.** The `capacitor-file-picker` route in the [older
plan](../../plans/phone-apps/capacitor-app.md#files-in-and-out) only improves choosing from inside the app. Passing the raw
address to JavaScript fails for the Files app. A small Swift plugin beside FileLibrary, with no new dependency, is
the only one that handles every source.

## 2. Share extension (B04)

**What it needs:** a second Xcode target with its own signing and version numbers, an app group on both targets, a
small native screen in six languages, a copy into the shared folder, and a pick-up each time the app comes forward.
It couldn't use our web code. It would also be new surface in every App Review.

**Opening the app from it is not supported.** Apple's engineer, April 2025: "there isn't a supported way to do
this" ([thread](https://developer.apple.com/forums/thread/779644)). Aria does it by finding the application object
at run time; its own comment says there is no supported way. **Reported:** that trick still works on iOS 26 and 27,
and the question whether App Review allows it has no answer from Apple ([September
2026](https://developer.apple.com/forums/thread/848791)). Another developer's extension stopped opening the app on
iOS 26. An honest version would say "Saved. Open Practice Lab", which is worse than B03's one tap.

**Is B03 enough?** For real files, probably. Apple's [Q&A on "Open
in"](https://developer.apple.com/library/archive/qa/qa1587/_index.html) says declaring types is what puts an app
there. Extensions are for data that isn't a file, such as a photo, a web page or a link. The one source we care
about and couldn't confirm is Voice Memos. Step 5 tests it. A musician can also save a memo to Files first.

**Recommendation: no.** Go only if the test shows a common source that fails, and then only for that kind.

## 3. Sound with the screen locked

**This is done. No native audio engine is needed.** Bryan ran the ten-minute check on TestFlight 1.0.1 (37): locked
metronome, drone, his own file, the lock-screen Pause, Music beside it, headphones out. "Yea it all works."
([C17](../../archive/completed-owner-tasks-2026-12-16.md#c17)).

- **Why it works (Checked in WebKit's current source).** WebKit lets Web Audio carry on in the background only when
  that frame's audio session is a playback one
  ([AudioContext.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/Modules/webaudio/AudioContext.cpp)).
  Our tool frame says so. The `audio` background mode lets the app keep running.
- **It has broken before.** [WebKit bug 261554](https://bugs.webkit.org/show_bug.cgi?id=261554): background Web
  Audio stopped in iOS 17.0, worked in 17.1, and stopped again in 17.2 and 17.3. A user reported it fixed in 17.5.
  The app supports iOS 16 and up, so some older phones may go quiet when locked.
- **Timing.** Sound already scheduled is played by the audio system. JavaScript timers that schedule the next beats
  may run late when locked. The check covered 30 seconds of clicks and two minutes of drone. The plan's own goal is
  ten minutes ([task 3.5](../../plans/product/professional-tool.md)), which nobody has recorded.
- **Now Playing** is WebKit's own card with our title. Our own card was tried and lost to WebKit's.
- **App Review.** Guideline 2.5.4 allows background audio for its "intended purposes", audio playback included
  ([guidelines](https://developer.apple.com/app-store/review/guidelines/), 16 October 2026). We do that, and mute
  the microphone in the background. The reviewer notes should say how to hear it: start the metronome, then lock.

**Compared with a native engine:** Web Audio covers every tool, Community tools too, and is finished. A native one
would cover only our own metronome and files, take several weeks (Estimate), and leave two sound engines to keep in
step.

Keep what is built. Add the locked metronome to the check for each new major iOS version. Think about a native
metronome only if a current iOS version breaks it.

## 4. The rating prompt (B06)

- **API (Checked).** `AppStore.requestReview(in:)`, iOS 16 and up, which is our minimum. The older
  `SKStoreReviewController` is deprecated since iOS 18. About 30 lines of Swift; no plugin package needed.
- **Limits.** At most three prompts in 365 days for someone who hasn't rated. After a rating, only for a new
  version and after 365 days. Nothing happens in TestFlight builds, so it can't be tested there. Development builds
  always show it ([Apple](https://developer.apple.com/documentation/storekit/appstore/requestreview(in:)-1q8qs)).
- **Rules.** Don't call it from a button press. Custom review prompts are banned (5.6.1), and so is making a rating
  a condition for anything (3.2.2(x)). Never ask "Do you like the app?" first.

**When to ask.** When a routine finishes, or a tool that played for five minutes or more stops and stays stopped.
Wait two seconds, then ask only if all of these hold:

- practice on at least 4 different days since installing;
- no failure message in the last 24 hours;
- at least 3 days since this version was first opened, unless it is the first one installed;
- not asked for this version, and not asked in the last 60 days;
- nothing playing, listening or recording, no dialog open, and online.

Keep these counters on the phone and send nothing. Settings can also have a plain "Rate Practice Lab" row that
opens the store page, which Apple suggests.

**Does the timing make sense?** Yes for the code, no for a rush. With one rating, each new one matters. But there
are few users yet, and the 4-day rule means the first prompts come about a week after an update. It earns a place
in the next release and would never justify one. Don't ship it in the release that fixes a fault people have seen.

## 5. iPad windows (B07)

**Is resizing required? In practice, yes.** From iPadOS 27, an app built with the iOS 27 SDK can't opt out: the old
`UIRequiresFullScreen` key only makes the resize happen in one step ([Apple
TN3192](https://developer.apple.com/documentation/technotes/tn3192-migrating-your-app-from-the-deprecated-uirequiresfullscreen-key),
updated 9 October 2026). We don't set that key, we support all four iPad directions, and we have the launch screen
that [iOS 27 uploads
require](https://developer.apple.com/documentation/technotes/tn3208-preparing-your-apps-launch-screen-to-meet-app-store-requirements).
We also have the scene set-up that new SDKs insist on. Nothing blocks an upload.

**What decides the layout today:** CSS only, by window size, never by device.

- Width up to 960, **or** height up to 500: phone layout with the tab bar
  ([TabBar.module.css](../../../apps/web/src/app/frame/TabBar.module.css)). Anything bigger gets the sidebar.
- Page content tightens again at 720 and below. Tools use 520 for their own width.
- Swift only allows the directions and one window (`UIApplicationSupportsMultipleScenes` is off). That is fine.

So B07's rule, "by window width and not by device", is already true. Aria's 744 is no reason to change ours: at 744
to 960, a sidebar would take a quarter of the width from the music. Tests cover widths 320, 375, 507 and 678 and
crossing 960 ([app-build.spec.ts](../../../tests/app/app-build.spec.ts)). The iPad check ran in a Simulator on 16
December except Split View ([log](../../log/releases/2026-12-16-ios-build-38.md)).

**What is unchecked, most likely fault first:**

1. **The window buttons.** iPadOS 26 and later draws close, minimise and arrange buttons over the app's top corner
   in a window. Apple's own bars move aside; ours can't, being web content. Developers report the overlap and that
   CSS safe areas don't show it. Our back arrow and the sidebar's name sit in that corner. If they collide, a few
   lines of Swift can measure Apple's [corner-aware layout
   guide](https://developer.apple.com/videos/play/wwdc2025/282/) and send the page one number.
2. A small window while a tool is playing: does the sound carry on and the score redraw once, not many times?
3. The on-screen keyboard in a window that doesn't touch the bottom of the screen.

**One new device to add to the check: iPhone Duo.** It folds, and apps resize as it opens and turns. Apple says to
build with Xcode 27 to use the whole screen
([guide](https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo)). This
Mac has 27.2. Its fold isn't visible to CSS inside an app ([Apple staff, September
2026](https://developer.apple.com/forums/thread/848036)). Look once, open and closed; don't design for the fold.

## 6. The haptic at 100% (B01)

**There is nothing to attach it to.** The SDK's score element has a percent slider, but only with its built-in
controls on, and no built-in template turns them on. Score Player uses − and + buttons with a list. The media panel
uses a list. The sliders on the metronomes are in BPM, where 100% means nothing.

If a percent slider ever ships, this is the smallest safe message:

- Tool to host, no reply expected: `{ type: "feel", kind: "landed" }`. One fixed word. No strength, pattern or
  length.
- The host acts only in the app, only for a **built-in** template, only while that tool has the focus, at most once
  every 300 ms. It calls the existing `feel()` with a new kind. The website and app 1.0 drop the message.
- The tool sends it once when a drag reaches 100 from either side, never for VoiceOver steps or a typed value.

Why built-in only: guideline 4.7.2 says an app may not "expose native platform APIs" to outside software without
Apple's permission. A vibrate call open to Community tools would come close to that. iOS's own System Haptics
switch already silences our taps. **Recommendation: no**, until such a slider is wanted for its own sake.

## 7. My files gaps: New folder and Add to Calendar

- **New folder.** The page and its button exist and show themselves when the store has `makeFolder`
  ([MyFilesPage.tsx](../../../apps/web/src/files/MyFilesPage.tsx)). The app needs that one method in Swift, and in
  Java for the Android preview. One catch: the app removes a folder when it becomes empty (`prune`). A folder the
  musician made must be left alone, so keep a list of those.
- **Add to Calendar.** Apple's event editor needs no calendar permission from iOS 17
  ([TN3153](https://developer.apple.com/documentation/technotes/tn3153-adopting-api-changes-for-eventkit-in-ios-macos-and-watchos)),
  but it takes one event at a time, and iOS 16 would still ask. Our `.ics` can hold many. It is a job for when the
  Calendar page leaves beta.

## Build plan

| Step | What | Files | Tested by | Effort | Depends on |
| --- | --- | --- | --- | --- | --- |
| 0 | Release 1.0.2 after approval | None | Lookup shows 1.0.2 | Minutes | **Bryan** and Apple |
| 1 | Windows check in a muted Simulator: half, third, small window, both directions, playing; iPhone Duo open and closed. Never press Play unmuted. | Notes in [ipad-check.md](../../archive/plans/phone-apps/ipad-check.md); CSS only if needed | Screenshots; add any failing size to `app-build.spec.ts` | S, half a day | Nothing |
| 2 | "Open in…" on My files rows, `open-file` event, audio into the media panel. **Useful on the website by itself.** | `files/FileList.tsx`, a new kind-to-tool list, `protocol/messages.ts`, `sdk/files.ts`, `sandbox/controller.ts`, `ToolFrame.tsx`, `MediaPanel.tsx` | Unit tests, the 1.0 message test, `my-files.spec.ts` | S, 2 days | Nothing |
| 3 | Document types and `IncomingFilePlugin.swift`: access, copy, Inbox clean-up, same-file check, one-time event | `Info.plist`, new Swift file, `CapacitorView.swift`, `native/shell.ts`, `fake-capacitor.ts` | `ios-project.test.ts`; app test for cold start, running app, reload, too big, unsupported | S, 2 days | 2 |
| 4 | New folder; rating prompt with its rules as one pure function | `FileLibraryPlugin.swift` and `.java`, `native-store.ts`, new `ReviewPlugin.swift`, `services/practice/review.ts` | Unit tests for every rule; a development build shows the prompt | S, 1 to 2 days | Can go beside 3 |
| 5 | TestFlight build and Bryan's phone check, below | Version numbers | The check | S | 3, 4 |
| 6 | Submit as 1.1 | Store text | App Review | S | 5, **Bryan's OK** |

Total: 6 to 7 working days by one session, and one app release (Estimate). In step 3, change the document types and
the plugin together: types without a handler would open the app and then do nothing.

**Bryan's check in step 5, about 15 minutes.** Open one `.mxl` from Mail, one from Files (iCloud Drive), and one by
AirDrop from the Mac. Open a `.mid` and an `.m4a` from Files. In Voice Memos, tap Share on a memo: is Practice Lab
there? Do each once with the app closed and once with it open. Is the file in My files once, with no Inbox folder?

## Costs and risks

- **Money:** none. No new service or package. Existing Apple membership.
- **App Review:** low. File types and Apple's rating prompt are ordinary. The store text can mention opening files.
- **Privacy:** files stay on the phone. The rating counters stay on the phone. No privacy label changes.
- **Safety:** a file from Mail is untrusted. Scores are read inside the sandboxed tool. Check size and ending in
  Swift, and use FileLibrary's name check. A tool file (`.html`) isn't declared, so none can arrive this way.
- **Upkeep:** one Swift file for B03. The host-to-tool event is permanent, like every message.
- **Old apps:** 1.0 can't be told to update. It simply never receives files.

## Still not known

| Question | Smallest test | What it means |
| --- | --- | --- |
| Is Practice Lab offered from Voice Memos with types only? | Step 5's Voice Memos line | Yes: B04 is closed. No: write "save to Files first" in Help, then judge demand |
| Does a `.qta` play in the app? | Save one Editable memo to Files, pick it in Song Studio on the phone, 2 minutes | Plays: declare the type and add it to the sound endings. Fails: leave it out |
| Which name wins if another app defines `.mxl` differently? | Step 5 with MuseScore or another score app installed | Not offered: list both names in the document type |
| Do the window buttons cover our back arrow or sidebar? | Step 1 | Yes: send the measured inset from Swift, about a day |
| Does a locked metronome keep time for 10 minutes? | Bryan: lock, play against another metronome for 10 minutes | Drifts or stops: schedule further ahead when hidden, before any thought of a native engine |
| Does a 100 MB recording survive a cold start on an older iPhone? | Open one from Files in step 5, if a phone is at hand | The splash returns: lower the audio limit |
| Is 1.0.2 approved yet? | App Store Connect (Bryan) | Approved: press Release |

## Sources

All read 29 December 2026. Sources linked in the text above are not all repeated.

- Apple rules: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) (updated 16
  October 2026), [requesting
  reviews](https://developer.apple.com/documentation/storekit/requesting-app-store-reviews),
  [TN3192](https://developer.apple.com/documentation/technotes/tn3192-migrating-your-app-from-the-deprecated-uirequiresfullscreen-key),
  [TN3208](https://developer.apple.com/documentation/technotes/tn3208-preparing-your-apps-launch-screen-to-meet-app-store-requirements),
  [WWDC26 session 278](https://developer.apple.com/videos/play/wwdc2026/278/),
  [QA1587](https://developer.apple.com/library/archive/qa/qa1587/_index.html) (2016).
- Apple forums, staff answers: [779644](https://developer.apple.com/forums/thread/779644),
  [848036](https://developer.apple.com/forums/thread/848036). Developers only:
  [848791](https://developer.apple.com/forums/thread/848791),
  [839811](https://developer.apple.com/forums/thread/839811).
- Read only as search summaries, because the forum limited requests:
  [789303](https://developer.apple.com/forums/thread/789303) and
  [790994](https://developer.apple.com/forums/thread/790994) on window buttons,
  [756307](https://developer.apple.com/forums/thread/756307) and
  [727614](https://developer.apple.com/forums/thread/727614) on file access and the Inbox.
- Other apps: Aria's
  [Info.plist](https://github.com/hdi200/aria/blob/2a60ff2a6b4be0ec6881b38336c498ce5ee67f5f/MuseReaderiOS/Aria-Info.plist),
  [share
  extension](https://github.com/hdi200/aria/blob/2a60ff2a6b4be0ec6881b38336c498ce5ee67f5f/MuseReaderiOS/AriaShare/ShareViewController.swift)
  and [rating
  rules](https://github.com/hdi200/aria/blob/2a60ff2a6b4be0ec6881b38336c498ce5ee67f5f/MuseReaderiOS/MuseReaderiOS/Services/ReviewRequestTracker.swift);
  [MuseScore's Mac
  Info.plist](https://github.com/musescore/MuseScore/blob/main/buildscripts/packaging/macOS/Info.plist.in).
- Local: the iOS 27.2 SDK's StoreKit interface, macOS's system file types, and Capacitor 9.1.1's source in
  `node_modules`.
