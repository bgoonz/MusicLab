# Friction review: Library, Community, Templates and every tool

[Completed work](../archive/archive-friction-review.md)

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

## 2. Library (home)

| #   | Problem                                                                                                                                                                                                                                                                                                 | Fix                                                                                                          | Severity |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------- |
| L1  | Signed out, a build is the visitor's one free trial build (one per network), but the page says "Building tools needs an OpenRouter API key" under "Designing your tool…". (The first review called this a dead end; it was a slow build in progress: the browser pane doesn't list streaming requests.) | **Done** (`572c927`): the line says "One free build to try, no account needed. Sign in for more."            | Med      |
| L2  | ~70 words of intro, plus a second button ("Try a two-minute timing drill") competing with Build tool.                                                                                                                                                                                                   | Headline + the input box. Move the paragraph and the lesson-notes link under "How it works".                 | Med      |
| L3  | The pre-rendered page says "needs an OpenRouter key. Add a key"; after load it changes to "Sign in to get 12 free AI tool builds". First-time visitors see jargon flash.                                                                                                                                | **Done** (`572c927`) where sign-in is available: "Sign in to get free AI tool builds" until the count loads. | Med      |
| L4  | Template cards are inconsistent: "Use template" on one, "Use" on others; each has two buttons.                                                                                                                                                                                                          | One label ("Open"), Customize as a quiet link.                                                               | Low      |
| L5  | "Your tools 0 tools" with search and Import showing for someone who has none.                                                                                                                                                                                                                           | Empty state: one line + one button ("Open a template"). Show search/import once there's something.           | Low      |
| L6  | For returning users, their own tools aren't first.                                                                                                                                                                                                                                                      | When signed in with tools, show "Continue practising" (recent tools) at the top, then the build box.         | Med      |

## 3. Templates

| #   | Problem                                                                                               | Fix                                                                                                                       | Severity |
| --- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------- |
| T1  | First screen is a decorative 4-image collage; the list, search and categories are ~2 screens down.    | Drop the collage. Search + category chips at the top.                                                                     | High     |
| T2  | Large cards (4 per desktop screen): 46 tools is ~12 screens of scrolling. Descriptions run 2–4 lines. | Compact grid or shelves per category (Spotify-style rows), 3–6 word subtitle per card; full description on the tool page. | Med      |
| T3  | A big "Newest" feature card sits above search.                                                        | Show "New" as a badge on the card in its category instead.                                                                | Low      |
| T4  | Card name ≠ tool page name (see S8).                                                                  | Same name everywhere.                                                                                                     | Low      |

## 4. Community

| #   | Problem                                                                                                     | Fix                                                                                                               | Severity |
| --- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------- |
| C1  | A large decorative photo pushes the tools below the fold.                                                   | Remove it; title + one line + search.                                                                             | High     |
| C2  | Four filter dropdowns (category, instrument, level, sort) for 20 tools.                                     | Search + category chips. Instrument/level/sort under "Filters".                                                   | Med      |
| C3  | Duplicates: "Fretboard Intervals" by the same author appears 3 times.                                       | Collapse republished copies to the newest version; offer the publisher an "Update instead of publish again" path. | Med      |
| C4  | "No ratings yet" on most cards is noise.                                                                    | Show nothing until rated.                                                                                         | Low      |
| C5  | Tool page: "Add a copy to my library" is the primary button above the tool; the tool starts below the fold. | Same as S2: the tool first, Add a copy as a secondary button.                                                     | Med      |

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

## Remaining checks

Verify real audio, pitch detection, MIDI, signed-in Library and opening real files in Song Chord Map and Transcribe. Revisit remaining first-screen layout and SDK disclosure work against the shipped changes.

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
