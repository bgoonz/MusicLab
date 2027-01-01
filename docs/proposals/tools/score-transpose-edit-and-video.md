# Transposing a score, fixing a heard note, and a practice video

Researched 29 December 2026. Nothing built. This answers three study rows of the [Aria sheet music
plan](../../plans/songs-and-scores/aria-sheet-music.md): A28 (transpose imported music, Bryan said yes to the study), A31 (fix single
transcribed notes) and A33 (export a short practice video). The findings come from reading code and primary
sources. No score was drawn, no sound was played and no video was made, so each part ends with the small test that
would prove it. Labels: **Checked** (read in the code or source), **Reported** (someone's claim), **Estimate** (my
working).

## Short answer

1. **Transposing: build it.** The installed score engine can do it properly. Use its newer
   `IntervalTransposeCalculator`, move the sound by the same number in our own code, and leave the imported file
   alone. Don't write our own MusicXML rewriter for this.
2. **Fixing notes: build a small version, after chord fixing (A22) and the one-bundle-per-piece storage.** Three
   fixes only: change pitch, remove, hold longer. Start with songs written as a single line. Keep fixes as a
   separate list tied to the second in the recording, applied after the page is written and before anything uses
   it.
3. **Practice video: not now.** It is possible in Safari and iPhone web views from iOS 26, and in Chrome. But
   Apple's sound encoder has an open bug at the first beat, about a fifth of iPhones could not use it in June, and
   I found no good evidence that musicians here want it. iPhone screen recording already does most of the job for
   free.

Order: transposing, then A22 and the bundle, then note fixing. Video only if people ask.

## Decisions for Bryan

| ID | Question | Recommendation | Cost and effort |
|---|---|---|---|
| ST1 | Add "Key: up or down up to 6 semitones" to Score Player (Advanced)? The page, sound and Wait for me all move. | **Yes** | Free. S |
| ST2 | Also add "Show it for: concert, B♭, E♭ or F instrument"? The page moves and the sound stays. | **Yes**, right after ST1. It reuses the same work. | Free. S |
| SN1 | Build note fixing with only pitch, remove and hold longer, on single-line songs, after A22? | **Yes** | Free. M |
| SV1 | Build video export? (a) Not now. (b) Run a one-session iPhone test first. (c) Build it. | **(a)**. Move to (b) once several musicians ask for it. | (a) nothing, (b) S, (c) M to L |

## What exists today

All **Checked** in this branch.

- **Drawing.** [sheet.ts](../../../packages/sdk/src/score/sheet.ts) draws MusicXML with OpenSheetMusicDisplay (OSMD) 3.0.0.
  That is also the newest release on npm (21 November 2026). Nothing in our code sets a transposition.
- **Playing and Wait for me use one list.** After loading, `collect()` walks the score once and builds `steps`.
  Playback, `expected()` and `played()` all read the `midi` numbers in that list. It already adds the part's
  `PlaybackTranspose`, so a clarinet part sounds at concert pitch.
- **Song Studio already transposes, a different way.** `moved()` in
  [song-studio.html](../../../templates/song-studio.html) shifts the heard notes, then writes the whole page again.
  Its full score, lead sheet and exports agree without help from OSMD.
- **Every Song Studio output starts from one object.** `write()` calls
  [`songScore`](../../../packages/sdk/src/song/score.ts), and `rename()` makes `shown` from the result. The chord
  chart, lead sheet, full score, PDFs, MusicXML and both MIDI files are made from `shown`.
- **Fixes kept today:** tempo, meter, tapped beats, title, capo and which staves show. No chord or note fix.
- **Sound to a file exists.** [render.ts](../../../packages/sdk/src/sound/render.ts) (`lab.render.wav`) renders up to two
  minutes faster than real time. `<lab-sheet>` has no way to use it yet.
- **Saving a file exists.** `lab.export` allows MIDI, MusicXML, PDF, PNG, WAV and a few more, up to 24 MB
  ([export.ts](../../../packages/protocol/src/storage/export.ts)). MP4 is not on the list.
- The first wave of sheet music changes, which also edits `sheet.ts`, is on `claude/sheet-music-mac-a11f71` and
  not on `main`. Build on top of it.

## A28: transposing imported music

### What OSMD 3.0.0 really does

**Checked** in the 3.0.0 source. OSMD ships two calculators. You switch one on with `osmd.TransposeCalculator =
new …`, set `osmd.Sheet.Transpose = 2`, and call `render()`.

| Thing | What happens |
|---|---|
| Notes | Moved. Percussion parts are skipped. |
| Key signatures | Moved, including later key changes. It always picks F♯ over G♭ and D♭ over C♯; there is no choice. |
| Spelling, default calculator | Counts semitones and guesses sharps or flats from the key. A♯ in C, moved down to B♭, becomes A♭. |
| Spelling, interval calculator | Moves letter names too, as MuseScore does. The same A♯ becomes G♯. New in the 2.x line (PR 1770). |
| Chord symbols | Root and slash bass move with the whole-score setting. **They ignore the per-instrument setting.** |
| Transposing instruments | All parts move by the same semitones from their own written key, so they stay in agreement. |
| Guitar tab | Fret numbers move. A note that fits on no string is shown an octave away, with only a console warning. |
| Drums | Skipped only if the file says MIDI channel 10. Our own check also accepts a drum sound or percussion clef. |
| Reminder accidentals | Accidentals printed only as a courtesy are dropped while transposed. |
| Trill and turn accidentals | Drawn as in the original. They may be wrong in the new key. |
| The sound | OSMD doesn't play. It rewrites each drawn note's `halfTone`, the number our `collect()` reads. |
| The file | Untouched. Setting the number back to 0 draws the original again. |

**Known problems.** The tracker has a long list of transposition fixes, nearly all closed. The ones that matter
are in 3.0.0: `render()` alone now moves notes as well as key signatures (PR 1891), G♭ major works (1769), missing
naturals are drawn (1791), and going there and back restores spelling (1639, 1383). Among open issues, only
[1419](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/issues/1419) is about transposing, and it is
an offer of a third calculator.

### The trap

A quick version would set `Sheet.Transpose`, redraw and run `collect()` again. The sound would usually follow,
because `halfTone` was rewritten. But it is only rewritten for notes OSMD lays out. With one stave shown alone,
the hidden parts could keep old numbers and play in the old key. Reading `halfTone` ties the sound to drawing
state.

**Better:** keep the sounding notes from the original load as a base list. When the key changes, make the played
list from it: every pitched note plus `n`, drums unchanged. Hand OSMD the same `n`. Both start from the untouched
file, so shifts cannot pile up and 0 is exact. Bars, rhythm, loops and marks don't change.

### Compared with rewriting the MusicXML ourselves

| | OSMD calculator plus our own shift | Rewrite the MusicXML first |
|---|---|---|
| Page, sound and Wait agree | Yes, from one number, with a test | Yes, by construction |
| Work | Small change in `sheet.ts` | We own notes, keys, chords, bass notes, accidentals, tab and tuning |
| Spelling quality | OSMD's interval rules, already tested there | Ours to get right |
| Showing one stave | Must be tested | Works as now |
| Exporting a transposed MusicXML | No | Yes. Its only real advantage |

**Recommendation: the OSMD calculator.** A28 is "temporarily transpose", so nobody needs the file. If people later
ask to save a transposed copy, write the rewriter then. The plan feared that transposition might double on
clarinet or sax parts. By the code it doesn't: our shift and the instrument's own `<transpose>` are separate
numbers, each added once.

### Two different wishes

- **Change the key (ST1).** "This is too high for me." Page, sound and Wait move together.
- **Show it for my instrument (ST2).** "I play B♭ clarinet from a piano score." The page goes up 2 semitones but
  the sound must stay. OSMD gets 2 and the played list gets 0. Offer this only when the file has no transposing
  parts; otherwise a clarinet part would be shifted twice. [Tuning](../../../packages/sdk/src/theory/tuning.ts) already has
  the instrument offsets.

The two can be combined: page shift = key change + instrument offset; sound shift = key change.

### What the test must show

Expected results for "+2", which a unit test can state exactly:

| Part | Written before → after | Sounding MIDI and Wait target |
|---|---|---|
| Piano | C4 → D4 | 60 → 62 |
| B♭ clarinet (`chromatic -2`) | C4 → D4 | 58 → 60 |
| E♭ alto sax (`chromatic -9`) | C4 → D4 | 51 → 53 |
| Drums | unchanged | same drums |

Our 22 bundled scores cannot prove this. **Checked:** none contains a transposing part, a chord symbol,
percussion, tab or an octave line. A small hand-written test file is needed.

## A31: correcting a transcribed note

### What a note's identity is today

There isn't one. A heard note is only `{ midi, time, duration, velocity }`
([transcribe.ts](../../../packages/protocol/src/media/transcribe.ts)). A written note keeps `time`, `duration` and
`velocity` where it came from one heard note, plus its place on the page (`start`, `length`). Reduced chords may
have no `time`. Array positions change on every rewrite, so they are not safe names.

A song is known only by file name and rounded length. Two takes called "Recording" that last 31 seconds share
their fixes. The template keeps the newest 40 songs and drops tapped beats when space runs short.

### Where an edit could live

| Place | Verdict |
|---|---|
| In the heard notes, before `songScore` | **No.** Rhythm is read from those notes. Removing one could move bar lines elsewhere. |
| In the MusicXML | **No.** The lead sheet and MIDI are not made from it, and the next rewrite loses the edit. |
| In the drawn score | **No.** Only the picture changes. |
| **On the `SongScore`, straight after `songScore` returns** | **Yes.** One place, before every page, sound and export. Bars and other notes stay put. |

So: a pure function `applyFixes(score, fixes)` in `packages/sdk/src/song/`, called in `write()`. It must also fix
`lead`, the separate copy of the tune used by the lead sheet. "Remove" leaves a rest. "Hold longer" goes no
further than the next note, and updates both the page length and the played `duration`, or "MIDI as played" would
disagree. Ties come free: the MusicXML writer splits one long note into tied pieces.

One limit in A31's own test: the lead sheet's Play sounds only chords, never the tune. Compare the written sound
in the full score instead.

### Naming a note

Each fix stores: the part, the second it was heard, the pitch heard (before any key change), and what to do. For
"hold longer", store the end as a second in the recording, so it survives Half tempo and moved bars.

After a new analysis or a change of note model, match again:

1. Look in the same part for the same heard pitch within 50 ms. That is the start tolerance our [note model
   tests](note-models.md) use.
2. **Exactly one match:** apply it.
3. **Already right** (the new analysis has the corrected pitch, or the wrong note is gone): count it as settled.
4. **None or several:** don't apply it. Keep it, and say "2 fixes no longer fit. Review them."

Never pick the nearest note and hope. Stop the work if any fix in the tests lands on another attack.

### How other editors handle it

- **Melodyne** throws edits away. Its manual warns: "Any time you switch algorithms, all editing previously
  performed on the audio source in question is lost!" (**Checked**)
- **AnthemScore** lets you lock notes, which protects them from its sensitivity slider. The manual doesn't say
  what re-processing does to them. (**Checked**)
- **Klangio** offers transcribing again with other settings. Its help page doesn't say what happens to edits.
  (**Checked**)

### The smallest safe version

- **Songs written as one line only.** Every note there comes from one heard note. Chord and piano pages merge,
  split and re-ring notes, so leave them for later.
- **No adding notes.** A missed note has no recorded event to attach to. Adding is a score editor, which the
  [transcription plan](../../plans/songs-and-scores/song-studio-transcription.md) defers.
- **Pick from a list, not from the staff.** Reuse A22's design: tap a bar, get a sheet with full-width rows ("Beat
  2 · B♭4"). Then ▲ and ▼ by semitone, Remove, Hold longer, "Hear the recording here", Undo. This avoids needing
  A16.
- **Undo and "Back to what was heard".** Easy, because the heard notes never change.
- **Storage in the piece's bundle, not `saved.songs`.** Today's 40-song limit would silently delete someone's
  corrections. The bundle also needs an app-made id for the recording, to end the same-name problem.

Value check: single-line pitch is about 96% right already, but only 53% to 59% of notes are exactly right in
rhythm and length ([transcription plan](../../plans/songs-and-scores/song-studio-transcription.md)). So these fixes clean up a good
page. They will not rescue a badly timed one; that is Fix timing's job.

## A33: a short practice video

### Can the browser do it?

Two ways. **Recording live** (`canvas.captureStream()` with `MediaRecorder`) takes 15 seconds and depends on the
phone keeping up. **Encoding frame by frame** (WebCodecs) sets every frame's time exactly and can be cancelled.

| | H.264 video encoder | AAC sound encoder | Live recording to MP4 |
|---|---|---|---|
| Safari and iOS | 16.4 | **26.0** | Yes, with a rough history (below) |
| iOS web view, as in our app | Listed the same as iOS Safari | Same | Same |
| Chrome, Android web view | 94 | 94, depending on the device | 126 for MP4 |
| Firefox | 130 on computers | No AAC | Not checked |

Versions are from MDN's compatibility data, WebKit's blog and Chrome's release notes (**Checked**). MDN copies iOS
web view values from Safari, so it is not proof for our app. Apple measured iOS 26 on 79% of iPhones on 7 June
2026; that share is probably higher now. Our app supports iOS 16, so older phones need the button hidden.

**Apple bugs that hit exactly this job (Checked in WebKit's tracker):**

- [328491](https://bugs.webkit.org/show_bug.cgi?id=328491), **open**: the AAC encoder replaces the first 1,024
  samples with silence. That is 23 ms, right on beat one.
- [302253](https://bugs.webkit.org/show_bug.cgi?id=302253): wrong AAC header data. Fixed in WebKit's code on 22
  October 2026; still broken in Safari 27.0.1.
- [299164](https://bugs.webkit.org/show_bug.cgi?id=299164), fixed: live MP4 recording in iOS 26 lost the end of
  the file.
- [324827](https://bugs.webkit.org/show_bug.cgi?id=324827), fixed September 2026: the video encoder held too many
  frames on macOS 27. Mediabunny's code says it could stall.

The library's source has workarounds for the three that affect WebCodecs. Starting the video with a short silence
also protects the first beat.

### Library and licences

- **[Mediabunny](https://github.com/Vanilagy/mediabunny)** 1.66.8 (15 December 2026) writes MP4 and replaces
  `mp4-muxer`, now deprecated by its author. MPL-2.0: free in closed or commercial products. If we change its
  files and ship them, we must publish those changes.
- Its AAC add-on for browsers without one is FFmpeg compiled to WebAssembly. It needs `wasm-unsafe-eval` in the
  page's security rules. Our tool sandbox doesn't allow that. Skip the add-on.
- H.264 carries patents. MDN says browser makers hold licences for the encoders WebCodecs uses. Using the phone's
  encoder, not shipping our own, keeps this simplest. This is not legal advice.

### Getting pictures out of the sandboxed tool

1. **Make the whole MP4 inside the tool frame, then use `lab.export`.** Best. No new picture channel, and the
   iPhone share path already exists. Needs an `mp4` export type with file checks. No change to the frame's content
   rules is expected.
2. **Send a few page pictures, the highlight times and a WAV to the app, which builds the video.** The fallback,
   and the right shape for a native plugin.
3. **Send every frame to the app.** No. About 450 messages, with flow control to invent.

WebCodecs works only in a "secure context". Our tool is an `https` frame inside a `capacitor://localhost` page.
Forum posts say that counts as secure; I could not confirm it for a nested frame.

The score is SVG, so draw it into a picture once per system, then draw the highlight box per frame. Sound: turn
the chosen steps into timed notes for `lab.render.wav`. No microphone or speaker is involved.

**Estimate** for 15 seconds, 720 × 1280, 30 frames a second, 4 Mb/s: file about 7.7 MB, under our 24 MB limit. One
raw frame is 3.7 MB, so all 450 together would be 1.7 GB. Frames must be closed as they are encoded; with four
waiting it is about 15 MB.

### Alternatives

| Way | For | Against |
|---|---|---|
| iPhone screen recording | Free, works today, includes app sound | Shows the controls; the musician trims it |
| Native plugin (`AVAssetWriter`) | Apple's own writer; avoids the web encoder bugs; works on older iOS | iPhone only; new Swift to maintain; an app release |
| Server render | Same result everywhere | Uploads private music, costs money per video, needs a queue. **No** |

### Is it worth it?

**Not yet.** People have asked for score video for years in MuseScore's forum, and it shipped in MuseScore Studio
4.7 (on computers, with FFmpeg), so some demand is real. But those users are arrangers and channel owners. The
practice-sharing habit (#100daysofpractice) is about filming **yourself**. A synthetic score with a moving
highlight shows no playing. The one peer-reviewed study I found is one guitarist writing about himself, and I read
only its summary. Our plan's rule is "add a feature when users ask for it". Nothing in the repo shows a user
asking.

## Build plan

| Step | What | Files | Test | Effort | Depends on |
|---|---|---|---|---|---|
| 1 | Sheet engine: `transpose` (−6 to 6), base notes kept, one number to page and sound. Mark parts our own check calls drums as percussion before drawing | `sheet.ts`, new `sheet-transpose.ts` and test | Unit: the +2 table, −6 to +6 and back, drums, no double shift | S | First sheet music wave on `main` |
| 2 | `<lab-sheet>` property and a Key setting in Score Player's Advanced settings. Stop playback before changing it | `ui/elements/notation/sheet.ts`, `score-player.html`, SDK `REFERENCE.md` | Extend [score-player.spec.ts](../../../tests/e2e/tools/scores/score-player.spec.ts): printed key, `expected()`, one stave alone, back to 0. Muted | S | 1 |
| 3 | "Show it for" B♭, E♭, F | Same files | Page moves, `expected()` doesn't | S | 2, ST2 |
| 4 | Bundle and recording id, then A22 chord fixes | Planned in the Aria plan | Two takes with the same name and length stay apart | L | Separate work |
| 5 | `applyFixes` and matching, no screen yet | `packages/sdk/src/song/fixes.ts`, `song.test.ts` | Eight bars: change, remove, hold a tied note; compare page, MusicXML, both MIDIs; shift times by 30 ms and 80 ms; two equal notes close together | S | 4 |
| 6 | The bar sheet, Undo, review of leftovers | `song-studio.html`, `song-studio.spec.ts` | 360 px, keyboard, change key, Half tempo, reopen, listen again | M | 5, SN1 |
| 7 | Video: phone test only | Throwaway page | See below | S | SV1 (b) |

Only Bryan can: judge the transposed sound and spelling by ear and eye, try a real phone, and run any TestFlight
build.

## Costs and risks

- **Money:** none for 1 to 6. A browser-made video also costs nothing to run.
- **Licences:** OSMD is already in the app (BSD-3-Clause). No new licence for transposing or note fixing.
- **Range:** six semitones can push notes off an instrument or far above the staff. Show the new key's name and
  let the musician judge.
- **Lost corrections** are the worst risk in A31. Hence the bundle first, and no guessing.
- **Privacy:** fixes stay with the piece. No note lists, file names or recording ids in analytics.
- **Copyright:** a video makes copyrighted sheet music easy to post. If ever built, start with the bundled public
  domain pieces and generated sound.

## Still not known

| Question | Smallest test | Go or stop |
|---|---|---|
| Does OSMD draw what its source says in our setup? | Step 1's hand-written four-part file, drawn at −6 to +6 with every part and one stave shown, comparing each note's `TransposedPitch` with our list | Any mismatch: limit to files with no transposing or tab parts, then recheck |
| Are drums without channel 10 safe after we mark them? | The same file with the channel line removed | If drums move, hide Key for that file |
| Do real rewrites keep each note's `time` on one-line songs? | Step 5: count written notes with no `time` on the existing one-line fixtures | Any without: don't offer fixes on that note |
| Is 50 ms right for matching after a model change? | Run two note models on the same saved fixtures; count unique, missing and double matches | Any wrong match: tighten it. Many missing is acceptable |
| Do WebCodecs work inside our tool frame in the iPhone app? | In a development build, show `isSecureContext`, `VideoEncoder` and AAC support inside the frame | No: use hand-over 2 or the native plugin |
| Does a 15-second video stay in time on a phone? | Clicks and flashes on beat one and the last beat; measure them in the finished file. Ten runs, plus cancel | Go if both are within 33 ms (one frame), all ten play in Photos, and nothing crashes |
| Do our musicians want it? | Count requests, or ask testers one question: "Would you post this? Where?" | Fewer than about five real yeses: leave it |

## Sources

All read 29 December 2026.

- OSMD [3.0.0 source](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/tree/3.0.0)
  (`Plugins/Transpose`, `MusicSheetCalculator.ts`, `InstrumentReader.ts`, `TabFretTransposer.ts`), and issues and
  PRs [1028](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/issues/1028),
  [1770](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/pull/1770),
  [1891](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/pull/1891),
  [2002](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/pull/2002).
- [Melodyne: Algorithm
  Inspector](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_2?env=live), [AnthemScore
  documentation](https://lunaverus.com/documentation), [Klangio:
  retranscribe](https://klang.io/help/retranscribe/).
- [WebKit features in Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/), [Safari 27
  release notes](https://developer.apple.com/documentation/safari-release-notes/safari-27-release-notes) (part
  read), MDN data for [VideoEncoder](https://github.com/mdn/browser-compat-data/blob/main/api/VideoEncoder.json)
  and [AudioEncoder](https://github.com/mdn/browser-compat-data/blob/main/api/AudioEncoder.json), [MDN codec
  selection](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Codec_selection), [WebCodecs
  specification](https://www.w3.org/TR/webcodecs/), [Chrome 126 release
  notes](https://developer.chrome.com/release-notes/126).
- [Mediabunny](https://github.com/Vanilagy/mediabunny), its [AAC
  add-on](https://mediabunny.dev/guide/extensions/aac-encoder),
  [mp4-muxer](https://github.com/Vanilagy/mp4-muxer).
- [iOS adoption](https://developer.apple.com/support/app-store/) (figures of 7 June 2026), [iPhone screen
  recording](https://support.apple.com/en-us/102653). `AVAssetWriter` is from general knowledge; [Apple's
  page](https://developer.apple.com/documentation/avfoundation/avassetwriter) gave only its title.
- [MuseScore video export](https://handbook.musescore.org/video/exporting-video), [an earlier forum
  request](https://musescore.org/en/node/309231) (search summary only), [#100daysofpractice
  study](https://doi.org/10.1177/03057356221108762) (search summary only).
- [Capacitor secure context forum
  thread](https://forum.ionicframework.com/t/https-for-the-app-server-protocol-instead-of-capacitor-on-ios/200116)
  (**Reported**, search summary only).
