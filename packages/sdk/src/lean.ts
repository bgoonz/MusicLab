// The sandbox's SDK: `lab` for one tool, with the parts its source names loaded first (optional.ts).
// First, before anything loads Tone: no audio context until the first press (tone-stand-in.ts).
import "./tone-stand-in";
import { installLabWith, type Lab, type LabHost } from "./lab";
import {
  defineElements,
  loadParts,
  type LoadedModules,
} from "./optional";
import { PART_NAMES, partsNamedIn } from "./source";

export { installPanel } from "./ui/panel";

/** Load what `source` names. Then `install` makes `window.lab` at once, and `loadRest` fetches the others. */
export async function prepareLab(source: string, hasExcerpt = false) {
  const loaded: LoadedModules = {};
  const named = partsNamedIn(source);
  if (hasExcerpt) named.add("excerpt");
  await loadParts(named, loaded);
  let lab: Lab;
  return {
    install: (host: LabHost) => (lab = installLabWith(host, loaded)),
    async loadRest() {
      await loadParts(PART_NAMES, loaded);
      defineElements(lab, loaded);
    },
  };
}
