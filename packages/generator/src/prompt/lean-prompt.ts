import type { ExampleChoice, GenerateRequest } from "@practice-lab/protocol";
import { pickScore, words } from "./example-picker";
import {
  exampleCandidates,
  templateCapabilities,
  type TemplateSource,
} from "./prompt-variants";

/**
 * The smaller prompt, "lean-v1" (step 2 of docs/plans/ai-and-money/ai-build-cost-and-speed.md; built 11 December,
 * off until its test run and Bryan's blind rating). Today's prompt sends every request the whole SDK
 * reference and 13 whole example tools, about 285,000 tokens. This one sends:
 *
 * - a core every request shares and caches: the instructions, the template guide and the parts of the
 *   reference every tool needs (CORE_SECTIONS: the capability list, how capabilities combine, the file
 *   format, the clock, sound, scoring, saving, results, the UI components' table…);
 * - after it, for this request only: the reference sections for the features it needs, and for a new
 *   tool two or three whole templates that show them. A change or fix gets no examples (in the 10
 *   December pilot they made no difference to changes and fixes); its own code says which sections.
 *
 * About 80,000 tokens in all. The main risk, a model calling something it can no longer see, is what
 * the SDK-name check catches (sdk-check.ts).
 */

/** One `##` section of REFERENCE.md (or a `###` part of "UI components"), and what it documents. */
export interface ReferenceSection {
  /** Its heading line, without the hashes. */
  heading: string;
  text: string;
  core: boolean;
  /**
   * Capability ids (templateCapabilities' vocabulary: `lab.x`, `lab.x.y`, `lab-*`, `perm:*`) that call
   * for this section. Empty for core sections.
   */
  capabilities: string[];
}

/** Headings (their start) of the sections every request gets. */
export const CORE_SECTIONS: readonly string[] = [
  "Practice SDK reference",
  "What the SDK gives you",
  "Combining capabilities",
  "Tool file format",
  "What a tool can and can't do",
  "`lab.clock`",
  "`lab.sound`",
  "`lab.random`",
  "`lab.score`",
  "`lab.save(data)`",
  "`lab.settings`",
  "`lab.result(result)`",
  "`lab.announce(text)`",
  "How a tool behaves",
  "UI components",
  "`lab.view`",
  "`lab.tool`",
];

/** Permissions that call for a section beyond their namespace's. */
const PERMISSION_CAPABILITIES: Record<string, string[]> = {
  "perm:microphone": ["lab.mic"],
  "perm:midi": ["lab.midi"],
  "perm:video": ["lab.video"],
  "perm:media": ["lab.media"],
  "perm:record": ["lab.takes"],
  "perm:export": ["lab.export"],
};

/**
 * Words in a request that mean a capability. Generous on purpose: an extra section costs a few
 * thousand characters, a missing one a weaker tool. Lower case, singular; "-ing" forms are found from
 * their stem (strumming → strum, tuning → tune) by requestCapabilities.
 */
export const WORD_CAPABILITIES: Record<string, readonly string[]> = {
  // Hearing the player
  mic: ["lab.mic"],
  microphone: ["lab.mic"],
  sing: ["lab.mic", "lab.analysis", "lab-pitch-trace"],
  tap: ["lab.score"],
  timing: ["lab.score", "lab.clock"],
  early: ["lab.score"],
  late: ["lab.score"],
  drift: ["lab.score"],
  rush: ["lab.score"],
  even: ["lab.score"],
  evenness: ["lab.score"],
  singer: ["lab.mic", "lab.analysis"],
  vocal: ["lab.mic", "lab.analysis"],
  voice: ["lab.mic", "lab.analysis"],
  listen: ["lab.mic"],
  detect: ["lab.mic"],
  clap: ["lab.mic"],
  hum: ["lab.mic"],
  pitch: ["lab.mic", "lab.tuning"],
  intonation: ["lab.mic", "lab.tuning", "lab.analysis"],
  vibrato: ["lab.mic", "lab.analysis", "lab-pitch-trace"],
  steady: ["lab.analysis"],
  hold: ["lab.analysis"],
  steadiness: ["lab.analysis"],
  sustain: ["lab.analysis"],
  range: ["lab.analysis"],
  long: ["lab.analysis"],
  breath: ["lab.analysis", "lab.mic"],
  dynamic: ["lab.mic"],
  loud: ["lab.mic"],
  louder: ["lab.mic"],
  soft: ["lab.mic"],
  volume: ["lab.mic"],
  // MIDI and keyboards
  midi: ["lab.midi"],
  keyboard: ["lab.midi"],
  piano: ["lab.midi"],
  // Recording and the looper
  record: ["lab.takes"],
  recording: ["lab.takes", "lab.media"],
  take: ["lab.takes"],
  myself: ["lab.takes"],
  playback: ["lab.takes"],
  looper: ["lab.looper"],
  overdub: ["lab.looper"],
  pedal: ["lab.looper"],
  layer: ["lab.looper"],
  // Recordings and videos to learn from
  video: ["lab.video", "lab.openLink"],
  youtube: ["lab.video", "lab.openLink"],
  tiktok: ["lab.video", "lab.openLink"],
  instagram: ["lab.video"],
  facebook: ["lab.video"],
  link: ["lab.video"],
  mp3: ["lab.media"],
  wav: ["lab.media", "lab.export"],
  m4a: ["lab.media"],
  file: ["lab.media"],
  upload: ["lab.media"],
  transcribe: ["lab.media", "lab-lanes"],
  transcription: ["lab.media", "lab-lanes"],
  // Backing and rhythm
  backing: ["lab.band", "lab.charts", "lab.parts"],
  band: ["lab.band", "lab.charts", "lab.parts"],
  accompaniment: ["lab.band", "lab.parts"],
  jam: ["lab.band", "lab.charts"],
  comp: ["lab.band", "lab.parts"],
  comping: ["lab.band", "lab.parts"],
  chart: ["lab.charts", "lab.band"],
  progression: ["lab.charts", "lab.band", "lab.theory"],
  bass: ["lab.band", "lab.parts"],
  walk: ["lab.band"],
  swing: ["lab.band", "lab.patterns"],
  bossa: ["lab.band", "lab.patterns"],
  funk: ["lab.band", "lab.patterns"],
  blues: ["lab.band", "lab.charts", "lab.theory"],
  jazz: ["lab.band", "lab.theory"],
  groove: ["lab.patterns", "lab-pads"],
  drum: ["lab.patterns", "lab-pads"],
  drummer: ["lab.patterns", "lab-pads"],
  rudiment: ["lab.patterns"],
  pattern: ["lab.patterns"],
  rhythm: ["lab.patterns"],
  strum: ["lab.patterns"],
  subdivision: ["lab.patterns"],
  clave: ["lab.patterns"],
  arrangement: ["lab.music", "lab.parts"],
  song: ["lab.music", "lab.band"],
  // Theory, voicings, random material
  chord: ["lab.theory"],
  scale: ["lab.theory"],
  interval: ["lab.theory"],
  key: ["lab.theory"],
  mode: ["lab.theory"],
  roman: ["lab.theory"],
  numeral: ["lab.theory"],
  harmony: ["lab.theory"],
  triad: ["lab.theory"],
  arpeggio: ["lab.theory"],
  cadence: ["lab.theory"],
  degree: ["lab.theory"],
  solfege: ["lab.theory"],
  transpose: ["lab.theory", "lab.tuning"],
  inversion: ["lab.theory", "lab.voicings"],
  theory: ["lab.theory"],
  voicing: ["lab.voicings"],
  caged: ["lab.voicings"],
  shape: ["lab.voicings"],
  fingering: ["lab.voicings"],
  fretboard: ["lab.voicings"],
  guitar: ["lab.voicings"],
  ukulele: ["lab.voicings", "lab.tuning"],
  random: ["lab.randomizer"],
  randomize: ["lab.randomizer"],
  shuffle: ["lab.randomizer"],
  lick: ["lab.randomizer"],
  generate: ["lab.randomizer"],
  improvise: ["lab.randomizer", "lab.band"],
  improvisation: ["lab.randomizer", "lab.band"],
  // Notation and reading
  staff: ["lab.notation", "lab-score"],
  stave: ["lab.notation", "lab-score"],
  notation: ["lab.notation", "lab-score"],
  sheet: ["lab.notation", "lab-sheet"],
  clef: ["lab.notation"],
  treble: ["lab.notation"],
  notate: ["lab.notation", "lab-staff-input"],
  dictation: ["lab-staff-input", "lab.notation", "lab.randomizer"],
  melody: ["lab.randomizer", "lab.notation"],
  meter: ["lab.patterns", "lab.clock"],
  accent: ["lab.patterns"],
  sticking: ["lab.patterns"],
  snare: ["lab.patterns"],
  write: ["lab-staff-input"],
  read: ["lab.reading", "lab-score"],
  reading: ["lab.reading", "lab-score"],
  sight: ["lab.reading", "lab-score", "lab.randomizer"],
  score: ["lab-score"],
  musicxml: ["lab-sheet", "lab.reading"],
  musescore: ["lab-sheet"],
  abc: ["lab.notation", "lab.reading"],
  tab: ["lab-tab"],
  tablature: ["lab-tab"],
  riff: ["lab-tab"],
  // Real music
  piece: ["lab.library", "lab.excerpt"],
  repertoire: ["lab.library", "lab.excerpt"],
  classical: ["lab.library"],
  passage: ["lab.excerpt"],
  excerpt: ["lab.excerpt"],
  // Tuning
  tune: ["lab.tuning"],
  tuner: ["lab.tuning", "lab-tuner", "lab.mic"],
  tuning: ["lab.tuning"],
  cents: ["lab.tuning"],
  temperament: ["lab.tuning"],
  drone: ["lab.tuning"],
  // Keeping, giving and remembering
  keep: ["lab.memory"],
  collection: ["lab.memory"],
  journal: ["lab.memory"],
  log: ["lab.memory", "lab.export"],
  history: ["lab.memory"],
  setlist: ["lab.memory"],
  export: ["lab.export"],
  download: ["lab.export"],
  pdf: ["lab.export", "lab.pdf", "perm:export"],
  print: ["lab.export", "lab.pdf", "perm:export"],
  printable: ["lab.export", "lab.pdf", "perm:export"],
  worksheet: ["lab.export", "lab.pdf", "perm:export"],
  quiz: ["lab.tally", "lab.review"],
  flashcard: ["lab.spaced", "lab.tally"],
  card: ["lab.spaced"],
  spaced: ["lab.spaced"],
  review: ["lab.review", "lab.spaced"],
  memorize: ["lab.spaced"],
  remember: ["lab.tally", "lab.spaced"],
  miss: ["lab.tally", "lab.review"],
  missed: ["lab.tally", "lab.review"],
  wrong: ["lab.tally"],
  weak: ["lab.tally"],
  mistake: ["lab.tally", "lab.review"],
  accuracy: ["lab.tally"],
  streak: ["lab.tally"],
};

/** A word's forms to look up: as written, singular, and the stem of an "-ing" form. */
function forms(token: string): string[] {
  const out = new Set([token]);
  if (token.length > 3 && token.endsWith("ies"))
    out.add(`${token.slice(0, -3)}y`);
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss"))
    out.add(token.slice(0, -1));
  if (token.length > 5 && token.endsWith("ing")) {
    const stem = token.slice(0, -3);
    out.add(stem);
    out.add(`${stem}e`);
    if (/(.)\1$/.test(stem)) out.add(stem.slice(0, -1));
  }
  return [...out];
}

/** Phrases whose words would mislead WORD_CAPABILITIES ("computer keyboard" isn't MIDI). */
const NOT_WHAT_THEY_SAY =
  /\b(?:computer|qwerty|laptop|typing) keyboard\b|\b(?:target|frequency|tolerance|safe|comfort) band\b|\bband of\b|\brubber band\b/g;

/** The capability ids a text asks for, by WORD_CAPABILITIES. */
export function requestCapabilities(text: string): Set<string> {
  const caps = new Set<string>();
  const plain = text.toLowerCase().replace(NOT_WHAT_THEY_SAY, " ");
  for (const token of plain.match(/[a-z][a-z0-9]*/g) ?? [])
    for (const form of forms(token))
      // Only its own words: every object has a "constructor", which is Spanish for builder.
      if (Object.hasOwn(WORD_CAPABILITIES, form))
        for (const cap of WORD_CAPABILITIES[form]!) caps.add(cap);
  return caps;
}

const splitCache = new Map<string, ReferenceSection[]>();

/**
 * Names a heading documents: `lab.x`, `lab.x.y` and `<lab-x>` in backticks; not the newer API an older
 * section points to ("(older: use `lab.video`)").
 */
function withoutOlderNote(line: string): string {
  const start = line.indexOf("(older");
  if (start < 0) return line;
  const end = line.indexOf(")", start + 6);
  if (end < 0) return line;
  return line.slice(0, start) + line.slice(end + 1);
}

function headingNames(line: string): string[] {
  const heading = withoutOlderNote(line);
  return [
    ...[...heading.matchAll(/`lab\.([A-Za-z]+)(?:\.([A-Za-z]+))?/g)].flatMap(
      (m) => (m[2] ? [`lab.${m[1]}`, `lab.${m[1]}.${m[2]}`] : [`lab.${m[1]}`]),
    ),
    ...[...heading.matchAll(/`<(lab-[a-z-]+)>`/g)].map((m) => m[1]!),
  ];
}

/**
 * REFERENCE.md as sections: each `##` section, except "UI components", whose `###` parts (the bigger
 * elements: staff input, tab, score, sheet) are chosen like any other section while its table of every
 * element stays in the core.
 */
export function splitReference(reference: string): ReferenceSection[] {
  const cached = splitCache.get(reference);
  if (cached) return cached;
  const isCore = (heading: string) =>
    CORE_SECTIONS.some((start) => heading.startsWith(start));
  const result: ReferenceSection[] = [];
  const top = reference.split(/^(?=#{1,2} )/m).filter((s) => s.trim());
  // Namespaces with a `##` section of their own, so a `###` that names one (lab.notation.toMidi in
  // the export section) only claims its full name.
  const own = new Set(
    top.flatMap((s) =>
      headingNames(s.split("\n", 1)[0]!).filter(
        (n) => n.split(".").length === 2,
      ),
    ),
  );
  for (const section of top) {
    const heading = section.split("\n", 1)[0]!.replace(/^#+\s*/, "");
    if (heading.startsWith("UI components")) {
      const [table, ...parts] = section.split(/^(?=### )/m);
      result.push({ heading, text: table!, core: true, capabilities: [] });
      for (const part of parts) {
        const sub = part.split("\n", 1)[0]!.replace(/^#+\s*/, "");
        result.push({
          heading: sub,
          text: part,
          core: false,
          capabilities: headingNames(sub),
        });
      }
      continue;
    }
    const core = isCore(heading);
    const names = new Set(headingNames(heading));
    // A `###` names the calls it documents: lab.render.wav and lab.pdf belong here, but
    // lab.notation.toMidi mustn't pull this section in for every notation tool (lab.notation has
    // its own).
    for (const sub of section.match(/^### .*$/gm) ?? [])
      for (const name of headingNames(sub))
        if (name.split(".").length !== 2 || !own.has(name)) names.add(name);
    result.push({
      heading,
      text: section,
      core,
      capabilities: core ? [] : [...names],
    });
  }
  splitCache.set(reference, result);
  return result;
}

/** The core part of the reference, in its original order. */
export function leanCore(reference: string): string {
  return splitReference(reference)
    .filter((s) => s.core)
    .map((s) => s.text.trim())
    .join("\n\n");
}

/** Sections for these capabilities (permissions widened), in reference order. */
export function sectionsFor(
  reference: string,
  capabilities: Iterable<string>,
): ReferenceSection[] {
  const wanted = new Set<string>();
  for (const cap of capabilities) {
    wanted.add(cap);
    for (const more of PERMISSION_CAPABILITIES[cap] ?? []) wanted.add(more);
    // lab.x.y counts for lab.x's section too.
    const parts = cap.split(".");
    if (parts.length > 2) wanted.add(parts.slice(0, 2).join("."));
  }
  return splitReference(reference).filter(
    (s) => !s.core && s.capabilities.some((c) => wanted.has(c)),
  );
}

/** Most example text a new tool's request gets (UTF-16 units); the largest templates are ~110k. */
export const LEAN_EXAMPLE_CHARS = 100_000;
export const LEAN_MAX_EXAMPLES = 3;
/** The musician's own number of examples (the gear). All stay within LEAN_EXAMPLE_CHARS, so none costs more than the default can. */
export const EXAMPLE_COUNT: Record<ExampleChoice, number> = {
  none: 0,
  one: 1,
  two: 2,
  three: 3,
};
/** For a request that names nothing the chooser recognises: a timing tool and a quiz. */
export const LEAN_DEFAULT_EXAMPLES: readonly string[] = [
  "gap-click-ramp.html",
  "interval-ear.html",
];

/**
 * Up to LEAN_MAX_EXAMPLES templates for a new tool: the ones that show most of what it needs, then the
 * ones whose names match its words. `prefer`: templates a brief chose (step 3), first when they exist.
 */
export function leanExamples(
  text: string,
  capabilities: ReadonlySet<string>,
  templates: readonly TemplateSource[],
  prefer: readonly string[] = [],
  /** Already choosing for nothing in particular: don't go round again. */
  fallingBack = false,
  /** Exactly this many (fewer only when the next wouldn't fit), instead of as many as help. */
  exactly?: number,
): TemplateSource[] {
  const most = exactly ?? LEAN_MAX_EXAMPLES;
  if (most === 0) return [];
  const request = words(text);
  // Capabilities at the level templates show them: lab.x, lab-x, perm:x.
  const wanted = new Set(
    [...capabilities].map((c) =>
      c.startsWith("lab.") ? c.split(".").slice(0, 2).join(".") : c,
    ),
  );
  const candidates = templates.map((t) => ({
    t,
    shows: templateCapabilities(t.source),
    match: request.size
      ? pickScore(request, t, templates)
      : { score: 0, strong: 0 },
  }));
  const picked: TemplateSource[] = [];
  const covered = new Set<string>();
  let chars = 0;
  const take = (t: TemplateSource, shows: ReadonlySet<string>) => {
    if (picked.includes(t) || picked.length >= most) return false;
    if (chars + t.source.length > LEAN_EXAMPLE_CHARS && picked.length)
      return false;
    picked.push(t);
    chars += t.source.length;
    for (const c of shows) covered.add(c);
    return true;
  };
  for (const file of prefer) {
    const found = candidates.find((x) => x.t.file === file);
    if (found) take(found.t, found.shows);
  }
  // Greedy: each time, the template that shows the most of what's still missing (three points a
  // capability), plus how well its name matches the request's words (at most six); smaller files win
  // ties.
  while (picked.length < most) {
    let best: (typeof candidates)[number] | undefined;
    let bestScore = 0;
    for (const candidate of candidates) {
      if (picked.includes(candidate.t)) continue;
      if (
        chars + candidate.t.source.length > LEAN_EXAMPLE_CHARS &&
        picked.length
      )
        continue;
      const adds = [...wanted].filter(
        (c) => candidate.shows.has(c) && !covered.has(c),
      ).length;
      // After the first, a template must add something or match the request's words well.
      if (
        exactly === undefined &&
        picked.length &&
        !adds &&
        candidate.match.strong < 4
      )
        continue;
      // Name matches help choose, but never outweigh showing what the request needs.
      const score = adds * 3 + Math.min(candidate.match.score, 6);
      if (
        score > bestScore ||
        (score === bestScore &&
          best &&
          candidate.t.source.length < best.t.source.length)
      ) {
        best = candidate;
        bestScore = score;
      }
    }
    if (!best && exactly !== undefined && picked.length)
      best = candidates
        .filter(
          (x) =>
            !picked.includes(x.t) &&
            chars + x.t.source.length <= LEAN_EXAMPLE_CHARS,
        )
        .sort((a, b) => a.t.source.length - b.t.source.length)[0];
    if (!best || (bestScore <= 0 && exactly === undefined)) break;
    take(best.t, best.shows);
  }
  if (!picked.length) {
    for (const file of LEAN_DEFAULT_EXAMPLES) {
      const found = candidates.find((x) => x.t.file === file);
      if (found) take(found.t, found.shows);
    }
    // The defaults were renamed or merged away: whatever best shows a timed, scored tool.
    if (!picked.length && !fallingBack)
      return leanExamples(
        "",
        new Set(DEFAULT_CAPABILITIES),
        templates,
        [],
        true,
        exactly,
      );
  }
  return picked;
}

/** What a tool with nothing more specific to go on shows: time, a score, saved progress. */
const DEFAULT_CAPABILITIES = [
  "lab.clock",
  "lab.score",
  "lab.tally",
  "lab.save",
];

/** What a request adds to the lean core: reference sections, and examples for a new tool. */
export interface LeanSelection {
  sections: ReferenceSection[];
  examples: TemplateSource[];
}

/**
 * The lean prompt's choice for a request. A new tool: its words (and lesson notes), plus what a brief
 * chose when there is one. A change or fix: what the tool's own code uses, plus what the request names.
 */
export function leanSelection(
  sources: {
    reference: string;
    templates: readonly TemplateSource[];
    examples?: readonly TemplateSource[];
  },
  request: GenerateRequest,
  brief?: { capabilities?: readonly string[]; examples?: readonly string[] },
): LeanSelection {
  const text =
    request.mode === "create"
      ? `${request.prompt}\n${request.lesson ?? ""}`
      : (request.prompt ?? "");
  const caps = requestCapabilities(text);
  for (const cap of brief?.capabilities ?? []) caps.add(cap);
  if (request.mode !== "create")
    for (const cap of templateCapabilities(request.base.html)) caps.add(cap);
  const sections = sectionsFor(sources.reference, caps);
  const examples =
    request.mode === "create"
      ? leanExamples(
          text,
          caps,
          // A template a merge made several tools long is shown as its one-tool version
          // (packages/generator/examples/), and one merged away is still a candidate, as the
          // curated prompt does.
          exampleCandidates(sources.templates, sources.examples),
          brief?.examples,
          false,
          request.examples && EXAMPLE_COUNT[request.examples],
        )
      : [];
  return { sections, examples };
}

/** The per-request block that follows the cached core. */
export function leanBlock(selection: LeanSelection): string {
  const reference = selection.sections.map((s) => s.text.trim()).join("\n\n");
  const examples = selection.examples
    .map((t) => `<template file="${t.file}">\n${t.source.trim()}\n</template>`)
    .join("\n\n");
  return [
    reference
      ? `<more_reference>\nThe parts of the SDK reference this tool is likely to need, beyond the core above.\n\n${reference}\n</more_reference>`
      : "",
    examples
      ? `<examples>\nThese templates are close to what this musician asked for. Follow their patterns and their quality bar.\n\n${examples}\n</examples>`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
