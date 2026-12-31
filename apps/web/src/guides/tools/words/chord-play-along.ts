import type { ToolGuide } from "../types";

export default {
  intro:
    "Chord Play-Along plays any chord progression you give it with drums, bass and a chord instrument. You can improvise over it, sing to it, or take a part yourself and let the band play the rest. This guide shows how to enter chords, what each setting changes, and how the band decides what to play.",
  start: {
    title: "Your first backing track, step by step",
    steps: [
      "Choose a progression under **Ready-made**, or press **Clear** and build your own.",
      "Press a note, such as **C**. It is added as the next chord. Then choose its kind, an extension such as 7 or maj7, and another bass note if you want one.",
      "Press **Next chord**, then the next note. Each chord fills one bar.",
      "Choose a groove under **Band**. It sets the drums, and the rhythm and sound of the other players with them.",
      "Set the tempo and press **Play**. The band counts you in. The large name is the chord to play now, and the line under it says what comes next.",
    ],
    after: [
      "To change a chord later, press it in the chart. If something goes wrong, **Undo** takes back the last change, up to 50 of them.",
    ],
  },
  controls: [
    {
      title: "Entering chords",
      items: [
        {
          name: "The chord picker",
          unnamed: true,
          text: "The notes from C to B add a chord, and ♭ and ♯ alter its root. The next row is the kind: **Major**, **Minor**, **Dim**, **Aug**, **Sus4**, **Sus2** or a power chord (**5**). The row after that has the extensions that fit the kind. The last menu sets the bass note, for chords like C/E. While the band is stopped, you hear each choice.",
        },
        {
          name: "Type",
          text: "Opens a text box for chord names with spaces between them, such as `Dm7 G7 Cmaj7`. It also reads a full chart. Put bars between | signs, two chords in one bar for half a bar each, and % for a bar that repeats. Sections go in brackets, as in `[A]`, and repeats between |: and :| signs. Write 3/4 or 4/4 where the meter changes. A section can name its own style, as in `[B: bossa]`.",
          settings: ["progression"],
        },
        {
          name: "Ready-made",
          text: "Common progressions, a 12-bar blues, jazz standards' chord changes, and short vamps for improvising. Each one brings a groove and a bass line that suit it. You can change every chord afterward.",
        },
        {
          name: "Bars per chord",
          text: "How long each chord lasts, from 1 to 4 bars, when the chords have no bar lines. In a chart the bar lines decide, so the setting is hidden.",
          settings: ["barsPerChord"],
        },
      ],
    },
    {
      title: "The band",
      items: [
        {
          name: "Tempo",
          text: "From 40 to 280 BPM. You can change it while the band plays.",
          settings: ["bpm"],
        },
        {
          name: "Band",
          text: "The groove: **Pop**, **Rock**, **Ballad**, **Funk**, **Shuffle**, **Swing**, **Bossa nova**, **Jazz waltz (3/4)** or **No drums**. Swing, bossa nova and the waltz use an upright bass, and the others an electric one. A new groove comes in at a bar line.",
          settings: ["drums"],
        },
        {
          name: "Bass line",
          text: "**Roots** keeps to simple lines built on each chord's root. **Walking** plays a note on every beat that leads into the next chord. Choose **No bass (I'm the bassist)** to play it yourself.",
          settings: ["bass"],
        },
        {
          name: "Band plays the chords",
          text: "Turn it off to be the pianist or guitarist. The bass and drums carry on.",
          settings: ["chords"],
        },
        {
          name: "Chord sound",
          text: "**Piano**, **Electric piano**, **Organ**, **Nylon guitar** or **Strings**.",
        },
        {
          name: "Click",
          text: "Adds a metronome click to the band.",
        },
        {
          name: "Count-in",
          text: "**Off**, **1 bar** or **2 bars** before the first chord. The count shows large where the chord will be.",
        },
        {
          name: "Chords volume",
          text: "This and the sliders for bass and drums set how loud each player is.",
        },
      ],
    },
    {
      title: "Looping and changing",
      items: [
        {
          name: "Loop bars",
          text: "Turn it on, then press the first and the last bar of a hard spot in the chart. Only those bars play. Turn it off while the band plays and it goes on from where it is.",
          settings: ["loop", "loopFrom", "loopTo"],
        },
        {
          name: "Play a loop",
          text: "How many times the loop plays before it stops: **2 times**, **4 times**, **8 times** or **Until I stop**.",
          settings: ["loopRepeat"],
        },
        {
          name: "Speed up a loop",
          text: "Adds 2, 4, 6 or 10 BPM each time the loop comes around, until it reaches the number in **Speed up to**.",
          settings: ["rampStep", "rampTo"],
        },
        {
          name: "Change key",
          text: "Moves the whole progression each time through: up a fourth, a half step, a whole step or a minor third, or to a random key. **Up a 4th each time (all 12)** takes you through every key. The chart shows the new chord names as the key changes.",
          settings: ["keys"],
        },
        {
          name: "Random progressions",
          text: "Plays your progression, then a new one of the same length, and so on. Each new one stays in the key or moves to a close one. **New progression after** sets how many times each is played: 2, 4 or 8.",
          settings: ["switch", "switchEvery"],
        },
      ],
    },
    {
      title: "What you see",
      items: [
        {
          name: "Show",
          text: "**Chord names** shows only the chart. **Guitar shapes**, **Ukulele shapes** and **Piano shapes** add the fingering for each chord, chosen so your hand moves as little as possible. The arrows beside a shape try others, and **Hear it** plays it. **Scale on piano** and **Scale on guitar** show a scale that fits the chord being played, with its root marked.",
          settings: ["shapes", "scale"],
        },
        {
          name: "Five-note scales to improvise with",
          text: "Shows the major or minor pentatonic in place of the full scale. Fewer notes to choose from make it easier to start.",
        },
        {
          name: "Show as numbers",
          text: "Names the chords by their place in the key (I, IV, V7) if the chords fit one key clearly.",
        },
        {
          name: "Show chords for",
          text: "For transposing instruments. Choose **B♭ instrument** for trumpet, clarinet or tenor sax, **E♭ instrument** for alto or baritone sax, or **F instrument** for horn. You read the chords in your key and the band sounds at **Concert pitch**. Keep entering chords at concert pitch.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice with it",
    body: [
      { h2: "Get one hard change into your hands" },
      "Turn on **Loop bars** and press the two bars around the change. Set **Speed up a loop** to **+4 BPM each time** and **Play a loop** to **8 times**. Begin slow enough that the first time through is easy. If you play a chord instrument, turn off **Band plays the chords** so you hear yourself.",
      { h2: "Take a ii–V–I through the keys" },
      "Under **Ready-made**, choose **ii–V–I in C**, and set **Change key** to **Up a 4th each time (all 12)**. Say or play the chord names at a slow tempo first. Then play the third and seventh of each chord, and only then improvise. For more on soloing, see [solo over your own chords](/guides/solo-over-your-own-chords).",
    ],
  },
  questions: [
    {
      q: "Can I type a whole lead sheet?",
      a: "Yes, up to 1,000 characters. Press **Type** and put a | between bars. If the tool can't read something, it says what, and keeps the last chart it could read.",
    },
    {
      q: "Can I play the bass or chords myself?",
      a: "Yes. Under **Bass line** choose **No bass (I'm the bassist)**, or turn off **Band plays the chords**.",
    },
    {
      q: "How do I jump to another bar?",
      a: "On a computer, the left and right arrow keys move the band one bar back or on while it plays. To stay in one place, use **Loop bars**.",
    },
    {
      q: "Why doesn't it play the same thing every time?",
      a: "The players vary their rhythms, voicings and fills as real ones would. The chords and the form stay exactly as you wrote them.",
    },
  ],
  tech: [
    "Chord Play-Along is one HTML file. The chart, the band and the shapes all come from the Practice Lab SDK.",
    { h2: "Reading the chords: `lab.charts` and `lab.theory`" },
    "What you type goes through `lab.charts.parse`, which turns bars, sections, repeats, endings and time signatures into a list of bars, each with its chords and beats. The names are understood by `lab.theory`, which is built on the Tonal library, so Cmin7 and Cm7 are the same chord. `lab.patterns.transposeChord` moves the chart to a new key and spells the chords to suit it.",
    { h2: "The players: `lab.band`" },
    "The band is made while it plays; there is no recording of your progression. The chord player picks a voicing in the groove's style and moves to the nearest voicing of the next chord. The bass player leads into each change with an approach note. The drummer plays a fill at the end of every four and eight bars. In several 4/4 grooves, the drum parts are a real drummer's recorded bars, written down as notes and played on sampled drums. The instruments themselves are recorded notes, and only the ones your chords need are loaded.",
    "When the key is about to change, the tool tells the band which chart comes next. The last bar then leads into the new key, not back to the old one.",
    { h2: "Timing: `lab.clock`" },
    "All players follow one clock, which gives every note its exact time on the audio hardware's clock about a tenth of a second before it sounds. Loops use `lab.clock.setRange`, which holds the bars, the number of times and the tempo to add on each pass. Time signature changes go into the clock's tempo map. The chord names on the screen change when the chord is heard, not when it is scheduled.",
    { h2: "Shapes and scales: `lab.voicings`" },
    "For guitar and ukulele, the SDK works out playable fingerings from the tuning. `lab.voicings.voiceLead` then compares them along the whole progression and keeps the path with the least movement. The scale is chosen by rule from the chord's third, fifth and seventh: a minor seventh chord gets the dorian scale, for example, and a dominant seventh the mixolydian. It is a safe starting point, not the only right answer.",
  ],
} satisfies ToolGuide;
