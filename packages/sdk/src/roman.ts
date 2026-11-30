/**
 * Roman numeral analysis as it is taught: upper case for major chords, lower case for minor,
 * ° (or o) for diminished, ø for half-diminished, + for augmented, and secondary chords like
 * V7/V. In a minor key the plain numerals follow the natural minor scale (III is the relative
 * major, VII the subtonic) except a lower-case vii, which sits on the raised leading tone as
 * usually taught (vii° in A minor is G#dim). b or # alter a degree. No audio here, so it is unit-tested on its own.
 */
import * as Tonal from "tonal";

const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];
const PATTERN = /^([b#♭♯]?)(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)([^/]*)(?:\/(.+))?$/;

interface Key { tonic: string; minor: boolean; scale: string[] }

function parseKey(key: string): Key {
  const match = key.trim().match(/^([A-Ga-g][b#]*)\s*(m|min|minor)?$|^([A-Ga-g][b#]*)\s+(major|maj)$/i);
  if (!match) throw new RangeError(`Unknown key "${key}"; use names like "C", "Eb major", "F#m" or "A minor"`);
  const letter = (match[1] ?? match[3])!;
  const tonic = letter[0]!.toUpperCase() + letter.slice(1);
  const minor = Boolean(match[2]);
  const scale = Tonal.Scale.get(`${tonic} ${minor ? "aeolian" : "major"}`).notes;
  if (scale.length !== 7) throw new RangeError(`Unknown key "${key}"`);
  return { tonic, minor, scale };
}

/** Chord type for a numeral's case and suffix: "7" on lower case is m7, ø7 is m7b5, ° is dim. */
function chordType(upper: boolean, suffix: string): string | null {
  const s = suffix.replace(/°/g, "o").replace(/Δ/g, "maj").replace(/^M7$/, "maj7");
  const major: Record<string, string> = { "": "", "7": "7", maj7: "maj7", maj: "maj7", "6": "6", "9": "9", "+": "aug", "+7": "7#5", sus4: "sus4", sus2: "sus2", "7sus4": "7sus4", add9: "add9", "13": "13" };
  const minor: Record<string, string> = { "": "m", "7": "m7", "6": "m6", "9": "m9", maj7: "mMaj7", o: "dim", o7: "dim7", ø: "m7b5", ø7: "m7b5", "11": "m11" };
  const type = (upper ? major : minor)[s];
  return type === undefined ? null : type;
}

function rootOf(key: Key, accidental: string, numeral: string): string {
  const degree = NUMERALS.indexOf(numeral.toUpperCase());
  let root = key.scale[degree]!;
  if (accidental === "b" || accidental === "♭") root = Tonal.Note.transpose(root, "-1A");
  if (accidental === "#" || accidental === "♯") root = Tonal.Note.transpose(root, "1A");
  return Tonal.Note.simplify(root) === root ? root : Tonal.Note.get(root).pc;
}

/**
 * The chord a Roman numeral stands for in a key: romanToChord("V7/V", "C") → "D7",
 * romanToChord("iiø7", "A minor") → "Bm7b5", romanToChord("bVII", "D") → "C".
 */
export function romanToChord(numeral: string, key: string): string {
  const match = numeral.trim().match(PATTERN);
  if (!match) throw new RangeError(`Not a Roman numeral: "${numeral}"`);
  const [, accidental = "", roman = "", suffix = "", of] = match;
  if (/^[IViv]/.test(suffix)) throw new RangeError(`Not a Roman numeral: "${numeral}"`);
  let home = parseKey(key);
  if (of) {
    // A secondary chord is read in the key of the chord it leads to (as a major key).
    const target = of.match(PATTERN);
    if (!target) throw new RangeError(`Not a Roman numeral: "${of}" in "${numeral}"`);
    home = parseKey(rootOf(home, target[1] ?? "", target[2]!));
  }
  const type = chordType(roman === roman.toUpperCase(), suffix);
  if (type === null) throw new RangeError(`Unknown chord quality "${suffix}" in "${numeral}"`);
  // In minor, a diminished vii is built on the raised leading tone (G# in A minor); VII stays on G.
  const leading = home.minor && !of && !accidental && roman === "vii";
  return `${rootOf(home, leading ? "#" : accidental, roman)}${type}`;
}

const SUFFIX: Record<string, { upper: boolean; suffix: string }> = {
  "": { upper: true, suffix: "" }, M: { upper: true, suffix: "" }, maj7: { upper: true, suffix: "maj7" }, "7": { upper: true, suffix: "7" },
  "6": { upper: true, suffix: "6" }, "9": { upper: true, suffix: "9" }, aug: { upper: true, suffix: "+" }, sus4: { upper: true, suffix: "sus4" },
  sus2: { upper: true, suffix: "sus2" }, "7sus4": { upper: true, suffix: "7sus4" },
  m: { upper: false, suffix: "" }, m7: { upper: false, suffix: "7" }, m6: { upper: false, suffix: "6" }, m9: { upper: false, suffix: "9" },
  mMaj7: { upper: false, suffix: "maj7" }, dim: { upper: false, suffix: "°" }, dim7: { upper: false, suffix: "°7" }, m7b5: { upper: false, suffix: "ø7" },
};

/**
 * The Roman numeral for a chord in a key: chordToRoman("Bm7b5", "C") → "viiø7",
 * chordToRoman("Bb", "C") → "bVII". Null when the chord type has no usual numeral.
 */
export function chordToRoman(symbol: string, key: string): string | null {
  const home = parseKey(key);
  const chord = Tonal.Chord.get(symbol);
  if (chord.empty || !chord.tonic) throw new RangeError(`Unknown chord "${symbol}"`);
  const alias = chord.aliases.find((a) => a in SUFFIX) ?? (chord.type === "major" ? "" : chord.type === "minor" ? "m" : undefined);
  const form = alias === undefined ? undefined : SUFFIX[alias];
  if (!form) return null;
  // Degree by letter name, then the accidental that gets from the scale's note to the root.
  const letters = "CDEFGAB";
  const degree = (letters.indexOf(chord.tonic[0]!) - letters.indexOf(home.tonic[0]!) + 7) % 7;
  const scaleNote = home.scale[degree]!;
  const diff = ((Tonal.Note.chroma(chord.tonic)! - Tonal.Note.chroma(scaleNote)! + 18) % 12) - 6;
  if (Math.abs(diff) > 1) return null;
  // In minor, the raised leading tone's diminished chord is plain vii°.
  const leading = home.minor && degree === 6 && diff === 1 && !form.upper;
  const accidental = leading ? "" : diff === -1 ? "b" : diff === 1 ? "#" : "";
  const numeral = form.upper ? NUMERALS[degree]! : NUMERALS[degree]!.toLowerCase();
  return `${accidental}${numeral}${form.suffix}`;
}

/** The diatonic chords of a key as numerals: triads, or seventh chords with { sevenths: true }. */
export function diatonicNumerals(key: string, options: { sevenths?: boolean } = {}): { numeral: string; chord: string }[] {
  const home = parseKey(key);
  const name = `${home.tonic}${home.minor ? "m" : ""}`;
  const triads = home.minor ? Tonal.Key.minorKey(home.tonic).natural.triads : Tonal.Key.majorKey(home.tonic).triads;
  const sevenths = home.minor ? Tonal.Key.minorKey(home.tonic).natural.chords : Tonal.Key.majorKey(home.tonic).chords;
  return (options.sevenths ? sevenths : triads).map((chord) => ({ numeral: chordToRoman(chord, name)!, chord }));
}
