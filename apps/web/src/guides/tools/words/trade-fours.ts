import type { ToolGuide } from "../types";

export default {
  intro:
    "Trading fours is when players take turns, four bars each, over the same band. Here a virtual bandmate plays a phrase, and the next bars are yours. You can copy its rhythm, copy its notes, or answer with something of your own, and each turn gets a score. This guide covers the settings, the scoring and how your playing is heard.",
  start: {
    title: "How to trade phrases with the band",
    steps: [
      "Choose **Echo the rhythm** at the top. Leave **Phrase length** on **1 bar** and **Difficulty** on **Easy**.",
      "Under **How you play**, choose **Tap** to use the screen or keyboard, or **Microphone** to clap or play.",
      "Press **Start**. After one bar of count-in, the bandmate plays while the card says **Listen**.",
      "The card counts down to your turn. When it does, tap back the rhythm you heard. You have as many bars as it had.",
      "Your score shows below as the next phrase begins. Keep trading, or press **Stop**.",
    ],
    after: [
      "On a computer, Space starts it. With **Tap** chosen, Space is also the pad while it plays, and Escape stops.",
    ],
  },
  controls: [
    {
      title: "What you do",
      items: [
        {
          name: "What you do",
          text: "**Echo the rhythm** asks for the same rhythm back, on any note. **Echo the notes** asks for the melody, on your instrument. **Your own answer** lets you play any rhythm, as long as it is in time.",
          settings: ["mode"],
        },
        {
          name: "Difficulty",
          text: "**Easy** uses quarter and eighth notes. **Medium** adds rhythms off the beat, and **Hard** and **Very hard** use more sixteenth notes. In **Echo the notes**, melodies move by step on the first two levels and leap more on the others.",
          settings: ["level"],
        },
        {
          name: "Phrase length",
          text: "**1 bar**, **2 bars**, **4 bars** or **8 bars** each. Four is trading fours, eight is trading eights. Short phrases train your ear. Long ones also train your memory.",
          settings: ["bars"],
        },
      ],
    },
    {
      title: "The band and your instrument",
      items: [
        {
          name: "Band",
          text: "**Swing**, **Funk**, **Bossa nova** or **Rock**. In swing, the bandmate's off-beat eighth notes come a little late, with the drummer's, so echo them that way too.",
          settings: ["groove"],
        },
        {
          name: "How you play",
          text: "**Tap** or **Microphone**. It isn't shown for **Echo the notes**, which always listens. If you switch to the microphone while the band plays, it stops. Press **Start** again.",
        },
        {
          name: "Starting note",
          text: "For **Echo the notes**. Every melody begins on this note and stays in its major key. It is at concert pitch, so a trumpet or clarinet plays D for C.",
          settings: ["startNote"],
        },
      ],
    },
    {
      title: "Playing",
      items: [
        {
          name: "Start",
          text: "Begins with one bar of count-in, and stops the band when you press it again.",
        },
        {
          name: "BPM",
          text: "From 50 to 200. Use − and +, type a number, or on a larger screen drag the slider or press **Tap tempo**. While the band plays, a new tempo waits for the next phrase, and so do the other choices. Only the band's style changes sooner.",
          settings: ["bpm"],
        },
        {
          name: "The turn card",
          unnamed: true,
          text: "Says whose turn it is, which bar you are in, and how many beats are left before you play. Its border is dashed for the count-in and solid for your turn. The pad to tap is inside it. For melodies, it shows the note the microphone hears.",
        },
        {
          name: "Hear your take",
          text: "When the band has stopped, plays your last turn back. The sticks are the bandmate's rhythm and the claps are you, so you hear where they part. With **Echo the rhythm** they sound together. It isn't there for melodies.",
        },
        {
          name: "The scores",
          unnamed: true,
          text: "One line for each turn, newest first, with the average above.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice trading",
    body: [
      { h2: "Sing it before you play it" },
      "Use **Echo the notes** with **1 bar** and **Easy**. Sing the phrase under your breath while the bandmate plays it, then find it on your instrument. You always know the first note, so listen for which way the line goes from there. When most turns say **Got it**, try **2 bars** before you raise the difficulty.",
      { h2: "Answer, don't just play" },
      "Choose **Your own answer** and **4 bars**. Take one small idea from the bandmate's phrase, such as its first three notes, and use its rhythm somewhere in your answer. Leave a bar with almost nothing in it. End clearly before the band's next phrase, so the listener hears a conversation. For the notes to use, see [solo over your own chords](/guides/solo-over-your-own-chords).",
    ],
  },
  questions: [
    {
      q: "What does my score mean?",
      a: "It is out of 100. From 80 it says **Got it**, from 50 **Close**, and below that **Have another go**. For a rhythm, it counts how many notes you matched and how close they were, and extra notes cost points. For a melody, it is the share of notes you played.",
    },
    {
      q: "How exact do my notes have to be in Echo the notes?",
      a: "Any octave counts, and so does a note a half step away. You can also start up to a beat early or late if you keep the rhythm from there. Extra notes cost nothing.",
    },
    {
      q: "How is my own answer scored?",
      a: "By timing only. Each note is compared with the nearest place it could belong, down to sixteenth notes, and in swing the swung places too. It can't judge whether your idea was good.",
    },
    {
      q: "Do I need headphones?",
      a: "With the microphone, yes. Without them it hears the band and may count that as you. For tapping, you don't.",
    },
    {
      q: "What chords is the band playing?",
      a: "For rhythms and answers, two bars of Cm7 and two of F7, over and over. C minor pentatonic fits both. For melodies, it plays a four-bar progression in the major key of your starting note.",
    },
  ],
  tech: [
    "Trade Fours is one HTML file. The band, the clock, the microphone and the timing scores come from the Practice Lab SDK. How accurately the timing is measured is on the [accuracy page](/accuracy).",
    { h2: "The band: `lab.band` and `lab.parts`" },
    "Drums, upright bass and electric piano come from `lab.band`, which makes its parts as it goes. The bandmate is a separate part, on vibraphone, so its phrases stand out from the rhythm section.",
    { h2: "Making a phrase" },
    "A rhythm is put together beat by beat from short cells that belong to your level, with some from the level below. The pitches are then added. For rhythms and answers they wander up and down the C minor pentatonic scale, with an added D. For melodies, `lab.randomizer` writes a line in your key, within a range of A3 to D5. The first note is always the one you chose.",
    { h2: "Turns that line up: `lab.clock`" },
    "Everything follows one clock, which calls the tool shortly before each beat with that beat's exact time. On the first beat of a turn, the tool knows when every note of the phrase will sound, and so when each note of your echo is due. A new tempo waits for the next phrase so that those times stay true.",
    { h2: "What the microphone hears: `lab.mic`" },
    "For rhythms, the app looks for attacks: sudden rises in loudness, either overall or in the high part of the sound, where a clap is strongest. For melodies, it reads the pitch about 40 times a second. A pitch held for 80 milliseconds counts as a note, and a new attack lets the same note count again. The sound is analyzed on your device. The tool gets times and pitches, never audio.",
    "Every device hears a little late. The first time you use the microphone with your speakers or headphones, the app may play a few chirps, listen for them and measure that delay. It is then taken off every time it reports.",
    { h2: "Scoring: `lab.score.match`" },
    "Your echo is paired with the phrase, note by note, in the way that matches the most notes with the smallest errors. Within 35 milliseconds is full credit, within 75 is three quarters, and a match further off gets less. Each extra note takes away half a note's credit. Melodies use a looser match of their own, since finding the pitch is the hard part there.",
  ],
} satisfies ToolGuide;
