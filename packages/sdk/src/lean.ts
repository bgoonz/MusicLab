// The sandbox's SDK: `lab` for one tool, with the parts the app asked for loaded first (optional.ts).
// First, before anything loads Tone: no audio context until the first press (tone-stand-in.ts).
import "./sound/tone-stand-in";
import { installLabWith, type LabHost } from "./lab";
import { defineElements, loadParts, type LoadedModules } from "./optional";
import { PART_NAMES, partsAskedFor, type PartName } from "./source";

export { installPanel } from "./ui/panel";

/**
 * How long to wait before each new try for a part that did not download. Safari remembers a missing file that a part
 * itself imports for as long as the page lives: there the app loading the page again is what helps (controller.ts).
 */
const RETRIES_MS = [500, 2000];

const loaded: LoadedModules = {};

/** A part can miss for a moment just after a deploy (scripts/release/assets/carry-sandbox-assets.mjs), or on a poor connection. */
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

/**
 * Load the parts the page's address asks for (all of them unless the app named some: sandboxAddress), before the page
 * says it is ready. Then `install` makes `window.lab` at once, and `loadRest` fetches what a template didn't name.
 */
export async function prepareLab(hash: string) {
  await load(partsAskedFor(hash));
  return {
    install(host: LabHost) {
      const lab = installLabWith(host, loaded);
      return {
        async loadRest() {
          if (PART_NAMES.every((name) => loaded[name])) return;
          await load(PART_NAMES);
          defineElements(lab, loaded);
        },
      };
    },
  };
}
