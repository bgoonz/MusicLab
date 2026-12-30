import { LIMITS_EXCERPT, type Excerpt } from "@practice-lab/protocol";
import { excerptFrom, type ParsedPart } from "../../excerpts/musicxml";
import type { OwnedRecord } from "../records";

/**
 * Score excerpts: a line of music the musician imported (MusicXML) and the bars they chose. Tools
 * that declare "excerpt": true get it as lab.excerpt. Stored like routines: on the device for the
 * guest, users/{uid}/excerpts when signed in.
 */
export interface ExcerptRecord extends OwnedRecord {
  /** What the musician calls it, e.g. "Bach Minuet, bars 1–8". */
  title: string;
  /** The piece's own title and the file it came from. */
  pieceTitle: string;
  fileName: string;
  /** The part (or staff) chosen, with all its measures (or just the chosen ones for very long parts). */
  source: ParsedPart;
  /** Chosen measures: indexes into source.measures, inclusive. */
  from: number;
  to: number;
  createdAt: number;
}

/**
 * Roughly how many bytes Firestore counts for a value (its documented sizes: a string is its UTF-8
 * length + 1, a number 8, a boolean or null 1, a map its keys + 1 each plus its values, an array its values).
 */
export function firestoreSize(value: unknown): number {
  if (value === null || value === undefined || typeof value === "boolean")
    return 1;
  if (typeof value === "number") return 8;
  if (typeof value === "string")
    return new TextEncoder().encode(value).length + 1;
  if (Array.isArray(value))
    return value.reduce((sum: number, item) => sum + firestoreSize(item), 0);
  if (typeof value === "object") {
    let size = 0;
    for (const [key, item] of Object.entries(value))
      if (item !== undefined) size += key.length + 1 + firestoreSize(item);
    return size;
  }
  return 8;
}

/** Room for the part in an excerpt document: Firestore's limit is 1 MiB, less the titles and the rest. */
export const EXCERPT_PART_BYTES = 1_000_000;

/** Keep a part small enough to store: whole when it fits, otherwise just the chosen measures. */
export function storablePart(
  part: ParsedPart,
  from: number,
  to: number,
): { source: ParsedPart; from: number; to: number } {
  const fitsCounts =
    part.measures.length <= LIMITS_EXCERPT.measures &&
    part.notes.length <= LIMITS_EXCERPT.notes;
  // A long tab part can be within the counts and still too big for one Firestore document.
  if (fitsCounts && firestoreSize(part) <= EXCERPT_PART_BYTES)
    return { source: part, from, to };
  const chosen = chosenMeasures(part, from, to);
  if (firestoreSize(chosen.source) > EXCERPT_PART_BYTES) {
    throw new Error(
      "Those bars hold too much music to save in one passage. Choose fewer bars and try again.",
    );
  }
  return chosen;
}

function chosenMeasures(
  part: ParsedPart,
  from: number,
  to: number,
): { source: ParsedPart; from: number; to: number } {
  const base = part.measures[from]!.start;
  const end = part.measures[to]!.start + part.measures[to]!.length;
  return {
    source: {
      ...part,
      measures: part.measures
        .slice(from, to + 1)
        .map((m) => ({ ...m, start: m.start - base })),
      notes: part.notes
        .filter((n) => n.measure >= from && n.measure <= to)
        .map((n) => ({
          ...n,
          start: n.start - base,
          measure: n.measure - from,
        })),
      tempoMarks: [
        ...part.tempoMarks
          .filter((m) => m.start <= base)
          .slice(-1)
          .map((m) => ({ ...m, start: 0 })),
        ...part.tempoMarks
          .filter((m) => m.start > base && m.start < end)
          .map((m) => ({ ...m, start: m.start - base })),
      ],
    },
    from: 0,
    to: to - from,
  };
}

export function newExcerptRecord(
  ownerId: string,
  fields: {
    title: string;
    pieceTitle: string;
    fileName: string;
    part: ParsedPart;
    from: number;
    to: number;
  },
): ExcerptRecord {
  const now = Date.now();
  const stored = storablePart(fields.part, fields.from, fields.to);
  return {
    id: `excerpt-${crypto.randomUUID().slice(0, 12)}`,
    ownerId,
    updatedAt: now,
    createdAt: now,
    title: fields.title.trim().slice(0, 120) || fields.pieceTitle,
    pieceTitle: fields.pieceTitle.slice(0, 120),
    fileName: fields.fileName.slice(0, 200),
    ...stored,
  };
}

/** What a tool receives. */
export function toExcerpt(record: ExcerptRecord): Excerpt {
  return excerptFrom(record.source, record.title, record.from, record.to);
}

/** "bars 3–10" using the measure numbers printed in the piece. */
export function barsLabel(
  record: Pick<ExcerptRecord, "source" | "from" | "to">,
) {
  const first =
    record.source.measures[record.from]?.number ?? String(record.from + 1);
  const last =
    record.source.measures[record.to]?.number ?? String(record.to + 1);
  return first === last ? `bar ${first}` : `bars ${first}–${last}`;
}
