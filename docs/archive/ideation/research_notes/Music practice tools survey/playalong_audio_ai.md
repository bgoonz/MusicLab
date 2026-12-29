# Play-along, backing-track, score-following, slow-downer and AI-audio practice tools (survey, Dec 2026)

Scope: 20 tools (iReal Pro, Band-in-a-Box/RealBand, Jamzone, Moises, Chordify, Chord AI, Capo, Anytune, Transcribe!, Amazing Slow Downer, Soundslice, Tomplay, MuseScore app, Newzik, forScore, Appcompanist, Cadenza Live Accompanist, Metronaut/Antescofo, SmartMusic/MakeMusic Cloud, Suno Studio), plus a note on Riffstation. Sources are mostly vendor pages and app-store listings, so they are marketing claims unless noted. Every per-tool profile ends with a "Possibly beyond SDK:" line measured against the SDK described in the brief (sandboxed single-HTML, no network; clock, backing band, theory, ABC/score, mono mic pitch/onset/level events, MIDI, MusicXML one-part import, embeds with loop, own-file slow-down/transpose/EQ/A-B/speed trainer/peaks; no stems, no chord detection, no markers list, no recording, 100 KB JSON save).

## Key question 1: distinctive practice features per tool (what the musician does, what the app analyses or generates, how it follows the player)

### Takeaway

The tools fall into five mechanisms: (a) **generated backing from a chord chart** (iReal Pro, Band-in-a-Box), close to what the SDK's backing band already does; (b) **analysis of a recording** (stems, chords, beats, key, lyrics: Moises, Chordify, Chord AI, Capo, Transcribe!), which the SDK lacks almost entirely; (c) **pre-produced multitrack play-alongs** with licensed content (Jamzone, Tomplay, Appcompanist); (d) **score or recording followers that listen to the player** (Cadenza, Metronaut, Newzik/MuseScore/Soundslice wait or listen modes, SmartMusic assessment); and (e) **AI generation** (Suno Studio). The biggest SDK gaps are stem separation, chord/beat/key detection from audio, recording takes, polyphonic listening and continuous tempo-following accompaniment.

### Cited Findings

#### 1. iReal Pro (iOS/Android/Mac): chord-chart backing band

- The developer lists 50 accompaniment styles (Swing, Bossa Nova, Blues, Funk, Rock, Bluegrass, Reggae, Latin, Gypsy Jazz, Country...), more styles as in-app purchases, and per-style instrument choices (piano, Rhodes, guitars, basses, drums, vibes, organ) — [App Store](https://apps.apple.com/app/id298206806)
- Practice tools: loop sections of a chart, automatic tempo increase, automatic key transposition, 50 exercises on common progressions, scale suggestions for improvising, guitar/ukulele/piano chord fingerings — [App Store](https://apps.apple.com/app/id298206806)
- Built-in chart editor; thousands of community charts on the forum; export to PDF, MusicXML, audio and MIDI — [App Store](https://apps.apple.com/app/id298206806)
- No built-in reharmonisation feature found; a reviewer notes you can't hear chords as you enter them in the editor — [App Store](https://apps.apple.com/app/id298206806)
- Possibly beyond SDK: the community chart library (network), style breadth (50+ styles vs. 6), a chart editor with per-style instrument swaps, audio/MIDI export. The loop, auto tempo increase and transposition are already covered.

#### 2. Band-in-a-Box 2026 / RealBand (Windows, Mac; PG Music)

- The 2026 release adds 202 new RealTracks (sets 468–488: 55 jazz/funk/blues, 94 rock/pop, 53 country/Americana), 50+ new RealStyles and 20 bonus RealTracks/RealDrums. The Mac version shipped April 2026 — [PG Music manual ch.3](https://www.pgmusic.com/manuals/bbw2026full/chapter3.htm); [PG Music new RealTracks](https://www.pgmusic.com/bbwin.202newrealtracks.htm)
- RealTracks are recorded performances by studio musicians that get rearranged to the user's chords, not MIDI. Also offered: MIDI SuperTracks, Instrumental Studies, a DAW plugin and RealBand (a multitrack DAW companion) — [PG Music packages](https://www.pgmusic.com/bbwin.packages.htm); [PG Music manual ch.3](https://www.pgmusic.com/manuals/bbw2026full/chapter3.htm)
- PG Music's pages disagree on the feature count ("over 60" vs "over 100") — [PG Music manual ch.3](https://www.pgmusic.com/manuals/bbw2026full/chapter3.htm)
- Possibly beyond SDK: huge libraries of recorded audio loops (multi-GB, licensed), auto-generated solos/melodies, multitrack recording (RealBand), DAW plugin. The SDK's sampled band covers the "chords to backing" idea in miniature.

#### 3. Jamzone (iOS/Android/web): multitrack studio backing tracks

- Mute or isolate any instrument ("M" mutes; solo settings interact with mute) and control tempo — [Jamzone blog](https://www.jamzone.com/blog/1484-customize-your-backing-tracks-mute-and-solo-features.html)
- Synced chord diagrams and lyrics, metronome, adjustable key and tempo, one-tap looping, isolate vocals and instruments — [App Store](https://apps.apple.com/us/app/jamzone-learn-play-jam/id998972770)
- Marketed for stage use: "mute your instrument" and rejoin the band at full speed — [jamzone.com](https://jamzone.com)
- Possibly beyond SDK: a licensed catalogue of real multitrack recordings with synced lyrics and chords (network + licensing); per-stem mute of the user's own audio needs stems.

#### 4. Moises (iOS/Android/web/desktop): AI stem separation hub

- Free plan separates vocals, drums and bass; Premium has unlimited separation; Pro tiers split further (kick, snare, toms, hi-hats, cymbals) — [App Store](https://apps.apple.com/US/app/id1515796612)
- Chord detection at three difficulty levels (easy/medium/advanced) with bars and beats; synced guitar tabs and chords — [App Store](https://apps.apple.com/US/app/id1515796612)
- "Smart metronome": a click track synced to the beat of any song, plus count-in; mixes, stems and click can be exported — [App Store](https://apps.apple.com/US/app/id1515796612); [Google Play](https://play.google.com/store/apps/details?id=ai.moises)
- Late-2026 versions add "Hi-Fi" separation models and VST plugins (Android/APK listing for 2.141.0) — [APKMirror](https://www.apkmirror.com/apk/moises-systems/moises-the-musicians-app/)
- A Nov 2026 reviewer says chord detection sometimes confuses chords; pricing differs between listings ($29.99/yr vs $5.99/mo) — [App Store](https://apps.apple.com/US/app/id1515796612)
- Possibly beyond SDK: stem separation (ML), beat-tracking that drives a click over arbitrary audio, chord detection, exporting audio.

#### 5. Chordify (web/iOS/Android): chords from any song

- Turns songs from YouTube, Deezer, SoundCloud or MP3 into a chord timeline you play along to (guitar/ukulele/piano diagrams) — [App Store](https://apps.apple.com/app/id1073624757)
- Toolkit: chord trainer, tuner, metronome, and live chord detection of what the user plays — [chordify.net llms.txt](https://chordify.net/llms.txt); [MusicRadar](https://musicradar.com/news/chordify-lyrics-live-chord-detection)
- Synced chords and lyrics display as the song plays — [MusicRadar](https://musicradar.com/news/chordify-lyrics-live-chord-detection)
- Premium: transpose, capo, slow down, loop. A third-party review puts MIDI download and PDF chord sheets in Premium, and lyrics, advanced tuner, drumbeat metronome and live chord detection in Premium Plus, which conflicts with MusicRadar's account — [App Store](https://apps.apple.com/app/id1073624757); [iTechguides](https://www.itechguides.com/products/chordify/)
- Possibly beyond SDK: chord recognition from YouTube/streamed audio (the SDK can embed YouTube, but can't analyse its audio); live polyphonic chord recognition from the mic (the SDK's mic pitch is monophonic); lyric sync.

#### 6. Chord AI (iOS/Android): on-device chord recognition

- Works offline; deep neural network models "optimised to run locally on your device". Internet is needed only for YouTube/streaming sources — [App Store](https://apps.apple.com/gb/app/chord-ai/id1446177109); [chordai.net](https://chordai.net/?p=867)
- Local files are analysed in seconds; live mic audio is shown in real time. The free tier covers maj/min/aug/dim/7/M7/sus; power chords and advanced chords are Pro. Lyrics recognition runs on the device (Pro) — [App Store](https://apps.apple.com/gb/app/chord-ai/id1446177109)
- Possibly beyond SDK: on-device polyphonic chord recognition and lyric transcription models (model weights would likely exceed a single-HTML budget). It shows that the analysis can run offline, which matters for the no-network sandbox.

#### 7. Capo (Mac/iOS, SuperMegaUltraGroovy): learn by ear

- 25–150% speed without pitch change; "freeze" audio to isolate single notes; automatic chord detection that can be edited; a spectrogram "Tabbing" view for note-by-note transcription — [App Store](https://apps.apple.com/us/app/id887497388); [SuperMegaUltraGroovy](https://supermegaultragroovy.com/products/capo/ios/)
- The vendor says chord detection, slowing, looping and note transcription all work offline — [SuperMegaUltraGroovy](https://supermegaultragroovy.com/products/capo/ios/)
- Possibly beyond SDK: chord detection, spectrogram/note view (the SDK has waveform peaks only), freeze/sustain of a moment, an editable chord track saved with the file.

#### 8. Anytune (iOS/Mac): slow-downer with practice trainer

- Tempo down to 0.05x without pitch change; pitch shift up to ±24 semitones; Transcribe Mode; lyrics or text tabs that scroll with the music; loop trainer — [Mac App Store](https://apps.apple.com/us/app/anytune-practice-perfected/id722444976?mt=12&uo=4)
- Possibly beyond SDK: lyrics or text scrolling time-aligned to the user's audio (the SDK has no time-aligned text/markers list); a wider speed range may already be supported (not checked).

#### 9. Transcribe! (Win/Mac/Linux, Seventh String)

- Speeds from 1/20 to 2x without pitch change; real-time EQ filter; video display for most video files — [Seventh String](https://www.seventhstring.com/xscribe/overview.html)
- Spectrum over a piano keyboard for a selected note or chord; "note guess" marks the notes on the keyboard and can show them as a piano roll aligned to the waveform; "chord guess" names chords (e.g. "E7#9") — [Seventh String](https://www.seventhstring.com/xscribe/overview.html)
- Section/measure/beat markers with names (click to play from one); any number of named, stored loops — [Seventh String](https://www.seventhstring.com/xscribe/overview.html)
- Possibly beyond SDK: spectrum/FFT analysis display, polyphonic note guessing, chord guessing, section/measure/beat markers, named-loop library (the SDK has one A-B loop and no markers list).

#### 10. Amazing Slow Downer (Mac/Win/iOS/Android)

- 20–200% speed without pitch change; pitch change without tempo change; seamless loops set with "Set" buttons during playback — [App Store](https://apps.apple.com/us/app/id308998718); [SourceForge listing](https://sourceforge.net/app/amazing-slow-downer/)
- Desktop: custom keyboard shortcuts, MIDI and USB device support, VEC USB foot pedal, next/previous-loop key commands; Hal Leonard ships a Lite version tied to enhanced CDs — [Softpedia changelog](https://mac.softpedia.com/progChangelog/Amazing-Slow-Downer-X-Changelog-2901.html); [Hal Leonard](https://www.halleonard.com/ASD/)
- Possibly beyond SDK: playing streaming-service audio (a review notes Spotify issues); multiple stored loops with hardware-pedal navigation (MIDI events are available, so pedal mapping may be feasible via MIDI, but HID/USB pedals are not).

#### 11. Soundslice (web): notation synced to real video/audio

- Notes light up in sync with a real performance video or audio; click a note to jump the recording there — [Soundslice practice](https://soundslice.com/music-practice); [Soundslice features](https://soundslice.com/features)
- Drag across notation to loop (snaps to note/rest/barline, the rest of the score fades); slow down without pitch change, transposition, hide parts, synth playback, metronome; practice views for guitar, piano, violin, drums, choir; a recent "wait mode"; automatic next-page previews — [Soundslice looping help](https://soundslice.com/help/en/player/basic/4/looping); [Soundslice practice](https://soundslice.com/music-practice)
- Sync creation: tap downbeats, or automatic "Sync with notation" and "Detect beats"; non-sequential syncpoints for repeats — [automatic syncpoints](https://www.soundslice.com/help/en/creating/syncing/296/automatic-syncpoints/); [nonsequential syncpoints](https://www.soundslice.com/help/en/creating/syncing/276/nonsequential-syncpoints/)
- Imports Sibelius/Finale/MuseScore/Guitar Pro and scans PDFs/images (OMR); Plus plan adds lists, private notes, clips and progress tracking — [Soundslice practice](https://soundslice.com/music-practice)
- Video loops can have a small "hiccup" at the loop point; audio loops are near-seamless — [Soundslice looping help](https://soundslice.com/help/en/player/basic/4/looping); [Soundslice blog](https://www.soundslice.com/blog/199/introducing-enhanced-slowdown-and-perfect-looping/)
- Possibly beyond SDK: a syncpoint map between score bars and media time (the SDK has a score and media separately; there is no bar-to-time map or beat detection); full multi-part scores (SDK imports one part); OMR of PDFs; tab and instrument views.

#### 12. Tomplay (iOS/Android/web): interactive sheet music with recorded accompaniment

- Scrolling score with professionally recorded accompaniment (e.g. orchestra for a concerto at a chosen tempo), speed control, loops by dragging brackets around bars — [Gramophone](https://gramophone.co.uk/features/article/a-new-concerto-recording-by-you-introducing-tomplay); [Pianist magazine](https://www.pianistmagazine.com/blogs/reviews/4-reasons-why-the-tomplay-app-is-a-great-learning-resource-for-all-types-of-pianists/)
- Self-recording: name a recording, set backing and recording volumes separately, adjust latency — [Pianist magazine](https://www.pianistmagazine.com/blogs/reviews/4-reasons-why-the-tomplay-app-is-a-great-learning-resource-for-all-types-of-pianists/); [Yamaha US](https://usa.yamaha.com/news_events/2024/yamaha-announces-debut-tomplay-partnership.html)
- Possibly beyond SDK: licensed recorded accompaniments synced to a score; recording the player against the track with latency compensation and a mix.

#### 13. MuseScore app (+ MuseScore Learn / ONE)

- A Practice Mode shows the score as a continuous single horizontal line for learning note by note — [MuseScore help](https://intercom.help/musescore/en/articles/8535951-practice-mode); [App Store](https://apps.apple.com/app/id835731296)
- MuseScore Learn is a subscription of video lessons and reading material; MuseScore ONE bundles courses with premium practice features — [App Store](https://apps.apple.com/app/id835731296)
- No evidence of a MIDI "wait mode" (forum answers say none is built in; dated) — [musescore.org](https://musescore.org/en/node/333102)
- Possibly beyond SDK: the huge community score catalogue (network), multi-part playback with part mute. Single-line practice view seems feasible.

#### 14. Newzik (iOS/web): AI score reader and ensemble library

- LiveScore (Maestria OMR engine) converts PDFs/scans/MusicXML into interactive scores, exportable as MusicXML or MIDI; free trial has limited conversions; Premium €49.99/yr — [Newzik AI features](https://newzik.com/en/resources-sheet-music-app/best-sheet-music-app-ai-features); [Newzik Maestria](https://newzik.com/en/maestria)
- AudioScore: audio recognition listens to the musician, tracks the position in the score and turns pages; face-gesture page turns (Premium); instant accompaniment playback — [Newzik AI features](https://newzik.com/en/resources-sheet-music-app/best-sheet-music-app-ai-features); [Newzik support](https://support.newzik.com/en/support/solutions/articles/77000572319-turning-pages-with-face-gestures)
- Sharing and annotating parts with an ensemble or teacher — [Newzik blog](https://en.blog.newzik.com/blog/usages-application-newzik-app)
- Related: the separate Maestro Score app added "Follow My Playing" (listens via mic, turns pages itself; free, no account) — [App Store](https://apps.apple.com/app/id6820181615)
- Possibly beyond SDK: OMR, audio score following on polyphonic/any-instrument input, face-tracking (camera), cloud sharing and annotation sync among band members.

#### 15. forScore (iPad/iPhone/Mac): PDF score library

- Hands-free page turns: foot pedals mapped as keys (arrows, space, return, page up/down by default; custom shortcuts), face gestures (mouth, head turn, wink; forScore Pro, needs face-tracking hardware, with calibration), AirPods head gestures — [forScore face gestures](https://forscore.co/face-gestures/); [forScore support](https://forscore.freshdesk.com/support/solutions/articles/151000204976); [forScore shortcuts](https://forscore.co/?p=385)
- A JustinGuitar forum user says face gestures work "but not always" — [JustinGuitar community](https://community.justinguitar.com/t/pageturner-for-tablet/335015)
- Possibly beyond SDK: PDF rendering and freehand annotation of the user's PDFs, a large library with setlists, camera face tracking, HID pedal (Bluetooth keyboard pedals may reach the page as key events; not checked if the sandbox forwards keystrokes).

#### 16. Appcompanist (iOS): piano accompaniments for singers

- Thousands of recorded piano accompaniments; variable tempo and key; patented Fermata button; melody slider; cut/edit excerpts — [App Store](https://apps.apple.com/us/app/appcompanist/id1279455633?uo=4)
- Tempo is controlled by hand during playback to create ritardandos, accelerandos and rubato. No evidence it automatically follows the singer — [App Store](https://apps.apple.com/us/app/appcompanist/id1279455633?uo=4)
- Possibly beyond SDK: the licensed accompaniment catalogue. A manual "tap/hold to shape tempo + fermata" control over a backing seems feasible with the SDK clock.

#### 17. Cadenza Live Accompanist (iOS, formerly "Music Plus One" lineage)

- Real orchestral accompaniments that follow the player in real time with "musical artificial intelligence", adjusting when the player slows down or pushes ahead; aimed at Western classical instrumentalists — [App Store](https://apps.apple.com/us/app/cadenza-live-accompanist/id1363340614)
- The underlying research (Raphael's Music Plus One / "Informatics Philharmonic") uses score following plus a model that predicts the soloist's timing and time-stretches recorded orchestra audio — [CACM](https://cacm.acm.org/research/the-informatics-philharmonic); [Boston Globe 2016](https://www.bostonglobe.com/business/2016/01/06/cadenza-app-orchestra-your-phone/01kuVlbGy7BVnbp8SD4G2J/story.html)
- Possibly beyond SDK: continuous score following of the soloist's audio driving a tempo-elastic accompaniment (the SDK clock follows tempo maps, not live input); real-time time-stretching of recorded orchestra stems.

#### 18. Metronaut (iOS/Android, Antescofo/IRCAM spin-off)

- Score-following accompaniment app: slow down or speed up the accompaniment for one's level; an accompaniment that adapts to the player's tempo "like an accompanist or orchestra would" (French ministry study) — [App Store](https://apps.apple.com/fi/app/id1202148484?l=fi); [culture.gouv.fr study](https://www.culture.gouv.fr/Media/medias-creation-rapide/Etude-des-publics-et-des-usages-Metronaut.pdf)
- Antescofo mechanics: the tempo is continuously re-estimated from the performer and modulates the prescribed tempo curve; @loose vs @tight synchronisation strategies; the accompaniment stops shortly after the musician stops — [Antescofo tempo inference](https://antescofo-doc.ircam.fr/Reference/tempo_inference/); [Antescofo synchronisation](https://antescofo-doc.ircam.fr/Reference/time_synchro/)
- No Metronaut-specific algorithm documentation was found; the mechanics above come from Antescofo's general docs.
- Possibly beyond SDK: a listening machine (HMM/score follower) on raw audio, tempo inference fed back to the clock, loose/tight sync per accompaniment group.

#### 19. SmartMusic → MakeMusic Cloud (web/iPad; education)

- The Practice app scores performances (until 2025 just a percentage of correct notes; 2025–26 updates add more detailed feedback); MIDI assessment; new Multiple Choice written assessments; Advanced Analytics dashboards; Google Classroom grade passback; a Practice app redesign is announced — [MakeMusic blog](https://www.makemusic.com/blog/elevating-every-note-a-look-at-whats-new-and-whats-next-in-makemusic-cloud/); [MakeMusic new features PDF](https://wpmedia.makemusic.com/wp-content/uploads/2025/08/Recent-New-Features-2025-2026.pdf); [MIDI assessment](https://makemusic.com/?p=33318)
- A March 2026 VPAT notes there is no text alternative for primary notation content — [MakeMusic blog](https://www.makemusic.com/blog/elevating-every-note-a-look-at-whats-new-and-whats-next-in-makemusic-cloud/)
- Possibly beyond SDK: teacher assignment, submission and gradebook flow (network, accounts), a licensed ensemble repertoire library, polyphonic/any-instrument assessment, and recordings submitted to teachers (the SDK can't record).

#### 20. Suno Studio (web): AI generation and stems

- A stem splitter: a 2-stem vocal/instrumental split or up to 12 stems, inside Suno Studio and the Song Editor; the improvements are on Pro/Premier tiers — [Suno stem splitter](https://suno.com/products/stem-splitter); [Suno blog](https://suno.com/blog/stem-separation-updates)
- Suno pitches stems as practice tools (song minus vocal for players); a Studio 2.0 guide shows building a backing track by muting/replacing parts, setting a time range for a practice loop, and setting manual BPM to handle tempo drift — [Suno blog](https://suno.com/blog/stem-separation-updates); [Jack Righteous guide](https://jackrighteous.com/blogs/guides-using-suno-ai-music-creation/suno-studio-2-backing-track-guide)
- MusicTech notes Suno plans to move to licensed-data models in 2026 — [MusicTech](https://musictech.com/reviews/digital-audio-workstations/suno-studio-review/)
- Possibly beyond SDK: text-to-music generation of full audio backings in any style (cloud GPU models), stem separation.

#### Note: Riffstation (Fender)

- Fender acquired Sonic Ladder (Riffstation's maker); web/iPhone and paid desktop Riffstation Pro were to continue — [Fender newsroom](https://www.fender.com/newsroom/271778-fender-announces-acquisition-of-dublin-based-sonic-ladder/). Its current status could not be confirmed (see Gaps).

### Inferences

- Features the SDK already covers or nearly covers: iReal-style chart backing with loop, auto tempo ramp and transposition; slow-down/pitch/A-B loop/speed trainer on the user's file (ASD, Anytune, Capo basics); click and count-in; drag-to-loop bar ranges on a score; monophonic note-accuracy scoring (a subset of SmartMusic).
- Cheap gaps (no ML or network needed): a **markers/sections list and named-loop library** on the user's audio (Transcribe!, ASD, Anytune); **time-aligned text/lyrics/chord lanes** that the user types in (Anytune text scrolling, Capo's editable chord track); a **bar↔media-time syncpoint map** made by tapping downbeats (Soundslice), which would let a score drive a YouTube/own-file media; **manual rubato/fermata controls** over the backing (Appcompanist); a **single-line practice score view** (MuseScore); **pedal/keyboard shortcuts for page turn and loop navigation** (forScore, ASD).
- Medium gaps (signal processing in the browser, feasible offline but needs raw audio or offline analysis of the user's file): **beat/downbeat tracking** to make a click over any recording (Moises smart metronome, Soundslice "Detect beats"); **key detection**; **spectrum/spectrogram view** and note guessing (Transcribe!, Capo). The SDK's "no raw audio" rule on the mic matters less here than access to the decoded samples of the user's own file.
- Hard gaps (ML models, likely too big for a single HTML, or cloud): **stem separation** (Moises, Suno, Jamzone isolation); **chord recognition** from audio and live polyphonic chord detection from the mic (Chordify, Chord AI, Capo); **lyric transcription**; **OMR** (Newzik, Soundslice); **text-to-music generation** (Suno).
- Architectural gaps: **recording takes** against a track with latency compensation and a mix (Tomplay, RealBand, SmartMusic); a **live tempo-following accompanist** that changes the clock from input (Cadenza, Metronaut/Antescofo), which needs the clock to accept continuous tempo corrections from an onset/pitch-based score follower; **audio score following for page turns** (Newzik AudioScore, Maestro Score); **camera** (face-gesture page turns).
- Content gaps (licensing, not tech): recorded multitrack catalogues (Jamzone, Tomplay, Appcompanist, Band-in-a-Box RealTracks), community chart and score libraries (iReal Pro forum, MuseScore). In a no-network sandbox these can only come from the user's own files or SDK-generated audio.

### Gaps

- Exact current tier splits for Chordify features (sources conflict).
- Whether Riffstation is still offered in 2026; no current source found.
- Whether Tomplay has any score-following or wait mode (none found; only recordings with tempo control).
- Details of Soundslice's new "wait mode" (listed without details).
- Metronaut's own algorithm and how its app exposes rubato following; only Antescofo docs were found.
- Not separately researched in this pass: Ultimate Guitar backing tracks, Songsterr, Fretello/Jamstik, LALAL.AI, Gig Performer, Practica Musica, RealBand in depth, Music Minus One catalogue status.

## Key question 2: what runs on-device vs in the cloud?

### Takeaway

Slow-downers, transcription aids and score readers run locally (Transcribe!, ASD, Anytune, Capo, forScore, iReal Pro playback). Chord recognition can now run fully on-device (Chord AI, Capo). Heavy stem separation, OMR and text-to-music generation are cloud services (Moises, Suno, Newzik LiveScore). Content platforms (Jamzone, Tomplay, Soundslice, MakeMusic Cloud, Chordify) depend on a server catalogue and accounts.

### Cited Findings

- Capo: chord detection, slowing, looping and note transcription work without an internet connection — [SuperMegaUltraGroovy](https://supermegaultragroovy.com/products/capo/ios/)
- Chord AI: neural-net models run locally; works offline except for YouTube/streaming sources; lyrics recognition on-device — [App Store](https://apps.apple.com/gb/app/chord-ai/id1446177109); [chordai.net](https://chordai.net/?p=867)
- Transcribe! is a desktop app working on files copied to the user's disk (no explicit offline statement) — [Seventh String](https://www.seventhstring.com/xscribe/overview.html)
- Chordify analyses songs from YouTube, Deezer and SoundCloud, which requires network access to those services — [App Store](https://apps.apple.com/app/id1073624757)
- Suno stem separation runs within Suno Studio on paid tiers (a cloud service) — [Suno blog](https://suno.com/blog/stem-separation-updates)
- Newzik LiveScore conversions are metered per plan (a server-side OMR quota) — [Newzik AI features](https://newzik.com/en/resources-sheet-music-app/best-sheet-music-app-ai-features)
- Soundslice is a web platform where scores and syncs are hosted — [Soundslice features](https://soundslice.com/features)
- MakeMusic Cloud is a cloud platform with class analytics and Google Classroom grade passback — [MakeMusic blog](https://www.makemusic.com/blog/elevating-every-note-a-look-at-whats-new-and-whats-next-in-makemusic-cloud/)

### Inferences

- Moises separation is very likely server-side (accounts, upload quotas, plan-metered separation in the listings), but no source here states where its processing happens; its new VST plugins may run locally.
- Chord AI and Capo show that chord detection can run offline. Whether a model small enough for a single-HTML sandbox exists is an open engineering question.

### Gaps

- No primary source found stating where Moises processing runs, or whether Newzik AudioScore page-turn following runs on-device.
- Whether iReal Pro and Band-in-a-Box generate backing fully offline was not explicitly confirmed (believed so for iReal Pro, since styles are bundled/in-app purchases).

## Key question 3: what requires network, licensed content, ML models or native APIs?

### Takeaway

Licensed content (multitrack catalogues, accompaniments, score libraries) and cloud ML (stems, OMR, generation) are the main dependencies. On-device ML (chord recognition, lyrics) and native APIs (camera face tracking, AirPods head motion, HID foot pedals, low-latency recording) are the secondary ones. None of these fit the SDK's no-network, no-recording sandbox without new SDK services.

### Cited Findings

- Licensed or produced content: Jamzone multitrack catalogue — [App Store](https://apps.apple.com/us/app/jamzone-learn-play-jam/id998972770); Tomplay recorded orchestral accompaniments — [Gramophone](https://gramophone.co.uk/features/article/a-new-concerto-recording-by-you-introducing-tomplay); Appcompanist piano accompaniments — [App Store](https://apps.apple.com/us/app/appcompanist/id1279455633?uo=4); Cadenza real orchestras — [App Store](https://apps.apple.com/us/app/cadenza-live-accompanist/id1363340614); Band-in-a-Box RealTracks of recorded session players — [PG Music](https://www.pgmusic.com/bbwin.202newrealtracks.htm)
- ML models: Moises separation and chord detection — [App Store](https://apps.apple.com/US/app/id1515796612); Chord AI neural nets — [chordai.net](https://chordai.net/?p=867); Newzik Maestria OMR — [Newzik Maestria](https://newzik.com/en/maestria); Suno generation and stems — [Suno stem splitter](https://suno.com/products/stem-splitter)
- Native APIs: forScore face gestures need face-tracking hardware; AirPods head gestures; key-mapped pedals — [forScore face gestures](https://forscore.co/face-gestures/); [forScore support](https://forscore.freshdesk.com/support/solutions/articles/151000204976). Amazing Slow Downer supports a VEC USB foot pedal and MIDI/USB devices — [Softpedia changelog](https://mac.softpedia.com/progChangelog/Amazing-Slow-Downer-X-Changelog-2901.html). Newzik face page turns — [Newzik support](https://support.newzik.com/en/support/solutions/articles/77000572319-turning-pages-with-face-gestures)
- Recording with latency adjustment (needs audio input capture): Tomplay — [Pianist magazine](https://www.pianistmagazine.com/blogs/reviews/4-reasons-why-the-tomplay-app-is-a-great-learning-resource-for-all-types-of-pianists/)
- Network to third-party media: Chordify (YouTube/Deezer/SoundCloud) — [App Store](https://apps.apple.com/app/id1073624757); Chord AI is online only for YouTube/streaming — [App Store](https://apps.apple.com/gb/app/chord-ai/id1446177109)
- Real-time listening-machine tech: Antescofo tempo inference and synchronisation strategies — [Antescofo docs](https://antescofo-doc.ircam.fr/Reference/tempo_inference/)

### Inferences

- For the SDK, the most valuable new host-side services would be (in rough order of value per effort): (1) a markers/named-loops/text-lane layer on media; (2) a bar↔time sync map for media plus score; (3) offline beat and key analysis of the user's file; (4) a "follow" mode for the clock driven by onset/pitch events (wait-for-note, then continuous tempo following); (5) recording takes with latency compensation; (6) host-run ML (stems, chords) outside the sandbox, with results passed in as data. Items 1–4 avoid network and licensing.
- Embedded YouTube can't be analysed (no audio access through the iframe), so Chordify-style "chords for any YouTube video" isn't possible in the SDK even with ML.

### Gaps

- No data found on model sizes for on-device chord or stem models, which would decide whether host-side services are feasible.
- Licensing terms for embedding catalogues (Jamzone, Tomplay) in third-party tools were not researched.
