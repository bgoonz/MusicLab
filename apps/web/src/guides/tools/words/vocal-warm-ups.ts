import type { ToolGuide } from "../types";

export default {
  intro:
    "Vocal Warm-Ups plays a short pattern on the piano, you sing it, and the key moves up a half step. It goes to the top of the range you set, then back down. This guide shows how to find your range, what each exercise is for, and how to change the pace.",
  start: {
    title: "Your first warm-up, step by step",
    steps: [
      "Press **Find my range** and allow the microphone. Sing an easy low note for about a second, then an easy high one, and press **Done**. Or choose your voice type under **Your voice**.",
      "Choose an exercise at the top. **Lip trill** is a gentle first one.",
      "Press **Start**. You hear the chord of the key, then the pattern.",
      "When it says **Your turn: sing it**, sing the pattern back. The notes light up in time.",
      "Keep going as the key climbs and comes down again. Stop if a key feels strained.",
    ],
    after: [
      "The line under the key says where you are, such as `3 of 25 · going up`. If you stop, **Start** carries on from the same key.",
    ],
  },
  controls: [
    {
      title: "The exercise",
      items: [
        {
          name: "Exercise",
          text: "Four patterns. **Siren** slides up an octave and back on “ng” or “oo”, to join your low and high notes smoothly. **Scale** sings five notes up and down, one a beat, for clear and even notes. **Lip trill** buzzes the lips up and down a chord, which keeps the air moving without pressing. **Trill slide** does the same as a slide up a fifth and back. A line under the buttons reminds you how to sing each one.",
          settings: ["exercise"],
        },
        {
          name: "The arrows beside the key",
          unnamed: true,
          text: "Move a half step lower or higher. While it plays, the exercise starts again in the new key. Use the left one as soon as a key feels too high.",
        },
        {
          name: "The notes",
          unnamed: true,
          text: "The names of the notes in this key, drawn higher and lower as your voice goes. An arrow between two notes means slide.",
        },
      ],
    },
    {
      title: "Playing",
      items: [
        {
          name: "Start",
          text: "Starts the warm-up, and stops it. After the last key, it begins again at the bottom.",
        },
        {
          name: "Tempo",
          text: "From 60 to 160 BPM. Slower needs more breath for each pattern, so don't take slow to mean easy. A change is heard from the next key.",
          settings: ["bpm"],
        },
        {
          name: "How you sing it",
          text: "**Hear it first** plays the pattern, then gives you your first note and leaves you to sing alone. **Sing along** plays it once and you sing with it, which is quicker and gives more support.",
          settings: ["mode"],
        },
      ],
    },
    {
      title: "Your range",
      items: [
        {
          name: "Your voice",
          text: "**Bass (E2–C4)**, **Baritone (G2–E4)**, **Tenor (C3–G4)**, **Alto (F3–C5)**, **Mezzo (A3–E5)**, **Soprano (C4–A5)** or **My own range**. These are comfortable ranges for warming up, a little inside what each voice can reach.",
          settings: ["voice"],
        },
        {
          name: "Find my range",
          text: "Listens for the lowest and highest notes you hold for at least half a second, and shows them as you go. **Done** saves them as your own range.",
        },
        {
          name: "Lowest",
          text: "Appears with **My own range**, next to **Highest**. Set either by hand, from C2 to C6. Lower the top note on a day when your voice is tired.",
        },
      ],
    },
  ],
  practice: {
    title: "Two short vocal warm-ups",
    body: [
      { h2: "A few minutes before you sing" },
      "Begin with **Lip trill** on **Sing along**, all the way up and down. Then choose **Siren**. It needs a full octave, so it goes through fewer keys. Finish with **Scale** on “nee”, lightly. You can change the exercise without stopping. It starts at the next key.",
      { h2: "Sing in tune without the piano" },
      "Choose **Scale** and **Hear it first**. Listen to the pattern and hear it in your head during the short gap. Then sing it alone from your starting note. When the next key's chord sounds, notice whether it is a half step away from where you ended. If it doesn't, you drifted. To see how far off a single note is, use the tuner in the [tuner guide](/guides/chromatic-tuner-guide).",
    ],
  },
  questions: [
    {
      q: "How do I know which voice type I am?",
      a: "You don't need to. Press **Find my range** and the keys are chosen from the notes you sang. A voice type is only a quick start.",
    },
    {
      q: "How high should I go?",
      a: "As high as it stays easy. If your throat tightens, or you have to get louder to reach a note, press the left arrow or stop. A warm-up should never hurt.",
    },
    {
      q: "Does it tell me if I sing in tune?",
      a: "No. The microphone is used only to find your range. During the exercises nothing listens and nothing is scored.",
    },
    {
      q: "Why does it say the exercise doesn't fit?",
      a: "The pattern is wider than your range. The siren climbs 12 half steps, the lip trills and the scale 7. Pick a smaller one, or widen the range if you can do so comfortably.",
    },
    {
      q: "I can't do a lip trill. What now?",
      a: "Loosen your lips and send a steady stream of air through them. If they still won't buzz, sing the same notes on “oo”. The piano pattern is the same.",
    },
  ],
  tech: [
    "Vocal Warm-Ups is one HTML file. Its sound, its note names and its microphone readings come from the Practice Lab SDK.",
    { h2: "Choosing the keys" },
    "The tool begins with your lowest note as the first key. It adds keys a half step apart for as long as the top of the pattern stays inside your range, then adds the same keys in reverse. A tenor range with the lip trill gives 13 keys up and 12 back down, 25 in all. If you change the exercise partway, the list is made again and you go on from the key you just sang.",
    { h2: "The piano: `lab.sound`" },
    "The piano is made of recorded notes. For each key, the chord, the pattern and your starting note are given to the audio system with their exact times. A busy page can't make them stumble.",
    { h2: "The slides: `lab.sound.drone`" },
    "A piano can't slide, so the siren and the trill slide use a soft, plain tone. It starts on the key note and glides to the next one over four beats for the siren, or two for the trill slide. The piano plays only the first note of the slide, to help you find it.",
    { h2: "Lights and words" },
    "The lit note and the words **Your turn: sing it** follow the audio clock. The tool works out how far away each note is on that clock and sets a timer for it. There is no metronome behind this tool. Each pattern is timed from its own start.",
    { h2: "Finding your range: `lab.mic` and `lab.analysis`" },
    "While you sing, the app works out the pitch of your voice about 40 times a second. This happens on your device, and the tool gets the pitch readings, never the sound. `lab.analysis.range` then groups readings that stay on the same note, leaves out any that last less than half a second, and returns the lowest and the highest. Nothing plays meanwhile, so the microphone hears only you.",
    { h2: "Names that fit the key: `lab.theory`" },
    "Each note is named by its interval above the key note, not looked up in a fixed list. That way the third of D♭ major reads F and the third of E major reads G♯, as they would in printed music.",
  ],
} satisfies ToolGuide;
