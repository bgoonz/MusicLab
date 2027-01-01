// Benchmark fixtures for the prompt comparison (Investigation 07, docs/proposals/reduce-ai-token-spend.md).
// Synthetic requests only: no real lesson, customer or community material. Refine and repair start from
// a project template; a repair fixture breaks one call in it (`inject`) so the error is known.
//
// `capabilities` lists what a good answer needs, as template capability ids (lab.x, lab.x.y, lab-*,
// perm:*; see templateCapabilities in packages/generator/src/prompt/prompt-variants.ts). They feed the offline
// selection-coverage score and say which strata a fixture belongs to; they are not the acceptance test.
// `checks` is what a reviewer (or a browser probe from Investigation 03) verifies on the delivered tool.
//
// `pilot` fixtures form the 12-fixture paid pilot (7 create, 3 refine, 2 repair); the other 6 are held
// out: don't tune arm B or a selection rule on them.

export type FixtureMode = "create" | "refine" | "repair";

export interface BenchFixture {
  id: string;
  mode: FixtureMode;
  /** Investigation 07's fixture families. */
  family:
    | "basic"
    | "combination"
    | "media"
    | "lesson"
    | "small-edit"
    | "repair"
    | "rare"
    | "negative";
  capabilities: string[];
  prompt: string;
  lesson?: string;
  /** refine/repair: the template file the request starts from. */
  base?: string;
  /** repair: one exact replacement that breaks the base, and the error the sandbox would report. */
  inject?: { find: string; replace: string };
  errors?: string[];
  checks: string[];
  pilot: boolean;
  /**
   * "novel": the 11 December set (docs/plans/ai-and-money/ai-build-cost-and-speed.md; Bryan: "novel requests that drift
   * away from the templates a bit, but are genuine music practice tools that someone would use"), drawn
   * from practice apps and teaching methods (`source`) and kept within what the SDK can do.
   */
  set?: "novel";
  /** Where the idea comes from (the 11 December research). */
  source?: string;
}

export const BENCH_FIXTURES: BenchFixture[] = [
  // Create
  {
    id: "c-silent-bars",
    mode: "create",
    family: "basic",
    capabilities: ["lab.clock", "lab.score", "lab.save"],
    prompt:
      "Tap along with a metronome that goes silent for two bars, then tell me whether I drifted early or late.",
    checks: [
      "Plays from the first press at a slow default tempo",
      "Exactly two silent bars, then the click returns",
      "Scripted early taps are reported as early, late as late",
    ],
    pilot: true,
  },
  {
    id: "c-sightread-midi",
    mode: "create",
    family: "combination",
    capabilities: ["perm:midi", "lab.midi", "lab-score", "lab.clock"],
    prompt:
      "Show me short random phrases on a staff to sight-read on my MIDI keyboard, and mark the notes I get wrong.",
    checks: [
      "Asks for MIDI only after a press",
      "Correct notes pass, wrong notes are marked on the staff",
      "Works without a MIDI device (on-screen keyboard or clear message)",
    ],
    pilot: true,
  },
  {
    id: "c-loop-file",
    mode: "create",
    family: "media",
    capabilities: ["perm:media", "lab.media"],
    prompt:
      "Let me open a recording from my computer, loop the guitar solo between two markers and slow it to 70%.",
    checks: [
      "Uses lab.media, no file input or <audio> of its own",
      "Loop stays between the two markers",
      "Markers persist with the recording",
    ],
    pilot: true,
  },
  {
    id: "c-drone-long-tones",
    mode: "create",
    family: "combination",
    capabilities: [
      "perm:microphone",
      "lab.mic",
      "lab.tuning",
      "lab-tuner",
      "lab.analysis",
    ],
    prompt:
      "A drone in D so I can practise long tones on violin, with a tuner and a steadiness score for each note.",
    checks: [
      "Drone starts on a press and stops cleanly",
      "Tuner shows whole cents",
      "Steadiness comes from lab.analysis, not a home-made measure",
    ],
    pilot: true,
  },
  {
    id: "c-groove-midi-export",
    mode: "create",
    family: "combination",
    capabilities: ["perm:export", "lab.export", "lab.notation", "lab.clock"],
    prompt:
      "A drum groove builder on a 16-step grid where I can save my groove as a MIDI file.",
    checks: [
      "Grid plays in time from the audio clock",
      "Save asks first and only after a click",
      "The MIDI file holds the programmed groove",
    ],
    pilot: true,
  },
  {
    id: "c-lesson-251",
    mode: "create",
    family: "lesson",
    capabilities: ["lab.band", "lab.charts", "lab.clock"],
    prompt: "Make me something to practise what we did today.",
    lesson:
      "Worked on ii-V-I in B flat. Comping with shell voicings, swing feel, about 100 bpm. Next week try it in E flat too. Keep the left hand light.",
    checks: [
      "Backing in B flat with an option for E flat",
      "Swing feel, default near 100 bpm or slower",
      "Uses lab.band with a chart, not home-made block chords",
    ],
    pilot: true,
  },
  {
    id: "c-sing-record",
    mode: "create",
    family: "combination",
    capabilities: [
      "perm:microphone",
      "perm:record",
      "lab.mic",
      "lab.takes",
      "lab-pitch-trace",
    ],
    prompt:
      "Play a short melody, let me sing it back, and record my take so I can compare it with the original.",
    checks: [
      "Recording starts only from a press",
      "Take plays back lined up with the reference",
      "Pitch trace follows the voice",
    ],
    pilot: false,
  },
  {
    id: "c-randomizer",
    mode: "create",
    family: "rare",
    capabilities: ["lab.randomizer", "lab.save"],
    prompt:
      "Pick at random what I practise next from my list of scales and keys, with a five-minute timer for each.",
    checks: [
      "List is editable and remembered",
      "No repeat until the list is used up (or says otherwise)",
    ],
    // In the pilot because arm B carries no lab.randomizer example: it shows what the cut costs.
    pilot: true,
  },
  {
    id: "c-staff-paper-pdf",
    mode: "create",
    family: "rare",
    capabilities: ["perm:export", "lab.pdf", "lab.export"],
    prompt:
      "Printable blank staff paper: I choose how many staves per page and save it as a PDF.",
    checks: ["Save asks first, after a click", "PDF has the chosen staves"],
    pilot: false,
  },
  {
    id: "c-sing-with-click",
    mode: "create",
    family: "negative",
    capabilities: ["perm:microphone", "lab.mic", "lab.clock"],
    prompt:
      "A pitch-matching exercise for singers: play a note and I sing it. Keep a quiet click going so I stay in time.",
    checks: [
      "Main task is pitch matching, not a metronome",
      "Click is scheduled on the audio clock",
    ],
    pilot: false,
  },
  // Refine
  {
    id: "r-interval-range",
    mode: "refine",
    family: "small-edit",
    base: "interval-ear.html",
    capabilities: ["lab.tally", "lab.save"],
    prompt: "Keep the intervals within one octave and add the tritone.",
    checks: [
      "Only the interval set changes",
      "Scores, saved settings and the manifest id survive",
    ],
    pilot: true,
  },
  {
    id: "r-gap-defaults",
    mode: "refine",
    family: "small-edit",
    base: "gap-click-ramp.html",
    capabilities: ["lab.clock", "lab.save"],
    prompt:
      "Start at 70 BPM and add a setting for how many bars stay silent (1 to 4).",
    checks: [
      "Default 70 BPM",
      "New setting saved and applied",
      "Mic input and scoring unchanged",
    ],
    pilot: true,
  },
  {
    id: "r-video-back5",
    mode: "refine",
    family: "small-edit",
    base: "video-loop-practice.html",
    capabilities: ["perm:video", "lab.video"],
    prompt: "Add a button that jumps back five seconds.",
    checks: ["Uses lab.video seek, no iframe", "Markers and loop unchanged"],
    pilot: true,
  },
  {
    id: "r-looper-countin",
    mode: "refine",
    family: "small-edit",
    base: "looper.html",
    capabilities: ["perm:record", "lab.looper"],
    prompt: "Add a two-bar count-in option before the first recording.",
    checks: ["Count-in passed to lab.looper.record", "Overdub still works"],
    pilot: false,
  },
  // Repair
  {
    id: "p-offbeat-save",
    mode: "repair",
    family: "repair",
    // The Timing Trainer (Offbeat Click Ladder is its Offbeats since 11 December 2026).
    base: "gap-click-ramp.html",
    inject: { find: "lab.save(", replace: "lab.saev(" },
    errors: ["TypeError: lab.saev is not a function"],
    capabilities: ["lab.clock", "lab.save"],
    prompt: "An offbeat click ladder.",
    checks: [
      "Error gone",
      "Everything else byte-for-byte the same in behaviour",
    ],
    pilot: true,
  },
  {
    id: "p-chord-load",
    mode: "repair",
    family: "repair",
    // The Ear Trainer (Chord Quality Ear Trainer is its Chords since 11 December 2026).
    base: "interval-ear.html",
    inject: { find: "lab.load(", replace: "lab.lod(" },
    errors: ["TypeError: lab.lod is not a function"],
    capabilities: ["lab.load", "lab.tally"],
    prompt: "",
    checks: ["Error gone", "Saved progress still loads"],
    pilot: true,
  },
  {
    id: "p-spaced-random",
    mode: "repair",
    family: "repair",
    base: "spaced-repetition-quiz.html",
    inject: { find: "lab.random", replace: "lab.rnadom" },
    errors: [
      "TypeError: Cannot read properties of undefined (reading 'shuffle')",
    ],
    capabilities: ["lab.spaced", "lab.random"],
    prompt: "A quiz that remembers what I get wrong.",
    checks: ["Error gone", "Spaced repetition schedule unchanged"],
    pilot: false,
  },
  {
    id: "p-transcribe-media",
    mode: "repair",
    family: "repair",
    // Loop a Passage's My recording (Transcribe by Ear until 12 December 2026): its first lab.media.
    base: "video-loop-practice.html",
    inject: { find: "lab.media", replace: "lab.medai" },
    errors: [
      "TypeError: Cannot read properties of undefined (reading 'state')",
    ],
    capabilities: ["perm:media", "lab.media"],
    prompt: "",
    checks: ["Error gone", "Markers and slow-down unchanged"],
    pilot: false,
  },
  // Novel requests (11 December): genuine practice tools a little away from every template.
  {
    id: "n-behind-the-beat",
    mode: "create",
    family: "basic",
    set: "novel",
    source:
      "Drummer ITP and RhythmForge (App Store): hits plotted early or late against the click; playing deliberately behind the beat is a standard groove exercise",
    capabilities: ["lab.clock", "lab.score", "lab.mic"],
    prompt:
      "Help me practise playing slightly behind the beat for a laid-back feel. A click at 80 BPM, I clap or tap along, and it shows how many milliseconds ahead or behind I am on average and how steady that is. Let me set a target, like 20 ms behind.",
    checks: [
      "Average offset in ms with a sign (ahead or behind) and a spread",
      "A target offset I can set, and how close I am to it",
      "Taps or claps timed with lab.clock.inputTime, not Date.now",
    ],
    pilot: false,
  },
  {
    id: "n-rudiments",
    mode: "create",
    family: "combination",
    set: "novel",
    source:
      "Drummer ITP (rudiment trainer) and StickPulse (rudiment mode, early/late per stroke)",
    capabilities: ["lab.clock", "lab.patterns", "lab.score"],
    prompt:
      "A snare rudiment trainer. Show paradiddles, double strokes and flam taps as R and L sticking over a click, I play them with F (left hand) and J (right hand) on my computer keyboard, and it tells me how even my strokes are and which hand rushes.",
    checks: [
      "Sticking shown per note, R and L",
      "F and J keys mapped to left and right, timed on the audio clock",
      "Evenness and early/late per hand",
    ],
    pilot: false,
  },
  {
    id: "n-melodic-dictation",
    mode: "create",
    family: "combination",
    set: "novel",
    source:
      "Melody Dictation, EarMaster and MelodyTrainer (App Store): hear a short melody, write it down, see the mistakes",
    capabilities: ["lab.randomizer", "lab-staff-input", "lab.notation"],
    prompt:
      "Melodic dictation: play a short four-bar melody in C major, I write what I hear on the staff, then it marks which notes I got right and lets me replay one bar at a time. Start with stepwise melodies and add leaps later.",
    checks: [
      "A new melody each round, stepwise at first",
      "Notes written on a staff (lab-staff-input) and marked right or wrong",
      "Replay of a single bar",
    ],
    pilot: false,
  },
  {
    id: "n-dynamics",
    mode: "create",
    family: "basic",
    set: "novel",
    source:
      "Practice-routine guides (technique work); dynamic control is a standard technique exercise with no template yet",
    capabilities: ["perm:microphone", "lab.mic"],
    prompt:
      "Practise dynamics. Ask me to play a phrase pianissimo, then mezzo-forte, then fortissimo, listen through the microphone and show whether each one was clearly quieter or louder than the last, with a level meter and a score for holding each level steady.",
    checks: [
      "Three levels in order with a live meter (lab.mic level)",
      "Says whether each level was clearly different from the last",
      "Steadiness score per level",
    ],
    pilot: false,
  },
  {
    id: "n-strumming",
    mode: "create",
    family: "combination",
    set: "novel",
    source:
      "Strumming-pattern practice (guitar method books); timing feedback as in RhythmForge",
    capabilities: ["lab.patterns", "lab.clock", "lab.mic", "lab.score"],
    prompt:
      "Guitar strumming pattern trainer: show a one-bar pattern of down and up strums with accents and rests over a click, play it on a guitar sound so I can hear it, then listen to my strums through the mic and say whether I'm early or late. Start simple and unlock harder patterns.",
    checks: [
      "Down/up arrows on an eighth or sixteenth grid with accents and rests",
      "Hear it first, then play along with mic onsets scored early/late",
      "Harder patterns after the easy ones are clean",
    ],
    pilot: false,
  },
  {
    id: "n-interleaved",
    mode: "create",
    family: "basic",
    set: "novel",
    source:
      "Carter and Grahn 2016 (PMC4989027): interleaved practice schedules gave better retention than blocked ones",
    capabilities: ["lab.clock", "lab.memory"],
    prompt:
      "A practice session planner for three things I'm working on, like a scale, a hard passage and sight-reading. Instead of one long block each, shuffle them into short interleaved blocks, ring a soft bell between blocks, and keep a log of minutes per item for the week.",
    checks: [
      "Items named by me, shuffled into short alternating blocks",
      "A soft sound between blocks, from a press-started session",
      "Minutes per item kept for the week (lab.memory or lab.save)",
    ],
    pilot: false,
  },
  {
    id: "n-bass-by-ear",
    mode: "create",
    family: "combination",
    set: "novel",
    source:
      "Skoove ear-training guide: work out a song's bass line by ear, since bass lines move in clear intervals",
    capabilities: ["lab.band", "lab.parts", "lab.mic"],
    prompt:
      "Play a two-chord vamp with a band and a simple bass line, then mute the bass and have me sing or play the bass line back. Listen and show which notes I matched.",
    checks: [
      "Band plays the vamp with an audible bass line first",
      "Bass muted on the second pass",
      "Mic pitch compared with the bass notes, matched notes shown",
    ],
    pilot: false,
  },
  {
    id: "n-chord-tone-targets",
    mode: "create",
    family: "combination",
    set: "novel",
    source:
      "Jazz improvisation teaching: target chord tones (3rds and 7ths) on the downbeat of each change",
    capabilities: ["lab.band", "lab.charts", "lab.theory", "lab.mic"],
    prompt:
      "Improvisation drill over a ii–V–I backing: before each chord it shows a target, the 3rd or the 7th of the next chord, I play over the backing, and it listens to check whether I land on that note on beat 1.",
    checks: [
      "A ii–V–I backing from lab.band",
      "The target shown ahead of each chord change",
      "Pitch on beat 1 checked against the target",
    ],
    pilot: false,
  },
  {
    id: "n-odd-meter",
    mode: "create",
    family: "basic",
    set: "novel",
    source:
      "Odd-meter counting in rhythm pedagogy: 7/8 as 2+2+3, 3+2+2; 5/8 as 3+2",
    capabilities: ["lab.clock", "lab.patterns", "lab.score"],
    prompt:
      "Odd-meter counting: 7/8 and 5/8 with the groupings shown (2+2+3, 3+2+2, 3+2) and accented clicks on each group, then it hides the accents and I tap the group starts. Switch groupings every few bars.",
    checks: [
      "Groupings shown and accented",
      "Accents hidden in the test phase, taps on group starts scored",
      "Grouping changes every few bars",
    ],
    pilot: false,
  },
  {
    id: "n-vibrato",
    mode: "create",
    family: "media",
    set: "novel",
    source:
      "String and vocal pedagogy: vibrato rate (about 5-6 per second) and width are trained separately",
    capabilities: ["lab.mic", "lab.analysis", "lab-pitch-trace"],
    prompt:
      "Vibrato trainer for violin or voice: I hold a note while it shows my vibrato speed and width live against a target band, about 5 to 6 waves a second and a quarter tone wide, and keeps my best steady stretch.",
    checks: [
      "Live rate and width (lab.analysis.vibrato or the trace)",
      "A target band shown",
      "Best steady stretch saved",
    ],
    pilot: false,
  },
  {
    id: "n-transpose-midi",
    mode: "create",
    family: "combination",
    set: "novel",
    source:
      "Transposition practice for keyboardists and wind players; MIDI input as in Melody Dictation",
    capabilities: ["perm:midi", "lab.midi", "lab.notation", "lab.theory"],
    prompt:
      "Transpose at sight: show a short melody on the staff in C, name a new key, and I play it in that key on my MIDI keyboard. Check each note as I play and show the right one when I miss.",
    checks: [
      "Melody on a staff and a target key",
      "MIDI notes checked against the transposed melody",
      "The right note shown after a miss",
    ],
    pilot: false,
  },
  {
    id: "n-worksheet-pdf",
    mode: "create",
    family: "rare",
    set: "novel",
    source:
      "Theory teachers' printable worksheets (interval naming with an answer key)",
    capabilities: ["perm:export", "lab.pdf", "lab.notation", "lab.random"],
    prompt:
      "Make me a printable worksheet of 12 random intervals on the treble staff to name, with an answer key on a second page.",
    checks: [
      "lab.pdf from a button, export permission",
      "12 intervals drawn on staves",
      "An answer key page",
    ],
    pilot: false,
  },
  {
    id: "n-vague-timing",
    mode: "create",
    family: "negative",
    set: "novel",
    source: "A vague request, as people often type",
    capabilities: ["lab.clock"],
    prompt: "something to help my timing",
    checks: [
      "A sensible timing exercise that works from the first press",
      "Starts slow and guided",
    ],
    pilot: false,
  },
];

/** The paid pilot's fixtures (bench-fixtures.test.ts keeps it at 12 with every mode). */
export const PILOT = BENCH_FIXTURES.filter((f) => f.pilot);

/**
 * The 11 December runs (docs/plans/ai-and-money/ai-build-cost-and-speed.md): the novel new-tool requests and every
 * change and fix fixture. Sonnet 5.5 only, under Bryan's $20 for all three steps.
 */
export const NOVEL = BENCH_FIXTURES.filter((f) => f.set === "novel");
export const CHANGES = BENCH_FIXTURES.filter((f) => f.mode !== "create");
