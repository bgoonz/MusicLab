# Score Player: interactive notation synced to playback and recordings

[Remaining work](../../../plans/songs-and-scores/score-player.md)

**Status (5 December 2026, evening):** the playing parts of phases 1, 2, 4 and 5 are built as the SDK
element `<lab-sheet>` (`packages/sdk/src/sheet.ts`, `ui/elements/sheet.ts`) and used in two places:
the **Score Player** template (open a file, play, loop, speed, speed trainer, count-in, click, mute
parts, keyboard view, wait mode on MIDI, kept gzipped in `lab.save` when it fits) and the lesson
Scores section (same engine on the sandbox's `score.html`, with a small built-in synth).

## Starting point (already built)

| Piece                                                                                            | Where                                                                          | What it gives the Score Player                          |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------- |
| MusicXML reading, .mxl unzipping, parts, measures, tempo marks                                   | `apps/web/src/excerpts/musicxml.ts`, `zip.ts`                                  | Note times in beats per part, measure boundaries, tempo |
| Full-score display (OSMD 3.0, BSD-3) on the sandbox site                                         | `apps/sandbox/score.html`, `src/score.ts`; lessons' Scores section (`2679d3a`) | Engraving, zoom, page layout, a cursor API              |
| Sampled instruments, sample-accurate clock, count-in, tempo maps, ranges                         | `lab.sound`, `lab.clock`                                                       | Playback and looping of the score itself                |
| Recording player: speed 0.25–2 with pitch kept, transpose, A–B loop, gap, speed trainer, markers | `lab.media` (host)                                                             | Slow-down and loop of a real recording                  |
| YouTube/TikTok/Facebook players with play, seek, loop and speed                                  | `lab.video`, sandbox player pages                                              | The same for links                                      |
| Judging a performance: early, late, missed, extra; mic latency                                   | `lab.score.match`, `lab.mic`, `lab.midi`                                       | Wait mode and per-bar reports                           |
| Falling-note view, fretboard highway, `<lab-tab>`, `<lab-keyboard>`                              | `packages/sdk/src/ui`                                                          | Instrument views                                        |
| Timed lanes (chords, lyrics) over media                                                          | `lab.media` lanes                                                              | Chord and lyric strips under the recording              |

## Import and display

Guitar Pro and text tab import, phone fit, Pages layout, Full page, and excerpt fret data shipped on 6 December. The host reads Guitar Pro with alphaTab and the SDK draws tab with `<lab-tab>`. See [the alphaTab spike](alphatab-spike.md).
