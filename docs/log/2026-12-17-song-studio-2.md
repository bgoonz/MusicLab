# Song Studio 2, 17 December 2026

[Feature](../features/song-studio.md) · [plan](../plans/song-studio-2.md). Branch `claude/song-studio-2`.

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

**Not tested:** a real microphone recording, Safari, an iPhone, and a real YouTube capture (stubbed in the tests).
