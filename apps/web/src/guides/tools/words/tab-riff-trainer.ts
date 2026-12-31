import type { ToolGuide } from "../types";

export default {
  intro:
    "Tab Riff Trainer plays a guitar or bass riff in a loop while the tab lights up and each note falls onto its string and fret. Use one of the riffs that come with it, open a tab file, or write your own by pressing the neck. This guide explains how to loop the hard bars, how to raise the tempo, and what every button does.",
  start: {
    title: "How to practice a riff",
    steps: [
      "Choose a riff from the menu. Six are for guitar and two are for bass.",
      "Lower the tempo with **−** until you are sure you can play every note.",
      "Press **Start**. You get four clicks, then the riff begins. Play each note as it lands on the neck.",
      "Tap a bar in the tab to loop only that bar. Tap another one to loop everything between them.",
      "When it feels easy, choose a **Speed up**, such as **+2 BPM every loop**.",
      "Press **Stop** to finish. The line under the tab says how many loops you did and your best tempo.",
    ],
    after: [
      "New to tab? Each line is a string, and the bottom line is the thickest one. The number is the fret to press, and 0 means the open string.",
      "On a computer, Space starts and stops the riff.",
    ],
  },
  controls: [
    {
      title: "Choosing a riff",
      items: [
        {
          name: "Practice",
          text: "For playing along with a riff.",
        },
        {
          name: "Write my own",
          text: "For writing tab. It opens the tab you wrote last, or an empty one.",
          settings: ["custom"],
        },
        {
          name: "Open a file",
          text: "Reads Guitar Pro, MusicXML and text tab. If the file has several parts or many bars, you choose the part and the bars above the tool.",
        },
        {
          name: "The riff menu",
          unnamed: true,
          text: "Lists **My tabs** and the **Practice riffs**: a pentatonic scale shape, a chromatic warm-up, hammer-ons and pull-offs, bends, power chords, palm muting and two bass lines. A passage from a file is listed as **Your score**.",
          settings: ["riff"],
        },
        {
          name: "Edit a copy",
          text: "Copies the riff to **My tabs**, where you can change it. The original stays as it was.",
        },
      ],
    },
    {
      title: "Practicing",
      items: [
        {
          name: "The tab",
          unnamed: true,
          text: "Tap a bar to loop it, and a second bar to loop from one to the other. Tap a looped single bar again to end the loop. The bar being played is shaded.",
        },
        {
          name: "Play all bars",
          text: "Ends the loop and goes back to the whole riff.",
        },
        {
          name: "Start",
          text: "Plays the riff or the loop again and again, after a one-bar count-in, until you press **Stop**.",
        },
        {
          name: "The tempo",
          unnamed: true,
          text: "From 40 to 240 BPM. Press **−** or **+**, hold one to keep it moving, or type a number. While the riff plays, a new tempo waits for the next loop. For a song from a file that gives its tempo, you also see how close you are to full speed.",
          settings: ["bpm"],
        },
        {
          name: "Click",
          text: "A metronome click on each beat, louder on beat 1.",
        },
        {
          name: "The sound of the riff",
          unnamed: true,
          text: "**Riff: acoustic**, **Riff: clean electric**, **Riff: crunch** or **Riff: lead, with delay**. Choose **Riff: silent** to play it alone over the click. Bass riffs always use a bass sound.",
          settings: ["sound"],
        },
        {
          name: "Speed up",
          text: "Raises the tempo as the riff loops: **+2 BPM every loop**, **+5 BPM every 2 loops**, **+5 BPM every 4 loops** or **+10 BPM every 4 loops**. It goes up to 240 BPM. For a song from a file, it stops at the song's own tempo if you began below it.",
        },
        {
          name: "The falling notes and the neck",
          unnamed: true,
          text: "Each note falls toward its place on the neck and lands when it is due. The number on it is the fret. The place to press lights up while it sounds.",
        },
      ],
    },
    {
      title: "Writing your own tab",
      items: [
        {
          name: "The instrument menu",
          unnamed: true,
          text: "**Guitar**, **Drop D** (a guitar with its lowest string tuned down to D) or **Bass** with four strings. If you change it later, your fret numbers stay where they fit.",
        },
        {
          name: "New tab",
          text: "Starts an empty tab.",
        },
        {
          name: "The note lengths",
          unnamed: true,
          text: "**Whole**, **Half**, **Quarter**, **Eighth** or **16th**, and **Dotted** to make a note half as long again. Choose the length, then press the neck to add the note. Bar lines come by themselves, every four beats in a new tab.",
        },
        {
          name: "Rest",
          text: "Adds a silence of the chosen length.",
        },
        {
          name: "Chord",
          text: "While it is on, the next notes you press join the last one. Press it again to go on to the next note.",
        },
        {
          name: "Delete",
          text: "Removes the note you picked, or the last one if none is picked.",
        },
        {
          name: "Undo",
          text: "Takes back your changes one at a time, as far as when you opened the tab.",
        },
        {
          name: "The way a note is played",
          unnamed: true,
          text: "Press a note in the tab and a menu appears with **Hammer-on**, **Pull-off**, **Slide**, two bends, **Vibrato**, **Palm mute**, **Dead note** and **Harmonic**. You can change its length and fret in the same way. Press **Done** to go back to adding notes.",
        },
        {
          name: "Name of this tab",
          text: "In Settings. It is what the riff menu shows.",
        },
        {
          name: "Delete this tab",
          text: "Also in Settings. **Undo** brings the tab back for eight seconds.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice with it",
    body: [
      { h2: "Get one bar clean before you speed up" },
      "Loop the bar where you stumble. Set a tempo at which you never miss, even if that is 50 BPM. Choose **+2 BPM every loop** and play until it breaks. Stop, take off 10 BPM, and start again. Then loop that bar together with the one before it, because the way in is often the hard part.",
      { h2: "Learn it, then play it alone" },
      "Play along with **Riff: clean electric** until your hands know the notes. Switch to **Riff: silent** and keep the click. Last, look away from the neck and the tab, and play it from memory.",
    ],
  },
  questions: [
    {
      q: "Does it hear whether I play the riff right?",
      a: "No. It doesn't use the microphone. The best tempo is the fastest loop that played to its end, so only you know if it was clean.",
    },
    {
      q: "Can I open a Guitar Pro file?",
      a: "Yes. Press **Open a file**. Guitar Pro files keep their strings, frets and rhythm. Drum tracks are left out.",
    },
    {
      q: "What if my file has no tab?",
      a: "A MusicXML score without tab still works. The tool puts each note on the highest string that can play it, so the fingering may not be the one you would choose. Press **Edit a copy** to change it.",
    },
    {
      q: "Can I type the tab?",
      a: "Yes, on a computer. In **Write my own**, click the tab first. Digits write frets, the up and down arrows change the string, and left and right move between notes. R adds a rest. To use tab you found as text, press **Paste tab** above the tool.",
    },
    {
      q: "Can I play a whole song?",
      a: "This tool is made for a riff or a passage. For a complete score with all its parts, use the [score player](/guides/musicxml-score-player-guide).",
    },
  ],
  tech: [
    "Tab Riff Trainer is one HTML file. The tab, the neck and the falling notes are parts of the Practice Lab SDK, and all three show the same notes.",
    { h2: "The tab: `<lab-tab>`" },
    "A riff is stored as a line of text. `5@3h:1/2` means fret 5 on string 3, with a hammer-on to the next note, half a beat long. `<lab-tab>` draws that text with its rhythm and tells the tool where each note is. In a tab you write, bars are counted from the note lengths, so a bar line is always in the right place.",
    { h2: "Loops and tempo: `lab.clock`" },
    "The looped bars are given to `lab.clock.setRange`. At the start of each pass the clock calls the tool shortly ahead of the sound, with the exact time of the first beat on the audio hardware's clock. The tool works out the time of every note in the pass from there and hands them all over at once. A slow page can't move them.",
    "This is also why a new tempo waits for the next loop. The notes already handed over keep the old tempo, and the clock changes on the first beat of the pass with `lab.clock.setBpm`.",
    { h2: "Falling notes: `<lab-note-highway>`" },
    "The strip above the neck gets the same note times as the sound and shows the next two and a half seconds. What lights up follows `lab.clock.inputTime()`, the moment you are hearing now, which allows for the delay of your speaker or headphones.",
    { h2: "The guitar sound: `lab.parts`" },
    "The notes are recordings of real guitars and a bass. A bend glides the pitch up, and a slide glides to the next note. A palm-muted note is cut short, a dead note is a short scratch, and a natural harmonic sounds at its real pitch, not at its fret. Hammer-ons, pull-offs and vibrato are drawn on the tab but sound like plain notes. Crunch and lead add distortion to the whole part, and lead adds an echo an eighth note long.",
    { h2: "Opening files: `lab.reading`" },
    "Your file goes to the app, which reads the format and lets you choose a part and bars. The tool then starts again with that passage as `lab.excerpt`: notes, rhythm, strings, frets and tuning. If the first bar is a short pickup, the click still falls on the right beats.",
  ],
} satisfies ToolGuide;
