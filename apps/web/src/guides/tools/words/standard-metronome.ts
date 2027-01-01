import type { ToolGuide } from "../types";

export default {
  intro:
    "This metronome clicks at any tempo from 20 to 400 BPM. It can also do what a plain metronome can't: fall silent for whole bars, so you find out whether you keep time without it, and speed up on its own while you repeat a passage. Here is how to set it, what each control does, and how it keeps its time.",
  start: {
    title: "First steps with the metronome",
    steps: [
      "Set the tempo. Press **−** or **+**, drag the slider, type a number, or press **Tap tempo** in time with the music in your head.",
      "Choose the **Time signature** your piece is written in. One dot appears for each beat you count.",
      "Press **Play**. The dot for each beat lights as its click sounds, and beat 1 is louder.",
      "Change anything while it runs. A new tempo is heard from the next beat. A new time signature waits for beat 1, so the bar you are in is never cut short.",
      "Press **Stop** when you are done. The metronome remembers your settings for next time.",
    ],
    after: [
      "On a computer, Space starts and stops it. The up and down arrow keys change the tempo by 1 BPM, or by 5 with Shift.",
    ],
  },
  controls: [
    {
      title: "Tempo and beats",
      items: [
        {
          name: "Tempo",
          text: "From 20 to 400 beats per minute. The name beside it is the Italian word usually used for that speed, such as Andante or Allegro. The number counts the beat you feel: half notes in 2/2, dotted quarter notes in 6/8, 9/8 and 12/8, and eighth notes in 3/8, 5/8 and 7/8.",
          settings: ["bpm"],
        },
        {
          name: "Tap tempo",
          text: "Press it twice or more in time and the tempo follows. It averages your last eight presses, so a few more give a steadier number.",
        },
        {
          name: "Time signature",
          text: "Sets how many beats a bar has and what kind of note each one is.",
          settings: ["signature"],
        },
        {
          name: "Grouping",
          text: "Appears for time signatures that can be felt in more than one way. 7/8, for example, can be counted 2+2+3 or 3+2+2, and the first beat of each group gets the accent.",
          settings: ["grouping"],
        },
        {
          name: "Subdivision",
          text: "Adds softer clicks between the beats, such as eighth notes, triplets or sixteenth notes. Use it when a slow tempo leaves too much room to guess.",
          settings: ["subdivision"],
        },
        {
          name: "The beat dots",
          unnamed: true,
          text: "Press a dot to change how that beat sounds: accented, normal or silent. To hear only 2 and 4, silence 1 and 3.",
          settings: ["accent"],
        },
      ],
    },
    {
      title: "Rhythm and sound",
      items: [
        {
          name: "Pattern",
          text: "**Standard** clicks the beats and the subdivision. The other choices replace them with a rhythm to play along to, such as a clave. Swing and subdivision belong to the standard click.",
          settings: ["pattern"],
        },
        {
          name: "Swing",
          text: "Delays the notes between the beats. **Straight** leaves them even, **Light** moves them a little, and **Full (triplet)** puts them on the last third of the beat. It works in simple time, with a subdivision that divides the beat evenly.",
        },
        {
          name: "Click sound",
          text: "**Beep**, **Wood**, **Woodblock**, **Claves** or **Rim click**. Pick one that is unlike your instrument. A short, high sound is the easiest to hear over a loud one.",
          settings: ["sound"],
        },
        {
          name: "Your own pattern",
          unnamed: true,
          text: "In Settings, under the pattern, each step of the bar is a button. Press one to go through normal, accent, soft and silent. **Save as my pattern** keeps the result in the Pattern list as **My pattern**.",
        },
      ],
    },
    {
      title: "Practice helpers",
      items: [
        {
          name: "Go silent",
          text: "Takes clicks away so you have to keep time yourself. Under **Whole bars**, the choices are **1 bar in 4**, **2 bars in 4**, **Every other bar** and **4 bars in 8**. Under **Beats at random**, they are **1 beat in 10**, **1 beat in 4** and **Half the beats**, and beat 1 always sounds. In a silent bar the dots go dark too, so you can't read the beat off the screen.",
          settings: ["silentBars", "silentBeats"],
        },
        {
          name: "Count-in",
          text: "One or two bars of clicks before bar 1, or none.",
          settings: ["countIn"],
        },
        {
          name: "Speed up",
          text: "Raises the tempo by 1 to 20 BPM every 1 to 16 bars until it reaches the tempo you set as the limit. When you stop, it goes back to the tempo you started from.",
          settings: ["trainer", "trainerStep", "trainerEvery", "trainerTop"],
        },
        {
          name: "Stop after",
          text: "Ends the click by itself after 1, 2, 5, 10, 15 or 20 minutes. If you stop early, the time that is left is kept for when you press **Play** again.",
          settings: ["stopAfter"],
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice with it",
    body: [
      { h2: "Find out if you rush" },
      "Pick something you can already play, at a comfortable tempo. Set **Go silent** to **1 bar in 4**. Play through the silent bar and listen to where the next click lands. If it comes after you, you rushed. If it comes before you, you dragged. When it lands with you several times in a row, try **2 bars in 4**. The [silent bars guide](/guides/practice-with-a-gap-click) has a full plan for this.",
      { h2: "Bring a passage up to speed" },
      "Start at a tempo where you make no mistakes. Turn on **Speed up** with a small step, 2 BPM every 4 bars, and set the limit just above where it starts to fall apart. Play until you do. Stop there, note the tempo, and begin the next round from the slow tempo again.",
    ],
  },
  questions: [
    {
      q: "What tempo should I practice at?",
      a: "The fastest one at which you play every note correctly and without tension. That is often slower than you expect. Raise it only when it feels easy.",
    },
    {
      q: "Why does 6/8 click only twice in a bar?",
      a: "6/8 is usually felt in two, with three eighth notes in each beat. To hear all six, choose a subdivision.",
    },
    {
      q: "How do I put the click on 2 and 4?",
      a: "In 4/4, press the dots for beats 1 and 3 until they are silent.",
    },
    {
      q: "The light and the click aren't together. Why?",
      a: "Wireless headphones and speakers play sound late. The light waits as long as your device says it needs, but some devices don't report the whole delay. Wired headphones or the built-in speaker have the least.",
    },
  ],
  tech: [
    "The metronome is one HTML file that runs in a closed-off frame and reaches sound and time only through the Practice Lab SDK. These are the parts it uses.",
    { h2: "Timing: `lab.clock`" },
    "A timer on a web page can run late whenever the browser is busy, so the click doesn't wait for one. The SDK's clock, built on Tone.js, runs a little ahead of what you hear. About a tenth of a second before a beat is due, it calls the tool with that beat's exact time on the audio hardware's own clock. The tool hands the click over with that time attached, and the audio system plays it on that moment. A page that stutters for a few milliseconds doesn't move the click.",
    "The tool listens with `lab.clock.onBeat`, one call per counted beat. Subdivisions, swing and patterns are places inside that beat: a step halfway through is played at the beat's time plus half a beat at the current tempo.",
    "A new tempo is set on the clock at once. The speed trainer gives its own to `lab.clock.setBpm` with the time of the next downbeat, and a new time signature goes into the clock's tempo map with `lab.clock.setTempoMap`. That is why those two change on beat 1.",
    { h2: "Sound: `lab.sound.click`" },
    "The beep and the wood click are made on the spot by a synthesizer. The woodblock, claves and rim click are short recordings. An accent is louder, and on most sounds also higher.",
    { h2: "Lights that match the sound" },
    "Sound reaches your ears a little after the audio clock plays it. Each beat gives the tool a `ui()` function, which holds the drawing back until the click can be heard. The dots are lit from there, never straight from the timing code.",
    { h2: "Silent bars, speeding up and the timer" },
    "A silent bar isn't a pause. The clock keeps counting and the tool leaves the clicks out, so the bar after it is where it would have been anyway. The bars left out follow from the bar number; the random beats are drawn as they come. **Stop after** also counts on the audio clock, not on the wall clock.",
  ],
} satisfies ToolGuide;
