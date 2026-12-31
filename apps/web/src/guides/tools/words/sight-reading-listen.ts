import type { ToolGuide } from "../types";

export default {
  intro:
    "Play It as Written shows you a tune and listens while you play it on your instrument, sing it, or press the keys on the screen. Each note is marked right, early, late or wrong. There are two ways to practice: **Tunes**, where you play a whole melody, and **Wait for me**, where the music waits until you find each note.",
  start: {
    title: "How to practice sight-reading with feedback",
    steps: [
      "Stay in **Tunes** and choose one under **Tune**. The easy ones come first, and there are others in bass and alto clef.",
      "Choose what you play with. For a microphone, use headphones if you can. No microphone or MIDI keyboard? Choose **Keys on screen**.",
      "Read the tune through before you play. Check the clef, key signature and time signature, and pick a slower **Speed** if it looks hard.",
      "Press **Start**. You get one bar of count-in. Play to the end, even if you miss a note.",
      "Look at the colors. Green is right. Amber is the right note, but early, late or in another octave. Red is wrong or missed.",
      "If it needs work, the tool plays the tune for you. Then press **Try again**, or the button that loops the bars you missed at a slower speed.",
    ],
    after: [
      "On a computer, Space starts and stops. When the keys are on the screen, the letters A to L play the white keys, with the black keys on the row above. Z and X move down or up an octave.",
    ],
  },
  controls: [
    {
      title: "Above the music",
      items: [
        {
          name: "Music",
          text: "Chooses other music for the tool: short examples, free scores, or bars from your own file with **Import score or tab…**. It works in both modes.",
        },
        {
          name: "The two modes",
          unnamed: true,
          text: "**Tunes** checks a melody from start to end. **Wait for me** takes it one step at a time.",
          settings: ["play"],
        },
      ],
    },
    {
      title: "Tunes",
      items: [
        {
          name: "Tune",
          text: "Twenty built-in melodies, from Ode to Joy to Greensleeves, and a **Library** group with songs, fiddle tunes, and cello and viola pieces.",
          settings: ["tune"],
        },
        {
          name: "Speed",
          text: "Five tempos for each tune, from half its usual speed to a little above it.",
          settings: ["speed"],
        },
        {
          name: "Hear it",
          text: "Plays the tune and lights each note as it sounds. To train sight-reading, listen only after your own first try.",
        },
        {
          name: "Play with",
          text: "**Microphone** for any instrument or voice that plays one note at a time, **MIDI keyboard**, or **Keys on screen**. The keys on screen always go with **My own pace**.",
          settings: ["input"],
        },
        {
          name: "Timing",
          text: "**With the beat** checks notes and rhythm. **My own pace** checks only the notes and their order, with no click. It ends by itself after the last note, or when you press **Done**.",
          settings: ["timing"],
        },
        {
          name: "The loop button",
          unnamed: true,
          text: "Offered after a take with the beat that had slips. It repeats your weakest one or two bars at about 70% of your speed. Two clean takes in a row speed it up, and two misses slow it down. Clean at your own speed, you return to the whole piece.",
        },
      ],
    },
    {
      title: "Settings in Tunes",
      items: [
        {
          name: "My instrument reads",
          text: "For transposing instruments, whose written C sounds as another note. Choose **B♭ (clarinet, trumpet)**, **B♭ (tenor sax)**, **E♭ (alto sax)**, **E♭ (baritone sax)** or **F (horn)**, and the note you read is the note that counts. Other instruments use **Concert pitch**. The choice shows only when you use the microphone.",
          settings: ["reads"],
        },
        {
          name: "Any octave counts",
          text: "Accepts the right note in any octave. Turn it on for guitar, which sounds an octave below what is written, or if a tune is too high for your voice.",
          settings: ["octaves"],
        },
        {
          name: "Metronome while I play and in Hear it",
          text: "Keeps the click going after the count-in. Turn it off to test whether you hold the tempo.",
          settings: ["metronome"],
        },
        {
          name: "From bar",
          text: "Together with **To bar**, chooses the part to play in a piece longer than 16 bars. Each part can be up to 16 bars.",
        },
        {
          name: "Check timing",
          text: "Measures how late your speakers or headphones play, so your timing is judged fairly.",
        },
        {
          name: "Open a score file",
          text: "Opens a MusicXML, MIDI or ABC file of your own. The melody is used: the first part, and the top note of each chord.",
        },
      ],
    },
    {
      title: "Wait for me",
      items: [
        {
          name: "Passage",
          text: "Three short two-hand pieces: **Five-finger warm-up**, **Ode to Joy (Beethoven)** and **Little chorale in G**.",
          settings: ["passage"],
        },
        {
          name: "Hand",
          text: "**Right**, **Left** or **Both**.",
          settings: ["hand"],
        },
        {
          name: "Timing",
          text: "**Waits** holds the music at each note until you play it. **In time** plays through at a steady tempo after a count-in and gives you a score. It needs a microphone or a MIDI keyboard.",
          settings: ["waitMode"],
        },
        {
          name: "Tempo",
          text: "Shows for **In time**, from 40 to 160 BPM. Changing it during a run ends the run.",
          settings: ["bpm"],
        },
        {
          name: "Start over",
          text: "Goes back to the first note. It shows after you stop partway, next to **Resume**, which carries on from where you were.",
        },
        {
          name: "Wrong notes",
          text: "Counts them, beside the **Step** you are on. **Best** is the largest share of steps you got right on the first try. For **In time** it is your best score.",
        },
        {
          name: "Play with",
          text: "**Microphone** or **MIDI keyboard**. The keys on the screen work beside either one while the music waits.",
        },
        {
          name: "Play the other hand for me",
          text: "The tool plays the hand you are not practicing. While the music waits, it follows you.",
          settings: ["accompany"],
        },
        {
          name: "Show the keys to play",
          text: "Lights the next key on the keyboard. Turn it off as soon as you can, so that you read the staff.",
          settings: ["hints"],
        },
        {
          name: "Sound for MIDI keys",
          text: "Plays a piano sound for your MIDI keyboard.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice sight-reading",
    body: [
      { h2: "One look, one take" },
      "Choose a tune you haven't played here and don't press **Hear it**. Take half a minute to find the highest note, the lowest note and any sharps or flats in the key. Set a slow **Speed**, press **Start** and keep going. Then move to a new tune.",
      { h2: "From hands apart to in time" },
      "In **Wait for me**, choose a passage and play **Right**, then **Left**, on **Waits**. Turn off **Show the keys to play** for the second round. When you get at least 90% right on the first try, choose **Both**. Then set **Timing** to **In time** at a slow tempo. If single notes are hard to find, start with the [note reading tool](/guides/note-reading-practice-guide).",
    ],
  },
  questions: [
    {
      q: "Why is every note marked as another octave?",
      a: "Your instrument or voice sounds an octave away from what is written. Turn on **Any octave counts** under **Settings**.",
    },
    {
      q: "Can it hear chords through the microphone?",
      a: "No. It hears one note at a time. In **Wait for me**, any note of a chord is enough when you use the microphone. With a MIDI keyboard or the keys on screen, you need all of them.",
    },
    {
      q: "What do I need to pass a tune?",
      a: "85% or more, with only a few extra notes. A note that is early, late or in another octave counts half. A slightly out-of-tune note still counts.",
    },
    {
      q: "Can I use it without a microphone?",
      a: "Yes. Use a MIDI keyboard, or choose **Keys on screen** in **Tunes**. In **Wait for me** you can always press the keys on the screen while the music waits.",
    },
    {
      q: "Why did my take end without a score?",
      a: "With the beat, a take counts only if it reaches the end. Pressing **Stop**, or a microphone that is unplugged, ends it unscored.",
    },
  ],
  tech: [
    "Play It as Written is one HTML file. Its notation, listening and scoring come from the Practice Lab SDK.",
    { h2: "From a file to a melody: `lab.reading`" },
    "`lab.reading.open` turns MusicXML, MIDI and ABC files into the same kind of list: notes with a pitch, a start and a length, grouped in bars. The staff is drawn from that list, and your playing is checked against it.",
    { h2: "Hearing notes: `lab.mic`" },
    "The microphone sound is analyzed on your device. The tool gets a pitch reading about 40 times a second and the moment each sound starts, never the sound itself. The pitch comes from YIN, a method that looks for the length of one repeating wave, and is then refined on the spectrum.",
    "`lab.reading.listen` turns those readings into notes. A note begins when the pitch settles, or at a new attack when you repeat the same note. Its pitch is the middle value of all its readings, so vibrato or a slide into the note doesn't count against you.",
    { h2: "Comparing with the page: `lab.reading.match`" },
    "Your notes are lined up with the written ones the way two versions of a text are compared. An extra note then doesn't spoil all that follow. If your instrument is steadily a little sharp or flat, that is allowed for. So is a take that is a little late by the same amount throughout.",
    "With the beat, a note within an eighth note of its place counts as on time. This checks whether you read the rhythm correctly, not how exact you were. **In time** in **Wait for me** is finer, and uses `lab.score.match`, which compares in milliseconds.",
    { h2: "Keeping its own sound out" },
    "Through speakers, the microphone hears the click and the other hand as well. In **Tunes** it learns from the count-in how loud the click comes back, and ignores attacks and pitches that fit it. In **Wait for me** it leaves out notes that match what the other hand is playing.",
    { h2: "MIDI keyboards: `lab.midi`" },
    "A MIDI keyboard reports each key directly, so chords can be checked in full.",
  ],
} satisfies ToolGuide;
