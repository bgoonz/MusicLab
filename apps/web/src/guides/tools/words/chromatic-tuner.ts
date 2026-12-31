import type { ToolGuide } from "../types";

export default {
  intro:
    "This is two tools in one. The tuner listens through your microphone and shows which note you play and how far off it is. The drone holds a steady note for you to play long tones against, so you learn to hear when you are in tune. This guide shows how to use both, and what each setting changes.",
  start: {
    title: "How to tune with the microphone",
    steps: [
      "Choose **Tuner** at the top, then your **Instrument**. For a single note on anything else, leave it on **Any note**.",
      "Press **Start listening** and allow the microphone.",
      "Play one string or note and let it ring. The large letter is the note. The number beside it says how many cents off you are. A cent is a hundredth of a half step.",
      "Left of the middle is flat, so tune up. Right of the middle is sharp, so tune down. When the needle turns green, you are in tune.",
      "Do the same for each string, then go through them once more. Tightening one string can pull the others a little flat.",
    ],
    after: [
      "For the other half of the tool, choose **Drone**, pick a note and press **Start drone**.",
    ],
  },
  controls: [
    {
      title: "Tuner",
      intro: "The tool always opens here, unless a routine asks for the drone.",
      items: [
        {
          name: "Tuner",
          text: "This button and **Drone** beside it switch between the two. They share one A4, and each remembers its other settings.",
          settings: ["tool"],
        },
        {
          name: "Start listening",
          text: "Turns the microphone on. The same button turns it off again.",
        },
        {
          name: "Play A4",
          text: "Plays a note to tune to by ear. With a string instrument chosen it says **Play open strings** and plays them all in order.",
        },
        {
          name: "Instrument",
          text: "For guitar, bass, ukulele and other strings, the tuner goes to the nearest open string and names it. Guitar has eight tunings, among them drop D, **DADGAD** and open G. For winds such as **E♭ alto sax** or **Horn in F**, it shows the written note, the one on your page.",
          settings: ["instrument"],
        },
        {
          name: "The needle and the line under it",
          unnamed: true,
          text: "The needle covers 50 cents either way, halfway to the next note. The line keeps the last 8 seconds, which shows whether a note sags as it fades or wavers as you hold it.",
        },
        {
          name: "Hold a note",
          text: "Times how long you stay in tune on one note, and keeps your best. While it is on, any note counts, not only open strings.",
          settings: ["hold"],
        },
        {
          name: "Target note",
          text: "Appears with **Hold a note**. Pick a note from E2 to C6 to practice only that one, or leave it on **Any note**.",
          settings: ["target"],
        },
      ],
    },
    {
      title: "Tuner settings",
      items: [
        {
          name: "A4",
          text: "The pitch everything is measured from, 415 to 466 Hz. Most music uses 440. Buttons set 415, 432, 440, 442 and 443. Match the group you play with.",
          settings: ["reference"],
        },
        {
          name: "In tune within",
          text: "How close counts as in tune, from 1 to 25 cents. Start at 10. Make it smaller for tuning strings, larger for a first long tone.",
          settings: ["tolerance"],
        },
        {
          name: "Sharps or flats",
          text: "Whether you read C♯ or D♭. The usual names mix the two.",
          settings: ["accidentals"],
        },
        {
          name: "Hold: breaks it forgives",
          text: "A gap this short, 0.1 to 1 second, doesn't end your hold. Raise it if a bow change or a small wobble stops the timer.",
          settings: ["grace"],
        },
        {
          name: "Reset best hold",
          text: "Clears your best time.",
        },
      ],
    },
    {
      title: "Drone",
      items: [
        {
          name: "Note",
          text: "The drone's note, at concert pitch. **Octave** puts it in octave 2, 3 or 4. A drone below your own notes is usually easiest to tune to.",
          settings: ["root", "octave"],
        },
        {
          name: "Add",
          text: "Puts a fifth, a third, an octave or a whole chord on top, a little softer than the main note.",
          settings: ["add"],
        },
        {
          name: "Long-tone timer",
          text: "Paces your long tones: the ring fills while you hold, then you get 3 seconds to breathe.",
          settings: ["pace"],
        },
        {
          name: "Measure my notes",
          text: "Listens while you play and makes a table: how sharp or flat each note sits, and how steady it is. Wear headphones, or it hears the drone. The **Drone** checkbox that appears lets you measure without the sound.",
          settings: ["measure", "drone"],
        },
      ],
    },
    {
      title: "Drone settings",
      items: [
        {
          name: "Tone",
          text: "Three plain tones, or an instrument such as organ, cello or choir. **Volume** is beside it. A brighter tone makes the pulsing of an out-of-tune note easier to hear.",
        },
        {
          name: "Long tone: hold for",
          text: "From 2 to 30 seconds. It sets the timer, and how long a note must last to be measured.",
          settings: ["droneHold"],
        },
        {
          name: "A4 reference",
          text: "The same A4 as in the tuner.",
        },
        {
          name: "Tuning",
          text: "How the added notes are tuned, and what your notes are measured against. **Pure against the drone (just)** doesn't pulse. **Equal-tempered (like a piano)** matches a keyboard. **Pure fifths (Pythagorean)** has wider major thirds.",
          settings: ["tuning"],
        },
        {
          name: "Move through the keys",
          text: "Changes the drone's note by itself: up a fifth, a fourth or a half step, or to a random note. **Change note every** sets the time, 10 to 120 seconds.",
          settings: ["step", "stepEvery"],
        },
        {
          name: "Note names",
          text: "Letters, fixed do or movable do. **Instrument**, just before it, adds the drone's note as you read it on a B♭, E♭ or F instrument.",
          settings: ["names", "transpose"],
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to practice intonation",
    body: [
      { h2: "Tune a long tone by ear" },
      "Start the drone on A and play the same A. If you are slightly off, you hear a slow pulsing, called beating. Bend the note until the pulsing slows down and stops. Then play the fifth, E, and do the same.",
      { h2: "Find the notes you play out of tune" },
      "Put on headphones, turn on **Measure my notes** and set **Long tone: hold for** to 4 seconds. Play a slow scale over the drone, holding each note until its result appears. Within 5 cents reads as in tune. Go back to the note that sits furthest off, then measure it again.",
    ],
  },
  questions: [
    {
      q: "Why does the tuner show nothing, or jump around?",
      a: "It needs one clear note at a time. Mute the other strings and move closer to the microphone. Chords and noisy sounds give no reading.",
    },
    {
      q: "Should A4 be 440 or 442?",
      a: "Use 440 unless your group says otherwise. Some orchestras tune a little higher, and many early-music groups use 415.",
    },
    {
      q: "Why does a sweet-sounding major third read flat?",
      a: "A pure major third is 14 cents lower than a piano's. The **Tuner** measures against piano tuning, so it calls that third flat. **Measure my notes** uses the drone's own tuning instead.",
    },
    {
      q: "Can I tune a B♭ or E♭ instrument?",
      a: "Yes. Choose it under **Instrument** and the note you read is the note you see.",
    },
    {
      q: "How accurate is it?",
      a: "We measured it on recorded instruments, in quiet and in noise. The figures are on the [accuracy page](/accuracy).",
    },
  ],
  tech: [
    "The tuner and the drone are one HTML file in a closed-off frame. The microphone belongs to the app around it. The sound is analyzed on your device, and the tool gets only the results: a pitch, a loudness, the moment a note began.",
    { h2: "Hearing the pitch: `lab.mic`" },
    "About 40 times a second, the app looks at the latest 8,192 samples of sound, around 170 milliseconds at 48 kHz. That is long enough to hold several waves of a bass's low B. A method called YIN finds how often the wave repeats. The answer is then sharpened by looking for the peak in the sound's spectrum near that pitch. Another check catches notes that would otherwise be read an octave too high. Unclear readings are dropped.",
    { h2: "A needle that stays calm: `<lab-tuner>`" },
    "The meter takes the middle of the last three readings, so one bad reading can't move it, and eases toward it over about a quarter of a second. A new note skips the easing and the needle jumps there. The name changes only when you are clearly past the halfway point, so it doesn't flicker between two notes.",
    { h2: "What counts as in tune: `lab.tuning`" },
    "This part turns A4, the tuning system and your instrument's key into the exact frequency for each note. Pure intervals are simple ratios: 3 to 2 for a fifth, 5 to 4 for a major third. The drone multiplies its main note by those ratios. A piano's intervals are close to them, but not equal.",
    { h2: "A note that never ends: `lab.sound.drone`" },
    "The plain tones come from an oscillator. For the instruments, the steady middle of a recorded note is played again and again, each copy fading in as the last one fades out. When the drone moves to a new key, it slides there in about a tenth of a second.",
    { h2: "Measuring steadiness: `lab.analysis`" },
    "While you hold a note, its readings are kept. The first 0.3 seconds are left out, since the start of a note is rarely settled. The average gives how sharp or flat you are, and the spread around it gives the number under **Steady within**.",
  ],
} satisfies ToolGuide;
