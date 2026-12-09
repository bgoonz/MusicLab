# Vocal / singing, tuner and intonation practice tools, plus wind/string technique trainers

Research date: 2 December 2026. 19 tools covered (16 active, plus Vanido which is discontinued, SingTrue which looks dormant, and Sing&See whose product pages could not be fetched). Most facts come from App Store listings and vendor pages, which are the developers' own claims. Where a feature is only claimed by a competitor or an aggregator, that is noted.

SDK reference used for the "Possibly beyond SDK" lines: about 40 monophonic pitch events per second {hz, note, midi, cents, clarity, time}, onset events {time, level}, a 0–1 level, a tuner component (A4 may be fixed), synthesized drones, sampled instruments, clock, ABC/score, MIDI in, timing and pitch scoring, JSON save, session results, routines, and the user's own media player with slow-down, transpose and A-B loop. It has no raw audio, spectrum, recording, network or lyrics component.

## Distinctive practice features per tool (what the musician does, what is shown, progress, platform)

### Takeaway

Singing apps fall into three groups. (1) Pitch-trace-over-target trainers (Singing Carrots, Erol Singer's Studio, Vocal Pitch Monitor, Yousician, Simply Sing) fit the SDK's pitch stream well. (2) Karaoke and social apps (Smule) depend on licensed backing tracks, lyrics, recording and the network. (3) Voice-science tools (VoceVista, Sing&See) are built on spectrograms, formants and vibrato statistics. Tuners differ on temperaments, transposition, A4 calibration, a pitch-history graph and recording or analysis of takes (TonalEnergy). The newer wind trainers (FirstChair, Breath Master) score long tones from pitch variance plus amplitude variance, which the SDK can approximate.

### Cited Findings

**1. Singing Carrots (web + iOS/Android), active**

- Vocal Range Test finds your lowest and highest notes in about a minute. A Pitch Accuracy Test measures how well you hit and hold notes and whether you drift sharp or flat — [singingcarrots.com](https://singingcarrots.com/)
- AI Vocal Coach listens through the mic, works out your range and runs short adaptive sessions. The exercise view has a piano, a pitch trace and per-note results shown in a coach chat — [singingcarrots.com](https://singingcarrots.com/)
- Pitch Training game: target notes on a piano roll, your pitch drawn in real time, plus a leaderboard — [singingcarrots.com](https://singingcarrots.com/)
- Song Finder matches songs to your range, in the original key or transposed (the page gives two catalog sizes, 59,000 and 75,000+). The Songbook has lyrics, chords, karaoke and auto-linked videos — [singingcarrots.com](https://singingcarrots.com/)
- Menu also lists Sustain & Breath training, custom melodies from MIDI, a simple vocal pitch monitor and a Song Key Finder. A Stats Dashboard tracks range and pitch accuracy over weeks and months, plus practice time — [singingcarrots.com](https://singingcarrots.com/)
- Runs on the web in Chrome on desktop, tablet and phone. A laptop mic is enough. Headphones are recommended — [singingcarrots.com](https://singingcarrots.com/)
- Possibly beyond SDK: the song catalog with lyrics and karaoke and the song/key search (network, licensed content); leaderboard (network); an AI coach chat (network/LLM). Range test, pitch accuracy test, piano-roll pitch game, sustain timer, MIDI melodies and the stats dashboard all look feasible with the pitch stream, score, MIDI and JSON save.

**2. Smule (iOS/Android), active**

- Karaoke catalog of "10 million+" songs with scrolling lyrics and an on-screen pitch guide — [App Store](https://apps.apple.com/gb/app/id509993510)
- Solo, duet and group recordings. You can duet with pre-recorded artists or join another user's duet and sing only one part ("Moments") — [App Store](https://apps.apple.com/app/id509993510)
- Harmonies, layers, pitch shift to fit your range, and vocal effects (reverb, filters, "voice tune", voice-type shifting). Some AI tools are paywalled (VIP) — [App Store](https://apps.apple.com/ie/app/smule-sing-karaoke-music/id509993510)
- I could not confirm per-performance pitch scoring from the current listings.
- Possibly beyond SDK: nearly everything. Recording and mixing the user's voice, effects, licensed backing tracks with timed lyrics, and social duets all need recording, audio DSP and network. Only the "pitch guide over a backing track" part fits, and only if the user supplies the track and the tool hand-builds lyrics in HTML.

**3. Yousician (Singing), iOS/Android/desktop, active**

- Covers breath support, melody, harmony, intervals, scales, vocal range, tone and pitch control, ear training and solfège. Song key can be adjusted to your voice and range is calibrated — [yousician.com/voice](https://www.yousician.com/voice)
- A competitor (Singing Carrots) says Yousician gives binary note feedback (hit or missed) rather than a detailed pitch error, and has a licensed library of 10,000+ songs. The source has a commercial interest — [Singing Carrots blog](https://singingcarrots.com/blog/yousician-vs-singing-carrots/)
- Possibly beyond SDK: the licensed song library with synced backing tracks and lyrics (network, content). Note-hit scoring, range calibration and key transposition match the SDK's pitch scoring and transpose.

**4. Simply Sing (iOS/Android), active**

- Range test finds your voice type, then songs are transposed to fit. Lyrics scroll karaoke-style. Users are scored as a percentage on pitch and on timing — [American Songwriter review](https://americansongwriter.com/simply-sing-review/); [Gizmodo](https://gizmodo.com/download/simply-sing-my-singing-app)
- Free tier: range test, browsing and recommendations. Singing needs Premium. One App Store reviewer said the app misjudged their octave (treated them as a bass) — [App Store](https://apps.apple.com/us/app/id1592900217?l=en-us)
- Possibly beyond SDK: licensed backing tracks with timed lyrics (network/content). There is no lyrics component, so synced lyrics would have to be hand-built in HTML against the clock. Octave-error handling is a pitch-detection quality question for the SDK too.

**5. Erol Singer's Studio (iPhone/iPad/Mac/Vision Pro), active, v6.0**

- Progressive lesson levels, exercises adapted to your range, custom training programs and an exercise editor (you can edit built-in exercises after getting 3 stars on all programs) — [App Store](https://apps.apple.com/us/app/id502780186)
- Side-scrolling pitch line, pitch shown for the audio examples too, piano keyboard with your range highlighted, and lesson playback to review your pitch line. Microphone monitoring lets you hear yourself — [App Store](https://apps.apple.com/us/app/id502780186)
- "My Vocal Range" auto-detects range through guided prompts (the developer suggests repeating it every couple of weeks). Progress: 3 stars × 4 difficulty levels, trophies with an "energy" level that drains if you don't practise, badges, practice time, reminders and refresher hints — [App Store](https://apps.apple.com/us/app/id502780186)
- Needs iOS/iPadOS 17+ or macOS 14+. Apple only.
- Possibly beyond SDK: mic monitoring (hearing your own voice through headphones needs an audio passthrough the SDK doesn't expose); practice reminders (notifications). Replaying the pitch line from saved pitch events is feasible, but not replaying the audio.

**6. SWIFTSCALES Vocal Trainer (iPad/iOS), active**

- Simulates a vocal coach at the piano. Scale patterns move up or down through your range at any speed. Billed as the most extensive vocal-scale practice suite. Coaches use it to warm students up. Newest feature: sharing scales and routines via the cloud — [App Store](https://apps.apple.com/us/app/id1079277628?l=en-us)
- Free with ads, $1.99 PRO upgrade — [App Store](https://apps.apple.com/app/id1079277628)
- A roundup credits it with real-time feedback, scoring and recording, but the App Store text doesn't confirm that — [American Songwriter](https://americansongwriter.com/best-singing-apps/)
- Possibly beyond SDK: cloud sharing of routines (network). The core (piano accompaniment stepping through keys and a routine builder) fits the sampled instruments, clock and routine presets well.

**7. SingTrue (iOS, Musical U), appears dormant**

- More than 30 interactive pitch-matching and ear exercises (Do-Re-Mi, scale degrees, pentatonic solfa, "find your note"), using the mic for feedback. Exercise packs are paid — [App Store](https://apps.apple.com/app/id914239183); [Musical U](https://www.musical-u.com/Apps/SingTrue/)
- Last version note found: 1.2.2, 30 November 2016 — [App Store](https://apps.apple.com/us/app/id914239183)
- Possibly beyond SDK: nothing obvious. Pitch matching against a played reference is within SDK scope.

**8. Vanido (iOS/Android), DISCONTINUED around 2022**

- Daily sessions of exercises tailored to your range, with real-time pitch tracking. AlternativeTo lists it as discontinued since about 2022, with no official announcement — [AlternativeTo](https://alternativeto.net/software/vanido/about); [Common Sense Education](https://www.commonsense.org/education/reviews/vanido-your-personal-singing-coach)

**9. Vocal Pitch Monitor (Tadao Yamaoka, iPad) and look-alikes (OnPitch, "Vocal Pitch Monitor: Tuner")**

- Scrolling graph of real-time mic pitch (time on the x-axis, scale on the y-axis). Recording/playback (up to 5 minutes since v1.3.0), save/load, adjustable scale, per-note colors, tuner — [App Store](https://apps.apple.com/app/id842218231)
- OnPitch: pitch over time, and tapping a note shows its average pitch. A newer "Vocal Pitch Monitor: Tuner" app adds a pitch-history graph, Hz and cents, a range test and practice history — [OnPitch](https://apps.apple.com/app/id1212118228); [VPM: Tuner](https://apps.apple.com/app/id6767428503)
- Possibly beyond SDK: audio recording and playback in sync with the graph. The graph itself, per-note averages and range tests are feasible from pitch events.

**10. Sing&See (Mac/PC), status unclear**

- The vendor page confirms real-time visual displays of pitch, loudness and "timbre". A trial and purchase are still offered (2004–2026 copyright). I could not fetch the product-range page (404), so I couldn't confirm the spectrogram, vowel, keyboard/staff or recording features — [singandsee.com](https://www.singandsee.com/)
- Possibly beyond SDK: the timbre display (needs a spectrum). Pitch and loudness displays are feasible.

**11. VoceVista Video (Windows/macOS), active, voice-science tool**

- Real-time scrolling spectrogram (up to the display refresh rate, e.g. 120 Hz). Harmonic spectrum labelled H1–H16. Resonance and formant marking, and a Vowel Chart placing the first two resonances — [vocevista.com](https://www.vocevista.com/)
- Fundamental shown on a staff and a piano keyboard. Intonation, vibrato and melody tracking. Vibrato rate and extent graphed above the spectrogram. Per-note statistics pane with mean rate, extent, jitter and shimmer — [vocevista.com](https://www.vocevista.com/)
- Video synced to the audio, frame-by-frame review, filmstrip, and side-by-side comparison of two moments. The Pro edition has an FFT of over a million points (for gongs and bowls). EGG hardware sold separately. Three editions, 30-day trial — [vocevista.com](https://www.vocevista.com/)
- Possibly beyond SDK: spectrogram, harmonics, formants, vowel chart, jitter and shimmer (all need raw audio or a spectrum), video recording/sync, EGG hardware input. Vibrato rate and extent can be estimated from a 40 Hz pitch stream (vibrato is about 5–7 Hz), but resolution would be coarse.

**12. TonalEnergy Tuner & Metronome (iOS/Android/Windows/Mac), active**

- Tuner range C0–C8. Wind, string and voice modes. Sensitivity from wide to ultra-fine. Equal, just, other built-in or user-created temperaments. Selectable concert A. Transposition by pitch or by instrument. Solfège (fixed or movable do), Northern European, Indian and Japanese note names. String tuner page with plucked string sounds — [tonalenergy.com](https://www.tonalenergy.com/)
- Tone generator / drones: symphonic winds, guitar, organ, strings and saw/square/sine waves, played from a chromatic wheel or an 8-octave keyboard. Pitch Grid and AutoExercise Creator are iOS only — [tonalenergy.com](https://www.tonalenergy.com/)
- Analysis: Waveform/Pitch, Spectral Harmonic and Note Staff views. Measures tone quality, note shape and volume, and compares tuning at the note start with the body of the note. Phrases are auto-recorded for immediate review — [tonalenergy.com](https://www.tonalenergy.com/)
- Recording of audio (video on iOS) with trim, rename, export, folders, import, and tempo/pitch change on playback. Metronome with 32 sounds, click tracks with meter/tempo changes and accel/rit, drones or chords inside presets, random beat or bar silencing, voice count-ins. Education licensing. Apple Watch companion — [tonalenergy.com](https://www.tonalenergy.com/)
- Possibly beyond SDK: Spectral Harmonic view and "tone quality" (needs a spectrum); auto-recording phrases and video (needs recording); importing from music services (network). Probably within SDK if the tuner allows it: A4 change, user temperaments, transposing instruments and movable-do labels. Check whether the SDK tuner's A4 and temperament are configurable. Note-start vs body tuning, note shape and volume curves can be derived from pitch, level and onset events.

**13. Tunable (iOS/Android, AffinityBlue), active**

- Signature feature since 2013 is a "Sustained Pitch History" display showing how steadily a note is held over time. The tuner shows note, octave, ±cents and Hz with a large in-tune color cue — [App Store](https://apps.apple.com/gb/app/id608540795); [148Apps](https://www.148apps.com/app/608540795/)
- Chromatic tone generator with sustain and switchable temperaments (to compare them by ear), metronome, recorder. The listing claims breath support, dynamics and habit tracking but doesn't explain how — [App Store](https://apps.apple.com/app/id608540795); [PhoneArena](https://www.phonearena.com/news/Tunable-for-Android-is-a-musicians-one-stop-shop-tuner-metronome-and-chord-generator_id41673)
- Possibly beyond SDK: the recorder. The pitch-history display and temperament-comparison tones are feasible with pitch events plus synthesized drones (if drones can be detuned per temperament).

**14. Cleartune (iOS, Bitcount), active but reviews mixed**

- Selectable and user-defined temperaments and notations (including solfège), transposing-instrument support, automatic or manual A4 calibration in 0.1 Hz steps, claimed accuracy ±1 cent, pitch pipe with selectable waveform — [App Store](https://apps.apple.com/us/app/id286799607)
- Reviews mention trouble saving calibration and breakage after iOS updates. One reviewer says a later update removed features — [App Store](https://apps.apple.com/us/app/id286799607)
- Possibly beyond SDK: auto-calibrating A4 from a reference note is feasible only if the tuner accepts a custom A4. Otherwise nothing.

**15. Peterson iStroboSoft (iOS/Android), active**

- Strobe-style display. Accuracy 0.1 cent. A calibration mode can lock to an external reference — [Peterson support](https://www.petersontuners.com/support/iStroboSoft)
- "Sweeteners": 76 sets of cent offsets from equal temperament for specific instruments and tunings (in-app purchase) — [Peterson support](https://www.petersontuners.com/support/iStroboSoft); [product page](https://www.petersontuners.com/products/istrobosoft)
- Possibly beyond SDK: 0.1-cent precision and a true strobe (which needs phase information from raw audio; a 40 Hz cents stream can only imitate it). Sweeteners as offset tables are just data, so they're feasible if the tuner or scoring accepts per-note cent targets.

**16. Intonia (iOS/iPad/Mac, Jerry Agin), active, for string players**

- Records while showing pitch on a scrolling graph, so you can review a passage afterwards and see which notes were off. Reviewers note it shows vibrato and shifts. Just, Pythagorean or equal temperament. Also works as a tuner — [App Store](https://apps.apple.com/us/app/id1397570622)
- Free version: 1 minute of storage, A=440 equal temperament only. Pro: A4 from 400 to 499 Hz, other temperaments, saving and renaming audio, iCloud import/export. Users report the phone heats up during long recordings — [App Store](https://apps.apple.com/us/app/id1397570622)
- Possibly beyond SDK: synced audio recording and playback. The pitch-history graph with just/Pythagorean reference lines and vibrato/shift visibility is feasible from pitch events, as long as the tool can set its own A4 and temperament math (the tool can compute cents from hz itself).

**17. Tonestro (iOS/Android), active, wind/brass/string course app**

- 13 instruments (piano, violin, sax, cello, guitar, trumpet, flute, clarinet, trombone, recorder, horn, euphonium, tuba). Listens through the device mic and checks notes and rhythm (green/red). Play-along with a band at slower tempos. Teacher-made courses, weekly challenge, tuner, fingering charts. Needs an internet connection. Piano and guitar are iOS only — [tonestro.com](https://www.tonestro.com/)
- Possibly beyond SDK: streamed band backing tracks and the course catalog (network). Fingering charts, note/rhythm scoring and the tuner are within scope.

**18. Trala (iOS/Android), active, violin**

- Lessons from named violinists, "real-time feedback", built-in tuner, progress tracking. More than 400k students. The current homepage does not describe how the feedback works or whether human teachers review videos — [trala.com](https://www.trala.com/)
- Possibly beyond SDK: if it relies on video lessons or teacher review of uploaded videos (not confirmed here), that needs network and recording.

**19. Wind long-tone and breath trainers: FirstChair, Breath Master, FairHammer**

- FirstChair: Band Tuner & Coach (iOS) supports flute, Bb clarinet, alto sax, Bb trumpet and trombone. It scores long-tone stability from pitch variance and amplitude variance, and its practice timer runs only while you're playing. $6.99/month or $39.99/year — [App Store](https://apps.apple.com/app/id6776092427)
- Breath Master (iOS, $0.99): hold a single note for as long as possible. Pitch and volume steer a crosshair on a target, and staying centred raises the score — [App Store](https://apps.apple.com/us/app/id895795145)
- FairHammer (iPad, free): works with GroovTube breathing hardware that outputs MIDI from airflow. Shows breath strength, speed and duration on a thermometer graphic, with session history — [App Store](https://apps.apple.com/eg/app/fairhammer/id783673958)
- A 2019 study describes a long-tone support system ("Pik-kun") giving beginners feedback on pitch and "tone shape" (abstract only) — [LearnTechLib](https://learntechlib.org/d/210126)
- Possibly beyond SDK: almost none. Long-tone stability (pitch stddev in cents plus level stddev), sustain timers, play-only timers and the crosshair game all fit pitch, level and clock. FairHammer-style airflow input would work through the SDK's MIDI input if the device sends MIDI. Real airflow measurement needs hardware.

### Inferences

- The most common singing feature across the field (range test, live pitch trace over target notes on a piano roll, per-note accuracy, sharp/flat drift, sustain/breath timer, transpose-to-range, progress stats) is buildable with the SDK's pitch stream, sampled instruments, score, JSON save and session results.
- The recurring gap is **recording a take and replaying its audio in sync with the pitch trace**. Intonia, Vocal Pitch Monitor, TonalEnergy, Erol (pitch-line review only) and VoceVista all do this. The SDK can replay the trace but not the sound.
- The second gap is **timbre and spectrum** (TonalEnergy Spectral Harmonic and tone quality, VoceVista formants/vowels/jitter/shimmer, Sing&See timbre). It can't be done without a spectrum or raw audio.
- The third gap is **content and network**: licensed songs with synced lyrics (Smule, Yousician, Simply Sing, Singing Carrots), leaderboards, cloud routine sharing, AI coach chat.
- Tuner parity questions to check in the SDK: configurable A4 (Cleartune 0.1 Hz steps, Intonia 400–499 Hz), user-defined temperaments and sweetener offset tables, transposing-instrument display, movable-do and other note-name systems, and pitch-history ("sustain") view. Many of these can be done in the tool itself from raw hz if the tuner component is fixed.
- Precision: specialist tuners claim ±1 cent (Cleartune) down to 0.1 cent (Peterson). A browser pitch stream at about 40 Hz is probably fine for the ±1–5 cent singing and wind use cases, but can't credibly offer strobe-grade 0.1 cent or fine vibrato statistics.
- Mic monitoring (Erol) and voice effects (Smule) need audio output of the mic signal, which the SDK doesn't provide.

### Gaps

- Sing&See's current product range and features (spectrogram, vowel display, recording) could not be verified; its product pages returned 404.
- No current, first-party description was found of Yousician Singing's lyrics display or scoring granularity, or of how Trala's feedback works.
- SWIFTSCALES real-time pitch scoring is only claimed by a third-party roundup.
- Smule per-performance pitch scoring was not confirmed.
- Not covered due to time: Sing Sharp, Voice Tutor, Violy, SingStar-style console games, TonalEnergy's exact A4 range and the internals of its "tone quality" metric.

## What each tool measures from the microphone, and how precisely

### Takeaway

Nearly all of these tools measure only fundamental pitch (as cents deviation or a note-hit), sometimes with loudness. Only the specialist tools measure spectral content (harmonics, formants, timbre) or vibrato and jitter statistics. Published precision figures are rare: ±1 cent (Cleartune) and 0.1 cent (Peterson). Consumer singing apps publish none.

### Cited Findings

- Cleartune claims accuracy of ±0.01 semitone (±1 cent) and calibrates A4 in 0.1 Hz steps — [App Store](https://apps.apple.com/us/app/id286799607)
- Peterson iStroboSoft claims accuracy of 0.1 cent, and calibration can lock it to an external reference — [Peterson support](https://www.petersontuners.com/support/iStroboSoft)
- TonalEnergy measures pitch, volume, "note shape", tone quality (Spectral Harmonic view) and start-of-note vs body tuning, over C0–C8 — [tonalenergy.com](https://www.tonalenergy.com/)
- VoceVista measures the fundamental, harmonics H1–H16, formants/resonances (F1/F2 vowel chart), vibrato rate and extent, jitter and shimmer. Pro offers an FFT of over a million points — [vocevista.com](https://www.vocevista.com/)
- FirstChair scores long-tone stability from pitch variance plus amplitude variance and detects when you're playing (for the timer) — [App Store](https://apps.apple.com/app/id6776092427)
- Breath Master uses pitch and volume as two axes of a target — [App Store](https://apps.apple.com/us/app/id895795145)
- Singing Carrots measures range extremes, hit-and-hold accuracy and sharp/flat drift — [singingcarrots.com](https://singingcarrots.com/)
- Simply Sing scores pitch and timing as percentages. One user reports octave misclassification — [American Songwriter](https://americansongwriter.com/simply-sing-review/); [App Store](https://apps.apple.com/us/app/id1592900217?l=en-us)
- Tonestro checks "notes and rhythm" with binary green/red feedback — [tonestro.com](https://www.tonestro.com/)
- Intonia shows pitch, vibrato and shifts against just/Pythagorean/equal references — [App Store](https://apps.apple.com/us/app/id1397570622)

### Inferences

- The SDK's {hz, cents, clarity} plus level and onset covers what consumer singing and wind apps measure: pitch, a level-based dynamics proxy, onset-based timing, sustain duration, and stability as variance.
- "Tone quality", timbre, formants/vowels, jitter/shimmer and harmonic balance are the measurements the SDK can't reproduce.
- Vibrato rate and extent can be estimated from about 40 pitch frames per second (Nyquist about 20 Hz, vibrato about 5–7 Hz), but the precision of per-cycle extent is uncertain. This is an inference, not a tested claim.

### Gaps

- None of the consumer singing apps (Singing Carrots, Yousician, Simply Sing, Erol) publish pitch-detection precision or latency.
- TonalEnergy doesn't publish how "tone quality" is computed.

## Features needing raw audio, recording, spectral analysis, network or native APIs

### Takeaway

Recording (with synced playback of the take), spectral/timbre analysis, mic monitoring and effects, and network-backed content (song catalogs, lyrics, social duets, leaderboards, cloud sharing) are the clear capabilities that the SDK's sandbox lacks. Several leading tools are also native-only (Apple-only for Erol and Intonia; desktop-only for VoceVista and Sing&See).

### Cited Findings

- **Recording and replaying takes:** Intonia (records, with 1 minute free storage; Pro saves audio and uses iCloud) — [App Store](https://apps.apple.com/us/app/id1397570622); Vocal Pitch Monitor (records up to 5 minutes) — [App Store](https://apps.apple.com/app/id842218231); TonalEnergy (auto-recorded phrases, audio/video recording, tempo/pitch change on playback) — [tonalenergy.com](https://www.tonalenergy.com/); Smule (solo/duet/group recordings) — [App Store](https://apps.apple.com/app/id509993510); Tunable (recorder) — [App Store](https://apps.apple.com/app/id608540795)
- **Spectral analysis:** VoceVista (spectrogram, harmonic spectrum, formants, vowel chart, million-point FFT) — [vocevista.com](https://www.vocevista.com/); TonalEnergy (Spectral Harmonic view) — [tonalenergy.com](https://www.tonalenergy.com/); Sing&See (timbre display) — [singandsee.com](https://www.singandsee.com/)
- **Video:** VoceVista Video (synced video, frame-by-frame) — [vocevista.com](https://www.vocevista.com/); TonalEnergy (video recording, iOS only) — [tonalenergy.com](https://www.tonalenergy.com/)
- **Audio passthrough and effects:** Erol (microphone monitoring) — [App Store](https://apps.apple.com/us/app/id502780186); Smule (reverb, voice tune, pitch shifting of your own voice) — [App Store](https://apps.apple.com/ie/app/smule-sing-karaoke-music/id509993510)
- **Network:** Tonestro requires an internet connection — [tonestro.com](https://www.tonestro.com/); SWIFTSCALES cloud sharing of routines — [App Store](https://apps.apple.com/us/app/id1079277628?l=en-us); Singing Carrots leaderboard, song catalog and AI coach — [singingcarrots.com](https://singingcarrots.com/); Smule catalog and social duets — [App Store](https://apps.apple.com/gb/app/id509993510)
- **Hardware and native:** VoceVista EGG hardware — [vocevista.com](https://www.vocevista.com/); FairHammer with GroovTube airflow MIDI hardware — [App Store](https://apps.apple.com/eg/app/fairhammer/id783673958); TonalEnergy Apple Watch companion — [tonalenergy.com](https://www.tonalenergy.com/); Erol requires iOS 17 / macOS 14 — [App Store](https://apps.apple.com/us/app/id502780186)

### Inferences

- The highest-value missing capability for this category is a **"record take + replay audio with pitch overlay"** primitive, which a large share of intonation and singing tools rely on. A user-file player exists in the SDK, but there's no way to capture the mic.
- A **spectrum or timbre feature stream** (for example harmonic amplitudes or spectral centroid at a low rate) would open up tone-quality and vowel tools without exposing raw audio.
- **Tuner configurability** (A4, temperament or cent-offset table, transposition, note-name system) is a cheaper gap to close and matters for TonalEnergy-, Cleartune-, Intonia- and Peterson-style tools. Whether the current SDK tuner is fixed at A440 should be checked in the code.
- **Synced lyrics** for karaoke-style singing could be a small SDK component (timed text driven by the clock or media player). The lyrics content itself remains a licensing issue.
- FairHammer shows that breath-hardware input can come through MIDI, which the SDK already supports.

### Gaps

- No source documented whether any singing web app (Singing Carrots web) records audio in the browser. Its platform note mentions only Chrome and a mic.
- Latency requirements for mic monitoring were not researched.
