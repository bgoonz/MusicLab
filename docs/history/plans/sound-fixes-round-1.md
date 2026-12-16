> Finished 16 December 2026. Moved from `docs/plans/`. Merged at `b3fe4f0e` (task 1.2). Pad is in [retired sounds](../../archive/retired-sounds/README.md). Not a task list.

# Sound fixes, round 1 (task 1.2)

Acting on [Bryan's round 1 ratings](../../features/sound-review-round-1.md) (12 December 2026): 22 fix, 1 cut.
Task 1.2 of the [professional tool plan](../../plans/professional-tool.md). Merged at `b3fe4f0e`. A changed sample reaches the iPhone app in a TestFlight build after that merge.

What the code showed before starting:

- A style names no instrument: the caller picks (the review clips use the table in
  `scripts/sound-review/clips.ts`; Chord Play-Along has a "Chord sound" picker). So "guitar instead of
  keyboard" needs a style default, used when a tool doesn't name an instrument, and the clip changed to match.
- Blues and Shuffle already played the clean electric guitar, and Country the steel guitar, yet Bryan heard
  "keyboard". Close, held, piano-like voicings on a thin sample are why: guitar voicings and new samples
  fix them, not just a swap.
- Slow blues, Shuffle, Blues, Gospel, Disco, Fusion, Reggae and Country have no bar-to-bar variations
  (`COMP_VARIANTS` in `music/arrange.ts`), so one rhythm repeats every bar: the "boring" notes.
- The four "clips, loud" styles (Slow blues, Hip-hop, Disco, Fusion, −8.9 to −10.3 LUFS against about −15.5)
  all comp on the electric piano with many or long chords. Ballad (−20.4) and Gospel (−17.1) are quiet.

## 1. Cut

- **Pad** leaves `lab.sound.instruments` and the review page. The synth stays inside the SDK as the stand-in
  that plays a bowed or blown instrument until its samples load. A tool or saved setting that names `"pad"`
  plays the string ensemble instead (held chords, like a pad). Its definition is kept in
  [the archive](../../archive/README.md).

## 2. Quick instrument fixes

- **Keys** (−29.6 LUFS against about −17.5): louder, to sit with the other instruments.
- **Alto sax, first note:** find what is odd about the first note (the sample, its attack, or the stand-in
  playing before the samples load) and fix that.
- **Baritone sax, not low enough:** check the samples' pitch and the clip's octave.
- **Clean electric guitar:** longer sustain (the samples' length and the release).

## 3. Instrument swaps inside styles

- Styles gain a default chord instrument: Reggae, Country and Blues play guitar (electric for Reggae and
  Blues, steel-string for Country), used when the tool names none; the review clips follow.
- **Rock:** the guitar gets an overdrive on the band's chord bus when the style is rock and the comping
  instrument is the electric guitar.

## 4. Rhythm and voicing rewrites

- Bar-to-bar variations for Slow blues, Shuffle and Blues, Funk, Hip-hop, Disco, Gospel and Fusion, written
  as a player would comp in each, with guitar voicings where a guitar plays.
- **Shuffle:** chords cut short (the "weird sustain").
- **Ballad:** the review clip plays the verse progression of "Slow Dancing in a Burning Room"
  (C#m7, Aadd9, E). A progression only: no melody or recording.
- Even out the loud and quiet styles.

## 5. New samples

Nylon, steel and electric guitar, electric bass (also Samba's bass), trumpet. Only sources whose licence
allows redistribution (CC0, CC BY, public domain), recorded in [band sound](../../features/band-sound.md) and
`apps/sandbox/public/sounds/ms-basic/LICENSE.md` and on /about. No multi-GB downloads; the sounds folder
stays close to its present 21 MB, since the iPhone app bundles it.

## Checks

Re-render the changed clips (`npm run sounds:review -- --only …`), read the page's measures (clipping,
loudness, thin), unit tests and the affected browser tests, all muted. The review page gets a "Round 2"
filter showing only the clips changed since round 1.

## What changed, per clip

Loudness is integrated LUFS, round 1 → round 2 (style median about −15.5). All clips were re-rendered on
the branch; clips no change touches keep their round 1 file, so the review page's **Changed since rated**
filter lists exactly the clips below.

### Cut

| Clip             | Change                                                                                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `instrument-pad` | Gone from the pickers and the review page; a saved `"pad"` plays `strings` (MIDI export: program 48). Kept in [the archive](../../archive/retired-sounds/pad.md). |

### Fixed instruments (8)

| Clip                         | Change                                                                                                            | LUFS          |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------- |
| `instrument-keys`            | The synth is 10 dB louder.                                                                                        | −29.6 → −19.6 |
| `instrument-alto-sax`        | Each sample's flat scoop at its start trimmed (`scripts/shape-samples.ts`); the first note is now within 5 cents. | −15.4 → −15.8 |
| `instrument-baritone-sax`    | The low notes had almost no fundamental (0–4%); one is added (now 34%), and the clip starts an octave lower (C2). | −17.9 → −20.0 |
| `instrument-electric-guitar` | Longer sustain: the samples' decay is lifted (−7 dB at 1.5 s, was −11 to −13) and the release is 1.1 s (was 0.5). | −21.6 → −21.1 |
| `instrument-nylon-guitar`    | New samples: FreePats' Spanish classical guitar (CC0).                                                            | −15.8 → −20.8 |
| `instrument-steel-guitar`    | New samples: a Martin HD28 from the Discord SFZ GM Bank (CC0).                                                    | −18.9 → −20.4 |
| `instrument-trumpet`         | New samples: VSCO 2 CE's trumpet (CC0).                                                                           | −20.2 → −18.9 |
| `instrument-electric-bass`   | New samples: Karoryfer's Fashionbass (CC0), no fret buzz.                                                         | −24.6 → −27.3 |

### Fixed styles (14)

| Clip               | Change                                                                                                                                                                                  | LUFS          |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `style-bossa`      | The new nylon-string guitar.                                                                                                                                                            | −15.9 → −16.4 |
| `style-samba`      | The new electric bass and nylon guitar.                                                                                                                                                 | −15.9 → −16.2 |
| `style-gospel`     | Triplet runs up to the backbeat, four variants, a slide into each chord from a half step above; a gospel progression (C, C7/E, F, F#dim7, C/G, A7, Dm7, G7); louder (feel `level` 1.3). | −17.1 → −17.5 |
| `style-slow-blues` | Five 12/8 comping figures that vary; electric piano 4 dB down.                                                                                                                          | −8.9 → −16.4  |
| `style-shuffle`    | The guitar plays a boogie (root with 5–6–♭7 shuffle eighths) instead of held chords.                                                                                                    | −15.4 → −17.2 |
| `style-rock`       | Overdrive on the electric guitar's chords (rock's feel `drive` 0.85).                                                                                                                   | −16.6 → −14.3 |
| `style-ballad`     | The chords of "Slow Dancing in a Burning Room" (C#m7, Aadd9, E, E at 66 bpm; no melody); held chords with some movement; louder (`level` 1.45).                                         | −20.4 → −18.3 |
| `style-funk`       | Three more variants with ghosted chops on the top two notes.                                                                                                                            | −12.6 → −15.9 |
| `style-hip-hop`    | Rootless voicings in one steady one-bar loop, on a minor progression (Cm9, Abmaj7, Fm9, G7#9).                                                                                          | −10.3 → −15.1 |
| `style-disco`      | Close voicings and pumping off-beat stabs.                                                                                                                                              | −10.1 → −14.4 |
| `style-reggae`     | Plays the clean electric guitar (the style's default when a tool names none).                                                                                                           | −16.5 → −19.2 |
| `style-country`    | The new steel-string guitar (the style's default).                                                                                                                                      | −16.7 → −16.9 |
| `style-fusion`     | Four syncopated variants; a modal progression (Dm9, Ebmaj7#11, Bbmaj7, C7sus4).                                                                                                         | −9.4 → −15.5  |
| `style-blues`      | The guitar plays the boogie (the style's default is the electric guitar).                                                                                                               | −15.1 → −17.2 |

### Kept clips that change as a side effect

| Clip                                        | Why                                                                                        | LUFS                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------- |
| `style-motown`                              | The clean guitar's longer sustain; the new electric bass.                                  | −15.2 → −15.2                             |
| `style-afro-6-8`                            | Electric piano 4 dB down.                                                                  | −12.5 → −15.4                             |
| `style-cha-cha`, `style-pop`, `style-waltz` | The new electric bass.                                                                     | −14.3, −16.1, −16.2 → −14.3, −16.3, −16.2 |
| `style-train`                               | The new steel guitar and electric bass. Now peaks at 0.99, so it is flagged "Clips" (new). | −16.6 → −16.9                             |
| `instrument-electric-piano`                 | 4 dB down.                                                                                 | −12.2 → −16.2                             |

Not changed: an electric guitar with more drive as new samples (Rock was handled by the overdrive; Karoryfer's
Emilyguitar, CC0, is an option if Bryan still wants one). FreePats' steel-string guitar was not used: it is
GPL. The sounds folder went from 19.77 MB to 19.72 MB.
