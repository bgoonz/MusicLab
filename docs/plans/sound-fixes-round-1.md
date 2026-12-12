# Sound fixes, round 1 (task 1.2)

Acting on [Bryan's round 1 ratings](../features/sound-review-round-1.md) (12 December 2026): 22 fix, 1 cut.
Task 1.2 of the [professional tool plan](professional-tool.md). Branch `claude/sound-fixes-round-1`; one commit
per fix; the orchestrator reviews, merges and deploys. A changed sample reaches the iPhone app only in the
next TestFlight build.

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
  [the archive](../archive/README.md).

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
allows redistribution (CC0, CC BY, public domain), recorded in [band sound](../features/band-sound.md) and
`apps/sandbox/public/sounds/ms-basic/LICENSE.md` and on /about. No multi-GB downloads; the sounds folder
stays close to its present 21 MB, since the iPhone app bundles it.

## Checks

Re-render the changed clips (`npm run sounds:review -- --only …`), read the page's measures (clipping,
loudness, thin), unit tests and the affected browser tests, all muted. The review page gets a "Round 2"
filter showing only the clips changed since round 1.

## What changed, per clip

_Filled in as each fix lands._
