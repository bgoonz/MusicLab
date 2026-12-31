import type { ToolGuide } from "../types";

export default {
  intro:
    "A polyrhythm is two even rhythms played in the same space of time, such as three notes against two. This trainer plays both and shows where they meet. You take over one voice, then the other, then both, and see how early or late each note was.",
  start: {
    title: "How to use the polyrhythm trainer",
    steps: [
      "Leave **Polyrhythm** on **3 against 2** if you are new to this. The first number is the high voice and the second is the low voice.",
      "Set a slow tempo. The number is the speed of the low voice's notes.",
      "Under **How you play**, choose **Tap the pads** or **Clap (microphone)**.",
      "Press Play. You get one bar of count-in, and then a full cycle with both voices. Just listen to that one.",
      "Join in on the second cycle with the low voice while the tool plays the high one. A green circle around a dot means you got that note.",
      "Read the score after each cycle. When several in a row are 90 or more, choose **Play high voice**, and then **Play both voices**.",
    ],
    after: [
      "On a computer, Space taps the voice you play while the trainer runs. With both voices, F is the high one and J is the low one. K starts and stops the trainer, and Escape stops it.",
    ],
  },
  controls: [
    {
      title: "The choices at the top",
      items: [
        {
          name: "Polyrhythm",
          text: "**3 against 2**, **2 against 3**, **4 against 3**, **3 against 4**, **5 against 4**, **5 against 3** or **7 against 4**. If you change it while playing, the new one begins on the next shared first beat.",
          settings: ["ratio"],
        },
        {
          name: "You play",
          text: "**Play low voice**, **Play high voice** or **Play both voices**. The tool goes silent on the voice you take. **Just listen** leaves both to the tool and scores nothing, which is useful for learning how the pattern sounds.",
          settings: ["play"],
        },
        {
          name: "How you play",
          text: "**Tap the pads** uses the pads or the keyboard. **Clap (microphone)** hears claps, or notes with a clear start on an instrument. A phone starts with the microphone and a computer with the pads, until you choose.",
          settings: ["input"],
        },
        {
          name: "How strict",
          text: "How close a note must be to count as on time: about 50 ms with **Lenient timing**, 35 ms with **Moderate timing** and 21 ms with **Strict timing**. Start lenient with a new pattern, then tighten it.",
          settings: ["strictness"],
        },
        {
          name: "Tempo",
          text: "From 30 to 160 BPM, counted in notes of the low voice. In 3 against 2 at 60 BPM, the low voice plays once a second. A change waits for the start of the next cycle.",
          settings: ["bpm"],
        },
      ],
    },
    {
      title: "The picture of the rhythm",
      items: [
        {
          name: "The two tracks",
          unnamed: true,
          text: "One row of dots for the high voice and one for the low. The dots with a dashed edge are yours. A line moves across as the cycle plays. When you play, a green circle marks a note on time, an amber line one that was a little early or late, and a red line one that was further off.",
        },
        {
          name: "Shared pulse",
          text: "Divides the cycle into the smallest steps both voices fit on: six for 3 against 2, twelve for 4 against 3. The colored steps show who plays where. If a note keeps landing wrong, find its step here.",
        },
        {
          name: "The counting line",
          unnamed: true,
          text: "Gives you words to say. For 3 against 2 it is “1, 2-and, 3”. For 5 against 3, which has no easy spoken count, it gives the numbers of the 15 steps instead.",
        },
      ],
    },
    {
      title: "Playing and scoring",
      items: [
        {
          name: "The pads",
          unnamed: true,
          text: "One for each voice you play. They are hidden while you use the microphone.",
        },
        {
          name: "The feedback",
          unnamed: true,
          text: "Shows your last note, the score of the last cycle, and a count of your cycles with their average. It also keeps your best cycle for each polyrhythm, with its tempo.",
        },
      ],
    },
    {
      title: "Practice helpers",
      items: [
        {
          name: "Listen to one cycle first",
          text: "Plays the first cycle in full before you join. Turn it off when you know the pattern and want to start right after the count-in.",
          settings: ["listenFirst"],
        },
        {
          name: "Play my voice quietly",
          text: "Keeps your own voice faintly in the background as a guide. Use it when you get lost, then turn it off to check that you can do without it.",
          settings: ["guide"],
        },
        {
          name: "Speed up after 4 clean cycles",
          text: "Raises the tempo by 4 BPM each time you score 90 or more in four cycles in a row, up to 160 BPM.",
          settings: ["speedUp"],
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice polyrhythms",
    body: [
      { h2: "Say it before you play it" },
      "Choose **4 against 3** and **Just listen**, at about 40 BPM. Say the counting line out loud with the tool until the words fit the sound. Then choose **Play low voice** and keep saying it while you tap. Your voice holds the pattern together while your hand learns its part. For 3 against 2 with both hands, follow the [step-by-step guide](/guides/three-against-two).",
      { h2: "Let clean playing raise the tempo" },
      "Pick a voice you can already play and turn on **Speed up after 4 clean cycles**. Start slower than you need to. The tempo only moves when you have been steady for four cycles, so it stops rising at the speed where your timing slips. Note that number. Next time, start 10 BPM below it, and try the other voice.",
    ],
  },
  questions: [
    {
      q: "What is the difference between 3 against 2 and 2 against 3?",
      a: "The rhythm is the same. The voices trade places: in 2 against 3 the high voice plays two notes and the low voice three. The tempo follows the low voice, so its number means something else too.",
    },
    {
      q: "How is the score worked out?",
      a: "Each note on time counts in full. One a little off counts three quarters, and one further off less than half. A missed note counts nothing, and each extra note takes off half a note. When you play both voices, the score is the average of the two.",
    },
    {
      q: "Do I need headphones to clap?",
      a: "No, but they help. Without them the microphone also hears the tool's own notes. The tool knows when it played them and leaves them out, but a soft clap at the same moment can be hard to tell apart.",
    },
    {
      q: "When both notes fall together, do I clap twice?",
      a: "No. If you play both voices with the microphone, one clap on the shared beat counts for both.",
    },
    {
      q: "Why did nothing count in the first cycle?",
      a: "**Listen to one cycle first** is on. The first cycle is there to hear, and your notes count from the second.",
    },
  ],
  tech: [
    "The Polyrhythm Trainer is one HTML file. It gets its clock, sound, microphone and scoring from the Practice Lab SDK.",
    { h2: "One bar, two voices: `lab.clock`" },
    "One cycle is one bar of the clock, with as many beats as the low voice has notes. On each downbeat the tool works out the whole cycle: it divides the bar's length evenly by each voice's number of notes, and hands every note to `lab.sound` with its exact time. The two voices share a start and an end, so they can't drift apart.",
    "This is also why changes wait for the downbeat. A new tempo is set with `lab.clock.setBpm` at that moment, after which the next cycle is laid out at the new length.",
    { h2: "The shared grid" },
    "The number of steps is the least common multiple of the two voices, the smallest number both divide into. For 5 and 4 it is 20. The counting line is built by rule from the same numbers, using “1-e-and-a” when one voice has four notes and “1-and” when it has two.",
    { h2: "Scoring: `lab.score.match`" },
    "A tap is timed with `lab.clock.inputTime()`, which allows for the time the sound takes to reach you. Each voice is matched on its own: every written note gets at most one played note, in order, and the closest fit wins. Strictness changes only how a matched note is rated, not which note your tap belongs to. A cycle is scored one beat after it ends, so a late last note is still counted.",
    { h2: "Hearing claps: `lab.mic`" },
    "The microphone sound is analyzed on your device, and the tool receives only events: when a sound started, how loud it was and how bright. A clap has a lot of high sound in it and a marimba note has little. The tool compares each event with the notes it was playing at that time, and learns from the first ones how loud they come back through your speakers. What sounds like its own note is ignored, and everything else goes to the nearest written note.",
    "On the shared downbeat, the other voice plays more softly while you use the microphone, so your clap stands out. The first time you listen on a set of speakers or headphones, the app may play a few short sounds to measure their delay. The [accuracy page](/accuracy) explains that check.",
  ],
} satisfies ToolGuide;
