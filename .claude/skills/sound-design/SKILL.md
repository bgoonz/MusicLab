---
name: sound-design
description: >-
  Design or tune a short synthesized sound for Practice Lab from a plain-English description: a
  metronome click, count-in, right/wrong-answer cue, tuner or timer chime. Also turns feedback like
  "warmer", "snappier" or "too loud" into parameter changes.
---

# Sound design

Write the code by the [web-audio](../web-audio/SKILL.md) rules (layer, envelopes, cleanup). This file
is about what the sound should be.

## Where the sound goes

- **A tool:** use what exists first. Clicks: `lab.sound.click(time, { accent, sound })`, sounds `beep`
  (sine, 1175 Hz, accent 1760 Hz and louder), `wood` (triangle, 900/1250 Hz), `woodblock`, `claves`,
  `rim`. Cues: `lab.sound.note`/`sequence` with an instrument. Set `lab.clock.countInClick` to the
  tool's click so the count-in matches.
- **A new built-in sound:** `packages/sdk/src/sound.ts`, a pooled voice through the music bus (see
  `beep`/`wood`), named in `lab.sound.click`'s `sound` list and the SDK reference.
- **The app's own pages** (routine chime, live lesson): raw Web Audio. Any new UI sound needs Bryan's OK
  and an off switch in settings; volume and mixing controls live in settings, not on screen.

## Ask, or just go

Ask only what you can't guess: what triggers it, how prominent, any reference ("like a woodblock").
"Make a click" gets the defaults below at once. Offer two or three variants (e.g. as a setting) rather
than one guess.

## Starting points

| Sound | Length | Peak gain | Build |
|---|---|---|---|
| Metronome click | 10–60 ms | 0.3–0.6 | 1 ms attack, 30–40 ms exponential decay; sine/triangle 900–1800 Hz, or a noise burst through a band-pass (Q 1–5) at 1–3 kHz |
| Accent | same length | +3–6 dB | Same sound a 4th to an octave higher. Never longer: a long accent smears the beat |
| Right answer | 200–400 ms | 0.15–0.4 | Rising major 3rd or 5th, sine or triangle, two quick notes |
| Wrong answer | 150–300 ms | below "right" | Falling minor 2nd or a soft low tone. Practice feedback mustn't sting |
| Chime (timer up, in tune) | 300–800 ms | 0.1–0.25 | Two sine notes 0.15–0.2 s apart, or an FM bell (modulator at 3.5× the carrier, index decaying). `PlayRoutinePage.tsx`'s `chime()` is the model |
| Tap / pop | 30–80 ms | 0.15–0.4 | Sine with a fast pitch drop (e.g. 1200 → 400 Hz) |

Musicians play over these sounds, so the sounds must stay in time and cut through:

- A click must cut through a band: keep its energy at 1–4 kHz. Phone and laptop speakers give little
  below ~200 Hz, so don't make a cue depend on bass.
- While the microphone listens, the speakers reach it: keep cues short, and away from the notes being
  detected, or the tuner and scoring hear the cue as a note.
- A cue at the pitch the player is tuning to masks it; an octave above, or unpitched, doesn't.
- Keep the attack instant (≤ 2 ms) on anything rhythmic: a slow attack moves the perceived beat later.

## Feedback → parameters (change one or two per round)

| They say | Change |
|---|---|
| brighter / sharper | Raise frequency or filter cutoff; triangle → square |
| warmer / softer | Lower cutoff; square/saw → sine/triangle; peak down a few dB |
| snappier / tighter | Shorter decay (40 → 20 ms) |
| fuller | Add a second oscillator detuned ±5–7 cents, or an octave below at low level |
| more wooden | Triangle or band-passed noise ~1 kHz, decay under 30 ms |
| more like a bell | FM with an inharmonic ratio (3.5), longer decay |
| hard to hear over my playing | Move energy up (2–4 kHz) before making it louder |
| too loud | Peak down 3–6 dB; never fix with a longer, quieter tail |

## Hearing it

You can't hear, and tests are silent. Bryan judges by ear on the dev server: say exactly where to press.
For numbers, render the sound (`lab.render.wav`, or an `OfflineAudioContext` in a test) and check its
length, peak and onset time.

Adapted from dannyjpwilliams/ui-sound-design-skill (MIT): its recipe table and vocabulary bridge,
re-tuned for practice sounds.
