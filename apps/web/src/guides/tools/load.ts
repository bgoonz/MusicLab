import { loadChunk } from "../../app/chunk-recovery";
import type { ToolGuide } from "./types";

/** Each guide's words are a file of their own, loaded only by its page. */
const files = import.meta.glob<{ default: ToolGuide }>("./words/*.ts");
const here = new Map<string, ToolGuide>();

/** The guide's words if they are already here (a visit that lands on it loads them before the first draw). */
export const loadedToolGuide = (file: string) => here.get(file);

export async function loadToolGuide(file: string): Promise<ToolGuide> {
  const known = here.get(file);
  if (known) return known;
  const load = files[`./words/${file}.ts`];
  if (!load) throw new Error(`No guide for ${file}`);
  const guide = await loadChunk(load, (module) => module.default);
  here.set(file, guide);
  return guide;
}
