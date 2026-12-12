# Pad (retired 12 December 2026)

Cut in [sound review round 1](../../features/sound-review-round-1.md). It was `lab.sound`'s fourth synthesized
instrument, `instrument: "pad"`.

- **Still in the SDK, not offered:** the same synth remains the stand-in that plays a bowed or blown
  instrument (organ, strings, winds, brass) until its samples load. It is no longer in
  `lab.sound.instruments`, `SYNTH_INSTRUMENTS` or the reference.
- **A tool or saved setting that names `"pad"`** plays the String ensemble (`strings`); its MIDI export uses
  program 48 (String Ensemble 1) instead of 89 (Pad 2).
- **Its review clip** (`instrument-pad`) is gone from the sound review page.

## To bring it back

Put `"pad"` back in `SYNTH_INSTRUMENTS` (`packages/sdk/src/sound.ts`), remove it from
`RETIRED_INSTRUMENTS`, restore program 89 in `packages/sdk/src/midi-file.ts`, add it back to
`scripts/sound-review/clips.ts` and the reference, and render its clip.

## The synth

```ts
new Tone.PolySynth(Tone.AMSynth, {
  harmonicity: 1.5,
  envelope: { attack: 0.35, decay: 0.4, sustain: 0.7, release: 2 },
  volume: -16,
});
```
