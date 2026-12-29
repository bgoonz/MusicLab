# Ear training, music theory and sight-reading practice tools (survey, Dec 2026)

Scope: 19 tools researched (18 active plus Uberchord, whose status is unclear). Sources are mostly official product pages and App Store listings. Where a page did not describe a mechanic (often how answers are entered), it is listed under Gaps instead of being guessed. The "Possibly beyond SDK:" lines are inferences against the SDK description in the brief; they are not sourced claims.

## Distinctive practice features per tool

### Takeaway

The field splits into four groups. (1) Drill and identify tools, answered with buttons (musictheory.net, Tenuto, Tonedear, Complete Ear Trainer, Perfect Ear, Earpeggio, MyEarTraining). (2) Gamified, leveled platforms with leaderboards and classes (ToneGym, Theta Music Trainer). (3) Institutional suites with dictation, placement exams and LMS links (EarMaster, Auralia/Musition, teoria). (4) Performance-checked sight-reading by mic or MIDI (Sight Reading Factory, Piano Marvel SASR, Note Rush, Flashnote Derby). Most of what is distinctive is either feasible in the SDK or a server-side social or class feature. The clearest technical gaps are writing notes onto a staff, polyphonic or chord audio recognition, recording audio for a teacher, and anything that needs an account.

### Cited Findings

**1. musictheory.net (web, free)**

- Exercises are grouped as Staff Identification (note, key signature, interval, scale, chord), Staff Construction (the same five), Keyboard Identification, Fretboard Identification, and Ear Training (keyboard, note, interval, scale, chord) — [musictheory.net exercises](https://www.musictheory.net/exercises)
- Teacher tools: an "Exercise Customizer" makes a permanent link to a customized exercise, and a "Code Checker" validates an exercise verification code (proof of completion with no accounts) — [musictheory.net exercises](https://www.musictheory.net/exercises)
- Possibly beyond SDK: the Construction exercises need notes written onto a staff, and the SDK has no note-entry staff component. Sharing settings as a URL, and verification codes, are feasible only if the tool can encode and show strings. There is no network.

**2. Tenuto (iPhone/iPad, from musictheory.net)**

- 24 exercises, each customizable to target weak spots (examples given: ledger lines, double accidentals). "Challenge Mode" adds a time or question limit to beat a previous high score. Six calculators (intervals, chords, scales and more) — [Tenuto](https://www.musictheory.net/products/tenuto)
- Works with no internet connection. A progress report can be sent to a teacher once online — [Tenuto](https://www.musictheory.net/products/tenuto)
- Possibly beyond SDK: staff construction entry, and sending reports to a teacher (needs network or messaging).

**3. teoria.com (web)**

- Exercises include Rhythmic Dictation using Patterns, Four Voice Dictation, Harmonic Analysis of excerpts, Transformations (inversion, retrograde, transposition of a note group), Twelve-tone Matrix completion, "Two Voices & Harmonic Progressions" (identify a progression by ear, then notate soprano and bass), and Grand Staff Reading (play a score on a MIDI keyboard) — [teoria exercises](https://www.teoria.com/en/exercises/)
- Exercises marked with a MIDI icon take MIDI keyboard input (Chrome, Firefox, Edge, Opera). Signed-in members get scores and graphs of practice time over the last 30 days — [teoria exercises](https://www.teoria.com/en/exercises/)
- Possibly beyond SDK: four-voice and soprano/bass dictation need notes written onto a staff, and so may transformations. MIDI note entry could stand in for some of this, but there is no staff editor. Practice-time history across sessions would have to fit in the 100 KB JSON save.

**4. EarMaster 7 (Windows/Mac; iOS app; EarMaster Cloud)**

- Sight-singing: the user sings on-screen scores into a mic and gets feedback on pitch and timing accuracy. There is a call-and-response mode for melody sing-back and rhythm clap-back, and a Mic Test assistant — [EarMaster 7 App Store](https://apps.apple.com/app/id1492991594); [EarMaster iOS](https://apps.apple.com/app/earmaster-music-theory/id1105030163)
- Version 7.1 added clapping into the mic for rhythmic sight-reading and clap-back. On iOS, rhythms can be sight-read, dictated and tapped back with instant feedback — [rekkerd.org v7.1](https://rekkerd.org/earmaster-updates-music-theory-and-ear-training-software-to-v7-1); [EarMaster iOS](https://apps.apple.com/app/earmaster-music-theory/id1105030163)
- EarMaster Cloud is a school or choir subscription. Teachers set assignments, and students complete them in the app with results synced — [EarMaster 7 App Store](https://apps.apple.com/app/id1492991594)
- Possibly beyond SDK: Cloud assignments, synced results and teacher dashboards need accounts and network. Melodic or rhythmic dictation answered on a staff needs staff note entry. Mic sing-back and clap-back map onto the SDK's mic pitch and onset events.

**5. Auralia (ear training) and Musition (theory), Rising Software**

- Auralia has 59 topics (pitch, rhythm, intervals, chords, scales, tuning) with graded levels. It includes melodic, rhythmic and harmonic dictation, part dictation, error detection, sight-singing and rhythm reading — [Auralia](https://www.risingsoftware.com/auralia)
- Teacher side: full customization and curriculum mapping, worksheets, assessments, placement exams, assignments, progress records. A Cloud Edition covers use on and off campus, with LMS integration for Canvas, Moodle and Blackboard — [Auralia](https://www.risingsoftware.com/auralia)
- Musition is named as a companion product, but the page gave no feature detail — [Auralia](https://www.risingsoftware.com/auralia)
- Possibly beyond SDK: LMS integration, placement exams with record keeping, and rosters (all need accounts and network). Dictation answered in notation. "Error detection" is feasible: play a score that differs from the written one and have the user click the wrong measure or note (interactive score with measure selection).

**6. ToneGym (web, iOS, Android)**

- Daily "workout" of five short games, each on a skill (intervals, chords, scales, rhythm, melody, sight-reading). There is competitive pressure through speed, levels and leaderboards ("compete with friends") — [ToneGym](https://tonegym.co/)
- Education offering: 14 ear-training games, 20 exercises and 12 theory tools. Modules include interval singing, melody singing and sight-singing. Teachers create classes, assign tasks, quizzes and tests, track each student's strengths and weaknesses, and message students in the app, and there is an internal social network — [ToneGym education](https://tonegym.co/site/education)
- The number of games varies by page (14, 16 or 17). Pro is about $74.95–74.99 a year — [ToneGym Pro](https://tonegym.co/site/pro)
- Possibly beyond SDK: leaderboards, friends, classes and the social network (network). A daily workout that rotates games across tools needs cross-tool scheduling. That could map to routine presets, but each tool's save is separate.

**7. Theta Music Trainer (web)**

- More than 40 named games, among them: Pitch Compare and Speed Pitch; Dango Brothers (find out-of-tune notes and retune them); Vocal Match (sing a target pitch, progressing to four-part chords; mic and headset); Rhythm Repeat (clap or tap back); Rhythm Reader (read notation, play it back); Tonic Finder (find the key or tonic of a clip); Number Blaster (scale degrees over chords); Vocal Degrees (sing a named scale degree after hearing chords); Parrot Phrases (play a phrase back on a virtual piano or guitar); Tone Trees (pick out chord tones); Chord Locks (function, quality and inversion in a key); Flash Cadences; Chord Spells (name the tones of a chord symbol) — [Theta games](https://trainer.thetamusic.com/en/content/music-training-games)
- Audio-engineering games: Channel Scramble (loudest instrument in a mix), Band Match (which instruments are playing), EQ Match (match a target EQ with sliders), Flash Effects (identify delay, chorus, compression) — [Theta games](https://trainer.thetamusic.com/en/content/music-training-games)
- The first three levels of every game are free. Higher levels cost 3 credits, granted weekly. A free account saves scores. The teacher plan covers 30 student accounts, assignments, class progress and a class leaderboard — [Theta games](https://trainer.thetamusic.com/en/content/music-training-games)
- Possibly beyond SDK: EQ Match, Flash Effects and Channel Scramble need EQ, effects and per-stem gain on synthesized or bundled multitrack audio. The SDK has EQ focus only on the user's own file, plus mute/solo on backing parts, but no effects such as delay or chorus are described. Four-part vocal chord matching implies singing one voice against others, which mic pitch should handle. Credits, accounts and class leaderboards need network.

**8. Complete Ear Trainer (Android, iOS; desktop/web as Complete Music Trainer)**

- 11 drill types: 24 intervals, 36 chord types, inversions, 28 scales, melodic dictation, chord progressions. Classic mode has 150+ drills (4 levels, 28 chapters); Easy mode has 50+ drills (12 chapters). Each chapter opens with a theory card that does not need staff reading — [Complete Ear Trainer](https://www.completeeartrainer.com/)
- Progress: stars per drill; 3 stars in every drill unlocks the next chapter; 25 achievements; global stats; worldwide leaderboards; an Arcade mode of 21 drills. Users can build custom drills and training programs and invite friends or students to private leaderboards — [Complete Ear Trainer](https://www.completeeartrainer.com/)
- Sounds: recorded grand piano across 5 octaves plus 7 more sound banks. One-time price about $6.99 — [Complete Ear Trainer](https://www.completeeartrainer.com/)
- Possibly beyond SDK: world and private leaderboards, and inviting students (network). The star and chapter unlock structure is feasible in a per-tool save.

**9. Functional Ear Trainer (Alain Benbassat; desktop v2 plus mobile apps)**

- A step-by-step course for recognizing tones in major and minor contexts, plus a practice lab with customizable exercises; learning and practice modes; free with no ads — [miles.be FET v2](https://www.miles.be/software/34-functional-ear-trainer-v2)
- Platform note: the desktop v2 needs Adobe AIR 33 with WebKit and "does NOT work with the current version of Adobe AIR", so it is effectively legacy. Separate smartphone apps exist — [miles.be FET v2](https://www.miles.be/software/34-functional-ear-trainer-v2); [FET App Store](https://apps.apple.com/app/id1088761926)
- The cadence-then-tone-then-resolution-to-tonic mechanic is described only by derivative apps: a I-IV-V-I cadence, then the target note, then a quick move to the tonic, with that support gradually removed. I could not confirm it from the official page — [Functional Ear Training (other app) App Store](https://apps.apple.com/app/id6766067876)
- Possibly beyond SDK: nothing technical. A cadence, a target tone and a resolution are all within the sampler, theory library and clock.

**10. Perfect Ear (iOS, Android; "Perfect Ear: Music & Rhythm")**

- Drills: intervals (comparison and identification), chords (recognition, inversions, progressions), scales, melodic dictation, rhythm (reading, writing, copying), sight-reading in notation, absolute pitch and note singing, and a Fretboard Trainer with custom fretboards and tunings — [Perfect Ear App Store](https://apps.apple.com/us/app/perfect-ear-music-rhythm/id1440768353)
- Rhythm tapping with replay to compare against the target. Release notes mention an "improved pitch recognition algorithm" (implies mic singing) and AirPods latency work — [Perfect Ear App Store](https://apps.apple.com/us/app/perfect-ear-music-rhythm/id1440768353)
- A paid custom exercise editor ($1.99) defines chords, scales and rhythmic figures, plus custom instruments and fretboards. There is a daily dashboard, streaks with "streak freezes", shareable result image cards, theory articles and a Circle of Fifths drill. Premium is $14.99 — [Perfect Ear App Store](https://apps.apple.com/us/app/perfect-ear-music-rhythm/id1440768353)
- Possibly beyond SDK: "rhythm writing" (notating a heard rhythm) needs some notation entry, though a step-pad grid could stand in for it. Shareable image cards need image export. Streaks are feasible locally.

**11. Earpeggio (iOS, Android; now at musicate.app)**

- Ten exercises, of which the page names interval ID, chord ID, chord progressions, melody dictation and rhythm dictation. There is a "test" to find current limits, kept separate from practice, and detailed statistics toward goals — [Earpeggio](https://musicate.app/earpeggio/)
- Possibly beyond SDK: dictation input method unknown (see Gaps). A placement test is feasible.

**12. Tonedear (web, plus apps) and ToneSavvy (teacher site)**

- Functional exercises: Scale Degrees (a progression sets the key, then one note is named by degree); Intervals in Context (two notes after a progression, naming both degrees and the interval); Melodic Dictation (a progression, then a short melody answered as scale degrees). Also intervals, chords, scales, progressions and perfect pitch — [Tonedear](https://tonedear.com/)
- The teacher site (tonesavvy.com) gives online assignments with fixed exercise settings, shows scores, and adds theory exercises (chord building, key signature ID) — [Tonedear](https://tonedear.com/)
- Possibly beyond SDK: teacher score viewing (network). Melodic dictation answered by degree buttons avoids the need for staff entry.

**13. MyEarTraining (web, iOS, Android, Huawei)**

- Intervals, chords, scales, progressions, solfège tonal exercises, rhythm, and singing exercises for inner hearing and pitch accuracy. There are custom exercises, guided lessons with theory, stats by day, week or month, and reports on weak areas — [MyEarTraining](https://www.myeartraining.net/)
- Teachers assign exercises against a curriculum and a school interface tracks progress. Data syncs across devices — [MyEarTraining](https://www.myeartraining.net/)
- Possibly beyond SDK: cross-device sync and the school interface (network and accounts).

**14. Sight Reading Factory (web on any modern browser; iOS app)**

- Generates sight-reading exercises on demand. The generation parameters were not confirmed on the pages read (see Gaps) — [SRF App Store](https://apps.apple.com/us/app/sight-reading-factory/id1046058520)
- Auto Assessment: the user records a performance and gets an immediate breakdown of pitch accuracy, timing and intonation. Grading strictness can be Strict, Moderate or Lenient, and there is a Retry button — [SRF Auto Assessment](https://sightreadingfactory.com/focus/autoAssessment)
- Assignments: teachers create classes and groups. A student generates the exercise, a countdown runs, and the student records it and submits the recording. The teacher sets an attempt limit, grades, and comments. Before recording there is a test recording to check mic sensitivity — [SRF Assignments for Students](https://sightreadingfactory.com/focus/assignmentsForStudents)
- Possibly beyond SDK: submitting a recording for a human to grade needs raw audio capture plus upload. The SDK exposes no raw audio and has no network. Auto-assessment against a generated score is likely feasible with mic pitch and onset events, the timing and pitch scorer, and score colouring. A generator that writes idiomatic exercises for many instruments, clefs and transpositions would need substantial generation logic, but ABC display and the theory library are present.

**15. Piano Marvel – Standard Assessment of Sight Reading (SASR)**

- 18 levels split into 90 sublevels, scored 100–1900 (each 100 points is one level). Excerpts come from thousands across the 90 levels and are chosen adaptively by "algorithms and predictive models" from past scores. A chart shows test history. A 30-day challenge suggests about 12 minutes a day. The page cites a platform average of 404 and a 2026 top score of 1,863 — [Piano Marvel SASR](http://pianomarvel.com/feature/sasr)
- Runs in the Piano Marvel app (iOS, Android, Windows, Mac, Chromebook) — [Piano Marvel SASR](http://pianomarvel.com/feature/sasr)
- Possibly beyond SDK: a large licensed excerpt library (MusicXML import exists, but the library would have to fit in the single-HTML bundle). Platform-wide norms and rankings (network). Adaptive item selection is feasible locally.

**16. Note Rush (iOS, Android, Amazon)**

- The app listens to an acoustic or MIDI instrument play each displayed note (wired MIDI; Bluetooth MIDI "coming soon"). Built-in levels cover piano, guitar, violin, flute and trombone. Clefs are treble, bass and grand staff, with alto and tenor "coming soon" — [Note Rush](https://www.noterushapp.com/)
- Auto-transposes by detecting the pitch of the first note played, so out-of-tune pianos and B-flat instruments work. Custom levels allow single-note selection, sharps and flats, and up to six ledger lines, and are shared by app link or QR code. Teachers make levels per student — [Note Rush](https://www.noterushapp.com/)
- Stars are based on average time per note: 3.5s, 2.5s, 1.5s or 1s per note for 2–5 stars. The timer can be hidden, and themed or traditional notation can be chosen — [Note Rush](https://www.noterushapp.com/)
- Possibly beyond SDK: sharing levels by QR code or link needs a URL or deep-link scheme into the tool. Alto and tenor clef depend on what the ABC renderer supports. The rest (mic pitch, MIDI, staff display, timing) maps onto the SDK.

**17. Flashnote Derby (iOS)**

- A note-reading race game: a horse moves ahead with each correct answer. Answers come from the mic (acoustic instruments, including transposing ones), MIDI, on-screen letter buttons or an on-screen piano. Custom note sets cover ranges or single notes, clefs and key signatures, up to 5.5 ledger lines. There is an untimed Practice Mode. Reviews report the developer as unresponsive and mention mis-detected notes — [Flashnote Derby App Store](https://apps.apple.com/app/id453126527)
- Possibly beyond SDK: nothing major. Preset sharing between teacher and student depends on export and import.

**18. Read Ahead – Piano Sight Reading (iPad, Anacrusis)**

- Short daily sessions. The key mechanic hides the measure being played, forcing the eyes to read ahead. User reviews say it neither records nor plays MIDI and gives no accuracy feedback — [Read Ahead App Store](https://apps.apple.com/app/apple-store/id806292431)
- Related iPad apps found in the same search: Notevision accepts a MIDI instrument, the mic or an on-screen keyboard — [Notevision App Store](https://apps.apple.com/us/app/-/id874386416)
- Possibly beyond SDK: hiding or masking the measure at the playhead needs per-measure visibility control in the score component. Colouring by result exists; hiding is not described.

**19. Uberchord (guitar; status unclear)**

- Listens to the guitar and gives real-time chord recognition feedback — [Guitar Player](https://guitarplayer.com/gear/the-uberchord-guitar-chord-recognition-app-works-in-real-time)
- Removed from Google Play on 6 Aug 2024 according to AppBrain. The iOS listing still appears active. I could not confirm a full shutdown — [AppBrain](https://www.appbrain.com/appstore/uberchord-%7C-guitar-learning/ios-952669753)
- Possibly beyond SDK: polyphonic chord recognition from the mic. The SDK gives pitch, onset and level events, apparently monophonic, with no raw audio, so the tool cannot run its own chroma or chord analysis.

### Inferences

- Functional (key-context) ear training is common: Functional Ear Trainer, Tonedear's Scale Degrees and Intervals in Context, Theta's Number Blaster, Vocal Degrees and Chord Locks. It needs only a cadence, a target, scale-degree answer buttons and optionally a resolution, all of which the SDK supports.
- None of the pages read claims true spaced repetition (SM-2 style). Progress is levels, stars, unlocks, streaks, "weak area" reports and adaptive item selection (SASR). The SDK's missed-item review list plus the JSON save could support a simple Leitner scheme, which would set an SDK-built tool apart.
- The recurring social, class and teacher layer (ToneGym, Theta, EarMaster Cloud, Auralia LMS, SRF assignments, MyEarTraining school, Tonedear/ToneSavvy, musictheory.net verification codes) all needs network and accounts. musictheory.net's offline-friendly answer, a customized-exercise link plus a completion verification code, is the pattern most compatible with a sandbox that has no network.
- Answering by writing notes on a staff (construction exercises, four-voice and soprano/bass dictation, rhythm writing) is the biggest single feature gap given the SDK's lack of a note-entry staff. Most consumer apps avoid it by using degree, solfège or name buttons, or by playing the answer back on a keyboard or MIDI.

### Gaps

- No pages were read for Good-Ear, Chordal/ChordQuiz, Blue Note relative pitch, Ear Gym or the Sight Reading Trainer web app, so they are not covered.
- The parameters of Sight Reading Factory's generator (instrument list, clefs, key and time signatures, level count, transposition) were not on the pages fetched.
- Answer-entry UI was not stated for Complete Ear Trainer, Earpeggio, Tonedear, MyEarTraining or most teoria exercises.
- Musition's feature list, and whether Auralia sight-singing grades with the mic, were not confirmed.
- No official description of Functional Ear Trainer's cadence and resolution sequence was found.
- Whether ToneGym and MyEarTraining check singing with the mic was not stated.
- Whether Piano Marvel SASR requires MIDI or accepts the mic was not stated.

## How answers get entered

### Takeaway

Multiple-choice buttons are the default. Performance input is the differentiator: mic singing (EarMaster, Theta Vocal games, Perfect Ear, SRF), mic clapping (EarMaster 7.1, Theta Rhythm Repeat), mic or MIDI single notes for note reading (Note Rush, Flashnote Derby, Notevision, teoria Grand Staff Reading), virtual keyboard or guitar playback (Theta Parrot Phrases), tapping (EarMaster iOS, Perfect Ear), and sliders (Theta EQ Match). Staff writing appears in theory construction and dictation suites.

### Cited Findings

- Singing into the mic with pitch and timing feedback: EarMaster sight-singing and melody sing-back — [EarMaster iOS](https://apps.apple.com/app/earmaster-music-theory/id1105030163)
- Clapping into the mic: EarMaster 7.1 — [rekkerd.org](https://rekkerd.org/earmaster-updates-music-theory-and-ear-training-software-to-v7-1). Clap or tap back: Theta Rhythm Repeat — [Theta](https://trainer.thetamusic.com/en/content/music-training-games)
- Mic singing with mic and headset: Theta Vocal Match, Vocal Degrees, Vocal Steps — [Theta](https://trainer.thetamusic.com/en/content/music-training-games)
- Virtual piano or guitar playback: Theta Parrot Phrases, Three Tones, More Tones — [Theta](https://trainer.thetamusic.com/en/content/music-training-games)
- Sliders: Theta EQ Match; retuning out-of-tune notes: Dango Brothers — [Theta](https://trainer.thetamusic.com/en/content/music-training-games)
- Mic or MIDI single notes: Note Rush — [Note Rush](https://www.noterushapp.com/); Flashnote Derby (mic, MIDI, letter buttons, on-screen piano) — [Flashnote Derby](https://apps.apple.com/app/id453126527)
- MIDI keyboard on the web (Web MIDI browsers): teoria Grand Staff Reading — [teoria](https://www.teoria.com/en/exercises/)
- Recording a whole performance for auto-grading or teacher grading: Sight Reading Factory — [SRF Auto Assessment](https://sightreadingfactory.com/focus/autoAssessment); [SRF Assignments](https://sightreadingfactory.com/focus/assignmentsForStudents)
- Staff construction (placing notes, key signatures and chords on a staff): musictheory.net — [musictheory.net](https://www.musictheory.net/exercises). Notating soprano and bass after hearing a progression: teoria — [teoria](https://www.teoria.com/en/exercises/)
- Rhythm tapping with replay comparison, and rhythm "writing": Perfect Ear — [Perfect Ear](https://apps.apple.com/us/app/perfect-ear-music-rhythm/id1440768353)
- Degree-based answers for melodic dictation (no notation): Tonedear — [Tonedear](https://tonedear.com/)

### Inferences

- Mic singing, clapping and single-note input are covered by the SDK's mic pitch and onset events and its scoring. MIDI note entry is covered. On-screen keyboard and fretboard answers are covered. Step pads can serve as a rhythm-entry grid in place of notation.
- What is not covered: drag or click note entry on a staff, recording raw audio to replay or submit, and polyphonic chord detection from audio.
- SRF's mic sensitivity check and EarMaster's Mic Test assistant suggest an SDK tool should include a calibration step. The SDK's level events and tuner component may be enough for that.

### Gaps

- Latency compensation methods (Perfect Ear mentions AirPods latency work) were not documented in detail anywhere.

## Accounts, class rosters, multiplayer, network or native APIs

### Takeaway

Nearly every commercial product ties progress to an account. Classroom features (rosters, assignments, gradebooks, LMS integration, leaderboards) are server-side, and these cannot be built in a sandbox with no network. Native dependencies are mainly mic access, wired or Bluetooth MIDI on mobile, and in one case the obsolete Adobe AIR.

### Cited Findings

- EarMaster Cloud: school or choir accounts, assignments, synced results — [EarMaster 7 App Store](https://apps.apple.com/app/id1492991594)
- Auralia Cloud Edition and LMS integration (Canvas, Moodle, Blackboard) — [Auralia](https://www.risingsoftware.com/auralia)
- ToneGym: classes, assignments, quizzes and tests, in-app messaging, internal social network, leaderboards — [ToneGym education](https://tonegym.co/site/education); [ToneGym](https://tonegym.co/)
- Theta: free account for scores; credits system; a 30-student teacher plan with a class leaderboard — [Theta](https://trainer.thetamusic.com/en/content/music-training-games)
- Complete Ear Trainer: worldwide and private leaderboards, inviting friends or students — [Complete Ear Trainer](https://www.completeeartrainer.com/)
- SRF: classes and groups, attempt limits, teacher grading of uploaded recordings — [SRF Assignments](https://sightreadingfactory.com/focus/assignmentsForStudents)
- MyEarTraining: school interface and cross-device sync — [MyEarTraining](https://www.myeartraining.net/)
- Tonedear/ToneSavvy: teacher assignments and score viewing — [Tonedear](https://tonedear.com/)
- Piano Marvel SASR: platform-wide averages and top scores — [Piano Marvel SASR](http://pianomarvel.com/feature/sasr)
- Tenuto: works offline and sends a report to the teacher once online — [Tenuto](https://www.musictheory.net/products/tenuto)
- musictheory.net: customized-exercise permanent links and verification codes, no accounts needed — [musictheory.net](https://www.musictheory.net/exercises)
- Native or platform: Note Rush MIDI needs wired adapters, with Bluetooth MIDI pending — [Note Rush](https://www.noterushapp.com/). FET desktop v2 needs Adobe AIR 33 — [miles.be](https://www.miles.be/software/34-functional-ear-trainer-v2). Theta vocal games need a mic and headset — [Theta](https://trainer.thetamusic.com/en/content/music-training-games)

### Inferences

- Discontinued or degraded: FET desktop v2 (tied to an old Adobe AIR); Uberchord on Android (pulled 2024); Flashnote Derby is listed but reported unmaintained. No other surveyed tool appeared discontinued as of Dec 2026.
- For an SDK with no network, the realistic stand-in for the teacher layer is offline: deterministic seeded exercises shared as a settings code (via routine presets), a completion or verification code, and exportable results. Live rosters, gradebooks, LMS sync and leaderboards would need a platform service outside the sandbox.

### Gaps

- No printable-worksheet features were confirmed, except Auralia's "worksheets" (format unknown).
- Multiplayer real-time play (as opposed to async leaderboards) was not found in any surveyed tool.
