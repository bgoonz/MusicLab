import type { MediaState } from "@practice-lab/protocol";

/**
 * What a tool is told when the musician closes the app's player: nothing is open and nothing plays, with
 * the player's settings (speed, transpose, hear) left as they were. Null when it never had a state to correct.
 */
export function closedMediaState(last: MediaState | null): MediaState | null {
  if (!last) return null;
  const { rate, transpose, focus, gap, mirror, loop, stems } = last;
  return {
    loaded: false,
    kind: "none",
    duration: 0,
    time: 0,
    playing: false,
    rate,
    start: 0,
    end: 0,
    loop,
    transpose,
    focus,
    gap,
    trainer: null,
    mirror,
    passes: 0,
    markers: [],
    recording: null,
    ...(stems ? { stems: { status: "off", levels: stems.levels } } : {}),
  };
}
