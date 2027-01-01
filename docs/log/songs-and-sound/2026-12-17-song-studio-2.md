# Song Studio 2, 17 December 2026

[Feature](../../features/tools/song-studio.md) · [plan](../../archive/plans/songs-and-scores/song-studio-2.md). Branch `claude/song-studio-2`.

**What people get.** One press opens the file chooser, records, or lists saved recordings. The tool then listens by
itself and writes a lead sheet, a chord chart in a jazz fake-book style and a full score, each saved as a PDF (also
MusicXML and MIDI). A tune with no clear chords is still written down. Half or double tempo, beats in a bar and the
bar line are one press each. Loop a Passage uses the shared Settings section and Play button.

**Off for now.** YouTube links (`videoLink`) and separated instruments (E27; a guide chat was started for Bryan).

**Accuracy, measured** (`tests/bench/roundtrip`, score to audio and back): the same score comes back with F 53 for
exact playing and 55 for human timing, and 67 on held-out written tunes. Tempo, meter and bar line are now chosen by
all readings together, which fixed the two failing tests, but the overall number did not rise (58, 54 and 69
before). Most misses are half or double tempo or a moved bar line, hence the one-press fixes.

**Fixed on the way**
- `lab.media.analyze` gave up in the tool after 10 s while the app was still listening (was live): 180 s now.
- Two quick presses on Record, or closing the player while the browser asked for the microphone, left a microphone
  on with nothing to stop it. The same for a video link's shared tab.
- Opening a second song waited behind the first one's transcription.
- An intro longer than a bar lost its chords and section name in the score.
- Loop a Passage took two recordings with the same name for one file. They still share their saved notes.
- A slow preview in Saved recordings could start after the dialog closed.

**Deployed** (Bryan's standing OK): sandbox `5b03f5b7` at 20:45 UTC, Worker and app `3ebeffa2` at 21:08, with U2. The
sandbox went out early, before the second full browser run finished, because U2 had started an app deploy that
needed it. Full suite on `3ebeffa2`: 1,004 passed, 8 failed under load and passed alone. Golden path: 20 of 21.

**Firefox.** Automated Firefox sends the file input a "cancel" 3 to 13 ms after the click, which closed the player, so
"Loop a Passage, my recording" failed there. The app now ignores a cancel within 250 ms; checked in Firefox on a local
build, and live with the next app release (E27). Not checked in a real Firefox window.

Live check of Song Studio (30-second test song): Chromium 18 s and WebKit 12 s from the press to the page, with the
right key, tempo and meter.

**Not tested:** a real microphone recording, a real iPhone, and a real YouTube capture (stubbed in the tests). The
phone apps get this with their next build.
