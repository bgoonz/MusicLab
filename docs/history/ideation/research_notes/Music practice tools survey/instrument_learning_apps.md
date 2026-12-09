# Instrument-learning and interactive lesson apps (survey, December 2026)

Scope: 18 tools. Yousician, Simply Piano, Simply Guitar, Piano Maestro, Flowkey, Playground Sessions, Skoove,
Piano Marvel, Melodics, Synthesia, Pianote, Rocksmith+, Fender Play, JustinGuitar (with One Minute Changes),
Trala, Tonestro, Songsterr and Guitar Pro 8. Most sources are vendor pages, app-store listings and reviews.
Help-centre pages often blocked automated fetching (Yousician scoring returned 403, Melodics scoring returned 404
after a redirect), so some details below come from search summaries of those pages. They are marked where it matters.

"Possibly beyond SDK" lines are my inferences against the SDK description I was given: sandboxed single-HTML
tools, no network, monophonic mic pitch, onset and level only, MIDI note events, no tab rendering, no camera,
no polyphonic detection.

## 1. Distinctive practice features per tool (what the musician does, what the app hears, how lessons work)

### Takeaway

Nearly every app runs the same core loop: a scrolling notation, tab or falling-note view, live input judged
against the chart, a slow-down/loop "practice" mode separate from a scored "play" mode, and a curriculum path
gated by stars or levels. What sets them apart is the input (polyphonic mic vs MIDI only), the content
(licensed songs, video lessons), and a few signature modes: wait mode, hand separation, sight-reading tests,
and speed training.

### Cited Findings

**Yousician (guitar, bass, piano, ukulele, singing)**

- Listens through the device microphone and gives real-time feedback on notes, chords and timing. Works with acoustic and electric guitars. — [Internet Matters](https://www.internetmatters.org/advice/apps-and-platforms/skills-building/yousician); [Yousician singing page](https://yousician.com/lp/singing)
- Separate Practice and Play modes for each instrument. In Practice mode you loop any section by dragging sliders, slow the tempo (piano tempo changes in 5% steps, per a search summary of the help page), and the song restarts automatically at the end. — [Yousician support: Practice vs Play (guitar)](https://support.yousician.com/hc/en-us/articles/201558362-Practice-vs-Play-mode-Guitar-); [Practice and Play modes in piano](https://support.yousician.com/hc/en-us/articles/204796991-Practice-and-Play-modes-in-piano)
- Play mode drives progress on the learning path. Songs earn stars and points, from one silver star to three gold stars per song part, and there are leaderboards. Yousician advises coming back later to earn missing stars. — [Yousician support: Song scoring and leaderboards](https://support.yousician.com/hc/en-us/articles/208014795-Song-scoring-and-leaderboards) (search summary; direct fetch returned 403); [Best way to practice guitar](https://support.yousician.com/hc/en-us/articles/206912609-The-best-way-to-practice-guitar)
- Reviewers report recognition problems on some devices and microphones. — [American Songwriter review](https://americansongwriter.com/yousician-review/); [Happy New Guitar Day](https://www.happynewguitarday.com/can-you-learn-guitar-with-yousician/)
- A blog says the free tier gives graded feedback for only one lesson a day. Unverified third-party claim. — [Happy New Guitar Day](https://www.happynewguitarday.com/can-you-learn-guitar-with-yousician/)
- Possibly beyond SDK (inference): judging chords and strums from the mic needs polyphonic detection; scrolling guitar and bass tab with fret numbers on string lanes needs tab rendering; leaderboards need network; a licensed song catalogue needs network and content licensing; singing lessons would fit the monophonic mic.

**Simply Piano (Simply, formerly JoyTunes)**

- Hears your playing through the microphone (acoustic or digital piano) or over MIDI. The developer recommends headphones so the mic doesn't hear the app's backing track, and MIDI for better recognition. — [Simply help: improve note recognition](https://piano-help.hellosimply.com/en/articles/6210608-ways-to-improve-note-recognition-in-simply-piano-for-ios-keyboard-electronic-piano); [Simply help: microphone access](https://piano-help.hellosimply.com/en/articles/12647864-enable-microphone-access-for-simply-piano)
- Wait mode pauses the music until you play the correct note. Mic input can miss fast passages. (Source is sponsored content.) — [Stuff.tv (sponsored)](https://www.stuff.tv/sponsored/best-piano-learning-apps-2026-how-to-pick-up-the-piano-in-no-time-at-all/)
- One reviewer found note recognition "very inconsistent" and recommends MIDI. A 2026 roundup says the mic mode is labelled beta and struggles with chords, fast passages and noisy rooms. — [Pianist's Compass](https://pianistscompass.com/?p=9588); [AI Tools Bakery](https://aitoolsbakery.com/blog/best-ai-piano-apps/)
- Possibly beyond SDK (inference): polyphonic mic recognition of chords (MIDI already covers this in the SDK); licensed pop-song catalogue.

**Simply Guitar (Simply)**

- Listens to your playing and corrects you, but reviewers say its chord detection is unreliable: it rejects correct chords and accepts wrong ones, especially on electric guitar. — [Simply Guitar App Store listing](https://apps.apple.com/us/app/id1476695335); [JustUseApp reviews](https://justuseapp.com/en/app/1476695335/simply-guitar-by-joytunes/reviews)
- Possibly beyond SDK (inference): strummed-chord recognition from the mic needs polyphonic detection; tab and chord-diagram display (the SDK fretboard can show chord shapes, but there is no tab).

**Piano Maestro (Simply/JoyTunes): teacher- and child-oriented, still live**

- No end-of-life notice found. The App Store listing announces a new version. Simply (formerly JoyTunes) is the developer. — [App Store](https://apps.apple.com/app/id604699751); [Wikiwand: JoyTunes](https://www.wikiwand.com/en/JoyTunes)
- Since version 4.0, a membership is required for licensed songs and method books. The developer had earlier made the app free for teachers. — [Piano Maestro FAQ](https://welcome.hellosimply.com/faq); [Simply blog: Why Piano Maestro is now free](https://old.hellosimply.com/blog/?p=234)
- Possibly beyond SDK (inference): teacher accounts and assignment syncing need network; licensed method-book content.

**Flowkey (piano)**

- Wait mode "listens to your playing and waits for you to hit the right notes", through the mic or MIDI. Users say it sometimes misses correct notes. — [Flowkey App Store](https://apps.apple.com/app/flowkey/id1020357408); [MusicRadar review](https://www.musicradar.com/reviews/flowkey-review)
- Loop a chosen section. Turn off the left or right hand with one click to practise hands separately. — [MusicRadar review](https://www.musicradar.com/reviews/flowkey-review); [Flowkey App Store](https://apps.apple.com/gb/app/id1020357408)
- Video of a pianist's hands on the keyboard, synced with sheet music on the same screen. A portrait full-sheet view on tablets. — [Flowkey App Store](https://apps.apple.com/app/id1020357408)
- On Yamaha Clavinova, the key-guide lights stop advancing when you miss a note, and missed notes blink. — [Yamaha Hub](https://hub.yamaha.com/flowkey-and-the-yamaha-clavinova)
- Possibly beyond SDK (inference): a filmed performance synced to the notation (the SDK can play the user's own video file, but has no hosted lesson video and no video-to-score sync); controlling a vendor's keyboard lights (MIDI out / SysEx) is not in the SDK's MIDI input events.

**Playground Sessions (piano, MIDI only)**

- No audio note recognition. MIDI keyboards only; the developer says this is for accuracy. — [Pianist's Compass](https://pianistscompass.com/?p=8094); [Dan Hon Substack](https://danhon.substack.com/p/playground-sessions-review)
- Interactive sheet music with falling-note animations. Bootcamp curriculum with Rookie, Intermediate and Advanced levels. Tracks practice time, total points and accuracy. — [MusicRadar review](https://www.musicradar.com/reviews/playground-sessions-review)
- Strict timing: users report yellow notes that count against you for being "a fraction off time". Errors can also come from note length, not only pitch. — [Trustpilot](https://ca.trustpilot.com/review/playgroundsessions.com?page=4)
- Possibly beyond SDK (inference): very little. MIDI input, timing and duration scoring, notation and colouring notes by result already map onto the SDK. Gaps are the falling-note "piano roll" view (if no such SDK component exists) and the licensed song library and video lessons.

**Skoove (piano; now owns Trala)**

- "Uses AI to listen to your playing, giving real-time feedback". Tempo and loop tools, instructional videos. — [Skoove App Store](https://apps.apple.com/us/app/-/id1160668178)
- A 2026 review says it listens and adapts lessons in real time. Low-quality aggregator source. — [WifiTalents](https://wifitalents.com/best/piano-practice-software/)
- Possibly beyond SDK (inference): mic recognition of piano chords needs polyphonic detection; hosted video lessons.

**Piano Marvel (piano, MIDI-focused)**

- SASR (Standard Assessment of Sight Reading): thousands of excerpts in 90 levels, chosen to match your level. You can start at beginner, intermediate or advanced. Each run gives a score and a progress chart, and takes about 10–15 minutes. Free with an account. — [Piano Marvel SASR](https://pianomarvel.com/feature/sasr); [Piano Marvel sight-reading](https://pianomarvel.com/sight-reading)
- "Sight-Reading Samurai" trainer. Method and Technique lesson tracks (gamified note reading, styles, playing by ear). — [Piano Marvel sight-reading](https://pianomarvel.com/sight-reading); [Top Ten Reviews](https://www.toptenreviews.com/piano-marvel-review)
- Library of 30,000+ songs over 18 levels and about 1,200 guided lessons, with video lessons under each song title in the music view. Teacher and school editions. — [Piano Marvel App Store](https://apps.apple.com/us/app/piano-marvel-lessons-music/id1016751878); [Piano Marvel schools](https://pianomarvel.com/schools)
- Possibly beyond SDK (inference): an adaptive placement test is buildable with seeded random excerpts and scoring, but needs a large leveled excerpt bank (generated or bundled within the size limit); a long-term chart across sessions fits under the 100 KB save cap only as a summary; teacher dashboards need network.

**Melodics (MIDI keys, pad controllers, e-drums)**

- Lessons for MIDI keyboards, pad controllers and electronic drums, with instant feedback on timing and accuracy. Progress tracking, streaks, trophies and achievements. Plug-and-play with Roland, Arturia and Alesis devices. — [Melodics App Store](https://apps.apple.com/app/melodics/id1474895145); [Melodics lessons](https://melodics.com/lessons)
- Lessons are graded (the easiest start at grade 1), and you level up by passing them (per a search summary of the support page; the fetch failed). Melodics says its scoring "can be pretty harsh" and suggests reviewing your recorded performances to see what to work on. — [Melodics practice](https://melodics.com/practice); [Melodics support: scoring](https://www.melodics.com/support-articles/support-scoring)
- An independent drum review says you can play most of a lesson well and still fail, because small errors are penalised heavily. — [Drumming Review](https://drummingreview.com/?p=6597)
- Free tier of 20 drum lessons according to the App Store; the website mentions 60. The terms conflict. — [App Store](https://apps.apple.com/app/id1474895145); [melodics.com/getstarted](https://melodics.com/getstarted)
- Possibly beyond SDK (inference): mostly within the SDK (MIDI notes, drum kit, step pads, timing scoring). Missing pieces: MIDI velocity and dynamics (check whether the SDK's MIDI events carry velocity), device auto-mapping for controllers and drum kits, and playback of a recorded performance (the SDK exposes no raw audio, but a replay from MIDI events would be possible).

**Synthesia (piano, desktop and mobile, one-time unlock)**

- Falling notes over a keyboard. Plays any MIDI file, and MusicXML too (Wikipedia). One unlock covers all 150 included songs and "any other MIDI song". — [synthesiagame.com](https://synthesiagame.com/); [Synthesia App Store](https://apps.apple.com/us/app/synthesia/id579518445); [Wikipedia](<https://wikipedia.com/wiki/Synthesia_(video_game)>)
- In melody practice it waits for the correct note. It scores how many correct notes you pressed and whether you held them for the right duration. — [Yamaha Hub](https://hub.yamaha.com/?p=44644)
- Finger numbers on the notes (thumb = 1, pinky = 5). The metadata format encodes the hand as well as the finger. The paid Learning Pack adds notation view and practice features. — [Synthesia guide](https://www.synthesiagame.com/support/guide/firstSong); [Finger Hints wiki](https://github.com/Synthesia-LLC/metadata-editor/wiki/Finger%20Hints)
- Possibly beyond SDK (inference): importing a whole multi-track MIDI file (the SDK imports one MusicXML part); a falling-note view; finger-number overlays on notes (unclear whether the SDK's ABC/score supports fingering annotations).

**Pianote (piano, video-first, by Musora)**

- Built around video lessons with a 10-level curriculum, song tutorials, play-along arrangements and a sight-reading assessment. — [Pianist Magazine](https://www.pianistmagazine.com/blogs/10-top-apps-to-help-improve-your-piano-playing/); [American Songwriter](https://americansongwriter.com/best-piano-learning-apps/)
- ROLI says it lacks the interactive play-along songs that competitors have. This conflicts with the Pianist Magazine piece. — [ROLI blog](https://roli.com/blog/what-is-the-best-piano-learning-app)
- Possibly beyond SDK (inference): hosted video lessons and a coaching community (network).

**Rocksmith+ (Ubisoft; guitar, bass, piano)**

- Piano can use the phone or tablet's built-in mic to hear an acoustic piano or a digital piano's speakers. Mic detection works best in a 49-key range (C3–C7). Choose the "piano" tone on a digital instrument. — [Ubisoft store](https://store.ubisoft.com/ca/rocksmith-plus)
- Piano views: 3D falling notes or sheet music. One subscription covers guitar, bass and piano. — [Engadget](https://www.engadget.com/ubisofts-rocksmith-guitar-learning-app-now-teaches-piano-184530282.html?src=rss); [Ubisoft](https://www.ubisoft.com/en-us/game/rocksmith-plus)
- Runs on PC, PlayStation and mobile, and adds new licensed arrangements over time (2026 piano arrangements listed). — [Ubisoft store](https://store.ubisoft.com/eu/rocksmith-plus?lang=en-DK); [SI Videogames](https://videogames.si.com/news/rocksmith-piano-songs-billy-joel-coldplay)
- A January 2026 PlayStation Store review complains of "unplayable latency". A single review. — [PlayStation Store](https://store.playstation.com/concept/234784)
- Reviews: [Guitar World](https://guitarworld.com/reviews/ubisoft-rocksmith-review), [MusicRadar](https://www.musicradar.com/reviews/ubisoft-rocksmith-review)
- Possibly beyond SDK (inference): polyphonic detection of guitar and piano; a 3D note highway and scrolling tab; a licensed catalogue with network streaming; latency compensation for a separate device's mic (not researched).

**Fender Play (guitar, bass, ukulele)**

- Step-by-step video lessons (a 2025 review says multi-angle). Scrolling tab, chord charts, chord drills, backing and isolated tracks, looping and metronome. — [Fender Play App Store](https://apps.apple.com/app/id1226057939); [Guitar World review](https://guitarworld.com/reviews/fender-play-review)
- "Practice Mode and Feedback Mode allow you to play along with backing tracks and even get real-time feedback". I found no description of how notes are detected. — [Fender Play subscription](https://fender.com/products/fender-play-subscription)
- The tuner is a separate app, Fender Tune. A Samsung TV app was announced for the first half of 2026; I found no confirmation that it launched. A separate 2026 "Fender Songs" app works with Apple Music. — [Freedom251](https://freedom251.com/apps/fender-play/); [Guitar.com](https://guitar.com/news/music-news/fender-play-samsung-tv/); [Fender newsroom](https://www.fender.com/newsroom/271233-fender-launches-new-app-fender-songs-offers-immersive-playing-experience-with-apple-music/)
- Possibly beyond SDK (inference): scrolling tab; isolated stems of licensed recordings; feedback mode probably needs polyphonic guitar detection (unconfirmed).

**JustinGuitar app and One Minute Changes**

- The main app has a one-minute chord-change exercise. A separate free app, One Minute Changes, counts how many changes you make in a minute, for the Beginner's Course. — [JustinGuitar App Store](https://apps.apple.com/us/app/id1176125504); [One Minute Changes App Store](https://apps.apple.com/app/id778908544)
- 2026 forum threads report that chord changes aren't registered or counted. One reviewer used it only as a timer. Whether counting is automatic (audio) or manual is unclear from sources. — [JustinGuitar Community](https://community.justinguitar.com/t/chord-changes-are-not-being-recognized-or-counted/409513)
- Possibly beyond SDK (inference): automatic counting of chord changes would need polyphonic detection or a strum-onset heuristic. A manual-tap counter plus timer fits the SDK today, and the onset events could count strums.

**Trala (violin; acquired by Learnfield/Skoove)**

- "Analyzes the sound of your violin and gives you instant feedback on pitch and rhythm". A built-in high-precision tuner that also teaches tuning by ear. Tells you to play a note higher or lower. — [Trala App Store](https://apps.apple.com/us/app/-/id1143205265); [Violin Lounge review](https://violinlounge.com/?p=4200)
- Acquired by Learnfield GmbH (Skoove's developer). — [Trala App Store](https://apps.apple.com/app/id1143205265)
- Research context: real-time intonation feedback helped some beginners and distracted others. — [Pardue & McPherson 2019, Frontiers in Psychology](https://doi.org/10.3389/fpsyg.2019.00627)
- Possibly beyond SDK (inference): mostly within the SDK (monophonic pitch, cents deviation, tuner, rhythm scoring). Missing: video lessons, and double stops (two notes at once, which needs polyphony).

**Tonestro (brass, woodwinds, recorder)**

- Digital sheet music with immediate feedback on pitch and rhythm and a focus on motivation. Separate apps for recorder, saxophone, trombone and others. — [Tonestro App Store](https://apps.apple.com/us/app/tonestro-learn-to-play-music/id1365630760); [Learn Saxophone](https://apps.apple.com/us/app/id1447013289?l=en-us); [Product Hunt](https://www.producthunt.com/products/tonestro)
- A Preply blog says it is web-only, which the store listings contradict. — [Preply](https://preply.com/en/blog/best-violin-learning-apps/)
- Possibly beyond SDK (inference): almost all buildable (monophonic instruments suit monophonic pitch). Gaps: transposing-instrument display (written vs sounding pitch, which theory can handle), fingering charts per instrument (no wind fingering component), and breath and tone-quality feedback (no raw audio or spectrum).

**Songsterr (tab player, web and app)**

- Interactive tab with multi-track playback. Speed changes without changing pitch, loops selected measures, mutes or solos tracks. Some features are Plus-only. — [Songsterr Plus](https://songsterr.com/plus); [Songsterr app page](https://songsterr.com/a/wa/app)
- I found no evidence of a progressive speed trainer. — (absence noted from the same pages)
- Possibly beyond SDK (inference): tab rendering; a large crowd-sourced, licensed tab catalogue (network). Speed, loop and mute/solo already exist in the SDK.

**Guitar Pro 8 (desktop and mobile notation/tab editor)**

- Progressive Speed raises playback speed on each repetition. — [Guitar Pro docs: playback speed](https://www.guitar-pro.com/docs/gp8/audio/playback/speed)
- New in version 8: audio import inside a project for transcribing, a focus/unfocus track dial, a visual metronome, a pedalboard of effects, and live guitar input through an audio interface. — [Guitar Pro 8 what's new](https://www.guitar-pro.com/docs/gp8/basics/intro/whats-new); [Guitar World](https://guitarworld.com/news/guitar-pro-8)
- Possibly beyond SDK (inference): full tab and score editing; multi-track .gp file import; amp and effects simulation on live input (no raw audio).

### Inferences

- Wait mode appears in Simply Piano, Flowkey and Synthesia (and in Piano Marvel and Yousician from my background knowledge, unverified). It is the most widely shared signature mechanic. With MIDI or monophonic mic input it is a scheduler pause, not a detection problem, so it looks buildable in the SDK if tools can pause the clock and wait for a note event.
- Hand separation (Flowkey) and finger numbers (Synthesia) are display and data features. They need notation that carries hand and fingering metadata, not new sensing.
- Two features recur and are absent from the SDK: polyphonic mic detection (Yousician, Simply Piano and Guitar, Skoove, Rocksmith+, Fender Play) and tab rendering (Yousician, Rocksmith+, Fender Play, Songsterr, Guitar Pro).

### Gaps

- Not covered: Guitar Tricks, Ultimate Guitar Pro (tab playback), Chordana Play (Casio), Music Tutor, Sing Sharp. I ran out of search budget; one search on UG and Chordana returned only Guitar Pro results.
- No primary source on Yousician's exact timing windows or how polyphonic detection works; the help-centre fetch was blocked (403).
- Unconfirmed: Melodics' exact grade thresholds and timing windows (support page moved, fetch 404); whether Yousician and Piano Marvel have a "wait" mode; how Fender Play's feedback mode detects notes.

## 2. How performance is judged and what score or feedback is shown

### Takeaway

Judging is per-note hit or miss against a chart, with a timing window and sometimes a duration check. It
rolls up into points or percentages, then stars or grades that gate the curriculum. Users' most common
complaints are scoring that is too strict (Melodics, Playground Sessions) or mic recognition that is
unreliable (Simply Piano and Guitar, Flowkey, Yousician).

### Cited Findings

- Yousician: points plus one silver to three gold stars per song part; leaderboards; stars only in Play mode. — [Yousician support](https://support.yousician.com/hc/en-us/articles/208014795-Song-scoring-and-leaderboards) (search summary)
- Synthesia: correct notes plus whether the duration matched. — [Yamaha Hub](https://hub.yamaha.com/?p=44644)
- Playground Sessions: note colouring (yellow for off-time), points and accuracy, practice time; note length affects the result. — [Trustpilot](https://ca.trustpilot.com/review/playgroundsessions.com?page=4); [MusicRadar](https://www.musicradar.com/reviews/playground-sessions-review)
- Melodics: graded lessons, level-ups, streaks, trophies; harsh scoring; recordings of past performances to review. — [Melodics practice](https://melodics.com/practice); [Drumming Review](https://drummingreview.com/?p=6597)
- Piano Marvel SASR: a single sight-reading score with a progress chart over time. — [Piano Marvel SASR](https://pianomarvel.com/feature/sasr)
- Trala: directional intonation cues (higher or lower), plus rhythm feedback. — [Violin Lounge](https://violinlounge.com/?p=4200)
- Flowkey on Clavinova: the guide stops at a miss, and missed notes blink on the keyboard lights. — [Yamaha Hub](https://hub.yamaha.com/flowkey-and-the-yamaha-clavinova)

### Inferences

- The SDK's timing and pitch scoring, score colouring by result, session results and missed-item review already cover most of this. What is missing: three-star gating of a curriculum path across many tools, cross-tool XP and streaks, and leaderboards (network).
- Replaying the user's own take (Melodics) is a feedback type the SDK seems to lack. A replay from MIDI or onset events could stand in for it.

### Gaps

- No vendor publishes its numeric timing windows (milliseconds) in sources I could reach.

## 3. Network, licensed content, accounts, native audio APIs and cameras

### Takeaway

Every commercial app needs an account and network for its catalogue, subscription and progress sync, and
most rely on licensed songs. None of the 18 uses a camera for posture feedback in the sources I found. The
hardware dependencies are polyphonic mic DSP and MIDI, plus vendor keyboard integration (Clavinova lights).

### Cited Findings

- Licensed catalogues behind membership: Piano Maestro (since 4.0), Rocksmith+ (new arrangements added over time), Melodics (subscription for 500+ drum lessons), Fender Songs with Apple Music. — [Piano Maestro FAQ](https://welcome.hellosimply.com/faq); [SI Videogames](https://videogames.si.com/features/rocksmith-new-songs-piano-anniversary); [Melodics App Store](https://apps.apple.com/app/id1474895145); [Fender newsroom](https://www.fender.com/newsroom/271233-fender-launches-new-app-fender-songs-offers-immersive-playing-experience-with-apple-music/)
- MIDI only by design: Playground Sessions. — [Pianist's Compass](https://pianistscompass.com/?p=8094)
- Mic with range limits: Rocksmith+ piano (best in C3–C7). — [Ubisoft store](https://store.ubisoft.com/ca/rocksmith-plus)
- Console and PC platforms: Rocksmith+ on PlayStation and PC. — [Ubisoft store](https://store.ubisoft.com/eu/rocksmith-plus?lang=en-SK)
- Offline-friendly exception: Synthesia plays local MIDI files with a one-time unlock. — [Synthesia App Store](https://apps.apple.com/us/app/synthesia/id579518445)
- Vendor keyboard integration: Flowkey and Yamaha Clavinova key lights. — [Yamaha Hub](https://hub.yamaha.com/flowkey-and-the-yamaha-clavinova)
- Live audio-interface input with amp and effects: Guitar Pro 8. — [Guitar Pro 8 what's new](https://www.guitar-pro.com/docs/gp8/basics/intro/whats-new)
- No source mentioned camera input for Flowkey. — [search summary of Flowkey sources](https://www.musicradar.com/reviews/flowkey-review)

### Inferences

- The gaps against the SDK, ranked by how many apps need them: (1) polyphonic mic detection, about 6 apps; (2) tab rendering, about 5; (3) hosted video lessons synced to notation, about 4 (Flowkey, Fender Play, Pianote, Piano Marvel); (4) licensed catalogue or network, nearly all, but this is out of scope for an offline sandbox; (5) falling-note or piano-roll view, about 4 (Synthesia, Playground, Rocksmith+, Simply-style apps); (6) multi-track MIDI or Guitar Pro file import; (7) MIDI output for keyboard lights; (8) replay of the user's own performance; (9) cross-tool curriculum, XP, streaks and leaderboards.
- Features the SDK already matches or exceeds: speed trainer and per-pass tempo ramps (only Guitar Pro 8's Progressive Speed and Soundslice offer this among those checked; Songsterr appears not to), A-B loop, mute/solo backing parts, tuner, monophonic intonation (Trala and Tonestro style), MIDI timing and duration scoring (Playground and Melodics style), and seeded random excerpts for sight-reading drills (Piano Marvel SASR style).

### Gaps

- Camera or AR posture feedback: none found among these 18. Whether any 2026 app (for example Yousician or Fender) added camera features was not checked.
- Practice reminders and notifications were not checked for any app; they are likely universal, but unsourced.
