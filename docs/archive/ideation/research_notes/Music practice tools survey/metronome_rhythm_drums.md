# Metronomes, Rhythm Training and Drum Practice Tools (survey, as of Dec 2026)

Scope: 18 tools/tool families. Sources are mostly official product pages and App Store listings, which the developers write. Feature claims are what the vendor states, not hands-on verification. Each tool ends with a "Possibly beyond SDK:" line, judged against the SDK capability list in the assignment (sandboxed single-HTML, no network, sample-accurate clock with tempo maps/ramps, drum kit, patterns, mic pitch/onset/level events, MIDI note events, lab.score.match, ABC/score, embeds, user's own media with speed trainer, 100 KB JSON save, presets, session results).

## Distinctive features per tool (what the musician does, what the app hears/measures, what it generates/shows, progress, platform dependence)

### Takeaway

Most metronome features (subdivision mixing, accents, polyrhythms, tempo automators, silent/random-mute bars, voice count, swing, setlists) are clock-and-audio features the SDK already covers. The things that stand out are: wearable/haptic delivery (Soundbrenner Pulse/Core, phone vibration and flash), shared or cloud setlists/libraries and leaderboards, practice-hour trackers with streaks, widgets and reminders, acoustic-kit hit detection with per-kit calibration (Melodics), large licensed video/song catalogues with drumless stems (Drumeo, Drum School), and inter-app sync (Ableton Link, AirPlay/AudioBus, foot pedals, USB MIDI control).

### Cited Findings

#### 1. Soundbrenner — The Metronome app (iOS/Android/Mac) + Soundbrenner Plus

- Subdivisions 1 to 7 per beat. Compose mode sets separate subdivision and rest patterns for each beat. Accent markers, custom time signatures, 20+ click sounds — [App Store](https://apps.apple.com/au/app/id1048954353)
- Incremental tempo changes that can auto-reverse or restart (a tempo trainer). Muted-beats trainer that randomly mutes individual beats. Fixed or automatically changing swing ratios — [App Store](https://apps.apple.com/au/app/id1048954353)
- "Advanced counting with connecting words" (voice count) is for Plus subscribers only — [App Store](https://apps.apple.com/au/app/id1048954353)
- Practice Tracker: daily/weekly goals and streaks, home and lock-screen widgets, a "10,000-hour challenge", hours per instrument with charts and calendars, reminders, and "insights comparing your practice with other musicians" — [App Store](https://apps.apple.com/au/app/id1048954353). Marketing screenshot shows a 73-day streak and "level 32" — [soundbrenner.com/app](https://www.soundbrenner.com/app/)
- Setlists/libraries: songs saved as rhythms; setlists with custom covers; shared group libraries with auto-sync (Plus); share via links; PDF setlist export — [App Store](https://apps.apple.com/au/app/id1048954353)
- Tuner with 100+ tuning profiles and auto string detection; "Learn" section with instructor lessons (e.g. clave) — [App Store](https://apps.apple.com/au/app/id1048954353); [soundbrenner.com/app](https://www.soundbrenner.com/app/)
- Connectivity: Ableton Link sync; USB MIDI; keyboard and foot-pedal shortcuts on iPad/Mac; Core wearable can control setlists — [App Store](https://apps.apple.com/au/app/id1048954353)
- No dedicated polyrhythm mode. Soundbrenner's own guide says to fake 3:4 using 12/4 with accents — [Soundbrenner blog](https://www.soundbrenner.com/blog/how-to-practice-polyrhythms-with-the-soundbrenner-metronome)
- No timing-accuracy measurement is described. No Apple Watch app is listed (iPhone, iPad, Mac, Vision only) — [App Store](https://apps.apple.com/au/app/id1048954353)
- Possibly beyond SDK: cross-device group library sync, link sharing, community comparison insights, OS widgets and reminders, Ableton Link, foot-pedal/USB-MIDI _control_ (not note) input, wearable pairing.

#### 2. Soundbrenner wearables — Pulse, Core 2, Spark

- Pulse: a vibrating metronome worn on the wrist, so the beat is felt rather than heard ("Don't hear it. Feel it.") — [soundbrenner.com/app](https://www.soundbrenner.com/app/)
- Core 2: a wrist "practice companion" with a lit display, marketed for practice goals and motivation. Spark: a wristband with a soundwave display, aimed at young musicians — [soundbrenner.com/app](https://www.soundbrenner.com/app/)
- Possibly beyond SDK: Bluetooth wearable haptics entirely; also any phone vibration (navigator.vibrate is unavailable on iOS Safari, and a sandboxed iframe may not allow it).

#### 3. Pro Metronome (EUMLab, iOS/Android)

- Polyrhythm mode (e.g. 3:4, 4:5) that you can hear and see. Subdivisions in Pro. 4 visual beat display modes. 13 click styles, one of them a counting voice — [eumlab.com](https://www.eumlab.com/pro-metronome)
- Practice Mode "Automator": raises tempo by a set step every N bars (e.g. +10 BPM every 10 bars) from a start to a target tempo. "Warmup": steps through tempo ratios (0.5x, then 0.75x...) for set durations — [eumlab.com](https://www.eumlab.com/pro-metronome)
- Rhythm Trainer: plays one bar and mutes the next, with the number of muted bars rising over time — [eumlab.com](https://www.eumlab.com/pro-metronome)
- Stage Mode with Auto Stop after N bars. Playlists of presets that can be shared wirelessly with bandmates. Vibration and screen flash on the beat. AirPlay, AudioBus and Inter-App Audio. Daily practice-reminder timer — [eumlab.com](https://www.eumlab.com/pro-metronome)
- Possibly beyond SDK: wireless playlist sharing between devices, vibration/flash (the camera torch), audio routing to other apps, OS reminders.

#### 4. Tempo / Tempo Advance (Frozen Ape, iOS/Android)

- Presets organized into multiple setlists (copy, overwrite, bulk delete). Setlists can be shared by email as a Tempo file or text, and backed up via iTunes File Sharing — [frozenape.com](https://www.frozenape.com/tempo-metronome.html)
- 6 rhythm patterns for simple meters and 3 for compound; per-beat accents or beats switched off; tempo range 10–800; tap tempo — [frozenape.com](https://www.frozenape.com/tempo-metronome.html)
- Tracker that counts bars played or practice time, auto-stops at a limit and resets automatically. Separate Practice and Gig interface modes. Full-screen flash on beat 1 — [frozenape.com](https://www.frozenape.com/tempo-metronome.html)
- Bluetooth pedal control (e.g. iRig BlueBoard) to start/stop, change tempo and move through the setlist — [frozenape.com](https://www.frozenape.com/tempo-metronome.html)
- Tempo Advance's extra features were not described on the page fetched (see Gaps).
- Possibly beyond SDK: email/file export of setlists, Bluetooth page-turn/MIDI pedal control (the SDK gets MIDI _notes_ only, so CC/program-change control is unclear).

#### 5. Time Guru (Avi Bortnick, iOS/Android)

- Its main feature: the click goes silent at random, in chosen patterns, or both, so the player finds out whether they rush, drag or lose their place — [App Store](https://apps.apple.com/us/app/id421929034); [App Store iPad](https://apps.apple.com/us/app/id1065287026)
- The amount of muting can increase gradually over a session — [Soundbrenner suggestions forum](https://suggestions.soundbrenner.com/random-and-gradually-silencing-beats-mute-function)
- No timing measurement is described. The user judges their own drift when the click returns.
- Possibly beyond SDK: nothing obvious. Seeded random plus the clock covers this. The gap is that no app scores the drift, and the SDK's mic onsets plus lab.score.match could.

#### 6. Time Trainer Metronome / Metronome Beats / True Metronome / Metronome & Rudiment Practice (generic "trainer metronomes")

- Time Trainer: set how many bars are solid, how many muted, and cycle them — [App Store](https://apps.apple.com/ca/app/id502491350)
- Metronome Beats: speeds up over time or mutes every few bars — [App Store](https://apps.apple.com/app/id1486779670)
- True Metronome: Tempo Trainer that raises tempo across measures, plus practice stats by day/week/month — [App Store](https://apps.apple.com/us/app/true-metronome/id574204413)
- Metronome & Rudiment Practice: silent-gap bars, weekly practice goals and reminders — [App Store](https://apps.apple.com/us/app/id6468037178)
- TempoMetro: alternates audible and silent bars, then checks accuracy when the sound returns — [App Store](https://apps.apple.com/app/id6762517666)
- Possibly beyond SDK: long-term stats across days and weeks (100 KB save may be enough but no OS reminders); push reminders.

#### 7. PolyNome / PolyNome Pro (iOS/Mac) + Polyrhythm Explorer

- Build rhythms in nearly any meter, including irrational ones such as 4/5, with drum/percussion sounds assigned per voice. Pro is marketed as a "Drum Sequencer" — [App Store](https://apps.apple.com/us/app/polynome-the-metronome/id488165644); [PolyNome Pro](https://apps.apple.com/us/app/id1151196826)
- Siri voice control for basic functions — [App Store](https://apps.apple.com/us/app/polynome-the-metronome/id488165644)
- Companion Polyrhythm Explorer: linear and grid layouts, a voice-count feature, and export into PolyNome to view a polyrhythm as notation or as a circular visual — [App Store](https://apps.apple.com/app/id6535682626)
- No Apple Watch app found — [App Store](https://apps.apple.com/us/app/polynome-the-metronome/id488165644)
- Possibly beyond SDK: irrational meters (4/5) may not be expressible in the SDK's meter model or in ABC notation; Siri/voice assistant; passing data between apps.

#### 8. Poly Metronome (iOS)

- Free tier: polyrhythms and subdivisions. Pro: a "Coach Trainer" that mutes selected bars to test you, and an "Automator" that gradually raises tempo — [App Store](https://apps.apple.com/us/app/id1449133515)
- Possibly beyond SDK: none apparent.

#### 9. Bounce Metronome Pro (Robert Walker; Windows, Linux via Wine)

- Bouncing-ball visuals, conducting patterns, beat and sub-beat counting — [bouncemetronome.com/features](https://www.bouncemetronome.com/features)
- Polyrhythms with any beat count and subdivision per voice, up to 16 rhythms at once. "Morphing" from one polyrhythm to another (e.g. 6:7 to 3:7). "Cycles" that run several polyrhythms in sequence. Harmonic polyrhythms voiced on chord pitches (e.g. 5:3:2 on a major chord) — [Polyrhythms](https://bouncemetronome.com/features/pro/polyrhythms); [Harmonic polyrhythms](https://bouncemetronome.com/features/pro/harmonic-polyrhythms)
- Practice mode: silence one voice of a polyrhythm and play it yourself (e.g. play the 4 against the app's 3) — [Polyrhythms](https://bouncemetronome.com/features/pro/polyrhythms)
- Gradual tempo up/down (more options in Pro); "Go silent briefly"; silent metronome mode; swing and "lilt"; all time signatures (free version limited to common meters); tap tempo. No accuracy measurement or mic detection is described — [features](https://www.bouncemetronome.com/features)
- Pro is listed at $9.99 with a 30-day trial. The old Mac beta does not run on macOS High Sierra or later, so it is effectively Windows-only — [features](https://www.bouncemetronome.com/features)
- Possibly beyond SDK: nothing in the mechanics. Smooth 60 fps ball animation tied to the audio clock depends on the SDK exposing the audio-clock-to-frame mapping.

#### 10. TempoPerfect (NCH Software; Windows, macOS up to 10.14, iOS)

- Basic: accented and regular beats, subdivisions (e.g. triplets), custom beat patterns, a visual beat-indicator bar, and a tempo-marking guide (Largo, Allegro = 120–168...). No trainer features are described — [nch.com.au](https://www.nch.com.au/metronome/index.html)
- Note: the macOS listing stops at 10.14, so it is probably stale on current Macs — [nch.com.au](https://www.nch.com.au/metronome/index.html)
- Possibly beyond SDK: none.

#### 11. Complete Rhythm Trainer (Binary Mind; iOS/iPadOS/Mac/visionOS, plus paid web access)

- 252 drills across 4 levels and 30 chapters. Five drill types: rhythm imitation, rhythm reading, rhythm dictation, two-voice reading, two-voice dictation. Content covers compound and asymmetric meters, half notes to 32nds, triplets, swing eighths, double dots, quintuplets — [App Store](https://apps.apple.com/us/app/id1550799056)
- Most drills are randomly generated. Dedicated polyrhythm section. Custom drills with adjustable tempo. 23 recorded sound banks. 4 notation fonts (modern, classic, handwritten, jazz) — [App Store](https://apps.apple.com/us/app/id1550799056)
- Progress: 3 stars per drill to clear a chapter (5 stars possible), 25 achievements, Arcade mode with 11 drills and worldwide leaderboards. Teachers can build training programs to share with students, with private leaderboards. Cloud sync ($0.99) and web access ($9.99) are in-app purchases; the full version is $6.99 — [App Store](https://apps.apple.com/us/app/id1550799056)
- The input method (screen tap is implied by reviews) and the details of the calibration screen are not stated on the listing — [App Store](https://apps.apple.com/us/app/id1550799056)
- Possibly beyond SDK: global and teacher leaderboards, sharing programs with students, cloud sync. Two-voice reading (two hands/two parts tapped at once) needs two input streams, e.g. two tap zones or two MIDI notes, which the SDK can likely do but the mic cannot separate.

#### 12. Rhythm Sight Reading Trainer / ReadRhythm (Rolf Steenge; iOS)

- The player taps the notated rhythm on on-screen buttons, or uses the microphone (claps, finger snaps or an instrument) with adjustable sensitivity and external-mic support, or MIDI from a USB keyboard, guitar or drum kit (auto device detection, touch-velocity) — [App Store](https://apps.apple.com/us/app/id396302174)
- "Instant feedback on timing accuracy". Graded levels from beginner to professional — [App Store](https://apps.apple.com/us/app/id396302174)
- Scoring details (tolerance windows, scale) are not published — [App Store](https://apps.apple.com/us/app/id396302174)
- Possibly beyond SDK: none obvious. The mic onset events, MIDI notes, ABC rhythm display and lab.score.match cover this pattern. Check the SDK's mic/MIDI latency compensation.

#### 13. Melodics — Drums (desktop Windows/Mac/iPad; iPhone app "Melodics: Drum Lessons")

- Input: e-kit by USB/Bluetooth MIDI, or acoustic kit or practice pad through the device's built-in mic (an external mic or the first audio-interface input can be chosen) — [App Store](https://apps.apple.com/us/app/id6504540940); [Melodics support](https://support.melodics.com/en/articles/8641253-guide-to-calibrating-acoustic-drums-with-melodics)
- Acoustic mode needs per-kit calibration so the app learns the sound of each drum. A mic sensitivity setting (vendor suggests about 20% to start) trades missed hits against double triggers — [Melodics support](https://support.melodics.com/en/articles/8641253-guide-to-calibrating-acoustic-drums-with-melodics)
- Acoustic Drums program launched late 2023. Press describes per-hit timing feedback using machine learning and audio detection — [MusicRadar](https://musicradar.com/news/melodics-launches-acoustic-drum-course-interactive-drum-lessons); [Sonicstate](https://www.sonicstate.com/news/2023/12/01/music-learning-app-adds-acoustic-drums/)
- Lessons give "immediate insight on each beat". Slow-down, loop difficult sections, progress tracking. A reviewer reports auto-BPM is capped at the lesson tempo, and another says hits show green even when sloppy. 500+ lessons (rudiments, grooves, fills, drills, songs); 20 free; $34.99/month or $179.99/year — [App Store](https://apps.apple.com/us/app/id6504540940)
- Possibly beyond SDK: **identifying which drum was hit** (kick vs snare vs hat) from a single mic. This needs classification of the raw audio, and the SDK only exposes onset/pitch/level events. Also: subscription catalogue served over the network, account-based progress.

#### 14. Drumeo (Musora; iOS/Android/web)

- Slow down or speed up any section of a song; remove the original drums from a song to play along drumless; note-for-note transcriptions for 1,500+ songs, viewable on any device or printable — [drumeo.com/practice-anywhere](https://drumeo.com/practice-anywhere); [App Store](https://apps.apple.com/us/app/drumeo/id1460388277)
- Guided workouts where you "play along with your teacher in real-time"; assignments and practice tools at every level; looping and tempo adjustment (stated for the Musora app) — [App Store](https://apps.apple.com/us/app/drumeo/id1460388277)
- No hit detection or scoring of the player was found. It is a video, sheet music and stem player.
- Possibly beyond SDK: streaming licensed song stems and drumless mixes (no network); a large video catalogue. With the user's own files the SDK's slow-down, A-B loop and speed trainer match the mechanics, but **removing the drums from the user's own file** (source separation) is beyond the EQ-band focus.

#### 15. Drum School (Ferenc Nemeth; iOS/Mac)

- Groove library (400+ exercises claimed; another listing says 145 rudiment/hand/coordination exercises). Sections: Grooves, Practice, Technique, Hits, Favorites. Each exercise pairs standard drum notation with a demo video whose speed can be changed. $24.99 in the US, plus in-app purchases — [App Store](https://apps.apple.com/nz/app/drum-school/id414417836); [App Store US Mac](https://apps.apple.com/us/app/drum-school/id510517019?mt=12)
- No player measurement is described.
- Possibly beyond SDK: bundled video lessons (would need the user's own video or an embed). Notation plus groove playback is covered.

#### 16. Groove Scribe (Mike's Lessons / open source, browser)

- Browser drum-notation editor that plays the groove back. Each groove is encoded in a **shareable URL**. Swing, MIDI export, PDF print — [Tom Tom Magazine](https://tomtommag.com/2017/02/groove-scribe-free-online-digital-drum-transcription-tool-will-change-life/)
- Metronome options: softer click on every 16th, metronome alone with the groove muted, and moving the click's accent to "e", "&" or "a" (offbeat-click practice) — [GrooveScribe help, GitHub fork](https://github-redirect.dependabot.com/OlafBogus/GrooveScribe/blob/master/gscribe_help.html)
- Permutation generator for kick and snare on a 16th grid, with a 4-count count-in. Note: this section of the help file is commented out, so it may be unreleased or outdated — [GrooveScribe help](https://github-redirect.dependabot.com/OlafBogus/GrooveScribe/blob/master/gscribe_help.html)
- Possibly beyond SDK: URL-based sharing; MIDI/PDF file export (the SDK has JSON save only; it is unclear whether a download is allowed in the sandbox).

#### 17. Groove Pizza (NYU MusEDLab, browser)

- Circular drum sequencer: concentric "rhythm necklaces", one ring per drum (kick, snare, hat). Each slice is a 16th and the circle is one bar. Slices can be added or removed during playback to change meter. Teaches the geometry of rhythm (shapes, angles). Commissioned for Herbie Hancock's Math Science Music initiative in 2016 — [MusEDLab](https://musedlab.org/groovepizza); [MusEDLab blog](https://wp.nyu.edu/musedlab/?p=41)
- Groove Pizzeria is a prototype extension for polyrhythm/polymeter with rings of different lengths — [MusEDLab](https://wp.nyu.edu/musedlab/tag/rhythm-necklaces)
- No player measurement.
- Possibly beyond SDK: no mechanics gap, but there is no circular step-sequencer UI component (only step pads), so tools must draw it themselves.

#### 18. Drumtune PRO / iDrumTune Pro (drum tuning)

- Drumtune PRO: tunes snare, toms, kick, conga and bongo; lug-by-lug tuner; whole-kit interval calculator; tuning presets; recorder and metronome — [App Store](https://apps.apple.com/app/id655607914)
- iDrumTune Pro (RT60) is a separate drum-tuning analysis app — [Sound On Sound](https://www.soundonsound.com/reviews/rt60-idrumtune-pro?amp); [App Store](https://apps.apple.com/in/app/id1234266367)
- Possibly beyond SDK: lug tuning needs spectral analysis of drum overtones and decay. The SDK's mic pitch event (monophonic f0) is probably not enough without raw audio or FFT access. The recorder needs audio capture.

## How they measure timing, and what feedback they show

### Takeaway

Most metronomes measure nothing. They train internal time by taking the click away (silent bars, random mutes) and leave the musician to judge. Measurement shows up only in rhythm-reading trainers (screen tap, mic onset, MIDI) and in Melodics (MIDI e-kit, or mic with per-kit calibration). The feedback is mostly per-note right/wrong colouring or star grades, not published ms-deviation graphs.

### Cited Findings

- Click removal without measurement: Time Guru (random/pattern mutes) — [App Store](https://apps.apple.com/us/app/id421929034); Pro Metronome Rhythm Trainer (play 1 bar, mute the next, increasing) — [eumlab](https://www.eumlab.com/pro-metronome); Soundbrenner random muted beats — [App Store](https://apps.apple.com/au/app/id1048954353); Bounce "go silent briefly" and play-the-missing-voice — [Bounce](https://bouncemetronome.com/features/pro/polyrhythms)
- TempoMetro checks accuracy "when the sound returns" after silent bars — [App Store](https://apps.apple.com/app/id6762517666)
- Tap/mic/MIDI input with timing feedback: Rhythm Sight Reading Trainer (screen taps, mic claps/snaps/instrument, USB MIDI) — [App Store](https://apps.apple.com/us/app/id396302174)
- Star grades per drill, achievements and leaderboards: Complete Rhythm Trainer — [App Store](https://apps.apple.com/us/app/id1550799056)
- Per-hit colouring (green for good) with MIDI e-kit or calibrated mic: Melodics — [App Store](https://apps.apple.com/us/app/id6504540940); [support](https://support.melodics.com/en/articles/8641253-guide-to-calibrating-acoustic-drums-with-melodics)

### Inferences

- An SDK tool that **scores drift during silent bars** (mic onsets or MIDI hits compared with the hidden grid, then a per-bar ms-offset chart) would combine the most common metronome training method with measurement, which almost no app offers. TempoMetro is the one exception found.
- Acoustic multi-drum recognition is the clearest technical gap. Single-voice onset scoring (practice pad, clap, one drum) fits the SDK. Telling kick, snare and hat apart from one mic does not, unless onset events carry spectral features such as a centroid or band energies.
- The SDK's mic and MIDI timing scoring is only useful if input latency is compensated. Melodics and Complete Rhythm Trainer both have calibration steps.

### Gaps

- No vendor publishes tolerance windows, ms accuracy, or the shape of its timing graphs (Melodics, Complete Rhythm Trainer, Rhythm Sight Reading Trainer). I found no timing-deviation chart in any listing.
- Complete Rhythm Trainer's input method and calibration are not described on its listing.

## Network, accounts, sharing, multiplayer, wearables, native APIs

### Takeaway

The dependencies beyond the SDK are mostly social/cloud (accounts, subscriptions, sync, leaderboards, shared setlists, links) and hardware/OS (Bluetooth wearables, vibration, torch flash, Bluetooth pedals, Ableton Link, inter-app audio, widgets, reminders, Siri). Core practice mechanics rarely depend on these.

### Cited Findings

- Accounts and subscriptions: Melodics ($34.99/month) — [App Store](https://apps.apple.com/us/app/id6504540940); Soundbrenner Plus (group libraries, voice counting) — [App Store](https://apps.apple.com/au/app/id1048954353); Drumeo/Musora membership — [drumeo.com](https://drumeo.com/practice-anywhere)
- Cloud sync, web access, worldwide and teacher leaderboards: Complete Rhythm Trainer — [App Store](https://apps.apple.com/us/app/id1550799056)
- Sharing: Soundbrenner links and PDF setlists; Pro Metronome wireless playlist sharing; Tempo email/file setlists; Groove Scribe URL-encoded grooves — sources above
- Wearables and haptics: Soundbrenner Pulse/Core/Spark — [soundbrenner.com](https://www.soundbrenner.com/app/); Pro Metronome vibration and flash — [eumlab](https://www.eumlab.com/pro-metronome)
- Sync and control: Ableton Link and USB MIDI (Soundbrenner); Bluetooth pedals (Tempo); AirPlay/AudioBus/Inter-App Audio (Pro Metronome); Siri (PolyNome) — sources above
- OS integrations: widgets, lock-screen and reminders (Soundbrenner); practice reminder (Pro Metronome) — sources above

### Inferences

- The SDK's per-tool JSON save can hold setlists and practice logs. Sharing them would need an export/import string or a host-provided feature, because the sandbox has no network.
- A host-level "practice log" across tools (streaks, hours, calendar) would match Soundbrenner's tracker better than per-tool saves. That would be a platform feature, not an SDK one.
- Haptic metronome (phone vibration) is a likely request. It needs a host bridge, since iOS Safari does not support the Vibration API.

### Gaps

- "Weekly Metronome" and "Metronomics" could not be identified as specific products. Searches returned only generic apps.
- Not researched within budget: Clyde metronome, Gibson/MetroTimer, rhythmtrainer.com, Senseful, DrumKnee, Guitar Pro drum features, Tap Tempo apps. I could not check the status of each (e.g. whether any are discontinued).
- No discontinuations were confirmed. The Bounce Metronome Mac beta and TempoPerfect's macOS support (ends at 10.14) look stale.
- I found no confirmed Apple Watch support for Soundbrenner, PolyNome or Pro Metronome. The listings fetched did not mention watchOS.
- Tempo Advance's extra features (beyond base Tempo) and Drumeo's exact in-app practice controls (a tempo trainer?) were not documented in the sources reached.
