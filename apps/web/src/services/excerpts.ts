import { LIMITS_EXCERPT, type Excerpt } from "@practice-lab/protocol";
import { excerptFrom, type ParsedPart } from "../excerpts/musicxml";
import type { OwnedRecord } from "./records";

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

/** Keep a part small enough to store: whole when it fits, otherwise just the chosen measures. */
export function storablePart(part: ParsedPart, from: number, to: number): { source: ParsedPart; from: number; to: number } {
  if (part.measures.length <= LIMITS_EXCERPT.measures && part.notes.length <= LIMITS_EXCERPT.notes) return { source: part, from, to };
  const base = part.measures[from]!.start;
  const end = part.measures[to]!.start + part.measures[to]!.length;
  return {
    source: {
      ...part,
      measures: part.measures.slice(from, to + 1).map((m) => ({ ...m, start: m.start - base })),
      notes: part.notes.filter((n) => n.measure >= from && n.measure <= to).map((n) => ({ ...n, start: n.start - base, measure: n.measure - from })),
      tempoMarks: [...part.tempoMarks.filter((m) => m.start <= base).slice(-1).map((m) => ({ ...m, start: 0 })), ...part.tempoMarks.filter((m) => m.start > base && m.start < end).map((m) => ({ ...m, start: m.start - base }))],
    },
    from: 0,
    to: to - from,
  };
}

export function newExcerptRecord(ownerId: string, fields: { title: string; pieceTitle: string; fileName: string; part: ParsedPart; from: number; to: number }): ExcerptRecord {
  const now = Date.now();
  const stored = storablePart(fields.part, fields.from, fields.to);
  return {
    id: `excerpt-${crypto.randomUUID().slice(0, 12)}`, ownerId, updatedAt: now, createdAt: now,
    title: fields.title.trim().slice(0, 120) || fields.pieceTitle, pieceTitle: fields.pieceTitle.slice(0, 120), fileName: fields.fileName.slice(0, 200),
    ...stored,
  };
}

/** What a tool receives. */
export function toExcerpt(record: ExcerptRecord): Excerpt {
  return excerptFrom(record.source, record.title, record.from, record.to);
}

/** "bars 3–10" using the measure numbers printed in the piece. */
export function barsLabel(record: Pick<ExcerptRecord, "source" | "from" | "to">) {
  const first = record.source.measures[record.from]?.number ?? String(record.from + 1);
  const last = record.source.measures[record.to]?.number ?? String(record.to + 1);
  return first === last ? `bar ${first}` : `bars ${first}–${last}`;
}
