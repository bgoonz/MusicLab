import type { ToolGuide } from "../types";

export default {
  intro:
    "Song Studio listens to a recording and writes it down: the chords bar by bar, a lead sheet with the melody, and a full score. It can also split the song into its instruments, slow it down, loop any bars and move it to another key. This guide shows how to go from a file to a page you can play from, and how to correct what a computer gets wrong.",
  start: {
    title: "From a recording to a page",
    steps: [
      "Press **Open a song** and choose an audio or video file from your device. To play or sing something new, press **Record yourself**.",
      "If it asks what is playing in the song, tick every instrument you hear and press **Write it down**. That sends the song to a service. To keep it on your device, press **Not sure: the usual way**.",
      "Read along in **Chords** while it works. The chords come first, then the notes. The full score opens when it is ready.",
      "Press Play and follow the bars. Press any bar to go there.",
      "If the bars don't fit the music, press **Fix timing**. **Half tempo** or **Double tempo** is often all it needs.",
      "Set **Speed** to 75% and **Loop** to **4 bars**, and play along. When the page looks right, press **Save**.",
    ],
    after: [
      "Treat the page as a good first draft. Clear recordings with few instruments come out best. Check the chords and notes by ear before you rely on them.",
      "On a computer, the left and right arrow keys move back and forward in the song.",
    ],
  },
  controls: [
    {
      title: "Getting a song in",
      items: [
        {
          name: "Open a song",
          text: "Opens a file you have. The tool listens to the first six minutes. **Another song**, at the top of the page, takes you back to this choice.",
        },
        {
          name: "Record yourself",
          text: "Records through the microphone until you press **Stop and write it down**. Good for a tune you hum or a part you made up.",
        },
        {
          name: "Saved recordings",
          text: "Appears when you have some. It lists takes and loops you kept in other tools, and the audio and video in My files.",
        },
      ],
    },
    {
      title: "The three pages",
      items: [
        {
          name: "Chords",
          text: "One box for each bar, under the name of its section, such as verse or chorus. The main progression is written out above. The line at the top of the tool gives the key, tempo, beats in a bar and number of bars.",
        },
        {
          name: "Lead sheet",
          text: "The melody with the chords above it, as it will print.",
        },
        {
          name: "Full score",
          text: "All the lines that were written down. From a whole song that is usually a melody and a bass line. If you named the instruments, each gets a staff with its name, even when nothing was heard for it. Instruments the tool can't tell apart share one staff, named after all of them. Press a clef to see and hear that staff alone, and again to bring the others back. Press anywhere else on a staff to go to that bar.",
        },
        {
          name: "Play plays",
          text: "Above the lead sheet and the score. **What is written** plays the page, so you can hear whether it is right. On the lead sheet that is the chords alone. **The recording** plays the song itself.",
        },
        {
          name: "Written as",
          text: "Tells the tool what kind of music it is: **One line: a voice, a tune**, **One instrument playing chords**, **Piano, two hands**, or **A band, or a singer with chords**. **Work it out** lets the tool decide. If a guitar alone comes out as a band, change it here. For a piano alone, choose **Piano, two hands**. If the box **More accurate piano notes** is there, **Write it more accurately** sends the recording to a service that hears a piano better than your device can.",
        },
        {
          name: "Chords written",
          text: "For one instrument playing chords. **Each strum** writes a chord every time it is struck. **Held** writes it once, for as long as it lasts.",
        },
        {
          name: "Smaller and larger",
          unnamed: true,
          text: "**−** and **+** change the size of the music.",
        },
      ],
    },
    {
      title: "Playing and practicing",
      items: [
        {
          name: "The waveform",
          unnamed: true,
          text: "A picture of how loud the song is. Press or drag to go to another place. The bars you loop are shaded.",
        },
        {
          name: "Speed",
          text: "From 25% to 150%. The pitch stays the same.",
        },
        {
          name: "Key",
          text: "Moves the song up or down by as many as six half steps. The sound, the chords and the written notes all move together, so a singer can find a comfortable key.",
        },
        {
          name: "Loop",
          text: "Repeats 1, 2, 4 or 8 bars, or **This section**. Press a bar in **Chords** to move the loop there.",
        },
        {
          name: "Back to playing",
          text: "Appears when you scroll ahead to read while the song plays. Press it to go back to the bar you hear.",
        },
      ],
    },
    {
      title: "Stems: each instrument alone",
      items: [
        {
          name: "Separate the instruments",
          text: "Splits the recording into vocals, drums, bass, guitar, piano and the rest. It takes about a minute, up to two for a long song, and you can go to another page of Practice Lab meanwhile. It works on audio of up to six and a half minutes, free for a few songs a day. The song is sent to a service for this. Afterward the score is written again from the separate parts, which is usually much closer.",
        },
        {
          name: "Solo",
          text: "Plays only that part. Solo more than one to hear them together, such as bass and drums.",
        },
        {
          name: "Mute",
          text: "Leaves a part out, so you can play it yourself with the rest of the band.",
        },
        {
          name: "Save",
          text: "On a track, saves that part as an audio file.",
        },
        {
          name: "All parts",
          text: "Clears every Solo and Mute. **Show the full score** goes back to the notes.",
        },
        {
          name: "Bring out",
          text: "Shown before a song is separated. Makes the **Bass**, **Middle** or **Treble** of the whole recording stand out. It is quick, and nothing is sent.",
        },
      ],
    },
    {
      title: "Fix timing",
      intro:
        "Each press writes the song again, and the fix is kept for that song.",
      items: [
        {
          name: "Half tempo",
          text: "For a song counted twice too fast. **Double tempo** is for one counted twice too slow.",
        },
        {
          name: "Tap the beat",
          text: "Press Play, then tap along with the song. After six taps the bars follow you. Tap again in other places if the tempo changes. When the song isn't playing, four taps set the tempo.",
        },
        {
          name: "Beats in a bar",
          text: "**4/4**, **3/4**, **2/4** or **6/8**. **As heard** leaves it to the tool.",
        },
        {
          name: "A bar starts here",
          text: "Pause the song on the first beat of a bar, then press this. The bar lines move to fit. **Bar line earlier** and **Bar line later** move them one beat.",
        },
      ],
    },
    {
      title: "Save",
      items: [
        {
          name: "Full score, PDF",
          text: "Pages to print. **Lead sheet, PDF** has the melody and chords, and **Chord chart, PDF** the chords alone, four bars to a line.",
        },
        {
          name: "MusicXML",
          text: "The score as notes you can change in MuseScore, Sibelius or Dorico. You can also open it in the [score player](/guides/musicxml-score-player-guide).",
        },
        {
          name: "MIDI, as written",
          text: "The notes where the page has them, at one steady tempo. **MIDI, as played** keeps the timing of the recording, its swing and its changes of tempo.",
        },
      ],
    },
    {
      title: "Settings",
      items: [
        {
          name: "Title",
          text: "Printed at the top with the **Composer**. **Paper** is **Letter** or **A4**.",
        },
        {
          name: "Chord names",
          text: "**Cmaj7, Cm7** or the jazz signs **C△7, C-7**. **Roman numerals** shows each chord's place in the key as well.",
        },
        {
          name: "Capo",
          text: "Names the chords as the shapes you play with a capo on frets 1 to 7. The full score and MusicXML still name them as they sound.",
        },
        {
          name: "Simple chords",
          text: "Leaves out sevenths, sixths and ninths. Turn it on when you are learning a song for the first time.",
        },
        {
          name: "Staves in the score",
          text: "Choose which staves to write: **Melody**, **Bass**, and the others when there are more. At least one stays on.",
          settings: ["lines"],
        },
        {
          name: "Instruments in the song",
          text: "The same list you may be asked about when you open a song. Change it here if you forgot one. With two or more ticked, a change sends the song to the service again.",
        },
        {
          name: "Listen again",
          text: "Starts the listening over.",
        },
        {
          name: "Show every player control",
          text: "Brings up the app's own player, with markers and a speed trainer. **Add the sections as markers** then puts the verses and choruses on its waveform.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to learn a song with it",
    body: [
      { h2: "Learn the chords one section at a time" },
      "Stay in **Chords** and turn on **Simple chords**. Set **Loop** to **This section** and press a bar in the chorus. Play one strum on each chord change at 75%, and listen for whether your chord fits the recording. If one sounds wrong, trust your ear and try another chord from the same key. Then learn the verse the same way, and turn **Simple chords** off again.",
      { h2: "Take the place of one player" },
      "Separate the song and press **Solo** on your instrument. Loop four bars, slow them down, and sing the part before you play it. When you have it, press **Solo** again to turn it off, then press **Mute** on the same track. Now the band plays and your part is missing. Bring the speed back up in small steps.",
    ],
  },
  questions: [
    {
      q: "How accurate are the chords and notes?",
      a: "They are estimates. Chords are usually closer than notes, and a separated song is written better than a whole mix. Dense recordings, distortion and loose timing make it harder. Use **What is written** to hear the page and compare it with the song.",
    },
    {
      q: "Is my song uploaded?",
      a: "Not when you just open it. The usual way works on your device. The song is sent only when you press a button to separate it, press **Write it more accurately** for a piano, or name two or more instruments to have each written apart. What the service keeps, and for how long, is in the [privacy policy](/privacy).",
    },
    {
      q: "Can I leave the page while it works?",
      a: "Yes, once the song is being separated or its notes are being written, as long as Practice Lab stays open. When it is done, a message says **Your song is ready**. You can open it in Song Studio or save it from there.",
    },
    {
      q: "Where are my separated songs kept?",
      a: "On this device, so they open at once next time. The app's Settings page lists them with their size, and you can delete the ones you are done with. A deleted song has to be separated again before you can hear its parts.",
    },
    {
      q: "Why is the tempo double or half what I expect?",
      a: "The same music can be counted at 60 or 120, and a recording doesn't say which. Press **Half tempo** or **Double tempo** in **Fix timing**.",
    },
    {
      q: "Can I use a YouTube link?",
      a: "Not here. This tool needs a recording you have on your device. To practice with an online video, see [how to slow down and loop part of a song](/guides/slow-down-and-loop-a-song).",
    },
    {
      q: "Can I correct a single chord or note?",
      a: "Not in this tool. Save **MusicXML** and change it in a notation program.",
    },
  ],
  tech: [
    "Song Studio is one HTML file. It never holds your recording. The app around it opens the file, plays it and listens to it, and the tool asks for what it needs through the Practice Lab SDK.",
    { h2: "Playing the song: `lab.media`" },
    "`lab.media` lets the tool start, stop, slow down, transpose and loop a file that stays with the app. Slowing down stretches the sound without lowering it. Moving the key does the opposite: it changes the pitch and leaves the speed.",
    { h2: "Hearing the beat and the chords: `lab.media.analyze`" },
    "The app measures how much of each of the twelve notes sounds on every beat, separately for the bass, the middle and the whole range. `lab.theory.chordChart` picks the root and the kind of chord that fit best, and prefers changes on bar lines. It then looks at what kept ringing in the middle range to add a sixth, a seventh or a ninth. Bars that repeat are grouped into sections, which are named by their order, how often they return and how loud they are.",
    { h2: "Hearing the notes: `lab.media.transcribe`" },
    "The usual way runs Basic Pitch, a small neural network from Spotify, on your own device. If you name the instruments, larger models on a server write them instead. They are told which instruments to expect, which makes the notes much more accurate. The tool credits the models beside the list.",
    { h2: "From notes to a page: `lab.notation.songScore`" },
    "A heard note begins at a time in seconds. A written one needs a place in a bar. `songScore` works out the beat, the meter and where bars start, then moves each note to the nearest sensible place. If there are drums, the kick and snare help it find beat 1. Your presses in **Fix timing** go in here, so the notes don't have to be heard again. With **Tap the beat**, `lab.notation.beatsFromTaps` turns your taps into the beats that everything else is placed on.",
    { h2: "Separating the instruments: `lab.media.stems`" },
    "A neural network on a server with a graphics card pulls the mix apart and sends back one sound file for each part. Your browser keeps them, so the next time you open the same song they are already there. Each part is then written down by itself, which is easier than finding a bass line inside a full mix.",
    { h2: "Pages and files: `lab.export`" },
    "The score is kept as MusicXML, a text format for notation. `<lab-sheet>` draws it, and the PDF is printed from that same drawing. The MIDI files come from the same notes, once with the written timing and once with the timing that was heard.",
  ],
} satisfies ToolGuide;
