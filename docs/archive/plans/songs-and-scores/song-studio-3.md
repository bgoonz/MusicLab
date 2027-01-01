# Song Studio 3: one thing on screen at a time, and a score that can be checked

> **Archived 29 December 2026.** Finished. Song Studio today is the [feature doc](../../../features/tools/song-studio.md); what comes next is the [transcription plan](../../../plans/songs-and-scores/song-studio-transcription.md).

Bryan, 18 December 2026: "right now it is too much of a spaceship … it should do an incredibly precise job of
transcribing … refine it into a professional reusable tool … desktop, web mobile and phone application. It should
have the full feature set and be intuitively usable in each view." Mid-task: "find a full score with multiple
instruments including drums and convert that to audio, then feed it into song lab and see if it can reproduce the
score. That should be our benchmark for this."

Built on [Song Studio](song-studio.md) (16 to 17 December). Resume file (finished): [song-studio-3](../../resume/done/songs-and-sound/song-studio-3.md).
What the tool does now: [features/song-studio.md](../../../features/tools/song-studio.md). The layout changed again the same
evening ([audit](../../../log/songs-and-sound/2026-12-18-song-lab-audit.md)): Instruments, Fix timing and Save became screens that take
the page's place, the full score opens by itself, and a separated part plays alone.

## What was wrong (audit, 18 December)

Measured in a headless browser at 1280, 820 and 375 px wide, with a song open:

- **Two tools on one page.** The app's player (about 15 controls and a waveform) sat above the tool, and the tool
  repeated some of them: about 45 controls on screen, more with the collapsed parts open.
- **The answer was below the fold.** On a phone the chords and the page started after two screens of controls.
- **A second player inside the first.** Full score had its own transport with about 15 more controls.
- **The first view was the weakest.** A strummed song opened on a lead sheet whose "melody" was guesswork, while
  the chords, which are right about 97 % of the time, were one tab away.
- **Three Save buttons, one per view**, and two more for MusicXML and MIDI.
- **Two sets of bars.** The chord map counted its own bars and the written score counted others, so "bar 9" meant
  different places in different views. Chord names were jazz symbols on paper and plain names on screen.
- **Bars were one too many** on 11 of 12 test songs (17 for 16): the last chord ringing on was written as a bar.
- **The timing fixes were forgotten** the next time the same song was opened.

What already worked and stays: one press to open or record, listening by itself, the pitch of single lines, the
PDF pages, the one-press timing fixes, the separation flow.

## What competitors do (Sonnet research, 18 December; about eight products read, the rest unverified)

- **One content area with a few views**, never everything at once: Moises (chords, Grid, lyrics, mixer),
  Chordify (Overview, Diagrams), Klangio (three steps: add, choose, play and export).
- **A chord grid that follows the song is the default view.** Bars and beats, a moving marker.
- **One Export place** with PDF, MIDI and MusicXML.
- **Correction is its own mode.** Capo is the best found: tap a chord for a chooser with the likely alternatives,
  "Replace all", tap bars along with the song to set the grid, nudge the bar start, change the beat count.
- **Where they fail is rhythm, not pitch.** Reviews of Songscription, Chord ai and Capo all name shifted
  rhythms, wrong time signatures and bars that flip between 3/4 and 6/8. Klangio's phones can only view.
- Simplify chords, capo shapes and transpose are the usual paid extras.

So the tool should be one surface with views, open on the chords, keep fixes one press away, and treat rhythm as
the thing a musician must be able to put right quickly.

## What was built (version 4, 18 December)

One card. From the top: the song's name and its facts (key, tempo, beats in a bar, bars); four views; one Play
with the song's waveform; the view; one status line; Speed, Key and Loop; Fix timing and Save.

| View | What it shows |
| --- | --- |
| **Chords** (opens first) | The main progression in words, then every bar as a box with its chord, four to a line, under its section's name. The bar that is playing is marked and stays in view. Press a bar to go there; with a loop on, the loop moves there. |
| **Lead sheet** | The page as it prints: melody, chords above. |
| **Full score** | Melody, bass and (after separation) drums, with "Hear the written notes". |
| **Instruments** | Hear the bass, middle or treble; separate the song and choose which parts play. |

- **The app's player is folded away** for this tool (`lab.media.offer({ compact: true })`,
  [REFERENCE](../../../../packages/sdk/REFERENCE.md)): the tool has its own Play, position, speed, key and loop, so
  the player takes no room once a song is open. It returns by itself for a video's picture, the question before
  a separation, an error, or a Play the browser wants pressed on the page. Settings has "Show every player
  control" for markers, the speed trainer and the rest. Every older tool is unchanged.
- **Loop in bars:** off, 1, 2, 4 or 8 bars from the bar that is playing, or this section. The loop is shaded on
  the waveform and on the grid.
- **Key** names the keys ("D (+2)") and moves the sound, the chords and the page together.
- **Fix timing** (a panel, closed until pressed): Half tempo, Double tempo, Tap the beat, Beats in a bar, Bar
  line earlier and later, A bar starts here (press it as bar 1 goes by), As heard. Each press writes the song
  again at once. **The fixes are kept for the song** (its name and length) and used when it is opened again.
- **Save** (one panel): chord chart, lead sheet and full score as PDF; MusicXML; MIDI. Each saves at once.
- **Settings:** title, composer, what was playing, which lines, chord names, **Simple chords** (C for Cmaj7),
  **Roman numerals** under the chords, **Capo** ("Fret 3: play in A major" shapes), paper, Listen again.
- **One set of bars:** the grid, the loop, the sections and the pages all use the written score's bars.
- **The last chord ringing on is no longer a bar** (`songScore`): the song ends with the bar its last sound
  starts in.
- **Phone:** the card is about one screen tall (603 px at 375 px wide); the four views are one row; nothing
  scrolls sideways; the settings are in the app's Settings panel. Full screen is the app's own button.

### Checked

- Headless looks at 1280 (Chromium), 820 and 375 px (WebKit), each view and panel: `.cache/song-look/` (not in
  the repo). Playing, following, jumping, looping and transposing checked in Chromium.
- `tests/e2e/song-studio.spec.ts` rewritten: one surface, follow and jump, loop, key, fix timing, save, the fix
  kept for the next visit, a phone's fit, and the separation flows.
- **Not checked by a machine:** playing in Safari. The test browser's WebKit ends an MP3 in a `<video>` element
  at once (the player's own Play does the same there), so only Chromium proves playback. The tool's Play is now
  started in the same task as the tool's message, because Safari counts a press only there; if a browser still
  refuses, the player's own Play appears with a sentence. A real iPhone has to confirm it: [C26](../../../human-tasks.md#c26).

## The benchmark: a full score, through Song Studio, and back

`tests/bench/roundtrip/band.ts` (report: `scripts/heavy.sh npx tsx tests/bench/roundtrip/band-report.ts`).

**The scores** are finished pieces by someone else, not tunes written to suit the bench: four band scores with
drum kits from <https://github.com/m-malandro/CC0-midis> (CC0, kept in `tests/bench/roundtrip/scores/`).

| Piece | Parts | Bars, tempo |
| --- | --- | --- |
| Maybe | piano (two hands), bass, drum kit | 56 bars at 155, a two-beat pickup |
| Movin' On | two pianos, synth bass, bass, steel guitar, drum kit | 49 bars at 140 |
| Lighthearted Battle Theme | four guitars, bass, drum kit | 63 bars at 205 |
| Overture 2021 | trumpets, horns, violin, viola, flute, two guitars, piano, bass, drum kit | first 48 bars at 160 |

**The audio** is the score played with the app's recorded instruments at its own tempo and loudness (48 kHz,
never played aloud): the whole mix, and the drums, the bass and everything else on their own. Those three are
perfect stems, so "stems" below is the best a separation could do.

**Song Studio** is run as its template runs it: on the mix (the writer picks the tune and the bass), and on the
stems (the tune from the other instruments, the bass from the bass, the drums from the drums). Each is graded
three ways: as first heard; after the Fix timing presses (the true tempo and beats in a bar, the best bar line);
and on the true beats, which shows what the writer alone loses.

**The grade** for a line is the F score over notes with the right pitch, in the right place in the right bar,
with the right length: is it the same score. Drums: the right line (kick, snare, hi-hat) at the right place. Each
line is graded after the whole-bar shift (up to two bars) that lines it up best; bar lines are graded on their own,
and on 18 December allowing no shift changed only the mix on the true beats (25 to 22). Where the drums are
attempted (separated) and no drum part is written, the drums count as 0.
Song Studio writes three staves (tune, bass, drums) and chord symbols; a ten-stave score's other seven staves
are not attempted, and the report says how many notes that leaves out.

### First results (18 December 2026)

Score % is the mean of the lines written (tune and bass; drums too once separated).

| Piece | As opened | After the Fix timing presses | Separated, nothing pressed | Separated, before the drum change below |
| --- | --- | --- | --- | --- |
| Maybe | 12 | 44 | **57** | 21 |
| Movin' On | 35 | 35 | **65** | 65 |
| Lighthearted Battle Theme | 1 | 22 | **59** | 5 |
| Overture 2021 | 21 | 21 | **39** | 39 |
| All four | **17** | **31** | **55** | 32 |

By line, separated: tune 35 %, bass 68 %, drums 62 % (within a sixteenth: 66 to 80 %). As opened and fixed: tune
37 %, bass 24 %, no drum part.

What it says:

1. **Tempo, beats in a bar and bar lines.** As opened, right on two of four: Maybe was read in 6/8 (the beat
   tracker locked onto three against two) and the Battle Theme at half tempo. Each wrecks every note until Fix
   timing is pressed. Separated, right on four of four with nothing pressed, since the drums now say where the
   bar is (below).
2. **Bass.** From its own part it is heard 95 to 100 % right on three pieces and written 51 to 100 % the same:
   what is lost is length (detached eighths written as quarters). From the whole mix, 0 to 24 %.
3. **The tune is the weakest line** (14 to 46 %). These pieces have no singer, so the tune is one instrument
   among several in the "everything else" part, and the line that is followed drops into the accompaniment
   when the tune rests. A sung tune comes from the vocal part alone; the bench has no such piece yet.
4. **Drums:** kick 76 to 90 % heard, snare 73 to 94 %, hi-hat 39 to 80 %; 39 to 77 % written the same.
5. **How much of a full score is attempted.** Song Studio writes three staves and chord symbols. The tune, the
   bass and the kit are 63 %, 38 %, 28 % and 55 % of these scores' notes; the other staves (4 to 10 in all)
   become the chord symbols.
6. **Bars.** The count is the bar the last new sound starts in. Movin' On's last chord is held for five written
   bars, so 45 are found for 49.

### Since then (18 December, later)

| Piece | Separated, first results | After the three changes below |
| --- | --- | --- |
| Maybe | 57 | **72** |
| Movin' On | 65 | **72** |
| Lighthearted Battle Theme | 59 | **77** |
| Overture 2021 | 39 | **44** |
| All four | **55** | **66** |

By line, separated: tune 38 %, bass 77 %, drums 84 % (kick 76 to 90 % heard, snare 73 to 94 %, hi-hat 64 to
100 %). Unseparated: 18 % as opened, 32 % after Fix timing. Those are now decoded as the app's worker decodes
a whole band (`pipeline.ts`): the bench had given the tune and bass decoder the sound's attacks, which the app
does not, and scored 17 and 31 that way. Still not good enough: the tune is the
weak line, and every number here comes from perfect parts.

What the bench does not measure: a real separation (these parts are perfect; a real one leaks), a person's
loose timing, a singer, 3/4, 6/8 and swing, real recordings. Lengths count in full, which is strict for a lead
sheet.

`tests/bench/band.test.ts` checks the reader and the grades on the scores alone (a score graded against itself
is 100 %). The numbers above come from `band-report.ts`, which writes `.cache/listening-bench/band-report.md`
and, per piece, `true.musicxml` beside `written-*.musicxml` to open and compare.

## Accuracy: what was done, and what comes next

Done in this pass:

1. The benchmark above, so every later change has a number.
2. The last bar (11 of 12 test songs were a bar too long).
3. Timing fixes a musician can make in one or two presses and that stay with the song: Tap the beat and A bar
   starts here are new.

4. **The drums say where the bar is** (`rhythm.ts`: kick, snare, backbeat). The writer read a kit's hits as
   plain notes. Now the kick marks the first beat, the snare the beats between, and a snare on every other beat
   says how fast the beat is. Separated songs: 32 to 55 % on the bench, tempo, meter and bar lines right on
   four of four. Checked on songs that set none of it: the song bench's seven with drums are read right seven
   of seven with it and six without (`npx tsx tests/bench/song/drums-check.ts`; later the same day seven without
   too). The weights are set by hand;
   the result is the same with the backbeat weight from 6 to 12 and the others a quarter up or down. The
   drums set the bars even when the drum part is switched off (`drumPart: false`).

5. **A lone line's notes start and end with its sound** (`fitToSound` in `note-lines.ts`). A note ends where its
   sound falls away; a struck or plucked note starts where its sound jumps (the model hears a bass 27 to 53 ms
   late); a bowed or blown note keeps the model's start. Separated: 55 to 59 % (Maybe's bass 53 to 86 %).
   Moving every start, struck or not, lowered onset accuracy on the solo clips (83.5 to 81.2), so it was dropped.
6. **Drum hits are written on their nearest sixteenth** (`drumPart` in `score.ts`). 59 to 60 %.
7. **A hat counts by how far its band climbs** (`struck` in `drum-hits.ts`). A ringing cymbal's wobbles were each
   heard as a hit (355 hats heard for 116 played in Maybe), and an open hat that swells was placed a sixteenth
   late. A rise now counts when it climbs at least 0.3 of the song's strong climbs from the dip before it, and is
   placed where the climb begins. Separated: 60 to 66 %; hat F on the song bench's seven drum stems (held out)
   90 to 96 (`drums-check.ts` prints it). At 0.35 the band scores were a point higher but drive-a-150's quiet hats dropped out (92 to 80), so
   0.3. A separate, stricter share for a rise with a kick or snare under it lost half of those hats and was
   dropped.

Tried and dropped:

- **Drum hits from the unseparated mix** as the same evidence: the kick and snare detector fires on guitars
  and pianos there (hits on every eighth), so it says nothing about the bar.
- **Trusting the chord chart's bar lines more** (`chart` 0.8 to 3): the chart is right when its tempo is, and
  on Maybe its tempo is two thirds of the true one; the score fell from 57 to 8.
- **The band's-top-line decoder for the tune of the "everything else" part** in place of the one-instrument
  decoder: a little better on three pieces (53, 40, 16 against 43, 38, 14) and it moved the bar line on the
  fourth, which lost everything. Not until the bar line is steadier.

Next, in the order the bench says matters:

1. **Run the bench through the real separation** (the four songs through the live service once, the parts
   kept in the cache). It costs a few cents and is Bryan's call ([E30](../../../human-tasks.md#e30)). Until then the
   66 % is a ceiling.
2. **The beat on an unseparated song** (wrong on two of four). Either Beat This! (below; Bryan's decision), or
   our own tracker taught the same thing the drums teach: a pulse where the loud low and noisy hits alternate.
3. **Bar line on beat 1 or beat 3.** When the kick is on both, the writer leans on how the tune opens; the
   Battle Theme is right by a small margin, and a half-bar pickup counts against the truth.
4. **The tune from a part with several instruments:** stay in the register of the line, rest when it rests.
5. **Lengths:** decide what a lead sheet wants from detached notes, and grade length apart from place.
6. **More scores:** 3/4, 6/8, swing, a sung song, a slow one; and performances with a person's timing.

### Open-source models looked at (Sonnet research, 18 December)

| Model | For | Licence | Verdict |
| --- | --- | --- | --- |
| **Beat This!** (CPJKU) | Beats and bar lines | MIT code and weights; its README warns that some training files are copyrighted or under limited licences | The best single upgrade for half or double tempo and bar lines. 8 MB (small) or 78 MB; an ONNX port exists. **Bryan decides** ([E30](../../../human-tasks.md#e30): the training-data warning, a model download, where it runs). |
| All-In-One, SongFormer | Beats, sections | Weights licence not stated | Not until the licence is. |
| YourMT3+, MT3 | Every instrument's notes | GPL on one page, Apache on another; trained on non-commercial data | Not usable. |
| Transkun, Kong piano | Piano notes | Code MIT/Apache; weights from MAESTRO (non-commercial) | Not usable. |
| pYIN, CREPE | One line's pitch (a stem) | ISC, MIT | Fine; would only help single lines, which are already 96 % right. |
| LarsNet, ADTOF | Drums | Non-commercial or unknown | Not usable; our own drum detector stays. |
| Whisper | Lyrics from the vocal stem | MIT | A later feature (lyrics), on the separation service. |
| Chordino, aubio, Essentia | Chords, beats | GPL, AGPL | Not usable. |

Rule kept: no multi-gigabyte model in a musician's browser (9 December).

## Later ideas, not started

- Tap a chord to correct it (the likely alternatives first, "Replace all"), kept with the song, as Capo does.
- A marker that follows the song on the lead sheet and the full score, not only on the chord grid.
- A lead sheet that reflows to a phone's width (today the page is zoomed and panned).
- Keep a song's analysis with the song, so opening it again is instant.
- Lyrics under the melody.
- `compact` for Video Loop and other tools with their own Play.
