import {
  ANALYZE_LIMITS,
  type CarryOn,
  type ChordAnalysis,
  type StemSource,
  type TranscribedNote,
  type Transcription,
} from "@practice-lab/protocol";
import { songMap, songScore, toMusicXML } from "@practice-lab/sdk/song";

/**
 * A song written down by the app itself, once the musician has left Song Studio's page and the tool is gone. It asks
 * for the same things in the same order as the tool does (templates/song-studio.html: `listen`, `hearNamed`,
 * `hearNotes`, `write`), so the tool finds every answer ready when the song is opened again. Change both together.
 */

export interface SongAsks {
  analyze(range: {
    from: number;
    to: number;
    stem?: StemSource;
  }): Promise<ChordAnalysis>;
  transcribe(range: {
    from: number;
    to: number;
    stem?: StemSource;
    lines?: boolean;
    instruments?: CarryOn["instruments"];
    models?: CarryOn["models"];
  }): Promise<Transcription>;
}

interface Parted {
  melody: readonly TranscribedNote[];
  other: readonly TranscribedNote[];
  bass: readonly TranscribedNote[];
  drums: NonNullable<Transcription["drums"]>;
  instruments?: {
    id: string;
    with?: readonly string[];
    notes: readonly TranscribedNote[];
  }[];
  /** The beats and bar lines the note service heard. */
  heard?: NonNullable<Transcription["grid"]>;
}

export interface HeardSong {
  /** A piano alone, written by the service: the beats it heard, which the page's bars come from. */
  piano?: { beats: readonly number[]; downbeats: readonly number[] };
  analysis: ChordAnalysis | null;
  notes: readonly TranscribedNote[];
  lines?: Transcription["lines"];
  parted?: Parted;
  /** Separated, with no voice and no drums: one instrument. */
  single: boolean;
  /** What went wrong on the way, when something was written all the same. */
  trouble: string;
}

/** A part under this holds nothing (about 30 dB under the recording), as in the tool. */
const QUIET = 0.03;
/** Fewer notes than this are strays, as in the tool. */
const FEW = 8;
const BASSES = ["electric_bass", "acoustic_bass", "contrabass"];
const LEADS = [
  "voice",
  "flutes",
  "soprano_and_alto_sax",
  "tenor_sax",
  "trumpet",
  "clarinet",
  "violin",
  "synth_lead",
  "trombone",
  "chromatic_percussion",
  "cello",
];

const words = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/**
 * The instruments named, each on its own, and the page's own lines from them. Every one of `band` is there, with
 * no notes when none were heard, unless its notes are on another's staff (`with`).
 */
function namedLines(heard: Transcription, band: readonly string[]): Parted {
  const byName = new Map(
    (heard.parts ?? []).map((part) => [part.instrument, part.notes]),
  );
  const has = (id: string) => (byName.get(id) ?? []).length >= FEW;
  const lead = LEADS.find(has);
  const bass: TranscribedNote[] = [];
  const other: TranscribedNote[] = [];
  for (const [id, list] of byName)
    if (id !== lead) (BASSES.includes(id) ? bass : other).push(...list);
  const byTime = (a: TranscribedNote, b: TranscribedNote) =>
    a.time - b.time || a.midi - b.midi;
  return {
    melody: lead ? byName.get(lead)! : [],
    bass: bass.sort(byTime),
    other: other.sort(byTime),
    drums: heard.drums ?? [],
    instruments: staves(heard, band),
    ...(heard.grid ? { heard: heard.grid } : {}),
  };
}

function staves(
  heard: Transcription,
  band: readonly string[],
): NonNullable<Parted["instruments"]> {
  const parts = heard.parts ?? [];
  const sharing = parts.flatMap((part) => part.with ?? []);
  const own = new Map(parts.map((part) => [part.instrument, part]));
  return [...new Set([...band, ...own.keys()])]
    .filter((id) => !sharing.includes(id))
    .map((id) => {
      const part = own.get(id);
      return {
        id,
        ...(part?.with?.length ? { with: part.with } : {}),
        notes: part?.notes ?? [],
      };
    });
}

export async function hearSong(
  plan: CarryOn,
  separated: boolean,
  duration: number,
  asks: SongAsks,
): Promise<HeardSong> {
  const range = { from: 0, to: Math.min(duration, ANALYZE_LIMITS.maxSeconds) };
  let trouble = "";
  const analysis = await asks.analyze(range).catch((error: unknown) => {
    trouble = words(error);
    return null;
  });
  const whole = async (single: boolean): Promise<HeardSong> => {
    const { notes, lines } = await asks.transcribe({ ...range, lines: true });
    return { analysis, notes, lines, single, trouble };
  };

  // A piano page they had the recording sent for: the notes the service wrote, else the device's own.
  if (plan.whole && plan.instruments?.length)
    try {
      const heard = await asks.transcribe({
        ...range,
        instruments: plan.instruments,
      });
      if (heard.notes.length)
        return {
          analysis,
          notes: heard.notes,
          piano: heard.grid ?? { beats: [], downbeats: [] },
          single: false,
          trouble,
        };
    } catch (error) {
      trouble = words(error);
    }
  if (plan.instruments?.length && !plan.whole)
    try {
      const parted = namedLines(
        await asks.transcribe({
          ...range,
          instruments: plan.instruments,
          ...(separated && plan.models ? { models: plan.models } : {}),
        }),
        plan.instruments,
      );
      const notes = [...parted.melody, ...parted.bass];
      if (notes.length || parted.other.length)
        return { analysis, notes, parted, single: false, trouble };
    } catch (error) {
      trouble = words(error);
    }
  if (!separated || plan.whole) return whole(false);

  const levels: Partial<Record<StemSource, number>> = {};
  const part = async (stem: StemSource) => {
    const heard = await asks.transcribe({ ...range, stem, lines: true });
    levels[stem] = heard.level;
    return heard.lines?.solo ?? heard.notes;
  };
  const vocals = await part("vocals");
  const kit = await asks.analyze({ ...range, stem: "drums" }).catch(() => null);
  if ((levels.vocals ?? 1) < QUIET && (kit?.level ?? 1) < QUIET)
    return whole(true);
  const other = await part("other");
  const bass = await part("bass");
  const sung = vocals.length >= Math.max(FEW, other.length / 6);
  const melody = sung ? vocals : other;
  return {
    analysis,
    notes: [...melody, ...bass],
    parted: {
      melody,
      other: sung && other.length >= FEW ? other : [],
      bass,
      drums: kit?.drums ?? [],
    },
    single: false,
    trouble,
  };
}

/** The full score as MusicXML, as a new song's page has it; null when there is nothing to write. */
export function scoreOf(heard: HeardSong, plan: CarryOn): string | null {
  const { analysis, notes, lines, single } = heard;
  const parted = plan.whole ? undefined : heard.parted;
  const map = analysis && songMap(analysis);
  const score = songScore(notes, analysis, map, {
    title: plan.title || "Song",
    layout: single && plan.layout === "auto" ? "chords" : plan.layout,
    strums: plan.strums,
    ...(heard.piano ? { piano: heard.piano } : {}),
    ...(parted
      ? {
          ...(parted.instruments ? { instruments: parted.instruments } : {}),
          melodyNotes: parted.melody,
          bassNotes: parted.bass,
          ...(parted.other.length ? { otherNotes: parted.other } : {}),
          drums: parted.drums,
          ...(parted.heard ? { heard: parted.heard } : {}),
        }
      : lines
        ? { lines }
        : {}),
  });
  return score.bars && score.parts.some((p) => p.notes.length)
    ? toMusicXML(score)
    : null;
}
