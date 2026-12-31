> Archived 11 December 2026. What is still open is in [the plan](band-players.md). This file is the finished part, not a task list.

# Band players: what the bass and chords play

Research and a plan, 10 December 2026. Nothing here is built. It follows [band sound](../../../features/tools/band-sound.md),
which gave the band a real drummer and recorded instruments but left the **notes and rhythms** of the bass and the
chord instrument to the hand-written rules in `packages/sdk/src/music/` (`bass-lines.ts`, `bass.ts`, `voicing.ts`,
the comping patterns in `patterns.ts`).

The question researched was narrow: how do other tools **generate** a backing band from a chord chart, and which of
their methods and data can we use for free. Not general advice on playing well.

## Where we stand

- **Bass:** two or three hand-typed one-bar "cells" per style (degree on each beat: root, fifth, octave, approach),
  picked by bar number. Swing uses a rule-based walking line.
- **Chords:** voice-led voicings (good), played on a small set of written comping rhythms.
- **Drums:** real drummers' bars and fills in 11 grooves (new).
- **Nothing connects them:** the bass does not know where the drummer's kick is, and nobody plays differently in
  bar 8 than in bar 1.

That is the simplest form of method 1 below. Every tool that sounds better does more of methods 1 to 4.

## How others solve it

| #   | Method                              | Who uses it                                                                                                                                                   | How it works                                                                                                                                                                                                                                                                                                                                                                                                              | What we take                                                                                         |
| --- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 1   | Pattern library with choosing rules | Band-in-a-Box styles, Yamaha keyboard styles, MMA, Impro-Visor                                                                                                | Patterns are played once over C7, then moved to each chord. Each pattern is tagged with how long the chord lasts (1, 2, 4 or 8 beats), which bar of the phrase it may fall on, chord type and A/B section, and has a weight. The engine picks among those that fit.                                                                                                                                                       | Many more cells, chosen by chord length, place in the phrase and weight instead of bar number        |
| 2   | Real phrases, best fit              | JJazzLab's jjSwing (open source), Band-in-a-Box RealTracks (in audio)                                                                                         | A database of 1 to 4 bar phrases a person played, each stored with the chords it was played over. For the chart's next bars, find phrases whose root movement matches, score them (chord type, tempo, whether the last note leads into the next phrase's first), lay the longest good ones first, never repeat one nearby, and fill gaps with generated bars. jjSwing's whole walking bass database is a 52 KB MIDI file. | The same for walking bass and two-feel, and later for other styles                                   |
| 3   | Rules checked against real playing  | Dias and Guedes's walking bass generator; the FiloBass study of 48 transcribed jazz bass lines                                                                | Pick a target note for each chord change, then shape a contour towards it. FiloBass measured what bassists do: the root on 68% of chord changes but only 33% of all notes; 63% of bars are four plain quarter notes; 47.5% of moves are by step; the "fifth to root" approach taught in books is rare (about 14%), semitone approaches are common.                                                                        | Numbers to tune and test our walking rules against                                                   |
| 4   | Players follow each other           | Toontrack EZbass (bass rhythm from the drum part's kick and snare), Logic's Session Players (complexity, intensity and fill dials; aware of the song section) | The bass's rhythm is taken from the drummer's kick; pitches come from the chords. A few dials change how busy everyone is, section by section.                                                                                                                                                                                                                                                                            | Bass on the kick of our recorded drummer; one "energy" value per section that all three players read |
| 5   | Timing that depends on tempo        | jjSwing's swing profile; Friberg and Sundström's measurements                                                                                                 | Swing gets more even as tempo rises (about 3:1 when slow, near 1:1 when very fast); the bass leans ahead at fast tempos; note lengths change with tempo.                                                                                                                                                                                                                                                                  | A tempo curve for swing in place of one number per groove                                            |
| 6   | Trained models                      | AccoMontage (finds piano phrases in POP909, then re-harmonises them with a neural net)                                                                        | Same "find and adapt" idea as method 2, with a model doing the adapting.                                                                                                                                                                                                                                                                                                                                                  | Nothing: needs a model, and Bryan chose no AI tracks                                                 |

**The main lesson:** the tools that sound human (Band-in-a-Box RealTracks, jjSwing, EZbass) do not write better
rules. They store what people played and solve a matching problem: which stored phrase fits these chords, at this
tempo, after that phrase. The drummer work on this branch is already that method. This plan extends it to bass and
chords.

## Data we could use

| Source                             | What it holds                                                                                                                                                                     | Licence                                                                      | Verdict                                                                                                                                                                                         |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Groove MIDI Dataset                | Real drum takes (already in use)                                                                                                                                                  | CC BY 4.0                                                                    | **Use**: the kick pattern drives the bass (step 1)                                                                                                                                              |
| GuitarSet (Zenodo 3371780)         | 180 comping takes by 6 guitarists: rock, singer-songwriter, bossa nova, jazz, funk; 3 progressions, 2 tempos; every note per string, with the chords. Notes are a 39 MB download. | CC BY 4.0, checked on Zenodo                                                 | **Use** for guitar comping (step 4). Not checked: whether note loudness is in the files.                                                                                                        |
| JJazzLab jjSwing phrase databases  | Walking and two-feel bass phrases, jazz drum patterns                                                                                                                             | LGPL 2.1                                                                     | **Bryan's call.** Shipping it in a closed app is allowed only under LGPL terms (keep it a separate, replaceable file, say so, offer its source). The method is free to re-implement either way. |
| FiloBass                           | 48 jazz bass transcriptions                                                                                                                                                       | Research only, no commercial use (a mirror says MIT; the authors' site wins) | **Don't ship.** Use only the numbers printed in the paper.                                                                                                                                      |
| POP909                             | Piano accompaniments to 909 pop songs                                                                                                                                             | Repo is MIT, but the music is arrangements of copyrighted songs              | **Don't ship**                                                                                                                                                                                  |
| Jazz Trio Database                 | Timing of piano, bass and drums in 45 hours of trio records                                                                                                                       | Audio research only; no bass pitches                                         | **Skip**                                                                                                                                                                                        |
| MMA, Impro-Visor pattern libraries | Thousands of hand-written style patterns                                                                                                                                          | GPL                                                                          | **Read for ideas only**                                                                                                                                                                         |
| Our own recordings                 | Bryan, or a bassist or pianist he knows, plays over a fixed set of charts on a MIDI keyboard                                                                                      | Ours                                                                         | **Best source for keys and non-jazz bass**; needs a person's time, see step 5                                                                                                                   |

No free, commercially usable set of real **electric bass** or **keyboard comping** performances turned up.

## Plan

**Built on 10 December (branch `claude/band-sound-97355c`, not merged):** steps 0, 1, 2, 4, 6 and 7, and the
rules-only half of step 3 (walking lines tuned to the FiloBass numbers, plus a two feel). How it works now:
[band sound](../../../features/tools/band-sound.md#what-the-players-play). **Step 3** (real walking phrases from JJazzLab, LGPL) was built on 11 December after Bryan's decision.
**Not built:** step 5 (recording our own parts; Bryan: maybe later). Step 5(a) turned out weaker than hoped: GuitarSet's pop, rock, jazz
and funk takes are strumming (9 to 12 strums a bar, or four to the bar), which is wrong on a keyboard, so keys
take only the bossa rhythm.

Each step is its own commit, fails soft to what plays today, and gets a before/after render with
`npm run band:render`. Sizes: S is a day or two, M about a week.

0. **A measuring stick (S).** A script that plays a set of charts through the arranger and prints: root on chord
   changes, share of plain quarter-note bars, step-wise moves, bars repeated exactly within 8, bass notes that land
   with a kick. Compare with the FiloBass numbers for swing. This tells us whether a change moved anything before
   Bryan has to listen.
1. **Bass locks to the drummer (S).** When a recorded groove plays, take that bar's kick hits as the bass rhythm
   (EZbass's method): a note on each kick, long or short by the gap to the next, a dead note on some ghost snares
   in funk, and the last note before a chord change is an approach note. Pitches come from the rules we have.
   Covers rock, pop, ballad, funk, fusion, hip-hop, disco, gospel. Expected to be the biggest gain per day of work,
   because the drummer's bars already vary.
2. **Choose patterns the way style engines do (S to M).** Replace "bar number picks the cell" with tags and
   weights: chord length (1, 2, 4 beats), place in the 4 and 8 bar phrase (the bar before a section change gets a
   pick-up or run, matching the drummer's fill), section energy, and no repeat of the last two choices. Applies to
   bass cells and comping rhythms alike. Then write more cells per style; with step 1 in place only the styles
   without a recorded drummer need them.
3. **Walking bass from real phrases (M).** Port jjSwing's method: a phrase file (1 to 4 bars, source chords,
   notes with their timing and loudness), a matcher by root movement, a scorer (chord type, tempo, join to the
   next phrase), longest-first tiling with no near repeats, today's `walkingBass` for uncovered bars. Also
   two-feel for first choruses and ballads. **Needs a decision on the phrases:** jjSwing's database under LGPL,
   or phrases recorded for us (step 5). Without either, tune the current rules to the FiloBass numbers instead
   (S), which is an improvement but not real playing.
4. **Guitar comping from GuitarSet (M).** A build script like `scripts/build-grooves.ts`: for each style, cut the
   comping takes into bars, keep the strum rhythm, direction and spread (the per-string timing is in the data),
   and store them against the chord length they were played over. At play time the rhythm and strum come from
   the recording and the notes from our voicer, so any chord works. Credit as for the drums. Gives rock, pop and
   ballad (singer-songwriter), bossa, jazz and funk guitar.
5. **Keys comping and electric bass phrases (M, needs a person).** No free data exists, so either (a) reuse the
   GuitarSet rhythms on keys with keyboard voicings, which is free and quick but is a guitarist's rhythm, or
   (b) build a small capture page (click, chart on screen, MIDI in, saved in the phrase format of step 3) and
   have a player record 8 to 16 bars per style over a few standard progressions. An hour of playing would cover
   every style we have.
6. **Timing by tempo (S).** Swing ratio as a curve of tempo; bass slightly ahead when fast; note lengths longer
   when slow. From jjSwing's profile and the published measurements.
7. **One band, not three parts (M).** A per-section energy value (the dials in Logic, the A/B sections in
   Band-in-a-Box): first chorus two-feel and sparse comping, later choruses walking and busier, everyone drops
   for the last bar before the top. The drummer's fills already mark those places.

Suggested order: 0, 1, 2, then 4 (data is free and checked), then 3 and 5 once Bryan decides about phrases, then 6
and 7.

## Decided (Bryan, 11 December)

1. **jjSwing's bass phrases under LGPL: yes.** Ship them as a separate, replaceable data file with the LGPL
   notice and a link to their source, credited on /about. This unblocks step 3 (real walking phrases).
2. **Recording our own parts: maybe later.** The capture page (step 5b) is not built for now; revisit after
   listening to the clips.

## Not checked

- The jjSwing database files were not opened; their size and the code's description of them is what is known.
- Band-in-a-Box and EZbass are closed; the description comes from their manuals and support pages.
- GuitarSet's files were not downloaded, so step 4's "strum direction and loudness are in the data" is from the
  paper's description.
- Dias and Guedes's paper was read in summary only.

## Sources

- Band-in-a-Box StyleMaker: <https://www.pgmusic.com/manuals/bbw2024full/chapter14.htm>
- Yamaha style format (note transposition rules and tables): <https://wierzba.hier-im-netz.de/StyleFileDescription_v21.pdf>
- Impro-Visor styles: <https://www.cs.hmc.edu/~keller/jazz/improvisor/StyleEditorTutorial.pdf>
- MMA: <https://www.mellowood.ca/mma/>
- JJazzLab (code read: `plugins/JJSwing/.../bass`): <https://github.com/jjazzboss/JJazzLab>, <https://jjazzlab.gitbook.io/user-guide/rhythm-engines/jjswing-rhythm-engine>
- FiloBass: <https://arxiv.org/abs/2311.02023>, <https://aim-qmul.github.io/FiloBass/about>
- Dias and Guedes, contour-based walking bass: <https://zenodo.org/records/850186>
- EZbass: <https://www.soundonsound.com/reviews/toontrack-ezbass>
- Logic Session Players: <https://support.apple.com/guide/logicpro/lgcpa4324884/mac>
- Friberg and Sundström, swing ratios: <https://www.speech.kth.se/music/performance/Texts/ensemble_swing.htm>
- GuitarSet: <https://zenodo.org/record/3371780>
- POP909: <https://github.com/music-x-lab/POP909-Dataset>; AccoMontage: <https://arxiv.org/abs/2108.11213>
- Jazz Trio Database: <https://github.com/HuwCheston/Jazz-Trio-Database>
- iReal Pro on how its tracks are made: <https://technimo.helpshift.com/hc/en/3-ireal-pro/faq/497-does-ireal-pro-use-ai-or-generative-ai-to-create-the-backing-tracks/>
