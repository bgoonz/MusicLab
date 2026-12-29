// The sandbox's SDK: `lab` for one tool, with the parts its source names loaded first (optional.ts).
// First, before anything loads Tone: no audio context until the first press (tone-stand-in.ts).
import "./tone-stand-in";
import { installLabWith, type Lab, type LabHost } from "./lab";
import { defineElements, loadParts, type LoadedModules } from "./optional";
import { PART_NAMES, hintedParts, partsNamedIn, type PartName } from "./source";

export { installPanel } from "./ui/panel";

/** How long to wait before each new try for a part that didn't download. */
const RETRIES_MS = [500, 2000];

const loaded: LoadedModules = {};

/** A part can miss for a moment just after a deploy (scripts/carry-sandbox-assets.mjs), or on a poor connection. */
async function load(names: Iterable<PartName>) {
  const wanted = [...names];
  for (const wait of RETRIES_MS) {
    try {
      return await loadParts(wanted, loaded);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return loadParts(wanted, loaded);
}

/** The parts the app named in this page's address (withPartsHint): before the page says it is ready. */
export const hintedPartsLoaded = (hash: string) => load(hintedParts(hash));

/** Load what `source` names. Then `install` makes `window.lab` at once, and `loadRest` fetches the others. */
export async function prepareLab(source: string, hasExcerpt = false) {
  const named = partsNamedIn(source);
  if (hasExcerpt) named.add("excerpt");
  await load(named);
  let lab: Lab;
  return {
    install: (host: LabHost) => (lab = installLabWith(host, loaded)),
    async loadRest() {
      await load(PART_NAMES);
      defineElements(lab, loaded);
    },
  };
}
