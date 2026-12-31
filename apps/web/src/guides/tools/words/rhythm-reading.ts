import type { ToolGuide } from "../types";

export default {
  intro:
    "Rhythm Reading puts a written rhythm in front of you and checks how you play it. You tap, clap or play along with a click, and every note shows whether it was early, late or on time. Practice one bar until it is clean, or sight-read four new bars in one take.",
  start: {
    title: "How to practice reading rhythms",
    steps: [
      "Keep **Level 1: eighths** and a slow tempo for your first try. Look at the bar and count it: quarter notes are “1, 2”, and pairs of eighth notes are “1-and, 2-and”.",
      "Press Play. After one bar of count-in, the tool plays the rhythm once. Tap along with it. This bar is a warm-up and isn't scored.",
      "Keep going for four more bars, now without its help. The click stays, but the rhythm is yours.",
      "Look at the rows under the pad, one for each bar. A green circle is a note you got. A dot to the left of its line was early, and a dot to the right was late.",
      "Press **Hear your timing** to hear what you played over what was written.",
      "Play the same bar again until it is clean, then press **New rhythm**.",
    ],
    after: [
      "On a computer, tap with Space, F or J. F and J let two hands share a fast rhythm. K starts and stops, and Escape stops.",
    ],
  },
  controls: [
    {
      title: "Above the tool",
      items: [
        {
          name: "Music",
          text: "Replaces the made-up rhythms with real music. Choose a short example or one of the free scores, or press **Import score or tab…** to use a few bars from your own MusicXML, Guitar Pro or text tab file. The passage opens for sight-reading at its own tempo. Only its rhythm is checked, not the pitches.",
        },
      ],
    },
    {
      title: "What you read and how you play",
      items: [
        {
          name: "Read",
          text: "**Practice 1 bar** gives you one bar with a warm-up and four scored repeats. **Sight-read 4 bars** gives you four different bars, played once with no warm-up.",
          settings: ["mode"],
        },
        {
          name: "Level",
          text: "**Level 1: eighths** has quarter notes, pairs of eighths and quarter rests. **Level 2: sixteenths** adds groups with sixteenth notes. **Level 3: off-beats** adds dotted eighths, eighth rests on the beat and syncopated groups. Each level keeps the rhythms of the ones before it.",
          settings: ["level"],
        },
        {
          name: "You play",
          text: "**Tap along** uses the pad or the keyboard. **Use the microphone** listens for claps or for notes on an instrument. Start each note clearly, because the tool hears the start of a sound, not its length.",
        },
        {
          name: "How strict",
          text: "How close a note must be to count as on time: 45 ms with **Timing: lenient**, 30 ms with **Timing: moderate** and 18 ms with **Timing: strict**. You choose it in **Practice 1 bar**, and it applies to sight-reading too.",
          settings: ["strictness"],
        },
        {
          name: "Reading time (s)",
          text: "How long you can look at a sight-reading passage before the count-in, from 0 to 30 seconds. It shows only for **Sight-read 4 bars**.",
          settings: ["scan"],
        },
      ],
    },
    {
      title: "Playing",
      items: [
        {
          name: "Tempo",
          text: "From 30 to 140 BPM. If you make mistakes, lower it before you choose an easier level.",
          settings: ["bpm"],
        },
        {
          name: "New rhythm",
          text: "Writes another bar at the same level. In sight-reading it is called **New passage**. Those passages are numbered, and the same number at the same level is always the same music, so a teacher can give a whole class one passage in a [link with settings](/guides/send-a-student-an-exercise).",
          settings: ["passage"],
        },
        {
          name: "Tap the rhythm",
          text: "The pad to tap on. It turns green for a note that was close and red for one that was far off or didn't belong. The words above it give the timing of your last note.",
        },
        {
          name: "Hear your timing",
          text: "Appears after a take. The rim click is what was written and the clap is what you played. When the two sounds blur into one, you were together.",
        },
      ],
    },
    {
      title: "Your results",
      items: [
        {
          name: "The timing rows",
          unnamed: true,
          text: "One row for each scored bar in **Practice 1 bar**. The small lines are the written notes. An empty red ring is a missed note and a red diamond is an extra one. The number at the end is that bar's score. In sight-reading, the notes on the staff are colored after the take instead.",
        },
        {
          name: "The figures",
          unnamed: true,
          text: "**Hits** counts the notes you played. **Missed** counts missed and extra notes together. **Avg off** is how far from the beat you were on average. **Score** goes up to 100. **Best** is your smallest average in a take with nothing missed and nothing extra.",
        },
        {
          name: "Earlier takes",
          text: "Keeps up to ten **Practice 1 bar** takes from this visit, so you can see whether the same note is late every time.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice rhythm reading",
    body: [
      { h2: "Fix the note that is always late" },
      "Play one take of **Practice 1 bar** and find the note with a dot on the same side in every row. Say the count for that beat slowly, such as “2-e-and-a” for four sixteenths. Play two more takes and watch only that note. If it was late after a rest or a long note, think of the small beats going on inside it.",
      { h2: "Sight-read without stopping" },
      "Choose **Sight-read 4 bars** and 15 seconds of reading time. Use the time to find the hardest beat and count through it. Then play all four bars and don't stop for a mistake, because keeping your place is the skill you are training. Do three new passages. If you got through all of them, take a few seconds off the reading time before you raise the tempo.",
    ],
  },
  questions: [
    {
      q: "Why wasn't my first bar scored?",
      a: "In **Practice 1 bar** the first bar after the count-in is a warm-up, and the tool plays it with you. Scoring starts in the next bar.",
    },
    {
      q: "What do rushing and dragging mean?",
      a: "Rushing is playing ahead of the beat, and dragging is playing behind it. If a take wasn't on time, the tool says which way you leaned. When your notes fall on both sides, work on evenness first.",
    },
    {
      q: "Why does the microphone count notes I didn't play?",
      a: "It counts the start of every sound it hears, so talking or a chair can count too. It learns how its own click comes back from your speakers during the count-in and leaves that out, so stay quiet until you play. If it still counts too much, use headphones, or tap instead.",
    },
    {
      q: "Can I use my own sheet music?",
      a: "Yes, as a MusicXML, Guitar Pro or text tab file. Choose the part and the bars you want. A photo or a PDF can't be read here.",
    },
  ],
  tech: [
    "Rhythm Reading is one HTML file that takes its notation, clock, microphone and scoring from the Practice Lab SDK.",
    { h2: "Writing the rhythm: ABC notation" },
    "Each beat is one of nine small patterns: three in level 1, and three more in each level after it. The tool picks four of them for a bar and never leaves a bar empty. They are written as ABC, a way of typing music as text, and drawn on the staff by the SDK. A sight-reading passage comes from `lab.random.seeded`, which makes the same choices each time it is given the same level and number.",
    { h2: "Timing: `lab.clock`" },
    "The click and the written notes come from the same clock. On each beat the tool receives the beat's exact time on the audio hardware's clock, and places that beat's notes at their fraction of it. An eighth note after the beat is due half a beat later. The list of due times is what you are compared with.",
    { h2: "When did you play?" },
    "A tap is read with `lab.clock.inputTime()`, the time of what you are hearing at that moment. The delay of your speakers or headphones is allowed for. With the microphone, `lab.mic.onOnset` reports the start of each sound. The sound is analyzed on your device, and the tool gets the times and not the recording. The first time you use a pair of headphones or a speaker, the app may play a few short sounds to measure the delay.",
    { h2: "Early, late or missed: `lab.score.match`" },
    "After every note, everything you have played is matched again with everything that was due. Each written note takes at most one of yours, in order, and the closest overall fit wins. This keeps one extra tap from pushing all the notes after it out of place. A note is called missed only when it is too late for it to come.",
    "**How strict** changes the limits for a green circle and for a close note. It doesn't change how far away a note can be and still belong, so a strict setting rates you harder without turning late notes into missed ones. The [accuracy page](/accuracy) says how the timing is tested.",
    { h2: "Hearing it back" },
    "**Hear your timing** doesn't play a recording. The tool keeps the due times and your times, and plays them again with two drum sounds, a rim click and a clap.",
  ],
} satisfies ToolGuide;
