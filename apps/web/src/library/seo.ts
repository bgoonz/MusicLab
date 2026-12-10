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
  /** A short example session. */
  example: string;
  /** A guide that walks through using this tool. */
  guide?: { slug: string; label: string };
  skills: Skill[];
}

const PRACTICE_PAGE_SOURCES: Omit<PracticePage, "detail">[] = [
  {
    ...practiceRoute("video-loop-practice"),
    title: "Loop a Video Lick – YouTube, TikTok, Facebook",
    searchTitle: "Loop YouTube, TikTok and Facebook Clips",
    description:
      "Paste a YouTube, TikTok or Facebook video link, loop the lick you want to learn with a pause between repeats, and count clean reps.",
    trains:
      "Learning a lick or groove you found online. Repeating one short passage until it's clean builds accuracy faster than playing the whole clip.",
    example:
      "Paste a TikTok guitar lesson, set the four seconds of the lick, add a one-second pause between repeats and play along until you have ten clean reps.",
    skills: ["focus", "timing"],
  },
  {
    ...practiceRoute("song-chord-map"),
    title: "Song Chord Map – Play Along With a Recording",
    searchTitle: "Song Chord Map",
    description:
      "Find the chords in your own recording, sevenths and slash chords included. Follow the changes, slow the music down or shift it to another key.",
    trains:
      "Hearing where the harmony changes in a recording. Check each estimate by playing the chord along with the original.",
    example:
      "Open a chorus, select the passage and find its chords. Tap the second change to hear it again, then loop the chorus at a comfortable speed.",
    skills: ["ear", "harmony"],
  },
  {
    ...practiceRoute("transcribe-helper"),
    title: "Transcribe Music by Ear – Loop, Slow Down, Mark",
    searchTitle: "Transcribe Music by Ear",
    description:
      "Work out songs and solos from your own recordings: mark phrases, loop them slowed down, hear just the bass, and find the notes on a keyboard.",
    trains:
      "Ear training with real music. Transcribing builds your ear, vocabulary and feel faster than drills alone.",
    example:
      "Open a recording, drop a marker at each phrase, loop the first one at 70% with Bass selected, and find the bass notes on the keyboard.",
    skills: ["ear", "pitch"],
  },
  {
    ...practiceRoute("gap-click-ramp"),
    title: "Metronome with Silent Bars – Gap Click Trainer",
    searchTitle: "Metronome with Silent Bars",
    description:
      "Keep time through two bars of silence and see where you land when the click comes back. Tap along to see if you rush or drag. Free, no account needed.",
    trains:
      "Steady internal time. When the click drops out, keep playing and listen for whether you arrive early, late or in time when it returns. An optional tempo ramp helps you work up to a target speed.",
    example:
      "Start at 80 BPM with two bars of clicks and two silent bars. Tap quarter notes through the silence and listen for where you land when the click returns. Once you land with it three times, add a silent bar or try a 2 BPM speed increase.",
    guide: {
      slug: "practice-with-a-gap-click",
      label: "How to practice with a metronome that drops out",
    },
    skills: ["timing", "rhythm"],
  },
  {
    ...practiceRoute("offbeat-click-ladder"),
    title: "Offbeat Click Ladder – Displaced Click Metronome",
    searchTitle: "Offbeat Click Metronome",
    description:
      "Keep playing on the beat while the click moves to the &, e, and a. Hear a quiet reference beat, then hold your pulse without it.",
    trains:
      "Steady quarter notes against a displaced click. A quiet wood click shows where your notes go for the first bar at each position. When the regular click returns, hear whether you stayed on the beat.",
    example:
      "Play quarter notes at 80 BPM with the click on & only. Keep tapping when the quiet reference drops out. Once you can land with the returning quarter-note click, try the full ladder.",
    skills: ["timing", "rhythm"],
  },
  {
    ...practiceRoute("metric-modulation-metronome"),
    title: "Metric Modulation Metronome – Practice Tempo Changes",
    searchTitle: "Metric Modulation Metronome",
    description:
      "Turn an old note value into the new beat. Hear the tempo change with a full guide, then fewer cues, then no guide.",
    trains:
      "Hearing a new pulse inside the old one. The click previews the exact spacing of the new quarter notes before the change, then removes cues on later rounds.",
    example:
      "Start at 90 BPM and choose Dotted quarter. Tap the starting beat, then follow the quiet wood clicks as they become the 60 BPM quarter notes. Repeat the change after the cues fade.",
    skills: ["timing", "rhythm"],
  },
  {
    ...practiceRoute("tempo-switch-practice"),
    title: "Tempo Switch Practice – Three-Tempo Metronome",
    searchTitle: "Three-Tempo Practice Metronome",
    description:
      "Rehearse one phrase at three shuffled speeds, mark clean takes, and see which tempo needs another pass.",
    trains:
      "Starting a phrase in time at several speeds. Each take gets a fresh count-in. Rate its timing and accuracy to find out which tempo needs more work.",
    example:
      "Set a two-bar phrase at 90 BPM with a 12 BPM difference. Try it at 78, 90, and 102 BPM in shuffled order. Repeat an uneven take, or use Count-in only to see if you can finish without the click.",
    skills: ["timing", "focus"],
  },
  {
    ...practiceRoute("chord-play-along"),
    title: "Chord Progression Play-Along with Bass and Drums",
    searchTitle: "Chord Progression Play-Along",
    description:
      "Type any chord progression and play along with a band: chords, bass and drums in rock, pop, ballad, swing or bossa grooves, at your tempo.",
    trains:
      "Clean chord changes in time. Seeing the next chord ahead and hearing a band keeps you changing on the downbeat instead of stopping to find the shape.",
    example:
      "Enter Am F C G, choose the pop groove at 70 BPM and strum along. Once the changes are clean for two minutes, raise the tempo by 5 BPM.",
    skills: ["harmony", "timing", "guitar", "piano"],
  },
  {
    ...practiceRoute("groove-pads"),
    title: "Online Drum Machine for Practice – 16-Step Grooves",
    searchTitle: "Online Drum Machine for Practice",
    description:
      "A free 16-step drum machine to practice along with. Start from a preset groove, edit the steps, add swing and accents.",
    trains:
      "Playing in the pocket with a groove instead of a bare click, and hearing how kick, snare and hi-hat patterns shape a feel.",
    example:
      "Load a preset, add swing, and loop it while you practice a riff or bass line. Drop the hi-hat out to make the time feel harder to hold.",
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
    example:
      "At 70 BPM, read the bar, listen once, then tap it four times on the space bar. Aim for an average under 30 ms before raising the tempo.",
    skills: ["rhythm", "reading", "timing"],
  },
  {
    ...practiceRoute("interval-ear"),
    title: "Interval Ear Training – Name the Distance Between Notes",
    searchTitle: "Interval Ear Training",
    description:
      "Free interval ear training: hear two notes, ascending, descending or together, and name the interval. Track your best streak.",
    trains:
      "Hearing the distance between two notes, the foundation for playing by ear, transcribing and singing in tune.",
    example:
      "Start with just perfect fourths and fifths, ascending. When you can name ten in a row, add thirds, then switch to descending.",
    skills: ["ear", "pitch"],
  },
  {
    ...practiceRoute("chord-quality-ear"),
    title: "Chord Ear Training – Major, Minor, Diminished, Sevenths",
    searchTitle: "Chord Quality Ear Training",
    description:
      "Hear a chord and name its quality: major, minor, diminished, augmented and the common seventh chords. Broken mode plays notes one by one.",
    trains:
      "Recognizing chord colors by ear, so you can follow harmony when you listen, comp and transcribe.",
    example:
      "Begin with major and minor only, in broken mode. Add diminished and augmented, then major 7 against dominant 7, the pair most people mix up.",
    skills: ["ear", "harmony"],
  },
  {
    ...practiceRoute("roman-numeral-decoder"),
    title: "Roman Numeral Practice – Chords in Any Key",
    searchTitle: "Roman Numeral Chord Practice",
    description:
      "Turn Roman numerals into chords in any key, or name the numeral for a chord: triads, sevenths, secondary dominants, N6 and augmented sixths.",
    trains:
      "Reading chord progressions as numbers, so you can transpose songs, follow charts and spot the same progression in any key.",
    example:
      "Start in C and G with triads only. Once I, IV, V and vi come instantly, add sevenths, then the Chromatic level for V/V, ♭VI and N6.",
    skills: ["harmony", "reading"],
  },
  {
    ...practiceRoute("scale-ear"),
    title: "Scale and Mode Ear Training – Hear Major, Minor, Modes",
    searchTitle: "Scale and Mode Ear Training",
    description:
      "Hear a scale from a random root and name it: major, minor, the modes, pentatonics and the blues scale, with an optional drone.",
    trains:
      "Hearing the character of each scale and mode, which helps when improvising, composing and recognizing tonality in songs.",
    example:
      "Pick Ionian, Dorian and Mixolydian, turn on the root drone and listen for the one note that changes the color of each.",
    skills: ["ear", "harmony"],
  },
  {
    ...practiceRoute("vibrato-range-coach"),
    title: "Vibrato Trainer and Vocal Range Test for Singers",
    searchTitle: "Vibrato Trainer and Vocal Range Test",
    description:
      "Hear a note, sing it back and hold it: see if your vibrato is slow, even or fast, narrow or wide, and if you're on the note. Find your vocal range too.",
    trains:
      "An even, relaxed vibrato (or a clean straight tone) on pitch, a half step at a time through a range measured from your own voice.",
    example:
      "Press Find my range and slide down, then up. Play your first note, sing it on 'ah' until the bar fills, then take Next note up a half step. If the vibrato reads fast, relax the jaw and sing it again.",
    skills: ["pitch", "intonation"],
  },
  {
    ...practiceRoute("vocal-warm-ups"),
    title: "Vocal Warm-Ups in Your Range – Sirens, Scales, Lip Trills",
    searchTitle: "Vocal Warm-Ups in Your Range",
    description:
      "Sirens, five-note scales and lip trills played in your comfortable range, a half step higher each time up to the top and back down. Find your range by singing.",
    trains:
      "A voice that's warm and free before you sing: smooth register changes, an easy top, and patterns that stay where your voice is comfortable.",
    example:
      "Sing a low and a high note to set your range, then do lip trills 1-3-5-3-1 up to the top and back down. Finish with a few sirens.",
    skills: ["pitch", "intonation"],
  },
  {
    ...practiceRoute("chromatic-tuner"),
    title: "Chromatic Tuner for Any Instrument",
    description:
      "Tune guitar, bass, ukulele, orchestral strings or winds. Reads in cents with a steady needle, with each instrument's notes and concert pitch from 415 to 466 Hz.",
    trains:
      "Landing on the pitch, whether that's an open string or any note. A steady needle shows the last little turn of the peg.",
    example:
      "Choose standard guitar and A4 at 440. Pluck the low E and wait for the needle to settle. If it reads a few cents sharp, ease the peg until it sits on zero.",
    skills: ["intonation", "pitch", "guitar"],
  },
  {
    ...practiceRoute("intonation-drone"),
    title: "Tuning Drone for Intonation Practice and Long Tones",
    searchTitle: "Tuning Drone for Intonation Practice",
    description:
      "A steady reference drone, optionally with a fifth, third or octave, for practicing intonation, long tones and scales against a pitch.",
    trains:
      "Playing in tune by listening, not looking. Against a drone you can hear the slow beating when you're slightly off and adjust until it disappears.",
    example:
      "Set a drone on D, play a slow D major scale and stop on each note until the beating disappears. Then breathe in time with the long-tone ring.",
    skills: ["intonation", "pitch"],
  },
  {
    ...practiceRoute("intonation-long-tones"),
    title: "Long Tones Over a Drone: Map Your Intonation",
    searchTitle: "Long Tones Intonation Map",
    description:
      "Hold long tones over a drone in just or equal temperament. Each note shows how sharp or flat you sit and how steady you are, for C, B♭, E♭ and F instruments.",
    trains:
      "Knowing your instrument's tendencies. Seeing which notes you play sharp or flat against a pure drone tells you where to adjust before it shows up in a band.",
    example:
      "Pick B♭ concert and just tuning, start the drone and hold each note of the scale for four seconds. If the third sits 12 cents sharp, lower it until the beats against the drone stop.",
    skills: ["intonation", "pitch"],
  },
  {
    ...practiceRoute("note-reader"),
    title: "Note Reading Practice – Treble and Bass Clef",
    searchTitle: "Treble and Bass Clef Note Reading",
    description:
      "A note appears on the staff and you find it on the keyboard. Treble or bass clef, sharps and flats, and MIDI keyboard support.",
    trains:
      "Reading notes on the staff quickly and connecting them to the keyboard, the base of sight-reading.",
    example:
      "Start in treble clef without accidentals and watch your average time. When it's steady, switch to bass clef or add sharps and flats.",
    skills: ["reading", "piano"],
  },
  {
    ...practiceRoute("keyboard-note-finder"),
    title: "Learn the Piano Keyboard Notes – Note Finder Game",
    searchTitle: "Piano Keyboard Note Finder",
    description:
      "Find named notes on an unlabeled piano keyboard, untimed or as a 60-second sprint. Free and no sign-up.",
    trains:
      "Knowing every key's name without counting up from C, so reading and theory connect to the keyboard instantly.",
    example:
      "Practice untimed until you rarely miss, then run a 60-second sprint and try to beat your best score each day.",
    skills: ["piano", "reading"],
  },
  {
    ...practiceRoute("fretboard-finder"),
    title: "Learn the Guitar Fretboard Notes – Fretboard Trainer",
    searchTitle: "Guitar Fretboard Note Trainer",
    description:
      "Name the marked note on the guitar neck, then see every place that note appears. Focus on a range of frets.",
    trains:
      "Knowing the notes on every string and fret, which makes scales, chord shapes and soloing positions make sense.",
    example:
      "Limit the trainer to frets 0–5 on all strings. When you can answer quickly, move up to frets 5–9.",
    skills: ["guitar", "reading"],
  },
  {
    ...practiceRoute("tab-riff-trainer"),
    title: "Guitar and Bass Tab Riff Trainer",
    description:
      "Learn a riff from tab: each note falls onto its string and fret while it loops with a click. Raise the tempo as it gets clean.",
    trains:
      "Reading tab and getting a riff under your fingers. Seeing the next note land on the neck, at a tempo you can play cleanly, builds accuracy before speed.",
    example:
      "Take the pentatonic box at 70 BPM. When three loops in a row feel even, go up 5 BPM; stop for the day when it starts to feel rushed.",
    skills: ["guitar", "timing"],
  },
  {
    ...practiceRoute("trade-fours"),
    title: "Trade Fours – Rhythm Call and Response Trainer",
    searchTitle: "Trade Fours Rhythm Trainer",
    description:
      "Trade phrases with a virtual bandmate over a backing band. Echo its rhythm back or answer with your own, and see how each trade lines up with the beat.",
    trains:
      "Hearing a rhythm and playing it straight back, and keeping your own ideas on the grid while the band keeps going, as in a jam or jazz solo trades.",
    example:
      "Start with 1-bar echoes at 90 BPM until most trades score 90 or more, then move to 2 bars, then real fours.",
    skills: ["rhythm", "timing", "ear"],
  },
  {
    ...practiceRoute("chord-voicing-lab"),
    title: "Chord Voicing Lab – Shapes for Guitar, Ukulele and Piano",
    searchTitle: "Guitar, Ukulele & Piano Chord Voicings",
    description:
      "See and hear any chord progression voiced on guitar, ukulele or keyboard, with shapes chosen so your fingers move as little as possible.",
    trains:
      "Finding playable chord shapes and inversions, and voice leading: moving between chords with small steps instead of jumping around the neck or keyboard.",
    example:
      "Enter a ii–V–I like Dm7 G7 Cmaj7, compare the smooth shapes with the easiest ones, then play along at 70 BPM.",
    skills: ["harmony", "guitar", "piano"],
  },
  {
    ...practiceRoute("practice-timer"),
    title: "Music Practice Timer with Goals and Rep Counter",
    searchTitle: "Music Practice Timer and Rep Counter",
    description:
      "Timed practice blocks with a goal, a rep counter and check-in chimes. Keeps a log of your practice sessions.",
    trains:
      "Focused, deliberate practice: a clear goal for each block, counted clean repetitions and a record of what you did.",
    example:
      "Write 'bars 9–12, clean at 90 BPM', set 10 minutes and count each clean repetition with the space bar.",
    skills: ["focus"],
  },
  {
    ...practiceRoute("polyrhythm-trainer"),
    title: "Polyrhythm Trainer – 3 Against 2, 4 Against 3",
    searchTitle: "Polyrhythm Trainer: 3:2, 4:3, 5:4",
    description:
      "Hear two voices play 3 against 2, 4 against 3 or 5 against 4, then play one voice or both hands yourself. Every note is scored early or late.",
    trains:
      "Feeling two pulses at once and keeping each hand independent. Seeing where both voices land on the shared grid makes the pattern easy to learn, and the scoring shows which voice drifts.",
    example:
      "Listen to 3 against 2 at 60 BPM, then play the high voice on the pad while the low one keeps going. Once a few cycles score 90, play both: F for the three, J for the two.",
    skills: ["rhythm", "timing"],
  },
  {
    ...practiceRoute("functional-ear"),
    title: "Functional Ear Training – Hear Scale Degrees in a Key",
    searchTitle: "Functional Ear Training",
    description:
      "Chords set the key, then one note plays: name its scale degree and hear it resolve to the tonic. Major or minor, diatonic or chromatic, in any key.",
    trains:
      "Hearing every note by its role in the key rather than its distance from the last one, the skill behind playing melodies by ear, transcribing and improvising.",
    example:
      "Start with 1, 3 and 5 in a new key every ten questions. Sing along as each note walks home. Add the whole scale once you rarely miss, then the chromatic notes.",
    skills: ["ear", "harmony"],
  },
  {
    ...practiceRoute("chord-change-minute"),
    title: "One-Minute Chord Changes – Count Your Switches",
    searchTitle: "One-Minute Chord Changes Trainer",
    description:
      "Count how many clean changes you make between two chords in a minute, with the shapes shown for guitar, ukulele or keyboard. Your best for each pair is kept.",
    trains:
      "Fast, clean chord changes. A daily minute on the pairs that slow you down builds the finger memory that keeps songs flowing.",
    example:
      "Pick C and G on guitar, hold C through the count-down, then change and tap Space each time G rings clean. Beat yesterday's count tomorrow.",
    skills: ["guitar", "harmony", "focus"],
  },
  {
    ...practiceRoute("improv-jam-tracks"),
    title: "Jam Tracks in All 12 Keys with the Scale Shown",
    searchTitle: "Jam Tracks in All 12 Keys",
    description:
      "Improvise over a blues, ii–V–I, Dorian or rock vamp that moves through all twelve keys, with the scale shown on a keyboard or guitar fretboard.",
    trains:
      "Improvising in every key, not just the comfortable ones, and hearing a key change coming so your first note in the new key lands.",
    example:
      "Choose the 12-bar blues at 100 BPM, twice through each key in the cycle of fourths, and solo with the pentatonic. Aim for the new root on the first beat of each key.",
    skills: ["harmony", "ear", "guitar", "piano"],
  },
  {
    ...practiceRoute("sight-reading-placement"),
    title: "Sight-Reading Level Test – Find Your Reading Level",
    searchTitle: "Sight-Reading Level Test",
    description:
      "Play short passages at sight that get harder level by level. The test stops when your accuracy drops and tells you your sight-reading level.",
    trains:
      "Knowing where your reading really is, so you practice music that's just hard enough. Each passage is played once, as at an audition.",
    example:
      "Take the test in treble clef with a MIDI keyboard. If you place at level 4, read level 4 and 5 material daily and retake the test in a month.",
    skills: ["reading", "rhythm", "piano"],
  },
  {
    ...practiceRoute("sight-reading-listen"),
    title: "Sight-Reading Practice That Listens to You",
    searchTitle: "Play It as Written: Sight-Reading",
    description:
      "Play a tune from the music on any instrument or your voice. It listens, marks each note right or wrong, and plays the passage for you after a miss.",
    trains:
      "Turning written notes into the right sounds on your own instrument, with feedback on every note and the music played back when you slip.",
    example:
      "Pick Lightly Row, read it through, and play it with the count-in. Below 85% it plays the tune for you; listen, then try again until it's green.",
    skills: ["reading", "ear"],
  },
  {
    ...practiceRoute("spaced-repetition-quiz"),
    title: "Music Theory Flashcards with Spaced Repetition",
    searchTitle: "Spaced-Repetition Theory Flashcards",
    description:
      "Flashcards for key signatures, intervals, chord spelling and scale degrees. Missed cards come back the same day, known cards wait days or weeks.",
    trains:
      "Theory facts you can recall instantly. Spacing the reviews out means you spend time on the cards you don't know yet, not the ones you do.",
    example:
      "Do the key signature deck for five minutes a day with five new cards each time. In a couple of weeks most cards sit in box 4 or 5.",
    skills: ["harmony", "reading"],
  },
  {
    ...practiceRoute("key-signature-writer"),
    title: "Key Signature Practice – Write Sharps and Flats",
    searchTitle: "Key Signature Writing Practice",
    description:
      "Write the key signature for a major or minor key on the staff, sharps and flats in order, in treble, bass, alto or tenor clef.",
    trains:
      "Knowing every key signature cold: which sharps or flats, in what order, and where they sit on the staff in your clef.",
    example:
      "Start with sharp keys up to four sharps in treble clef. When you get ten in a row, add the flat keys, then the minor keys.",
    skills: ["harmony", "reading"],
  },
  {
    ...practiceRoute("wait-mode-play-along"),
    title: "Wait-Mode Piano Play-Along – Learn Note by Note",
    searchTitle: "Wait-Mode Piano Play-Along",
    description:
      "The music waits until you play the right note or chord on a MIDI keyboard or the keys on screen. Learn each hand, then both, then play in time for a score.",
    trains:
      "Learning a new passage accurately before speed: the notes stay put until you find them, so you learn the right notes and fingers first, then the timing.",
    example:
      "Learn Ode to Joy with the right hand in wait mode until every step is clean, then the left, then both. Finish with Play in time at 60 BPM and raise it as your score passes 90.",
    skills: ["piano", "reading"],
  },
  {
    ...practiceRoute("sing-back"),
    title: "Sing-Back Ear Training – Intervals and Melodies",
    searchTitle: "Sing-Back Intervals and Melodies",
    description:
      "Hear one note, an interval or a short melody and sing or play it back. The microphone checks every note in cents, and the level moves up or down with you.",
    trains:
      "Hearing a melody in your head and singing it in tune: the link between ear and voice behind sight-singing, harmony singing and playing by ear.",
    example:
      "Start by matching single notes, then sing back intervals at 25 cents for five minutes; once you reach level 3, switch to short melodies. Tighten to 15 cents when most notes land.",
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
    example:
      "Record a two-bar chord vamp at 80 BPM, overdub a bass line, then improvise over both. Mute the chords and keep the groove with only the bass.",
    skills: ["timing", "rhythm"],
  },
  {
    ...practiceRoute("accidental-helper"),
    title: "Accidental Practice – Sharp, Flat, Natural or None",
    searchTitle: "Accidental Practice in Any Key",
    description:
      "See a note and a key, then say whether the staff needs a sharp, a flat, a natural, or no sign. The staff shows the answer.",
    trains:
      "Spelling notes in a key: when the key signature already has the sign, and when you have to write a sharp, flat, or natural yourself.",
    example:
      "Work major keys up to three sharps or flats for five minutes. When no-sign and natural stop getting mixed up, add the minor keys.",
    skills: ["harmony", "reading"],
  },
  {
    ...practiceRoute("echo-phrase"),
    title: "Echo a Phrase by Ear – Rhythm, then Notes",
    searchTitle: "Echo a Phrase by Ear",
    description:
      "Hear three or four notes, tap the rhythm back, then find those notes on the keyboard. Practice the rhythm, the pitches, or both.",
    trains:
      "Hearing a short phrase well enough to keep its rhythm and play its notes, which is the start of playing by ear.",
    example:
      "Echo three-note phrases in C major, rhythm then pitches, until most rhythms score over 70. Then switch to four notes.",
    skills: ["ear", "rhythm", "piano"],
  },
  {
    ...practiceRoute("pop-schema-ear"),
    title: "Chord Progression Ear Training – Pop, Jazz, Blues, Classical, Rock",
    searchTitle: "Chord Progression Ear Training",
    description:
      "Hear a progression in a random key and name it: pop, jazz, blues, classical, rock, country, Latin, gospel, film, and more.",
    trains:
      "Hearing the progression itself: a ii–V–I against a twelve-bar blues, a lament against a canon, a plagal vamp against a train beat.",
    example:
      "Pick one genre, Jazz or Blues, until you name ten in a row. Then switch to All genres. Turn on Substitutions once the plain forms are easy.",
    skills: ["ear", "harmony"],
  },
  {
    ...practiceRoute("score-player"),
    title: "MusicXML Score Player – Loop, Slow Down and Play Along",
    searchTitle: "MusicXML Score Player",
    description:
      "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico. It plays with a cursor: loop bars, slow down, mute a part, or wait for your notes.",
    trains:
      "Learning a real piece from its score: hearing it, looping the hard bars slowly, and playing your part while the others sound.",
    example:
      "Export your piece as MusicXML, loop the hardest two bars at 60%, and turn on Speed up each pass until it holds at full speed.",
    skills: ["reading", "piano"],
  },
  {
    ...practiceRoute("practice-randomizer"),
    title: "Random Chord Progression and Rhythm",
    description:
      "Roll a chord progression that moves like a song, a rhythm to play it with, and a short lick in the key. Lock a chord and roll the rest.",
    trains:
      "Playing changes you didn't choose. The numerals show each chord's job, and the rhythm gives you a specific pattern to strum, clap or comp instead of the same four chords.",
    example:
      "Set three-chord songs in G at 80 BPM and roll until one sits well under your fingers. Lock the IV, roll the other chords again, then play it four times. Move on to every chord in the key once the changes are clean.",
    skills: ["harmony", "rhythm", "guitar", "piano"],
  },
  {
    ...practiceRoute("interval-reader"),
    title: "Interval Identification – Name Intervals on the Staff",
    searchTitle: "Interval Identification Practice",
    description:
      "Name the interval between two written notes: quality and number, melodic or harmonic, in any clef including the grand staff. Missed intervals come back.",
    trains:
      "Reading intervals at sight: counting letter names for the number and half steps for the quality, with accidentals and key signatures in play.",
    example:
      "Start with perfect, major and minor intervals up to an octave in treble clef. When you get ten right in a row, add augmented and diminished, then your second clef.",
    skills: ["reading", "harmony"],
  },
  {
    ...practiceRoute("chord-reader"),
    title: "Chord Identification – Name Chords on the Staff",
    searchTitle: "Chord Identification Practice",
    description:
      "Name a written chord's root and quality, and its inversion at harder settings. Triads and seventh chords, one staff or spread over the grand staff.",
    trains:
      "Finding a chord's root by stacking it in thirds, telling the triad and seventh-chord qualities apart, and reading inversions and figured bass.",
    example:
      "Start with major and minor triads in root position. Add diminished and augmented, then turn on inversions, then seventh chords spread over the grand staff.",
    skills: ["reading", "harmony"],
  },
  {
    ...practiceRoute("scale-reader"),
    title: "Scale Identification – Name Scales on the Staff",
    searchTitle: "Scale Identification Practice",
    description:
      "Name a written scale by tonic and type: major, the three minors, the modes and pentatonics. With or without a key signature, in any clef.",
    trains:
      "Spotting where the half steps fall and which notes are raised or lowered, so you can tell major, minor and the modes apart from the page.",
    example:
      "Start with major and natural minor with no key signature. Add harmonic and melodic minor, then the modes, then turn the key signature on.",
    skills: ["reading", "harmony"],
  },
  {
    ...practiceRoute("key-signature-reader"),
    title: "Key Signature Identification – Name the Key",
    searchTitle: "Key Signature Identification",
    description:
      "Read a key signature and name the major key, the minor key, or both. Sharps, flats or both, in treble, bass, alto, tenor or the grand staff.",
    trains:
      "Naming any key signature at a glance, the counterpart to writing them: which major key, which relative minor, in the clef you read.",
    example:
      "Name the major key for sharp keys up to four sharps. Then add flats, then switch to naming both the major key and its relative minor.",
    skills: ["reading", "harmony"],
  },
  {
    ...practiceRoute("keyboard-shapes"),
    title: "Piano Intervals, Chords and Scales – Name the Shape",
    searchTitle: "Name Piano Chords and Intervals",
    description:
      "Name the interval, chord or scale lit on the piano keys, or build a named one on the keys or a MIDI keyboard. Spelled correctly from the root.",
    trains:
      "Seeing intervals, chords and scales as shapes on the keys, and naming them with the right spelling, so the shapes under your hands have names.",
    example:
      "Name major and minor triads in root position for five minutes. Add inversions, then switch to building chords on the keys from their names.",
    skills: ["piano", "harmony"],
  },
  {
    ...practiceRoute("fretboard-shapes"),
    title: "Fretboard Intervals and Chords – Name the Shape",
    searchTitle: "Fretboard Interval and Chord Shapes",
    description:
      "Name the note, interval or chord marked on a guitar, bass, ukulele or banjo neck. Intervals up to two octaves; pick which ones, and misses come back.",
    trains:
      "Turning the shapes under your fingers into intervals and chords you can name, on the instrument you actually play.",
    example:
      "On guitar, name interval shapes on neighbouring strings up to the 7th fret. Then switch to chord shapes and name the root and quality.",
    skills: ["guitar", "harmony"],
  },
  {
    ...practiceRoute("note-ear"),
    title: "Note Ear Training – Name a Note by Ear",
    searchTitle: "Note Ear Training",
    description:
      "Hear one note and name it, or find it on the keyboard. Thirty instruments, the key's note or chord as a reference or none, any naming system.",
    trains:
      "Hearing where a single note sits in a key, and with practice naming notes with no reference at all, on the instrument you play.",
    example:
      "In C major with the key's chord as a reference, name the chord notes for five minutes. Then add the scale, then all twelve notes.",
    skills: ["ear"],
  },
  {
    ...practiceRoute("staff-paper"),
    title: "Printable Staff Paper – Blank Sheet Music PDF",
    searchTitle: "Printable Staff Paper PDF",
    description:
      "Make blank manuscript paper to print: treble, bass or grand staves, guitar staff with tab, tab alone, or drum staves. Choose staff size, spacing and page.",
    trains:
      "Writing music out by hand: dictation, transcription, theory homework and composing, on paper laid out for your instrument.",
    example:
      "Print two pages of grand staff at a large staff size for theory homework, or guitar staff with tab for writing out a riff you transcribed.",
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
    example:
      "Write major and minor thirds and sixths above a note in treble clef. Then move to triads, then major and minor scales in your own clef.",
    skills: ["reading", "harmony"],
  },
  {
    ...practiceRoute("theory-calculator"),
    title: "Music Theory Calculator – Intervals, Chords, Numerals",
    searchTitle: "Music Theory Calculator",
    description:
      "Enter notes on the staff, the keys or by typing and see the interval, chord and inversion, scale, and Roman numeral in your key. Or build any of them.",
    trains:
      "Checking your theory work and spelling: what a set of notes is called, how a chord is spelled in a key, and which numeral it is.",
    example:
      "Type the four notes from a homework question, check the chord name and figured bass, then build the V7 of the key to compare the spelling.",
    skills: ["harmony", "reading"],
  },
];

export const PRACTICE_PAGES: PracticePage[] = PRACTICE_PAGE_SOURCES.filter(
  ({ file }) => isTemplateAvailable(file),
).map((page) => ({
  ...page,
  detail: practiceDetail(page.file),
}));

export const pageBySlug = (slug: string) =>
  PRACTICE_PAGES.find((page) => page.slug === slug);
export const practicePageTitle = (page: PracticePage) =>
  `${page.searchTitle ?? page.title} · ${SITE_NAME}`;

/**
 * Other pages that share a skill, most shared skills first, topped up with the first pages listed.
 * `listed` leaves out templates an admin hid or deleted.
 */
export function relatedPages(
  page: PracticePage,
  limit = 3,
  listed: (file: string) => boolean = () => true,
): PracticePage[] {
  const others = PRACTICE_PAGES.filter(
    (other) => other.slug !== page.slug && listed(other.file),
  );
  const sharing = others
    .map((other) => ({
      other,
      shared: other.skills.filter((s) => page.skills.includes(s)).length,
    }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .map(({ other }) => other);
  return [
    ...sharing,
    ...others.filter((other) => !sharing.includes(other)),
  ].slice(0, limit);
}
