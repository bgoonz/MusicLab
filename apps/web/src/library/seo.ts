/**
 * Public, search-indexable pages for the built-in tools (/practice/:slug). The same copy is used
 * by the app and by the build, which pre-renders each page to static HTML (see apps/web/prerender.ts)
 * so search engines and link previews see real text before any JavaScript runs.
 */

export const SITE_NAME = "Practice Lab Music";
export const HOME_TITLE = `${SITE_NAME} · AI Builds Your Practice Tool`;
export const HOME_DESCRIPTION =
  "AI builds a custom music practice tool from a sentence. Turn lesson notes into a routine, or play free metronomes, ear trainers and rhythm drills.";

export const TEMPLATES_TITLE = `Free Music Practice Templates · ${SITE_NAME}`;
export const TEMPLATES_DESCRIPTION =
  "Browse free metronomes, ear trainers, rhythm and sight-reading drills, tuners and play-alongs. Open any tool in your browser without an account.";

export type Skill = "timing" | "rhythm" | "ear" | "pitch" | "harmony" | "reading" | "guitar" | "piano" | "intonation" | "focus";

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
  /** Meta description, under 160 characters. */
  description: string;
  /** Existing share image filename, when a tool has no dedicated image. */
  socialImage?: string;
  /** What it trains and why it helps. */
  trains: string;
  /** A short example session. */
  example: string;
  /** A guide that walks through using this tool. */
  guide?: { slug: string; label: string };
  skills: Skill[];
}

export const PRACTICE_PAGES: PracticePage[] = [
  {
    slug: "youtube-passage-practice",
    file: "youtube-practice",
    title: "YouTube Passage Practice",
    description: "Play along with a YouTube video, set start and end times for a passage, and count each finished repetition.",
    socialImage: "home.png",
    trains: "Focused repetition with a recording. Isolate a short passage to work on its rhythm, phrasing, or articulation.",
    example: "Paste a backing track, set the start and end of the chorus, and turn on Repeat to play it through several times at a slower speed.",
    skills: ["focus", "timing"],
  },
  {
    slug: "loop-tiktok-instagram-video",
    file: "video-loop-practice",
    title: "Loop a Video Lick – YouTube, TikTok, Facebook",
    searchTitle: "Loop YouTube, TikTok and Facebook Clips",
    description: "Paste a YouTube, TikTok or Facebook video link, loop the lick you want to learn with a pause between repeats, and count clean reps.",
    trains: "Learning a lick or groove you found online. Repeating one short passage until it's clean builds accuracy faster than playing the whole clip.",
    example: "Paste a TikTok guitar lesson, set the four seconds of the lick, add a one-second pause between repeats and play along until you have ten clean reps.",
    skills: ["focus", "timing"],
  },
  {
    slug: "slow-down-music-speed-trainer",
    file: "media-speed-trainer",
    title: "Slow Down Music – Speed Trainer for Your Files",
    searchTitle: "Slow Down Music for Practice",
    description: "Open a song or video from your device, loop the hard part and speed up a little each pass. Transpose and hear just the bass. Files stay on your device.",
    trains: "Getting a passage up to tempo. Starting slow and adding a few percent per pass keeps it clean while the speed climbs.",
    example: "Open the solo you're learning, drag across the hard bar on the waveform, and train from 60% to 100% in 5% steps.",
    skills: ["timing", "focus"],
  },
  {
    slug: "transcribe-music-by-ear",
    file: "transcribe-helper",
    title: "Transcribe Music by Ear – Loop, Slow Down, Mark",
    searchTitle: "Transcribe Music by Ear",
    description: "Work out songs and solos from your own recordings: mark phrases, loop them slowed down, hear just the bass, and find the notes on a keyboard.",
    trains: "Ear training with real music. Transcribing builds your ear, vocabulary and feel faster than drills alone.",
    example: "Open a recording, drop a marker at each phrase, loop the first one at 70% with Bass selected, and find the bass notes on the keyboard.",
    skills: ["ear", "pitch"],
  },
  {
    slug: "metronome-with-silent-bars",
    file: "gap-click-ramp",
    title: "Metronome with Silent Bars – Gap Click Trainer",
    searchTitle: "Metronome with Silent Bars",
    description: "A free online metronome that goes silent for a few bars to test your inner pulse, then speeds up after every cycle. No sign-up needed.",
    trains: "Steady internal time. When the click drops out you find out whether you're keeping the pulse yourself or leaning on the metronome, and the gradual tempo ramp builds speed without losing control.",
    example: "Set 80 BPM with two bars of click and two silent. Play a scale in eighth notes and check that you land with the click when it comes back. After each cycle the tempo nudges up.",
    guide: { slug: "practice-with-a-gap-click", label: "How to practice with a metronome that drops out" },
    skills: ["timing", "rhythm"],
  },
  {
    slug: "rushing-dragging-timing-test",
    file: "silent-bar-drift",
    title: "Rushing or Dragging? Silent-Bar Timing Test",
    searchTitle: "Rushing or Dragging Timing Test",
    description: "The click drops out while you keep playing, then shows whether you rushed or dragged and how far off you were when it came back.",
    trains: "Inner time you can measure. Most gap-click practice only tells you that you drifted; this shows which way, how fast, and where you landed, so you know what to fix.",
    example: "At 90 BPM, two bars of click and two silent, tap or clap quarter notes. If it says you rush by 8 ms a beat, play the next cycle thinking 'lay back' and watch the line flatten.",
    skills: ["timing", "rhythm"],
  },
  {
    slug: "chord-progression-play-along",
    file: "chord-play-along",
    title: "Chord Progression Play-Along with Bass and Drums",
    searchTitle: "Chord Progression Play-Along",
    description: "Type any chord progression and play along with a band: chords, bass and drums in rock, pop, ballad, swing or bossa grooves, at your tempo.",
    trains: "Clean chord changes in time. Seeing the next chord ahead and hearing a band keeps you changing on the downbeat instead of stopping to find the shape.",
    example: "Enter Am F C G, choose the pop groove at 70 BPM and strum along. Once the changes are clean for two minutes, raise the tempo by 5 BPM.",
    skills: ["harmony", "timing", "guitar", "piano"],
  },
  {
    slug: "jazz-chord-chart-play-along",
    file: "chart-play-along",
    title: "Chord Chart Play-Along with Walking Bass",
    searchTitle: "Chord Chart Play-Along, Walking Bass",
    description: "Paste a chord chart with sections, repeats and endings and a band plays it: walking bass, swing, bossa or waltz. Drop the bass or chords to play them yourself.",
    trains: "Playing through real song forms: hearing where each section starts, tracking repeats and endings, and walking or comping over changes with a rhythm section.",
    example: "Load the jazz blues in F at 120 BPM, turn the bass off and walk your own line, following the highlighted bar. Then switch to bossa and comp the chords instead.",
    skills: ["harmony", "timing", "guitar", "piano"],
  },
  {
    slug: "online-drum-machine",
    file: "groove-pads",
    title: "Online Drum Machine for Practice – 16-Step Grooves",
    searchTitle: "Online Drum Machine for Practice",
    description: "A free 16-step drum machine to practice along with. Start from a preset groove, edit the steps, add swing and accents.",
    trains: "Playing in the pocket with a groove instead of a bare click, and hearing how kick, snare and hi-hat patterns shape a feel.",
    example: "Load a preset, add swing, and loop it while you practice a riff or bass line. Drop the hi-hat out to make the time feel harder to hold.",
    skills: ["rhythm", "timing"],
  },
  {
    slug: "rhythm-reading-practice",
    file: "rhythm-reading",
    title: "Rhythm Reading Practice with Timing Feedback",
    searchTitle: "Rhythm Reading with Timing Feedback",
    description: "Read a one-bar rhythm, hear it once, then tap, clap or play it with the click. Every note is scored in milliseconds, early or late.",
    trains: "Reading rhythms and placing every note accurately. The millisecond feedback shows whether you rush or drag, and on which notes.",
    example: "At 70 BPM, read the bar, listen once, then tap it four times on the space bar. Aim for an average under 30 ms before raising the tempo.",
    skills: ["rhythm", "reading", "timing"],
  },
  {
    slug: "interval-ear-training",
    file: "interval-ear",
    title: "Interval Ear Training – Name the Distance Between Notes",
    searchTitle: "Interval Ear Training",
    description: "Free interval ear training: hear two notes, ascending, descending or together, and name the interval. Track your best streak.",
    trains: "Hearing the distance between two notes, the foundation for playing by ear, transcribing and singing in tune.",
    example: "Start with just perfect fourths and fifths, ascending. When you can name ten in a row, add thirds, then switch to descending.",
    skills: ["ear", "pitch"],
  },
  {
    slug: "chord-ear-training",
    file: "chord-quality-ear",
    title: "Chord Ear Training – Major, Minor, Diminished, Sevenths",
    searchTitle: "Chord Quality Ear Training",
    description: "Hear a chord and name its quality: major, minor, diminished, augmented and the common seventh chords. Broken mode plays notes one by one.",
    trains: "Recognizing chord colors by ear, so you can follow harmony when you listen, comp and transcribe.",
    example: "Begin with major and minor only, in broken mode. Add diminished and augmented, then major 7 against dominant 7, the pair most people mix up.",
    skills: ["ear", "harmony"],
  },
  {
    slug: "roman-numeral-practice",
    file: "roman-numeral-decoder",
    title: "Roman Numeral Practice – Chords in Any Key",
    searchTitle: "Roman Numeral Chord Practice",
    description: "Turn Roman numerals into chords in any key, or name the numeral for a chord, with triads or sevenths. Free, in your browser.",
    trains: "Reading chord progressions as numbers, so you can transpose songs, follow charts and spot the same progression in any key.",
    example: "Start in C and G with triads only. Once I, IV, V and vi come instantly, add sevenths and keys with more sharps and flats.",
    skills: ["harmony", "reading"],
  },
  {
    slug: "scale-and-mode-ear-training",
    file: "scale-ear",
    title: "Scale and Mode Ear Training – Hear Major, Minor, Modes",
    searchTitle: "Scale and Mode Ear Training",
    description: "Hear a scale from a random root and name it: major, minor, the modes, pentatonics and the blues scale, with an optional drone.",
    trains: "Hearing the character of each scale and mode, which helps when improvising, composing and recognizing tonality in songs.",
    example: "Pick Ionian, Dorian and Mixolydian, turn on the root drone and listen for the one note that changes the color of each.",
    skills: ["ear", "harmony"],
  },
  {
    slug: "pitch-matching-practice",
    file: "pitch-match",
    title: "Pitch Matching Practice – Sing or Play It Back",
    searchTitle: "Pitch Matching Practice",
    description: "Hear a note, then sing or play it back. Your microphone shows how close you got, in cents. Free and private: audio never leaves your device.",
    trains: "Matching a pitch you hear with your voice or instrument, the core of singing in tune and playing by ear.",
    example: "Choose a comfortable range, press Next note, listen, and sing it back on 'ah'. Within 20 cents counts as a match.",
    skills: ["pitch", "ear", "intonation"],
  },
  {
    slug: "vibrato-and-vocal-range-test",
    file: "vibrato-range-coach",
    title: "Vibrato Trainer and Vocal Range Test for Singers",
    searchTitle: "Vibrato Trainer and Vocal Range Test",
    description: "Sing into your microphone to see your pitch as a line, measure vibrato speed and width on every held note, and find your lowest and highest notes.",
    trains: "An even, relaxed vibrato (or a clean straight tone) and a clear picture of your range, from your own voice rather than a guess.",
    example: "Sing five long notes on 'ah' up a scale. If the vibrato reads fast, around 8 a second, relax the jaw and try again. Then slide down and up to update your range.",
    skills: ["pitch", "intonation"],
  },
  {
    slug: "online-tuner-long-tones",
    file: "tuner-long-tones",
    title: "Online Tuner and Long Tone Practice",
    description: "A free online tuner that listens to you play or sing, with a long-tone challenge: hold a note in tune for as long as you can.",
    trains: "Steady pitch and breath control. Holding a note inside the in-tune zone trains the small adjustments that make long tones sound centered.",
    example: "Pick a target note, play it softly and hold it in the green zone. Beat your longest hold, then try the same note louder.",
    skills: ["intonation", "pitch"],
  },
  {
    slug: "tuning-drone-intonation",
    file: "intonation-drone",
    title: "Tuning Drone for Intonation Practice and Long Tones",
    searchTitle: "Tuning Drone for Intonation Practice",
    description: "A steady reference drone, optionally with a fifth, third or octave, for practicing intonation, long tones and scales against a pitch.",
    trains: "Playing in tune by listening, not looking. Against a drone you can hear the slow beating when you're slightly off and adjust until it disappears.",
    example: "Set a drone on D, play a slow D major scale and stop on each note until the beating disappears. Then breathe in time with the long-tone ring.",
    skills: ["intonation", "pitch"],
  },
  {
    slug: "long-tones-intonation-tendencies",
    file: "intonation-long-tones",
    title: "Long Tones Over a Drone: Map Your Intonation",
    searchTitle: "Long Tones Intonation Map",
    description: "Hold long tones over a drone in just or equal temperament. Each note shows how sharp or flat you sit and how steady you are, for C, B♭, E♭ and F instruments.",
    trains: "Knowing your instrument's tendencies. Seeing which notes you play sharp or flat against a pure drone tells you where to adjust before it shows up in a band.",
    example: "Pick B♭ concert and just tuning, start the drone and hold each note of the scale for four seconds. If the third sits 12 cents sharp, lower it until the beats against the drone stop.",
    skills: ["intonation", "pitch"],
  },
  {
    slug: "note-reading-practice",
    file: "note-reader",
    title: "Note Reading Practice – Treble and Bass Clef",
    searchTitle: "Treble and Bass Clef Note Reading",
    description: "A note appears on the staff and you find it on the keyboard. Treble or bass clef, sharps and flats, and MIDI keyboard support.",
    trains: "Reading notes on the staff quickly and connecting them to the keyboard, the base of sight-reading.",
    example: "Start in treble clef without accidentals and watch your average time. When it's steady, switch to bass clef or add sharps and flats.",
    skills: ["reading", "piano"],
  },
  {
    slug: "piano-keyboard-notes",
    file: "keyboard-note-finder",
    title: "Learn the Piano Keyboard Notes – Note Finder Game",
    searchTitle: "Piano Keyboard Note Finder",
    description: "Find named notes on an unlabeled piano keyboard, untimed or as a 60-second sprint. Free and no sign-up.",
    trains: "Knowing every key's name without counting up from C, so reading and theory connect to the keyboard instantly.",
    example: "Practice untimed until you rarely miss, then run a 60-second sprint and try to beat your best score each day.",
    skills: ["piano", "reading"],
  },
  {
    slug: "guitar-fretboard-notes",
    file: "fretboard-finder",
    title: "Learn the Guitar Fretboard Notes – Fretboard Trainer",
    searchTitle: "Guitar Fretboard Note Trainer",
    description: "Name the marked note on the guitar neck, then see every place that note appears. Focus on a range of frets.",
    trains: "Knowing the notes on every string and fret, which makes scales, chord shapes and soloing positions make sense.",
    example: "Limit the trainer to frets 0–5 on all strings. When you can answer quickly, move up to frets 5–9.",
    skills: ["guitar", "reading"],
  },
  {
    slug: "trade-fours-rhythm-call-and-response",
    file: "trade-fours",
    title: "Trade Fours – Rhythm Call and Response Trainer",
    searchTitle: "Trade Fours Rhythm Trainer",
    description: "Trade phrases with a virtual bandmate over a backing band. Echo its rhythm back or answer with your own, and see how each trade lines up with the beat.",
    trains: "Hearing a rhythm and playing it straight back, and keeping your own ideas on the grid while the band keeps going, as in a jam or jazz solo trades.",
    example: "Start with 1-bar echoes at 90 BPM until most trades score 90 or more, then move to 2 bars, then real fours.",
    skills: ["rhythm", "timing", "ear"],
  },
  {
    slug: "chord-voicings-guitar-ukulele-piano",
    file: "chord-voicing-lab",
    title: "Chord Voicing Lab – Shapes for Guitar, Ukulele and Piano",
    searchTitle: "Guitar, Ukulele & Piano Chord Voicings",
    description: "See and hear any chord progression voiced on guitar, ukulele or keyboard, with shapes chosen so your fingers move as little as possible.",
    trains: "Finding playable chord shapes and inversions, and voice leading: moving between chords with small steps instead of jumping around the neck or keyboard.",
    example: "Enter a ii–V–I like Dm7 G7 Cmaj7, compare the smooth shapes with the easiest ones, then play along at 70 BPM.",
    skills: ["harmony", "guitar", "piano"],
  },
  {
    slug: "music-practice-timer",
    file: "practice-timer",
    title: "Music Practice Timer with Goals and Rep Counter",
    searchTitle: "Music Practice Timer and Rep Counter",
    description: "Timed practice blocks with a goal, a rep counter and check-in chimes. Keeps a log of your practice sessions.",
    trains: "Focused, deliberate practice: a clear goal for each block, counted clean repetitions and a record of what you did.",
    example: "Write 'bars 9–12, clean at 90 BPM', set 10 minutes and count each clean repetition with the space bar.",
    skills: ["focus"],
  },
];

export const pageBySlug = (slug: string) => PRACTICE_PAGES.find((page) => page.slug === slug);
export const pageByFile = (file: string) => PRACTICE_PAGES.find((page) => page.file === file);
export const practicePageTitle = (page: PracticePage) => `${page.searchTitle ?? page.title} · ${SITE_NAME}`;

/** Other pages that share a skill, most shared skills first, topped up with the first pages listed. */
export function relatedPages(page: PracticePage, limit = 3): PracticePage[] {
  const others = PRACTICE_PAGES.filter((other) => other.slug !== page.slug);
  const sharing = others
    .map((other) => ({ other, shared: other.skills.filter((s) => page.skills.includes(s)).length }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .map(({ other }) => other);
  return [...sharing, ...others.filter((other) => !sharing.includes(other))].slice(0, limit);
}
