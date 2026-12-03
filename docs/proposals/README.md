# Proposals by area

Every proposed or planned feature for Practice Lab, sorted by what part of the product it belongs to.
Each doc says what has shipped in its area, then lists what's open, with a link to where each idea
came from. The [roadmap](../roadmap.md) still holds phase status; these docs hold the ideas.

The original idea docs in [ideation](../ideation/) are kept as written, for their reasoning. When an
idea changes status, update it here.

## The practice SDK (what a tool can do)

| Doc | Covers |
|---|---|
| [Listening, analysis and scoring](sdk-listening-and-analysis.md) | Microphone, MIDI input, spectrum and tone, chord detection, tuner settings, judging a performance |
| [Timing, sound and devices](sdk-timing-and-sound.md) | The clock, a clock that follows the player, backing styles, MIDI output, haptics, pedals |
| [Media and recording](sdk-media-and-recording.md) | Take recording, markers, the audio library, timed lyric and chord lanes, bars on a recording, analysis of the musician's file, effects |
| [Notation, scores and imported music](sdk-notation-and-scores.md) | Staff note entry, tab, a falling-note view, MIDI and Guitar Pro import, score display options, PDFs |
| [Tool data and the bridge to the app](sdk-tool-data-and-host-bridge.md) | Export and printing, share links, progress across tools, spaced repetition, start signals, main knobs |

## The app around the tools

| Doc | Covers |
|---|---|
| [Templates and tool ideas](templates-and-tool-ideas.md) | New templates and community starters, including what rivals sell that the SDK can already do |
| [Workshop and AI generation](workshop-and-ai-generation.md) | Building and changing tools with AI, and what the generator makes |
| [Practice planning and progress](practice-planning-and-progress.md) | Routines, calendar, streaks, statistics, reminders |
| [Teaching and lessons](teaching-and-lessons.md) | Assignments, submissions, grading, rosters, live lessons |
| [Community and social](community-and-social.md) | Catalog, Modify everywhere, profiles, Discover, leaderboards, playing together |
| [UX, onboarding and accessibility](ux-and-accessibility.md) | First visits, tips, undo, phones, accessibility |

## Running the service

| Doc | Covers |
|---|---|
| [Billing and plans](billing-and-plans.md) | Going live with payments, Pro and Teacher plans, later revenue |
| [Admin and operations](admin-and-operations.md) | Admin page, metrics, outside services |
| [Security and privacy](security-and-privacy.md) | Open audit items, and privacy rules for the new SDK capabilities |
| [Growth and search](growth-and-search.md) | Search discoverability, links and content |

## What the SDK can't do yet: the December 2026 survey

The [practice tools survey](../ideation/reports/Music%20practice%20tools%20survey.md) looked at 115
practice tools (about 112 products: metronomes, ear training, sight-reading, instrument-learning apps,
play-along and AI audio, singing and tuners, trackers, teacher platforms, improvisation and
collaboration) and asked of each one whether the SDK could build it. It could build the core of 16
outright and part of 74 more; 23 depend on something it can't do. Closing only the gaps that need no
model, licence or server would make 63 of them fully buildable.

Every missing capability, in order of how many surveyed tools rely on it, and where its proposal lives:

| Missing capability | Tools | Layer | Proposal |
|---|---|---|---|
| Licensed songs, recorded accompaniments, video courses | 32 | Content deals | Not proposed: a business choice. Video embeds and the musician's own files stand in. See [billing, later revenue](billing-and-plans.md#later-revenue-m) |
| Take recording and replay | 23 | Host | [Media 1](sdk-media-and-recording.md#1-take-recording-and-replay-23-surveyed-tools-the-most-common-missing-capability) |
| Sharing, sync and leaderboards between people | 20 | Host, server | [Tool data 2](sdk-tool-data-and-host-bridge.md#2-sharing-a-tools-state-by-link-groove-scribe-note-rush-ireal-pro-charts), [community](community-and-social.md#shared-practice) |
| Teacher assignment, submission and grading | 19 | Host | [Teaching](teaching-and-lessons.md#assignments-submissions-and-grading-19-surveyed-tools) |
| Chords and strums heard by the mic | 12 | DSP, then ML | [Listening 2](sdk-listening-and-analysis.md#2-polyphonic-and-chord-detection-from-the-microphone-12-surveyed-tools) |
| Export of MIDI, audio, PDF or logs | 9 | Host | [Tool data 1](sdk-tool-data-and-host-bridge.md#1-saving-and-exporting-files-9-surveyed-tools) |
| Writing notes on a staff | 9 | SDK | [Notation 1](sdk-notation-and-scores.md#1-writing-notes-on-a-staff-9-surveyed-tools) |
| Timed lyric and chord lanes | 9 | SDK | [Media 4](sdk-media-and-recording.md#4-timed-lanes-over-media-chords-lyrics-and-notes-9-surveyed-tools) |
| Reminders and notifications | 8 | Host | [Planning](practice-planning-and-progress.md#reminders-and-notifications-8-surveyed-tools) |
| Pedals, MIDI clock, device sync | 8 | Host | [Timing 6](sdk-timing-and-sound.md#6-sync-and-remote-control-ableton-link-bluetooth-pedals-setlists) |
| Spectrum and tone features | 8 | Host DSP | [Listening 1](sdk-listening-and-analysis.md#1-spectrum-and-tone-features-8-surveyed-tools) |
| Tab | 7 | SDK | [Notation 2](sdk-notation-and-scores.md#2-guitar-and-bass-tab-7-surveyed-tools) |
| MIDI, Guitar Pro and multi-part import | 6 | Host | [Notation 4](sdk-notation-and-scores.md#4-more-from-imported-files-6-surveyed-tools) |
| Score display options (hide current bar, fingering, one line) | 5 | SDK | [Notation 5](sdk-notation-and-scores.md#5-score-display-options-5-surveyed-tools) |
| Chord, beat and key detection on the musician's file | 5 | DSP, ML | [Media 6](sdk-media-and-recording.md#6-analysis-of-the-musicians-own-file-moises-chordify-chord-ai-capo-transcribe) |
| Playing together in real time | 5 | Servers | Not planned; see [community](community-and-social.md#shared-practice) |
| Stem separation | 4 | ML | [Media 6](sdk-media-and-recording.md#6-analysis-of-the-musicians-own-file-moises-chordify-chord-ai-capo-transcribe) |
| Effects and hearing yourself | 4 | Host, SDK | [Media 7](sdk-media-and-recording.md#7-effects-on-media-and-backing-theta-music-trainer-guitar-pro), [listening 4](sdk-listening-and-analysis.md#4-hearing-yourself-and-voice-effects-erol-singers-studio-smule) |
| Tuner settings (A4, temperaments, transposing) | 4 | SDK | [Listening 5](sdk-listening-and-analysis.md#5-tuner-settings-tonalenergy-cleartune-peterson-intonia) |
| Progress across tools | 3 | Host | [Tool data 3](sdk-tool-data-and-host-bridge.md#3-progress-across-tools-tonegym-modacity-soundbrenner) |
| Bars linked to a recording | 3 | Host, SDK | [Media 5](sdk-media-and-recording.md#5-bars-on-a-recording-soundslice-syncpoints-flowkey-tomplay) |
| Falling-note view | 3 | SDK | [Notation 3](sdk-notation-and-scores.md#3-a-falling-note-view-synthesia-playground-sessions-rocksmith) |
| PDF scores | 3 | Host; ML to read notes | [Notation 6](sdk-notation-and-scores.md#6-pdf-scores-newzik-forscore-soundslice) |
| A clock that follows the player | 3 | SDK (hard) | [Timing 1](sdk-timing-and-sound.md#1-a-clock-that-follows-the-player-cadenza-metronautantescofo-newzik-soundslice-wait-mode) |
| AI music and coaching inside tools | 3 | Server | [Workshop](workshop-and-ai-generation.md#what-the-generator-makes) |
| Haptic and visual pulse | 2 | Host | [Timing 5](sdk-timing-and-sound.md#5-haptic-and-visual-pulse-soundbrenner-wearables-pro-metronome-flash) |
| Markers and named loops on media | 2 | Host | [Media 2](sdk-media-and-recording.md#2-markers-and-named-loops-transcribe-amazing-slow-downer-apple-report-bet-3) |
| Camera (gestures, video takes) | 2 | Host, ML | [Media 8](sdk-media-and-recording.md#8-video-recording-and-side-by-side-vocevista-video-tonalenergy) |
| MIDI output | 1 | Host | [Timing 4](sdk-timing-and-sound.md#4-midi-output-flowkey-lighting-clavinova-keys-external-synths) |

**Suggested order** (from the survey): the SDK-only items first (staff entry, lanes, tab, tuner
settings, pitch-trace helpers, the falling-note view): small, and none needs host or network changes.
Then **take recording**, the one host change that completes the most tools (23), building on the
`/audio` page that already records. Then spectrum features and analysis of the musician's file. Leave
the model-heavy items (chords from the mic, stems) until the cheaper ones prove there's demand.

**Where Practice Lab could lead:** measuring drift during a metronome's silent bars (almost no rival
does), publishing timing windows (none do), and spaced repetition in quizzes (none claim it). See
[templates and tool ideas](templates-and-tool-ideas.md#buildable-with-the-sdk-today).
