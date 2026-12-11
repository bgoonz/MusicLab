// Benchmark fixtures for the prompt comparison (Investigation 07, docs/proposals/reduce-ai-token-spend.md).
// Synthetic requests only: no real lesson, customer or community material. Refine and repair start from
// a project template; a repair fixture breaks one call in it (`inject`) so the error is known.
//
// `capabilities` lists what a good answer needs, as template capability ids (lab.x, lab.x.y, lab-*,
// perm:*; see templateCapabilities in packages/generator/src/prompt-variants.ts). They feed the offline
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
    base: "transcribe-helper.html",
    inject: { find: "lab.media", replace: "lab.medai" },
    errors: [
      "TypeError: Cannot read properties of undefined (reading 'state')",
    ],
    capabilities: ["perm:media", "lab.media"],
    prompt: "",
    checks: ["Error gone", "Markers and slow-down unchanged"],
    pilot: false,
  },
];

/** The paid pilot's fixtures (bench-fixtures.test.ts keeps it at 12 with every mode). */
export const PILOT = BENCH_FIXTURES.filter((f) => f.pilot);
