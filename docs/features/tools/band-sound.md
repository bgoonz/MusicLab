# The band's sound: recorded drummers and sampled instruments

What `lab.band` plays through, where each recording comes from, and how to rebuild it. The band still
follows any chord chart, key and tempo exactly: the drums carry no pitch and are stored in beats, and
the basses and guitar are ordinary sampled instruments.

## What is recorded

| Part                                                                                                                                 | Source                                                                                                                                                                                                                                                                           | Licence   | Credit needed                      |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ---------------------------------- |
| Drum grooves and fills for `rock`, `pop`, `ballad`, `funk`, `fusion`, `hip-hop`, `shuffle`, `12/8 blues`, `gospel`, `disco`, `samba` | [Groove MIDI Dataset](https://magenta.tensorflow.org/datasets/groove) (Google Magenta): real drummers playing to a click                                                                                                                                                         | CC BY 4.0 | Yes: on /about and in `LICENSE.md` |
| Drum kit                                                                                                                             | MuldjordKit, FreePats version (three velocity layers)                                                                                                                                                                                                                            | CC BY 4.0 | Yes (already there)                |
| Grand piano                                                                                                                          | Salamander Grand Piano                                                                                                                                                                                                                                                           | CC BY 3.0 | Yes (already there)                |
| Electric bass                                                                                                                        | [Fashionbass](https://github.com/sfzinstruments/karoryfer.fashionbass), Karoryfer Samples (Jazz-style bass, direct; since 12 December 2026)                                                                                                                                      | CC0       | No; given anyway                   |
| Cello, bowed double bass, clarinet (also the drone's)                                                                                | [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE), Versilian Studios (cello section, solo double bass, clarinet; held notes); `scripts/sounds/samples/render-orchestra-samples.ts`                                                                                                             | CC0       | No; given anyway                   |
| Violin, viola, string ensemble, flute, piccolo, oboe, bassoon, French horn, trombone, tuba (since 21 Dec 2026)                       | [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE), Versilian Studios: held notes, a soft and a loud layer (piccolo: one); `scripts/sounds/samples/render-vsco-samples.ts`. The ensemble is the cello, viola and violin sections by range. The few notes past the library's range stay MS Basic | CC0       | No; given anyway                   |
| Upright bass                                                                                                                         | [D. Smolken's Rubner double bass](https://github.com/sfzinstruments/dsmolken.double-bass), pizzicato                                                                                                                                                                             | CC0       | No; given anyway                   |
| Clean electric guitar                                                                                                                | [Black And Green Guitars](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars), Karoryfer Samples (the green Gretsch). By default only its soft takes play, at every velocity (Bryan, 21 Dec 2026)                                                               | CC0       | No; given anyway                   |
| Nylon-string guitar                                                                                                                  | [Spanish classical guitar](https://freepats.zenvoid.org/Guitar/acoustic-guitar.html), FreePats; `scripts/sounds/samples/render-new-samples.ts`                                                                                                                                                  | CC0       | No; given anyway                   |
| Steel-string guitar                                                                                                                  | Martin HD28 by Jeff Learman, [Discord SFZ GM Bank](https://github.com/sfzinstruments/Discord-SFZ-GM-Bank); `scripts/sounds/samples/render-new-samples.ts`                                                                                                                                       | CC0       | No; given anyway                   |
| Trumpet                                                                                                                              | [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE), Versilian Studios (trumpet, sustained, loud); `scripts/sounds/samples/render-new-samples.ts`                                                                                                                                                | CC0       | No; given anyway                   |
| Everything else (electric piano, organ, vibraphone, marimba, saxes, choir, banjo)                                                    | MuseScore's MS Basic SoundFont (FluidR3)                                                                                                                                                                                                                                         | MIT       | Notice in `LICENSE.md`             |

These are the defaults. Every sound an instrument has had is kept as a choice: see
[Instrument sounds](#instrument-sounds-settings) below.

Credits are shown under **Sound credits** on /about (`apps/web/src/app/public/AboutPage.tsx`) and in
`apps/sandbox/public/sounds/ms-basic/LICENSE.md`, which the build scripts write.

## How it plays

- **Recorded drummer** (`packages/sdk/src/music/drums/recorded.ts`). Each groove file
  (`sounds/ms-basic/grooves/<name>.json`, 2–5 KB) holds eight bars in a row from one take plus that
  drummer's fills, each hit with its own time and loudness. With `feel: "human"` in 4/4 the arranger
  plays those bars round and round, one of the fills at the end of eight bars (and most four-bar
  phrases) and a crash on the bar after. The bass and chords take the drummer's measured swing.
  The band fetches the file when a groove is chosen (`loadRecordedGroove` in `samples.ts`).
- **It falls back by itself.** No file, a failed fetch, a file that doesn't parse, a bar that isn't
  4/4, `humanize` under 0.5, swing forced with `lab.clock.setSwing`, a custom pattern, or
  `drummer: "pattern"`: the groove's programmed pattern plays, as before. Grooves without a take
  (swing, bossa, reggae, country, waltz, the Latin percussion grooves) always use their pattern.
- **Layered instruments** (`LayeredSampler` in `samples.ts`). The manifest's `layers` give an
  instrument a soft and a loud layer and two takes of each note. A note plays from the layer nearest
  its velocity, at a gain that keeps loudness proportional to velocity, and takes turns between the
  takes. The loud layer's first take is also the plain sample set, which is what plays if the layers
  fail to load; until anything loads, the synth stand-in plays, as for every sampled instrument.

## Instrument sounds (Settings)

Since 21 December 2026 (Bryan: "all the alternatives for different sounds for each instrument rather than
one default for the entire website"), an instrument can have more than one set of samples, and the
musician picks one under **Settings › Instrument sounds**; the site's default plays otherwise.

| Instrument                                                                                                                              | Default                                   | Also to choose                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clean electric guitar                                                                                                                   | Recorded, soft takes (Black And Green)    | Recorded (loud and soft); MuseScore Basic; FreePats FSBS jazz clean (Fender); Karoryfer Emilyguitar (Epiphone, flatwounds); Karoryfer Shinyguitar (archtop) |
| Electric bass                                                                                                                           | Recorded (Fashionbass)                    | Recorded (Growlybass, 10–12 Dec); MuseScore Basic                                                                                                           |
| Grand piano                                                                                                                             | Recorded (Salamander Grand)               | MuseScore Basic                                                                                                                                             |
| Upright bass                                                                                                                            | Recorded (Rubner double bass)             | MuseScore Basic                                                                                                                                             |
| Nylon-string guitar, steel-string guitar                                                                                                | Recorded (Spanish classical; Martin HD28) | MuseScore Basic                                                                                                                                             |
| Violin, viola, string ensemble, cello, bowed double bass, French horn, trombone, tuba, trumpet, bassoon, clarinet, flute, oboe, piccolo | Recorded (VSCO 2)                         | MuseScore Basic                                                                                                                                             |
| Electric piano                                                                                                                          | MuseScore Basic                           | Rhodes (jRhodes3d, CC BY 4.0); Wurlitzer EP200 (Greg Sullivan, CC BY 3.0)                                                                                   |
| Organ                                                                                                                                   | MuseScore Basic                           | FreePats drawbar, percussive and rock organs; VCSL pipe organ                                                                                               |
| Alto, tenor, soprano, baritone sax                                                                                                      | MuseScore Basic                           | Karoryfer Weresax; VCSL tenor (Brett); VCSL saxello; Karoryfer Bear Sax (1926 Conn)                                                                         |
| Vibraphone, marimba                                                                                                                     | MuseScore Basic                           | VCSL vibraphone (hard mallets); VCSL marimba                                                                                                                |
| Banjo                                                                                                                                   | MuseScore Basic                           | ganjo (6-string guitar-banjo)                                                                                                                               |

The 16 sets added on 21 December (the electric piano to the banjo above, and the three new guitars) come
from `scripts/sounds/samples/render-alt-samples.ts` (below); the instruments that had only MS Basic keep it as their
default, now named (`set: "ms-basic"`, label "MuseScore Basic") so Settings lists them. Only the choir
still has MS Basic alone and isn't listed. The drum kit (MS Basic until 9 Dec) isn't a choice yet.

- **Manifest.** An instrument's entry is its default set, as before (`notes`, `layers`, `release`), plus
  `set` (the default's id), `label` and `sets`: the other sets by id, each with its own `label`, `notes`,
  `release`, `layers` and `dir`. A set's plain sample of a note is `files[note]` if given, else
  `<dir>/<note>.mp3` (`samplePath` in `packages/sdk/src/sound/sound-sets.ts`). The guitar's default uses
  `files` to make its soft first takes the plain samples.
- **Files.** Every other set is under `sounds/ms-basic/sets/<instrument>/<set>/`, recovered from git at
  the commit before it was replaced (MS Basic renders, Growlybass) and retuned like the rest (`retune-samples
--dry` covers every set). The default sets' paths are unchanged. `sets/` is 27 MB in the repository and the
  sandbox (13 MB before the 21 December sets), and stays out of the apps' offline copy (`shipsOffline` in `apps/sandbox/headers.mjs`): offline,
  an instrument plays its default.
- **Only the chosen set downloads.** A tool fetches the samples of the set chosen for the instruments it
  plays, note by note as before; no other set is ever fetched. The manifest that lists the sets is 99 KB
  (9 KB gzipped), up from 39 KB (5 KB) before sets and 58 KB (6 KB) before the 21 December sets. The Settings list fetches only the manifest, when the musician opens
  it, and a set's few samples when its ▶ is pressed.
- **Reaching tools.** The choice is a user setting (`instrumentSounds`, synced to the account; it is the
  20th field, the most `firestore.rules` allows). The app hands it to each tool in `init` (`sounds`) and
  sends a `sounds` input when it changes (`apps/web/src/services/sound/instrument-sounds.ts`,
  `sandbox/controller.ts`); the SDK keeps it with `setSoundChoices`.
- **Changing over.** A loaded instrument moves to the new set the next time it plays: the same notes load
  from the new set while the old samples keep playing, then every sampler of it (effect buses' copies too)
  swaps over. A set that can't be fetched gives way to the default for the rest of the page, with a warning
  in the console; the synth stand-in plays only when nothing can.
- **Adding a set.** Put its files under `sets/<instrument>/<id>/`, add it to the instrument's `sets` with a
  label, credit it in `LICENSE.md` and on /about. `recorded.test.ts` checks every set's files exist.
  `scripts/sounds/samples/render-sounds.ts` rewrites the whole manifest and would drop the sets: re-add them after running it.

## What the players play

Added 10 December 2026 from the [band players plan](../../archive/plans/tools-and-templates/band-players.md). All of it is in
`packages/sdk/src/music/players.ts` and `arrange.ts`, applies with `feel: "human"` and `humanize` of 0.5
or more, and is turned off by `players: "written"` (one written pattern per bar, as before).

- **Bass on the kick.** Where a recorded drummer plays and the bass style is pop, ballad, funk, hip-hop or
  Motown, the bass takes its rhythm from that bar's kick hits, at the drummer's own time: the root when a
  chord arrives, mostly roots with fifths and octaves between, a lead-in note before a change. Funk adds
  dead notes on ghosted snares and an octave or seventh answering a backbeat. Under a drum fill the bass
  leaves the second half of the bar open. Rock, disco, boogie and Latin lines keep their written
  rhythm and lean on the notes the kick lands with.
- **Walking bass from real phrases.** A walking bass plays JJazzLab's recorded walking and two-feel
  lines (1,155 and 336 bars; `bass-phrases/*.json`, 139 KB, about 35 KB gzipped; LGPL 2.1, so they ship
  as their own replaceable file with the licence and a README beside them, and are credited on /about).
  `music/walking-phrases.ts` cuts them into every 1 to 4 bar window and, for the chart's next bars,
  finds windows whose chords change on the same beats and move by the same intervals, of the same
  family (major, dominant, minor, half-diminished...), with every note on a beat in the chart chord's
  scale and a chord tone where each chord arrives. Longest first, the one that led into the chord the
  chart goes to next, never one heard in the last 32 bars; moved to the chart's key, an octave near the
  last note, played with the bassist's own time and loudness. A phrase planned over several bars is
  dropped if the chart changes under it. In common jazz charts every bar finds one.
- **Walking bass by rule** (where no phrase fits, or the phrases can't load). Each bar draws its approach note and its path by weight, set from the FiloBass
  measurements of real lines: a half step into the next root far more often than its fifth, mostly
  steps, about six bars in ten plain quarter notes and the rest with a soft pick-up. A swing band's
  first time through a chart of eight bars or more is in two (root and fifth in half notes).
- **Choosing patterns.** Bass cells and comping rhythms are picked by weight: the plain one leads each
  four-bar phrase, busier ones as the band opens up, one that leads into the next chord at the end of a
  phrase, and never the one just played.
- **A real guitarist's strumming.** When the comping instrument is a guitar, the rock, pop, ballad, bossa,
  swing and funk grooves play twelve bars of a GuitarSet guitarist's strums (`comping/*.json`, 10 KB in
  all; `recorded-comp.ts`): when each falls, how long it rings, down or up and how fast, and whether it
  takes the whole chord, the low strings or the top ones. The notes are the band's own voicing of the
  chart's chord. Keys take only the bossa rhythm; the others are strumming and far too busy for a
  keyboard, so keys comping is still the written rhythms, now chosen by weight.
- **Energy and tempo.** One value for the place in the form: the first time round sits back, later rounds
  open up, the last two bars of a long form lift. It sets how busy the chosen patterns are and a small
  loudness range. Swing evens out as the tempo rises (full to 110 bpm, 0.85 at 180, under half by 300),
  and a walking bass leans a few milliseconds ahead above 160.

`npx tsx scripts/sounds/band/band-measure.ts` prints, for nine charts, written against live: root on chord changes,
plain quarter-note bars, steps, bass notes that land with a kick, and how often a bar repeats.
`--tab funk` prints eight bars as text.

## Rebuilding

Sources are not committed. Put them under `~/.cache/practice-lab-band-sound/`:

- `gmd/groove/`: the dataset's
  [MIDI-only zip](https://storage.googleapis.com/magentadata/datasets/groove/groove-v1.0.0-midionly.zip)
  (3 MB), unpacked.
- `src/fashionbass/`, `src/doublebass/`, `src/gretsch/`: the WAV files the three repositories above
  name in `scripts/sounds/samples/render-band-samples.ts` (Fashionbass's finger samples, `pizz/`, `Samples/green/ord/`),
  about 120 MB. `--only electric-bass` rebuilds one instrument.
- `src/nylon/` (FreePats' SFZ+FLAC 7z, unpacked, 10 MB), `src/martin/` (the Discord bank's
  "026-Acoustic Guitar (steel)" WAVs, 3 MB), `src/trumpet/` (VSCO 2 CE `Brass/Trumpet/sus` loud takes,
  13 MB): then `npx tsx scripts/sounds/samples/render-new-samples.ts [--only trumpet]`. FreePats' steel-string guitar
  was not used: it is GPL, which does not fit the App Store.

- `src/vsco/`: the VSCO 2 CE folders named in `scripts/sounds/samples/render-vsco-samples.ts`, with the repository's own
  paths (about 510 MB): then `npx tsx scripts/sounds/samples/render-vsco-samples.ts [--probe] [--only violin]`. It
  measures each file's pitch and leaves out any named an octave off (four on 21 Dec 2026).
  Why not a fuller MuseScore set: MuseScore_General-HQ differs from MS Basic only in its string
  ensembles, and every MS Basic preset has one loudness layer and 6–18 samples.

- `jjazzlab/db/`: the three MIDI files from JJazzLab's
  `plugins/JJSwing/src/main/resources/org/jjazz/jjswing/bass/db/` (84 KB), and `jjazzlab/LICENSE`;
  then `npx tsx scripts/sounds/band/build-bass-phrases.ts`.
- `guitarset/jams/`: GuitarSet's [annotation.zip](https://zenodo.org/records/3371780) (39 MB), unpacked.

Then `npm run sounds:band`. Order matters when rendering everything: `render-sounds.ts` rewrites the
manifest and folders, so run it first, then `npm run sounds:acoustic`, then `npm run sounds:band`, then
`render-new-samples.ts`, then `render-vsco-samples.ts`, then `npx tsx scripts/sounds/samples/shape-samples.ts` (alto sax starts, baritone sax
fundamental, clean guitar sustain; it records what it wrote in `scripts/sounds/samples/shape-samples.json`, so a second
run changes nothing) and last `scripts/sounds/samples/retune-samples.ts`.

### Alternative sound sets (in the app since 21 December 2026)

`scripts/sounds/samples/render-alt-samples.ts` renders choices for the "Instrument sounds" setting: jRhodes3d and the
Wurlitzer EP200 (electric piano), Weresax, Bear Sax, VCSL tenor and saxello (saxes), FSBS jazz,
Emilyguitar and Shinyguitar (clean guitar), FreePats drawbar, percussive and rock organs and the VCSL
pipe organ, VCSL vibraphone and marimba, ganjo and the Kay 5-string (banjo). It writes only to
`~/.cache/practice-lab-band-sound/alt/<instrument>/<set-id>/`: the MP3s, a `manifest-fragment.json`
(the instrument's manifest entry, paths relative to `alt/`), `CREDITS.md` and the source's licence, plus
`alt/report.json` (notes, sizes, pitch and level per set). It shapes, retunes and levels each set itself,
so `shape-samples.ts` and `retune-samples.ts` are not run on it.

Sources, each unpacked in its own folder under `~/.cache/practice-lab-band-sound/src/` (the URLs are in
the script's `SETS`): the sfzinstruments repositories (`jlearman.jRhodes3d` at or after commit
`4508215`, `karoryfer.weresax`, `karoryfer.bear-sax`, `karoryfer.emilyguitar`, `karoryfer.shinyguitar`,
`GregSullivan.E-Pianos`, `ganjo`, `FlameStudios.Kay5StringBanjo`), a sparse clone of VCSL (`vcsl/`), the
FreePats archives unpacked into `freepats-*/x/`, and the GPL text in `gpl-3.0/gpl-3.0.txt`. Then
`npx tsx scripts/sounds/samples/render-alt-samples.ts [--probe] [--only <set-id>]`. The Kay banjo is GPL, like the
FreePats steel-string guitar above, so it was left out (App Store); the other 16 are in the app.

To bring a re-rendered set in: copy its folder's MP3s to `sets/<instrument>/<set-id>/`, put its
fragment's `entry` (with `label`, `dir: "sets/<instrument>/<set-id>"` and every path prefixed `sets/`)
under the instrument's `sets`, then `npx tsx scripts/sounds/samples/retune-samples.ts --dry --only <path>` on each file.
On 21 December one file needed a second pass the render script doesn't make: the percussive organ's E3
(`freepats-percussive/52.mp3`) kept a lower line at −20 dB after its one comb, and `retune-samples.ts`
took it out.

`scripts/sounds/band/build-grooves.ts` holds the take chosen for each groove (`PICKS`) and picks the bars itself:
the eight plain bars in a row that best match the written groove and keep the steadiest time. Its
`--report` flag prints them as drum tab. To add a groove, add a take to `PICKS` and check the tab.

## Hearing a change

`npm run band:render -- --out DIR --tag after` renders the band offline for a few charts (blues in C,
funk in C minor, pop in C, swing, rock) in headless Chromium with its sound muted, and writes small
`.m4a` files. It prints whether each render used the recorded drummer and recorded comping and how many
notes came from layered samples. `--written` renders the parts as they were before the live players
(`players: "written"`), for a before/after pair from one checkout.

## Not done, and why

- **Real electric bass and keyboard performances.** No free, commercially usable set exists. The
  non-walking bass is rules on top of a real drummer's kick, and keys comping is written rhythms;
  recording our own parts is "maybe later" ([plan](../../archive/plans/tools-and-templates/band-players.md)).
- **Rhodes.** jRhodes3d was relicensed to CC BY 4.0 on 22 Nov 2026 and is a choice under Settings since
  21 Dec, as is Greg Sullivan's Wurlitzer EP200 (CC BY 3.0; few notes, short recordings). The default
  electric piano and organ are still MS Basic.
- **Jazz swing, bossa and the other grooves without a take.** The dataset's takes for these were too
  loose or too far from the written groove to choose without listening to each one.
- **Bass and comping from real performances.** No free, commercially usable source of bass or comping
  performances was found; their feel is still the arranger's (`feel.ts`).
