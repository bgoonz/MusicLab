/**
 * The music behind <lab-staff-input>, with no DOM: reading and writing its value, moving notes by
 * step in a key, spelling them in ABC against the key signature, and saying them aloud.
 *
 * The value is the same text <lab-staff> and <lab-score> take, with an optional length after a
 * colon, in beats (quarter notes): "E4 F#4:2 C4+E4+G4:1/2 z | D4:3/2". No length means one beat.
 */
import { AbcNotation, Key, Note } from "tonal";
import { abcClef, abcLength, formatLength as formatBeats, parseLength as parseBeats, type Clef } from "../notation";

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
    if (pitches.length && pitches.every((p): p is string => p !== null)) tokens.push({ kind: "note", pitches, beats });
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

/** The accidental the key signature gives each letter: { F: "#" } in G major. */
export function keySignature(key: string | null | undefined): Record<string, string> {
  const match = /^([A-G][#b]?)(m|min|minor)?$/.exec((key ?? "C").trim());
  const tonic = match?.[1] ?? "C";
  const scale: readonly string[] = match?.[2] ? Key.minorKey(tonic).natural.scale : Key.majorKey(tonic).scale;
  const signature: Record<string, string> = {};
  for (const name of scale) signature[name[0]!] = name.slice(1);
  return signature;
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
export function moveByStep(pitch: string, steps: number, key: string | null | undefined) {
  return pitchAtStep(staffStep(pitch) + steps, key);
}

/** The written note on each clef's top line. */
export function topLine(clef: Clef | string | null | undefined) {
  switch (clef) {
    case "bass": return "A3";
    case "alto": return "G4";
    case "tenor": return "E4";
    default: return "F5"; // treble, treble-8 (drawn where treble is) and percussion
  }
}

/** The note a letter key means: in the key, in the octave nearest to `near` (or the staff's middle). */
export function letterNear(letter: string, near: string | null, clef: Clef | string | null | undefined, key: string | null | undefined) {
  const index = LETTERS.indexOf(letter.toUpperCase());
  const target = near ? staffStep(near) : staffStep(topLine(clef)) - 4;
  const octave = Math.round((target - index) / 7);
  return pitchAtStep(octave * 7 + index, key);
}

/** The same note with a sharp, flat or natural ("n"). */
export function withAccidental(pitch: string, accidental: "#" | "b" | "n") {
  const note = Note.get(pitch);
  return `${note.letter}${accidental === "n" ? "" : accidental}${note.oct}`;
}

const SPOKEN: Record<string, string> = { "#": " sharp", "##": " double sharp", b: " flat", bb: " double flat" };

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
  if (token.pitches.length === 1) return `${speakPitch(token.pitches[0]!)}, ${length} note`;
  return `${token.pitches.map(speakPitch).join(", ")}, ${length}-note chord`;
}

const ABC_ACCIDENTAL: Record<string, string> = { "": "=", "#": "^", "##": "^^", b: "_", bb: "__" };

/**
 * The tokens as ABC, spelled against the key signature the way a person writes music: a note
 * the key already sharpens gets no sign, a sign lasts until the bar line, and a natural cancels
 * the key. In rhythm mode every note sits on the single line.
 */
export function staffInputAbc(tokens: readonly StaffToken[], options: { clef?: Clef; key?: string; meter?: string; rhythm?: boolean } = {}) {
  const key = options.key ?? "C";
  const signature = keySignature(key);
  let inBar = new Map<string, string>();
  const spell = (pitch: string) => {
    const note = Note.get(pitch);
    const place = `${note.letter}${note.oct}`;
    const current = inBar.get(place) ?? signature[note.letter] ?? "";
    inBar.set(place, note.acc);
    return (note.acc === current ? "" : ABC_ACCIDENTAL[note.acc] ?? "") + AbcNotation.scientificToAbcNotation(place);
  };
  const body = tokens.map((token) => {
    if (token.kind === "bar") {
      inBar = new Map();
      return "|";
    }
    const length = abcLength(token.beats);
    if (token.kind === "rest") return `z${length}`;
    if (options.rhythm) return `B${length}`;
    const notes = token.pitches.map(spell);
    return (notes.length === 1 ? notes[0] : `[${notes.join("")}]`) + length;
  });
  const clef = options.rhythm ? "perc stafflines=1" : abcClef(options.clef);
  // The staff runs the full width, ending in an invisible rest: room to tap in the next note
  // (and an empty staff still has something to draw).
  return `X:1\n%%stretchlast true\nM:${options.meter ?? "none"}\nL:1/4\nK:${options.rhythm ? "C" : key} clef=${clef}\n${[...body, body.length ? "x2" : "x4"].join(" ")}`;
}
