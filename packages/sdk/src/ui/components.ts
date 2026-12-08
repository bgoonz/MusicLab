import { playButton } from "./elements/play-button";
import { tempo } from "./elements/tempo";
import { slider } from "./elements/slider";
import { beats } from "./elements/beats";
import { pads } from "./elements/pads";
import { keyboard } from "./elements/keyboard";
import { fretboard } from "./elements/fretboard";
import { tuner } from "./elements/tuner";
import { staff } from "./elements/staff";
import { score } from "./elements/score";
import { pitchTrace } from "./elements/pitch-trace";
import { staffInput } from "./elements/staff-input";
import { tab } from "./elements/tab";
import { noteHighway } from "./elements/note-highway";
import { lanes } from "./elements/lanes";
import { sheet } from "./elements/sheet";
import { accuracy } from "./elements/accuracy";
import { shelf } from "./elements/shelf";
import type { Deps } from "./elements/shared";

export type { Mark } from "./elements/shared";

/** Define the lab-* custom elements (once per page), each with the SDK services it uses. */
export function defineComponents(deps: Deps) {
  const definitions: [string, CustomElementConstructor][] = [
    ["lab-play-button", playButton(deps)],
    ["lab-tempo", tempo(deps)],
    ["lab-slider", slider()],
    ["lab-beats", beats(deps)],
    ["lab-pads", pads()],
    ["lab-keyboard", keyboard(deps)],
    ["lab-fretboard", fretboard(deps)],
    ["lab-staff", staff(deps)],
    ["lab-score", score(deps)],
    ["lab-tuner", tuner(deps)],
    ["lab-pitch-trace", pitchTrace(deps)],
    ["lab-staff-input", staffInput(deps)],
    ["lab-tab", tab()],
    ["lab-note-highway", noteHighway(deps)],
    ["lab-lanes", lanes(deps)],
    ["lab-sheet", sheet(deps)],
    ["lab-accuracy", accuracy()],
    ["lab-shelf", shelf(deps)],
  ];
  for (const [name, constructor] of definitions) {
    if (!customElements.get(name)) customElements.define(name, constructor);
  }
}
