import { parseMusicXml, readScoreText } from "../../excerpts/musicxml";
import type { OwnedRecord, RecordRepository } from "../records";

/**
 * Score files attached to a lesson: the MusicXML a teacher or student exported from MuseScore,
 * Sibelius, Finale or Dorico, shown whole on the lesson page. Kept on this device only (IndexedDB),
 * signed in or not: a score can be several megabytes, more than an account's synced records hold.
 */
export interface ScoreRecord extends OwnedRecord {
  lessonId: string;
  /** The piece's own title, or the file name without its extension. */
  title: string;
  fileName: string;
  /** The MusicXML text (unzipped when the file was .mxl). */
  xml: string;
  createdAt: number;
}

/** Scores a lesson can hold. */
export const LESSON_SCORE_MAX = 5;

/** Read a chosen file into a score for `lessonId`; throws a plain-language Error when it isn't MusicXML. */
export async function scoreFromFile(
  ownerId: string,
  lessonId: string,
  file: { name: string; size?: number; arrayBuffer(): Promise<ArrayBuffer> },
): Promise<ScoreRecord> {
  const xml = await readScoreText(file);
  let title = "";
  try {
    const parsed = parseMusicXml(
      xml,
      file.name.replace(/\.(musicxml|xml|mxl)$/i, "") || undefined,
    );
    if (!parsed.parts.length) throw new Error("no parts");
    title = parsed.title;
  } catch {
    throw new Error(
      "That file isn't a MusicXML score. Export MusicXML (.musicxml or .mxl) from your notation program and choose that.",
    );
  }
  const now = Date.now();
  return {
    id: `score-${crypto.randomUUID().slice(0, 12)}`,
    ownerId,
    updatedAt: now,
    createdAt: now,
    lessonId,
    title: title.slice(0, 120),
    fileName: file.name.slice(0, 200),
    xml,
  };
}

/** A lesson's scores, oldest first. */
export async function lessonScores(
  scores: RecordRepository<ScoreRecord>,
  lessonId: string,
) {
  return (await scores.list())
    .filter((score) => score.lessonId === lessonId)
    .sort((a, b) => a.createdAt - b.createdAt);
}
