# The band's sound: recorded drummers and sampled instruments

What `lab.band` plays through, where each recording comes from, and how to rebuild it. The band still
follows any chord chart, key and tempo exactly: the drums carry no pitch and are stored in beats, and
the basses and guitar are ordinary sampled instruments.

## What is recorded

| Part | Source | Licence | Credit needed |
| --- | --- | --- | --- |
| Drum grooves and fills for `rock`, `pop`, `ballad`, `funk`, `fusion`, `hip-hop`, `shuffle`, `12/8 blues`, `gospel`, `disco`, `samba` | [Groove MIDI Dataset](https://magenta.tensorflow.org/datasets/groove) (Google Magenta): real drummers playing to a click | CC BY 4.0 | Yes: on /about and in `LICENSE.md` |
| Drum kit | MuldjordKit, FreePats version (three velocity layers) | CC BY 4.0 | Yes (already there) |
| Grand piano | Salamander Grand Piano | CC BY 3.0 | Yes (already there) |
| Electric bass | [Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass), Karoryfer Samples (Squier Jazz Bass) | CC0 | No; given anyway |
| Upright bass | [D. Smolken's Rubner double bass](https://github.com/sfzinstruments/dsmolken.double-bass), pizzicato | CC0 | No; given anyway |
| Clean electric guitar | [Black And Green Guitars](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars), Karoryfer Samples (the green Gretsch) | CC0 | No; given anyway |
| Everything else (electric piano, organ, winds, strings…) | MuseScore's MS Basic SoundFont (FluidR3) | MIT | Notice in `LICENSE.md` |

Credits are shown under **Sound credits** on /about (`apps/web/src/app/AboutPage.tsx`) and in
`apps/sandbox/public/sounds/ms-basic/LICENSE.md`, which the build scripts write.

## How it plays

- **Recorded drummer** (`packages/sdk/src/music/recorded.ts`). Each groove file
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

## Rebuilding

Sources are not committed. Put them under `~/.cache/practice-lab-band-sound/`:

- `gmd/groove/`: the dataset's
  [MIDI-only zip](https://storage.googleapis.com/magentadata/datasets/groove/groove-v1.0.0-midionly.zip)
  (3 MB), unpacked.
- `src/growlybass/`, `src/doublebass/`, `src/gretsch/`: the WAV files the three repositories above
  name in `scripts/render-band-samples.ts` (`sustain/`, `pizz/`, `Samples/green/ord/`), about 110 MB.

Then `npm run sounds:band`. Order matters when rendering everything: `render-sounds.ts` rewrites the
manifest and folders, so run it first, then `npm run sounds:acoustic`, then `npm run sounds:band`.

`scripts/build-grooves.ts` holds the take chosen for each groove (`PICKS`) and picks the bars itself:
the eight plain bars in a row that best match the written groove and keep the steadiest time. Its
`--report` flag prints them as drum tab. To add a groove, add a take to `PICKS` and check the tab.

## Hearing a change

`npm run band:render -- --out DIR --tag after` renders the band offline for a few charts (blues in C,
funk in C minor, pop in C, swing, rock) in headless Chromium with its sound muted, and writes small
`.m4a` files. It prints whether each render used the recorded drummer and how many notes came from
layered samples. Render once on `main` with `--tag before` to compare.

## Not done, and why

- **Rhodes.** No free Rhodes sample set allows commercial use (jRhodes3c/3d are non-commercial). The
  one free electric piano that does, Greg Sullivan's Wurlitzer EP200 (CC BY 3.0), has few notes and
  short recordings, so held chords would cut off. The electric piano and organ are still MS Basic.
- **Jazz swing, bossa and the other grooves without a take.** The dataset's takes for these were too
  loose or too far from the written groove to choose without listening to each one.
- **Bass and comping from real performances.** No free, commercially usable source of bass or comping
  performances was found; their feel is still the arranger's (`feel.ts`).
