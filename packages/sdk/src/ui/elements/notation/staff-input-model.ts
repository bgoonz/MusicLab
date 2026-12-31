/**
 * The music behind <lab-staff-input>, with no DOM: reading and writing its value, moving notes by
 * step in a key, spelling them in ABC against the key signature, and saying them aloud.
 *
 * The value is the same text <lab-staff> and <lab-score> take, with an optional length after a
 * colon, in beats (quarter notes): "E4 F#4:2 C4+E4+G4:1/2 z | D4:3/2". No length means one beat.
 */
import { Note } from "tonal";
import {
  abcClef,
  clefTopLine,
  formatLength as formatBeats,
  joinAbc,
  keySignature,
  keySpeller,
  parseLength as parseBeats,
  type Clef,
} from "../../../score/notation";

export { keySignature };

export type StaffToken =
  | { kind: "note"; pitches: string[]; beats: number }
  | { kind: "rest"; beats: number }
  | { kind: "bar" };

/** Lengths the toolbar and number keys offer, longest first. */
export const LENGTHS = [
  { beats: 4, name: "whole" },
  { beats: 2, name: "half" },
  { beats: 1, name: "quarter" },
  { beats: 0.5, name: "eighth" },
  { beats: 0.25, name: "sixteenth" },
] as const;

const LETTERS = "CDEFGAB";

/** A note with its octave ("F#4"), or null. */
function pitchName(text: string) {
  const note = Note.get(text);
  return note.empty || note.oct === undefined ? null : note.name;
}

/** Read a value; anything that isn't a note, chord, rest or bar line is skipped. */
export function parseStaffValue(text: string | null | undefined): StaffToken[] {
  const tokens: StaffToken[] = [];
  for (const word of (text ?? "").split(/\s+/).filter(Boolean)) {
    if (word === "|") {
      tokens.push({ kind: "bar" });
      continue;
    }
    const [body = "", length] = word.split(":");
    const beats = length === undefined ? 1 : parseBeats(length);
    if (beats === null) continue;
    if (body === "z") {
      tokens.push({ kind: "rest", beats });
      continue;
    }
    const pitches = body.split("+").map(pitchName);
    if (pitches.length && pitches.every((p): p is string => p !== null))
      tokens.push({ kind: "note", pitches, beats });
  }
  return tokens;
}

export function formatStaffValue(tokens: readonly StaffToken[]) {
  return tokens
    .map((token) => {
      if (token.kind === "bar") return "|";
      const length = token.beats === 1 ? "" : `:${formatBeats(token.beats)}`;
      return (token.kind === "rest" ? "z" : token.pitches.join("+")) + length;
    })
    .join(" ");
}

/** Position on the staff counted in letter steps: C4 is 28, D4 29, C5 35. */
export function staffStep(pitch: string) {
  const note = Note.get(pitch);
  return (note.oct ?? 4) * 7 + LETTERS.indexOf(note.letter);
}

/** The note at a staff step, with the key signature's accidental. */
export function pitchAtStep(step: number, key: string | null | undefined) {
  const letter = LETTERS[((step % 7) + 7) % 7]!;
  return `${letter}${keySignature(key)[letter] ?? ""}${Math.floor(step / 7)}`;
}

/** Move a note by letter steps (up is positive), taking the key signature's accidental. */
export function moveByStep(
  pitch: string,
  steps: number,
  key: string | null | undefined,
) {
  return pitchAtStep(staffStep(pitch) + steps, key);
}

/** The written note on each clef's top line (on the grand staff, the treble staff's). */
export function topLine(clef: Clef | string | null | undefined) {
  return clefTopLine(clef === "grand" ? "treble" : clef);
}

/** The note a letter key means: in the key, in the octave nearest to `near` (or the staff's middle). */
export function letterNear(
  letter: string,
  near: string | null,
  clef: Clef | string | null | undefined,
  key: string | null | undefined,
) {
  const index = LETTERS.indexOf(letter.toUpperCase());
  const target = near ? staffStep(near) : staffStep(topLine(clef)) - 4;
  const octave = Math.round((target - index) / 7);
  return pitchAtStep(octave * 7 + index, key);
}

/**
 * The note a typed letter means: A to G, or with `names` "german" also H, B natural, and there B is B flat.
 * Null for any other key.
 */
export function typedLetter(key: string, names?: string | null) {
  const letter = key.toUpperCase();
  if (names === "german" && letter === "H") return { letter: "B", flat: false };
  if (!/^[A-G]$/.test(letter)) return null;
  return names === "german" && letter === "B"
    ? { letter, flat: true }
    : { letter };
}

/** The pitch a typed letter writes, near the last note; German B and H are B flat and B natural in any key. */
export function typedPitch(
  typed: { letter: string; flat?: boolean },
  ...where: [
    near: string | null,
    clef: Clef | string | null | undefined,
    key: string | null | undefined,
  ]
) {
  const pitch = letterNear(typed.letter, ...where);
  if (typed.flat) return withAccidental(pitch, "b");
  return typed.flat === false && Note.get(pitch).alt < 0
    ? withAccidental(pitch, "n")
    : pitch;
}

/** The same note with a sharp, flat or natural ("n"). */
export function withAccidental(pitch: string, accidental: "#" | "b" | "n") {
  const note = Note.get(pitch);
  return `${note.letter}${accidental === "n" ? "" : accidental}${note.oct}`;
}

const SPOKEN: Record<string, string> = {
  "#": " sharp",
  "##": " double sharp",
  b: " flat",
  bb: " double flat",
};

/** "F sharp 4": how a screen reader should say a note. */
export function speakPitch(pitch: string) {
  const note = Note.get(pitch);
  return `${note.letter}${SPOKEN[note.acc] ?? ""} ${note.oct}`;
}

/** "quarter", "dotted half", or "5 beats". */
export function lengthName(beats: number) {
  for (const { beats: base, name } of LENGTHS) {
    if (beats === base) return name;
    if (beats === base * 1.5) return `dotted ${name}`;
  }
  return `${formatBeats(beats)} beats`;
}

/** What a token is, said aloud: "E 4, quarter note", "C 4, E 4, G 4, half-note chord", "eighth rest". */
export function describeToken(token: StaffToken | undefined, rhythm = false) {
  if (!token) return "start of the staff";
  if (token.kind === "bar") return "bar line";
  const length = lengthName(token.beats);
  if (token.kind === "rest") return `${length} rest`;
  if (rhythm) return `${length} note`;
  if (token.pitches.length === 1)
    return `${speakPitch(token.pitches[0]!)}, ${length} note`;
  return `${token.pitches.map(speakPitch).join(", ")}, ${length}-note chord`;
}

/**
 * The tokens as ABC, spelled against the key signature the way a person writes music: a note
 * the key already sharpens gets no sign, a sign lasts until the bar line, and a natural cancels
 * the key. In rhythm mode every note sits on the single line.
 */
export function staffInputAbc(
  tokens: readonly StaffToken[],
  options: {
    clef?: Clef;
    key?: string;
    meter?: string;
    rhythm?: boolean;
    split?: string;
  } = {},
) {
  const key = options.key ?? "C";
  // The staff runs the full width, ending in an invisible rest: room to tap in the next note
  // (and an empty staff still has something to draw).
  const end = tokens.length ? "x2" : "x4";
  if (options.clef === "grand" && !options.rhythm) {
    // Two staves: each note on the treble staff from `split` (middle C) up, else on the bass staff,
    // with an invisible rest where the other staff has the only notes; a rest shows on both.
    const split = Note.midi(options.split ?? "C4") ?? 60;
    const voice = (high: boolean) => {
      const speller = keySpeller(key);
      const body = tokens.map((token): [string, number] | null => {
        if (token.kind === "bar") {
          speller.bar();
          return null;
        }
        if (token.kind === "rest") return ["z", token.beats];
        const notes = token.pitches
          .filter((p) => (Note.midi(p) ?? 60) >= split === high)
          .map((p) => speller.note(p));
        if (!notes.length) return ["x", token.beats];
        return [
          notes.length === 1 ? notes[0]! : `[${notes.join("")}]`,
          token.beats,
        ];
      });
      return [joinAbc(body), end].filter(Boolean).join(" ");
    };
    return `X:1\n%%stretchlast true\nM:${options.meter ?? "none"}\nL:1/4\n%%staves {RH LH}\nK:${key}\nV:RH clef=treble\n${voice(true)}\nV:LH clef=bass\n${voice(false)}`;
  }
  const speller = keySpeller(key);
  const spell = (pitch: string) => speller.note(pitch);
  const body = tokens.map((token): [string, number] | null => {
    if (token.kind === "bar") {
      speller.bar();
      return null;
    }
    if (token.kind === "rest") return ["z", token.beats];
    if (options.rhythm) return ["B", token.beats];
    const notes = token.pitches.map(spell);
    return [
      notes.length === 1 ? notes[0]! : `[${notes.join("")}]`,
      token.beats,
    ];
  });
  const clef = options.rhythm ? "perc stafflines=1" : abcClef(options.clef);
  return `X:1\n%%stretchlast true\nM:${options.meter ?? "none"}\nL:1/4\nK:${options.rhythm ? "C" : key} clef=${clef}\n${[joinAbc(body), end].filter(Boolean).join(" ")}`;
}

// ---------- key-signature mode ----------

/** The order sharps and flats are written in a key signature. */
export const SHARP_ORDER = "FCGDAEB";
export const FLAT_ORDER = "BEADGCF";
const SHARP_KEYS = ["C", "G", "D", "A", "E", "B", "F#", "C#"];
const FLAT_KEYS = ["C", "F", "Bb", "Eb", "Ab", "Db", "Gb", "Cb"];
const RELATIVE_MINOR: Record<string, string> = {
  C: "Am",
  G: "Em",
  D: "Bm",
  A: "F#m",
  E: "C#m",
  B: "G#m",
  "F#": "D#m",
  "C#": "A#m",
  F: "Dm",
  Bb: "Gm",
  Eb: "Cm",
  Ab: "Fm",
  Db: "Bbm",
  Gb: "Ebm",
  Cb: "Abm",
};

/** A key signature as written: letters with their sign, in the order written ("F#", "C#"). */
export type SignatureAccidental =
  `${"A" | "B" | "C" | "D" | "E" | "F" | "G"}${"#" | "b"}`;

/** Read a key-signature value ("F# C# G#"); anything else, and a letter written twice, is skipped. */
export function parseSignatureValue(
  text: string | null | undefined,
): SignatureAccidental[] {
  const seen = new Set<string>();
  const result: SignatureAccidental[] = [];
  for (const word of (text ?? "").split(/\s+/).filter(Boolean)) {
    const match = /^([A-Ga-g])([#b])$/.exec(word);
    if (!match) continue;
    const letter = match[1]!.toUpperCase();
    if (seen.has(letter)) continue;
    seen.add(letter);
    result.push(`${letter}${match[2]}` as SignatureAccidental);
  }
  return result;
}

/**
 * What a written key signature means: the major and minor key it is, or null for both when it
 * isn't one (signs out of order, sharps mixed with flats). An empty signature is C major.
 */
export function readSignature(accidentals: readonly string[]) {
  const sign = accidentals[0]?.[1] ?? "";
  const order = sign === "b" ? FLAT_ORDER : SHARP_ORDER;
  const inOrder =
    accidentals.length <= 7 &&
    accidentals.every((a, i) => a === `${order[i]}${sign}`);
  const major = inOrder
    ? (sign === "b" ? FLAT_KEYS : SHARP_KEYS)[accidentals.length]!
    : null;
  return {
    accidentals: [...accidentals],
    sharps: sign === "#" ? accidentals.length : 0,
    flats: sign === "b" ? accidentals.length : 0,
    /** Signs of one kind, in the usual order. */
    inOrder,
    key: major,
    minor: major ? RELATIVE_MINOR[major]! : null,
  };
}

/** The key signature to write for a key ("A" → F# C# G#; "Dm" → Bb). */
export function signatureForKey(key: string) {
  const signature = keySignature(key);
  const altered = Object.entries(signature).filter(
    ([, acc]) => acc === "#" || acc === "b",
  );
  const sign = altered[0]?.[1] ?? "";
  const order = sign === "b" ? FLAT_ORDER : SHARP_ORDER;
  return [...order]
    .filter((letter) => signature[letter] === sign && sign)
    .map((letter) => `${letter}${sign}` as SignatureAccidental);
}

/** "F sharp, C sharp": a signature said aloud. */
export function describeSignature(accidentals: readonly string[]) {
  if (!accidentals.length) return "no sharps or flats";
  return accidentals.map((a) => `${a[0]}${SPOKEN[a[1]!]}`).join(", ");
}

/** An empty staff showing the signature, signs in the order written, each in its usual place for the clef. */
export function signatureAbc(accidentals: readonly string[], clef?: Clef) {
  const signs = accidentals
    .map((a) => `${a[1] === "#" ? "^" : "_"}${a[0]!.toLowerCase()}`)
    .join(" ");
  if (clef === "grand")
    return `X:1\n%%stretchlast true\nM:none\nL:1/4\n%%staves {RH LH}\nK:C exp ${signs}\nV:RH clef=treble\nx4\nV:LH clef=bass\nx4`;
  return `X:1\n%%stretchlast true\nM:none\nL:1/4\nK:C exp ${signs} clef=${abcClef(clef)}\nx4`;
}
