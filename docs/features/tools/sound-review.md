# Sound review

A staff page to rate every sound the app can make: task 0.5 of the
[professional tool plan](../../plans/product/professional-tool.md), for Bryan's sitting in task 1.2
([C10](../../human-tasks.md)). Admin › System › Sound review (`/admin/system#sounds`).

Each clip plays with Keep, Fix or Cut and an optional note (keys K, F, C; R replays, N goes to the next
one not rated). Keep moves on by itself; Fix and Cut wait for a note, and Enter moves on. **Ratings change
nothing in the pickers.** Task 1.2 acts on them: a "cut" sound leaves the pickers (kept in
[the archive](../../archive/README.md)) and "fix" goes back to [band sound](band-sound.md).

## What is on the page

74 clips: the 22 band styles; the 30 sampled instruments, 4 synth sounds and the drum kit; the 12 sounds
Intonation Drone's picker offers; and the 5 metronome clicks.

| Group            | What each clip is                                                                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Band styles      | Eight bars with `lab.band`, its usual tempo, chords and two instruments, drums, the room reverb, and the recorded drummer and rhythm where the app has one |
| Instruments      | A short phrase for what the instrument does (chords, a bass line, or a melody); the drum kit plays each drum once                                          |
| Drone sounds     | Ten seconds of `lab.sound.drone` on C3 at half volume, as the drone plays it                                                                               |
| Metronome clicks | Two bars of four at 100 bpm                                                                                                                                |

Each style is heard at one tempo and on one chord progression, so a rating is of the style as heard there.

## Rendering the clips

```bash
npm run sounds:review
```

Headless Chromium with its output muted, offline: nothing is heard. It waits its turn behind other heavy
runs (`scripts/heavy.sh`) and takes a few minutes. `-- --only style-` renders only the clips whose id
starts so and keeps the rest; `-- --out DIR` writes somewhere else.

- Instrument, click and drum-kit clips use `lab.render.wav`, as a tool calls it. The band and the drone
  run on the clock and on timers, which `lab.render.wav` doesn't run, so
  [their page](../../../scripts/sound-review/page.ts) keeps an offline audio context current until the render
  is done, as `scripts/band-render` does.
- **Offline renders used to lose sounds.** Tone runs its timers before any audio is made, so a source the
  SDK disposed from one was gone before it was heard: the drone's loop copies here, and in a tool's own
  `lab.render.wav` every open hi-hat cut by a later hit and every finished slide. Fixed in the SDK
  (`disposeLive`, 11 December); a "Drops out" flag now catches a clip with a hole in it.
- Each clip renders on a freshly loaded page with a fixed random seed, so an unchanged sound renders the
  same bytes. A clip's `hash` is taken from them, and a rating of an older hash no longer counts (the row
  says "Sound changed since you rated it").
- **Run it after anything changes how a sound sounds.** A test fails when a style, instrument, drone sound
  or click has no clip.

**Where they are.** `apps/web/src/admin/sound-review/`: `clips/*.mp3` and `manifest.json` (measurements
and the commit they came from), in the repository (12.6 MB for the 74). Instruments, drones and clicks are mono
96 kbps, the band stereo 128 kbps. Only the admin pages import them, as hashed assets, so the phone apps
don't carry them. Each re-render of everything adds about that much to the repository's history.

## What the machine flags

A flag is a reason to listen, not a verdict ([sound-checks.ts](../../../apps/web/src/admin/sound-review/sound-checks.ts),
[sound-review.ts](../../../apps/web/src/admin/sound-review/sound-review.ts)).

| Flag            | Rule                                                                                                |
| --------------- | --------------------------------------------------------------------------------------------------- |
| Silent          | Under −60 LUFS or nothing: the render failed                                                        |
| Drops out       | 1.5 s or more under −60 dBFS with sound before and after                                            |
| Clips           | A sample at 0.99 of full scale or above (the soft clipper is squashing the mix), or flattened tops  |
| Very hot        | More than 0.1% of samples above 0.8, where the app's soft clipper starts rounding peaks             |
| Louder, Quieter | Integrated loudness (ITU-R BS.1770-4) more than 3 LU from the middle of its group                   |
| Thin            | A held sound whose fundamental is at least 50% of its harmonics' power **and** moves 1.2 dB or less |

**Thin** is calibrated on the drone sounds Bryan called sine-like (11 December): the old cello, double bass
and clarinet samples (git, `ea54c403^`) against the VSCO 2 recordings that replaced them. Medians over
the sample notes in octave 3:

| Sound       | Old: share, movement | New: share, movement |
| ----------- | -------------------- | -------------------- |
| Cello       | 0.56, 0.79 dB        | 0.56, 2.59 dB        |
| Clarinet    | 0.64, 0.09 dB        | 0.09, 0.75 dB        |
| Double bass | 0.63, 1.05 dB        | 0.67, 1.46 dB        |

A strong fundamental alone did not separate them (the new cello and double bass have it too); the old ones
also barely moved. Three examples are not much to set a threshold by, and the double bass is close to it.
It applies to the sustaining sampled instruments that reach octave 3 (measured on separate held notes) and
to the drone's instrument sounds (measured on the clip); struck sounds, synths and the plain drone waves
are not checked.

## Ratings

Round 1 (Bryan, 12 December): [sound-review-round-1.md](../../archive/records/sound-review-round-1.md).

One document, `bench/sound-review`, in the collection Prompt comparison uses: `ratings.<clip id>` holds
`verdict`, `note`, the clip's `hash` and `at`. The existing rule (`bench`: admins only) covers it, so there
is no rules change to deploy. **Copy ratings** on the page puts them on the clipboard as text.

## Tests

- `apps/web/src/admin/sound-review/sound-checks.test.ts`, `sound-review.test.ts`: the measures and the page's logic.
- `scripts/sounds/sound-review.test.ts`: every sound has a clip and every clip a file.
- `apps/web/src/services/firestore-rules.test.ts` ("sound review ratings"), with `npm run test:rules`.
- `npx playwright test -c playwright.live.config.ts sound-review --project=chromium`: a staff account on the
  emulators listens, rates and reloads; a visitor is turned away. Muted.
