import type { ToolGuide } from "../types";

export default {
  intro:
    "A key signature is the group of sharps or flats at the start of the staff, and it tells you which key you are probably in. This tool shows you one and asks for its key, or names a key and asks you to write the signature. Below are the rules that save you from memorizing thirty keys one by one, then every setting.",
  start: {
    title: "How to name a key signature",
    steps: [
      "Press **Name the key**. Choose your clef and **Major key**, and set the sharps or flats menu to a small number, such as up to 3.",
      "If you see sharps, find the last one, the one farthest right. The major key is a half step above it. With F♯ and C♯, the last is C♯, so the key is D major.",
      "If you see flats, the second-to-last one names the major key. With B♭, E♭ and A♭, the key is E♭ major. One flat is F major, and no sharps or flats is C major.",
      "Press the key's name. A wrong answer shows the signature's rule and how your key differs.",
      "Press **Next**, or Enter on a computer.",
    ],
    after: [
      "You can type the answer: a letter, then `#` for a sharp or `-` for a flat. After a letter alone the tool waits a moment, so you have time to add the sign.",
    ],
  },
  controls: [
    {
      title: "Which keys you practice",
      intro:
        "These are in both parts of the tool, and each part remembers its own.",
      items: [
        {
          name: "The two practice buttons",
          unnamed: true,
          text: "**Name the key** is for reading music. **Write the signature** is for writing it, and shows whether you really know the order of the signs.",
          settings: ["task"],
        },
        {
          name: "The clef menu",
          unnamed: true,
          text: "The same signature looks different in each clef, so use the ones you read. Both parts have treble, bass, alto and tenor. Naming adds the grand staff and treble 8vb for guitar.",
          settings: ["clef"],
        },
        {
          name: "The major or minor menu",
          unnamed: true,
          text: "**Major key**, **Minor key** or **Major or minor**, where each question says which it wants. **Both at once** asks for the major key and its relative minor together. Writing has major, minor or a mix.",
          settings: ["modes"],
        },
        {
          name: "The sharps or flats limit",
          unnamed: true,
          text: "The most signs a key may have, from 1 to 7. It begins at 7 for naming and 4 for writing. Lower it when you are new to this.",
          settings: ["most", "writeMost"],
        },
        {
          name: "The sharps and flats menu",
          unnamed: true,
          text: "**Sharps and flats**, only **Sharp keys** or only **Flat keys**. Their rules differ, so it helps to learn one side first.",
          settings: ["kinds"],
        },
      ],
    },
    {
      title: "Name the key",
      items: [
        {
          name: "Challenge",
          text: "Counts how many keys you name in 60 seconds. Your best is kept for each set of choices.",
          settings: ["mode"],
        },
        {
          name: "Hear the key",
          text: "Appears after an answer and plays the key's scale. For **Both at once** it plays the major scale.",
        },
        {
          name: "Note names",
          text: "Under Settings. Letters, German names (H for B) or fixed do, with Si or Ti.",
          settings: ["names"],
        },
        {
          name: "Your key signatures",
          text: "Your accuracy for each signature over its last 20 answers. The two weakest are named on the closed card.",
        },
      ],
    },
    {
      title: "Write the signature",
      items: [
        {
          name: "The staff",
          unnamed: true,
          text: "Tap a line or space to put a sign there. Each lands in its usual place for the clef, so you decide which signs and in what order. With the staff selected on a computer, you can type the letters.",
        },
        {
          name: "♯ Sharps",
          text: "What a tap writes. Choose **♭ Flats** for flats. **Delete** takes off the last sign.",
        },
        {
          name: "Check",
          text: "Marks what you wrote. The right signs in the wrong order count as wrong, and the message says so.",
        },
        {
          name: "Show me",
          text: "Writes the signature for you. It counts as a miss. **Next key** brings another one.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice key signatures",
    body: [
      { h2: "Learn one side at a time" },
      "In **Name the key**, choose **Sharp keys** and up to 3. Say the last sharp aloud, then the note a half step above it, then press the answer. When you no longer need to think, go up to 5, then 7. Do the same with **Flat keys**, saying the second-to-last flat. Mix both only at the end.",
      { h2: "Write them from memory" },
      "Sharps are always written in the order F C G D A E B. Flats are the same letters backward: B E A D G C F. In **Write the signature**, with **Major keys** chosen, say the order aloud and stop at the sign the key needs. For a sharp key, stop at the letter just below the key's name. For a flat key, go one flat past its name. F major is the exception, with only B♭.",
    ],
  },
  questions: [
    {
      q: "How do I find the minor key?",
      a: "Find the major key, then go down three half steps. That is its relative minor, which shares the signature. From E♭ major you reach C minor. **Both at once** drills exactly this.",
    },
    {
      q: "How can I tell major from minor in a real piece?",
      a: "Not from the signature, because both keys share it. Look at the last note in the bass and the chord a piece begins and ends on. In this tool, the question tells you which one it wants.",
    },
    {
      q: "Do the keys I miss come back?",
      a: "In **Name the key**, yes: signatures you miss come up more often, also in later sessions. **Write the signature** picks at random, unless you open it in a [practice routine](/guides/practice-routines), where keys missed in earlier sessions return.",
    },
    {
      q: "Why is C♯ major wrong when D♭ major is right?",
      a: "They sound the same but are written differently. C♯ major has seven sharps and D♭ major has five flats. The signature decides the name.",
    },
  ],
  tech: [
    "The tool is one HTML file with two small quizzes. It needs no microphone. These are the parts of the Practice Lab SDK it uses.",
    { h2: "Showing a signature: `<lab-staff>`" },
    "The staff is drawn by abcjs, a library that turns ABC, a text format for music, into notation. The tool gives it a clef, a major key and one invisible rest, because the library needs something to lay out. After your answer, the rest is replaced by the key's first note, so you can see where it sits.",
    { h2: "Writing one: `<lab-staff-input>`" },
    "In its key signature mode, this SDK element turns the height of your tap into a letter and adds a sharp or flat. It keeps the signs in the order you wrote them. The tool compares that list with the right one, sign by sign. If you wrote a real signature for some other key, the element can tell which, and the feedback names it.",
    { h2: "Explaining a mistake: `lab.theory`" },
    "`lab.theory.hint` counts the sharps or flats of both keys and works out how they are related. They may share a signature, sit one step apart on the circle of fifths, or be two spellings of the same sound. `lab.theory.noteLabel` writes the notes in the naming system you chose.",
    { h2: "Bringing missed keys back: `lab.tally` and `lab.review`" },
    "`lab.tally` keeps the last 20 answers for each signature. When naming keys, one you always miss is about four times as likely to be picked as one you always get right, and the same one never comes twice in a row. `lab.review` is separate. It holds what a routine says is due, and the tool uses it for about half the questions.",
    { h2: "Sound: `lab.sound`" },
    "**Hear the key** plays the scale on a piano made from recorded notes. The whole scale is handed over at once with a time for each note, so its rhythm stays even while the page does other work.",
  ],
} satisfies ToolGuide;
