/**
 * Chord names as people write them by hand: Bm7, German Hm7, Spanish, French or Portuguese Sim7. A name stays as
 * written; this only says what it means, for the checks, and says so when it can't be certain. Pure.
 *
 * It looks at all the names on a page together, because one alone can mean two things: "B7" is B flat 7 on a German
 * page, and `chordParts` reads the Spanish "Do7" as D diminished 7.
 */
import { splitSlash } from "../chords/chord-symbol";
import { chordParts } from "../chords/voicings";

/** How the names on a page are written. "unclear": more than one way fits, or they are mixed. */
export type ChordWriting = "letters" | "german" | "doremi" | "unclear";

export type ChordMeaning =
  /** `symbol` is the name in the letters the SDK reads. */
  { symbol: string } | { problem: "unknown" | "unclear" };

const GERMAN: Record<string, string> = {
  ...{ H: "B", B: "Bb", His: "B#", Ces: "Cb", Cis: "C#", Des: "Db" },
  ...{ Dis: "D#", Es: "Eb", Eis: "E#", Fes: "Fb", Fis: "F#", Ges: "Gb" },
  ...{ Gis: "G#", As: "Ab", Ais: "A#" },
  ...{ C: "C", D: "D", E: "E", F: "F", G: "G", A: "A" },
};
const DOREMI: Record<string, string> = {
  ...{ Do: "C", Re: "D", Ré: "D", Mi: "E", Fa: "F", Sol: "G", La: "A" },
  Si: "B",
};
// The longest root first, so "Es7" isn't E with "s7". Signs after a root: Fa#, Sib.
const rootOf = (roots: Record<string, string>) =>
  new RegExp(
    `^(${Object.keys(roots)
      .sort((a, b) => b.length - a.length)
      .join("|")})(#|b(?!\\d))?(.*)$`,
  );
const READERS = {
  german: [GERMAN, rootOf(GERMAN)],
  doremi: [DOREMI, rootOf(DOREMI)],
} as const;

const known = (symbol: string): string | null => {
  try {
    chordParts(symbol);
    return symbol;
  } catch {
    return null;
  }
};

const inLetters = (name: string) =>
  /^[A-G]/.test(name)
    ? known(splitSlash(name).filter(Boolean).join("/"))
    : null;

/** The name in letters, read one way, or null when it can't be read that way. */
function translated(name: string, way: keyof typeof READERS): string | null {
  const [roots, pattern] = READERS[way];
  const one = (text: string) => {
    const [, root, sign = "", rest] = pattern.exec(text) ?? [];
    // Germans write B, not Bb: a sign after it means the page isn't written that way.
    if (!root || (way === "german" && root === "B" && sign)) return null;
    return { root: roots[root]! + sign, rest: rest! };
  };
  const plain = name.replace(/♯/g, "#").replace(/♭/g, "b");
  const slash = plain.lastIndexOf("/");
  const bass = slash > 0 ? one(plain.slice(slash + 1)) : null;
  const chord = one(bass && !bass.rest ? plain.slice(0, slash) : plain);
  if (!chord) return null;
  const low = bass && !bass.rest ? `/${bass.root}` : "";
  return known(splitSlash(chord.root + chord.rest)[0] + low);
}

/** How a page writes its chords, from every name on it. */
export function chordWriting(names: readonly string[]): ChordWriting {
  const read = names.map((name) => ({
    letters: inLetters(name),
    german: translated(name, "german"),
    doremi: translated(name, "doremi"),
  }));
  const only = (way: "german" | "doremi") =>
    read.some((r) => r[way] && !r.letters);
  // A name nobody can read says nothing about the others.
  const all = (way: "letters" | "german" | "doremi") =>
    read.every((r) => r[way] || (!r.letters && !r.german && !r.doremi));
  if (only("doremi")) return all("doremi") ? "doremi" : "unclear";
  if (only("german")) return all("german") ? "german" : "unclear";
  // Only names like "Do" and "Do7", which are both.
  if (read.length && read.some((r) => r.doremi) && all("doremi"))
    return "unclear";
  return "letters";
}

/** What one name means on a page written this way. */
export function chordMeaning(
  name: string,
  writing: ChordWriting,
): ChordMeaning {
  const letters = inLetters(name);
  const german = translated(name, "german");
  const doremi = translated(name, "doremi");
  if (writing === "german" || writing === "doremi") {
    const symbol = writing === "german" ? german : doremi;
    return symbol ? { symbol } : { problem: "unknown" };
  }
  // A small letter: A minor for a German, a hurried capital for others. (The SDK would say A major.)
  if (/^[a-h]/.test(name)) {
    const big = inLetters(name[0]!.toUpperCase() + name.slice(1));
    return /^[a-g][#b♯♭]?(m(?!aj)|-)/.test(name) && big && writing === "letters"
      ? { symbol: big }
      : { problem: big || name[0] === "h" ? "unclear" : "unknown" };
  }
  if (writing === "letters")
    return letters ? { symbol: letters } : { problem: "unknown" };
  const meanings = new Set([letters, german, doremi].filter(Boolean));
  if (!meanings.size) return { problem: "unknown" };
  return letters && meanings.size === 1
    ? { symbol: letters }
    : { problem: "unclear" };
}
