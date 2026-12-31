import type { ToolGuide } from "../types";

export default {
  intro:
    "The Ear Trainer plays something and asks you to name it: an interval, a chord, a scale or a chord progression. It helps to begin with intervals, because chords and scales are made of them, and progressions are made of chords. This guide gives you a place to begin, explains every setting, and shows how the sounds you miss come back.",
  start: {
    title: "How to begin with ear training",
    steps: [
      "Press **Intervals**. An interval is the distance between two notes. Keep **4ths, 5ths, octave** and **Ascending**, a good small group to begin with.",
      "Press **Start** and listen. Sing or hum both notes before you answer. **Replay** plays them again.",
      "Press the name you think it is.",
      "After a miss, press your own answer and then the right one. Both play from the same note, so you can hear the difference.",
      "Press **Next** to go on, or **Stop** to see your result.",
    ],
    after: [
      "On a computer, 1 to 9 choose an answer, Enter goes to the next question, and K starts and stops.",
    ],
  },
  controls: [
    {
      title: "Intervals",
      items: [
        {
          name: "The mode buttons",
          unnamed: true,
          text: "**Intervals**, **Chords**, **Scales** or **Progressions**. Each keeps its own settings and scores.",
          settings: ["hear"],
        },
        {
          name: "Intervals",
          text: "Which ones you are asked: **4ths, 5ths, octave**, **Seconds and thirds**, **6ths and 7ths**, all up to an octave, or **9ths to 2 octaves**. **Choose your own…** opens a list where you tick at least two.",
          settings: ["focus"],
        },
        {
          name: "Direction",
          text: "**Ascending**, **Descending**, **Up or down**, or **Together**. The same interval feels different going down, so practice both.",
          settings: ["direction"],
        },
        {
          name: "Instrument",
          text: "**Piano**, **Guitar**, **Violin**, **Flute** or **Alto sax**. Change it now and then, so you learn the interval and not one instrument's sound.",
          settings: ["sound"],
        },
        {
          name: "Always on C",
          text: "Puts the lower note on C every time, so only the upper one changes. It is easier, and good for a first look at a new group. In Chords, it keeps the root on C.",
        },
        {
          name: "Next by itself",
          text: "Goes on after a right answer. A wrong one waits, so you can compare. Chords has it too.",
        },
      ],
    },
    {
      title: "Chords",
      items: [
        {
          name: "Chords",
          text: "**Major and minor**, **All four triads** (with diminished and augmented), **Seventh chords**, **Triads and sevenths**, or sus chords, sixths and more sevenths.",
          settings: ["types"],
        },
        {
          name: "Play",
          text: "**Broken first** plays the notes one by one, then together. **Block chord** plays them only together, which is harder.",
          settings: ["chordPlay"],
        },
        {
          name: "Voicing",
          text: "**Root position** keeps the chord's root at the bottom. **Inversions too** may put another chord note there. **Open (spread out)** moves the third up an octave.",
          settings: ["voicing"],
        },
      ],
    },
    {
      title: "Scales",
      items: [
        {
          name: "Scales",
          text: "From **Major, Dorian, Mixolydian** to the three minors, all seven modes, pentatonics and blues, and symmetrical scales such as whole tone.",
          settings: ["scales"],
        },
        {
          name: "Play",
          text: "**Ascending** or **Up and down**. Melodic minor comes down as natural minor, as in classical music.",
        },
        {
          name: "Root drone",
          text: "Holds the scale's first note underneath. Every other note is then heard against home, which makes a mode's character clearer.",
          settings: ["drone"],
        },
      ],
    },
    {
      title: "Progressions",
      items: [
        {
          name: "Style",
          text: "**Pop and rock**, **Jazz**, **Blues**, **Country and folk**, **Gospel and soul**, **Bossa nova**, **Classical** or **All styles**. Each has five or six progressions, and the loop repeats until you stop it.",
          settings: ["set"],
        },
        {
          name: "Slower",
          text: "Plays at three quarters of the tempo, so you have longer to hear each chord.",
          settings: ["slow"],
        },
        {
          name: "The bars",
          unnamed: true,
          text: "One box for each bar, lit as it plays. After your answer they show the chords, as Roman numerals and as names in the key you heard.",
        },
      ],
    },
    {
      title: "Your progress",
      items: [
        {
          name: "Score",
          text: "Right answers and questions since you opened the mode. **Streak** counts right answers in a row, and **Best streak** is kept for next time.",
        },
        {
          name: "Your intervals",
          text: "Your accuracy for each interval in the group, with the weakest named. Chords and Scales have their own.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ear training exercises",
    body: [
      { h2: "Sing it before you name it" },
      "In **Intervals**, start with **4ths, 5ths, octave**, going up. After each question, sing the two notes, then sing them once more slowly. Name the interval only then. When you get most of them right, choose **Descending**. Next, do **Seconds and thirds** the same way, then **6ths and 7ths**.",
      { h2: "Find the third in a chord" },
      "In **Chords**, choose **Major and minor** and **Broken first**. Sing the first two notes you hear. In root position that is the root and the third: wider in major, a half step narrower in minor. When you can hear it in the broken chord, change to **Block chord** and try to pick the third out. Then add **All four triads**.",
    ],
  },
  questions: [
    {
      q: "What should I learn first, and what next?",
      a: "Intervals going up, then down. Then major and minor chords, and the other triads. Scales come next, and progressions last. For progressions, stay on one style and follow the bass before the rest.",
    },
    {
      q: "Do the sounds I miss come back?",
      a: "In Intervals, Chords and Scales, yes: the ones you miss are asked more often, also when you return another day. Progressions are picked at random. Inside a [practice routine](/guides/practice-routines), missed items from earlier sessions return in all four.",
    },
    {
      q: "Do I need perfect pitch?",
      a: "No. The starting note changes from question to question, so what you learn is the distance between notes. Musicians call that relative pitch.",
    },
    {
      q: "How do I use this in real music?",
      a: "Pick a progression you can name here and play it yourself. You can type it into [Chord Play-Along](/guides/chord-progression-play-along-guide) and hear a band play it, also in other keys.",
    },
  ],
  tech: [
    "The Ear Trainer is one HTML file with four quizzes, made with the Practice Lab SDK. It doesn't use the microphone.",
    { h2: "Playing the question: `lab.sound`" },
    "The notes come from recordings of real instruments. `lab.sound.sequence` takes the notes and the gap between them, and gives each an exact time on the audio system. `lab.sound.notes` plays them together. When you compare an answer, the tool keeps the question's starting note and direction and changes only the interval.",
    "The drone in Scales is different. It is a synthesized tone, which can hold for as long as the scale lasts and fades out afterward.",
    { h2: "Chords that sound alike" },
    "`lab.theory` spells each chord and scale. Some inverted chords have the same notes as another chord: C D G is Csus2, and also Gsus4 upside down. If both are among your answers and the root isn't fixed, the tool asks them in root position, so there is one right answer.",
    { h2: "The band: `lab.band` and `lab.clock`" },
    "A progression is stored as Roman numerals, such as ii7, V7 and Imaj7. For each question the tool picks a key, turns the numerals into chords and gives them to `lab.band`, which plays drums, bass and a chord instrument in the chosen style. All progressions in a style share one band and one tempo, so only the harmony gives the answer away.",
    "Classical is written out in four voices, so each voice moves properly to the next chord. `lab.clock` times both, and `lab.clock.setRange` makes the bars loop.",
    { h2: "What comes next: `lab.tally`" },
    "For each interval, chord and scale, the tool saves the last 20 answers. One you always miss is about four times as likely to be asked as one you always get right, and the same one isn't asked twice in a row. After a miss, `lab.theory.hint` says what separates the two sounds, such as a third that is a half step lower.",
  ],
} satisfies ToolGuide;
