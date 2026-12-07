# Friction review: Library, Community, Templates and every tool

6 December 2026. Read-only review of the live site (practicelabmusic.com), signed out, at desktop (1280×800)
and phone (375–390 px). All 46 templates were opened with Playwright (fake microphone, no MIDI, no real
audio heard). Navigation and the sidebar are out of scope: another session owns them.

The goal: less to read on landing, one obvious thing to do, and nothing competing with the tool.

## The rules we're designing to

From the research (sources at the end). Use them as the checklist for every page.

1. **One primary action per screen**, visible without scrolling, and the only filled button.
2. **≤ 25 words before the first control.** One line of subtitle; everything else behind "How it works".
3. **Ready to play on arrival.** Defaults that make sound with zero settings touched.
4. **3–6 visible controls; the rest in one "More options"** disclosure (never more than two levels).
5. **Every Start becomes Stop** while running; nothing locks you in.
6. **Ask when needed:** microphone, sign-in and files only at the moment the feature needs them.
7. **The page never duplicates the tool's controls** (one Reset, one Stop, one player).
8. **Same words for the same thing** across tools: one start verb, one "next" verb, one feedback pattern.

## 1. The page shell: fix once, every tool improves

This is the biggest win. Every tool page today puts **110–255 words and 7–16 controls above the tool**. The
tool frame starts 460–600 px down, so the main button is **below the fold on about 1 in 3 desktop pages and
more on phones**.

| # | Problem | Fix | Severity |
|---|---|---|---|
| S1 | The feedback banner (~50 words) sits on every page and takes ~25–40% of a phone screen. Share and ? overlap its text. | **Done** (`7e5241c`): one line with More; Share and ? sit below the banners. The banner files are now with the feedback-rewards session (redesign). | High |
| S2 | **Customize with AI** is a filled brand-colour button above the tool. It is the loudest thing on the page, ahead of Play. | **Done** (`572c927`): outline button; Community's Add a copy too. | High |
| S3 | The mic/MIDI/files privacy paragraph (20–40 words) and "Free, no account needed" (sometimes said twice) sit above the tool. | **Done** (`572c927`): notes fold into the How to practice line; the badge stays by the title; the extra "Free, no account needed" line is gone. | High |
| S4 | The red **Listening / Stop mic** pill (and the looper's recording pill) covers Reset and Full screen. Seen by all four reviewers. | **Done** (`572c927`): the pill sits in the bar's row. On phones it now floats over the top of the tool, under the bar, so nothing moves on Start ([UX decisions](ux-decisions-2026-12-07.md), branch `claude/ux-decisions-893fcf`). | High |
| S5 | Page and tool duplicate controls: two Resets (timer, video loop), Stop mic next to the tool's Stop listening, the host media player next to the tool's own loop/speed/transpose controls. | Rule: if the host provides it, the tool doesn't (or the host hides its copy for that tool). | High |
| S6 | **Open tuner** shows on tools where it doesn't fit (Tuner itself, Trade Fours, Note Reader, Wait-mode piano) and is missing on the drone. On phone it wraps the bar to two rows. | **Done** (`572c927`): microphone/record tools only, minus pitch-showing and rhythm tools; added to the drone. | Med |
| S7 | The "I hate AI" corner ribbon covers the bottom-right of tools on every page (answer buttons, dropdowns, volume). | **Done** in `8cce5f9` (another session, live in app `8cce5f9`): the ribbon is gone; No AI stays in Settings. | — |
| S8 | Page title differs from the card name (card "Gap Click Ramp", page "Metronome with Silent Bars – Gap Click Trainer"). | **Done** on branch `claude/ux-decisions-893fcf`: the practice page's H1 is the tool's short name; `<title>`, meta and structured data keep the search phrase ([UX decisions](ux-decisions-2026-12-07.md)). | Low |
| S9 | Full screen opens a view labelled "Exit full page" with a doubled bar. | One name ("Full screen" / "Exit full screen"), one bar. | Low |
| S10 | On load the tool is half off-screen. | After S1–S3 this mostly goes away. If not, scroll the tool into view on load. | Low |

**What the first screen of a tool page should be:** title (one line) → one-line description → the tool, with
its Play/Start as the only filled button. Everything else ("How to practice", Customize, ratings, related) below.

## 2. Library (home)

| # | Problem | Fix | Severity |
|---|---|---|---|
| L1 | Signed out, a build is the visitor's one free trial build (one per network), but the page says "Building tools needs an OpenRouter API key" under "Designing your tool…". (The first review called this a dead end; it was a slow build in progress: the browser pane doesn't list streaming requests.) | **Done** (`572c927`): the line says "One free build to try, no account needed. Sign in for more." | Med |
| L2 | ~70 words of intro, plus a second button ("Try a two-minute timing drill") competing with Build tool. | Headline + the input box. Move the paragraph and the lesson-notes link under "How it works". | Med |
| L3 | The pre-rendered page says "needs an OpenRouter key. Add a key"; after load it changes to "Sign in to get 12 free AI tool builds". First-time visitors see jargon flash. | **Done** (`572c927`) where sign-in is available: "Sign in to get free AI tool builds" until the count loads. | Med |
| L4 | Template cards are inconsistent: "Use template" on one, "Use" on others; each has two buttons. | One label ("Open"), Customize as a quiet link. | Low |
| L5 | "Your tools 0 tools" with search and Import showing for someone who has none. | Empty state: one line + one button ("Open a template"). Show search/import once there's something. | Low |
| L6 | For returning users, their own tools aren't first. | When signed in with tools, show "Continue practising" (recent tools) at the top, then the build box. | Med |

## 3. Templates

| # | Problem | Fix | Severity |
|---|---|---|---|
| T1 | First screen is a decorative 4-image collage; the list, search and categories are ~2 screens down. | Drop the collage. Search + category chips at the top. | High |
| T2 | Large cards (4 per desktop screen): 46 tools is ~12 screens of scrolling. Descriptions run 2–4 lines. | Compact grid or shelves per category (Spotify-style rows), 3–6 word subtitle per card; full description on the tool page. | Med |
| T3 | A big "Newest" feature card sits above search. | Show "New" as a badge on the card in its category instead. | Low |
| T4 | Card name ≠ tool page name (see S8). | Same name everywhere. | Low |

## 4. Community

| # | Problem | Fix | Severity |
|---|---|---|---|
| C1 | A large decorative photo pushes the tools below the fold. | Remove it; title + one line + search. | High |
| C2 | Four filter dropdowns (category, instrument, level, sort) for 20 tools. | Search + category chips. Instrument/level/sort under "Filters". | Med |
| C3 | Duplicates: "Fretboard Intervals" by the same author appears 3 times. | Collapse republished copies to the newest version; offer the publisher an "Update instead of publish again" path. | Med |
| C4 | "No ratings yet" on most cards is noise. | Show nothing until rated. | Low |
| C5 | Tool page: "Add a copy to my library" is the primary button above the tool; the tool starts below the fold. | Same as S2: the tool first, Add a copy as a secondary button. | Med |

## 5. Patterns across the tools

These showed up in many tools. Fixing them as shared components fixes most per-tool items.

1. **Settings open by default** (about half the tools show 4–13 dropdowns up front, often unlabelled). Add a
   shared **"More options"** disclosure in the SDK (the looper already has one) and keep 1–2 key settings visible.
2. **Primary button below the tool's own content**: Chord Chart Play-Along, Chord-Change Minute (~2 screens down),
   Jam Tracks, Flashcards, Tab Riff, Wait-mode, Note Race, Key Signatures, Tuner. Rule: **the transport is the
   first thing inside the tool.**
3. **No Stop once started**: Chord-Change Minute, Note Race, 60-second sprint, Tuner and Long Tones (the button
   vanishes and only the host pill stops it). Rule: Start → Stop (or Resume, as Chord Progression v4 does).
4. **Defaults contradict "Try this"** (Functional Ear: whole scale vs "start with 1, 3, 5"; Chord Ear; Polyrhythm
   defaults to "Nothing: listen" so you never get to play). Make the default the first thing "Try this" says.
5. **Mixed verbs and feedback**: Start / Play / Start listening / Start training / Start attempt / Play passage /
   Roll; Next / Next note / Next loop; wrong-answer text varies. Pick: **Start/Stop, Next, "That's X — try again"**.
6. **Quiz pacing differs**: Accidental Helper and Roman Numerals move on in 1.4–2.4 s after a wrong answer, so the
   explanation disappears. Others wait for Next. Rule: wait for Next (Enter) after a wrong answer.
7. **"Tap" means two things**: tap-tempo next to BPM vs tapping the beat. Label them "Tap tempo" and "Tap the beat".
8. **Two-step file/video opening**: the tool's "Open a recording" opens a host panel that needs a second click on a
   button that looks like text. Open the file picker (or load the video) directly.
9. **Controls usable before they do anything** (Clean rep / Mark rep with no video; Find chords before a file).
   Hide or disable them with a reason until ready.
10. **Layout bugs**: checkboxes stacked above their labels (shared settings-grid style), cut-off selects, keyboard
    shortcut text shown on phones.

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

## 7. Suggested order

1. **Page shell (S1–S6)**: one change in `library/PracticePage.tsx`, the community tool page and the shared tool
   bar. Moves every tool's Start into view and removes the loudest competition.
2. **Library L1** (signed-out build dead end) and **Templates T1 / Community C1** (remove the decorative images).
3. **SDK patterns**: a shared "More options" disclosure, Start→Stop, one host player for media tools, pill slot.
4. **Per-tool passes**, highest first: Polyrhythm default, Silent Bars tap, Key Signature empty Check, Score Player
   sample, video/media duplicate controls, then tools with Start below the fold.

Not checked: real audio, real pitch detection, MIDI, signed-in Library, opening real files in Song Chord Map and
Transcribe. Screenshots from the review are in the session scratchpad and are not kept.

## 8. Templates that overlap (for Bryan to decide)

**Done 6 December (live in app `ec5db90`):** Bryan chose to merge every duplicate below into one tool with a closed Advanced section rather than delete any. The table is kept for the record.

Candidates, strongest first:

| Template | Overlaps with | Why | Suggestion |
|---|---|---|---|
| YouTube Passage Practice | Video Loop Practice | Both loop a YouTube passage and count reps; Video Loop also takes TikTok/Facebook/Instagram and has a rep goal and gap. | Remove; redirect its page to Video Loop. |
| Gap Click Ramp (Metronome with Silent Bars) | Silent-Bar Drift Trainer | Same exercise (click drops out), but Gap Click can't hear you, so it can't tell you where you landed. Silent-Bar Drift measures it. | Remove, or make it Silent-Bar Drift's simple mode. It's the featured two-minute drill and reports pilot events, so the funnel would need to move. |
| Note Reading Race | Note Reader | The race is Note Reader with a timer and a score. | Fold in as a "Race" mode. |
| Chord Play-Along | Chord Chart Play-Along | Both: a band plays your chords. One takes a typed progression, the other a chart with sections and repeats. | One play-along that accepts either. |
| Tuner & Long Tones | Chromatic Tuner, Long Tones: Intonation Map | A tuner plus a hold timer, between a plain tuner and the full long-tone map. | Remove, or make "Hold" a tuner mode. |
| Pitch Match | Sing-Back Intervals and Melodies | Pitch Match is Sing-Back with one note (it also accepts an instrument). | Keep if instrumentalists use it; otherwise a one-note level in Sing-Back. |
| Media Speed Trainer | Transcribe by Ear | Both loop your own recording slowed down; the trainer adds a speed ladder. | Fold the ladder into Transcribe. |
| Accidental Helper | Key Signature Writer | Narrow drill on sharps/flats in a key. | Keep as is, or a mode of Key Signatures. |

Not duplicates, despite similar names: Interval Ear vs Sing-Back (naming vs singing); Rhythm Reading, Echo a
Phrase and Trade Fours; Offbeat Click Ladder, Metric Modulation and Tempo Switch. "Practice Randomizer" is
really a random chord progression tool; its name hides that.

Usage numbers (opens per template) would settle most of these; check analytics before removing any.

## Sources

- Nielsen Norman Group: [how little users read](https://www.nngroup.com/articles/how-little-do-users-read/),
  [progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/),
  [power of defaults](https://www.nngroup.com/articles/the-power-of-defaults/),
  [onboarding tutorials](https://www.nngroup.com/articles/onboarding-tutorials/),
  [cognitive load](https://www.nngroup.com/articles/minimize-cognitive-load/),
  [empty states](https://www.nngroup.com/articles/empty-state-interface-design/),
  [F-pattern scanning](https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/)
- [Apple HIG: onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding) (teach by doing; postpone setup)
- [GOV.UK design principles](https://www.gov.uk/guidance/government-design-principles) ("Do less"; do the hard work to make it simple)
- Laws of UX: [Hick's law](https://lawsofux.com/hicks-law/), [Tesler's law](https://lawsofux.com/teslers-law/)
- Examples: [Ableton Learning Music](https://learningmusic.ableton.com/) (play first, explain after),
  [Logic Smart Controls](https://help.apple.com/logicpro/mac/10.2.1/en.lproj/lgcp7e59f24b.html) (a few macro
  controls, advanced tools hidden), [Linear](https://www.figma.com/blog/the-linear-method-opinionated-software/)
  (opinionated defaults), [Figma UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/) (panels appear when
  needed), Duolingo (practice before sign-up), [TonalEnergy](https://www.tonalenergy.com/help) (the tool is the main
  screen; options behind a gear).
