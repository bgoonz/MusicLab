import type { DrillSource } from "./routines";
import type { OwnedRecord } from "./records";

/**
 * Repertoire and practice benchmarks (backlog). A piece has sections, each with a target tempo, a
 * note, an optional drill (a template or one of your tools) and a log of benchmark takes: the
 * tempo you played it cleanly at, on a date. From the log, the app estimates when you'll reach the
 * target. Stored like routines: IndexedDB for guests, users/{uid}/pieces when signed in.
 */

export interface TempoEntry {
  /** YYYY-MM-DD */
  date: string;
  bpm: number;
  /** "clean", "two slips in bar 12"… */
  note: string;
}

export interface PieceSection {
  id: string;
  name: string;
  targetBpm: number | null;
  note: string;
  drill: DrillSource | null;
  log: TempoEntry[];
}

export interface PieceRecord extends OwnedRecord {
  title: string;
  composer: string;
  notes: string;
  sections: PieceSection[];
  createdAt: number;
}

export const REPERTOIRE_LIMITS = { title: 120, composer: 80, notes: 4000, sections: 40, log: 200, note: 300 } as const;

const shortId = () => crypto.randomUUID().slice(0, 8);

export function newPiece(ownerId: string, title: string, composer = ""): PieceRecord {
  const now = Date.now();
  return {
    id: `piece-${crypto.randomUUID().slice(0, 12)}`,
    ownerId,
    title: title.trim().slice(0, REPERTOIRE_LIMITS.title) || "Untitled piece",
    composer: composer.trim().slice(0, REPERTOIRE_LIMITS.composer),
    notes: "",
    sections: [newSection("Whole piece")],
    createdAt: now,
    updatedAt: now,
  };
}

export function newSection(name: string, targetBpm: number | null = null): PieceSection {
  return { id: shortId(), name: name.trim().slice(0, 80) || "Section", targetBpm, note: "", drill: null, log: [] };
}

/** Add a benchmark take, keeping the log in date order and within its limit (pure). */
export function logTempo(section: PieceSection, entry: TempoEntry): PieceSection {
  const bpm = Math.round(entry.bpm);
  if (!Number.isFinite(bpm) || bpm < 20 || bpm > 400) return section;
  const log = [...section.log, { date: entry.date, bpm, note: entry.note.trim().slice(0, REPERTOIRE_LIMITS.note) }]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-REPERTOIRE_LIMITS.log);
  return { ...section, log };
}

const dayNumber = (date: string) => Math.round(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000);

export type Estimate =
  | { kind: "reached"; bpm: number }
  | { kind: "eta"; days: number; perWeek: number; latest: number }
  | { kind: "flat"; latest: number }
  | { kind: "not-enough" };

/**
 * When will this section reach its target? A straight line through the best tempo of each day in
 * the last `window` days of the log; the days left until it crosses the target. Needs takes on at
 * least two different days.
 */
export function estimateTarget(section: PieceSection, today: string, window = 42): Estimate {
  const target = section.targetBpm;
  const latestEntry = section.log.at(-1);
  if (!latestEntry) return { kind: "not-enough" };
  const best = Math.max(...section.log.map((e) => e.bpm));
  if (target !== null && best >= target) return { kind: "reached", bpm: best };
  if (target === null) return { kind: "not-enough" };
  const from = dayNumber(today) - window;
  const perDay = new Map<number, number>();
  for (const entry of section.log) {
    const day = dayNumber(entry.date);
    if (day >= from) perDay.set(day, Math.max(perDay.get(day) ?? 0, entry.bpm));
  }
  const points = [...perDay].sort((a, b) => a[0] - b[0]);
  if (points.length < 2) return { kind: "not-enough" };
  const n = points.length;
  const meanX = points.reduce((s, [x]) => s + x, 0) / n;
  const meanY = points.reduce((s, [, y]) => s + y, 0) / n;
  const sxx = points.reduce((s, [x]) => s + (x - meanX) ** 2, 0);
  const slope = sxx === 0 ? 0 : points.reduce((s, [x, y]) => s + (x - meanX) * (y - meanY), 0) / sxx;
  const latest = points.at(-1)![1];
  if (slope <= 0.05) return { kind: "flat", latest };
  // From today, along the trend line.
  const now = meanY + slope * (dayNumber(today) - meanX);
  return { kind: "eta", days: Math.max(1, Math.ceil((target - now) / slope)), perWeek: Math.round(slope * 7 * 10) / 10, latest };
}

export function describeEstimate(estimate: Estimate, targetBpm: number | null): string {
  switch (estimate.kind) {
    case "reached": return `Target reached (${estimate.bpm} BPM).`;
    case "eta": return `About ${estimate.days} ${estimate.days === 1 ? "day" : "days"} to ${targetBpm} BPM at your recent pace (+${estimate.perWeek} BPM a week).`;
    case "flat": return `Holding at about ${estimate.latest} BPM lately. Try a smaller step, or slower and cleaner.`;
    case "not-enough": return targetBpm === null ? "Set a target tempo to get an estimate." : "Log a clean tempo on two different days to get an estimate.";
  }
}
