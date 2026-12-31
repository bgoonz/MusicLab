# Template quality: taking the tools up a level

> **Archived 29 December 2026.** Finished. Small leftovers are in [follow-ups](../../../plans/follow-ups.md).

Status: **live 16 December 2026** (`bfd14b52`, sandbox, Worker and app); real phones, real instruments and sound are still unchecked (see Left for later).

Started 16 December 2026 on `claude/template-quality-improvements-35cb93` (Bryan: "make the templates
exceptional", on a computer and a phone). The templates are what musicians open daily and what the AI builder
copies, so a fix here is a fix in every tool built from them.

This picks up the tool parts of [pass 3](../../../plans/product/professionalization-pass-3.md) that nobody held (packages D1, D3 and
the SDK half of F1), adds a fresh look at every tool at three screen sizes, and a new round of rival research.
It left the 14 templates [template polish](template-polish.md) owned, except through the SDK. Both passes are now live.

## What was measured

Every `/practice` page at 1440, 390 and 320 px wide (Chromium desktop, WebKit phones; muted), with the first
screen captured and, inside the tool frame: sideways overflow, touch targets under 44 px, text under 12 px,
where the main button sits, and console errors. The capture script is `.cache/tq/tools.shots.ts` (not
committed; it is a copy of `scripts/shots` pointed at the tools).

Findings that were not already written down:

- **320 px overflow:** Practice Randomizer and Theory Calculator by 33 px, Tab Riff Trainer by 14 px, Looper by
  1 px. All four are template polish's files: passed on, not fixed here. The first three fixed 16 December
  (`tests/e2e/narrow-320.spec.ts`, since replaced by `phone-fit.spec.ts`).
- **11 px labels** under every score and streak on phones (`.lab-stats .lab-label`), in ten tools. Fixed in the
  SDK (12 px).
- **Field borders at about 1.4:1** against the surface in both themes. Fixed in the SDK (3:1).
- **Chord Play-Along at 320 px:** the tempo slider is squeezed to about 30 px.
- **Timing Trainer on a phone:** an empty band of about 170 px under the tap pad before the first Play.
- **On a desktop the tool starts 320 to 500 px down the page** (title, description, two buttons, How to
  practice, and for the two reading tools the Music row). That is the app's tool page. [First use](template-first-use.md) has since shipped a tighter header; recheck before treating the gap as still open.
- **Staff Paper and Staff Writer** log a `ResizeObserver loop` error on load in WebKit (template polish knows).

## Rival research, 16 December 2026

A second pass after pass 3's, for the eleven tools worked on here. Only what rivals still do better; where ours
is level it is left out. Sizes: S under 50 lines, M 50 to 200, L more. "Unverified" means no source was found.

| Tool | Rivals still ahead on | Source |
| --- | --- | --- |
| Metronome | A practice timer that stops the click after N minutes (S). Random muted beats by percentage (S). A spoken count as a click sound, from recorded samples (M). A large landscape "stage" view (S to M). A setlist of saved tempos stepped by a pedal (M). | [Soundbrenner](https://apps.apple.com/us/app/the-metronome-by-soundbrenner/id1048954353), [Time Guru](https://apps.apple.com/us/app/id421929034), [PolyNome](https://apps.apple.com/us/app/polynome-the-metronome/id488165644), [Pro Metronome](https://apps.apple.com/app/id477960671) |
| Tuner and Drone | A 0.1 cent averaged readout and a bar view (S). Per-string "sweetener" offsets (S to M). Record a long tone and play it back with its pitch line (M). A reward state when a note settles in tune (S). Capo or drop mode (S). | [TonalEnergy](https://tonalenergy.com/), [Peterson](https://www.petersontuners.com/support/stroboSoft) |
| Chord Play-Along | Numbers instead of letters (S). Loop a selection of bars (M). Pedal and keyboard control (S). A mixer per part (M). | [Strum Machine](https://strummachine.com/), [iReal Pro](https://apps.apple.com/us/app/298206806), [AirTurn with iReal Pro](https://technimo.helpshift.com/hc/en/3-ireal-pro/faq/362-enable-airturn/) |
| Groove Pads | Toms, crash, clap, cowbell (S to M). 12 or 24 steps for triplet feels and A/B chaining with a fill (M). The groove as drum notation under the grid (M; Groove Scribe is GPL, its code can't be used). An offset click on "e", "&" or "a" (S). A wider tempo range than 50 to 180 (S). | [Groove Scribe](https://www.mikeslessons.com/groove) |
| Timing Trainer | Random gaps (S). A syncopated click in the gap (M). A drift graph through the silence, per beat (M). Changing meters in a cycle (M). Running with the screen locked (S, unverified how ours behaves on a phone). | [Time Guru](https://apps.apple.com/us/app/id421929034), [Gap Click](https://apps.apple.com/de/app/id1443682940) |
| Polyrhythm Trainer | A circle or polygon view with a sweeping hand (M). A spoken count of the composite rhythm (M). Hear your take back (S). Speed up after clean cycles (S). | [PolyPolyPoly](https://apps.apple.com/us/app/polypolypoly/id6764219543), [Polyrhythm Explorer](https://apps.apple.com/app/id6535682626) |
| Rhythm Reading | Note lengths scored, not only attacks (M). A live mark under each note and a histogram of errors (M). Two keys for two-handed tapping (S). Rests, ties and two-voice levels (L). A chapter path with stars (M). | [Rhythmicity](https://apps.apple.com/ca/app/rhythm-trainer-by-rhythmicity/id766756872), [Sight Reading Factory](https://static.sightreadingfactory.com/blog/rhythmOnlyAutoAssessment), [Complete Rhythm Trainer](https://apps.apple.com/us/app/id1550799056) |
| Play It as Written | Saying why a note failed: wrong octave, a missed sharp or flat, right pitch at the wrong time, with the played note drawn as a ghost (M). Loop a selection with auto-tempo (M). Early, late, perfect and missed in four colours (S). An assessment mode that never stops (M). | [Piano Marvel](https://support.pianomarvel.com/portal/en/kb/articles/scoring), [Melodics](https://www.melodics.com/support-articles/support-scoring) |
| Trade Fours | The call and your answer as notation after each trade (M). Hear your take back (S). Calls that get busier after clean trades (S to M). The band playing your answer back as its next call (M, no rival found). | [EarMaster](https://www.earmaster.com/products) |
| Chord-Change Minute | "Practice my weakest pair" (S). Undo for a mistaken tap (S). Chains of three or four chords (M). A weekly trend per pair (S). Ours already avoids the rival's main complaint, automatic counting that miscounts, because the player taps. | [One Minute Changes](https://apps.apple.com/app/id778908544), [JustinGuitar forum](https://community.justinguitar.com/t/i-m-finding-the-changes-aren-t-counting-correctly-even-though-i-m-sure-i-ve-hit-the-chord-cleanly/394347) |
| Loop a Passage | A keyboard map: [ and ] set the loop, arrows nudge it, numbers jump to markers (S to M). A count-in click before each repeat (S). Loop between consecutive markers (S). Fine pitch in cents (S). A spectrum over a keyboard for one moment (M). | [Transcribe!](https://seventhstring.com/xscribe/overview.html), [Anytune](https://apps.apple.com/us/app/anytune-pro/id427637607), [Moises](https://moises.ai/features) |

**Across all tools.** Foot pedals pair as Bluetooth keyboards sending arrows, Space and Enter
([AirTurn manual](https://www.mcgill.ca/library/files/library/bt200_manual.pdf), [forScore](https://forscore.co/?p=1641)),
so one shared key map makes every tool pedal-ready; most of ours bind only Space. Phone users ask for the
transport within a thumb's reach and for a large view readable from a stand. Melodics' four colours for early,
late, perfect and missed are the clearest scheme seen; ours differ by tool.

**Open source we could use** (re-check each licence before bundling): `signalsmith-stretch` (MIT, better
slow-down and pitch shift), `wavesurfer.js` (BSD-3, zoomable waveform and regions), `Meyda` (MIT, spectrum
and chroma), `pitchy` (MIT, unverified), VexFlow / abcjs (MIT) and OpenSheetMusicDisplay (BSD-3), `alphaTab`
(MPL-2.0, with credit), `NoSleep.js` (MIT). **Not usable:** `pitchfinder` (GPL-3), Rubber Band, aubio and
Groove Scribe (GPL), `essentia.js` (AGPL); avoid SoundTouchJS (LGPL).

## Done on this branch

Branch `claude/template-quality-improvements-35cb93`, 16 December 2026. Eleven tools and the SDK under them.

**SDK (every tool, and every tool the AI builds, gets these)**

- Note names can use real sharps and flats that follow the key (`accidentals` on `lab.tuning` and `<lab-tuner>`); the tuner speaks the note and sharp, flat or in tune to a screen reader.
- The count-in clicks like the tool's own click (`lab.clock.countInClick`); `setRange(range, { countIn: 0 })` jumps mid-song with no stop and no second count-in.
- Tap tempo works from the second tap, ignores one stray tap and follows a real change of tempo.
- A MIDI sustain pedal holds notes; "all notes off" ends them.
- The clock and `<lab-tempo>` start at 70 BPM (Bryan, 16 December: every tool starts at 70 or less).
- Phones and contrast: field borders at 3:1, stat labels 12 px, a forced-colours (Windows high contrast) block.

**Tools**

| Tool | What changed |
| --- | --- |
| Standard Metronome v7 | 2/2 and 7/4, Italian tempo name, Stop after the timer, random silent beats, arrow keys, bar count resets, starts at 70 |
| Timing Trainer v7 | 30 BPM floor, random placing of silent bars, phone empty band gone, starts at 70 (Tempo switch 62 ± 7) |
| Polyrhythm Trainer v7 | A shared grid for any ratio, the teacher's count line, Speed up when clean, 12 px labels |
| Chromatic Tuner v8 | Sharps or flats by key, A4 presets (415 to 443), a held note survives one stray reading, drone key stepping in a hidden tab, 44 px tabs |
| Chord Play-Along v8 | Jump to a bar with no count-in, Count-in choice, chords for B♭, E♭ and F instruments, Roman numerals, Bass and Chords volume, starts at 70 |
| Chord-Change Minute v9 | Undo a mistaken tap, Practice my weakest pair, bigger running numbers on phones |
| Groove Pads v6 | High tom, low tom and crash rows, 40 to 220 BPM, starts at 70 |
| Rhythm Reading v6 | F and J tap as well as Space, 12 px labels, the count-in clicks like the beat, starts at 70 |
| Play It as Written v8 | My instrument reads Concert, B♭, E♭ or F (microphone), the first slip says why, 44 px tabs, starts at 70 |
| Trade Fours v7 | Hear your take against the call, starts at 70 |
| Loop a Passage v8 | Keys in My recording ([ ] loop ends, arrows and , . seek, M marker, 1 to 9 phrases, - = speed), 0.05 s nudges for the loop ends, [ ] in Online video, 44 px tabs, requests retried when the app turns them away |

## Left for later

- **Other sessions' tools** (found while measuring, passed on in the handoff): Looper's 1 px overflow at 320 px. Practice Randomizer, Theory Calculator and Tab Riff fit since 16 December; Staff Paper and Staff Writer log no ResizeObserver error in WebKit any more (both checked by `tests/e2e/narrow-320.spec.ts`).
- **The app's tool page**: on a desktop the tool starts 320 to 500 px down the page.
- **SDK**: `lab.tuning.transposition("Bb")` is not exposed (Play It as Written works it out from `lab.score.pitch`); the tempo slider is 36 px tall on phones; `lab.media` and `lab.video` setters do not wait and retry when the app turns a request away, as `lab.save` does (Loop a Passage retries itself).
- **Rhythm Reading**: the ms figures under the dots are about 10 px so they fit the track.
- **Play It as Written**: My instrument reads and the slip reasons are in Tunes only, not Wait for me (two-staff piano music).
- **Never checked here**: real phones, real instruments (a B♭ or E♭ player above all), Safari on a device, and how any of it sounds. Tests are silent by rule.
