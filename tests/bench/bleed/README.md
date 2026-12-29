# Looper speaker-bleed bench

How much of the loop a clean-up takes out of an overdub recorded on the phone's speaker, and how much it harms
the playing. Offline: nothing is played. Results and advice: [docs/proposals/looper-bleed.md](../../../docs/proposals/looper-bleed.md).
The speaker, delay, drift and noise are simulated; rooms and instruments are recordings. It isn't proof about a real phone.

```bash
node tests/bench/bleed/run.mjs --set B --jobs 4 --methods "today;tail chosen, leftover capped" --scenes "solo over strumming;echoing room"
node tests/bench/bleed/real.mjs repeat quiet1.wav quiet2.wav
node tests/bench/bleed/real.mjs clean take.wav quiet1.wav
node tests/bench/bleed/phone.mjs quiet1.wav
```

Lists are separated by `;`. A full run of set B is several minutes: split it by scene. Choose settings on set A, report set B.

- `scenes.mjs` builds a take and keeps its two halves (the loop as heard, the playing) apart. `score.mjs` runs both through what the clean-up did.
- `score`: `removed` (dB of loop taken out), `heard` (what's left that masking doesn't hide, dB against the playing, lower is better), `clean` (harm, dB under the playing), `total`.
- `methods.mjs` lists the clean-ups. `today` is the app's `looper-dsp.ts` in this checkout. Settle its name once round 4 is merged.
- `prototypes/`: `fit.ts` (round 4 plus the additions marked NEW), `fft.ts`, `kalman.mjs`. Not used by the app.
- `results/held-out.json`: the run behind the proposal's table.
- `phone.mjs` mixes known playing into a real silent take and scores the clean-ups on it: the best test here.
- `real.mjs` reads files saved by the Looper's "Save the last overdub for checking".

## Files it needs (not in Git)

In `~/.cache/practice-lab-bleed-bench/`, about 190 MB:

| What | Where from | Goes in | Licence |
|---|---|---|---|
| Aachen Impulse Response database 1.4, measured rooms, 176 MB | [OpenSLR 20](https://www.openslr.org/resources/20/air_database_release_1_4.zip) | the `air_phone_*.mat` files in `air/files/` | [RWTH's page](https://www.iks.rwth-aachen.de/en/research/tools-downloads/databases/aachen-impulse-response-database) points to an MIT licence file in the download; OpenSLR says "not stated", and I found only a copyright notice in the zip's readme. Use for measuring only; ship nothing from it |
| VocalSet `f1_caro_straight.wav`, `f7_caro_vibrato.wav`, 6 MB | [Zenodo 1193957](https://zenodo.org/records/1193957) | `voice/` | CC BY 4.0 (Wilkins, Seetharaman, Wahl, Pardo) |
| GuitarSet, mono microphone | already fetched by the [band-sound work](../guitarset/) | `~/.cache/practice-lab-band-sound/guitarset/audio_mono-mic` | CC BY 4.0 |
| Our own band songs | rendered by [tests/bench/song](../song/) | `BLEED_SONGS`, by default the main checkout's `.cache/listening-bench/song` | ours |
| Bryan's seven takes of 29 December 2026 | his phone; private, never committed | `phone/1.wav` to `7.wav` | his |
| A copy of round 4 | `looper-bleed.ts`, `looper-dsp.ts`, `looper-fft.ts` from `claude/looper-airpods-mic-countin-10cf04`, with `.ts` added to their relative imports | `other/` (or `BLEED_OTHER`), beside the file below | ours |

`other/bleed.mjs`:

```js
export { findLoop, followDelay, followed, fitEcho } from "./looper-bleed.ts";
import * as dsp from "./looper-dsp.ts";
export const applyGains = dsp.applyGains;
export const dspModule = dsp;
```
