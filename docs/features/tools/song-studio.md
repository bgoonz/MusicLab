# Song Studio

A tool for learning a song from a recording the musician has: `templates/song-studio.html` (current version in its manifest). Plans and
research: [song-studio.md](../../archive/plans/songs-and-scores/song-studio.md) (16 to 17 December) and
[song-studio-3.md](../../archive/plans/songs-and-scores/song-studio-3.md) (the one-surface layout and the full-score benchmark, 18 December).
Version 5 is the [audit of 18 December](../../log/songs-and-sound/2026-12-18-song-lab-audit.md): audio in, full score out.

## What it does today

One card: the song's name and facts (key, tempo, beats in a bar, bars), what is written (Chords, Lead sheet, Full
score), one Play with the song's waveform, the page, then Speed, Key and Loop. **Stems, Fix timing and Save
are screens that take the page's place** on a press and give it back (Back, or the same button again): nothing is
stacked under anything else.

- **One press in.** Open a song opens the file chooser at once, in Safari too, and the player is drawn only once a file
  is chosen ([why](../../investigations/open-a-song-chooser.md)); Record yourself starts the microphone and ends in a
  written page; Saved recordings lists the musician's takes, loops, and the audio and video in My files. A YouTube link (its sound
  recorded from the tab, kept in memory only) is built but off: the `videoLink` feature waits for Bryan.
- **Listens by itself** (up to the first six minutes): beats and chords first, then every note, each shown as soon
  as it is ready. Either can fail without the other: a hummed tune with no chords is still written down, and chords
  alone still make a chart. When the notes can't be heard the tool says the app's own reason ("Only the chords are
  written down. …"), on the status line and on the empty page.
- **Songs of any length get their notes** (fixed 18 December). The note model's library couldn't cut a recording
  whose length left one of its windows over after sixteens: about one song in sixteen, of any length, got chords
  and no notes, with Lead sheet and Full score shut. `apps/web/src/sandbox/transcription/model-pieces.ts` puts a window of
  silence after such a recording and hears a long one a stretch at a time; the model's answer is the same rows
  ([gotcha](../../gotchas/app-sdk-tools.md)).
- **Audio in, full score out.** The chords show while it listens; when the notes are written the **Full score
  opens by itself**, unless the musician has already gone somewhere (chosen a page, opened a screen, pressed Play
  or a bar). Every page can be opened at any time: one with nothing to show yet says why ("Writing down the
  notes…").
- **Three pages** of one score (`lab.notation.songScore`):
  - **Chords:** the main progression in words, then every bar as a box with its chord under its section's name.
    The bar that is playing is marked and kept in view; press a bar to go there (with a loop on, the loop moves
    there).
  - **Lead sheet:** the page as it prints, melody with chords above.
  - **Full score:** every line in `<lab-sheet>`. From the whole song at once that is a melody and a bass line;
    **above it is the one-press offer to separate the instruments**, which gives each part its own staff: melody
    (the voice), Instruments (the other instruments, when the song is sung), bass and drums.
  - **Play plays the page or the recording** (19 December; Bryan: "it shouldn't play back the original audio").
    Over the lead sheet and the full score a switch says what Play plays: **What is written** or **The
    recording**. Both pages start on What is written (20 December; Bryan: "I want what is written to be the
    default"). The lead sheet plays its chords only (Bryan, 20 December: "it should just play the chords"): each
    chord on an electric piano, struck on its bar and again on each bar line while it lasts, at the written tempo
    and the player's speed (`playChart`, through `lab.sound`). The full score plays its staves as written. While the page plays, the recording's waveform
    is dimmed; leaving the page stops it. A swung song is written in straight eighths and the lead sheet plays
    them swung, the offbeat at two thirds of the beat (`writtenSeconds`, 19 December). The full score's own
    player (`<lab-sheet>`, `packages/sdk/src/score/sheet-timing.ts` `timeSteps`) still plays them straight: it reads
    only the MusicXML, which says "Swing" in words, and would need a swing flag of its own in the SDK.
  - **A band's page plays as the band played it** (31 December): each instrument's notes start when they were heard and last as long as they did
    (`bandPlayed`, `lab.notation.songPerformance(score)`), when the song was separated and each instrument written by itself. Settings, **Playing the score**, has one
    steady tempo instead. A page draws a short note up to the next one, so as printed it plays too long. Notes that last between two thirds
    and one and a half times their true length: 69 to 73 % on the 11 band recordings the rule was found on, better on all 11; 67 to 70 % on other passages of
    the same recordings (+0.1 to +6.1 points, better on 8, worse on 3). A note whose end was heard wrong plays wrong too. Off: `BAND_AS_PLAYED` in `templates/song-studio.html`
    ([rollback](../../rollback.md#band-as-played)).
  - **Written as** sits beside it: Work it out, One line, One instrument playing chords, Piano, A band. It was
    in Settings, where nobody found it. **The musician's choice is kept for the song and wins** (19 December):
    One line, One instrument and Piano are written from the whole recording, and a separation (now, later or
    from an earlier visit) adds no staff to them; its parts are still there to hear in Stems. Work it
    out and A band take the separated parts again. Work it out also tells one instrument playing chords from a
    band by whether anything sounds under a guitar's lowest note (D2); the score's `layout` ("line", "piano",
    "chords" or "band") says what was written, and the staff names follow it. The staves chosen in Settings are kept for the song too.
  - **A staff for every instrument named** (Bryan, 31 December: "if I selected seven instruments, I should see seven
    staffs"), with its name on every line, also when nothing was heard for it: it keeps its rests, and the line under the
    score says so. Until then an instrument with fewer than 8 notes was left out. **Instruments a model can't tell
    apart share one staff**, named for all of them (`with`): in Auto the keys, the guitars, and the tune instruments, each
    group among itself, when only one of them has the notes. Voice, bass and drums always have their own; MuScriptor
    names every instrument. A clef pressed shows and plays its staff alone, again brings all back; a bar pressed moves the
    playing (the page's or the recording's) there, or sets where Play starts.
  - **Chords written** sits beside it when the page is one instrument playing chords: **Each strum** (the
    default: the chord written again each time it is struck, its rests too; `songScore`'s `strums`) or **Held**
    (each chord once, held as long as it lasts). Kept for the song; a change writes the page again at once and
    the loop and the place in the song stay.
- **One instrument is written whole** (19 December). A separation knows voice, drums, bass and everything else,
  so one guitar came back as "bass" (its low strings, louder than the rest) and "other", and the score was a
  line picked out of each half: stray notes. Each separated part now says how loud it is against the recording
  (`level` on `lab.media.transcribe({ stem })` and `analyze({ stem })`). When the voice and the drums are both
  under 3 % (about 30 dB down) the song is one instrument: the whole recording is transcribed once and written
  on two staves (`songScore`'s `layout: "chords"`, staves "Upper staff" and "Lower staff"), and the status says
  so. Before a separation the tool can't tell one chord instrument from a band by its notes, so that stays a
  band until the musician chooses One instrument under Written as.
- **A chord instrument is written as chords** (`packages/sdk/src/song/rhythm/reduce.ts`, 19 December). The note model
  hears a strummed chord as dozens of short pieces with repeats and overtones among them (569 notes in Bryan's
  36 seconds); one by one on a staff they read as noise. So each half bar is weighed: a pitch that sounds for a
  quarter of it, and a third as long as the longest one, is in its chord; three or more are a chord, written
  once and held for as long as the same pitches last (tied over bar lines); a half bar with only the chord's own
  notes (its bass struck alone first, or left ringing) belongs to it; fewer than three is a line, which keeps
  its own notes (a run between two chords). Bryan's take comes out as Gm6 held two bars, Cm with its ninth, D,
  the run down, Gm6 four bars, and so on: 116 signs on the page. Middle C and above go on the upper staff.
- **Notes ring as long as they were heard** (20 December; Bryan: sustained chords with a few moving notes came out
  as two choppy lines). On one instrument's staves a note lasts as long as the model heard it ring, up to where
  its pitch is struck again, and the page ties it under the notes that move (`packages/sdk/src/song/rhythm/ring.ts`,
  `musicxml.ts` `chordsOf`). The lead sheet's tune is the top of what is played (`score.lead`, `topLine`).
- **The page is as tall as the screen has room for** (320 to 640 px on a computer, from `screen.availHeight`; the
  app sizes a tool to its content, so the tool can't ask the window). A phone keeps its own height, and Full
  screen gives the page the whole window.
- **Stems** (a screen; it was Instruments until 20 December. Bryan: "a button that takes me to a screen where I
  can look at the audio file broken up into stems, one for guitar, one for bass, one for piano ... I don't want
  that to get confused with the existing functionality"). Before a song is separated: what the screen is ("Split
  the recording into its instruments: vocals, drums, bass, guitar, piano and the rest ..."), the one-press offer
  with its price and what leaves the device, every reason it can't (a video, over six and a half minutes, the free
  songs used up), and where the app can't separate at all (the iPhone and Android apps too:
  [why](../../plans/phone-apps/app-store-listing.md#app-privacy)), "Separating isn't available here." Under it, **Bring
  out** (bass, middle or treble of the whole song, no separating needed). While it works, the same sentence as
  above the score. After: **a track per part**, Vocals, Drums, Bass, Guitar, Piano and Other instruments (a song
  separated before 20 December, or by a rolled-back service: Vocals, Drums, Bass and Other instruments, "guitars,
  keys and the rest"). Each track has its own **waveform** (a press or drag on it goes to that place in the song;
  the place in the song shows on every track), **Solo** (that part alone, one at a time), **Mute** (everything but
  it, to play it yourself; muting Guitar plays vocals, drums, bass, piano and the rest) and **Save** (that part's
  own file, "Song - Guitar.m4a", at once). A part with nothing in it says **Nothing heard** and can't be pressed.
  Then All parts and Show the full score. Play, Speed, Key and Loop drive what is heard. A song that is one
  instrument says so; with a four-part set it also says why its guitar is in two. A part alone plays its own
  file, so it starts at once; a mix of several is made first (`stems.ts` `stemAlone`, `mixStems`). The musician
  stays where they are while each part is written down again. On a phone each track's name and buttons share a
  line and the waveform goes under them. A recorded take gets the same screen and offer.
- **Fix timing** (a screen, with the page kept under it to show each press): Half tempo, Double tempo, Tap the
  beat, Beats in a bar, Bar line earlier and later, A bar starts here, As heard. A recording can't always say
  these, so the musician does, and the song is written again at once from the same notes. **The fixes are kept
  for the song** and used when it is opened again. (A chord a beat from a bar line is written on it, so a one-beat
  move shows in the notes, not the chord grid.)
  **Tap the beat, with the song playing** gives the beats themselves: each press is the recording's own position
  in seconds (the player's answer, about ten a second, kept up to date between answers, less the output's delay),
  and from six taps in a go `lab.notation.beatsFromTaps` reads the beats of each tapped stretch. The rest of the
  song follows from them (`songScore`'s `grid`, taps held to 45 ms); a later go replaces taps only where it
  overlaps the old ones, so stretches add up, and the taps are kept for the song. **A bar starts here** then
  marks a bar on the beat nearest that second and moves only the bar lines: the tapped tempo and the meter stay.
  Half and Double tempo thin the tapped beats or add midpoints.
  Not playing, four presses still set a tempo. As heard clears the taps too.
- **Save** (a screen): full score, lead sheet and chord chart as PDF (`lab.notation.songChart`, the preview and
  the PDF from one drawing; the full score prints from its sheet, drawn out of sight), MusicXML, and MIDI two
  ways, each with a line saying what it is for and each one press: **MIDI, as written** (every note where the
  page has it, at one tempo) and **MIDI, as played** (when each note was played, a swung eighth late and a strum
  ahead of the beat, over a tempo that follows the song beat by beat). Both come from what the MusicXML is
  made of (`lab.notation.toMidiSong`), so the meter is the score's and a pickup has a bar of its own. An app
  from before `toMidiSong` writes the old 4/4 file and offers only As written.
- **The app's player is folded away** (`lab.media.offer({ compact: true })`): the tool's own Play, waveform, Speed,
  Key and Loop drive it. It comes back by itself for a video's picture, the question before a separation, an error
  or a Play the browser wants pressed on the page; Settings has Show every player control (markers, the speed
  trainer). The tool's Play is started in the same task as the tool's message (`ToolFrame.tsx` `playNow`), because
  Safari counts a press only there.
- **Reading ahead** (25 December): scrolling the chord chart while the song plays keeps it there until **Back to
  playing**, a press on a chord or the waveform, or a stop. The playing bar stays marked. The full score played as
  written does the same (30 December).
- **The bar playing stays on the screen** (30 December; Bryan: "when ... the active bar goes below what is visible on your
  screen it should scroll"). The page follows it to the part of itself that the window shows (`paneSeen`, `showPlaying`), since
  the window can end partway down the page. The full score follows when Play plays what is written; no bar is marked on the
  score or the lead sheet while the recording plays.
- **Loop in bars** (off, 1, 2, 4, 8 bars or this section), shaded on the waveform and the grid. What is written goes
  round the same bars (31 December; not a loop marked in the player itself, "As marked"). **Key** names the
  keys and moves the sound, the chords and the page together.
- **Settings**, in three named groups (19 December; it was one run of fields): The page (title, composer,
  paper), Chords (names as C△7 or Cmaj7, capo, Simple chords, Roman numerals), Staves in the score (melody and
  bass, or the two staves of one instrument; for a separated song the other instruments and the drums), then
  Listen again and Show every player control.
- **One set of bars** for the grid, the loop, the sections and the pages: the written score's. The song ends with
  the bar its last new sound starts in (a last chord ringing on is not a bar).
- **Separating is one press, never by itself.** The app sends a song only on a press in the tool
  (`controller.ts` `#pressedInTool`; a file chooser ends the press), with what leaves the device and what it
  costs beside the button ([rule 9](../../interaction-standard.md#every-page)). When a press can't be counted (the tool
  hadn't the focus, or a script pressed), the player asks; the next press in the tool still sends the song. A song separated before is found on
  the device and written from its parts with nothing pressed.
- **Not yet:** lyrics; correcting one chord by pressing it; a marker that follows the song on the pages.

Any failure leaves the player working: the tool shows the app's sentence and nothing else stops.

## The work goes on after the page is left (31 December 2026)

Bryan asked for it: send a song to be separated and written down, go to another page, and be told there when it is done.

- **What the musician sees.** The opening page, the waits and the offer to separate say that they can go to another page
  and that Practice Lab must stay open. Elsewhere in the app a notice says "Your song is ready", with **Save to My files**
  (one press; **Download**, one zip, when no folder or cloud is chosen) and **Open in Song Studio**, or why it couldn't be
  finished. It never comes over somebody who plays or records or over a full page: it waits for three quiet seconds. Closed
  or missed, nothing is lost: Song Studio opens the song by itself on the next visit.
- **What is saved.** Each separated part (recordings/Song Studio) and the full score as MusicXML (sheet-music/Song Studio).
- **How.** The tool tells the app what is still to come (`lab.media.carryOn`; null when done). `sandbox/media/song-work/`:
  `song-work.ts` keeps every answer by what was asked for, finishes a song whose page was left, and gives the same answers
  to the tool when the song is opened again, so nothing is sent, paid for or counted twice; `hear-song.ts` asks for the same
  things as the tool's own `listen()` (**change both together**); `kept-songs.ts` keeps up to three songs with their sound on
  the device, 30 days; `song-notice.tsx` is the app's one floating notice. Nothing new is stored on a server.
- **Closing or reloading Practice Lab.** Notes the service was already writing are asked after again, with no new ticket.
  When their answer, or the answer to sending the song, was lost on the way, the app gets a pass to the same song from the
  Worker (`/free/notes/again`, `hosted-parts.ts`) and fetches the notes with it, up to about 10 minutes after they were
  finished. A Worker whose ticket names no `song` doesn't do this yet; the app then works as before.
  A separation can't be: its answer comes on the connection that was closed. The notice then says that it wasn't finished.
  While a song is being finished, the app doesn't load a newer version of itself on a page change (`holdPage`).
- **Only on Song Studio's own page**, signed out too. Not as a routine's step, in a changed copy, or for a link's sound.

## How chords are named

`lab.media.analyze` gives, per beat, the pitch classes above, in the bass and (since 19 December 2026) in the
**middle** of the range, E2 to about C5, where a chord's own notes are played. `lab.theory.chordChart`
(`packages/sdk/src/recordings/chord-beats.ts`):

1. picks a root and a plain shape for every beat (major, minor, 7, maj7, m7, m7b5, dim, sus), changes on bar
   lines preferred, exactly as before;
2. then finishes each chord's name from what rang through its whole span in the middle: **6, m6, add9,
   m(add9), 9, m9, maj9, dim7, 7sus4, aug**. A tone is named when it is strong, sounds in three beats of four,
   and nothing else outside the chord sounds beside it. That last test is what tells a guitar holding Gm6 from
   a tune resting on the sixth over plain Gm. A span is split where its colour changes (C, then C6); a bass
   note struck alone before the chord stays part of the chord;
3. spells roots as the key writes them: F#dim7 in G minor, C#m and G#m in E major (they came out as Gbdim,
   Dbm and Abm), C#dim to Dm in C.

The chord types, their tones, the spelling and the symbol are one module, `packages/sdk/src/chords/chord-names.ts`,
shared by all three of the SDK's chord namers since 19 December: `chordChart` (above), `chordTimeline(notes)`
(chords from transcribed notes, `chord-timeline.ts`) and `chordsIn` (what a group of notes struck together
is; it now answers `symbol`, "C", beside tonal's own `names`, "CM"). Each engine keeps its own weights: they
were tuned on different recordings. A tool writes a chord in another key with `lab.theory.chordSymbol(root,
quality, { key, bass, transpose })` instead of a table of its own (the Looper, Loop a Passage and the Transcribe
Helper example each had one).

- **Struck together or a run** (`ring.ts` `gather`): notes within 0.14 s share a place on the page, but never more than
  0.6 of a sixteenth at the song's speed (31 December), or a fast run on guitar or keys is written as pairs. On 336
  GuitarSet clips the fast neighbours joined wrongly went from 62 % to 8 %, and split strums from 2.3 % to 1.3 %.

Simple chords (Settings) takes every seventh, sixth and ninth off again. An app from before 19 December sends
no middle, and its chords keep their plain names. The tempo is settled by how well it holds over two bars, so a
syncopated guitar at 120 no longer reads as 123 with the bar lines drifting half a bar.

## How accurate

Three benches, all silent, all with known answers:

- **A full score, through Song Studio, and back** (`tests/bench/roundtrip/band.ts`, 18 December; Bryan's
  benchmark). Four finished band scores with drum kits (CC0, `tests/bench/roundtrip/scores/`) are played with the
  app's recorded instruments, heard as the template hears them and written down again; a line's grade is the share
  of notes with the right pitch, place and length. **As opened 18 %, after the Fix timing presses 32 %, separated
  66 %** with tempo, meter and bar lines right on four of four (the parts are perfect ones, so 66 % is a ceiling
  until [E30](../../human-tasks.md#e30)). By line when separated: tune 38 %, bass 77 %, drums 84 %.
  `scripts/heavy.sh npx tsx tests/bench/roundtrip/band-report.ts` (minutes the first time, seconds after);
  [results and what they say](../../archive/plans/songs-and-scores/song-studio-3.md#since-then-18-december-later).
- **Written tunes and small pieces** (`tests/bench/roundtrip/report.ts`, 36 clips): 53 % of notes exactly right on
  exact performances, 59 % on human-like ones; a single line's pitches are heard right 96 % of the time. The
  misses are half or double tempo and bar lines, which Fix timing is for. `learn.ts` fits the weights in
  `rhythm.ts` from written tunes.
- **Chord names** (`scripts/bench/chord-accuracy.ts --engine features`, 16 recordings with their charts in
  `tests/fixtures/chords/`; four of them, 13 to 16, have sixths, added ninths, ninths and diminished sevenths,
  added 19 December after Bryan's Gm6 came out as Gm). On the first twelve: root and major/minor right 97.2 % of
  the time, sevenths 95.1 % (unchanged). On all sixteen: the whole name right 90.7 %. A plain chord given a
  sixth or a ninth it doesn't have: 0.3 % of the time on the solo recordings, 0.6 % on the eight band songs
  with a tune.
- **Eight synthetic band songs** (`tests/bench/song/`): the analysis (tempo, key, beats, chords, sections);
  `npx tsx tests/bench/song/report.ts`. `drums-check.ts` there checks that a drum kit helps the writer find the
  bars (seven of seven songs with drums, and now seven without the kit's evidence too), and that the drum detector
  holds on stems it was not tuned on (kick 92, snare 96, hat 96 F).

**Other note models** were measured on 19 December ([report](../../proposals/tools/note-models.md)): Basic Pitch is the
weakest of six on almost every task; a bass model on the separated bass part and a guitar model for one guitar
are the swaps worth making, on the existing service, once their licences are settled
([E31](../../human-tasks.md#e31)).

A separated song is written far better than an unseparated one: the drums say where the bar is and how fast the
beat is (`rhythm.ts`: kick, snare, backbeat), and the bass is heard alone.

## Tests

`packages/sdk/src/song/*.test.ts`, `tests/bench/roundtrip.test.ts`, `tests/bench/band.test.ts`,
`tests/bench/song.test.ts`, `tests/e2e/tools/songs/song-studio.spec.ts` (the score opening by itself, the screens, follow and
jump, loop, key, fix timing kept for the next visit, save with the full score's PDF, a phone's and a tall screen's
fit, Solo and Mute, the four staves, staying in Stems through a separation, Stems' six tracks (offer, one
press, a waveform each, Solo and Mute on Guitar, All parts, Save downloading "Song - Guitar", Nothing heard, a
press on a track's waveform), four tracks from a kept four-part set and from a four-file service (Save asking first
on `/edit`), six tracks on a phone, a recorded take's offer, the sentence where separating isn't available, a song of a length the note
model couldn't take and one over three minutes, and the page as chosen: each strum or held, kept for the next
visit, no staff from the separated parts on one instrument's page, both MIDI files' meter, and nothing sent); `apps/web/src/sandbox/transcription/model-pieces.test.ts` (the same rows in
stretches as in one go). Leaving the page: `song-studio-leave.spec.ts` (the notice, My files, a reload, opened again),
one test in `song-studio.spec.ts` (a separation), and the unit tests in `sandbox/media/song-work/`. Playing is checked in Chromium only: the test
browser's WebKit ends an MP3 in a hidden `<video>` at once ([C26](../../human-tasks.md#c26) for a real iPhone).

## Stems (live 17 December 2026)

With `lab.media.offer({ stems: true })` the player gets an **Instruments** section, closed by default, with a slider for each of the four parts (not the finer three). (In Song Studio the player is folded away, so its Stems screen and the offer above its Full score are where this shows; the player returns for the question when the tool can't ask it itself.) When the
Worker's public offer says stems are set up (`STEMS_URL` and `STEMS_SECRET`; [E27](../../human-tasks.md#e27)) and the
song is audio of at most six and a half minutes, it offers to separate the song: the musician reads that the song
is sent to the separation service and deleted there, and what it costs, and presses the button. **One press does
it** (Bryan, 17 December; [interaction standard](../../interaction-standard.md#every-page) rule 9): a press on a
built-in template's own button (Song Studio's Separate the instruments, on its own page) sends the song at once.
The app checks the press was real (`controller.ts` `#pressedInTool`, as for the file chooser); that says a press
happened in the tool, not on which button, so community, AI-built and edited tools (and the Workshop's
`/edit` page) get the player's own button instead (`ToolFrame.tsx`, only where `openTool` is given). The app takes a ticket (`POST /free/stems/ticket`, App Check), posts the file straight to the
service and gets the parts back (seven since 20 December, below), kept in the browser's private files under the
song's name, size and length, so the next visit uploads nothing (and works signed out or offline). **A song is sent once** (Bryan, 29 December): it
goes on the first press that needs its parts, never just because it was opened, and everything after uses the kept
parts. Opened again, or in a second tab, while it is being separated, it waits for the same parts
(`separateAndKeep`, `separationOf`). Two things still send it again: the same song under another file name, and
the browser having cleared its private files. Until then nothing about stems shows anywhere.

**Limits, no paywall** (Bryan, 21 December 2026; before, 5 free signed out, 10 per account, then 5 cents of credit
a song, [plan](../../archive/plans/songs-and-scores/song-studio.md#decided-stems-behind-credits-bryan-17-december-2026)). Free for everyone, a
UTC day at a time, nothing charged:

| Who               | Songs a day (UTC)                                                                                                                              | Then                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Signed out        | 2 per browser (a random id in localStorage) and per network (IPv4 address or IPv6 /56): clearing the id on the same network doesn't start over | "Sign in for 10 a day, or try again tomorrow"                 |
| Account           | 10                                                                                                                                             | "Try again tomorrow"                                          |
| Everyone together | 50, signed in and out, failed songs too: what bounds the Modal bill                                                                            | "Free separations are used up for today. Try again tomorrow." |

- `POST /free/stems/status` says whether the next song can go (`free` with how many are left today, or `none` with
  the sentence why); the player shows it beside the button and passes it to the tool as `lab.media.stems.message`.
  An app from before 21 December may still send `expect: "credits"` with a ticket request: it is ignored.
- A use is one song separated (a ticket), the step that costs Modal time. Notes written on the device don't count;
  MuScriptor's notes have their own limits.
- Each ticket is a row in `stems_uses` (migration 0022: kind visitor/free, `paid` before 21 Dec; hashed browser id
  and network, never the address). The service reports how each spent ticket ended to `POST /stems/settle` (HMAC of
  the body with the stems secret, within 10 minutes; the first report per ticket is kept): not separated gives the
  person's try back. Only the service's report does that, never the browser. A ticket with no report gives the
  person's own try back after 10 minutes (it was never used, or the report was lost). A song paid for before
  21 December gets its held credit back when reported.
- A person can also take at most twice their songs in tickets a day (4 signed out, 20 for an account), used or not, so that one person can't use
  up everyone's 50: "Too many tries at separating a song today. Try again tomorrow."
- Everyone's 50 a day counts every ticket given, whatever came of it. So failing on purpose doesn't run the GPU for
  free, and if the service's reports ever stop arriving (an old service, a changed Worker address) the cost stays
  bounded. The service logs a report the Worker refuses. Deploy the service before the Worker when both change.
- Only a built-in template can start a separation from a press in it, at most one per song the musician opened
  (a song already separated isn't sent again), with today's count on the player and in the tool before it. Any
  other tool gets the player's own button, so it can't upload a song on a press of its own.
- The limits are Worker settings (`STEMS_VISITOR_PER_DAY`, `STEMS_ACCOUNT_PER_DAY`, `STEMS_ALL_DAILY`;
  `apps/worker/src/config.ts`).

- Code: `apps/web/src/sandbox/media/stems/stems.ts` (ticket, upload, zip, keeping, mixing), `MediaPanel.tsx` (Instruments),
  `media-transcribe.ts` (one stem for `analyze` and `transcribe`), `apps/worker/src/song-studio/stems.ts` (the daily limits),
  `services/stems/app.py`. Tests: `apps/worker/src/song-studio/app-song-studio.test.ts` ("Song Studio stems"), `stems.test.ts` (seven
  files, four, a missing one of the four; a piece of other left out is the whole less it; waveforms and levels;
  the saved file's name), `packages/protocol/src/media/media.test.ts`, `packages/sdk/src/recordings/media.test.ts`,
  `services/stems/test_ticket.py` (which files the zip holds), and `tests/e2e/tools/songs/song-studio.spec.ts` (one press on the template's page, the
  player's button on `/edit`; they run only with `E2E_FREE_API=https://free.test`, since the test app has no
  Worker address otherwise; the release checks run them that way by themselves).
- The app asks the Worker whether it can separate songs when a tool first offers it. A song that opened before
  the answer came is looked at again when it does (`MediaPanel.tsx`), so the offer is never missing.
- Playing: the parts at their levels are mixed into one WAV that the player's own element plays; all at full is
  the original file again, and one part alone at full is that part's own file (nothing decoded, so it plays at
  once: about 35 ms on a 3.5 minute song).
- For tools: `lab.media.stems` (with `parts: [{ name, level? }]` once separated), `separate()`, `setStems()`
  (guitar, piano and rest play at other × their own level), `stemPeaks(part)` (a part's waveform, shaped like
  `peaks`, worked out once per song in the app from the kept files), `saveStem(part)` (that part's own file to the
  device: only from a press in the tool, with "export"; at once in the app's own templates, after the app's own
  question in any other tool; on the phone apps through the share sheet, as every save), `transcribe({ stem })`,
  `analyze({ stem })`; `lab.notation.songScore(..., { melodyNotes, bassNotes, otherNotes, drums })`. An app from
  before `parts` gives four parts, no waveforms and no Save, and Song Studio shows four tracks without Save.
- Song Studio writes the melody from the vocals (from the other instruments when nobody sings), the bass from the
  bass, and a drum part from the drums. When the song is sung, the other instruments get a staff of their own
  (`songScore`'s `otherNotes`: placed on the beat the other lines and the drums set, with no say in it, so the
  benchmark's bars and lines are unchanged). Chords stay on the whole mix (no gain measured without drums).
  A page the musician chose as one instrument (One line, One instrument, Piano) takes none of this: a separation
  arriving then doesn't write the page again or stop what plays.
- Older phone apps: every field is optional on the wire; they have no stems and behave as before.

**The model: BS-RoFormer-SW, six parts** (live since 21 December 2026, 00:45 UTC, Modal `practice-lab-stems` v8;
Demucs is gone). Bryan asked on 20 December for "one for guitar, one for bass, one for piano, one for each of the
instruments", accepted that the community weights state no licence ("I'm willing to tolerate the risk on the
unclear licensing"; the model code is MIT), and after a side-by-side listen on his neo-soul backing track called it
"way, way better" than Demucs and asked for Demucs to go entirely. On the band songs its bass is 7–17 dB SDR against
Demucs's 1–5. The model, the Mac setup and deploying: [services/stems/README.md](../../../services/stems/README.md).

The service sends seven files: `vocals`, `drums`, `bass` and `other`, where `other` is the model's guitar + piano +
other added before encoding (so the four still make the whole song, and transcription and older apps read exactly
the names they know), and `guitar`, `piano` and `rest` (the model's "other"). The app takes the three only when all
are there. A set kept in a browser from before 21 December has four files and opens and plays as before; that is
why the app still reads four. Kept sets store all seven. Song Studio's score still comes from the four (the melody
from `vocals`, the other instruments from `other`). The seven AAC files are encoded side by side (the GPU container
has 4 CPUs for it).

**The list in Settings** (Bryan, 31 December): Settings → Your data → Separated songs shows every set kept, with its name, date and
size, the total, and a Delete with Undo. `apps/web/src/sandbox/media/stems/stored-songs.ts` reads the same folders; nothing is deleted by
itself. A set's folder has a `song.json` with its name since then (a set from before gets one when it is next opened; until then
the name is read off the folder). Deleting marks the folder, so it is out of the list and not opened again, and its files go once no
page has them open (a Web Lock). A song whose result waits in the "ready" notice can't be deleted until it is opened, saved or closed.
From **500 MB** (about twenty songs of four minutes, at 6 MB a minute) or with under 100 MB left for the site, Settings and Song
Studio's offer to separate say so. Clear this device (signed in) deletes them too, but one whose result waits. Delete account leaves them, and says so.

- Measured 20 December on the T4: a 6.5-minute song 105 s from cold, 88 s warm (57 s separating, 22 s encoding),
  under the front door's 140 s; the zip 41 MB. A 2-minute song 43 s from cold on the live app. `Stems.run` logs
  both times (`modal app logs practice-lab-stems`).
- A development build can separate on the Mac instead of the service: `localStorage["practice-lab:local-stems"] =
"1"` with `services/stems/local_server.py` running (`apps/web/src/sandbox/media/stems/local-stems.ts`).
- Roll back: [docs/rollback.md](../../rollback.md) (the 21 December stems row).

**The service** ([E27](../../human-tasks.md#e27), [log](../../log/songs-and-sound/2026-12-17-e27-stems.md)). BS-RoFormer-SW (above; Demucs
htdemucs until 21 December) on one T4 GPU
at Modal, app `practice-lab-stems` in Bryan's workspace `bryan-guner`, at
`https://bryan-guner--practice-lab-stems-stems-web.us-east.modal.run/separate` (also `stemsOrigin` in `deploy.json`
and the site's CSP `connect-src`). It scales to zero, waits 30 s after a song for the next one, runs at most two
GPUs, refuses songs over 6.5 min (2 s leeway) or 60 MB, takes each ticket once and keeps nothing of ours (Modal itself can keep a Function's inputs and outputs for up to 7 days, by its security page). A small CPU
front door (`stems_web`) checks everything first: the ticket's signature and expiry, that it hasn't been spent (a
shared `modal.Dict`, `practice-lab-stems-spent`), the size, that the file is audio and its length (ffprobe). Only then
does it call the GPU (`Stems.run`), so a fake ticket, junk or a song too long never wakes a GPU (checked live: after
five such requests the only container running had no GPU). Big WAVs on slow connections can pass the 150 s limit
(a 58 MB WAV took 128 s from this Mac); the front door then answers "Separating took too long" at 135 s.

- Measured 17 Dec with Demucs (BS-RoFormer's times are above): a 36 s song about 25 s in the app; a 30 s song 15 s warm; a 6.5 min song 121 s from cold
  (Modal's web limit is 150 s); cold start about 11 s. The parts line up with the song to the sample.
- Cost: about half a cent for a short song, about 2 cents for a typical 3 to 4 minute one (GPU time plus the 30 s
  wait); at most about 3 cents for the longest (worked out for Demucs; BS-RoFormer's 6.5-minute song is about 105 s
  of T4, about the same). Modal's Starter plan gives $30 credit a month and the account's spend
  limit is $20 a month, so the service can never cost more than $20 a month out of pocket. `STEMS_ALL_DAILY`
  (50 songs a day, about 1,500 a month) at 2 cents is about $30 a month, inside the credit plus the limit.
- Change it: edit `services/stems/app.py`, `modal deploy services/stems/app.py` (the CLI is `~/.local/bin/modal`;
  see [setup](../../setup.md#stems-service-modal)). Cost: `modal billing report --for today --show-resources`.
- Turn it off for everyone: `npx wrangler secret delete STEMS_URL` in `apps/worker` (the Worker then offers no stems);
  `modal app stop practice-lab-stems` stops the service itself.
- The shared secret is in Modal (secret `stems`), the Worker (`STEMS_SECRET`) and the Mac's Keychain
  (`practice-lab-stems-secret`), so it can be set again without anyone reading it.

## Notes by MuScriptor: the instruments named (live 20 December 2026)

Bryan, 20 December 2026: Song Studio to use whatever did best on the benchmarks, keeping the separation for
hearing and practising each part. On the eight band songs that was MuScriptor medium told the song's instruments:
whole-mix note F1 0.73 (Basic Pitch 0.41), the bass part 0.94 and the melody 0.75, with nothing separated
([tests/bench/band/README.md](../../../tests/bench/band/README.md)). On one guitar alone the usual way did as well
or better ([../../tests/bench/guitarset/muscriptor.md](../../../tests/bench/guitarset/muscriptor.md)), so it is used
for a band only.

MuScriptor's weights are CC BY-NC 4.0. Kyutai gave Practice Lab permission on 20 December 2026, a plain yes with no
conditions (Bryan); the page credits "Notes by MuScriptor (Kyutai, Mirelo)" anyway. The service, its cost and the
off switch: [services/transcription/README.md](../../../services/transcription/README.md). The separation is
unchanged: it gives the sound of each part (Stems: Solo, Mute, Save, slowed down); MuScriptor gives only notes.

- **Bars and key of a page with the instruments named** (31 December 2026): the note service hears beats and bar lines
  as well (`grid`). Where its beats are the page's own, its bar lines say which beat starts a bar, and three beats to the
  bar when it counts three and the page counted four; anywhere else the page's reading stands (`withHeardBars` in `rhythm.ts`, given
  as `songScore`'s `heard`). The key heard in the sound gives way to the signature that suits the written notes best only when that
  saves an accidental on more than one note in twenty (`keyForNotes` in `key.ts`). A song whose bars were moved by hand before this
  keeps them where they were put (`fix.listened`). Measured with the true notes of 138 songs, 11 of them band recordings: bar lines right on 110
  (103 before), none made wrong; key right on 87 of 112 other guitar recordings (69 before). With the models' own notes: the same two
  band recordings put right, the key on 23 of 24 guitar clips (21 before), and 7 accidentals in 100 notes instead of 12 on the band
  recordings. Not solved: 2/4 is written as 4/4, 6/8 mostly as 3/4 or 4/4, and a piece in free time stays a guess. There was no band
  recording in 3/4 or 6/8 with known bars to try: those songs were made from the app's own sounds.
- **Where it runs:** on Song Studio's own pages, and as a routine's step while it is the site's own template, unchanged
  (`templateSource`, never its name). An edited copy, the `/edit` page and any other tool write the notes the usual way
  (`ToolFrame.tsx`: `openTool` or `ownTemplate`).
- **Who gets it:** everyone, signed in or not, free up to a monthly budget (`NOTES_MONTHLY_MAX` songs, the Worker's
  `notes.ts`), with brakes: songs a day for everyone together, per account or browser, and per network. When the
  Worker says no, the song is written the usual way and the status says why. A development build can use MuScriptor
  on the developer's own computer instead (`localStorage["practice-lab:local-parts"]`, `local-parts.ts`), and there Settings has **Who writes each
  part**: Auto, or another model ([how](../../../services/transcription/README.md#a-model-for-each-part-30-december-2026-never-deployed)).
- **A model for each part of a separated song** (31 December 2026, only while the Worker has `NOTES_PARTS = "1"`): Tsumugi writes the keys, the tune and the bass, Dettato the guitar, MuScriptor
  the voice (Dettato where it hears no singer) and the drums. A model that fails is replaced by MuScriptor, and the page says so. Every song then counts as twelve: 166 a month, 16 a day.
  **The guitar is checked** in a song with a singer: a note stays only if Tsumugi, or MuScriptor in the whole song, heard it too. That leaves out about a quarter of the wrong notes
  on the page and 1 to 2 right ones in 100 ([measured](../../../tests/bench/specialists/README.md#a-second-model-for-the-guitar-31-december-2026)). If the check can't be made, every note stays.
  [Why these, the licences and the cost](../../plans/songs-and-scores/song-studio-transcription.md#release-a-model-for-each-part); [off again](../../rollback.md#notes-models).
- **A piano playing alone** (built 31 December 2026, only while the Worker has `NOTES_PIANO = "1"`; off until Bryan has tried it): on **Written as: Piano, two hands**, a box
  says what is sent and what Modal can keep, and **Write it more accurately** sends the recording. Dettato writes it. Without the press nothing is sent and the page is written on the
  device, as before; so it is, with the reason in the status, when the service can't. A recording from a link is never offered it. It counts as three songs of the month's budget
  (`NOTES_PIANO_COST`), one of the person's day. On 12 piano recordings 98.6 % of the notes' starts were right, against 63 % on the device ([numbers](../../../tests/bench/specialists/README.md)).
  Ticking only Piano in the opening question still has MuScriptor or the device write it, not Dettato. [Off again](../../rollback.md#notes-piano).
  - **Its beat, key and hands** (31 December, after Bryan tried it: "I think the problem was the length of the notes"): the notes were right and the bar lines were not. `piano-beat.ts` now finds
    the bar lines, tempo and time signature from the notes themselves with the beats the service hears (Beat This!), following a player who speeds up and slows down; the key is the one that needs
    the fewest accidentals; each hand's chords share one length. Only this page uses it (`songScore`'s `piano` option). Taps and a chosen time signature still win.
  - **Measured** (notes in the right place in the bar, half or double values allowed): on 54 takes of scores the rules had never seen, 21 % before, 54 % now; note lengths 28 % and 61 %. Those takes
    are the repository's scores played by invented players. On the 12 real recordings, which the rules were tuned on, 20 % and about 86 %. **About one page in five that
    seems sure is still wrong**, so every page asks for its time signature and bar lines to be checked by ear, and says that the beat wasn't clear where the two best readings are close. A higher bar for "sure" was tried
    on the same kept-aside pages (twice as high: 5 wrong of 21, against 6 of 32) and so was asking the beat tracker to agree (5 wrong of 22, though 0 of 25 on the pages it was chosen on): neither helps, because in pieces such as
    Schubert's Ave Maria the notes and the tracker agree on the same wrong reading. Nine pop and band piano parts without a printed score have only been looked at, not marked.
  - **Play** (What is written) keeps the player's own timing and how long each note was held, so it sounds like the recording and not like a metronome (`lab.notation.songPerformance`, `<lab-sheet>.play({ performance })`). Every note plays equally firmly:
    so were the two test songs Bryan chose this from, 31 December ("These were the best one"). Settings has **At one steady tempo** instead. The cursor, the loop, the speed and the key work with both.
- **Limits** (`apps/worker/wrangler.toml`, 0 in the first turns the service off): 2,000 songs in 30 days for everyone
  (`NOTES_MONTHLY_MAX`), 200 in 24 hours for everyone (`NOTES_DAILY_MAX`), 4 per account or signed-out browser
  (`NOTES_PER_DAY`) and 8 per network signed out (`NOTES_NETWORK_DAILY`). These two count whole songs, also with a model for each part (15 and 30 until
  31 December; [back again](../../rollback.md#notes-per-person)). Each ticket is a row in D1 `notes_uses`
  (hashes only, nothing about the song); the service reports how it ended to `POST /notes/settle`. A song that gave no
  notes doesn't count against the person, up to as many again as their limit; it does count for everyone's month and day.
- **Fetching the notes again:** the service deletes the recording when it is written and keeps the notes about 10
  minutes, for an app whose connection dropped ([how](../../../services/transcription/README.md#how-it-runs)).
- **Asked as a song opens:** "What's playing in this song?" lists the instruments; **Write it down** has MuScriptor
  write them, **Not sure: the usual way** (or Escape) doesn't. The beat and chords are found meanwhile; the notes
  wait for the answer. Asked once a song (kept with it); Settings' **Instruments in the song** changes it after.
- **The score:** a part per instrument named, written as that instrument's part is (`song/instruments.ts`): top
  to bottom the tune, guitars, keys, bass, drums; a guitar and a bass guitar an octave above how they sound, a
  keyboard on two staves, a guitar's line over what rings under it as two voices, the drums' hands over the kick.
  Each part names its instrument in the MusicXML (General MIDI program and MusicXML sound), so MuseScore opens it
  as that instrument. Settings' **Staves in the score** lists the instruments to leave out. Swung sixteenths are
  written straight with a "Swung 16ths" mark.
- **Played as written:** each part on the app's own sound for its instrument, the drums on the sampled kit
  (`sheet-sounds.ts`, for any MusicXML). Tapping a staff shows it alone and plays it alone (as written; from the
  recording, its separated part when the song is separated).
- **Played as loud as it was** (30 December; Bryan: "if the guitar was loud in the recording at a certain point, it should
  be loud in the playback of the notes"). MuScriptor gives no loudness, so every note played alike. In a separated song
  the app now measures each note's in its own part, over its first 0.3 s (`part-loudness.ts`; a chord's notes share its
  sound; an electric piano or organ missing from the piano part is read from the rest). `songScore` keeps the parts' balance
  and evens it a little (20 dB apart plays 14 apart, `balance`), `toMusicXML` writes it as each note's `dynamics`, and
  `<lab-sheet>` plays by that (`sheet-loudness.ts`), only in a score that names Practice Lab as its writer
  (`software`): an imported score plays as it always has, whatever `dynamics` it carries. It is never `velocity`, which the page is written from: the page is
  the same, note for note. The MIDI as played has it too. **Not separated:** every note plays alike, as before. The lead
  sheet's chords do too.
- **On the wire** (all optional): `TranscribeRange.instruments` (MuScriptor's group names,
  `MEDIA_PART_INSTRUMENTS`); `Transcription.parts`, `drums` and `grid`; a note's or hit's `loudness`; init `mediaParts`, said when the Worker's
  public offer has `notes` (asked as the app loads) or the developer's switch is on. An answer that comes after the tool
  started is sent on as input `media-parts` (`sendMediaParts`): a song still being written down is then asked about,
  unless the musician is playing it or busy elsewhere in the tool, when the list waits in Settings. `media-transcribe.ts` sends the
  decoded whole song (mono, 22,050 Hz) as one WAV; `hosted-parts.ts` takes a ticket, sends it, and asks after the
  job every few seconds.
- **Not done yet:** its own beat grid for the bars, a tab from its guitar part, staccato marks, and real-recording
  benchmarks.
- Tests: `apps/web/src/sandbox/transcription/hosted-parts.test.ts`, `local-parts.test.ts`, `media-transcribe.test.ts`,
  `packages/sdk/src/song/song.test.ts` (the named parts, beams, voices, octaves, swung sixteenths),
  `packages/sdk/src/score/sheet-sounds.test.ts`, `sheet-loudness.test.ts`, `part-loudness.test.ts`, the Worker's `app-song-studio.test.ts` ("Song Studio notes"), and four in
  `tests/e2e/tools/songs/song-studio.spec.ts` (the service with a stand-in Worker, run with `E2E_FREE_API`; the developer's
  switch; the dialog, staves and a staff tapped; and no trace of it when off).
