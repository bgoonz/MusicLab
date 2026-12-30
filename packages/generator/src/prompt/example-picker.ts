import { exactManifestBody } from "../checks/html-scan";
import type { TemplateSource } from "./prompt-variants";

/**
 * Per-request examples for the "curated-v1-picked" prompt (10 December 2026; Bryan: "the best
 * compromise between quality, speed and cost"). The 13 curated examples stay the cached core,
 * byte-identical to "curated-v1", so they share its cache. For a new tool, up to two more templates
 * that match the request's words go in a second block after the core: billed in full once
 * (about 7k tokens each), then cached for 5 minutes for the build's own corrections.
 *
 * Matching is plain word overlap with each template's file name and manifest (title, description,
 * instructions): no AI call, the same answer every time, and it follows new templates by itself.
 * A request that matches nothing well gets no extras and costs exactly what "curated-v1" does.
 */

export const MAX_PICKED = 2;
/** A template is added only when its file name or title shares rare enough words with the request. */
export const MIN_STRONG_SCORE = 4;
/** Never add more than this much example text (UTF-16 units), whatever the templates' sizes. */
export const MAX_PICKED_CHARS = 60_000;

const STOP = new Set(
  `the and for with that this from into your you me my mine our then than when what which who how can
  want would like let lets make build tool app page some any all each every one two its it's are was were
  have has had not but also just only more less very much many over under about after before while them
  they their there here using use used get got give show shows showing tell keep let's want please
  practice practise practising practicing exercise exercises help helps should could will may might`
    .split(/\s+/)
    .filter(Boolean),
);

/** Lower-case content words, with a light plural/-ing trim so "chords" meets "chord". */
export function words(text: string): Set<string> {
  const out = new Set<string>();
  for (const raw of text.toLowerCase().match(/[a-z][a-z0-9]+/g) ?? []) {
    if (raw.length < 3 || STOP.has(raw)) continue;
    let w = raw;
    if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
    else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss"))
      w = w.slice(0, -1);
    out.add(w);
  }
  return out;
}

export interface TemplateManifest {
  title?: string;
  description?: string;
  instructions?: string;
}

/** A template's manifest fields, or nothing when it can't be read. */
export function manifestOf(source: string): TemplateManifest {
  const body = exactManifestBody(source);
  if (body === null) return {};
  try {
    return JSON.parse(body) as TemplateManifest;
  } catch {
    return {};
  }
}

const profiles = new WeakMap<
  TemplateSource,
  { strong: Set<string>; weak: Set<string> }
>();

function profile(t: TemplateSource) {
  let p = profiles.get(t);
  if (!p) {
    const m = manifestOf(t.source);
    const strong = words(`${t.file.replace(/\.html$/, "")} ${m.title ?? ""}`);
    const weak = words(`${m.description ?? ""} ${m.instructions ?? ""}`);
    p = { strong, weak };
    profiles.set(t, p);
  }
  return p;
}

/**
 * How rare each word is across the templates (log inverse document frequency), so "note" or "play",
 * which most templates mention, count for little and "polyrhythm" or "tuner" count for a lot.
 */
const rarity = new WeakMap<readonly TemplateSource[], Map<string, number>>();

function rarityOf(templates: readonly TemplateSource[]): Map<string, number> {
  let r = rarity.get(templates);
  if (!r) {
    const df = new Map<string, number>();
    for (const t of templates) {
      const { strong, weak } = profile(t);
      for (const w of new Set([...strong, ...weak]))
        df.set(w, (df.get(w) ?? 0) + 1);
    }
    r = new Map(
      [...df].map(([w, n]) => [w, Math.log(templates.length / n)] as const),
    );
    rarity.set(templates, r);
  }
  return r;
}

/**
 * Words the request shares with the template, weighted by rarity: double in the file name or title.
 * Only title and file-name matches count towards picking; the description and instructions add to
 * a template's score but never qualify it alone.
 */
export function pickScore(
  request: Set<string>,
  t: TemplateSource,
  templates: readonly TemplateSource[],
): { score: number; strong: number } {
  const { strong, weak } = profile(t);
  const r = rarityOf(templates);
  let score = 0;
  let strongScore = 0;
  for (const w of request) {
    const weight = r.get(w) ?? 0;
    if (strong.has(w)) {
      score += 2 * weight;
      strongScore += 2 * weight;
    } else if (weak.has(w)) score += weight;
  }
  return { score, strong: strongScore };
}

/**
 * Up to MAX_PICKED templates outside `core` that best match `text`, best first (ties by file name).
 * Empty when no title matches well enough (MIN_STRONG_SCORE).
 */
export function pickExamples(
  text: string,
  templates: readonly TemplateSource[],
  core: readonly string[],
): TemplateSource[] {
  const request = words(text);
  if (!request.size) return [];
  const ranked = templates
    .filter((t) => !core.includes(t.file))
    .map((t) => ({ t, ...pickScore(request, t, templates) }))
    .filter((r) => r.strong >= MIN_STRONG_SCORE)
    .sort((a, b) => b.score - a.score || a.t.file.localeCompare(b.t.file));
  const picked: TemplateSource[] = [];
  let chars = 0;
  for (const { t } of ranked) {
    if (picked.length >= MAX_PICKED) break;
    if (chars + t.source.length > MAX_PICKED_CHARS) continue;
    picked.push(t);
    chars += t.source.length;
  }
  return picked;
}
