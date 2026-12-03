/** Pure helpers for <lab-lanes> (no DOM), so they can be tested in Node. */

export interface LaneItem {
  /** Seconds from the start of the media (or of the clock). */
  time: number;
  /** When it stops; without one it lasts until the next item. */
  end?: number;
  text: string;
}

export interface Lane {
  name: string;
  items: LaneItem[];
}

/** Clean lanes given by a tool: items with a time and some text, in time order. */
export function readLanes(lanes: readonly { name?: string; items?: readonly Partial<LaneItem>[] }[]): Lane[] {
  return lanes.map((lane, i) => ({
    name: String(lane.name ?? `Lane ${i + 1}`).slice(0, 40),
    items: (lane.items ?? [])
      .filter((item): item is LaneItem => typeof item.time === "number" && Number.isFinite(item.time) && item.time >= 0 && typeof item.text === "string")
      .map((item) => ({ time: item.time, ...(typeof item.end === "number" && item.end > item.time ? { end: item.end } : {}), text: item.text.slice(0, 200) }))
      .sort((a, b) => a.time - b.time),
  }));
}

/** When an item stops: its own end, the next item's time, or `fallback` seconds after it. */
export function itemEnd(items: readonly LaneItem[], index: number, fallback = 4) {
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
export function timeNow(state: { time: number; playing: boolean; rate?: number }, reportedAt: number, now: number) {
  if (!state.playing) return state.time;
  return state.time + ((now - reportedAt) / 1000) * (state.rate ?? 1);
}

/** "1:05" (or "1:05.2" with tenths): how a time is said and shown. */
export function formatTime(seconds: number, tenths = false) {
  const whole = Math.max(0, seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole - minutes * 60;
  const secs = tenths ? rest.toFixed(1).padStart(4, "0") : String(Math.floor(rest)).padStart(2, "0");
  return `${minutes}:${secs}`;
}
