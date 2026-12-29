# Friction review: Library, Community, Templates and every tool

[Remaining work](../../plans/friction-review.md)

## 1. The page shell: fix once, every tool improves

This is the biggest win. Every tool page today puts **110–255 words and 7–16 controls above the tool**. The
tool frame starts 460–600 px down, so the main button is **below the fold on about 1 in 3 desktop pages and
more on phones**.

| #   | Problem                                                                                                                                                                                   | Fix                                                                                                                                                                                                                                 | Severity |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| S1  | The feedback banner (~50 words) sits on every page and takes ~25–40% of a phone screen. Share and ? overlap its text.                                                                     | **Done** (`7e5241c`): one line with More; Share and ? sit below the banners. The banner files are now with the feedback-rewards session (redesign).                                                                                 | High     |
| S2  | **Customize with AI** is a filled brand-colour button above the tool. It is the loudest thing on the page, ahead of Play.                                                                 | **Done** (`572c927`): outline button; Community's Add a copy too.                                                                                                                                                                   | High     |
| S3  | The mic/MIDI/files privacy paragraph (20–40 words) and "Free, no account needed" (sometimes said twice) sit above the tool.                                                               | **Done** (`572c927`): notes fold into the How to practice line; the badge stays by the title; the extra "Free, no account needed" line is gone.                                                                                     | High     |
| S4  | The red **Listening / Stop mic** pill (and the looper's recording pill) covers Reset and Full screen. Seen by all four reviewers.                                                         | **Done** (`572c927`): the pill sits in the bar's row. On phones it now floats over the top of the tool, under the bar, so nothing moves on Start ([UX decisions](ux-decisions-2026-12-07.md), branch `claude/ux-decisions-893fcf`). | High     |
| S5  | Page and tool duplicate controls: two Resets (timer, video loop), Stop mic next to the tool's Stop listening, the host media player next to the tool's own loop/speed/transpose controls. | Rule: if the host provides it, the tool doesn't (or the host hides its copy for that tool).                                                                                                                                         | High     |
| S6  | **Open tuner** shows on tools where it doesn't fit (Tuner itself, Trade Fours, Note Reader, Wait-mode piano) and is missing on the drone. On phone it wraps the bar to two rows.          | **Done** (`572c927`): microphone/record tools only, minus pitch-showing and rhythm tools; added to the drone.                                                                                                                       | Med      |
| S7  | The "I hate AI" corner ribbon covers the bottom-right of tools on every page (answer buttons, dropdowns, volume).                                                                         | **Done** in `8cce5f9` (another session, live in app `8cce5f9`): the ribbon is gone; No AI stays in Settings.                                                                                                                        | —        |
| S8  | Page title differs from the card name (card "Gap Click Ramp", page "Metronome with Silent Bars – Gap Click Trainer").                                                                     | **Done** on branch `claude/ux-decisions-893fcf`: the practice page's H1 is the tool's short name; `<title>`, meta and structured data keep the search phrase ([UX decisions](ux-decisions-2026-12-07.md)).                          | Low      |
| S9  | Full screen opens a view labelled "Exit full page" with a doubled bar.                                                                                                                    | One name ("Full screen" / "Exit full screen"), one bar.                                                                                                                                                                             | Low      |
| S10 | On load the tool is half off-screen.                                                                                                                                                      | After S1–S3 this mostly goes away. If not, scroll the tool into view on load.                                                                                                                                                       | Low      |

**What the first screen of a tool page should be:** title (one line) → one-line description → the tool, with
its Play/Start as the only filled button. Everything else ("How to practice", Customize, ratings, related) below.

## 6. Per tool (top items only)

**Done 6 December (live in app `d5a60e5`)** for every tool below except where a line says otherwise in the session handoff (the `<lab-tempo>` "Tap" label is SDK-side).

Severity in brackets. "Below fold" = primary button not visible on a first desktop visit.

**Timing and metronomes**

- **Gap Click Ramp / Silent Bars**: [High] the copy says "tap quarter notes… see where you land", but the tool takes no taps and gives no landing feedback; the only Tap is tap-tempo. Add a beat pad with drift feedback (Groove Pads has one) or change the copy.
- **Metric Modulation**: [Med] jargon ("Old note that becomes the new beat", "Pivot guide"); add a one-line example, put pivot guide in More options.
- **Offbeat Click Ladder**: model first screen. [Low] explain "Quarter-note check".
- **Tempo Switch Practice**: clean flow. [Low] "Ready for the next tempo" before any tempo; "Tempo difference (± BPM)" → "How far apart".
- **Silent-Bar Drift**: clean. [Low] chart legend into "How it works".
- **Polyrhythm Trainer**: [High] defaults to "Nothing: listen", so you never play; default to a voice after one listening cycle. [Med] settings at the bottom with mixed naming.
- **Groove Pads**: [Med] two "Tap" buttons; drop-out hint and pad show when drop-out is "Never". [Low] Save MIDI/audio next to Play → Export menu.

**Play-along**

- **Chord Chart Play-Along**: [High] Play below fold under an empty "READY –" block and the chart. [Med] no visible count-in.
- **Chord Play-Along**: [High] the Progression box (what you change) sits under 5 disabled Loop fields. [Med] 13 sound settings visible.
- **Jam Tracks in 12 Keys**: [High] Play below fold though the text says "Press play". [Med] 7 settings visible; keep Vamp.
- **Looper Pedal**: [High] the filled "Click" toggle outranks the Record button. [Med] ~240 words before Record; 5 setup choices up front; shortcuts shown on phone.
- **Score Player**: [High] dead end without a MusicXML file. Add "Try a sample score".
- **Video Loop Practice** and **YouTube Passage Practice**: [High] after loading, the host player's loop controls and the tool's own Start/End/Play passage both appear, in a squeezed three-column layout with clipped inputs. Keep one set (the host's) and stack the layout. [Med] three steps to start; reps count with no video.
- **Wait-Mode Play-Along**: [High] Start below the two-staff score. [Med] instructions repeated three times; Open tuner on a piano tool. [Low] add Resume after Stop.

**Rhythm**

- **Rhythm Reading**: [High] the most controls up front (Play, BPM, slider, Tap, a duplicate "Full speed" %, four unlabelled dropdowns, New rhythm). Keep Play, tempo, New rhythm. [Med] no "press Play first" message.
- **Trade Fours**: [Med] icon-only Play, tap pad below fold, 6 dropdowns; mic notice shown when input is tapping. [Low] "1 trades".

**Ear training**

- **Chord Progression Ear Trainer**: [Med] four unlabelled dropdowns, two say "Pop"; unreadable sub-labels on answer chips.
- **Chord Quality Ear Trainer**: [Med] title promises sevenths but they're hidden; defaults contradict "Try this".
- **Echo a Phrase**: [Med] layout jumps when the tap pad appears; "Hear the phrase" means new and replay; no rhythm score shown.
- **Functional Ear Trainer**: [Med] default contradicts "Try this"; five settings with cut-off selects; key shows C before switching to G.
- **Interval Ear Trainer**: best first screen in the set. [Low] hide Replay until something played.
- **Pitch Match**: [High] mic pill covers the bar (S4). [Med] no way to skip a note you can't sing.
- **Scale & Mode Ear Trainer**: good. [Low] hint at the hidden modes ("Add modes ▸").
- **Sing-Back**: [Med] "That's all I sang" → "Done"; result sentence far below the note cards.
- **Song Chord Map**: [Med] two-click file open; disabled "Find chords" looks primary.
- **Transcribe by Ear**: [Med] two-click file open; speed, EQ, transpose, piano and notes all shown before a file exists. Show only "Open a recording" first.

**Technique and tuning**

- **Chord-Change Minute**: [High] Start ~2 screens down under the diagrams; no Stop during the countdown. [Med] Tap overflows its card.
- **Chord Voicing Lab**: [High] on phone the tool is wider than the screen. [Med] Play at the bottom; every fret labelled.
- **Chromatic Tuner**: [High] Start listening just below the fold; after starting, the button vanishes and the only stop is the pill covering the bar; Open tuner on the tuner.
- **Tuner & Long Tones**: [High] same disappearing button and pill. [Med] "Play reference" disabled with no reason.
- **Long Tones: Intonation Map**: [High] two primary actions (Start listening and drone Play); one Start should do both. [Med] jargon (Just, Pythagorean, Sits, Wobble).
- **Intonation Drone**: [Med] Play at the fold; the long-tone countdown is on by default for people who only want a drone.
- **Vibrato & Range Coach**: good Start→Stop. [Med] pill duplicates Stop; "Wobble", "Fixed do" jargon.
- **Focused Practice Timer**: [Med] the timer's Reset sits under the bar's Reset (different meanings). [Low] "Check-in every 0 min" → "Off".
- **Media Speed Trainer**: [High] two-step file open and two competing control sets (two waveforms, two Transpose, two Hear). Keep one.
- **Tab Riff Trainer**: [High] Start below a 350 px empty note-fall area; on phone the tempo row and tab overflow.
- **Practice Randomizer**: [Med] Roll / New chords / New rhythm / Play at equal weight; instructions mention a "Lock" that isn't visible; 8 settings open.

**Reading and theory**

- **Accidental Helper**: [Med] moves on 1.4–2.4 s after an answer; the explanation vanishes.
- **Fretboard Finder**: [Med] question and answers below fold; neck cut off on phone.
- **Key Signature Writer**: [High] Check on an empty staff counts as wrong and reveals the answer. Say "add sharps or flats first". [Med] settings row above the question; long shortcut text.
- **Keyboard Note Finder**: [Med] the filled "60-second sprint" outranks the untimed game already running; no stop during the sprint.
- **Note Reader**: [Med] keyboard below fold under a ~200 px empty staff card; Open tuner shown though there's no mic.
- **Note Reading Race**: [High] Start below fold; no stop mid-race. [Med] 6 settings and two notices up front.
- **Roman Numeral Decoder**: lowest friction of its group. [Med] moves on too fast after a wrong answer.
- **Sight-Reading Level Test**: [High] no tool control on the first screen. [Med] "Play passage" actually starts your attempt; jargon settings ("Test number (0 = new)").
- **Music Theory Flashcards**: [High] Start session below six box tiles; collapse them to one line.

Good first screens to copy: **Offbeat Click Ladder, Interval Ear Trainer, Roman Numeral Decoder, Tempo Switch
Practice, Vibrato coach (Start→Stop)**.

## 8. Templates that overlap (for Bryan to decide)

**Done 6 December (live in app `ec5db90`):** Bryan chose to merge every duplicate below into one tool with a closed Advanced section rather than delete any. The table is kept for the record.

Candidates, strongest first:

| Template                                    | Overlaps with                               | Why                                                                                                                                 | Suggestion                                                                                                                                        |
| ------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| YouTube Passage Practice                    | Video Loop Practice                         | Both loop a YouTube passage and count reps; Video Loop also takes TikTok/Facebook/Instagram and has a rep goal and gap.             | Remove; redirect its page to Video Loop.                                                                                                          |
| Gap Click Ramp (Metronome with Silent Bars) | Silent-Bar Drift Trainer                    | Same exercise (click drops out), but Gap Click can't hear you, so it can't tell you where you landed. Silent-Bar Drift measures it. | Remove, or make it Silent-Bar Drift's simple mode. It's the featured two-minute drill and reports pilot events, so the funnel would need to move. |
| Note Reading Race                           | Note Reader                                 | The race is Note Reader with a timer and a score.                                                                                   | Fold in as a "Race" mode.                                                                                                                         |
| Chord Play-Along                            | Chord Chart Play-Along                      | Both: a band plays your chords. One takes a typed progression, the other a chart with sections and repeats.                         | One play-along that accepts either.                                                                                                               |
| Tuner & Long Tones                          | Chromatic Tuner, Long Tones: Intonation Map | A tuner plus a hold timer, between a plain tuner and the full long-tone map.                                                        | Remove, or make "Hold" a tuner mode.                                                                                                              |
| Pitch Match                                 | Sing-Back Intervals and Melodies            | Pitch Match is Sing-Back with one note (it also accepts an instrument).                                                             | Keep if instrumentalists use it; otherwise a one-note level in Sing-Back.                                                                         |
| Media Speed Trainer                         | Transcribe by Ear                           | Both loop your own recording slowed down; the trainer adds a speed ladder.                                                          | Fold the ladder into Transcribe.                                                                                                                  |
| Accidental Helper                           | Key Signature Writer                        | Narrow drill on sharps/flats in a key.                                                                                              | Keep as is, or a mode of Key Signatures.                                                                                                          |

Not duplicates, despite similar names: Interval Ear vs Sing-Back (naming vs singing); Rhythm Reading, Echo a
Phrase and Trade Fours; Offbeat Click Ladder, Metric Modulation and Tempo Switch. "Practice Randomizer" is
really a random chord progression tool; its name hides that.

Usage numbers (opens per template) would settle most of these; check analytics before removing any.
