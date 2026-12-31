import type { ToolGuide } from "../types";

export default {
  intro:
    "This tool has two parts. **Find notes** teaches you where the notes are, one string at a time. **Shapes** marks frets on the neck and asks which note, interval or chord they make. Here is how to begin with a few strings, what each setting changes, and how to answer with your own instrument.",
  start: {
    title: "How to learn the notes on the neck",
    steps: [
      "Press **Find notes**, then **Name it**. On a phone, that button is in the Settings panel while Shapes is open.",
      "Open Settings, choose your instrument, and leave just one or two strings ticked under **Strings to practise**.",
      "Name the marked fret. Every place that note appears on the neck then lights up, up to fret 12.",
      "Press **Next** and keep going until that string is easy. Then add another.",
      "Switch to **Find it**. Now you get a name and tap the fret, or press **Listen** and play it.",
    ],
    after: [
      "On a computer, 1 to 9 press the first nine answers. Space goes to the next question.",
    ],
  },
  controls: [
    {
      title: "Find notes",
      items: [
        {
          name: "The Shapes and Find notes switch",
          unnamed: true,
          text: "Changes between the two parts. Each keeps its own scores.",
          settings: ["tool"],
        },
        {
          name: "Name it",
          text: "Marks a fret and asks for its note. **Find it** gives you a note and a string, which is closer to what you do when you play.",
          settings: ["finderMode"],
        },
        {
          name: "Listen",
          text: "In **Find it**, turns on the microphone so you can answer on your instrument. A wrong note isn't marked against you. The tool says what it heard and waits.",
        },
        {
          name: "Show me",
          text: "Gives the answer to a **Find it** question. It counts as a miss.",
        },
        {
          name: "Your strings",
          text: "Your accuracy on each string. **Ask the strings I miss more often** is on to begin with. Turn it off to practice all strings evenly.",
        },
        {
          name: "Instrument",
          text: "Guitar, bass or ukulele. Banjo is in Shapes only.",
        },
        {
          name: "Strings to practise",
          text: "Tick the strings you want. At least one stays on.",
        },
        {
          name: "Up to fret",
          text: "From 3 to 12, and 5 to begin with. A small number keeps your hand in one place.",
          settings: ["finderFrets"],
        },
        {
          name: "Play the note",
          text: "Plays the marked note, or the fret you tap. Turn it off to rely on your eyes alone.",
          settings: ["finderPlay"],
        },
      ],
    },
    {
      title: "Shapes",
      items: [
        {
          name: "The Notes, Intervals and Chords buttons",
          unnamed: true,
          text: "An interval is the distance between two notes, named from the lower to the higher. For a chord, you choose its root and then its kind.",
          settings: ["mode"],
        },
        {
          name: "The instrument menu",
          unnamed: true,
          text: "**Guitar**, **Bass**, **Ukulele** or **Banjo**. On bass, chords are laid out as arpeggios, one note after another across the strings.",
          settings: ["instrument"],
        },
        {
          name: "The menu of what is asked",
          unnamed: true,
          text: "A ready-made group: natural notes or all twelve, **2nds and 3rds** or other intervals, **Triads** or **Seventh chords**.",
          settings: ["noteSet", "intervalSet", "chordSet"],
        },
        {
          name: "The octave menu",
          unnamed: true,
          text: "For intervals: **Up to an octave** or **Up to two octaves**, which adds 9ths, 10ths and wider.",
          settings: ["range"],
        },
        {
          name: "Play",
          text: "Plays the marked shape. A chord is strummed, then played note by note. After you answer, each answer button plays its own sound, so you can compare.",
        },
        {
          name: "60-second challenge",
          text: "Counts your right answers in a minute. The best is kept for each instrument and for notes, intervals and chords.",
        },
        {
          name: "Your intervals",
          text: "Your accuracy for each one, with the weakest named. It changes with what you practice.",
        },
      ],
    },
    {
      title: "Settings for Shapes",
      items: [
        {
          name: "Practise these (at least two)",
          text: "Tick exactly what you want asked. Two that you mix up make a good pair.",
        },
        {
          name: "Up to fret",
          text: "How far up the neck shapes can go, from 5 to 15.",
          settings: ["maxFret"],
        },
        {
          name: "Interval shapes",
          text: "**Anywhere in one hand position**, **Along one string** or **On neighbouring strings**. One string shows the distance most clearly.",
          settings: ["spread"],
        },
        {
          name: "Note names",
          text: "Letters, German names, fixed do, Ut Re Mi or numbers from 0. Find notes uses them too.",
          settings: ["names"],
        },
        {
          name: "Name the chord's root too",
          text: "Turn it off to be asked only for the kind of chord.",
          settings: ["askRoot"],
        },
        {
          name: "Show note names on the neck (intervals and chords)",
          text: "Gives you the notes, so you can work out the answer from them. Turn it off to learn the shape itself.",
          settings: ["labels"],
        },
        {
          name: "Play each shape as it's shown",
          text: "Off, you have to answer by sight.",
          settings: ["autoplay"],
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice the fretboard",
    body: [
      { h2: "One string, five frets" },
      "In **Find notes**, tick only the **low E** string and set **Up to fret** to 5. Say each name aloud before you press it. When it's easy, untick it and do the A string the same way. Then tick both and change to **Find it**. The low strings are a good place to begin because many chord shapes have their root there.",
      { h2: "Learn an interval as a shape" },
      "In **Shapes**, choose **Intervals**, then **2nds and 3rds**. Set **Interval shapes** to **On neighbouring strings**. On most pairs of guitar strings, a major 3rd is one fret lower on the next higher string, and a minor 3rd is two frets lower. From the G string to the B string, everything moves up a fret. Look for that one exception until you expect it.",
    ],
  },
  questions: [
    {
      q: "Can it tell which string I played?",
      a: "No. The microphone hears the pitch, not the string. The right note counts in any octave, so check for yourself that you are on the string it asked for.",
    },
    {
      q: "Can I use another tuning?",
      a: "Not in this tool. Guitar and bass are in standard tuning, ukulele is G C E A with a high G, and banjo is in open G. If you play with the microphone, tune first with the [chromatic tuner](/guides/chromatic-tuner-guide).",
    },
    {
      q: "Why does an answer say a chord can also be read another way?",
      a: "Some chords share all their notes. C E G A is C major 6th and also A minor 7th. Either answer is accepted, and the message tells you the other name.",
    },
    {
      q: "Do the shapes I miss come back?",
      a: "Yes. In Shapes, one you miss returns two questions later. If you get it right then, it comes once more a few questions after that. In Find notes, the strings you miss come up more often.",
    },
  ],
  tech: [
    "Both parts are in one HTML file and share the Practice Lab SDK's fretboard, sound and theory.",
    { h2: "The neck: `<lab-fretboard>`" },
    "The fretboard is built from a list of open strings and a number of frets. Each fret is a button that knows its string, fret and pitch. The banjo's short fifth string begins at the fifth fret, so its frets are numbered as on the real neck. The tool marks positions on it, and when you tap one, it sends back which string and fret you chose.",
    { h2: "Finding the shapes: `lab.voicings`" },
    "Intervals are found by going through every pair of places on the neck and keeping those the right distance apart. Off a single string, both fingers must fit within four frets, unless one string is open.",
    "Chords for guitar, ukulele and banjo come from `lab.voicings.guitar`. It looks for shapes people commonly play first and works out others from the tuning. The tool then checks each shape's notes, so one that really spells some other chord is never asked.",
    { h2: "Listening: `lab.mic`" },
    "The app analyzes the microphone on your device and gives the tool a pitch about 40 times a second, never the audio itself. A note counts once it has been the same for three readings. The tool ignores the note it has just played through your speakers for a second and a half, so it doesn't answer its own question.",
    { h2: "Choosing what to ask: `lab.tally`" },
    "The last 20 answers for each shape or string are kept. In Find notes, a string you always miss comes up about four times as often as one you always get right. Shapes leans harder on your weak spots, with misses queued to return.",
    { h2: "Sound: `lab.sound`" },
    "Guitar, bass, ukulele and banjo are played with recorded instruments. The ukulele borrows a nylon-string guitar. A strum is the chord's notes started a few hundredths of a second apart, from low to high.",
  ],
} satisfies ToolGuide;
