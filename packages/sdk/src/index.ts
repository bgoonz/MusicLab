// The whole SDK at once: downloaded tool files (standalone.ts) and the tests. The sandbox starts from lean.ts,
// which loads only the parts a tool names (optional.ts).
// First, before anything loads Tone: no audio context until the first press (tone-stand-in.ts).
import "./sound/tone-stand-in";
import { installLabWith, type Lab, type LabHost } from "./lab";
import type { AllModules } from "./optional";
import * as theory from "./theory/theory";
import * as rareTonal from "./optional/optional-tonal";
import * as songMap from "./optional/optional-song-map";
import * as numerals from "./optional/optional-numerals";
import * as hint from "./optional/optional-hint";
import * as notation from "./score/notation";
import * as song from "./optional/optional-song";
import * as voicings from "./chords/voicings";
import * as band from "./optional/optional-band";
import * as patterns from "./music/patterns";
import * as charts from "./chords/charts";
import * as render from "./sound/render";
import * as pdf from "./score/pdf";
import * as spaced from "./saving/spaced";
import * as randomizer from "./theory/randomizer";
import * as reading from "./reading";
import * as library from "./score/library";
import * as excerpt from "./score/excerpt";
import * as pads from "./ui/elements/instruments/pads";
import * as keyboard from "./ui/elements/instruments/keyboard";
import * as fretboard from "./ui/elements/instruments/fretboard";
import * as staff from "./ui/elements/notation/staff";
import * as score from "./ui/elements/notation/score";
import * as tuner from "./ui/elements/instruments/tuner";
import * as pitchTrace from "./ui/elements/playing/pitch-trace";
import * as staffInput from "./ui/elements/notation/staff-input";
import * as tab from "./ui/elements/notation/tab";
import * as noteHighway from "./ui/elements/playing/note-highway";
import * as lanes from "./ui/elements/playing/lanes";
import * as sheet from "./ui/elements/notation/sheet";
import * as accuracy from "./ui/elements/playing/accuracy";
import * as shelf from "./ui/elements/controls/shelf";

export * from "./lab";

const ALL: AllModules = {
  theory,
  "rare-tonal": rareTonal,
  "song-map": songMap,
  numerals,
  hint,
  notation,
  song,
  voicings,
  band,
  patterns,
  charts,
  render,
  pdf,
  spaced,
  randomizer,
  reading,
  library,
  excerpt,
  "lab-pads": pads,
  "lab-keyboard": keyboard,
  "lab-fretboard": fretboard,
  "lab-staff": staff,
  "lab-score": score,
  "lab-tuner": tuner,
  "lab-pitch-trace": pitchTrace,
  "lab-staff-input": staffInput,
  "lab-tab": tab,
  "lab-note-highway": noteHighway,
  "lab-lanes": lanes,
  "lab-sheet": sheet,
  "lab-accuracy": accuracy,
  "lab-shelf": shelf,
};

/** Create `window.lab` with every part. Call once, before tool code runs. */
export const installLab = (host: LabHost): Lab => installLabWith(host, ALL);
