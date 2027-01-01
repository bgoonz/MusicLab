# Song Studio 2: open in one press, transcribe anything, print a real chart

> **Archived 29 December 2026.** Finished. Song Studio today is the [feature doc](../../../features/tools/song-studio.md).

Built 17 December 2026 ([log](../../../log/songs-and-sound/2026-12-17-song-studio-2.md)); item 4 waits for Bryan's service
([E27](../../../human-tasks.md#e27)), item 3 is off until he switches `videoLink` on. Bryan tested the first release and found it
lacking. His words, as requirements:

1. A recording is transcribed by itself; nothing to figure out. (Cause found: a recording with no clear chords, such
   as a melody, hid the score card altogether, and the score waited for its own button.)
2. Open a saved recording: a loop from the Looper, a take, a file in My files.
3. Paste a YouTube link and get a transcription.
4. AI track separation finished; Bryan's own part handed to a chat that guides him (E27).
5. "Open a song" opens the file chooser at once, here and in every other template.
6. The written score is "no good": measure it by a round trip (score, audio, transcription, the same score?).
7. "Save the chord chart" gives a PDF like a jazz fake-book page, not a text file.

## Shape

**One press in, one page out.** Open, Record, Saved or Link; the tool then listens, finds beats, chords and notes by
itself and shows the written song. Chart, Lead sheet and Score are three views of one result (`SongScore`,
`packages/sdk/src/song/types.ts`), each with one Save as PDF. Never a dead end: no chords still gives notes, no beat
still gives notes in free time, and every failure leaves the player working.

## Contracts

- `MediaOffer.open`: `"file" | "record" | "saved" | "link"`, what the app does at once after a press in the tool.
  `MediaOffer.link` with `"link"`. Absent, a press that offers the player opens the file chooser when no file is open,
  so older saved copies lose the extra click too. Without a press, or on an old host, the player shows as before.
- `SongScore` (ticks, 12 a quarter; meter; pickup; sections) is what the score writer returns and the chart draws.
- `lab.notation.songChart(score, options)` gives `{ pages, svg(page), pdf() }`; `options.view` is `"chart"` or `"lead"`.

## Findings

(below, as they come)
