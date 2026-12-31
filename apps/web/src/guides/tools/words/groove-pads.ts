import type { ToolGuide } from "../types";

export default {
  intro:
    "Groove Pads is a drum machine with ten drums and 16 steps in each bar. You can start from a ready-made beat or place every hit yourself, then practice along with it. It can also drop out for a few bars and tell you how far you drifted while it was silent.",
  start: {
    title: "Your first beat, step by step",
    steps: [
      "Press **Play**. A rock beat is already on the pads. For another start, choose one of the 14 beats under **Load a groove**.",
      "Read the pads from left to right. Each row is one drum, and each group of four steps is one beat. Steps 1, 5, 9 and 13 are beats 1, 2, 3 and 4.",
      "Press a step once to add a hit, again to accent it (make it louder), and a third time to turn it off. A usual first beat has the kick on 1 and 3 and the snare on 2 and 4.",
      "Set the tempo with **−** and **+**, or press **Tap tempo** in time with a song you know.",
      "When one bar repeats too often, set **Bars** to **2 bars** or **4 bars**. The new bars start as copies, so you only change what should differ.",
      "Play along. The pattern saves itself, and it is there when you come back.",
    ],
    after: [
      "On a computer, K starts and stops the beat, and Escape stops it. When the band can drop out, Space taps the beat while it runs.",
    ],
  },
  controls: [
    {
      title: "The groove",
      items: [
        {
          name: "Load a groove",
          text: "Puts a ready-made beat in every bar: rock, pop, ballad, funk, disco, hip-hop, bossa nova, samba, reggae, country and more. Your tempo and swing stay as they are. If you loaded one by mistake, **Undo groove load** brings your pattern back until you change a step.",
          settings: ["groove"],
        },
        {
          name: "Bars",
          text: "Makes the pattern **1 bar**, **2 bars** or **4 bars** long. A longer pattern leaves room for a fill in the last bar. If you go back to fewer bars, the ones you changed return when you make it longer again, as long as you haven't left the tool.",
          settings: ["bars"],
        },
        {
          name: "Swing",
          text: "Plays every second sixteenth note late, from 0 to 80%. At 0 the steps are even. Around 50% each pair of steps has a triplet feel, long then short. A little, such as 15 or 20%, loosens a funk or hip-hop beat.",
          settings: ["swing"],
        },
        {
          name: "The band drops out",
          text: "Silences the drums for whole bars while the time goes on. Choose **1 bar in 4**, **2 bars in 4** or **4 bars in 8**. With **Never** the drums always play.",
          settings: ["dropout"],
        },
        {
          name: "Tempo",
          text: "From 40 to 220 BPM, counted in quarter notes, which is four steps each. You can change it while the drums play.",
          settings: ["bpm"],
        },
      ],
    },
    {
      title: "The pads",
      items: [
        {
          name: "The drum rows",
          unnamed: true,
          text: "**Kick**, **Snare**, **Hat**, **Open hat**, **Rim**, **Ride**, **Shaker**, **High tom**, **Low tom** and **Crash**. On a phone you see one drum at a time. Press its name to edit it. A dot marks the drums that have hits. The outlined step is the one playing now.",
        },
        {
          name: "The bar buttons",
          unnamed: true,
          text: "Appear when the pattern has 2 or 4 bars. Press one to see and change that bar. A dot marks the bar that is playing.",
        },
        {
          name: "Follow the playing bar",
          text: "Turns the page for you, so the pads always show the bar you hear. It switches off when you pick a bar, or change a step while the drums play, so the pads stay where you are working.",
        },
        {
          name: "Tap the beat",
          text: "Appears when the band can drop out. Keep tapping quarter notes through the silence. When the drums return, the line beside it says how many silent beats you tapped, how early or late you were on average, and where you were when the band came back.",
        },
      ],
    },
    {
      title: "Under Settings",
      items: [
        {
          name: "The copy button",
          unnamed: true,
          text: "Copies the bar on the pads to all the others. Use it when you have one good bar and want to build variations from it. **Undo copy** takes it back.",
        },
        {
          name: "Save MIDI",
          text: "Saves four bars as a MIDI file, with your tempo, accents and swing, for use in music software. A shorter pattern repeats until it fills them.",
        },
        {
          name: "Save audio",
          text: "Saves the same four bars as a WAV file. Both files always have the drums in every bar, even when the band is set to drop out.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice with it",
    body: [
      { h2: "Lock in with the kick" },
      "Load **Funk** and set a tempo that feels slow. For one minute, play a single note only where the kick plays. Then add the snare hits. When both sit with the drums, put your own line over the beat and keep those landing points.",
      { h2: "Test your time without the drums" },
      "Set **The band drops out** to **1 bar in 4** and tap quarter notes the whole way. Read the line after each return. Late means you slowed down, and early means you rushed. When you land well several times in a row, change to **2 bars in 4**. For playing through the gaps rather than tapping, see [how to practice with a metronome that drops out](/guides/practice-with-a-gap-click).",
    ],
  },
  questions: [
    {
      q: "Why does swing change nothing in my beat?",
      a: "Swing moves only the second, fourth, sixth and other even-numbered steps. A plain rock beat with eighth-note hats has nothing there. Add hits between the hats, or load **Funk**, and you will hear it.",
    },
    {
      q: "How do I make swung eighth notes?",
      a: "Write the beat at half the tempo, so that each step counts as an eighth note. One bar on the pads then holds two bars of music, and swing moves the off-beat eighths.",
    },
    {
      q: "Can I program 3/4 or 6/8?",
      a: "Not as a meter of its own. Each bar has 16 steps, which is one bar of 4/4.",
    },
    {
      q: "Is my drum pattern saved?",
      a: "Yes, by itself, with its bars, tempo and swing. There is one saved pattern at a time, and loading a groove takes its place. To keep an older beat, use **Save MIDI** or **Save audio** first.",
    },
    {
      q: "The drums stopped, but the tool is still running. Why?",
      a: "**The band drops out** is on. The outline on the pads keeps moving through the silent bars. Set it to **Never** to have the drums in every bar.",
    },
  ],
  tech: [
    "Groove Pads is one HTML file that runs in a closed-off frame. Its sound, timing and scoring come from the Practice Lab SDK.",
    { h2: "Timing: `lab.clock`" },
    "The tool asks for a call on every sixteenth note with `lab.clock.every(\"16n\")`. Each call arrives a little before the step is due and carries its exact time on the audio hardware's clock. The tool reads that column of the pattern and hands over each hit with the time attached, so a busy page doesn't shift the beat.",
    "Swing belongs to the clock too. `lab.clock.setSwing` delays the second sixteenth of each pair by up to two thirds of a step. The files you save work out the same delay, so they swing like the live beat.",
    { h2: "Sound: recorded drums" },
    "The hits are recordings of a drum kit, loaded with `lab.sound.load`. A normal hit and an accent are played at two different strengths. A closed hi-hat cuts off an open one, as on a real kit.",
    { h2: "Dropping out: `lab.parts`" },
    "All ten drums play through one part. During a silent bar the tool leaves out the hits, but the clock keeps counting. The next bar therefore begins exactly where it would have been anyway.",
    { h2: "Measuring the drift: `lab.score.match`" },
    "Each tap is read with `lab.clock.inputTime()`, which is the time of what you hear at that moment, with the delay of your speakers or headphones allowed for. The taps are then paired with the silent beats and with the downbeat on which the band returns. The tool waits one more beat before it shows the result, so a tap that comes slightly late is still counted. The [accuracy page](/accuracy) explains how timing is measured.",
    { h2: "Ready-made grooves and saved files" },
    "Four grooves are written in the tool, and the other ten come from the SDK's groove library, with each drum placed on the nearest row. `lab.notation.toMidi` writes the MIDI file. For audio, `lab.render.wav` plays the four bars into a file instead of the speakers, with a second at the end for the last sounds to ring.",
  ],
} satisfies ToolGuide;
