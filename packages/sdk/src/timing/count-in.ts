/** The count-in lab.takes and lab.looper share, so a take and a loop count in on the same beats. */

/** Beats of count-in asked for, kept to whole beats from 0 to 8 (none for a value that isn't a finite number). */
export const countInBeats = (countIn: number | undefined) =>
  Number.isFinite(countIn) ? Math.max(0, Math.min(8, Math.floor(countIn!))) : 0;

/** Click `beats` beats from a tenth of a second ahead, the first accented. Returns the downbeat after them. */
export function clickCountIn(
  deps: { now(): number; click(time: number, accent: boolean): void },
  beats: number,
  bpm: number,
): number {
  const start = deps.now() + 0.1;
  const beat = 60 / bpm;
  for (let i = 0; i < beats; i++) deps.click(start + i * beat, i === 0);
  return start + beats * beat;
}
