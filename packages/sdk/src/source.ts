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
 * Common words (lab.parts is empty until a part is made, so nothing but create needs the module): the part counts as used only where one of its own members is named too, since nothing can be
 * done with lab.parts or lab.music otherwise.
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
/** Any whole string that is a name: a key, where lab goes by another name and is indexed with a variable. */
const QUOTED = new RegExp(`(["'\`])(${NAME})\\1`, "g");
/**
 * lab[key], lab.notation[key] or lab.theory[key], where the key isn't in the source as it stands (lab["pdf"] is, and is found
 * above). Any other part is loaded whole, so a key into it (lab.patterns.grooves[name]) hides nothing.
 */
const COMPUTED =
  /\blab\b(?:\s*\??\.\s*(?:notation|theory))?\s*(?:\?\.\s*)?\[(?!\s*(["'`])[\w$]+\1\s*\])/;
/** lab under another name: a merged tool's own lab, say. */
const PASSED =
  /[=(,:]\s*(?:(?:window|self|globalThis)\s*\.\s*)?lab\b(?!\s*(?:\??\.|-|:))/;
/** x["to" + name], x[`to${name}`]: a key put together from pieces that could spell a part's name. */
const PIECED =
  /[\w$)\]]\s*\[\s*(?:[^\]\n]*(?:["'`][\w$]*["'`]\s*\+|\+\s*["'`][\w$]*["'`])[^\]\n]*|`(?:[\w$]|\$\{[^}`]*\})*\$\{[^}`]*\}(?:[\w$]|\$\{[^}`]*\})*`\s*)\]/;
/** window["l" + "ab"] and the like. */
const HIDDEN = /\b(?:window|self|globalThis)\s*\[(?!\s*(["'`])[\w$]+\1\s*\])/;
/** "lab-" + kind, `lab-${kind}`: perhaps an element, where the tool makes elements by a name it works out. */
const PIECED_TAG = /lab-(?:["'`]\s*\+|\$\{)/;
const MADE_BY_NAME =
  /createElement(?:NS)?\s*\((?!\s*["'`][\w-]+["'`])|<(?:["'`]\s*\+|\$\{|lab-(?:["'`]\s*\+|\$\{))/;

/**
 * The optional parts a tool's source names, or every part when it reaches for one in a way that can't be
 * read off the source. Naming one by accident (a class called "parts") only loads something unused.
 */
export function partsNamedIn(source: string): Set<PartName> {
  const passed = PASSED.test(source);
  if (
    COMPUTED.test(source) ||
    HIDDEN.test(source) ||
    (passed && PIECED.test(source))
  )
    return new Set(PART_NAMES);
  const named = new Set<PartName>();
  const known = new Set<string>(PART_NAMES);
  const words = new Set<string>();
  // Object.create(null) isn't lab.parts.create.
  for (const match of source.replace(/\bObject\s*\./g, " ").matchAll(NAMED))
    words.add(match[1] ?? match[2] ?? match[3]!);
  if (passed) for (const match of source.matchAll(QUOTED)) words.add(match[2]!);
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
 * The sandbox page's address with the parts its tool names after the #, so the page asks for them beside its own
 * code instead of a round trip later (apps/sandbox/parts-plugin.ts). Only a hint: the sandbox reads the tool.
 */
export const withPartsHint = (page: string, source: string): string => {
  const parts = [...partsNamedIn(source)];
  return parts.length ? `${page}#${parts.join(",")}` : page;
};

/** The parts named in such an address (`location.hash`). */
export const hintedParts = (hash: string): PartName[] =>
  hash
    .slice(1)
    .split(",")
    .filter((name): name is PartName =>
      (PART_NAMES as readonly string[]).includes(name),
    );
