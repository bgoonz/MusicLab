# alphaTab spike: Guitar Pro import

A spike, 6 December 2026. Answers decision 3 in [score-player.md](../../../plans/songs-and-scores/score-player.md#decisions-for-the-person)
("our own `<lab-tab>` only, or add alphaTab for Guitar Pro files?") and the try-it item in
[open-source inspiration 2](../../../proposals/operations/open-source-inspiration.md#2-alphatab-for-tab-scores-and-guitar-pro-files).
Nothing in the app changed. The code ran in a scratch folder against `@coderline/alphatab` 1.9.0.

**Status, 6 December 2026: built** on branch `claude/tab-import` (not deployed):
`apps/web/src/excerpts/guitar-pro.ts` reads GP3/4/5, GPX, GP7/8 and `.gtp` through
`@coderline/alphatab/core`, loaded on demand; `text-tab.ts` reads plain text tab; the passage picker
imports both and has Paste tab. Not yet tried on real files from Guitar Pro or the web.

## Answer

**Use alphaTab as a file reader in the host, not as a renderer or player.** It turns a Guitar Pro file
into the timed notes we already use (`Excerpt`), plus string and fret for every note, so tools keep our
clock, `<lab-tab>`, `<lab-sheet>`'s loop and speed trainer, and `lab.score.match`. Load it only when someone
opens a `.gp*` file.

## What was tried

A short riff written in alphaTex was exported with alphaTab's `Gp7Exporter` to a real `.gp` file (3.3 KB),
read back with `importer.ScoreLoader.loadScoreFromBytes`, and walked into the `Excerpt` shape. No outside
files were downloaded: only the npm package.

| Came through correctly                   | Notes                                                                               |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| Measures, starts and lengths in quarters | `masterBar.start / 960` (alphaTab counts 960 ticks a quarter)                       |
| Time signature changes (4/4 → 3/4)       | `timeSignatureNumerator/Denominator`                                                |
| Tempo and tempo changes (96 → 120)       | `masterBar.tempoAutomations`, `ratioPosition` inside the bar                        |
| Key signature                            | `bar.keySignature` (−7…7) and `keySignatureType`                                    |
| Pitches, chords                          | `note.realValue` is the sounding MIDI number                                        |
| String, fret, tuning, capo               | `note.string`, `note.fret`, `staff.stringTuning.tunings` (high → low), `staff.capo` |
| Bends, hammer-ons, slides, palm mute     | `note.bendPoints`, `isHammerPullOrigin`, `slideOutType`, `isPalmMute`               |
| Rests                                    | skipped beats                                                                       |

Parsing took about 8 ms in Node. It needs no DOM, so it can run in a Web Worker.

## Gotchas for the build

- **String numbers are flipped.** alphaTab's string 1 is the **lowest** string; our `<lab-tab>`
  (`3@6`) and standard tab call the low E string 6. Convert with `ours = stringCount - n.string + 1`.
- **Ties:** join a tie by the note's `tieOrigin` (same string), not "the previous note". The spike's
  simple version extended the wrong note across strings.
- **Bad bars:** alphaTab keeps an overfull bar as written (notes spill past the bar line). Clamp or
  report it like the MusicXML reader does.
- **Size:** the library does not tree-shake. Parsing alone bundles to 1.26 MB minified,
  **about 242 KiB Brotli** (300 KiB gzip). That is fine as a lazy `import()` when a `.gp*` file is
  picked, never on the homepage (already over its 300 KiB budget). The SoundFonts (1–1.3 MB) and
  Bravura font are not needed for parsing.
- **No `eval` / `new Function`**, so the app's CSP is not an issue. The DOM references in the bundle are
  render code the parser never touches.
- **No MusicXML exporter.** alphaTab writes only alphaTex and Guitar Pro 7. So `<lab-sheet>` (OSMD,
  MusicXML only) can't draw a Guitar Pro file through alphaTab. Showing a GP file as standard notation
  in the Score Player needs either our own Excerpt → MusicXML writer or alphaTab's renderer.
- **Attribution if we ever render with it:** alphaTab's licence header says the "♪ alphaTab.net" mark in
  rendered scores must stay visible, and removing it needs the maintainers' permission
  (https://alphatab.net/docs/attribution). Parsing only renders nothing, so this does not apply to the
  plan above.
- **Licence:** MPL-2.0 is per file. Using the package unmodified is fine. If we patch one of its files,
  that file's changes must be published.

## Not tested

- **Real files in older formats:** GP3, GP4, GP5 (`.gp5` is still what most sites share), GPX (GP6) and
  GP8. Only a GP7 file alphaTab wrote itself was read. A build must try real files from each format first.
- Drum tracks, multi-voice bars, triplets and tuplets, repeats and alternate endings (alphaTab's
  `MidiFileGenerator` unrolls repeats; the walk above reads bars in written order).
- Bundling through Vite in `apps/web` and running in a real browser or worker.

## Proposed build (one to two sessions)

1. **Protocol:** add an optional `frets: { string, fret, bend?, hammer?, slide? }[]` to `ExcerptNote`
   (one per pitch), and optional `tuning` / `capo` on `Excerpt`. MusicXML tab parts can fill the same
   fields later (`<technical><string>/<fret>`).
2. **Host:** `apps/web/src/excerpts/guitar-pro.ts`, loaded by `readScoreFile` with `import()` when the
   file is `.gp`, `.gp3`, `.gp4`, `.gp5`, `.gpx` or starts with a Guitar Pro header; returns the same
   `ParsedScore` as `musicxml.ts`. Same size limits. Widen the picker's `accept` and wording.
3. **Tools:** Tab Riff Trainer and Chart Play-Along read `lab.excerpt` and, when `frets` is there,
   draw it with `<lab-tab>` instead of choosing positions themselves.
4. **Tests:** unit tests from small GP files we write ourselves with `Gp7Exporter` (committed as
   fixtures), plus one or two real files per older format the person supplies or approves.
5. **Later:** Score Player showing GP files needs an Excerpt → MusicXML writer (or alphaTab's renderer,
   with its attribution).
