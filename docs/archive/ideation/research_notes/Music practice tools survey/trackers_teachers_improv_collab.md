# Practice journals and trackers, teacher–student platforms, improvisation and composition tools, and collaborative/remote playing tools

Scope: 20 tools, grouped as (A) practice journals and trackers, (B) teacher–student and assessment platforms, (C) improvisation and composition tools, and (D) collaborative and remote playing. Research date: 2026-12-02. Much of the evidence comes from vendor pages and app-store listings. Third-party sources are named where they were used.

The "Possibly beyond SDK" lines are inferences. They compare each tool with the SDK as briefed: sandboxed single-HTML tools with no network; mic pitch, onset and level events but no recording; MIDI input but no MIDI output or file export; 100 KB of private JSON per tool; routine presets plus the host's "Today's Practice" routine and calendar; and host-level live video lessons, a community catalog and accounts.

## Q1. Distinctive practice features per tool (mechanics)

### Takeaway

The trackers (Modacity, Andante, Practice Space) are built around a few mechanics: a timed session or playlist of items, an in-app recorder, notes, and progress charts or streaks. Teacher platforms (SmartMusic, Flat, Noteflight, My Music Staff, Vivid Practice, BandLab, Soundtrap) add assignments, student recording submissions, auto-scoring and teacher grading or comments. Improvisation and composition tools mostly generate backing material (Hookpad's chord-trend suggestions and auto-band, Improvise for Real's jam tracks in 12 keys). Collaborative tools depend on low-latency audio servers (Jamulus, JamKazam) or shared rooms in a browser (Chrome Music Lab Shared Piano).

### Cited Findings

#### A. Practice journals and trackers

**Modacity** (iOS/Android; active, site shows © 2026 and testimonials dated through April 2026)

- Bundles a recorder, metronome, tone generator (drone), timer and note-taking in one app — [Modacity](https://www.modacity.co)
- Records practice and lets you play back older recordings and compare them to hear progress — [Modacity](https://www.modacity.co)
- Practice playlists, or free practice without one. Tracks time practiced, shows progress over time and sends practice reminders — [Modacity](https://www.modacity.co)
- To-do and journal notes show on the practice screen. A "star system" is mentioned in a testimonial but not explained (it may be self-rating). A guided "deliberate practice" mode takes you through your highest-priority pieces — [Modacity](https://www.modacity.co)
- The page does not confirm whether timing and recording are per item.
- Possibly beyond SDK: storing and comparing audio takes (the SDK has no recording, and 100 KB of JSON cannot hold audio); push reminders outside the app (the host calendar may partly cover this).

**Andante – Practice Journal** (iPhone/iPad, by Miles Vinson)

- Run a live timed session (timer, metronome, drone tuner and audio recorder together) or add a session by hand — [App Store](https://apps.apple.com/us/app/id1530262372); [iTechguides](https://www.itechguides.com/products/andante/)
- Logs mood and focus for each session. Charts, streaks, daily goals and calendar views — [App Store search summary](https://apps.apple.com/us/app/-/id1530262372)
- Pro adds multiple practice profiles, session notes, journal folders, reminders, importing audio into sessions and exporting the practice log. Sources list Pro at $2.99 or $3.99 — [App Store](https://apps.apple.com/us/app/id1530262372); [iTechguides](https://www.itechguides.com/products/andante/)
- Data is stored locally and backed up to private iCloud by default — [App Store](https://apps.apple.com/us/app/id1530262372)
- Possibly beyond SDK: audio recording attached to a session; importing audio into the log; exporting the log as a file; reminders. Mood and focus self-ratings, streaks and charts look feasible in-SDK with JSON save.

**Practice Space** (iOS, Practice Space LLC)

- Assignments, practice tracking, streaks and rewards "between lessons". Weekly practice goals can carry attached videos and notes for each piece, technique or theory item — [App Store](https://apps.apple.com/us/app/practice-space/id1451645821)
- The timer is started and stopped by hand. Reviewers complain that practice isn't saved unless it is stopped and submitted, and that time and date can't be edited — [App Store reviews](https://apps.apple.com/us/app/practice-space/id1451645821)
- No self-recording found in the listing — [App Store](https://apps.apple.com/us/app/practice-space/id1451645821)
- Teachers name it as a Tonara replacement — [Piano Pantry podcast 085](https://pianopantry.com/podcast/episode085/)
- Possibly beyond SDK: a teacher authoring goals that sync to the student, and teacher-attached video (the SDK can embed video, but the assignment flow between two accounts is a host feature).

**Practice Time: AutoStart Timer** (iOS; added because its mechanic is unusual)

- Starts and stops the practice timer from sound detection on the mic input. "Session Recording" records practice for playback or sharing — [App Store](https://apps.apple.com/app/id6758274752)
- Possibly beyond SDK: the sound-triggered timer looks feasible with SDK mic level and onset events; recording and sharing are not.

**Practice Bird** (sheet-music practice with scoring; the request grouped it with trackers)

- Set tempo in BPM with metronome and count-in. Each take is scored for "Notes hit", "Pitch" and "Rhythm" — [Practice Bird](https://www.practicebird.com)
- A "You" tab shows Practice Time, Practice Points (up to 100 per take) and Day Streak for the day, week, month and year — [Practice Bird](https://www.practicebird.com)
- Only the last take is kept on the device, and "Nothing is uploaded." Teachers share a MusicXML file that students open on their own devices — [Practice Bird](https://www.practicebird.com)
- Every feature has been free, with no account, since 8 Nov 2026; Pro renewals have ended — [Practice Bird](https://www.practicebird.com)
- Possibly beyond SDK: little. This is the closest match to the SDK (MusicXML import, pitch and rhythm scoring, points and streaks in local JSON). Keeping the last take as audio is the only gap.

#### B. Teacher–student and assessment platforms

**Tonara** (DISCONTINUED)

- The app was discontinued and shut down on 8 Dec 2023 (secondary, Wikipedia-derived) — [Wikipedia](<https://en.wikipedia.org/wiki/Tonara_(company)>)
- Independent teachers used it widely for digital assignments. The closure was described as abrupt, and teachers moved to Vivid Practice, Practice Space or My Music Staff — [Piano Pantry podcast 085](https://pianopantry.com/podcast/episode085/)
- The former tonara.com domain now serves unrelated content (a casino review page), which fits the shutdown — [tonara.com fetch](https://www.tonara.com/)
- Gap: its detailed mechanics (assignment recordings, points, leaderboards) could not be confirmed from a live primary source. See Gaps.

**Vivid Practice** (teacher studio app; teachers adopted it after Tonara)

- Teachers bulk-upload assignments from a spreadsheet template, attach audio, video and PDFs, and organize them in folders — [Vivid Practice](https://www.vividpractice.com/)
- The student app has "4 Practice Modes" for fitting practice into the time available. Students or parents set a practice schedule and get reminders — [Vivid Practice](https://www.vividpractice.com/)
- Teachers see what students practice and what type of practice they do. "Direct Messages" handle quick questions — [Vivid Practice](https://www.vividpractice.com/)
- Pricing scales with student count, from 1 student (free) to 500 (School plan). The site shows © 2023, so its status is unverified — [Vivid Practice](https://www.vividpractice.com/)
- Possibly beyond SDK: teacher-to-student assignment distribution with attachments, messaging, reminders, and a teacher dashboard of student activity, all of which need shared state between accounts.

**My Music Staff** (studio management with a student portal)

- In the Practice Log, students enter time by hand or run a built-in timer, add notes and questions for the teacher, and upload files such as a practice video for teacher review — [My Music Staff, Practice Log Communication](https://www.mymusicstaff.com/?p=45855); [Student Portal](https://www.mymusicstaff.com/student-portal/)
- An optional "Email Teacher" checkbox on a log entry notifies the teacher at once. Teachers see logs on the student's details page and a "Last Login" field — [My Music Staff](https://www.mymusicstaff.com/?p=45855)
- The family portal covers schedule, resources, the practice log and teacher reviews. A MeloFlow piano-app integration logs practice time automatically — [Student Portal](https://www.mymusicstaff.com/student-portal/)
- Possibly beyond SDK: uploading video or files to a teacher, email notifications, logs visible to the teacher, parent and family access, and third-party app integration that writes into the log.

**SmartMusic / MakeMusic Cloud** (school ensembles)

- Students record against assigned music. The software scores pitch and rhythm automatically. The Gradebook shows each recording with its assessment, and teachers can download recordings, change grades, comment and reassign — [MakeMusic](https://makemusic.com/?p=40280); [Educators Technology](https://www.educatorstechnology.com/2022/07/smartmusic-music-learning-website-for.html)
- Points convert to a percentage, which maps to the teacher's grading scale — [Educators Technology](https://www.educatorstechnology.com/2022/07/smartmusic-music-learning-website-for.html)
- "Annotations" (2025) let teachers record short verbal tips inside assignments, capped at 30 seconds — [MakeMusic blog via tagteam](https://tagteam.harvard.edu/hub_feeds/2516/feed_items/13172334)
- A teacher review says it grades only correct notes and rhythms, so the teacher sets the final grade — [Common Sense Education](https://www.commonsense.org/education/reviews/smartmusic/teacher-reviews/3980916)
- Possibly beyond SDK: submitting a recorded take, teacher playback and grade override, teacher voice notes, and a class gradebook. Automated pitch and rhythm scoring itself matches SDK capabilities.

**Flat for Education** (browser notation, web)

- Performance assignments can be audio-only or audio plus video. Score-based assignments can restrict the metronome or backtracking. They include a warm-up recording with pitch tracking and metronome-assisted tasks — [Flat help](https://help.flat.io/en/education/performance-assignments); [Flat blog](https://blog.flat.io/performance-assignments-just-got-an-upgrade-more-tools-flexibility/)
- Teachers review, annotate and grade directly on the score (vendor claim). Assignments map to Texas TEKS standards — [Flat blog](https://blog.flat.io/music-assessment-tools-for-music-teachers/)
- Students edit notation in the browser (the core Flat product). Flat integrates with Soundtrap EDU — [Soundtrap EDU via Common Sense](https://www.commonsense.org/education/website/soundtrap)
- Possibly beyond SDK: video and audio submission, score annotation by a second user, a gradebook, a full notation editor with saved and exported files (the SDK has ABC and an interactive score but no MusicXML or MIDI export), and assignment restrictions set by a teacher.

**Noteflight Learn** (browser notation for schools)

- A classroom tier with assignment distribution and some gradebook features, and a licensed Hal Leonard sheet-music library (per a competitor's blog) — [Flat blog](https://blog.flat.io/flat-for-education-vs-noteflight-which-music-notation-platform-is-right-for-your-classroom-2/)
- SoundCheck assesses a student's recorded performance of an assigned score for note, rhythm and pitch accuracy. It returns a score and a line under the notes marking errors — [NAfME](https://nafme.org/develop-performance-skills-with-cloud-software/)
- Possibly beyond SDK: assignment distribution and gradebook, the licensed library, and sharing scores between students and teachers. Scoring with an error line under the notes looks feasible in the SDK (scoring plus interactive score) as a live result, not a recorded submission.

#### C. Improvisation and composition tools

**Hooktheory Hookpad 3 and TheoryTab** (browser)

- Pick a key or mode and a chord palette appears, color-coded by scale degree. "Trends" suggests the most common next chord, drawn from 80,000+ TheoryTab analyses — [Hookpad](https://www.hooktheory.com/hookpad)
- Melody goes in on top of the chords, colored to fit the key. Enter notes by clicking, playing or humming. Up to 4 voices — [Hookpad](https://www.hooktheory.com/hookpad)
- Generates a band with drums, bass, chords and melody, 500+ sounds and patterns per section — [Hookpad](https://www.hooktheory.com/hookpad)
- Exports MP3, WAV and stems (Creator tier), and MIDI with drag-to-DAW (Producer tier). Producer also has MIDI import and "Audio to Notes" — [Hookpad](https://www.hooktheory.com/hookpad)
- "Aria" AI suggests chords and melody as a $14.99/mo add-on. Songs save to a Hooktheory account. The plugin needs internet — [Hookpad](https://www.hooktheory.com/hookpad)
- Possibly beyond SDK: the corpus-driven "next chord" statistics (they need the TheoryTab database, though a small embedded table might fit), MIDI and audio export, AI generation (needs network), and account-saved songs larger than 100 KB.

**Improvise for Real** (online membership course)

- Progressive exercises, each on one musical situation. Each step combines video lessons, jam tracks and ear training — [Improvise for Real](https://www.improviseforreal.com/)
- 1,900+ backing tracks in all 12 keys. Separate tracks for guitar, piano, melodic instruments and bass. Ear-training audio lessons. Specialty courses (blues, jazz standards). Student Q&A library and email support — [Improvise for Real](https://www.improviseforreal.com/)
- Web-based on desktop, tablet and mobile; the page mentions no dedicated app — [Improvise for Real](https://www.improviseforreal.com/)
- Possibly beyond SDK: little in mechanics. Jam tracks in 12 keys map onto the SDK's backing band, and ear training onto its instruments. The gap is the human Q&A and support plus a large video curriculum (video embeds could cover part of it).

**Improvisation Trainer** (iOS)

- Progression mode lets you choose the chord quality on each scale degree (e.g. only m7 on II, only 7(b9) on V). Also random chord modes, loops and odd meters (3/4, 4/4, 5/4, 7/8). Presets include II-V-I and I-VI-IV-V-I — [App Store](https://apps.apple.com/us/app/id1152939460)
- Possibly beyond SDK: nothing obvious, since random progressions, meters and a backing band are SDK features.

**Connecting The Dots** (iOS)

- Call-and-response exercises built on chord arpeggio notes, in three sections: One Chord, Two Chord and Twelve Bar Blues. Each exercise includes an iReal Pro backing track — [App Store](https://apps.apple.com/app/id1545223793)
- Possibly beyond SDK: none apparent beyond the iReal Pro tie-in.

**Impro Master** (iOS)

- Generates chord progressions from modes and modal interchange, or takes user-written ones. Meters 2/4, 3/4, 4/4, 5/4 and 7/4 — [App Store](https://apps.apple.com/us/app/-/id1552035106)
- Possibly beyond SDK: none apparent.

**Guitar Scales & Chords** (iOS)

- Soloing mode highlights recommended notes for a chosen key or chord (scale-over-chord guidance). A chord improvisation section shows which chords go together in a key — [App Store](https://apps.apple.com/us/app/id531188385)
- Possibly beyond SDK: none apparent; this is theory plus fretboard UI.

**Chrome Music Lab – Song Maker** (browser, no account)

- "Make your own songs and share them" — a grid sequencer whose songs are shared by link — [Chrome Music Lab](https://musiclab.chromeexperiments.com/Experiments)
- Experiments are built with web technologies including WebMIDI and run in mobile and desktop browsers (Chrome recommended) — [Chrome Music Lab](https://musiclab.chromeexperiments.com/Experiments)
- Possibly beyond SDK: public share links that store a song server-side for others to open.

#### D. Collaborative and remote playing

**Jamulus** (free, open source, desktop; moved from jamulus.io to jamulus.app)

- A downloadable client for Windows, macOS and Debian/Ubuntu, not browser-based, with ASIO support. Promises low-latency audio on "a normal broadband connection" — [Jamulus](https://jamulus.app/)
- The client shows Ping and an overall Delay rated green, yellow or red. Buffer sizes are 64, 128 (preferred) or 256 samples. The jitter buffer is manual or Auto. Mono, Stereo, or Mono-in/Stereo-out modes set the upload rate — [Jamulus Software Manual](https://jamulus.app/wiki/Software-Manual)
- Per-user mixer (affects only what you hear): fader, pan, mute, solo, and up to 8 fader groups. Mixer presets can be saved and loaded, and MIDI controllers can drive the mixer — [Software Manual](https://jamulus.app/wiki/Software-Manual)
- Chat goes to every connected client. When the operator enables server-side recording, users see a notice that they are being recorded — [Software Manual](https://jamulus.app/wiki/Software-Manual)
- Servers register with genre or general directories. The list shows each server's ping, occupancy, maximum users, location and version — [Software Manual](https://jamulus.app/wiki/Software-Manual)
- Possibly beyond SDK: all of it. It needs real-time UDP audio streaming between users, servers, directories, chat and server recording. The host's live video lessons are not low-latency music audio.

**JamKazam**

- Real-time online sessions with latency-minimizing techniques, positioned against video-call lag — [Making Music](https://www.makingmusic.org.uk/node/15464); [JamKazam features](https://www.jamkazam.com/corp/features)
- Multi-track recordings of sessions for review and mixing. Audio and video recording. Broadcasting sessions — [JamKazam features](https://www.jamkazam.com/corp/features); [JamKazam support](https://jamkazam.freshdesk.com/support/solutions/articles/66000122511-what-can-i-do-with-jamkazam-)
- Sources disagree on the backing-track catalog size: ~10,000 in one listing, 4,000+ in a 2023-era article — [Listicler](https://listicler.com/tools/jamkazam); [Symposium](https://symposium.music.org/volume-61-no-1/technology-and-online-resource-reviews-1752877062/connect-in-an-innovative-and-meaningful-way-with-students-using-jamkazam)
- Features listed for teaching: solo practice with tracks, recording, live public concerts, joining open public sessions, finding local musicians, and multi-user video — [Symposium](https://symposium.music.org/volume-61-no-1/technology-and-online-resource-reviews-1752877062/connect-in-an-innovative-and-meaningful-way-with-students-using-jamkazam); [JamKazam support: public sessions](https://jamkazam.freshdesk.com/support/solutions/articles/66000124832-finding-and-joining-open-public-sessions)
- The Mac app listing shows an update dated 2025-09-25 — [SourceForge](https://sourceforge.net/app/jamkazam/mac/)
- Possibly beyond SDK: low-latency multi-user audio, session multi-track recording, broadcasting, public session discovery and musician search. Solo practice with backing tracks is SDK-feasible.

**Chrome Music Lab / Google Shared Piano**

- Up to 10 people play together in real time in a private room joined by link. No account or install. Plays from MIDI or computer keyboard. Released June 2020 as a Creative Lab experiment — [Shared Piano](https://experiments.withgoogle.com/shared-piano); [9to5Google](https://9to5google.com/2020/06/17/google-shared-piano-experiment/)
- Possibly beyond SDK: syncing note events between users in real time (a room server). Note events are far lighter than audio, so this is the lightest form of multiplayer.

**BandLab for Education** (browser DAW)

- The "Mix Editor" is now called "Studio", with Drum Machine, AutoPitch and Sampler — [BandLab EDU help](https://help.edu.bandlab.com/hc/en-us/articles/37204004840473-Update-Enhancing-Your-BandLab-for-Education-Experience)
- Teachers create classrooms and assignments for individuals or groups and watch students' work on a project in real time. Students submit through the site, and Submit and Grade actions sit on the Assignments page — [TechLearning](https://www.techlearning.com/how-to/what-is-bandlab-for-education-best-tips-and-tricks); [BandLab EDU help](https://help.edu.bandlab.com/hc/en-us/articles/37204004840473-Update-Enhancing-Your-BandLab-for-Education-Experience)
- In-platform chat has been retired; BandLab points to outside tools — [BandLab EDU help](https://help.edu.bandlab.com/hc/en-us/articles/37204004840473-Update-Enhancing-Your-BandLab-for-Education-Experience)
- An educator reports lag with three people composing in real time over wireless — [Symposium](https://symposium.music.org/index.php/61-1/item/11510-bandlab-a-free-cloud-based-digital-audio-workstation-daw-for-music-production)
- BandLab for Education 2.0 adds a reusable assignment file format, priced at $2.50 per student per year — [BandLab Technologies](https://bandlabtechnologies.com/news/bandlab-for-education-2-0-launch/)
- Possibly beyond SDK: multi-track audio recording, co-editing projects, teacher live view, submit and grade, and cloud project storage.

**Soundtrap for Education** (browser DAW, Spotify-owned)

- Teachers assign through a link or through Google Classroom and other LMSs. Each student gets a copy of the project with the teacher included, so work can be reviewed in progress. Teachers can give feedback by chat or video call — [Common Sense Education](https://www.commonsense.org/education/website/soundtrap)
- EDU admin screen for classes, students and assignments. Comments on the timeline — [Soundtrap EDU](https://edu.soundtrap.com/what-is-soundtrap-for-education/); [Soundtrap EDU collaboration](https://edu.soundtrap.com/teachers-make-collaboration-easy-for-students-with-soundtrap-for-education/)
- 20,000+ loops, sound effects and presets, with vocal tuning, automation and sampler. Loop lessons have students layer favorited loops and share them for peer or teacher feedback — [Soundtrap EDU](https://SoundTrap.com/edu)
- Integrates with Google Classroom, Microsoft Teams, Canvas, Schoology, MusicFirst, Noteflight and Flat.io. The free Basic tier has no teacher dashboard or EDU privacy protections — [Soundtrap EDU](https://SoundTrap.com/edu); [TechLearning](https://techlearning.com/how-to/soundtrap-how-to-use-it-to-teach)
- Pricing differs across sources; one page cites a $399/year Classroom plan — [Soundtrap EDU](https://SoundTrap.com/edu)
- Possibly beyond SDK: everything multi-user (project copies, comments, LMS integration, video-call feedback), audio recording, and a 20k loop library (its size alone exceeds bundled assets).

### Inferences

- Across the four categories, the mechanics cluster into SDK-feasible ones (timers, metronome and drone, streaks and goals in JSON, self-ratings, pitch and rhythm scoring, generated progressions and backing, scale-over-chord display, sound-triggered timers) and ones that need recording, sharing or networking (take comparison, submissions, teacher comments and grades, reminders, real-time jamming, export).
- Recording is the most common missing capability. It appears in Modacity, Andante, Practice Time, Practice Bird (last take only), My Music Staff (upload), SmartMusic, Flat, Noteflight, JamKazam, BandLab and Soundtrap.
- Improvisation trainers (Improvisation Trainer, Impro Master, Connecting The Dots, Guitar Scales & Chords, Improvise for Real's jam tracks) are the category the SDK covers best.
- Practice Bird (local-only, MusicXML from a teacher, scored takes, points and streaks) is close to what an SDK tool already delivers. Its "keep only last take, upload nothing" design shows a working privacy model similar to the SDK's.

### Gaps

- Not verified from live primary sources: Practizer, Better Practice, Musiclock, MusicLog, Studio Helper, Music Prodigy, Charanga, Learn Jazz Standards apps, Guitar Scientist, Sonic Pi and Ableton Learning Music. These were skipped to stay within the tool-call budget.
- Tonara's former mechanics (points, leaderboards, recording submissions) are not described here because the site is gone; only the shutdown is sourced.
- Vivid Practice's current status (site © 2023) and its handling of recording and due dates are unconfirmed.
- Modacity: per-item timers and recordings, and what the "star system" means, are not confirmed on the product page.
- The Jamulus manual does not name the codec or give delay thresholds in ms.
- Whether Noteflight SoundCheck is part of the Learn tier is unconfirmed.

## Q2. What data and media are shared between users, and how?

### Takeaway

Sharing usually flows teacher to student (assignments with attached audio, video, PDF or score files) and student to teacher (logs, recordings or videos, submitted projects). It runs through accounts and cloud storage, sometimes by email notification or LMS integration. Real-time tools share live audio streams (Jamulus, JamKazam) or note events (Shared Piano). Several solo trackers share nothing: Andante keeps data local or in private iCloud, and Practice Bird uploads nothing.

### Cited Findings

- Teacher to student: Vivid Practice assignments with attached audio, video and PDF, bulk-uploaded from a spreadsheet — [Vivid Practice](https://www.vividpractice.com/). Practice Space weekly goals with videos and notes — [App Store](https://apps.apple.com/us/app/practice-space/id1451645821). Practice Bird MusicXML files shared by the teacher — [Practice Bird](https://www.practicebird.com). SmartMusic teacher voice annotations up to 30 s — [MakeMusic via tagteam](https://tagteam.harvard.edu/hub_feeds/2516/feed_items/13172334)
- Student to teacher: My Music Staff practice-log entries with notes, questions and uploaded videos, plus an optional email to the teacher — [My Music Staff](https://www.mymusicstaff.com/?p=45855). SmartMusic recordings with auto-assessment in the Gradebook — [MakeMusic](https://makemusic.com/?p=40280). Flat audio or video performance submissions — [Flat help](https://help.flat.io/en/education/performance-assignments). BandLab submit and grade — [BandLab EDU help](https://help.edu.bandlab.com/hc/en-us/articles/37204004840473-Update-Enhancing-Your-BandLab-for-Education-Experience)
- Shared project state: Soundtrap gives each student a project copy with the teacher included, timeline comments and LMS links — [Common Sense](https://www.commonsense.org/education/website/soundtrap). BandLab lets teachers view student work in real time — [TechLearning](https://www.techlearning.com/how-to/what-is-bandlab-for-education-best-tips-and-tricks)
- Live streams: Jamulus sends per-user audio to a server, with each listener mixing locally, plus chat to all — [Jamulus manual](https://jamulus.app/wiki/Software-Manual). JamKazam adds video and multi-track recording — [JamKazam features](https://www.jamkazam.com/corp/features). Shared Piano rooms are joined by link, up to 10 players — [Shared Piano](https://experiments.withgoogle.com/shared-piano)
- Public sharing: Chrome Music Lab Song Maker shares songs — [Chrome Music Lab](https://musiclab.chromeexperiments.com/Experiments). Hookpad saves songs to an account and draws on the public TheoryTab database — [Hookpad](https://www.hooktheory.com/hookpad)
- Solo or private: Andante stores data locally with private iCloud backup and offers log export in Pro — [App Store](https://apps.apple.com/us/app/id1530262372). Practice Bird keeps the last take on the device and uploads nothing — [Practice Bird](https://www.practicebird.com)
- Third-party integrations: My Music Staff and MeloFlow auto-logging — [My Music Staff](https://www.mymusicstaff.com/student-portal/). Soundtrap with Classroom, Teams, Canvas, Schoology, Noteflight and Flat — [Soundtrap EDU](https://SoundTrap.com/edu)

### Inferences

- The SDK's private 100 KB JSON per tool matches the "solo or private" pattern (Andante, Practice Bird) but none of the teacher–student exchange patterns. The host would need assignment objects, a submission store for media, and a teacher view of student results to match Vivid Practice, My Music Staff or SmartMusic.
- A cheap partial bridge would be letting a teacher push a routine preset or tool configuration to a student, with session results returned to the teacher. This needs no audio storage, only structured results. That is an inference, not something found in a tool.

### Gaps

- No source detailed file-size limits for student video uploads (My Music Staff, Flat) or retention policies.

## Q3. Features requiring recording, uploads, real-time networking, multiple users or notifications

### Takeaway

Nearly every teacher–student and collaboration feature needs at least one of: audio or video capture, cloud upload, cross-account visibility, notifications, or real-time streaming. The trackers mostly need only recording and reminders.

### Cited Findings

- Recording or audio capture: Modacity recorder and comparing takes — [Modacity](https://www.modacity.co). Andante session recorder and audio import — [App Store](https://apps.apple.com/us/app/id1530262372). Practice Time session recording — [App Store](https://apps.apple.com/app/id6758274752). SmartMusic graded recordings — [MakeMusic](https://makemusic.com/?p=40280). Flat audio and video performance — [Flat help](https://help.flat.io/en/education/performance-assignments). Noteflight SoundCheck — [NAfME](https://nafme.org/develop-performance-skills-with-cloud-software/). JamKazam multi-track recording — [JamKazam](https://www.jamkazam.com/corp/features). Jamulus server recording — [Jamulus manual](https://jamulus.app/wiki/Software-Manual)
- Uploads: My Music Staff video uploads — [My Music Staff](https://www.mymusicstaff.com/?p=45855). Vivid Practice teacher attachments — [Vivid Practice](https://www.vividpractice.com/)
- Real-time networking: Jamulus, JamKazam, Shared Piano, and BandLab live viewing and co-editing (lag reported with three users on wireless) — sources above; [Symposium on BandLab](https://symposium.music.org/index.php/61-1/item/11510-bandlab-a-free-cloud-based-digital-audio-workstation-daw-for-music-production)
- Notifications and reminders: Modacity reminders — [Modacity](https://www.modacity.co). Andante Pro reminders — [App Store](https://apps.apple.com/us/app/id1530262372). Vivid Practice schedule reminders — [Vivid Practice](https://www.vividpractice.com/). My Music Staff email-teacher option — [My Music Staff](https://www.mymusicstaff.com/?p=45855). Jamulus chat audio alert — [Jamulus manual](https://jamulus.app/wiki/Software-Manual)
- Export: Hookpad MIDI, MP3, WAV and stems — [Hookpad](https://www.hooktheory.com/hookpad). Andante log export — [App Store](https://apps.apple.com/us/app/id1530262372)
- Network-dependent AI: Hookpad Aria (paid add-on); the Hookpad plugin needs internet — [Hookpad](https://www.hooktheory.com/hookpad)
- Platform risk: Tonara shut down in Dec 2023 and teachers had to migrate — [Wikipedia](<https://en.wikipedia.org/wiki/Tonara_(company)>); [Piano Pantry](https://pianopantry.com/podcast/episode085/). BandLab retired in-platform chat — [BandLab EDU help](https://help.edu.bandlab.com/hc/en-us/articles/37204004840473-Update-Enhancing-Your-BandLab-for-Education-Experience)

### Inferences

- Largest gaps against the SDK and host, in rough order of how often they appear across the 20 tools:
  1. Recording takes and playing them back or comparing them, locally.
  2. Teacher assignment and submission with grading and comments.
  3. Reminders and notifications (the host calendar may partly cover this).
  4. MIDI or audio export.
  5. Real-time multi-user play (note-event rooms are much easier than audio jamming).
- Local-only recording (Practice Bird keeps just the last take) would close gap 1 without adding network or sharing. That fits the SDK's privacy stance.
- Tonara's sudden shutdown is a cautionary data point: teachers value being able to export or migrate their studio data.

### Gaps

- No primary sources checked for real-time latency figures (ms) in JamKazam or Jamulus.
- Charanga, Music Prodigy and the remaining candidate trackers were not covered, so their notification and recording mechanics are unknown.
