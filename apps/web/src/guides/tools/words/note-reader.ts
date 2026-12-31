import type { ToolGuide } from "../types";

export default {
  intro:
    "The Staff Reader shows you something on the staff and asks what it is: a single note, an interval, a scale or a chord. You choose the clef and how much can come up, so you can begin with nine notes and add more as they get easy. This guide covers how to start, what each setting changes, and how to answer without hunting for buttons.",
  start: {
    title: "How to start reading notes",
    steps: [
      "Press **Notes** and choose your clef: treble, bass or alto.",
      "Set the menu beside it to **On the staff**. That leaves out ledger lines, the short lines for notes above or below the staff.",
      "Look at the note and press the matching key on the piano keyboard. Any octave counts.",
      "If you miss, read the hint under the keyboard and try again. The next note comes only after the right key.",
      "When most notes come without counting, choose **One ledger line**, or move on to **Intervals**, **Scales** and **Chords**.",
    ],
    after: [
      "On a computer, the keys A S D F G H J play the white notes from C to B, and W E T Y U play the black ones. In the other three modes, 1 to 9 choose an answer and Enter goes on. For a scale's tonic or a chord's root, type its letter, then `#` or `-` for a sharp or flat.",
    ],
  },
  controls: [
    {
      title: "On the screen in Notes",
      items: [
        {
          name: "The mode buttons",
          unnamed: true,
          text: "**Notes**, **Intervals**, **Scales** or **Chords**. Each keeps its own settings and scores.",
          settings: ["read"],
        },
        {
          name: "Race",
          text: "Times you over 20 notes after a short countdown. Each wrong key adds a second. You get up to three stars for your speed, and your best is kept for each clef and range, with and without sharps and flats.",
          settings: ["mode"],
        },
        {
          name: "The clef menu",
          unnamed: true,
          text: "Treble, bass or alto in Notes. The other modes add tenor, the grand staff, treble 8vb for guitar, and rarer clefs under **More clefs**.",
          settings: ["clef"],
        },
        {
          name: "The range menu",
          unnamed: true,
          text: "**On the staff**, **One ledger line** or **Two ledger lines**. With one, the treble clef runs from middle C to the A above the staff.",
          settings: ["range"],
        },
      ],
    },
    {
      title: "Settings for Notes",
      items: [
        {
          name: "Answer with",
          text: "**Keys on screen**, **MIDI keyboard** or **Microphone (instrument or voice)**. For the microphone, press **Start listening** and play or sing one clear note at a time.",
          settings: ["input"],
        },
        {
          name: "My instrument reads",
          text: "Appears with the microphone. Trumpet, clarinet, saxophone and horn players read a different note from the one that sounds. Choose yours and the note you read is the one that counts.",
          settings: ["reads"],
        },
        {
          name: "Octave",
          text: "**Any octave counts** tests only the note's name. **The written octave** also asks for the right place on the keyboard.",
          settings: ["octave"],
        },
        {
          name: "Sharps & flats",
          text: "Adds the black keys, each written both as a sharp and as a flat. Leave it off until the plain notes are easy.",
          settings: ["accidentals"],
        },
      ],
    },
    {
      title: "Intervals, scales and chords",
      items: [
        {
          name: "Challenge",
          text: "Times 20 questions. The best result is the most right answers, then the shortest time, kept for each set of choices.",
        },
        {
          name: "The menu of what to read",
          unnamed: true,
          text: "Intervals can go up, go down or sound together. Scales range from major and minor to the seven modes and pentatonics. Chords range from triads to sevenths and suspended chords. For scales and chords, **Choose your own…** lets you tick any two or more.",
          settings: ["direction", "scaleTypes", "types"],
        },
        {
          name: "Hear it",
          text: "Plays what is written. Press it before you answer if you want your ear to help.",
        },
        {
          name: "Intervals",
          text: "Choose which sizes come up, from 2nds to octaves. **Compound (to two octaves)** adds the same intervals an octave wider.",
          settings: ["numbers", "compound"],
        },
        {
          name: "Qualities",
          text: "**Perfect, major, minor**, or augmented and diminished too.",
          settings: ["qualities"],
        },
        {
          name: "Key signature",
          text: "For intervals and chords: none, or one with up to 7 sharps or flats. Turn it on when you can already read the sharps and flats beside the notes.",
          settings: ["keysig", "keyMost"],
        },
        {
          name: "Written",
          text: "Scales going up, down, up and back down, or a mix.",
          settings: ["scaleDirection"],
        },
        {
          name: "Most sharps or flats in the key",
          text: "Limits which scales you get, from 0 to 7. **With the key signature** moves their sharps and flats to the start of the staff.",
          settings: ["keyMost", "keysig"],
        },
        {
          name: "Inversions",
          text: "Asks which chord note is lowest, in words or as figured bass, the numbers used in theory classes. **Root position only** leaves it out.",
          settings: ["inversions", "figures"],
        },
        {
          name: "On the grand staff",
          text: "Appears for chords on the grand staff. Keep the chord on one staff, or spread it with a bass note below.",
          settings: ["voicing"],
        },
        {
          name: "Note names",
          text: "For scales and chords: letters, German names (H for B) or fixed do, with Si or Ti.",
          settings: ["names"],
        },
        {
          name: "Play the interval after each answer",
          text: "Lets you hear what you just read. Scales and chords have the same choice.",
        },
        {
          name: "Your intervals",
          text: "Shows how often you got each kind right, and names the weakest. In the other modes it is **Your scales** or **Your chords**.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice reading",
    body: [
      { h2: "Read from landmark notes" },
      "Learn one line by heart first. The treble clef curls around the G line, the second from the bottom. The two dots of the bass clef sit around the F line, the second from the top. In **Notes**, on **On the staff**, find each new note by stepping up or down from your landmark. Watch **Average**, the average time of your last ten right answers. When it stops falling, learn a second landmark, such as middle C.",
      { h2: "See the distance, not two names" },
      "In **Intervals**, leave only **2nds** and **3rds** on. A 2nd goes from a line to the next space, or a space to the next line. A 3rd goes from line to line or space to space. Say the number before you work out major or minor. Then add **4ths** and **5ths**. This is how you read a melody without naming every note.",
    ],
  },
  questions: [
    {
      q: "How can I read notes faster?",
      a: "Keep the range small enough that you rarely count, and practice a little and often. Use **Race** now and then to check your speed. A wrong key costs a second, so guessing doesn't pay.",
    },
    {
      q: "Does it bring back what I miss?",
      a: "In Intervals, Scales and Chords, the kinds you miss come up more often. Notes picks at random. Inside a [practice routine](/guides/practice-routines), missed items from earlier sessions return in every mode.",
    },
    {
      q: "I play guitar. Which clef do I use?",
      a: "Guitar music uses the treble clef and sounds an octave lower than written. In Notes, choose treble and keep **Any octave counts**. In the other modes, choose **Treble 8vb (guitar)** and you hear the real pitch.",
    },
    {
      q: "Does it teach rhythm too?",
      a: "No. It covers pitch only. For note lengths and counting, see the [rhythm reading guide](/guides/rhythm-reading-practice-guide).",
    },
  ],
  tech: [
    "The Staff Reader is one HTML file with four quizzes in it. Each has its own saved progress and runs on the Practice Lab SDK.",
    { h2: "Drawing the staff: `<lab-staff>`" },
    "The tool hands the staff plain note names, such as `F#4`, with a clef and a key. The SDK turns them into ABC, a text format for music, and the abcjs library engraves it. The page draws every question fresh, so nothing is a stored picture.",
    "Key signatures are drawn on the treble, bass, alto and tenor clefs and the grand staff. On the rarer clefs, each note carries its own sharp or flat instead.",
    { h2: "Spelling: `lab.theory`" },
    "Intervals, scales and chords are built by name, not by counting piano keys, with the Tonal library underneath. That is why C to D♯ is an augmented 2nd and C to E♭ a minor 3rd, though they sound the same. After a wrong answer, `lab.theory.hint` compares your choice with the right one and writes the line you see.",
    { h2: "Listening: `lab.mic` and `lab.midi`" },
    "The app listens and sends the tool the pitch it hears, about 40 times a second. The sound is analyzed on your device, and the tool never receives the audio. A note counts after three steady readings in a row, so a scrape or a slide is less likely to be marked. A note still ringing from the last answer has to stop or change first.",
    "A MIDI keyboard sends the key you pressed, so nothing has to be guessed. Its notes arrive as the same event as a press on the screen.",
    { h2: "Choosing the next question: `lab.tally`" },
    "Intervals, Scales and Chords keep your last 20 answers for each kind. One you always miss is about four times as likely to come up as one you always get right. One you haven't seen yet is also favored. The same record fills the accuracy card.",
  ],
} satisfies ToolGuide;
