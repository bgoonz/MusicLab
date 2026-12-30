import { UNLISTED_TEMPLATES } from "../../../../templates/catalog-status";
import { isTemplateAvailable } from "../../../../templates/feature-flags";
import { practiceRoute } from "./practice-routes";
import { practiceDetail } from "./search-details";

/**
 * Public, search-indexable pages for the built-in tools (/practice/:slug). The same copy is used
 * by the app and by the build, which pre-renders each page to static HTML (see apps/web/prerender.ts)
 * so search engines and link previews see real text before any JavaScript runs.
 */

import { SITE_NAME } from "./site-meta";
export { practiceImageSrc } from "./practice-routes";
export * from "./site-meta";

export type Skill =
  | "timing"
  | "rhythm"
  | "ear"
  | "pitch"
  | "harmony"
  | "reading"
  | "guitar"
  | "piano"
  | "intonation"
  | "focus";

export const SKILL_NAMES: Record<Skill, string> = {
  timing: "Timing",
  rhythm: "Rhythm",
  ear: "Ear training",
  pitch: "Pitch",
  harmony: "Chords and harmony",
  reading: "Reading music",
  guitar: "Guitar",
  piano: "Piano and keyboard",
  intonation: "Intonation",
  focus: "Practice habits",
};

export interface PracticePage {
  /** URL slug: /practice/{slug}. Describes what people search for. */
  slug: string;
  /** The template file (templates/{file}.html). */
  file: string;
  /** Page title, under 60 characters. */
  title: string;
  /** Shorter title where needed to leave room for the site name in search previews. */
  searchTitle?: string;
  /** Meta description, under 160 characters. Shown under the title, and used for search snippets and link previews. */
  description: string;
  /**
   * Longer description for structured data. The build writes it into the page's JSON-LD, which search
   * engines read from the HTML. It is not shown on the page. It only restates what the page already says.
   */
  detail: string;
  /** What it trains and why it helps. */
  trains: string;
  /** A starting action visible even when the instructions are folded. */
  firstStep: string;
  /** A short example session. */
  example: string;
  /** A guide that walks through using this tool. */
  guide?: { slug: string; label: string };
  skills: Skill[];
  /** Tools (template files) that go naturally with this one, linked first under "Related practice". */
  goesWith?: string[];
}

const PRACTICE_PAGE_SOURCES: Omit<PracticePage, "detail">[] = [
  {
    ...practiceRoute("video-loop-practice"),
    title: "Loop a Video Lick or Transcribe by Ear",
    searchTitle: "Loop a Video or Transcribe by Ear",
    description:
      "Play it, get the chords: record yourself or open a song for a chord chart with key and tempo. Or loop a lick from a YouTube, TikTok or Facebook video.",
    trains:
      "Learning a lick or groove you found online. Repeating one short passage until it's clean builds accuracy faster than playing the whole clip. With your own recording it's ear training with real music: transcribing builds your ear, vocabulary and feel faster than drills alone.",
    firstStep: "Paste a video link or choose My recording to open a file.",
    example:
      "Pick a short YouTube phrase. Use Mark start just before the first note and Mark end just after the last. Play along, counting a clean rep only when you get both the notes and the timing right.",
    skills: ["focus", "timing"],
  },
  {
    ...practiceRoute("standard-metronome"),
    title: "Online Metronome – Any Time Signature, Free",
    searchTitle: "Online Metronome with Silent Bars",
    description:
      "A free online metronome that can go silent for whole bars or drop beats at random, with tap tempo, 1/4 to 12/8, groove patterns and a speed trainer.",
    trains:
      "Steady time at any tempo and in any meter. Hear the beat you count, with the subdivisions between, and silence beats or whole bars to practise feeling the time rather than hearing every click.",
    firstStep: "Press Play and count one beat per click.",
    example:
      "Set 4/4 at 70 BPM. Count “one, two, three, four” and clap on two and four. Once that feels steady, keep clapping and say the numbers silently.",
    guide: {
      slug: "practice-with-a-gap-click",
      label: "How to practice with a metronome that drops out",
    },
    skills: ["timing", "rhythm"],
  },
  {
    ...practiceRoute("gap-click-ramp"),
    title: "Metronome with Silent Bars – Timing Trainer",
    searchTitle: "Metronome with Silent Bars",
    description:
      "Keep time through two bars of silence and see where you land when the click comes back. Offbeat and three-tempo drills too. Free, no account needed.",
    trains:
      "Steady internal time. When the click drops out, keep playing and listen for whether you arrive early, late or in time when it returns. An optional tempo ramp helps you work up to a target speed. Two more drills: hold the beat while the click moves to the offbeats, and play one phrase at three shuffled tempos.",
    firstStep:
      "In Silent bars, press Play and keep tapping when the clicks stop.",
    example:
      "Try two bars with the click and two without at 70 BPM. Tap the pad on every beat after the count-in. If you come back early, give each beat a little more space on the next pass.",
    skills: ["timing", "rhythm"],
  },
  {
    ...practiceRoute("chord-play-along"),
    title: "Chord Progression Play-Along with Bass and Drums",
    searchTitle: "Chord Progression Play-Along",
    description:
      "Build any chord progression by pressing notes and play along with a band, see each chord's shape on guitar, ukulele or piano, or improvise in all 12 keys.",
    trains:
      "Clean chord changes in time, and improvising in every key. Seeing the next chord ahead and hearing a band keeps you changing on the downbeat; the chord shapes, chosen so your fingers move as little as possible, show a playable voicing for each chord, and the scale for each chord shows which notes to solo with.",
    firstStep: "Press Play and change chords as each new bar lights up.",
    example:
      "Under Ready-made, choose Pop I–V–vi–IV in C. Play C, G, Am and F once each, counting four beats per chord. Press Loop bars, then the G bar and the Am bar, to repeat just that change.",
    guide: {
      slug: "solo-over-your-own-chords",
      label: "How to solo over your own chord changes",
    },
    skills: ["harmony", "timing", "guitar", "piano"],
    goesWith: ["song-studio"],
  },
  {
    ...practiceRoute("groove-pads"),
    title: "Online Drum Machine for Practice – 16-Step Grooves",
    searchTitle: "Online Drum Machine for Practice",
    description:
      "A free 16-step drum machine to practice along with. Start from a preset groove, make it up to four bars long, edit the steps, add swing and accents.",
    trains:
      "Playing in the pocket with a groove instead of a bare click, and hearing how kick, snare and hi-hat patterns shape a feel.",
    firstStep: "Press Play, then tap a square to change the beat.",
    example:
      "Start with the rock groove. Listen for the snare on beats two and four. Add a kick just before beat three and listen for how it changes the feel. Tap the same step again to accent it or turn it off.",
    skills: ["rhythm", "timing"],
  },
  {
    ...practiceRoute("rhythm-reading"),
    title: "Rhythm Reading Practice with Timing Feedback",
    searchTitle: "Rhythm Reading with Timing Feedback",
    description:
      "Read a one-bar rhythm, hear it once, then tap, clap or play it with the click. Every note is scored in milliseconds, early or late.",
    trains:
      "Reading rhythms and placing every note accurately. The millisecond feedback shows whether you rush or drag, and on which notes.",
    firstStep:
      "Press Play and tap along with the warm-up bar. Keep going for four more bars.",
    example:
      "Choose Eighths from the music menu. Count “one and two and three and four and” and tap only on the written notes. In bar two, tap twice on beat two. Choose Hear your timing to compare your taps with the score.",
    guide: {
      slug: "send-a-student-an-exercise",
      label: "Send a student an exercise that is already set up",
    },
    skills: ["rhythm", "reading", "timing"],
  },
  {
    ...practiceRoute("interval-ear"),
    title: "Ear Training: Intervals, Chords, Scales and Progressions",
    searchTitle: "Interval and Chord Ear Training",
    description:
      "Free ear training: name intervals, chord qualities, scales and modes, or a chord progression a band loops. Each tracks your accuracy.",
    trains:
      "Hearing intervals, chord qualities, scales and progressions, the foundation for playing by ear, transcribing and singing in tune.",
    firstStep:
      "In Intervals, press Start and name the distance between the notes.",
    example:
      "Sing the two notes back before answering. Try singing from C up to F for a fourth, C up to G for a fifth, or C to the next C for an octave. Press Replay to check the jump.",
    guide: {
      slug: "send-a-student-an-exercise",
      label: "Send a student an exercise that is already set up",
    },
    skills: ["ear", "pitch", "harmony"],
  },
  {
    ...practiceRoute("vocal-warm-ups"),
    title: "Vocal Warm-Ups in Your Range – Sirens, Scales, Lip Trills",
    searchTitle: "Vocal Warm-Ups in Your Range",
    description:
      "Sirens, five-note scales and lip trills played in your comfortable range, a half step higher each time up to the top and back down. Find your range by singing.",
    trains:
      "A voice that's warm and free before you sing: smooth register changes, an easy top, and patterns that stay where your voice is comfortable.",
    firstStep: "Set a comfortable range, choose an exercise and press Start.",
    example:
      "Try the lip trill. Listen to the five notes, then follow the piano up and back down with a steady stream of air. Stop or lower the top note if it feels strained.",
    skills: ["pitch", "intonation"],
  },
  {
    ...practiceRoute("chromatic-tuner"),
    title: "Chromatic Tuner and Tuning Drone",
    searchTitle: "Chromatic Tuner and Drone",
    description:
      "Tune guitar, bass, ukulele, strings or winds in cents with a steady needle, or play long tones against a drone tuned pure. Concert pitch from 415 to 466 Hz.",
    trains:
      "Landing on the pitch, whether that's an open string or any note: a steady needle shows the last little turn of the peg. The Drone trains playing in tune by listening, not looking: against it you hear the slow beating when you're slightly off, and adjust until it disappears.",
    firstStep: "In Tuner, press Start listening and play one steady note.",
    example:
      "Pluck one string and let the needle settle. Left of center means flat, right means sharp. Adjust a little, pluck again and aim for zero. Mute the other strings if the note name jumps.",
    skills: ["intonation", "pitch", "guitar"],
  },
  {
    ...practiceRoute("note-reader"),
    title: "Staff Reader – Notes, Intervals, Scales and Chords",
    searchTitle: "Note, Interval, Scale and Chord Reading",
    description:
      "Read the staff four ways: find a note on the keyboard, name an interval, name a written scale, or name a chord and its inversion. Any clef.",
    trains:
      "Reading notes, intervals, scales and chords on the staff quickly, the base of sight-reading and of harmony on the page.",
    firstStep:
      "In Notes, tap the piano key that matches the note on the staff.",
    example:
      "In treble clef, the spaces from bottom to top spell F, A, C, E. Use the nearest space to work out a line note. For example, the line between F and A is G.",
    guide: {
      slug: "send-a-student-an-exercise",
      label: "Send a student an exercise that is already set up",
    },
    skills: ["reading", "piano", "harmony"],
    goesWith: ["sight-reading-listen", "staff-paper"],
  },
  {
    ...practiceRoute("tab-riff-trainer"),
    title: "Guitar and Bass Tab Riff Trainer",
    description:
      "Learn a riff from tab: each note falls onto its string and fret as it loops. Pick one, open a file, or write your own by pressing the neck.",
    trains:
      "Reading tab and getting a riff under your fingers. Seeing the next note land on the neck, at a tempo you can play cleanly, builds accuracy before speed.",
    firstStep: "Press Start and play each fret on the string shown.",
    example:
      "Choose Low E from the music menu and listen to the first loop. The bottom line is the thickest string. Play it open for 0, then use your index and ring fingers for frets 3 and 5. Aim for three even loops.",
    skills: ["guitar", "timing"],
  },
  {
    ...practiceRoute("trade-fours"),
    title: "Trade Fours – Rhythm Call and Response Trainer",
    searchTitle: "Trade Fours Rhythm Trainer",
    description:
      "Trade phrases with a virtual bandmate over a backing band. Echo its rhythm or its notes, or answer with your own, and see how each trade lines up.",
    trains:
      "Hearing a rhythm and playing it straight back, and keeping your own ideas on the grid while the band keeps going, as in a jam or jazz solo trades.",
    firstStep:
      "In Echo the rhythm, press Start, listen to the bandmate, then tap it back.",
    example:
      "Choose Echo the rhythm and 1 bar. Count four beats while you listen, then keep counting as you tap. Leave the same gaps you heard. Move to two bars when you can echo three phrases cleanly.",
    skills: ["rhythm", "timing", "ear"],
  },
  {
    ...practiceRoute("polyrhythm-trainer"),
    title: "Polyrhythm Trainer – 3 Against 2, 4 Against 3",
    searchTitle: "Polyrhythm Trainer: 3:2, 4:3, 5:4",
    description:
      "Hear two voices play 3 against 2, 4 against 3 or 5 against 4, then play one voice or both hands yourself. Every note is scored early or late.",
    trains:
      "Feeling two pulses at once and keeping each hand independent. Seeing where both voices land on the shared grid makes the pattern easy to learn, and the scoring shows which voice drifts.",
    firstStep: "Press Play, listen for one cycle, then play the low part.",
    example:
      "For 3 against 2, count six equal pulses. Tap the low part on 1 and 4 while the high part plays on 1, 3 and 5. Listen for both parts landing together on 1.",
    guide: {
      slug: "three-against-two",
      label: "How to play 3 against 2 with both hands",
    },
    skills: ["rhythm", "timing"],
  },
  {
    ...practiceRoute("chord-change-minute"),
    title: "One-Minute Chord Changes – Count Your Switches",
    searchTitle: "One-Minute Chord Changes Trainer",
    description:
      "Count how many clean changes you make between two chords in a minute, with the shapes shown for guitar, ukulele or keyboard. Your best for each pair is kept.",
    trains:
      "Fast, clean chord changes. A daily minute on the pairs that slow you down builds the finger memory that keeps songs flowing.",
    firstStep:
      "Hold the first chord during the count-in. Tap after each clean switch.",
    example:
      "Start with C and G. When G appears, switch and strum. If every string you need rings clearly, tap the pad once. Do the same on the way back to C. Count changes in both directions.",
    skills: ["guitar", "harmony", "focus"],
  },
  {
    ...practiceRoute("sight-reading-listen"),
    title: "Sight-Reading Practice That Listens to You",
    searchTitle: "Play It as Written: Sight-Reading",
    description:
      "Play a tune from the music on any instrument or your voice. It listens, marks each note right or wrong, and plays the passage for you after a miss.",
    trains:
      "Turning written notes into the right sounds on your own instrument, with feedback on every note and the music played back when you slip. Wait for me holds each note until you find it, one hand or both, before you play it in time.",
    firstStep:
      "In Tunes, choose Hear it to listen or Start to play after the count-in.",
    example:
      "Choose C steps from the music menu. Read the first bar as C, D, E, G. Play the four bars through without stopping, holding the final C for the whole bar. Try again at a slower speed if you miss the same note twice.",
    guide: {
      slug: "send-a-student-an-exercise",
      label: "Send a student an exercise that is already set up",
    },
    skills: ["reading", "ear"],
  },
  {
    ...practiceRoute("sing-back"),
    title: "Sing-Back Ear Training – Intervals and Melodies",
    searchTitle: "Sing-Back Intervals and Melodies",
    description:
      "Hear one note, an interval or a short melody and sing or play it back. The microphone checks every note in cents, and the level moves up or down with you.",
    trains:
      "Hearing a melody in your head and singing it in tune: the link between ear and voice behind sight-singing, harmony singing and playing by ear.",
    firstStep:
      "Press Start, listen, then sing the note back in a comfortable octave.",
    example:
      "Try One note with headphones. Hum the pitch and hold it steady for half a second. If the result is sharp, sing a little lower. If it’s flat, sing a little higher.",
    skills: ["ear", "pitch"],
  },
  {
    ...practiceRoute("looper"),
    title: "Online Looper Pedal – Record and Overdub Loops",
    searchTitle: "Online Looper Pedal",
    description:
      "A looper pedal in the browser: record from a microphone or audio interface, a MIDI keyboard, or an audio file. Stack overdubs, undo layers, and save a WAV.",
    trains:
      "Keeping time with yourself: a loop never drifts, so every rushed or dragged bar is heard on the next pass, and building parts over it trains steady rhythm and listening.",
    firstStep:
      "Press Record, play after the count-in, then press Play to hear the loop.",
    example:
      "Choose With a click and two bars. Clap on beats two and four of each bar. When recording stops, press Play and listen across the join. Put on headphones and use Overdub to add a low note on each downbeat.",
    skills: ["timing", "rhythm"],
  },
  {
    ...practiceRoute("score-player"),
    title: "MusicXML Score Player – Loop, Slow Down and Play Along",
    searchTitle: "MusicXML Score Player",
    description:
      "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico. The notes light up as it plays: loop bars, slow down, mute a part, or let it wait for you.",
    trains:
      "Learning a real piece from its score: hearing it, looping the hard bars slowly, and playing your part while the others sound.",
    firstStep:
      "Press Try a sample, pick one, then press Play: the notes light up as they sound.",
    example:
      "In Ode to Joy, press Loop bars, then tap bar 1 and bar 2. Slow the music to 75% and play the melody along with it. Then switch off Melody under Hear and play it with just the bass.",
    skills: ["reading", "piano"],
    goesWith: ["sight-reading-listen", "song-studio"],
  },
  {
    ...practiceRoute("song-studio"),
    title: "Song Studio – Chords, Key, Tempo and a Score from a Recording",
    searchTitle: "Song Chords, Key and Tempo Finder",
    description:
      "Open a song you have or record one. Get its key, tempo, sections and chord progression, loop any section, and write the melody and bass as a score.",
    trains:
      "Learning a song from a recording: hearing its form, playing the chords in time, and working out the tune and the bass line.",
    firstStep:
      "Select “Open a song”, choose a file from your device, and wait a few seconds while it listens.",
    example:
      "Open a song you are learning. Press Chorus to loop it and slow the player to 75%. Play the chords along with the loop, then press Lead sheet and compare the melody with what you hear.",
    guide: {
      slug: "slow-down-and-loop-a-song",
      label: "How to slow down and loop part of a song",
    },
    skills: ["harmony", "timing"],
  },
  {
    ...practiceRoute("practice-randomizer"),
    title: "Random Chord Progression and Rhythm",
    description:
      "Roll a chord progression that moves like a song, a rhythm to play it with, and a short lick in the key. Lock a chord and roll the rest.",
    trains:
      "Playing changes you didn't choose. The numerals show each chord's job, and the rhythm gives you a specific pattern to strum, clap or comp instead of the same four chords.",
    firstStep:
      "Press Play, then strum on the filled squares and hold through the pale ones.",
    example:
      "Clap the rhythm for one pass, then play it on a single note. Keep that rhythm and choose New chords. Lock a chord you like before changing the others again.",
    skills: ["harmony", "rhythm", "guitar", "piano"],
  },
  {
    ...practiceRoute("key-signature-reader"),
    title: "Key Signature Practice – Read and Write Them",
    searchTitle: "Key Signature Reading and Writing",
    description:
      "Name the key a signature stands for, or write the signature for a key: sharps and flats in order, in treble, bass, alto, tenor or the grand staff.",
    trains:
      "Knowing every key signature both ways: which major key and relative minor it means, and which sharps or flats to write, in what order.",
    firstStep: "In Name the key, count the sharps or flats and pick the key.",
    example:
      "For major keys, no sharps or flats means C. One sharp means G and one flat means F. For two or more flats, read the second-to-last flat to find the key.",
    skills: ["reading", "harmony"],
    goesWith: ["staff-paper"],
  },
  {
    ...practiceRoute("keyboard-shapes"),
    title: "Piano Intervals, Chords and Scales – Name the Shape",
    searchTitle: "Name Piano Chords and Intervals",
    description:
      "Name the interval, chord or scale lit on the piano keys, or build a named one on the keys or a MIDI keyboard. Spelled correctly from the root.",
    trains:
      "Seeing intervals, chords and scales as shapes on the keys, and naming them with the right spelling, so the shapes under your hands have names.",
    firstStep:
      "For chords in Name it, choose the root first, then the chord type.",
    example:
      "Try root-position triads. Count the half steps from the lowest lit key to the middle one, including black keys. C to E is four, a major third. C to E♭ is three, a minor third.",
    skills: ["piano", "harmony"],
  },
  {
    ...practiceRoute("fretboard-shapes"),
    title: "Learn the Guitar Fretboard – Notes, Intervals, Chords",
    searchTitle: "Guitar Fretboard Notes and Shapes",
    description:
      "Name the note, interval or chord marked on a guitar, bass, ukulele or banjo neck, or find a named note string by string. Misses come back.",
    trains:
      "Knowing the notes on every string and fret, and turning the shapes under your fingers into intervals and chords you can name.",
    firstStep:
      "In Shapes, press Play to hear the marked notes, then name the shape.",
    example:
      "Choose intervals along one string. Count the frets between the two positions, starting at zero on the lower note. Three steps make a minor third and four make a major third.",
    skills: ["guitar", "harmony", "reading"],
  },
  {
    ...practiceRoute("staff-paper"),
    title: "Printable Staff Paper – Blank Sheet Music PDF",
    searchTitle: "Printable Staff Paper PDF",
    description:
      "Make blank manuscript paper to print: treble, bass or grand staves, guitar staff with tab, tab alone, or drum staves. Choose staff size, spacing and page.",
    trains:
      "Writing music out by hand: dictation, transcription, theory homework and composing, on paper laid out for your instrument.",
    firstStep: "Choose a paper style, check the preview and press Save PDF.",
    example:
      "For a short melody, choose treble clef and set Bar lines to 4 bars a line. Two lines now hold an eight-bar phrase. Print at 100% to keep the staff size you chose.",
    skills: ["reading"],
  },
  {
    ...practiceRoute("staff-writer"),
    title: "Write Intervals, Scales and Chords on the Staff",
    searchTitle: "Write Intervals and Chords on the Staff",
    description:
      "Write the asked-for note, interval, scale or chord on the staff, in any clef or the grand staff. Checked note by note, spelling included.",
    trains:
      "Building intervals, scales and chords by letter name first, so D sharp and E flat stop being interchangeable and the spelling comes out right.",
    firstStep: "Tap the requested note onto the staff, then press Check.",
    example:
      "Try Note in treble clef. Use the second line from the bottom as G4 and count up or down by letter. If you get stuck, choose Show me and compare the position with yours.",
    skills: ["reading", "harmony"],
  },
  {
    ...practiceRoute("theory-calculator"),
    title: "Music Theory Calculator – Intervals, Chords, Numerals",
    searchTitle: "Music Theory Calculator",
    description:
      "Press notes on a keyboard, guitar, bass or staff and see the chord, interval or scale and its keys. Or find any chord or scale on your instrument.",
    trains:
      "Knowing what you play: what a set of notes is called, which keys it belongs to, its job in each, and where a chord or scale lies on your instrument.",
    firstStep:
      "Press a key to start your own chord, and read its name as you add notes.",
    example:
      "Press C, E and G: C major. Press E again to take it off, then press E♭. Lowering just the middle note turns the major chord into C minor. Press Play to hear it.",
    skills: ["harmony", "reading"],
    goesWith: ["interval-ear"],
  },
];

export const PRACTICE_PAGES: PracticePage[] = PRACTICE_PAGE_SOURCES.filter(
  ({ file }) => isTemplateAvailable(file),
).map((page) => ({
  ...page,
  detail: practiceDetail(page.file),
}));

/** The pages of the tools on the templates list (not the ones taken off it, templates/catalog-status.ts). */
export const LISTED_PRACTICE_PAGES = PRACTICE_PAGES.filter(
  ({ file }) => !UNLISTED_TEMPLATES.has(file),
);

/** A passage changes the rhythm drill to one take, with a different start button. */
export function firstPracticeStep(page: PracticePage, hasPassage: boolean) {
  if (page.file === "rhythm-reading" && hasPassage)
    return "Press Start, read ahead, then tap the notes after the count-in.";
  return page.firstStep;
}

export const pageBySlug = (slug: string) =>
  PRACTICE_PAGES.find((page) => page.slug === slug);
export const practicePageTitle = (page: PracticePage) =>
  `${page.searchTitle ?? page.title} · ${SITE_NAME}`;

/**
 * Pages that go with this one, then those that share the most skills, topped up with other listed pages. Ties go to
 * the pages that follow this one in the list, so no page is left with hardly any links to it.
 * `listed` leaves out templates an admin hid or deleted.
 */
export function relatedPages(
  page: PracticePage,
  limit = 3,
  listed: (file: string) => boolean = () => true,
): PracticePage[] {
  const at = PRACTICE_PAGES.findIndex(({ slug }) => slug === page.slug);
  const closeness = (other: PracticePage) =>
    page.goesWith?.includes(other.file)
      ? Infinity
      : other.skills.filter((s) => page.skills.includes(s)).length;
  return [...PRACTICE_PAGES.slice(at + 1), ...PRACTICE_PAGES.slice(0, at)]
    .filter(({ file }) => !UNLISTED_TEMPLATES.has(file) && listed(file))
    .sort(
      (a, b) =>
        Number(closeness(b) > closeness(a)) -
        Number(closeness(a) > closeness(b)),
    )
    .slice(0, limit);
}
