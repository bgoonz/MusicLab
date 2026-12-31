import type { ToolGuide } from "../types";

export default {
  intro:
    "The theory calculator answers two questions: what are these notes called, and where are the notes of this chord or scale? Press what you play on a keyboard, guitar, bass or staff to get its name and its keys. Or choose a chord, scale, interval or Roman numeral to see it on your instrument and hear it.",
  start: {
    title: "How to find the name of a chord",
    steps: [
      "Press **Name it** and choose your instrument.",
      "Press the notes you are playing. The first press replaces the example. Press a note again to take it off.",
      "Read the name in the box under the instrument. **Made of** says what each note does in the chord.",
      "Look at **In keys** to see which keys the chord belongs to, and its place in each.",
      "If you know the key of your song, choose it under **Key**. You now see the chord's job there and the other chords that go with it.",
      "Press **Play** to check that it sounds like what you meant.",
    ],
    after: [
      "On a computer you can also type the notes, such as `C E G`. With the keyboard on the screen, the keys from A to the apostrophe play it like a small piano.",
    ],
  },
  controls: [
    {
      title: "Naming or finding",
      items: [
        {
          name: "Name it",
          text: "You give the notes and the tool gives the name. One note is just a note, two make an interval, and three or more can be a chord or a scale.",
          settings: ["mode"],
        },
        {
          name: "Find it",
          text: "You choose a name and the tool shows the notes.",
          settings: ["mode"],
        },
        {
          name: "The choice of what to find",
          unnamed: true,
          text: "**Chord** asks for a root, a type and the lowest note. **Scale** asks for a root and a scale, from major and minor to the modes, pentatonic and blues. **Interval** measures up or down from a note. **Numeral** asks for a key and a Roman numeral, and gives the chord.",
          settings: ["build"],
        },
        {
          name: "Lowest",
          text: "The note at the bottom of the chord. Choose one that isn't the root to see an inversion or slash chord, such as C/E.",
        },
      ],
    },
    {
      title: "The instrument",
      items: [
        {
          name: "The instrument buttons",
          unnamed: true,
          text: "**Keyboard**, **Guitar**, **Bass** or **Staff**. A guitar takes one note on each string, as your hand would. Your notes come along when you change the instrument, moved by octaves if they have to.",
          settings: ["instrument"],
        },
        {
          name: "Play",
          text: "Sounds what is shown. Chords are played together. Scales, and everything on the bass, are played one note at a time.",
        },
        {
          name: "One by one",
          text: "Plays a chord as separate notes, so you can hear what is in it. When notes already play in a row, the button says **Together**.",
        },
        {
          name: "Next shape",
          text: "In **Find it**, shows another way to hold the chord on guitar, when there is one. Rings mark the same notes elsewhere on the neck.",
        },
        {
          name: "Clear",
          text: "Takes all the notes off.",
        },
      ],
    },
    {
      title: "The answer",
      items: [
        {
          name: "Or type notes",
          text: "Type letter names with # or b, separated by spaces. Add a number for the octave if it matters, as in `F#3 A3 C4 D4`. Without numbers, the first note is the lowest.",
          settings: ["notes"],
        },
        {
          name: "Key",
          text: "**Any key** lists the major and minor keys that have all the notes of your chord. Choose one of the 30 keys to see the chord's Roman numeral there and what it does, such as pulling home. The key also decides between names like F♯ and G♭.",
          settings: ["key"],
        },
        {
          name: "The scale's chords",
          unnamed: true,
          text: "When you find a scale with seven notes, a button appears for the chord on each note. Press one to hear it and see it for a moment on the instrument.",
        },
      ],
    },
    {
      title: "Settings",
      items: [
        {
          name: "Note names",
          text: "Letters, German names (H for B), or fixed do with Si or Ti. You can type notes in the system you choose.",
          settings: ["names"],
        },
        {
          name: "Clef on the staff",
          text: "**Treble**, **Bass**, **Alto** or **Tenor**, for when the instrument is **Staff**.",
          settings: ["clef"],
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to learn with it",
    body: [
      { h2: "Work out the chords of a song" },
      "Set **Key** to the key of your song. Enter its chords one after another and write down each numeral. In C major, Dm7, G7 and Cmaj7 come out as ii7, V7 and IM7. Capitals mean a major third and small letters a minor one. The number counts up from the first note of the key. The same three numerals in another key give you the same progression there, which you can check with **Numeral** in **Find it**. To play over it, put the chords into [Chord Play-Along](/guides/chord-progression-play-along-guide).",
      { h2: "Hear what one note changes" },
      "In **Name it**, enter C, E and G and press **Play**. Take off E and press E♭: major becomes minor. Put E back and add B♭ for C7, then swap B♭ for B for Cmaj7. Before you press **Play** each time, try to sing the note you changed.",
    ],
  },
  questions: [
    {
      q: "Why does my chord have two names?",
      a: "Some chords have the same notes. C E G A is C6 when C is lowest and Am7 when A is lowest. The tool puts the name that starts from your lowest note first where it can, and lists others under **Also**.",
    },
    {
      q: "What does “first inversion (6)” mean?",
      a: "That the third of the chord is at the bottom, not the root. The number is figured bass, a way to write which note is lowest. For a three-note chord, root position is 5/3, first inversion is 6 and second inversion is 6/4.",
    },
    {
      q: "Why are F♯ and G♭ different on the staff?",
      a: "They are the same key on a piano, but they do different jobs in written music. A♭ C E♭ G♭ is A♭7. Write F♯ for the top note and it becomes a German augmented 6th, which leads to G. On the keyboard and the neck, the tool chooses the spelling. On the staff, or when you type, it keeps yours.",
    },
    {
      q: "Why does it say “No common name”?",
      a: "The notes don't make a chord or scale in its list. Check for a wrong note first. If one note is extra, the line **Closest** can tell you which chord the others make.",
    },
    {
      q: "Can it name a chord with a missing note?",
      a: "Often. Players leave out the fifth of a seventh chord all the time, so C E B♭ is still named C7, and the answer says that G is missing.",
    },
  ],
  tech: [
    "The theory calculator is one HTML file. It names your notes by fixed rules, so the same notes always get the same answer.",
    { h2: "How a chord gets its name" },
    "The tool knows 35 kinds of chord and 18 scales, each stored as intervals above a root. It tries each of your notes as the root and keeps every chord that explains all of them. Only notes that players often leave out may be missing.",
    "Several names usually remain, so each gets a cost. A name that doesn't match your spelling costs the most, then one whose root isn't the lowest note, then one with missing notes. The cheapest name wins, and close ones appear as alternatives. Notes that climb by small steps and fit a scale are read as one, and notes stacked wider as a chord.",
    { h2: "Spelling and intervals: `lab.theory`" },
    "The SDK's theory part treats a note as a letter and a sign, not only as a key on the piano. An interval is counted in letters and half steps, so C to D♯ is an augmented second and C to E♭ a minor third. For keys and frets, which have no spelling, the tool picks the names with the fewest sharps and flats, and prefers those of the key you chose.",
    { h2: "Keys and Roman numerals: `lab.theory.analyze`" },
    "For each key, the tool checks that all your notes are in it, then asks `lab.theory.analyze` for the numeral. Minor keys also count the raised seventh note, which their V chord needs. In a key you chose, the analysis goes further. It finds chords that lead to another chord (D major in C is V/V), chords borrowed from the parallel key (F minor in C is iv), the Neapolitan and augmented sixths.",
    { h2: "Shapes on the neck: `lab.voicings`" },
    "Guitar shapes in **Find it** come from `lab.voicings.guitar`, which gives up to six that a hand can hold, the usual one first. When you name notes, or see an interval, the tool looks for one string for each note in a small stretch of frets. If no hand could reach them, it shows rings where each note lies.",
    { h2: "What you see and hear" },
    "The keyboard, the neck and the staff are SDK elements: `<lab-keyboard>`, `<lab-fretboard>`, and `<lab-staff-input>` for a staff you can write on. The sound is `lab.sound`, with recorded notes of a piano, a nylon-string guitar and an electric bass.",
  ],
} satisfies ToolGuide;
