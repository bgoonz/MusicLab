# Proposals

What to build next. The ranked list below is the one status list; the docs by area hold each idea's
detail and where it came from. When an idea ships, move its row from **Ranked** to **Built**, with the
commit. Plans with steps are in [plans](../README.md#plans); the original idea docs are in
[history/ideation](../history/ideation/README.md).

Ranked on 6 December 2026 against `main` (`44ec3f6`) and the code: **value to musicians** first (how much
practice it unlocks; numbers in brackets are how many of the 115 surveyed rival tools rely on it), then
**effort** (S = a day or two, M = about a week, L = several weeks, or needs a server, model or deal), then
**what has to land first**. Model-heavy, server and content-deal work sits at the bottom. Rows 1–5 are the
next SDK wave candidates; none of them exists in code yet.

Some status lines inside the area docs are older than this list (see [corrections](#area-docs-that-are-behind)).
Where they disagree, this file wins.

## Researched and decided 29 December 2026

Eleven open topics, each researched into a proposal with a short answer, decisions, a build plan and sources.
Decision IDs are unique across the files. Work starts only when a slot is free under Bryan's rule of three things in
focus.

**Decided 29 December.** Bryan: "Make all common sense decisions on my behalf." Every recommendation in the eleven
files is taken as written, except those below.

- **Done with this decision:** packs sold in the US only (PO2), honest builds-per-pack numbers (PR2), the Share switch
  says what it does (first step of TE1), and credit comes back when a bank's inquiry closes.
- **Answered differently:** SC4, the $9.99 paid scanner, is **no**: the free trial can be judged without it.
- **Still Bryan's own,** because each spends money, accepts terms, or needs his sign-in: Apple's two age-rating
  questions, PO3 (Stripe Managed Payments), PO6 (mailbox), PO7 (accountant and lawyer), OP1's live count, OP5 (Smart
  Disputes) and TR1 (Analytics). They are in [E35](../human-tasks.md#e35).
- **Next to build, in order:** the rest of TE1 once the bug hunt and security branches land; OP1's cost lookup; PO5,
  recording waits for Allow; OP3, the golden path before release; LI1, vibrato; TR3, AI-built tools in the
  musician's language. Everything else waits for a focus slot.

| Proposal | Recommendation | Decisions |
|---|---|---|
| [Policies: minors, tax, email, recordings](policies-minors-and-tax.md) | Dated items first (Apple's questions by 12 January). Pause non-US packs, then Stripe Managed Payments; recording waits for Allow | PO1–PO7 |
| [Operations](operations-open-questions.md) | Skip the $1 paid test, look costs up afterwards; no dev copy; close E14; fix card inquiries | OP1–OP5 |
| [Pro and Teacher pricing](pro-and-teacher-pricing.md) | Credit packs only, drop Pro, correct the builds-per-pack promise; Teacher by hand first | PR1–PR4 |
| [Assignments, lesson context, reminders](teaching-assignments-and-reminders.md) (rows 4, 6, 7, 12, 22) | Repair the share and recap loop, then links with a goal; no rosters | TE1–TE4 |
| [Better listening](better-listening.md) (rows 3, 8, 16, 23) | Fix wide vibrato, then a "did they play this chord?" check; no headphone monitoring | LI1–LI5 |
| [Transposing, fixing notes, practice video](score-transpose-edit-and-video.md) (A28, A31, A33) | Build transposing; note fixing after A22; no video | ST1–ST2, SN1, SV1 |
| [Scanning, PDF, MIDI, MuseScore](score-scanning-and-import.md) (rows 11, 19; A32, A34) | PDF viewer, then MIDI; one free local scan trial; no MuseScore import | SC1–SC5 |
| [iPhone and iPad](iphone-and-ipad-next.md) (B01, B03, B04, B06, B07) | Open files from other apps in the next app release; no share extension or haptic | IP1–IP5 |
| [MIDI, pedals and gear](gear-midi-and-pedals.md) (rows 1, 5, 24, 25; B02) | Small pedal setting, then MIDI keyboards on iPhone; drop pulse, Link, clock in | GE1–GE4 |
| [Translating the tools](translating-the-tools.md) (E29) | Read Analytics first, then test one tool; AI-built tools in the musician's language now | TR1–TR5 |
| [Android launch](android-launch.md) (F6) | Not yet; look again 1 March 2027 | AN1–AN4 |

## Ranked

| # | Proposal | Value | Effort | Depends on | Where |
|---|---|---|---|---|---|
| 1 | Pedal and key actions: `lab.keys.onAction("next" \| "previous" \| "toggle")`, foot pedals and shortcuts reach the tool even when focus is elsewhere | (8) Hands-free start, stop, next for every instrumentalist; nothing like it in code | S | None | [Timing 6](sdk-timing-and-sound.md#6-sync-and-remote-control-ableton-link-bluetooth-pedals-setlists) |
| 2 | Main knobs and a New exercise button: host-drawn strip beside every tool, `lab.settings.onChange`, `lab.on("new-exercise")` | Every tool adjusts the same way, with no AI request; nothing in code yet | M | Manifest `settings` (exists) | [Tool data, earlier proposals](sdk-tool-data-and-host-bridge.md#earlier-proposals) |
| 3 | Spectrum and tone features: `lab.mic.onSpectrum` (bands, harmonics, brightness, noisiness, formants) | (8) Tone quality, vowel and resonance drills for singers and winds | M | None; the host already runs an FFT for chord mode (`sandbox/chord-spectrum.ts`) | [Listening 1](sdk-listening-and-analysis.md#1-spectrum-and-tone-features-8-surveyed-tools) |
| 4 | Lesson context in routines: "From your lesson" panel on the play page, `lessonItemId` on drills | Students see the teacher's words beside the drill; plan written, not started | M | Lessons and routines (exist) | [Plan: lesson in routine mode](../plans/routine-editor-and-lesson-context.md#2-show-the-lesson-in-routine-mode) |
| 5 | Visual and haptic pulse: `lab.pulse({ vibrate, flash })`, screen-edge flash outside the tool | (2) Drummers and loud rooms; the iOS/Android app already bundles Capacitor Haptics (`native/shell.ts`) | S | None (native vibrate needs the app shell) | [Timing 5](sdk-timing-and-sound.md#5-haptic-and-visual-pulse-soundbrenner-wearables-pro-metronome-flash) |
| 6 | Sharing a tool's content by link: `lab.share`, `lab.shared` | (20 share something) Grooves, charts, levels passed between players and teachers | M | Host link storage | [Tool data 2](sdk-tool-data-and-host-bridge.md#2-sharing-a-tools-state-by-link-groove-scribe-note-rush-ireal-pro-charts) |
| 7 | Teacher assignments, submissions and grading: due dates, goals, a take on a recap, comments | (19) The Teacher plan's core; takes now exist to submit | L | Takes (built); server storage, retention and consent for others' audio | [Teaching](teaching-and-lessons.md#assignments-submissions-and-grading-19-surveyed-tools) |
| 8 | Live chords from the mic, finished: a chord symbol with confidence (`onChord`), strum checks, phone CPU check | (12) The detector is in (`onChordPitches`, `takes.listen`); this makes it a dependable drill input | S | Built pieces below | [Listening 2](sdk-listening-and-analysis.md#2-polyphonic-and-chord-detection-from-the-microphone-12-surveyed-tools) |
| 9 | Saved audio library: a recording added once, every tool picks it; takes from `/audio` and tools in one list | All media tools; needed before `/audio` is switched on and before any lanes timeline | M | None | [Media 3](sdk-media-and-recording.md#3-a-saved-audio-library-roadmap-phase-16) |
| 10 | Bars on a recording: `lab.media.setBeatMap`, tap the downbeats; Score Player follows a recording | (3) Loop bars of the musician's own recording; Score Player phase 3 | M | Audio library helps; beat tracking (row 14) can suggest taps | [Media 5](sdk-media-and-recording.md#5-bars-on-a-recording-soundslice-syncpoints-flowkey-tomplay) |
| 11 | MIDI file import and several parts per excerpt (`lab.excerpt.parts[]`) | (6) Synthesia-style MIDI songs; play your part with the band | M | Excerpt import (built, one part) | [Notation 4](sdk-notation-and-scores.md#4-more-from-imported-files-6-surveyed-tools) |
| 12 | Reminders: daily web push or email, weekly summary | (8) Practice habit; the `.ics` download is done | M | Service worker or email service; native app could use local notifications | [Planning](practice-planning-and-progress.md#reminders-and-notifications-8-surveyed-tools) |
| 13 | Score Player practice: per-bar report, wait mode on the mic, sight-read mode, missed bars to review | Read and learn the musician's own music | M | `<lab-sheet>` (built), `lab.score.match` | [Score Player plan](../plans/score-player.md#sight-read-mode-planned-6-december-builds-on-phases-2-and-5) |
| 14 | Beat, tempo and key analysis of the musician's file (`lab.media.analysis`) | (5) Sets tempo and key for play-along; feeds the beat map | M | None (DSP, no model) | [Media 6](sdk-media-and-recording.md#6-analysis-of-the-musicians-own-file-moises-chordify-chord-ai-capo-transcribe) |
| 15 | Progress across tools and practice statistics: time per tool and skill, `lab.result({ skill, level })` | (3) Shows progress; Pro's full history | M | Session records (exist) | [Tool data 3](sdk-tool-data-and-host-bridge.md#3-progress-across-tools-tonegym-modacity-soundbrenner) |
| 16 | Hearing yourself: `lab.mic.monitor({ on, reverb })` routes the mic to headphones | (4) Singers; the looper's `monitor()` only checks level today | S | Effects (built for parts) | [Listening 4](sdk-listening-and-analysis.md#4-hearing-yourself-and-voice-effects-erol-singers-studio-smule) |
| 17 | Effects on `lab.media`, and an EQ or effect-recognition ear game | (4) Theta-style ear games; tone on backing files | S | Part and band effects (built) | [Media 7](sdk-media-and-recording.md#7-effects-on-media-and-backing-theta-music-trainer-guitar-pro) |
| 18 | Finger numbers drawn on `<lab-score>` and `<lab-sheet>` | (5) Piano and string fingering; the data is already in `lab.excerpt.notes[].fingers` | S | Excerpt fingering (built) | [Notation 5](sdk-notation-and-scores.md#5-score-display-options-5-surveyed-tools) |
| 19 | PDF scores and printing: pdf.js display with page turns; print or PDF export | (3) Most musicians keep PDFs; printable staff paper starter | M | `lab.export` (built) | [Notation 6](sdk-notation-and-scores.md#6-pdf-scores-newzik-forscore-soundslice) |
| 20 | Score Player tab view and recording sync (phases 3–4) | Guitarists read tab under the score; follow a real recording | M | Excerpt frets (built), row 10 | [Score Player plan](../plans/score-player.md#phase-4-instrument-views-medium) |
| 21 | Modify from every open tool, with Replace or Keep both | Change any tool in place; key for the catalog | M | None | [Community](community-and-social.md#changing-tools) |
| 22 | Forgiving streaks and per-weekday targets | Keeps people coming back without punishing rest days | M | Session records | [Planning](practice-planning-and-progress.md#streaks-and-statistics) |
| 23 | Drum-hit classification: onset `kind`, `lab.mic.learnHits` | Kit drummers without e-drums (Melodics) | M | Row 3 (spectrum) | [Listening 3](sdk-listening-and-analysis.md#3-drum-hit-classification-melodics-drumtune) |
| 24 | MIDI clock in and out (start, stop, tempo with a drum machine or DAW) | (part of 8) Sync with gear | M | Row 1 shares the plumbing | [Timing 6](sdk-timing-and-sound.md#6-sync-and-remote-control-ableton-link-bluetooth-pedals-setlists) |
| 25 | MIDI output: `lab.midi.send`, `lab.midi.outputs` | (1) Light keys, play backing through a real synth | S | None | [Timing 4](sdk-timing-and-sound.md#4-midi-output-flowkey-lighting-clavinova-keys-external-synths) |
| 26 | More backing: guitar comping voicings, fills and endings, more styles | iReal Pro parity for jazz and pop players | M | `lab.band` (built) | [Timing 2](sdk-timing-and-sound.md#2-richer-backing-styles-ireal-pro-band-in-a-box) |
| 27 | Undo instead of "Are you sure?", Recently deleted | Fewer lost tools and routines | M | None | [UX bets](ux-and-accessibility.md#larger-changes-a-bets) |
| 28 | Tips triggered by what people do | Teaches features at the moment they matter | M | None | [UX bets](ux-and-accessibility.md#larger-changes-a-bets) |
| 29 | Practice pill and Undo replan | Keep a routine going while browsing | S | None | [Planning](practice-planning-and-progress.md#routines-and-the-calendar) |
| 30 | Workshop named stages with Cancel; Try another take | Clearer builds; second option without a new prompt | S–M | None | [Workshop](workshop-and-ai-generation.md#during-and-after-a-build) |
| 31 | Tab: pick the string under a staff (abcjs takes the highest string) | Correct fingering in staff-plus-tab | S | None | [Notation 2](sdk-notation-and-scores.md#2-guitar-and-bass-tab-7-surveyed-tools) |
| 32 | One input stream `lab.input.onNote` for taps, MIDI and mic | Simpler tools; less AI-written glue | S | None | [Listening, carried over](sdk-listening-and-analysis.md#carried-over-from-earlier-proposals) |
| 33 | Open Music Theory drills (one item: the whole curriculum map) | Fills theory gaps chapter by chapter; many drills | L | Staff input, `lab.spaced` (built); still being written | [Open Music Theory](open-music-theory.md#the-drills) |
| 34 | A clock that follows the player: `lab.clock.follow`, `hold`/`release` | (3) Accompanist that breathes with a soloist | L | `lab.score.match` (built); careful smoothing | [Timing 1](sdk-timing-and-sound.md#1-a-clock-that-follows-the-player-cadenza-metronautantescofo-newzik-soundslice-wait-mode) |
| 35 | Video takes and side-by-side | (2) Posture and bow arm against a teacher's video | M–L | Takes (built); camera consent | [Media 8](sdk-media-and-recording.md#8-video-recording-and-side-by-side-vocevista-video-tonalenergy) |
| 36 | Showing a tool to both people in a live lesson (note events) | Teaching inside the lesson room | M | Live lessons (built) | [Teaching, live lessons](teaching-and-lessons.md#live-lessons) |
| 37 | Pro subscription with synced takes | Revenue; takes across devices | L | Takes (built), Stripe Billing, cloud storage | [Billing, plans](billing-and-plans.md#plans-m) |
| 38 | Leaderboards and weekly seeded challenges | (20 share) Motivation; needs server-side score checks and moderation | L | Server, profiles | [Community, shared practice](community-and-social.md#shared-practice) |
| 39 | Stem separation | (4) Drumless and vocal-less practice; large model or paid server job | L | Licensing and privacy decision | [Media 6](sdk-media-and-recording.md#6-analysis-of-the-musicians-own-file-moises-chordify-chord-ai-capo-transcribe) |

## Built since 4 December

Everything here is on `main`. Most of it is live (see the handoff); "live" below only where the handoff says so.

| Item | Commits | Proposal |
|---|---|---|
| Takes: `lab.takes` record, replay, list, peaks, notes ("record" permission); Sing-Back records answers | `4b6bafe`, `4b22bee`, `95b3aa1`, merged `f01720d` (4 Dec) | [Media 1](sdk-media-and-recording.md#1-take-recording-and-replay-23-surveyed-tools-the-most-common-missing-capability) |
| Looper: `lab.looper`, interface/MIDI/file input, transport, Looper Pedal v3 (live) | `8fcbe9d`, `2ab1ff4`, `8260f99`, `65f3a8c`, `821a30f`, `c587d9d` | [A browser DAW](browser-daw.md#where-a-timeline-earns-its-place) |
| Backing extras: styles and meters in charts, two-beat bass, country, funk | `9acaf1c`, merged `b5ac5f3` | [Timing 2](sdk-timing-and-sound.md#2-richer-backing-styles-ireal-pro-band-in-a-box) |
| `<lab-tab>` without a staff; key-signature mode on `<lab-staff-input>` | `fb6f933` | [Notation 2](sdk-notation-and-scores.md#2-guitar-and-bass-tab-7-surveyed-tools), [Notation 1](sdk-notation-and-scores.md#1-writing-notes-on-a-staff-9-surveyed-tools) |
| Falling notes onto fretboard frets; Key Signature Writer and Tab Riff Trainer templates | `fa59b15` | [Notation 3](sdk-notation-and-scores.md#3-a-falling-note-view-synthesia-playground-sessions-rocksmith) |
| Tuner: chromatic tuner, Open tuner from any listening tool, whole cents, low-note fix (pitchy check, kept YIN) | `e350be3`, `f765686`, `b702894` | [Listening 5](sdk-listening-and-analysis.md#5-tuner-settings-tonalenergy-cleartune-peterson-intonia), [Open source 5](open-source-inspiration.md#5-pitchy-to-check-our-pitch-detection) |
| FSRS spaced repetition, `lab.spaced` (live) | `fc54af7` | [Tool data 4](sdk-tool-data-and-host-bridge.md#4-spaced-repetition-on-top-of-labreview-an-opening) |
| Practice randomizer, `lab.randomizer` (live) | `4a0763f` | [Templates](templates-and-tool-ideas.md#buildable-with-the-sdk-today) |
| Basic Pitch transcription: `lab.takes.transcribe`, `lab.looper.transcribe`, `lab.theory.chordsIn` | `d375494`, `1a224a5` | [Open source 4](open-source-inspiration.md#4-basic-pitch-for-chords-and-transcription) |
| `lab.media.transcribe`, Transcribe by Ear v3 | `9cc40d0`, `14cfa41` | [Media 6](sdk-media-and-recording.md#6-analysis-of-the-musicians-own-file-moises-chordify-chord-ai-capo-transcribe) |
| Chords from the mic: `lab.takes.listen`, Check my chord; live polyphonic mode `lab.mic.start({ chords: true })` / `onChordPitches` | `890146d`, `cafeef4` | [Listening 2](sdk-listening-and-analysis.md#2-polyphonic-and-chord-detection-from-the-microphone-12-surveyed-tools) |
| Song Chord Map: chords found in a recording, sevenths, sus, dim, slash chords | `cafeef4`, `38ddcbf` | [Media 6](sdk-media-and-recording.md#6-analysis-of-the-musicians-own-file-moises-chordify-chord-ai-capo-transcribe) |
| MusicXML in lessons (OSMD) | `2679d3a` | [Open source 3](open-source-inspiration.md#3-opensheetmusicdisplay-for-full-musicxml-scores) |
| `<lab-sheet>` and the Score Player template; phone fit, pages, full page (`lab.view`) | `562e0c2`, `f164dba` | [Notation 5](sdk-notation-and-scores.md#5-score-display-options-5-surveyed-tools) (plan: `../plans/score-player.md`) |
| Tab techniques on `<lab-tab>`: bends, slides, hammer-ons, pull-offs; then vibrato, dead notes, palm mute, harmonics, numbered lines, loop, cursor, `highlight(i, mark)` | `027699a`, `88daaf7`, `7c30be6` | [Notation 2](sdk-notation-and-scores.md#2-guitar-and-bass-tab-7-surveyed-tools) |
| Excerpt fret data: `lab.excerpt` frets, fingers, tuning, capo, `toTab()`; techniques | `d036e8d`, `d8a8807` | [Notation 5](sdk-notation-and-scores.md#5-score-display-options-5-surveyed-tools) |
| Effects on parts and the band: EQ, reverb, delay, drive (SDK wave 1, live 6 Dec) | `e4d987e`, merged `b8217a4`, `e32d887` | [Media 7](sdk-media-and-recording.md#7-effects-on-media-and-backing-theta-music-trainer-guitar-pro), [Timing 3](sdk-timing-and-sound.md#3-effects-on-parts) |
| Vocal Warm-Ups in Your Range template | `97b7c27` | [Templates](templates-and-tool-ideas.md#buildable-with-the-sdk-today) |
| Guitar Pro import (alphaTab, on demand), text tab, Paste tab; Tab Riff Trainer v3–v4 (live 6 Dec) | `a5e4e65` (spike), `c55c11c`, `f52f44b`, `26775c2`, `5d7f706`, `0b7e106` | [Notation 4](sdk-notation-and-scores.md#4-more-from-imported-files-6-surveyed-tools), [Open source 2](open-source-inspiration.md#2-alphatab-for-tab-scores-and-guitar-pro-files) |
| Export all on Your tools (whole-tool export; `lab.export` itself is 3 Dec `1400052`) | `8fae49d` | [Tool data 1](sdk-tool-data-and-host-bridge.md#1-saving-and-exporting-files-9-surveyed-tools) |
| New tools start easy; Add to my calendar (`.ics`) | `165a495` | [Planning](practice-planning-and-progress.md#reminders-and-notifications-8-surveyed-tools), [Workshop](workshop-and-ai-generation.md#what-the-generator-makes) |
| Echo a Phrase, Accidental Helper, Keyboard Note Finder "Name the key" committed | `641e2c0` | [Templates, earlier ideas](templates-and-tool-ideas.md#earlier-tool-ideas-c) |
| New ear and metronome templates: Pop/Chord Progression Ear Trainer, Offbeat Click Ladder, Metric Modulation, Tempo Switch | `3f380f8`, `6ace3a6`, `deb7e06` | [Templates](templates-and-tool-ideas.md#buildable-with-the-sdk-today) |
| Seven duplicate templates merged (Silent-Bar Drift → Gap Click Ramp, Note Reading Race → Note Reader, Pitch Match → Sing-Back, Chart Play-Along → Chord Play-Along, Tuner Long Tones → Chromatic Tuner, Media Speed Trainer → Transcribe Helper, YouTube Practice → Video Loop Practice) | `6af1bef`, `46d2255` | [Templates](templates-and-tool-ideas.md#buildable-with-the-sdk-today) |
| Full screen and Reset on every tool | `62adb7d` | [UX](ux-and-accessibility.md#larger-changes-a-bets) |
| Deploy guard (`scripts/deploy-guard.mjs`) and the deploy rule | `ef5a197`, `d7c0917` | [Admin, operations](admin-and-operations.md#operations-h) |
| Capacitor app groundwork (`apps/mobile`): no-AI build target, iOS/Android projects, tab bar, haptics, app origins | `b93b7d2`, `a915798`, `7704868`, `5399de1`, `1f22431` | none (see `../plans/capacitor-app.md`) |

Built 3 December and already marked built in the README table: markers `ec388cc`, lanes `815636c` and `b154e99`,
`lab.export` `1400052`, tuner settings (deployed `7b035f1`).

## Not planned or parked

- Licensed songs, recorded accompaniments and video courses (32 surveyed tools): a content deal, not proposed.
- Playing together in real time (5): needs audio servers. Note-event rooms are the lighter option if wanted.
- AI music and coaching inside tools (`lab.ai.ask`): tools have no network; not planned.
- Live practice room, group lessons: not now (decisions 10 and 17).
- Ableton Link and wearables: need a native bridge.
- Chord detection on a server, OMR (reading notes out of a PDF): model or service; left out.
- Irrational meters (4/5): low demand.
- Embedding a browser DAW (openDAW etc.): rejected; build a few host lanes on the audio library instead.
- School features (SSO, LTI, purchase orders): only if schools ask.

## Docs by area

### The practice SDK (what a tool can do)

| Doc | Covers |
|---|---|
| [Listening, analysis and scoring](sdk-listening-and-analysis.md) | Microphone, MIDI input, spectrum and tone, chord detection, tuner settings, judging a performance |
| [Timing, sound and devices](sdk-timing-and-sound.md) | The clock, a clock that follows the player, backing styles, MIDI output, haptics, pedals |
| [Media and recording](sdk-media-and-recording.md) | Takes, markers, the audio library, timed lanes, bars on a recording, analysis of the musician's file, effects |
| [A browser DAW](browser-daw.md) | Open-source browser DAWs, their licences, and why to grow a host timeline instead of embedding one |
| [Notation, scores and imported music](sdk-notation-and-scores.md) | Staff note entry, tab, a falling-note view, MIDI and Guitar Pro import, score display options, PDFs |
| [Tool data and the bridge to the app](sdk-tool-data-and-host-bridge.md) | Export and printing, share links, progress across tools, spaced repetition, start signals, main knobs |

### The app around the tools

| Doc | Covers |
|---|---|
| [Templates and tool ideas](templates-and-tool-ideas.md) | New templates and community starters, including what rivals sell that the SDK can already do |
| [Workshop and AI generation](workshop-and-ai-generation.md) | Building and changing tools with AI, and what the generator makes |
| [Practice planning and progress](practice-planning-and-progress.md) | Routines, calendar, streaks, statistics, reminders |
| [Teaching and lessons](teaching-and-lessons.md) | Assignments, submissions, grading, rosters, live lessons |
| [Community and social](community-and-social.md) | Catalog, Modify everywhere, profiles, Discover, leaderboards, playing together |
| [UX, onboarding and accessibility](ux-and-accessibility.md) | First visits, tips, undo, phones, accessibility |

### Running the service

| Doc | Covers |
|---|---|
| [Billing and plans](billing-and-plans.md) | Payments, Pro and Teacher plans, later revenue |
| [Admin and operations](admin-and-operations.md) | Admin page, metrics, outside services |
| [Admin panel](admin-panel.md) | Ranked ideas for the admin page (6 Dec): six groups with a Home, Money page, audit log, AI key limits, alerts, phone fixes |
| [Security and privacy](security-and-privacy.md) | Open audit items, and privacy rules for the new SDK capabilities |
| [Growth and search](growth-and-search.md) | Search discoverability, links and content |

### Outside projects

| Doc | Covers |
|---|---|
| [Open-source projects to learn from](open-source-inspiration.md) | Open-source practice apps and libraries (FSRS, alphaTab, OSMD, Basic Pitch, Strudel…), their licences, and what each could teach us |

### Curricula

| Doc | Covers |
|---|---|
| [Open Music Theory](open-music-theory.md) | Every OMT2 chapter mapped to a practice drill, with modes and the rules a checker would encode |

## Area docs that are behind

Found while ranking on 6 December; the area docs weren't rewritten in the reorganization. Fix a line when
you next touch that doc.

| Doc | Section | What's wrong now |
|---|---|---|
| README.md | Survey table and "Suggested order" | Dated 4 December. Takes (built `4b6bafe`), chords from the mic (`890146d`, `cafeef4`), Guitar Pro/tab import (`c55c11c`, `f52f44b`), effects (parts built `e4d987e`), falling notes on a fretboard (`fa59b15`), chord detection on the file (`cafeef4`) are all called Open. "Next: take recording" is done. |
| sdk-media-and-recording.md | 1 | "Built 4 December on branch … (not merged or deployed)": merged in `f01720d` and live. Intro still says tools "can't use" `/audio` recording; tools now have `lab.takes` and `lab.looper`. |
| sdk-media-and-recording.md | 6 | Chord detection "needs a model … evaluate": Song Chord Map does it on the device with Basic Pitch (`cafeef4`, `38ddcbf`); `lab.media.transcribe` built (`9cc40d0`). Only beat/tempo/key and stems are open. |
| sdk-media-and-recording.md, sdk-timing-and-sound.md | 7; 3 | Effects "not deployed": SDK wave 1 live 6 December (app `07a2013`). |
| sdk-listening-and-analysis.md | 2 | Whole section reads as Open. Built: `lab.takes.listen` and Check my chord (`890146d`), live polyphonic mode `lab.mic.start({ chords: true })` / `onChordPitches` (`cafeef4`), `lab.theory.chordsIn`. Open: a chord-symbol stream with confidence, strums, phone CPU. |
| sdk-listening-and-analysis.md | 5 | Doesn't mention the chromatic tuner template and Open tuner (`e350be3`) or the whole-cents/low-note fix (`f765686`). |
| sdk-timing-and-sound.md | 2 | "Extras on branch `claude/backing-styles-extras` (4 December, not merged)": merged `b5ac5f3`. |
| sdk-notation-and-scores.md | 1 | Key-signature mode "local, not deployed": committed `fb6f933` on 4 December and released since. |
| sdk-notation-and-scores.md | 2 | `<lab-tab>` "local, not deployed" and wave 1 "not deployed": both live. "Still open: a playhead and `mark(result)` on `<lab-tab>`; vibrato, palm mute and other marks": built in `88daaf7` (`highlight(i, mark)`, loop, cursor, vibrato, dead notes, palm mute, harmonics). Only string choice under a staff is open. |
| sdk-notation-and-scores.md | 3 | "Still open: falling along fretboard strings": built `fa59b15` (`<lab-note-highway for="neck">`). |
| sdk-notation-and-scores.md | 4 | Guitar Pro and text tab "not deployed": live 6 December (~20:10 UTC). |
| sdk-notation-and-scores.md | 5 | Fret data "not deployed": live. Doesn't mention `<lab-sheet>`/Score Player (`562e0c2`). |
| sdk-tool-data-and-host-bridge.md | intro | Lists `lab.review` only; `lab.spaced` and `lab.randomizer` exist. |
| open-source-inspiration.md | 2 | alphaTab has no status: it is used for Guitar Pro import (`c55c11c`). "Suggested order" item 3 ("alphaTab when Guitar Pro import is next") is done. |
| open-source-inspiration.md | 4 and Suggested order 4 | "Not yet: live chords from the microphone" / "the live microphone next": `lab.mic` chord mode and `lab.takes.listen` built (`cafeef4`, `890146d`); `lab.media` transcribe built. |
| open-source-inspiration.md | comparison table | Spaced repetition row says "Leitner boxes … FSRS since 5 December" and points only at `services/review.ts`; FSRS lives in `packages/sdk/src/spaced.ts`. |
| templates-and-tool-ideas.md | intro and "Buildable" table | Names retired templates (Tuner Long Tones, Pitch Match, Media Speed Trainer, YouTube Passage Practice, Chart Play-Along) and rows "Built as `silent-bar-drift`", "`note-reading-race`": merged into Gap Click Ramp and Note Reader (`6af1bef`). Vocal warm-ups "not deployed": live with wave 1. Chord-change minute "by ear once chord detection exists": Check my chord is in it (`890146d`). |
| templates-and-tool-ideas.md | Earlier ideas 2; Community starters | Echo a Phrase "Not committed", Accidental Helper "not committed", "Name the key is written, not committed": all committed `641e2c0`. Item 11 "Record, listen, retry: needs take recording": takes exist. |
| practice-planning-and-progress.md | intro; Reminders | Intro says Leitner boxes (now FSRS, `fc54af7`). Calendar export "the cheapest first step": built (`165a495`). |
| workshop-and-ai-generation.md | What the generator makes | "A safe start … item 1 of the easy leftovers plan": built (`165a495`). |
| teaching-and-lessons.md | Assignments | "with take recording … a student can attach a take": takes now exist; only the submission side is open. Intro omits lesson MusicXML scores (`2679d3a`). |
| ../plans/score-player.md | Build order | Guitar Pro import and page layout "(not deployed)": both live 6 December. |
| open-music-theory.md | What we already practice | Lists Silent-Bar Drift, Chart Play-Along and Pitch Match as templates; merged into Gap Click Ramp, Chord Play-Along and Sing-Back (`6af1bef`). The doc is still being written; pass this on rather than edit. |
| README.md | Ranked rows 1, 5, 8, 11 | Found 29 December. Row 1: Space, Enter, number keys and media keys already reach tools (`ui/keys.ts`, `page-keys.ts`). Row 5: Bryan had flashing removed on 19 December. Row 8: no listed template uses live chords now. Row 11: Play It as Written reads MIDI as one melody line. |
| admin-panel.md | Status | Says some of the work is on an unmerged branch; it is on `main`. |
| billing-and-plans.md | Pro | Rests on synced takes, overtaken by the 21 December My files decision. |
| teaching-and-lessons.md | Recording | Says recording consent shipped; it is only a notice. |
| ../plans/i18n.md | Groups 7 and 8 | 271 settings, not 285; card pictures are wordless engravings now, not English screenshots. |
| ../plans/song-chord-map-robust.md | Status | Says "Not started"; the work shipped 16 December. |
| ../plans/professional-phone-app.md, ../plans/capacitor-app.md | Locked-screen sound | Called waiting or unmeasured; Bryan's iPhone check passed 16 December (C17). |
| ../plans/song-studio-transcription.md | MIDI export | Says the meter is missing; the code writes it. |
| ../features/listening-bench.md | Recording path; tap misses | Tests Basic Pitch, but Find the chords uses `lab.media.analyze`; the tap list predates the 19 December fix. |
