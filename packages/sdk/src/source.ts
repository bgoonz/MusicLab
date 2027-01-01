import { hidesNames, scriptsOf, withoutComments } from "./source-scan";

/** The optional parts of the SDK (optional.ts has how each is loaded). */
export const PART_NAMES = [
  "theory",
  "rare-tonal",
  "song-map",
  "numerals",
  "hint",
  "notation",
  "song",
  "voicings",
  "band",
  "patterns",
  "charts",
  "render",
  "pdf",
  "spaced",
  "randomizer",
  "reading",
  "library",
  "excerpt",
  "lab-pads",
  "lab-keyboard",
  "lab-fretboard",
  "lab-staff",
  "lab-score",
  "lab-tuner",
  "lab-pitch-trace",
  "lab-staff-input",
  "lab-tab",
  "lab-note-highway",
  "lab-lanes",
  "lab-sheet",
  "lab-accuracy",
  "lab-shelf",
] as const;
export type PartName = (typeof PART_NAMES)[number];

/** Words that name a part, where they aren't the part's own name. */
const WORDS: Record<string, PartName> = {
  toMidi: "song",
  songScore: "song",
  songPerformance: "song",
  beatsFromTaps: "song",
  songChart: "song",
  toMusicXML: "song",
  toMidiTracks: "song",
  toMidiSong: "song",
  chordTimeline: "song-map",
  chordChart: "song-map",
  chordKey: "song-map",
  romanNumeral: "song-map",
  songMap: "song-map",
  numeral: "numerals",
  analyze: "numerals",
  toneRow: "numerals",
  Chart: "rare-tonal",
  RhythmPattern: "rare-tonal",
  Time: "rare-tonal",
  VoiceLeading: "rare-tonal",
  Voicing: "rare-tonal",
  VoicingDictionary: "rare-tonal",
};
/**
 * Common words: the part counts as used only where one of its own members is named too, since nothing can be done with
 * it otherwise. lab.parts is empty until a part is made, so nothing but create needs the module.
 */
const COMMON: Record<string, { part: PartName; members: readonly string[] }> = {
  parts: {
    part: "band",
    members: ["create"],
  },
  music: {
    part: "band",
    members: [
      "arrange",
      "arrangeBar",
      "toTracks",
      "voice",
      "voiceProgression",
      "bassLine",
      "phrase",
      "feels",
      "feelFor",
    ],
  },
};
/** Parts that work through another one. */
const NEEDS: Partial<Record<PartName, PartName[]>> = {
  "lab-staff": ["notation"],
  "lab-score": ["notation"],
  "lab-staff-input": ["notation"],
};
/** Parts reached through another, so nothing to a tool that never names that one. */
const INSIDE: Partial<Record<PartName, PartName>> = {
  song: "notation",
  "rare-tonal": "theory",
  "song-map": "theory",
  numerals: "theory",
  hint: "theory",
};

const NAME = "[A-Za-z_$][\\w$]*";
/** `.name`, `["name"]` and `{ name }`: how a script spells the name of something it takes from an object. */
const NAMED = new RegExp(
  `\\.\\s*(${NAME})|\\[\\s*["'\`](${NAME})["'\`]\\s*\\]|[{,]\\s*(${NAME})(?=\\s*[,}:=])`,
  "g",
);
/** lab under another name is indexed with one of a list of names: then any whole string may be one. */
const INDEXED = /\bconst\s+realLab\s*=\s*lab\b|\bof\s*\[\s*["'`]/;
const QUOTED = new RegExp(`(["'\`])(${NAME})\\1`, "g");
/**
 * lab[key], lab.notation[key] or lab.theory[key], where the key isn't in the source as it stands (lab["pdf"] is, and is found
 * above). Any other part is loaded whole, so a key into it (lab.patterns.grooves[name]) hides nothing.
 */
const COMPUTED =
  /\blab\b(?:\s*\??\.\s*(?:notation|theory))?\s*(?:\?\.\s*)?\[(?!\s*(["'`])[\w$]+\1\s*\])/;
/** window["l" + "ab"] and the like. */
const HIDDEN = /\b(?:window|self|globalThis)\s*\[(?!\s*(["'`])[\w$]+\1\s*\])/;
/** "lab-" + kind, `lab-${kind}`: perhaps an element, where the tool makes elements by a name it works out. */
const PIECED_TAG = /lab-(?:["'`]\s*\+|\$\{)/;
const MADE_BY_NAME =
  /createElement(?:NS)?\s*\((?!\s*["'`][\w-]+["'`])|<(?:["'`]\s*\+|\$\{|lab-(?:["'`]\s*\+|\$\{))/;

/**
 * The optional parts a template's source names, or every part when it reaches for one in a way this can see it can't
 * read. Not proof for just any tool (sandboxAddress). Naming one by accident (a class called "parts") only loads
 * something unused.
 */
export function partsNamedIn(source: string): Set<PartName> {
  const read = withoutComments(scriptsOf(source));
  // Scripts can also be in attributes (onclick), which are only in the source as it stands.
  const texts = [source, read?.code ?? ""];
  if (
    !read ||
    texts.some((text) => COMPUTED.test(text) || HIDDEN.test(text)) ||
    hidesNames(read.bare)
  )
    return new Set(PART_NAMES);
  const named = new Set<PartName>();
  const known = new Set<string>(PART_NAMES);
  const words = new Set<string>();
  for (const text of texts) {
    // Object.create(null) isn't lab.parts.create.
    for (const match of text.replace(/\bObject\s*\./g, " ").matchAll(NAMED))
      words.add(match[1] ?? match[2] ?? match[3]!);
    if (INDEXED.test(text))
      for (const match of text.matchAll(QUOTED)) words.add(match[2]!);
  }
  for (const word of words) {
    if (known.has(word)) named.add(word as PartName);
    else if (Object.hasOwn(WORDS, word)) named.add(WORDS[word]!);
    else if (Object.hasOwn(COMMON, word)) {
      const { part, members } = COMMON[word]!;
      if (members.some((member) => words.has(member))) named.add(part);
    }
  }
  const everyTag = PIECED_TAG.test(source) && MADE_BY_NAME.test(source);
  for (const name of PART_NAMES)
    if (name.startsWith("lab-") && (everyTag || source.includes(name)))
      named.add(name);
  for (const [inner, outer] of Object.entries(INSIDE))
    if (!named.has(outer)) named.delete(inner as PartName);
  for (const name of [...named])
    for (const needed of NEEDS[name] ?? []) named.add(needed);
  return named;
}

/**
 * The sandbox page's address for a tool. `template` is the source of one of the site's own templates, unchanged: the
 * page then loads the parts it names, beside its own code (apps/sandbox/parts-plugin.ts). What a tool uses can't always
 * be read off its source, and only the templates are checked one by one (source.test.ts), so any other tool, or
 * none named, gets the address without parts, which means the whole SDK.
 */
export const sandboxAddress = (page: string, template?: string): string =>
  template === undefined
    ? page
    : `${page}#parts=${[...partsNamedIn(template)].join(",")}`;

/** The parts to load for such an address (`location.hash`): all of them unless it lists parts this SDK knows. */
export function partsAskedFor(hash: string): PartName[] {
  const list = /^#parts=([\w,-]*)$/.exec(hash)?.[1];
  const names = list ? list.split(",") : [];
  const known: readonly string[] = PART_NAMES;
  return list === undefined || names.some((name) => !known.includes(name))
    ? [...PART_NAMES]
    : (names as PartName[]);
}
