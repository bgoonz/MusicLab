// The whole SDK at once: downloaded tool files (standalone.ts) and the tests. The sandbox starts from lean.ts,
// which loads only the parts a tool names (optional.ts).
// First, before anything loads Tone: no audio context until the first press (tone-stand-in.ts).
import "./tone-stand-in";
import { installLabWith, type Lab, type LabHost } from "./lab";
import type { AllModules } from "./optional";
import * as theory from "./theory";
import * as rareTonal from "./optional-tonal";
import * as songMap from "./optional-song-map";
import * as numerals from "./optional-numerals";
import * as hint from "./optional-hint";
import * as notation from "./notation";
import * as song from "./optional-song";
import * as voicings from "./voicings";
import * as band from "./optional-band";
import * as patterns from "./patterns";
import * as charts from "./charts";
import * as render from "./render";
import * as pdf from "./pdf";
import * as spaced from "./spaced";
import * as randomizer from "./randomizer";
import * as reading from "./reading";
import * as library from "./library";
import * as excerpt from "./excerpt";
import * as pads from "./ui/elements/pads";
import * as keyboard from "./ui/elements/keyboard";
import * as fretboard from "./ui/elements/fretboard";
import * as staff from "./ui/elements/staff";
import * as score from "./ui/elements/score";
import * as tuner from "./ui/elements/tuner";
import * as pitchTrace from "./ui/elements/pitch-trace";
import * as staffInput from "./ui/elements/staff-input";
import * as tab from "./ui/elements/tab";
import * as noteHighway from "./ui/elements/note-highway";
import * as lanes from "./ui/elements/lanes";
import * as sheet from "./ui/elements/sheet";
import * as accuracy from "./ui/elements/accuracy";
import * as shelf from "./ui/elements/shelf";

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
