import * as hint from "../optional/optional-hint";
import * as numerals from "../optional/optional-numerals";
import * as songMap from "../optional/optional-song-map";
import * as tonal from "../optional/optional-tonal";
import { createTheory } from "./theory";

/** lab.theory with everything loaded: index.ts, the tests and the benches. */
export const fullTheory = () =>
  createTheory({ ...tonal, ...songMap, ...numerals, ...hint });
