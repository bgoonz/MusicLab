import type { ToolGuide } from "../types";

export default {
  intro:
    "A looper records a few bars and plays them around and around, so you can add layers or solo on top. This one works like a pedal: one big button does most of the work. It records a microphone, an audio interface, a MIDI keyboard or an audio file. This guide explains each control, and how to get layers that line up.",
  start: {
    title: "How to record your first loop",
    steps: [
      "Put on headphones, wired if you can. Otherwise the microphone records the loop again with each layer.",
      "Leave **With a click** chosen. Set the **Tempo**, then a length such as **2 bars**.",
      "Press **Record**. After a bar of count-in, play your part. The loop closes by itself at the end.",
      "Press **Play** to hear it.",
      "Press **Overdub** to add a layer. You get a count-in, then the loop plays from the top while you record over it.",
      "Don't like the layer? Press **Undo** and try again.",
    ],
    after: [
      "On a computer, Space is the big button and Enter plays or pauses. Z is undo, Shift+Z redo, T tap tempo and C the click. Keys 1 to 8 mute a layer.",
    ],
  },
  controls: [
    {
      title: "Setting up the loop",
      intro: "The first layer fixes these. Clear the loop to change them.",
      items: [
        {
          name: "With a click",
          text: "Records a set number of bars at a tempo. The other choice, **Free: starts when I play, stops after 3 s of quiet**, waits for your first note and makes the loop as long as your phrase. You can also press at the end of the phrase.",
          settings: ["bars"],
        },
        {
          name: "Tempo",
          text: "From 40 to 240 BPM. Type it, or press **Tap tempo** in time.",
          settings: ["bpm"],
        },
        {
          name: "The loop length",
          unnamed: true,
          text: "**1 bar**, **2 bars**, **4 bars** or **8 bars**, or type up to 32 under **Other**. A loop can last 60 seconds at most.",
        },
      ],
    },
    {
      title: "The pedal and the buttons around it",
      items: [
        {
          name: "The big button",
          unnamed: true,
          text: "Always says what a press will do: **Record**, **Finish loop**, **Overdub** or **Finish overdub**. During a count-in, a press cancels. The ring shows where you are in the loop.",
        },
        {
          name: "Play",
          text: "Becomes **Pause** while the loop plays. After a pause, a loop with a tempo carries on from the start of that bar. **Stop** goes back to the top.",
        },
        {
          name: "Click",
          text: "The metronome while the loop plays. It rests after an overdub, and a press brings it back. A free loop that began on your first note has no tempo, so it has no click.",
          settings: ["click"],
        },
        {
          name: "Undo",
          text: "Takes away the last layer. **Redo** brings it back until you record a new one.",
        },
        {
          name: "Layers",
          text: "Up to 8, each with its waveform, **Mute**, **Volume** and **Delete**. Mute parts to build an arrangement as you play.",
        },
      ],
    },
    {
      title: "Changing and keeping the loop",
      items: [
        {
          name: "Half speed",
          text: "Plays the loop at half its tempo and an octave lower. **Reverse** plays it backward. Turn both off before you overdub.",
        },
        {
          name: "Show the notes",
          text: "Listens to the loop and lists the notes and chords it hears. The chord names are a guess.",
        },
        {
          name: "Loop volume",
          text: "Sets the level of all layers together.",
        },
        {
          name: "Save as WAV",
          text: "Saves four times through the loop as an audio file, as you hear it, with mutes and volumes. **Keep as takes** puts the mix and each layer in the list of takes under the tool.",
        },
        {
          name: "Clear",
          text: "Removes every layer so you can start again.",
        },
      ],
    },
    {
      title: "Input",
      items: [
        {
          name: "Microphone",
          text: "Press **Allow microphone** to choose the **Audio input**, such as an interface, and its **Input channel**. **Check input** shows the level before you record.",
        },
        {
          name: "MIDI",
          text: "Records the notes you play on a MIDI keyboard.",
        },
        {
          name: "Audio file",
          text: "Adds a recording as a layer. If it is the first layer, it sets the loop, using at most its first minute.",
        },
      ],
    },
    {
      title: "Settings",
      items: [
        {
          name: "Count in one bar",
          text: "On for the first loop and each overdub. Turn it on or off between layers.",
          settings: ["countIn"],
        },
        {
          name: "I'm wearing headphones",
          text: "Keeps the click going while you record. When it is off, the click only counts you in, so the microphone doesn't record it.",
          settings: ["headphones"],
        },
        {
          name: "Beats in a bar",
          text: "From 2 to 7. Set 3 for a waltz.",
          settings: ["beats"],
        },
        {
          name: "Overdub length",
          text: "How many times around one overdub records: 1, 2 or 4 passes, or **Until I press again**.",
          settings: ["passes"],
        },
        {
          name: "Free loops start",
          text: "**When I start playing**, or **As soon as I press Record**. The second follows the click and count-in if they are on.",
          settings: ["start"],
        },
        {
          name: "Loop louder while overdubbing",
          text: "Helps you hear the loop on a speaker. Without headphones it is on.",
          settings: ["louder"],
        },
        {
          name: "Take the loop out of overdubs",
          text: "Removes the loop's sound that the microphone picked up from the speaker, when it can tell it from your playing. A line below reports what happened, and **Save the last overdub for checking** saves that recording.",
          settings: ["unbleed"],
        },
        {
          name: "The phone's own echo cancelling",
          text: "Made for calls, and it can change how your instrument sounds. Try it only if the loop still comes through.",
          settings: ["system"],
        },
        {
          name: "Measure",
          text: "Plays a few chirps through the speaker and measures your device's delay, so overdubs land where you played them.",
        },
        {
          name: "Trim the quiet at either end of a take",
          text: "Silences the noise before your first note and after your last. A loop in bars keeps its length.",
          settings: ["trim"],
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice with a looper",
    body: [
      { h2: "Close the loop cleanly" },
      "Record two bars of one chord in a steady strum. Play it back and listen only to the moment it starts over. If it hiccups, your last beat was early or late. Undo it and record again until you can't hear the join. This is good timing practice even if you never add a layer.",
      { h2: "Build a small arrangement" },
      "Record four bars of chords. Overdub a bass line on the low notes, then a tap on the body of your instrument. Leave space in each layer, since three busy parts turn to mud. Then mute the chords and solo over the bass alone. If you would rather have a band behind you, use the [chord play-along](/guides/chord-progression-play-along-guide).",
    ],
  },
  questions: [
    {
      q: "Why are my overdubs late?",
      a: "Usually wireless headphones, which add a delay the tool can't see. Use wired ones. If you play on the speaker, press **Measure** in the settings.",
    },
    {
      q: "Why do I hear an echo of the loop in my layers?",
      a: "The microphone heard the speaker. Headphones solve it. Without them, turn the speaker down and leave **Take the loop out of overdubs** as it is.",
    },
    {
      q: "Why did it stop after recording?",
      a: "The first layer closes and then waits for you to press **Play**. After an overdub, the loop plays on.",
    },
    {
      q: "Can I change the tempo afterward?",
      a: "No, only to half speed. The tempo is part of what you recorded.",
    },
    {
      q: "Is my loop saved?",
      a: "Yes, on this device. It is there again when you come back, until you clear it or start a new one. For a copy you can use elsewhere, press **Save as WAV** or **Keep as takes**.",
    },
  ],
  tech: [
    "The looper on the screen is one HTML file, but it never touches your recordings. It presses the pedal through `lab.looper`, and the app around it records and plays on your device. The tool gets back only the state of the loop, the shapes of the waveforms and, if you ask, the notes.",
    { h2: "Layers that stay together" },
    "All layers play on one audio clock and start at the same moment, so they can't drift apart. Each recording is placed in the loop by counting audio samples, less the delay that was measured for your device.",
    { h2: "The click: `lab.clock`" },
    "The tool starts the clock, waits for bar 1, and hands that exact time to the recorder. The click and the loop then share their first beat.",
    { h2: "A join you can't hear" },
    "Cutting a sound off at the end of a loop would make a tick. The recorder keeps the first 12 milliseconds after the end and fades them out while the beginning fades in. A free loop also keeps 30 milliseconds from before your first note, so its attack is whole.",
    { h2: "Taking the loop out of a layer" },
    "On a speaker, each overdub contains some of the loop. The app knows exactly what it played, so it looks for that sound in the recording, works out how the speaker and the room changed it, and subtracts it. If it can't find the loop clearly, it leaves your recording as it was. When it does find it, it also knows how late the sound arrived and moves the layer into time.",
    { h2: "Hearing notes and chords" },
    "**Show the notes** runs Basic Pitch, a small neural network from Spotify that can hear several notes at once, on your own device. `lab.theory.chordsIn` then gathers notes that start together and names the chord.",
  ],
} satisfies ToolGuide;
