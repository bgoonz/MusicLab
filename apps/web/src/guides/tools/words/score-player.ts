import type { ToolGuide } from "../types";

export default {
  intro:
    "Score Player opens sheet music saved as MusicXML and plays it, with each note lighting up as it sounds. You can slow it down, loop a few bars, and switch off the part you want to play yourself. This guide shows how to get a score in, what every control does, and how to make the music wait for you.",
  start: {
    title: "How to open and play a score",
    steps: [
      "Export your score as MusicXML. In MuseScore, choose File, Export, MusicXML. Sibelius, Finale and Dorico can export it too.",
      "Press **Open a score** and choose the `.musicxml` or `.mxl` file. If you don't have one, press **Try a sample** and pick a piece.",
      "Press **Play**. After a one-bar count-in the music starts, and the page follows it.",
      "Set the speed with **−** and **+** until you can play along.",
      "Press **Loop bars**, then tap the first and the last bar of a hard spot on the music.",
      "Under **Hear**, switch off your own part or hand, and play it with the rest.",
    ],
    after: [
      "On a computer, Space starts and stops the music. You can also drop a file onto the tool.",
    ],
  },
  controls: [
    {
      title: "Choosing a score",
      items: [
        {
          name: "Open a score",
          text: "Takes MusicXML files: `.musicxml`, `.xml` or the compressed `.mxl`. A PDF or a photo of a page won't open, because it holds a picture and no notes.",
        },
        {
          name: "Try a sample",
          text: "Free pieces that come with the tool, each marked easy, medium or hard. **Piano**, **Songs** and **Strings** narrow the list, and **All** shows everything. Songs are for voice and piano.",
        },
        {
          name: "Your scores",
          text: "Every score you open is kept here with its own speed, loop and silent parts. You can rename or delete each one.",
        },
        {
          name: "Keep in your scores",
          text: "Shows when a sample is open. Press it to put the sample among your own scores. On a phone the button says **Keep**.",
        },
      ],
    },
    {
      title: "Playing the music",
      items: [
        {
          name: "Play",
          text: "Starts from the bar shown under the slider, or from the start of your loop. That line also shows the tempo you hear.",
        },
        {
          name: "The bar slider",
          unnamed: true,
          text: "Drag it to start from another bar. While a loop is on, two boxes for the first and last bar take its place.",
        },
        {
          name: "The speed",
          unnamed: true,
          text: "From 25% to 200% of the tempo written in the score. **−** and **+** move it by 5%, and the menu between them jumps straight to a speed. A change made while the music plays waits for the next bar line. The pitch stays the same.",
          settings: ["speed"],
        },
        {
          name: "Loop bars",
          text: "Repeats a passage until you stop. It begins with four bars from where you are. Tap a first and a last bar on the music to choose others, and press the button again to turn the loop off.",
          settings: ["loop"],
        },
        {
          name: "Bars",
          text: "The first and last bar of the loop, as numbers you can type. They show while a loop is on.",
          settings: ["from", "to"],
        },
        {
          name: "Pick start bar",
          text: "Makes your next tap on the music choose the bar to start from. Press **Cancel** or the Escape key to leave it.",
        },
        {
          name: "Play once",
          text: "Plays the looped bars a single time and stops.",
        },
        {
          name: "Hear",
          text: "One switch for each part, or for the **Right hand** and **Left hand** of a piano. A part you switch off stays on the page but makes no sound.",
        },
        {
          name: "The staves of the music",
          unnamed: true,
          text: "In a score with several staves, tap one to see it alone, with less to read around. Every part still plays. Tap it again to bring the others back. While a loop is on, taps choose bars instead.",
        },
        {
          name: "Back to playing",
          text: "Appears when you scroll ahead while the music plays. Press it and the page follows the music again.",
        },
      ],
    },
    {
      title: "Settings",
      items: [
        {
          name: "Count-in",
          text: "**Off**, **1 bar** or **2 bars** of clicks before the first note.",
        },
        {
          name: "Click on every beat",
          text: "Adds a metronome click to the music.",
        },
        {
          name: "A little faster each loop",
          text: "Raises the speed by 5% each time the loop comes around.",
          settings: ["ramp"],
        },
        {
          name: "Stop getting faster at",
          text: "The speed where that climb ends, from 25% to 200%. It is 100% until you change it.",
        },
        {
          name: "Wait for me",
          text: "For a MIDI keyboard connected to your device. The music stops at each note until you play it, and a chord waits for all of its notes. It waits for the parts you switched off under **Hear**, or for every part if they are all on.",
        },
        {
          name: "Show the notes on a keyboard",
          text: "Lights the notes on piano keys under the score as they come. It shows all parts, also the silent ones.",
          settings: ["keyboard"],
        },
        {
          name: "Note size",
          text: "**Small**, **Normal**, **Large** or **Largest**. Larger notes mean fewer bars on each line.",
        },
        {
          name: "Show",
          text: "For a score with several staves: **All staves**, or one of them, the same as tapping it.",
        },
      ],
    },
    {
      title: "After a run with Wait for me",
      items: [
        {
          name: "The button for your weakest bars",
          unnamed: true,
          text: "If you played wrong notes in a run of several bars, the tool offers to loop the bar with the most of them, sometimes with the bar beside it. It waits for you until you play the loop twice in a row without a wrong note. Then it plays those bars in time, from about 70% of your speed, and gets faster until it reaches your speed.",
        },
        {
          name: "Back to the whole piece",
          text: "Leaves that loop early.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice with it",
    body: [
      { h2: "Work a hard passage up to speed" },
      "Loop two to four bars and set the speed to 50% or 60%. Turn on **A little faster each loop**, and set **Stop getting faster at** to the speed you need. Play along until you start to miss notes, go back 10%, and begin again. End with **Play once** to hear whether it holds without the repeats.",
      { h2: "Put two hands together" },
      "Open a piano piece and switch off the **Right hand** under **Hear**. Play the right hand yourself while the left hand sounds. Then swap. When both feel easy, switch both off, turn on **Click on every beat**, and play alone while the score keeps your place.",
    ],
  },
  questions: [
    {
      q: "Can I open a PDF or a MuseScore file?",
      a: "Not directly. Open the piece in the program it was written in and export it as MusicXML. A MuseScore `.mscz` file has to be exported that way too.",
    },
    {
      q: "Why is there no sound with Wait for me?",
      a: "In that mode the tool only listens to your MIDI keyboard and moves on when you are right. You hear your own instrument. Turn **Wait for me** off to hear the other parts.",
    },
    {
      q: "Why can't I open a score on my other device?",
      a: "Signed in, the list and your settings follow you, but the file itself stays on the device where you opened it. Open the file once on the other device to keep it there too.",
    },
    {
      q: "Does it play dynamics and grace notes?",
      a: "Both are drawn on the page. Grace notes are left out of the sound, and scores exported from notation programs play every note equally loud.",
    },
    {
      q: "Can I do this with a recording?",
      a: "Yes, with another tool. See [how to slow down and loop part of a song](/guides/slow-down-and-loop-a-song).",
    },
  ],
  tech: [
    "Score Player is one HTML file built around `<lab-sheet>`, the Practice Lab SDK's element for whole scores.",
    { h2: "Drawing the score: MusicXML" },
    "MusicXML describes music as notes, bars and parts, not as a picture. A score can be drawn again at any size, and the tool knows which note sounds when. The drawing is done by OpenSheetMusicDisplay, an open-source library. An `.mxl` file is the same text, compressed.",
    { h2: "From notes to sound: `lab.sound`" },
    "When a score opens, the SDK walks through it once and lists each moment a note starts, with repeats and endings written out in playing order. Tied notes are joined, tempo changes are followed, and a transposing part, such as a clarinet in B♭, plays at the pitch it really sounds. Each part gets the instrument the file names, or the nearest one available, played from recorded notes. A drum part plays on a drum kit.",
    "Nothing is stretched when you slow down. The same notes are played further apart, so the pitch and the tone don't change.",
    { h2: "Timing and the lit notes" },
    "Notes are handed to the audio system up to 0.15 seconds before they are due, each with its exact time on the audio hardware's clock. The lights follow what you hear, allowing for the delay your device reports. A new speed is applied at a bar line, so no bar is half slow and half fast.",
    { h2: "Waiting for you: `lab.midi`" },
    "A MIDI keyboard sends the number of each key you press, not sound, so there is no pitch to guess. The tool compares that number with the notes at the cursor. A note in the wrong octave has another number and counts as wrong. Wrong notes are counted by bar, which is how the weakest bars are found.",
    { h2: "Keeping your scores: `lab.memory`" },
    "The notes of each score are compressed and kept on your device, with the speed, the loop and the silent parts beside them. The samples come from `lab.library`, the SDK's collection of free scores, and their credit is shown under the music.",
  ],
} satisfies ToolGuide;
