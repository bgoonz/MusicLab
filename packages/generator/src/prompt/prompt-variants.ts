/**
 * Which template examples the builder's system prompt carries (Investigation 07,
 * docs/archive/07-token-spend.md). The examples are about 87% of the prompt, so the first
 * experiment keeps the SDK reference, the template guide and the instructions whole and changes only
 * this list.
 *
 * "lean-v1" (lean-prompt.ts) is the default since 11 December 2026: Bryan's call after run 1 of
 * docs/plans/ai-and-money/ai-build-cost-and-speed.md (equal validity and first runs, about 67% cheaper with a cold
 * cache, blind rating 5 wins, 6 losses, 7 the same, which he took as a tie). To roll back, set it to
 * "curated-v1-picked" and deploy the Worker (hosted builds) and the app (own-key builds).
 * "curated-v1-picked" (curated-v1 plus up to two templates matched to a new tool's request, after the
 * cached core; example-picker.ts) was the default from the evening of 10 December 2026. Before that,
 * "curated-v1" was the default for every host from 10 December 2026 (Bryan's decision after the
 * pilot: in 24 blind pairs on Sonnet 5.5 and Haiku 5.5 it was no worse, at about half the cost;
 * docs/proposals/reduce-ai-token-spend.md#pilot-results-10-december). "full" (every listed template)
 * stays available: to roll back, set DEFAULT_PROMPT_VARIANT to "curated-v1" (no picks) or "full" and deploy the Worker (hosted
 * builds) and the app (own-key builds).
 */

export const PROMPT_VARIANTS = [
  "full",
  "curated-v1",
  // curated-v1's cached core, plus up to two templates matched to a new tool's request in a block
  // after it (example-picker.ts).
  "curated-v1-picked",
  // Step 2 of docs/plans/ai-and-money/ai-build-cost-and-speed.md (11 December, the default since run 1): the reference's
  // core and the instructions cached, then only the sections and two or three examples a request
  // needs (lean-prompt.ts). About 80,000 tokens instead of 285,000.
  "lean-v1",
  // lean-v1 with only the conventions of templates/README.md, and no cache write for the request's own block
  // (docs/proposals/ai-and-money/ai-call-savings.md): about 10% cheaper by estimate. Not the default yet.
  "lean-v2",
] as const;
export type PromptVariant = (typeof PROMPT_VARIANTS)[number];
export const DEFAULT_PROMPT_VARIANT: PromptVariant = "lean-v1";

/** The variants that send the reference's core and each request's own sections and examples. */
export const isLean = (variant: PromptVariant): boolean =>
  variant === "lean-v1" || variant === "lean-v2";

export function isPromptVariant(value: unknown): value is PromptVariant {
  return (PROMPT_VARIANTS as readonly unknown[]).includes(value);
}

/**
 * Arm B: 13 templates chosen on 10 December 2026 (main `4b759f8c`, 50 templates) so that between
 * them they use every lab namespace, <lab-*> element and permission the templates use, except three
 * that only one template each uses (lab.randomizer, <lab-sheet>, lab.pdf; the reference still
 * documents them). Near-duplicates were left out: one ear quiz, one sight-reading tool, one timing
 * drill. Re-check with `npm run bench -- --dry` after templates change; it prints what the arm misses.
 * The list is fixed so the prefix stays byte-stable; a template hidden at runtime simply drops out,
 * and the prompt version records which examples were actually sent.
 * Changed on 10 December 2026: the template reduction removed functional-ear.html, so
 * interval-ear.html is the ear quiz now. No curated example shows lab.voicings since then.
 * Key Signature Writer was merged into key-signature-reader.html the same day, which shows
 * <lab-staff-input> in its Write mode.
 */
export const CURATED_EXAMPLES_V1: readonly string[] = [
  "chord-play-along.html", // lab.band + lab.charts + patterns: backing tracks
  "gap-click-ramp.html", // audio clock, mic onsets, score, <lab-beats>, <lab-tempo>
  "groove-pads.html", // lab.export after a click, lab.render, notation to MIDI, lab.parts, <lab-pads>
  "interval-ear.html", // ear quiz with tally/accuracy/review
  "intonation-drone.html", // lab.tuning, lab.analysis, <lab-tuner>, drone over mic pitch
  "key-signature-reader.html", // <lab-staff-input>: writing answers on a staff (Write mode)
  "looper.html", // lab.looper (record permission)
  "sight-reading-listen.html", // lab.reading, lab.excerpt, score library, memory/shelf, MIDI + mic
  "sing-back.html", // lab.takes recording, <lab-pitch-trace>, call and response
  "spaced-repetition-quiz.html", // lab.spaced: a quiz that remembers
  "tab-riff-trainer.html", // <lab-tab>, <lab-note-highway>, <lab-fretboard>
  "transcribe-helper.html", // lab.media (a file the musician has), <lab-lanes>
  "video-loop-practice.html", // lab.video, markers, lab.openLink
];

export interface TemplateSource {
  file: string;
  source: string;
}

/**
 * Examples whose template was merged into another one and left the template list (template reduction
 * round 3, 12 December 2026: docs/plans/template-reduction-3.md). Their one-tool version stays in
 * packages/generator/examples/, so the AI builder shows them exactly as before the merge: among the lean
 * prompt's candidates, and in the curated arms when curated. Never in the Library, and no page.
 */
export const RETIRED_EXAMPLES: readonly string[] = [
  "chord-voicing-lab.html",
  "intonation-drone.html",
  "spaced-repetition-quiz.html",
  "transcribe-helper.html",
];

/**
 * What the AI builder may show as examples: every template, a merged one as its one-tool version from
 * `examples` (packages/generator/examples/), plus the retired examples. A template hidden at runtime is
 * not in `templates`, so it drops out; a retired example only goes with its own list.
 */
export function exampleCandidates(
  templates: readonly TemplateSource[],
  examples: readonly TemplateSource[] = [],
): TemplateSource[] {
  const files = new Set(templates.map((t) => t.file));
  return [
    ...templates.map((t) => examples.find((e) => e.file === t.file) ?? t),
    ...examples.filter(
      (e) => RETIRED_EXAMPLES.includes(e.file) && !files.has(e.file),
    ),
  ];
}

/**
 * The examples a variant sends, sorted by file name (the order the prompt uses). A curated example that a
 * merge made several tools long comes from `examples` (packages/generator/examples/), its one-tool version,
 * and so does one whose template was merged away (RETIRED_EXAMPLES).
 */
export function examplesFor(
  templates: readonly TemplateSource[],
  variant: PromptVariant = DEFAULT_PROMPT_VARIANT,
  examples: readonly TemplateSource[] = [],
): TemplateSource[] {
  // A lean core carries no examples; each request's block has its own (lean-prompt.ts).
  if (isLean(variant)) return [];
  const chosen =
    variant === "full"
      ? [...templates]
      : exampleCandidates(templates, examples).filter((t) =>
          CURATED_EXAMPLES_V1.includes(t.file),
        );
  // "curated-v1-picked" shares curated-v1's core; its per-request extras are in buildMessages.
  return chosen.sort((a, b) => a.file.localeCompare(b.file));
}

/** The inside of a `"permissions": [ ... ]` list, or null when there isn't one. */
function permissionList(source: string): string | null {
  const key = source.indexOf('"permissions"');
  if (key < 0) return null;
  let i = key + '"permissions"'.length;
  while (i < source.length && /\s/.test(source[i]!)) i++;
  if (source[i] !== ":") return null;
  i++;
  while (i < source.length && /\s/.test(source[i]!)) i++;
  if (source[i] !== "[") return null;
  const end = source.indexOf("]", i + 1);
  if (end < 0) return null;
  return source.slice(i + 1, end);
}

/**
 * What a template demonstrates, as capability ids: `lab.x` and `lab.x.y` it calls, `lab-*` elements
 * it uses and `perm:*` permissions it declares. Used to label benchmark fixtures and to score how
 * much of what a request needs an arm's examples show.
 */
export function templateCapabilities(source: string): Set<string> {
  const caps = new Set<string>();
  for (const m of source.matchAll(/\blab\.([a-zA-Z]+)(?:\.([a-zA-Z]+))?/g)) {
    caps.add(`lab.${m[1]}`);
    if (m[2]) caps.add(`lab.${m[1]}.${m[2]}`);
  }
  for (const m of source.matchAll(/<(lab-[a-z-]+)/g)) caps.add(m[1]!);
  const permissions = permissionList(source);
  if (permissions)
    for (const m of permissions.matchAll(/"([a-z]+)"/g))
      caps.add(`perm:${m[1]}`);
  return caps;
}

export interface SelectionCoverage {
  required: string[];
  covered: string[];
  missing: string[];
  /** covered / required, 1 when nothing is required. */
  recall: number;
}

/** How many of the capabilities a request needs at least one of the examples demonstrates. */
export function selectionCoverage(
  required: readonly string[],
  examples: readonly TemplateSource[],
): SelectionCoverage {
  const shown = new Set(
    examples.flatMap((t) => [...templateCapabilities(t.source)]),
  );
  const covered = required.filter((c) => shown.has(c));
  const missing = required.filter((c) => !shown.has(c));
  return {
    required: [...required],
    covered,
    missing,
    recall: required.length ? covered.length / required.length : 1,
  };
}

/** Which prompt a call was sent: public inputs only (reference, guide, templates, instructions). */
export interface PromptVersion {
  variant: PromptVariant;
  /** SHA-256 of the whole system text, hex. Changes with any template, reference or wording edit. */
  sha256: string;
  /** JavaScript string length (UTF-16 units) and UTF-8 bytes of the system text. */
  chars: number;
  bytes: number;
  /** The example files it carried, in prompt order. */
  examples: string[];
  /** Extra examples matched to this request, after the cached core ("curated-v1-picked", "lean-v1"). */
  picked?: string[];
  /** Reference sections added for this request ("lean-v1"), by heading. */
  sections?: string[];
}

/**
 * The sticky-routing session (`session_id`) for build calls sent this prompt: the variant and the prompt's
 * hash, so every build with the same cached prefix goes to the provider that holds it (step 1.1 of
 * docs/plans/ai-and-money/ai-build-cost-and-speed.md). Never anything about the person or the request.
 */
export function buildSessionId(
  version: PromptVersion | undefined,
  variant: PromptVariant,
): string {
  return `practice-lab-build:${variant}:${version?.sha256.slice(0, 16) ?? "unhashed"}`;
}

const lastVersion = new Map<
  PromptVariant,
  { text: string; version: PromptVersion }
>();

/**
 * The version of a system prompt. The text is the cached static prefix, built from project files
 * only (never a request, account or time), so its hash is safe to log and compare across hosts.
 * The last result per variant is reused while the text is unchanged, so a host pays the hash once
 * per prompt change, not once per request.
 */
export async function promptVersion(
  systemText: string,
  variant: PromptVariant,
  examples: readonly string[],
): Promise<PromptVersion> {
  const last = lastVersion.get(variant);
  if (last && last.text === systemText) return last.version;
  const bytes = new TextEncoder().encode(systemText);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  const sha256 = [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const version: PromptVersion = {
    variant,
    sha256,
    chars: systemText.length,
    bytes: bytes.byteLength,
    examples: [...examples],
  };
  lastVersion.set(variant, { text: systemText, version });
  return version;
}
