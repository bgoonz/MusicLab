# Sheet music and practice ideas from Aria

20 December 2026. Bryan decided A01–A30 on 20 December; A31–A34 and the app-wide rows B01–B07 are open.
This is a feasibility review of Practice Lab at `cd4b335c` and [Aria at `2a60ff2`](https://github.com/hdi200/aria/tree/2a60ff2a6b4be0ec6881b38336c498ce5ee67f5f).
A row's **Yes** or **No** is his decision; no spending or model distribution has been approved.

**Built on 25 December 2026** (finished 28 December on `claude/sheet-music-mac-a11f71`): every approved row of sections 1 and 2,
A01, A02, A03, A05, A06, A07, A08, A09 and A12, marked **Built** below. [How they work](#built-first-wave).

**Start with the parts row, count-in and speed target.** Each makes an existing control more useful
without changing the score engine. The biggest opportunity after that is to select four bars once and
practice those same bars in another tool. Scanning a photo is a separate research decision.

## How to review this plan

Take one row at a time. Change **Open** to **Yes** or **No** in that row and keep its ID. A yes selects
only the work described in that row. For a **Study**, a yes means run a small local experiment and report the results. Bring the findings back for a separate decision before building the feature.
Keep decisions here so the [Score Player plan](score-player.md) and the
[Song Studio transcription plan](song-studio-transcription.md) can stay focused on implementation.

Skip declined ideas. Dependencies are named where they matter. A skipped prerequisite leaves its dependent
idea on hold unless a smaller alternative is given. Each accepted item should work on its own before
starting another. Keep the current reader, MusicXML and tool screens. Add controls beside the relevant
selection or in existing settings so the music still fits on one phone screen.

**Wider scope (Bryan, 20 December).** This plan leans on Score Player and Song Studio, but the intent is
broader: what can the whole app learn from Aria? Extend it with app-wide lessons, especially layout on
phone screens and native iOS features such as haptics, with each idea as its own row to decide. The
first pass is [section 6](#phase-6).

<a id="simple-and-advanced"></a>

**Simple and Advanced (Bryan, 20 December).** Keep the main screen usable and intuitive, especially on a
phone. Each tool's settings panel gets a Simple / Advanced switch. Simple is the default and stays close to
today. Advanced turns on the harder-to-understand options, each with a short explanation beside it. The
switch is per tool and remembered per tool, including after signing in again on another visit: Advanced in
Score Player and Simple in Song Studio reopen that way. Approved rows for everyone: A01, A02, A03 (in
settings), A05–A09, A12 and A17. Advanced only: A13, A14, A18, A19, A20 and, unless Bryan says otherwise,
every later row. Build the switch with the first Advanced row.

**Simple first (Bryan, 20 December, on A26).** Don't make the app overly complex to use. Add a feature when
users ask for it. For now, keep things simple, usable and intuitive.

| Order | What would change | Why it comes here |
|---|---|---|
| [1](#phase-1) | A01–A05 · Small improvements inside one tool | Existing controls and playback calls |
| [2](#phase-2) | A06–A12 · Selection, following and timing | One tool or an optional change to the shared reader |
| [3](#phase-3) | A13–A19 · Practice a part or save a passage | More interaction states, including MIDI, touch and saved settings |
| [4](#phase-4) | A20–A27 · Exercises, corrections and repertoire | Data must survive a change of tool, score layout or analysis |
| [5](#phase-5) | A28–A34 · Larger experiments | Accuracy, device limits or file compatibility still need proof |
| [6](#phase-6) | B01–B07 · Lessons for the whole app | Phone and iOS features beyond the score tools |

**Small** means a local change using an existing capability. **Medium** touches shared behavior or
requires new interaction tests. **Large** crosses storage, playback or tool boundaries. Sizes estimate the work for
the smallest useful version, including tests.

<a id="phase-1"></a>

## 1. Small improvements inside one tool

| ID | Decision | Should we add this? | Smallest change and how to verify it |
|---|---|---|---|
| A01 | **Yes** · **Built** | **Show when more instruments are offscreen.** | **Small.** Add a trailing fade and chevron to Score Player's scrolling Hear row only while more choices remain. Keep taps working through the cue. Check a quartet at 360 px, rotation, keyboard focus and a short row with nothing hidden. |
| A02 | **Yes** · **Built** | **Offer a two-bar count-in.** | **Small.** Change the setting to Off / 1 bar / 2 bars. Read saved booleans as 0 or 1. Count in once before ordinary playback, including 3/4 at half speed. Keep the guided drill's existing count-in. |
| A03 | **Yes** (settings panel only) · **Built** | **Let me choose where a speed ramp stops.** | **Small.** Keep the current 5 percentage point step. Offer a target in settings, initially 100%. Bryan: keep it in the settings panel, never on the main screen, and keep the 100% default. Check 60 → 80%, a start already above target and reopening an old score. Leave automatic weak-bar practice alone. |
| A04 | **No** (keep 5) | **Let me choose how fast the ramp climbs.** | **Small.** Offer 2, 5 or 10 percentage points per pass. Keep 5 as the default, including links and old saves. A 10-point step from 75% to an 82% target must land on 82%. Works with today's fixed target if A03 is declined. |
| A05 | **Yes** · **Built** | **Let me read ahead in Song Studio's chord chart.** | **Small.** Replace the four-second grace period on the chord grid with a temporary “Back to playing” button after manual scrolling. Keep the playing marker moving. Resume at the current bar without seeking. Reset on a new song. |

**Why these are first.** [Score Player](../../../templates/score-player.html) already scrolls the part
labels horizontally. Its `play` and `adjust` calls currently supply fixed values. The
[sheet engine](../../../packages/sdk/src/score/sheet.ts) accepts 0–4 count-in bars, a fractional step and
`rampTo`. Update both calls and round-trip settings through `practice` and `setPractice`.
[Song Studio](../../../templates/song-studio.html) already tracks manual movement in `follow`.
Distinguish deliberate scrolling from a tap on a chord or a scroll initiated by playback.
Aria references for [overflow hints](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Views/MobileHintingHorizontalScrollView.swift)
and [resuming follow](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Views/ScoreReaderView.swift#L693-L710).

<a id="phase-2"></a>

## 2. Make the reader easier to control

| ID | Decision | Should we add this? | Smallest change and how to verify it |
|---|---|---|---|
| A06 | **Yes** · **Built** | **Show the BPM actually playing.** | **Small.** Include the current step's written BPM in the existing move event. Apply the playback rate once and fall back to the opening tempo on an older reader. At 75%, a 120 → 60 score should show 90 → 45. Wait mode has no running BPM. |
| A07 | **Yes** (must be obvious) · **Built** | **Start from a bar by touching the music.** | **Small.** Offer “Start here” on the existing bar control. Bryan: it must be very intuitive; a first-time user should find and use it without help. Reuse the reader's bar tap mode for one selection, then restore normal staff taps. Keep the slider and loop endpoints. Verify a joined rest and cancel. |
| A08 | **Yes** · **Built** | **Play the selected bars just once.** | **Small.** Expose the existing one-pass range used by presets beside Loop bars. Return to its first bar at the end. Verify a repeat, the last bar and returning to the whole piece. |
| A09 | **Yes** · **Built** | **Let me look ahead while a written score plays.** | **Medium.** Give the shared sheet an optional follow toggle, first in Score Player. Keep note highlights active. Returning must recenter even within the same staff line. Check mouse, touch, MIDI wait and zoom. Independent of A05. |
| A10 | **No** | **Turn lines with a page-turn pedal.** | **Medium.** In full-screen Score Player, map Page Up/Down to the previous/next line of music and list the keys under Help. Ignore inputs, menus and modified keys. Test a pedal that sends those keys before claiming hardware support. |
| A11 | **No** | **Show how long a speed exercise will take.** | **Medium.** Use the engine's selected duration including tempo changes, then sum duration divided by each pass rate until the target pass begins. Count the intro once. Label the estimate “Time to target” and omit it when waiting for MIDI. |
| A12 | **Yes** · **Built** | **Play written swung sixteenths correctly.** | **Medium.** First support the 2:1 sixteenth direction Song Studio writes. Keep eighth swing, true triplets, pickups, ties and bar ends intact. Compare playback and loop length with a straight control. Leave adjustable feel for A29. |

**What the timing check found.** A local, silent run of [the timing functions](../../../packages/sdk/src/score/sheet-timing.ts)
used two 4/4 bars at 120 then 60 BPM. The range lasted six seconds. The engine has the changed BPM, while
the template shows the opening value. With matching 2:1 directions the offbeat eighth landed at 333 ms.
The sixteenth direction returned false and the second sixteenth landed at 125 ms. A swung pair at that
tempo should put it at about 167 ms. [The writer](../../../packages/sdk/src/song/musicxml.ts) emits both.
This checks timing math only. Verify the rendered player separately.

The [sheet element](../../../packages/sdk/src/ui/elements/notation/sheet.ts) already sends bar ranges and move events.
It leaves manual scrolling alone until the next line. The engine keeps the selected duration internally.
Expose that duration once for A11 instead of estimating it from the opening BPM. Aria's
[tempo ramp](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Views/ScoreReaderTempoRampSheet.swift)
is a useful example of showing the estimate before starting.

<a id="built-first-wave"></a>

### Built: the first wave (25 December 2026)

- **A01.** The Hear row fades out under an arrow while parts are past its edge. Taps go through it.
- **A02.** Settings › Count-in is Off, 1 bar or 2 bars. A saved true or false reads as 1 bar or Off.
- **A03.** Settings › Stop getting faster at, 25–200%, 100% by default, kept with each score. A start already
  above it keeps its speed. The weakest-bars loop keeps its own target; changing the speed during that loop
  no longer switches its climb off.
- **A05.** Scrolling the chord chart while the song plays keeps it there until **Back to playing**, a press on a
  chord or the waveform, or a stop. The playing bar stays marked.
- **A06.** The line under the bar slider shows the written tempo at the cursor times the speed, also while
  stopped on a bar. `move` carries `bpm`; an older reader without it shows the opening tempo.
- **A07.** **Pick start bar**, under the bar slider beside the sentence that says what a tap does. Pressed, it
  outlines the music, says “Tap the bar you want to start from.” and becomes Cancel; one tap chooses the bar.
  It isn't called “Start here” because before the tap nothing says where “here” is.
- **A08.** **Play once** takes the same place while Loop bars is on, so nothing changes height.
- **A09.** `<lab-sheet look-ahead>` (`.following`): the same Back to playing button, over the music. A wheel, finger
  or key counts once the music has scrolled, never before.
- **A12.** A 2:1 sixteenth direction swings each pair of sixteenths; triplets, bar lines and loops are unmoved.
- **Tests:** `tests/e2e/tools/scores/score-player-practice.spec.ts`, "reading ahead on a phone" in `song-studio.spec.ts` and
  `sheet-timing.test.ts`.

<a id="phase-3"></a>

## 3. Practice a part or a passage

| ID | Decision | Should we add this? | Smallest change and how to verify it |
|---|---|---|---|
| A13 | **Yes** (Advanced; one saved bundle) | **Save a named loop on this score.** | **Medium.** Store a few named bar ranges and speeds with an already kept score. Reopen one without changing the others. Check deletion, old saves and a missing score. This works entirely inside Score Player. Bryan: save it as part of [one bundle per piece](#one-bundle-per-piece), never as a separate record. |
| A14 | **Yes** (Advanced; only if clean) | **Add a music stand view.** | **Medium.** In the existing full-screen view hide secondary controls until a center tap. Keep Stop and Exit reachable. Test landscape, rotation, large text, the last line and returning to the same bar. Page spreads and half turns can wait. |
| A15 | Open (Bryan: later) | **Hold and drag over measures to loop them.** | **Medium.** Start with a single line in Loop mode. Outline the range and show an accessible action near it. Keep two taps and number fields for longer ranges. Cancel on scroll or pinch. Test reverse drags, hidden staves and a finger released outside the page. |
| A16 | Open (Bryan: later) | **Hear a note by touching it.** | **Medium.** Try an explicit Listen mode on a single melodic staff. Use the renderer's nearest-note lookup and the existing instrument sound. Misses should do nothing. Check accidentals, transposing parts, zoom and stopping a pending preview. |
| A17 | **Yes** (Simple, for everyone) | **Choose “Hear my part” or “I'll play it”.** | **Medium.** Start in Score Player using existing mute switches. Select the part to practice separately from the parts heard. Restore the previous mix on exit. Verify piano hands, duplicate instrument names and that MIDI Wait checks the intended notes. |
| A18 | **Yes** (Advanced) | **Turn a recorded instrument down instead of muting it.** | **Medium.** Add a quiet guide level for one separated Song Studio track. Preserve prior levels through Solo and Reset. Test both four-track and finer separations. Hide when that sound cannot be isolated. |
| A19 | **Yes** (Advanced) | **Mark bars to revisit with a short reminder.** | **Medium.** Store a tag and optional text against a kept score and bar range. Show it again after resizing, switching hands and reopening. Start with a list that jumps to the bar. A13 could supply the range picker. |

**Why these need more care.** In Score Player a staff tap changes visibility, and muted parts tell MIDI
Wait which notes to expect. In Song Studio a tap also solos the written part or available stem. Keep
each default while trying the explicit actions. [Recorded stems](../../../packages/sdk/src/recordings/media.ts)
already accept levels from 0 to 1. Song Studio's `chosenLevels` currently emits 0 or 1, and the guitar
and piano levels multiply the “other” level. Written notes use a different audio path.

The installed OpenSheetMusicDisplay 3.0.0 declarations expose `GetNearestNote` and a transposition
calculator. Neither establishes correct touch coordinates or sounding pitch after a redraw. For A15
and A16, reuse the [reader's bar geometry](../../../packages/sdk/src/score/sheet.ts) and test coordinates after
scrolling. If note selection is ambiguous, offer the surrounding bar. Aria's
[range selection](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Models/ScoreReaderStatePlayback.swift#L1069-L1162)
and [part mixer](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Views/ScoreReaderMixerPanel.swift)
show the interaction.

<a id="phase-4"></a>

## 4. Connect tools and keep the musician's changes

| ID | Decision | Should we add this? | Smallest change and how to verify it |
|---|---|---|---|
| A20 | **Yes** (Advanced) | **Practice the selected rhythm in Rhythm Reading.** | **Large.** Start with one staff and four bars from a bundled piece. Transfer the chosen bars directly to One take, with a preview and Back. Compare the first attack, rests, meter and length against Score Player. Works from today's loop without A13 or A15. |
| A21 | **Yes** (Advanced) | **Send those notes to Play It as Written.** | **Large.** Reuse A20's transfer for a playable single line. Check ties, pickups and written versus sounding pitch. Explain skipped content before starting. If A20 is declined, estimate the shared transfer here first. |
| A22 | **Yes** (Advanced; [easy on every screen](#a22-fixing-a-chord)) | **Correct a chord in Song Studio.** | **Large.** Reuse the [chord picker](../../../templates/chord-play-along.html) in a correction mode. Compare one recorded moment with the proposed chord, change one occurrence and undo it. Keep the original take. Verify chord chart, lead sheet, supported exports, key change and reopen agree. |
| A23 | **No** | **Add finger numbers to a melody.** | **Large.** Start with digits 1–5 on one staff. Skip rests, step backward on delete, retain imported fingerings and allow hiding hints. Confirm the same note stays marked after reflow. Reuse A16's note selection or offer Next/Previous. |
| A24 | Open (Bryan: later) | **Make review reminders open the actual bars.** | **Large.** Connect A19 to one review entry using a stable score reference. Reopen on this device and handle a deleted or unavailable file gracefully. Defer sharing and automatic exercise generation. |
| A25 | Open (Bryan: later) | **Save a performing order for my scores.** | **Large.** Reuse [My files](../product/my-files.md) references when available. First support an ordered list, Next and Back. Freeze its order while playing. Test duplicates, missing files and reordering. Avoid a second file library. |
| A26 | **No** | **Fade my guide part over successive loops.** | **Large.** Start with written playback of one pitched part. Add gain at the scheduled pass boundary, then try full, half, quiet and silent. Keep the rest audible. Seeking must never count as a completed pass. Restore the mix on stop. |
| A27 | Open (Bryan: later) | **Only raise the tempo after two clean passes in time.** | **Large.** Reuse the weak-bar drill’s two-pass rule. Compare timed MIDI input with expected attacks on one melodic line. Deliberately play late and check that the tempo holds. Correct pitches in Wait mode alone cannot establish timing. |

<a id="a22-fixing-a-chord"></a>

### A22 · Fixing a chord, on any screen

Bryan (20 December): the fix must be very intuitive. On a small staff, a finger can't land between lines,
so plan how this stays easy at every screen size. The design to build and test:

- **Fix from the chord chart, never the staff.** The chart's bar cells are already large (four per row,
  at least 3 rem tall on a phone). Notes and lines on the lead sheet are too small to aim at. Tapping a chord
  symbol on the lead sheet takes you to its bar in the chart.
- **An explicit Fix chords mode.** Today a tap on a bar seeks playback there. In Advanced, a Fix chords
  button turns taps into "edit this bar" until Done, with a one-line explanation. Playback pauses while
  it is on, so the chart doesn't move under your finger.
- **One bar opens one sheet.** Tapping a bar opens a sheet listing that bar's chords as full-width rows
  ("Beat 1 · Am", "Beat 3 · F"). A bar with two chords never asks for a tap on half a cell. Choosing a row
  opens the existing [chord picker](../../../templates/chord-play-along.html): root buttons, kind buttons,
  then extension and bass note.
- **Hear before and after.** Two large buttons play the recording at that moment, and the proposed chord
  alone. They are the quickest way to judge by ear.
- **One press does it.** A choice applies at once, with Undo and "Back to what was heard". There is no
  separate Save or Confirm button, following [rule 9](../../interaction-standard.md).
- **Sizes.** On a phone, a bottom sheet with targets at least 44 px, leaving the edited bar visible
  above it. On a tablet or desktop, a panel beside the chart, so the next bar is one tap away. With a
  keyboard, Enter opens a bar, arrow keys move between bars, and Escape closes. Test it at 360 px, in
  landscape, with large text and in both themes.
- **Fix one, then offer the rest.** Change only the chosen occurrence. After the fix, offer
  "Same chord in N other bars?" as a separate one-press choice, each with Undo.

### Two dependencies that change the estimates

<a id="one-bundle-per-piece"></a>

**Bryan's rule for anything kept (20 December, on A13).** Save a piece as one organized data structure:
the original audio, the score, the chord sheet and the musician's settings for it (loops, speeds, marks,
corrections) together. Restoring or reopening the piece must bring all of them back, so no piece can be
restored without the others. This applies to A13, A19, A22, A23, A24 and A25, and it should agree with
[My files](../product/my-files.md) and the stable identity in the [transcription plan](song-studio-transcription.md).
Design that bundle once, before the first of those rows is built.

- **Passing music between tools.** The [tool opener](../../../apps/web/src/tool/templates/open-template.ts) allows
  particular pairs and puts settings in a link. The [passage picker](../../../apps/web/src/excerpts/ExcerptPicker.tsx)
  imports files into its own tool and [saved excerpts](../../../apps/web/src/services/lessons/excerpts.ts) may sync
  for signed-in users. Begin with a bundled score ID, staff and range. For private music, prefer a
  validated, temporary handoff inside the app. Keep notes and filenames out of URLs. Let the musician
  explicitly choose whether to save. A connection to Tab Riff Trainer only makes sense when string and
  fret information exists.
- **Keeping corrections.** Song Studio currently identifies songs by name and rounded duration, keeps
  up to 40 and can rewrite the bar grid. Two recordings can match that key. Before keeping edits, test
  two same-name, same-length takes. Follow the [transcription plan](song-studio-transcription.md) for
  stable local identity, source times, undo and ambiguous matches. Store the sounding chord before
  applying a capo or display key. The current lead-sheet player strips slash bass, so verify it before
  offering an accurate slash-chord preview. A chord-name fix should leave individual performed notes alone.

<a id="phase-5"></a>

## 5. Investigate the bigger moves before committing to them

Each row below is a **Study**. Report the smallest working example, what failed, the likely code changes
and a recommendation to proceed or stop. The order reflects the likely scope of adoption. An independent
study can run earlier if Bryan chooses it.

| ID | Decision | Question to investigate | Evidence needed before a build decision |
|---|---|---|---|
| A28 | **Yes, study** | **Can we temporarily transpose imported music?** | Try the installed calculator on piano, B♭ clarinet, E♭ sax and drums. Compare printed key, sounding MIDI and Wait targets. Restore the original exactly. If transposition doubles, restrict the trial to concert-pitch parts. |
| A29 | **No** | **Can one swing setting work across score and lead-sheet playback?** | Compare straight, light swing and 2:1 at both subdivisions with a tempo change and real triplets. Keep the original export unchanged. Stop if a second timing transformation moves bar lines. A12 can ship independently. |
| A30 | **No** | **Can handwritten marks survive resizing?** | Draw across two bars. Split strokes by measure, keep a common undo action and redraw after zoom, rotation and staff isolation. Reject misplaced ink. A19's text reminders still work without freehand drawing. |
| A31 | Open | **Can we correct individual transcribed notes safely?** | On eight bars, change a pitch, remove a false attack and lengthen a tied note. Compare the recording, playback, PDF, MusicXML and MIDI. Reanalyze and undo. Stop if an edit lands on another attack. Reuse A22's identity work if available. |
| A32 | Open | **Can a photograph become a useful practice passage?** | Run the scan trial below. Keep display of a PDF, recognition of notes and interaction with the original image as separate decisions. |
| A33 | Open | **Can a short practice video export reliably on a phone?** | Try a 15-second highlighted score with generated audio. Check the first and last beats for drift, memory, cancellation and playable output on desktop and iPhone. If mobile fails, price a desktop-only version. |
| A34 | Open | **Is direct MuseScore import worth maintaining?** | Compare the current MusicXML export route with a local conversion trial on representative MSCZ/MSCX files. Check repeats, voices, transposing parts and instruments. If a full native engraving engine is required, retain export instructions. |

### A32 · Scan trial

1. **Test recognition first.** Use permitted examples of a melody, piano grand staff, lead sheet, guitar
   page and a curved phone photo. Compare against known notes. For eight bars each, record wrong pitches,
   missing attacks, wrong rhythms, bar alignment, correction count and time until playable. Compare with
   the time needed to enter or obtain those bars another way.
2. **Check what runs locally.** [Copisteria](https://github.com/kobimusic/copisteria) combines detection,
   page layout, contextual interpretation, rhythm decoding and MusicXML writing. [ScoreScanner](https://github.com/hdi200/ScoreScanner)
   implements a native Swift path and documents 16 MB for notes and 58 MB with chord and text models.
   Test notes alone before extra downloads. [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/)
   offers browser inference. Measure the complete conversion, including the work outside the model,
   cold load, peak memory, offline replay and cancellation on an iPhone and a midrange Android phone.
3. **Make the result useful.** Open the resulting MusicXML in Score Player and loop the chosen eight
   bars. Record separate results for simple melodies and dense scores. If only melodies are practical,
   propose that narrower feature. If recognition fails, assess a read-only PDF viewer independently.
4. **Test original-page highlighting separately.** Check the bar polygons against the original image
   after rotation and a curved photo. Hide the overlay whenever measure counts or positions disagree.
   Keep the clean score available. Never guess which measure the musician tapped.
5. **Report before distribution.** Aria and ScoreScanner identify GPLv3, while Copisteria identifies
   Apache 2.0. Check the exact code, models, dependencies and notices for the proposed route separately.
   Keep the trial local with permitted music. No uploads, paid service, model bundling or native engine
   replacement is part of this decision.

<a id="phase-6"></a>

## 6. Lessons for the whole app

Added 20 December, after Bryan widened the plan's scope. Aria is a native SwiftUI app; Practice Lab's
phone app is the website in Capacitor with small Swift plugins. A read-only survey of Aria at the same
commit looked at its phone layout, haptics and native iOS features. These rows are app features, not tool
options, so the Simple / Advanced switch does not apply to them. All decisions are open.

**Already covered, so not repeated here.** The [phone app plan](../phone-apps/professional-phone-app.md) has taps you
can feel on the app's own controls (M9), the phone's text size (M8), calls and other interruptions (M7),
sound with the screen locked (M12), home-screen shortcuts (M13) and an iPad layout pass (M15). Practice Lab
also already keeps the screen awake while a tool sounds, corrects for output latency and announces results
to VoiceOver. Aria has no interruption handling, lock-screen controls or Dynamic Type, so there Practice Lab
is ahead and should not copy it.

| ID | Decision | Should we add this? | Smallest change and how to verify it |
|---|---|---|---|
| B01 | Open | **Feel the speed land on 100%.** | **Small to medium.** In the iPhone app, a percent speed slider snaps to 100% from within 4 points and gives one firm tap as it lands, and nowhere else. Tools run in a sandbox, so this needs one new tool-to-app message for that tap. The website does nothing. Check dragging past 100% in both directions, VoiceOver adjusting and iOS's own System Haptics switch turned off. Aria does exactly this ([practice panel](https://github.com/hdi200/aria/blob/2a60ff2a6b4be0ec6881b38336c498ce5ee67f5f/MuseReaderiOS/MuseReaderiOS/Views/ScoreReaderPracticePanel.swift#L162-L172)) and has haptics on only two other controls. |
| B02 | Open | **MIDI keyboards on iPhone and iPad.** | **Large.** iPhone web views have no Web MIDI, so MIDI Wait and A17's “I'll play it” check don't work in the app today. Build the native CoreMIDI plugin already [designed](../phone-apps/capacitor-app.md#midi-iphone-and-ipad) and left out on 11 December. Like Aria's [MIDI input](https://github.com/hdi200/aria/blob/2a60ff2a6b4be0ec6881b38336c498ce5ee67f5f/MuseReaderiOS/MuseReaderiOS/Services/MIDIInputController.swift), reconnect when a keyboard is plugged in or out. Test a USB keyboard, a Bluetooth one paired in iOS Settings and unplugging mid-practice. Tools don't change. |
| B03 | Open | **Open music files from other apps.** | **Medium.** Declare the app's file types (MusicXML, compressed MusicXML and MIDI first; audio for Song Studio second) so Files, Mail and AirDrop offer Practice Lab. The file lands in [My files](../product/my-files.md) and opens in the right tool. Test each source, a file already kept, a large file and an unsupported one, which should say why it can't open. Aria declares its types in `Aria-Info.plist`; Practice Lab declares none. |
| B04 | Open | **Share into Practice Lab.** | **Large.** A share extension, so Share › Practice Lab works from Voice Memos, Files or Safari. Aria's extension writes the file into a folder the app and extension share, then opens the app. If that fails, the app picks it up the next time it comes forward, so nothing is lost. Needs a second target and App Review. Decide B03 first: it settles which kinds of file count. |
| B05 | Open | **Keep the original before changing a file.** | **Small**, as part of the [one bundle per piece](#one-bundle-per-piece). The first time a fix rewrites an imported or kept piece (a chord fix in A22, a timing fix), keep the untouched original in the bundle once. Opening and playing never write anything. Check the copy is complete before writing the change, and that “Back to the original” restores it. Aria [backs up before the first overwrite](https://github.com/hdi200/aria/blob/2a60ff2a6b4be0ec6881b38336c498ce5ee67f5f/MuseReaderiOS/MuseReaderiOS/Services/ScoreLegacyRepairBackup.swift). |
| B06 | Open | **Ask for an App Store rating, carefully.** | **Small.** Use Apple's own prompt, which iOS limits to three a year. Ask only after three or more visits, right after something went well, never within a day of an error, never in the first three days after an update, and at most once per version and 60 days apart. Aria's [rules](https://github.com/hdi200/aria/blob/2a60ff2a6b4be0ec6881b38336c498ce5ee67f5f/MuseReaderiOS/MuseReaderiOS/Services/ReviewRequestTracker.swift) are the model. It was not chosen on 11 December, so this is a fresh decision. |
| B07 | Open | **Check the iPad in Split View and Stage Manager.** | **Small.** A narrow iPad window should get the phone layout, chosen by window width and not by device; Aria switches below 744 points. Try half, a third and a small Stage Manager window in both orientations, and fix only what breaks. This follows the M15 layout pass. |

## Later extensions

Keep these separate from the first decisions. Each needs evidence from an earlier item before it can
be estimated well enough for a vote.

- **Instrument diagrams and suggested fingerings** depend on selecting the correct note (A16) and
  distinguishing imported fingerings from a user's choices (A23). Start with the existing keyboard or
  fretboard before adding a new instrument.
- **Memory, interval and ear exercises from a passage** depend on the transfer in A20 or A21. Test the
  four bars in an existing tool first. Teacher sharing also needs a decision about what leaves the device.
- **Two-page spreads, half-page turns and a combined setlist PDF** depend on reliable page breaks and
  ordering in A14 and A25. Check a large-print phone layout and a tablet before committing to either.
- **Persistent mixes, pan and level meters** depend on identifying the same part after a score changes.
  Test a quartet with two violins before expanding A17 or A18.

## Verification by area

- **Reader and timing.** Extend the [timing tests](../../../packages/sdk/src/score/sheet-timing.test.ts),
  [Score Player](../../../tests/e2e/tools/scores/score-player.spec.ts), [cursor](../../../tests/e2e/tools/scores/score-player-cursor.spec.ts)
  and [MIDI loop](../../../tests/e2e/tools/scores/score-player-loop.spec.ts) cases as applicable. Include 360 px, tablet,
  keyboard access, reduced motion and both themes. Preserve existing shortcuts and saved settings.
- **Song Studio and handoff.** Use [Song Studio](../../../tests/e2e/tools/songs/song-studio.spec.ts) and
  [excerpt](../../../tests/e2e/tools/scores/excerpts.spec.ts) cases with local fixtures. Check cancellation, switching
  songs and reopening the original. Verify supported exports by reading the results back.
- **Notation quality.** Borrow Aria's [separate compatibility checks](https://github.com/hdi200/aria/blob/main/sandbox/engraving/compat/README.md).
  For any proposed change to notation, compare musical events, rendered layout and playback separately
  against unchanged examples from the [score library](../../features/tools/score-library.md). Include a pickup, alternate
  endings, cross-staff beams, ties, multiple voices and drums as relevant.
