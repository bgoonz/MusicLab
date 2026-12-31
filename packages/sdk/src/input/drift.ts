/**
 * How a player's time moved while the click was silent: the opening most metronome trainers leave
 * (they mute bars to expose drift, then don't measure it). Pure, so it's unit-tested.
 */

export interface DriftBeat {
  /** Audio time the beat was due. */
  time: number;
  /** True while the click (or band) was silent. */
  silent?: boolean;
}

export interface DriftResult {
  /** Each beat with the nearest played time's offset in ms (+ late, − early), or null if none was near. */
  beats: { time: number; silent: boolean; offsetMs: number | null }[];
  /** Over the silent beats: average offset, how the offset changed per beat, and how many were played. */
  silent: {
    meanMs: number | null;
    msPerBeat: number | null;
    played: number;
    total: number;
  };
  /** The offset on the first sounding beat after a silent stretch: where the player was when the click came back. */
  returnMs: number | null;
  /** "rushing" (getting earlier), "dragging" (getting later) or "steady", from the silent beats. */
  tendency: "rushing" | "dragging" | "steady" | null;
}

/**
 * Score drift: `beats` are the expected beat times (mark the muted ones `silent`), `played` the
 * player's times (taps, mic onsets, MIDI notes), all on the audio clock. Each beat takes the nearest
 * unused played time within `windowMs` (default 200 ms). `steadyMs` (default 10 ms per beat) is how
 * much change per beat still counts as steady.
 */
export function drift(
  beats: readonly DriftBeat[],
  played: readonly number[],
  options: { windowMs?: number; steadyMs?: number } = {},
): DriftResult {
  const windowMs = options.windowMs ?? 200;
  const steadyMs = options.steadyMs ?? 10;
  const sorted = [...beats].sort((a, b) => a.time - b.time);
  const taken = new Set<number>();
  const scored = sorted.map((beat) => {
    let best = -1;
    for (let i = 0; i < played.length; i++) {
      if (taken.has(i)) continue;
      const off = Math.abs(played[i]! - beat.time) * 1000;
      if (
        off <= windowMs &&
        (best < 0 || off < Math.abs(played[best]! - beat.time) * 1000)
      )
        best = i;
    }
    if (best >= 0) taken.add(best);
    return {
      time: beat.time,
      silent: Boolean(beat.silent),
      offsetMs:
        best < 0 ? null : Math.round((played[best]! - beat.time) * 1000),
    };
  });

  const silentBeats = scored.filter((b) => b.silent);
  // Each silent stretch on its own: the click between two of them puts the player back.
  const stretches: { index: number; offset: number }[][] = [];
  scored.forEach((beat, index) => {
    if (!beat.silent) return;
    if (!scored[index - 1]?.silent) stretches.push([]);
    if (beat.offsetMs !== null)
      stretches.at(-1)!.push({ index, offset: beat.offsetMs });
  });
  const hits = stretches.flat();
  const meanMs = hits.length
    ? Math.round(hits.reduce((sum, b) => sum + b.offset, 0) / hits.length)
    : null;
  // Least-squares slope of offset against beat number, within the stretches together.
  let num = 0;
  let den = 0;
  for (const stretch of stretches) {
    const mx = stretch.reduce((s, b) => s + b.index, 0) / stretch.length;
    const my = stretch.reduce((s, b) => s + b.offset, 0) / stretch.length;
    for (const b of stretch) {
      num += (b.index - mx) * (b.offset - my);
      den += (b.index - mx) ** 2;
    }
  }
  const msPerBeat = den ? Math.round((num / den) * 10) / 10 : null;

  const firstBack = scored.findIndex(
    (b, i) => !b.silent && i > 0 && scored[i - 1]!.silent,
  );
  const returnMs = firstBack >= 0 ? scored[firstBack]!.offsetMs : null;
  const tendency =
    msPerBeat === null
      ? null
      : msPerBeat <= -steadyMs
        ? "rushing"
        : msPerBeat >= steadyMs
          ? "dragging"
          : "steady";

  return {
    beats: scored,
    silent: {
      meanMs,
      msPerBeat,
      played: hits.length,
      total: silentBeats.length,
    },
    returnMs,
    tendency,
  };
}
