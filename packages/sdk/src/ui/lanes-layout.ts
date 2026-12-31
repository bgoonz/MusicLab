/** Pure helpers for <lab-lanes> (no DOM), so they can be tested in Node. */

export interface LaneItem {
  /** Seconds from the start of the media (or of the clock). */
  time: number;
  /** When it stops; without one it lasts until the next item. */
  end?: number;
  text: string;
  /** Optional per-word times for a lyric line (seconds, like `time`): each word lights as it's sung. */
  words?: LaneWord[];
}

export interface LaneWord {
  time: number;
  text: string;
}

type ItemInput = Partial<Omit<LaneItem, "words">> & {
  words?: readonly Partial<LaneWord>[];
};

/** Clean per-word times: words with a time and some text, in time order; none if there are none. */
function readWords(words: unknown): LaneWord[] | undefined {
  if (!Array.isArray(words)) return undefined;
  const clean = (words as Partial<LaneWord>[])
    .filter(
      (word): word is LaneWord =>
        !!word &&
        typeof word.time === "number" &&
        Number.isFinite(word.time) &&
        word.time >= 0 &&
        typeof word.text === "string" &&
        word.text.trim() !== "",
    )
    .slice(0, 200)
    .map((word) => ({ time: word.time, text: word.text.trim().slice(0, 50) }))
    .sort((a, b) => a.time - b.time);
  return clean.length ? clean : undefined;
}

export interface Lane {
  name: string;
  items: LaneItem[];
}

/** Clean lanes given by a tool: items with a time and some text, in time order. */
export function readLanes(
  lanes: readonly { name?: string; items?: readonly ItemInput[] }[],
): Lane[] {
  return lanes.map((lane, i) => ({
    name: String(lane.name ?? `Lane ${i + 1}`).slice(0, 40),
    items: (lane.items ?? [])
      .flatMap((item): LaneItem[] => {
        if (
          typeof item.time !== "number" ||
          !Number.isFinite(item.time) ||
          item.time < 0
        )
          return [];
        const words = readWords(item.words);
        // A lyric line given only as timed words reads as those words.
        const text =
          typeof item.text === "string"
            ? item.text
            : words?.map((word) => word.text).join(" ");
        if (text === undefined) return [];
        return [
          {
            time: item.time,
            ...(typeof item.end === "number" && item.end > item.time
              ? { end: item.end }
              : {}),
            text: text.slice(0, 200),
            ...(words ? { words } : {}),
          },
        ];
      })
      .sort((a, b) => a.time - b.time),
  }));
}

/** A copy of an item that shares nothing with it (its words included). */
export function copyItem(item: LaneItem): LaneItem {
  return {
    ...item,
    ...(item.words ? { words: item.words.map((word) => ({ ...word })) } : {}),
  };
}

/** Move an item, its words with it, to a new start time. */
export function moveItem(item: LaneItem, time: number) {
  const shift = time - item.time;
  item.time = time;
  if (item.words)
    for (const word of item.words)
      word.time = Math.max(0, Math.round((word.time + shift) * 100) / 100);
}

/** The word being sung at `time` within a line: the last one to have started, or -1 before the first. */
export function currentWord(
  words: readonly LaneWord[] | undefined,
  time: number,
) {
  if (!words) return -1;
  for (let i = words.length - 1; i >= 0; i--)
    if (words[i]!.time <= time) return i;
  return -1;
}

/** When an item stops: its own end, the next item's time, or `fallback` seconds after it. */
export function itemEnd(
  items: readonly LaneItem[],
  index: number,
  fallback = 4,
) {
  const item = items[index]!;
  return item.end ?? items[index + 1]?.time ?? item.time + fallback;
}

/** The item sounding at `time`, or -1. */
export function currentIndex(items: readonly LaneItem[], time: number) {
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i]!.time <= time) return time < itemEnd(items, i) ? i : -1;
  }
  return -1;
}

/**
 * The player's time now, between its updates (a few a second): its last reported time, moved on by
 * the time since at its speed while it plays.
 */
export function timeNow(
  state: { time: number; playing: boolean; rate?: number },
  reportedAt: number,
  now: number,
) {
  if (!state.playing) return state.time;
  return state.time + ((now - reportedAt) / 1000) * (state.rate ?? 1);
}

/** "1:05" (or "1:05.2" with tenths): how a time is said and shown. */
export function formatTime(seconds: number, tenths = false) {
  // Tenths are rounded before the minutes are taken out: 59.96 is 1:00.0, never 0:60.0.
  const whole = Math.max(0, tenths ? Math.round(seconds * 10) / 10 : seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole - minutes * 60;
  const secs = tenths
    ? rest.toFixed(1).padStart(4, "0")
    : String(Math.floor(rest)).padStart(2, "0");
  return `${minutes}:${secs}`;
}
