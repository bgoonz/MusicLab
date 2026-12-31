> Archived 11 December 2026. What is still open is in [the plan](../../../features/tools/score-library.md). This file is the finished part, not a task list.

# Score library: free scores and tabs that ship with Practice Lab

Bryan, 10 December 2026: find free, high-quality score and tab files in every format our tools read,
bundle a curated set, and let every tool that opens a score offer them. The catalog shipped on 10 December in `8b72c006`. The remaining checks and gaps are at the end.

## What's there

107 files, 1.2 MB, in `apps/sandbox/public/scores/`, served by the sandbox at `/scores/` next to the
sound library. `manifest.json` lists each file with its title, composer, instrument, level, clef,
licence, source and credit; `CREDITS.md` is the same as a table. Both are written by
`node scripts/score-library/build.mjs` from `scripts/score-library/catalog.mjs`.

| Format                         | Files | What                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------ | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MusicXML (`.mxl`, `.musicxml`) | 22    | 12 songs for voice and piano (OpenScore Lieder: Schubert, Schumann, Clara Schumann, Fanny Hensel, Brahms, Louise Reichardt); 3 piano pieces on a grand staff (Bach Minuet in A minor, Inventions 4 and 8); Bach Cello Suite 1 Menuets I and II (bass clef) and Menuet II for viola (alto clef); Soldier's Joy and Red Apple Rag (fiddle); Stille Nacht (voices); the opening of Eine kleine Nachtmusik (string quartet: treble, alto and bass clefs) |
| Guitar Pro 7 (`.gp`)           | 16    | 13 classical guitar pieces (Bach/Petzold Minuet in G, Bach Prelude BWV 999, Greensleeves, Carcassi Op. 60 Nos. 1 and 7, Giuliani Op. 50 Nos. 1 and 2, Carulli Op. 241 Nos. 1 and 5, Sor Op. 35 No. 1, Mertz Andante, Horetzky's Au clair de la lune and Auld Lang Syne) and 3 bass lines (the two cello menuets, Soldier's Joy)                                                                                                                      |
| Text tab (`.txt`)              | 16    | The same 16 as plain tab, with meter and tempo lines                                                                                                                                                                                                                                                                                                                                                                                                 |
| MIDI (`.mid`)                  | 28    | The Mutopia originals: the guitar pieces (plus Carcassi Op. 60 No. 3), 7 piano pieces (adds Schumann's Träumerei and Von fremden Ländern, Clementi Op. 36 No. 1, an English Suite bourrée), the Cello Suite 1 Prelude and Menuets, Eine kleine Nachtmusik, the fiddle tunes, Stille Nacht                                                                                                                                                            |
| ABC (`.abc`)                   | 25    | Play It as Written's 20 built-in tunes (treble, bass and alto clef) as files, plus the fiddle tunes, Stille Nacht and the cello menuets                                                                                                                                                                                                                                                                                                              |

Licences: 57 public domain, 32 CC0, 18 CC BY (12 CC BY 3.0, 6 CC BY 4.0). No share-alike, no
non-commercial. Levels: 44 easy, 52 medium, 11 hard.

## Formats the app reads (checked in the code)

| Reader                                                       | Formats                                                                                                     | Where                                   |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Passage picker (`lab.excerpt`, tools with `"excerpt": true`) | MusicXML `.musicxml/.xml/.mxl`; Guitar Pro `.gp/.gp3/.gp4/.gp5/.gpx/.gtp`; text tab `.txt/.tab`, pasted tab | `apps/web/src/excerpts/read-score.ts`   |
| `lab.reading.open` (Play It as Written)                      | MusicXML, MIDI `.mid`, ABC `.abc`                                                                           | `packages/sdk/src/reading/`             |
| `<lab-sheet picker>` (Score Player)                          | MusicXML                                                                                                    | `packages/sdk/src/ui/elements/sheet.ts` |
| Lesson scores                                                | MusicXML                                                                                                    | `apps/web/src/lessons/LessonScores.tsx` |

Not read anywhere: Power Tab `.ptb`, TuxGuitar `.tg`, LilyPond `.ly`, MuseScore `.mscz/.mscx`. So the
library carries no files in those formats.

## Sources compared

The gate was the licence: public domain, CC0 or CC BY (share-alike only if it could work for a
bundled file; none was needed). The other test was quality: correctly notated, playable, and in a
format we read without a converter we don't have (no MuseScore or LilyPond on this Mac).

| Source                                                                  | Formats                                                                                                                       | Licence                                                                                | Verdict                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **OpenScore Lieder Corpus** (github.com/OpenScore/Lieder)               | MuseScore `.mscx` in its own repo; MusicXML `.mxl` copies in the **When in Rome** corpus (github.com/MarkGotham/When-in-Rome) | **CC0** (each file says `OpenScore (CC0)` and names its transcriber and IMSLP source)  | **Used**: 12 songs. Carefully proofread volunteer transcriptions; voice + piano is good for singers, pianists and reading. The When in Rome repo itself is CC BY-SA, but that covers its analyses: the score files are unchanged OpenScore exports.                                                                                                            |
| **Mutopia Project** (mutopiaproject.org)                                | LilyPond, MIDI, PDF                                                                                                           | Per piece: public domain, CC BY, or CC BY-SA                                           | **Used**: 27 MIDI files, public domain and CC BY only (licence and typesetter read from each piece's `.rdf` and `.ly`). Clean LilyPond engravings, so the MIDI is exact (no humanised timing), which is what made the Guitar Pro, tab, MusicXML and ABC conversions possible. Its guitar section (~300 pieces) is the best free classical guitar source found. |
| OpenScore String Quartets, Open Well-Tempered Clavier, Open Goldberg    | `.mscx`, PDF                                                                                                                  | CC0                                                                                    | Not used: no MusicXML we could fetch directly, and no MuseScore here to convert. The When in Rome copies of the WTC preludes have no source or rights line, so they were left out. Good next step with MuseScore installed.                                                                                                                                    |
| IMSLP                                                                   | Mostly PDF scans; some user MusicXML                                                                                          | Mixed; many scans carry restrictive terms                                              | Not used: per-file checking and its download disclaimers aren't polite to automate. A few CC BY MusicXML files there could be added by hand.                                                                                                                                                                                                                   |
| music21 corpus                                                          | MusicXML, ABC, Humdrum                                                                                                        | Mixed: the Bach chorales are "used by permission" (Margaret Greentree), others unclear | Not used: permission isn't a licence we can pass on.                                                                                                                                                                                                                                                                                                           |
| PDMX (Public Domain MusicXML, 250k MuseScore uploads)                   | MusicXML                                                                                                                      | Uploader-declared PD/CC0                                                               | Not used: these are MuseScore.com user uploads whose rights rest on the uploader's say-so (the brief excluded those); quality varies.                                                                                                                                                                                                                          |
| The Session (thesession.org data dump)                                  | ABC                                                                                                                           | Custom licence that **forbids any use with large language models**                     | Excluded: Practice Lab has an AI builder and AI help.                                                                                                                                                                                                                                                                                                          |
| Nottingham Music Database (ABC)                                         | ABC                                                                                                                           | No licence stated; the Ashover subset's rights are held by Mick Peat                   | Excluded.                                                                                                                                                                                                                                                                                                                                                      |
| classtab.org                                                            | Text tab, MIDI                                                                                                                | No licence stated (tabbers keep their rights; the site grew out of OLGA)               | Excluded.                                                                                                                                                                                                                                                                                                                                                      |
| Ultimate Guitar, Songsterr, MuseScore.com uploads, any copyrighted song | —                                                                                                                             | —                                                                                      | Excluded by the brief.                                                                                                                                                                                                                                                                                                                                         |

No source offers Guitar Pro or text tab files under a free licence for public-domain pieces. So the
library's Guitar Pro and tab files are **made from Mutopia's guitar MIDI**: each note placed on a string
and fret (a search over the whole piece that keeps the hand in one position, frets 0–15, strings in
pitch order), then written as Guitar Pro 7 through alphaTab's own exporter and as text tab. Their
licence and credit are the source's. Bass versions are the cello menuets an octave down and the fiddle
tune two octaves down. MusicXML and ABC for single lines come from the same MIDI. Files with triplets
or grace notes (Carcassi Op. 60 No. 3, the Schumann and Clementi pieces, the English Suite) ship as MIDI
only; the quartet keeps its first 20 bars with grace notes left out.

## Where tools offer it

- **Passage picker** (above every tool with `"excerpt": true`: Rhythm Reading, Wait Mode Play-Along,
  Tab Riff Trainer, Play It as Written): **Library…** beside Import and Paste tab lists the MusicXML,
  Guitar Pro and tab files by instrument, easiest first, with each piece's credit and licence. Opening
  one goes to the usual part-and-bars form. `apps/web/src/excerpts/score-library.ts`.
- **`<lab-sheet picker>`** (Score Player, and any tool built with it): a **Library…** list of the
  MusicXML scores beside Open a score; the credit shows under the toolbar after it opens.
- **Play It as Written**: a **Library** group in the Tune list (songs, fiddle tunes, cello and viola
  lines, the quartet), opened with `lab.reading.open`; their credits are added to "Where the tunes come
  from". Its own 20 tunes aren't listed twice.
- **`lab.library`** in the SDK (`list`, `open`, `url`, `creditLine`; REFERENCE.md), so new tools and
  the AI builder can offer it too.
- **/about** has a Score credits section linking the full `CREDITS.md`.

All of it fails soft: if the manifest can't be fetched, the list isn't shown (the picker says the
library isn't available and Import still works); a file that won't load is an error on that choice only.

## Deploying it

- The sandbox's `connect-src` now allows `<sandbox>/scores/` as well as `/sounds/` (static files on
  the sandbox's own origin, nothing else). Cloudflare `_headers`, the offline copy in the apps, and the
  local server's file types are updated. **Ships in a sandbox deploy** (files, headers and SDK) **plus an
  app deploy** (the picker and /about), and a **Worker deploy** for the builder's copy of REFERENCE.md.
- Tests: `scripts/score-library.test.ts` (every file opens with the passage picker's readers or
  `lab.reading`; each text tab holds the same notes as its Guitar Pro file; licences and credits in the
  manifest) and `tests/e2e/score-library.spec.ts` (picker at desktop and 375 px, Score Player, Play It
  as Written).

## Not covered yet

- Guitar Pro and tab are machine-fingered from MIDI: playable and low on the neck, but not the
  fingering an editor would print, and held bass notes become one rhythm per onset (each slice lasts
  until the next note). Worth a guitarist's look at a few.
- No rock/pop-style tabs (riffs, bends, slides): no free-licensed source exists for real songs.
  Tab Riff Trainer's own riffs cover that.
- No jazz lead sheets or chord charts, no drums, no MuseScore-only sources (OpenScore quartets,
  OpenWTC). With MuseScore's command line, `scripts/score-library/build.mjs` could convert those.
- The iOS/Android offline copy now includes `scores/` (1.2 MB); not checked on a device.
- Lesson scores (`LessonScores.tsx`) don't offer the library.
