import { barTicks, type Meter } from "../types";

/** One printed note or rest: its length, what it is called, its dots, and whether it is in a triplet. */
export interface Piece {
  length: number;
  type: "whole" | "half" | "quarter" | "eighth" | "16th" | "32nd";
  dots: 0 | 1;
  triplet: boolean;
}

const PLAIN: Record<number, [Piece["type"], 0 | 1]> = {
  48: ["whole", 0],
  36: ["half", 1],
  24: ["half", 0],
  18: ["quarter", 1],
  12: ["quarter", 0],
  9: ["eighth", 1],
  6: ["eighth", 0],
  3: ["16th", 0],
};
const TRIPLET: Record<number, Piece["type"]> = {
  8: "quarter",
  4: "eighth",
  2: "16th",
  1: "32nd",
};

/**
 * Printed notes for `length` ticks from `at` (ticks from the bar line), split so the beats can be seen: a note
 * starting between beats ends at the next one (an eighth, quarter, eighth syncopation excepted), and half the bar
 * shows in four.
 */
export function pieces(at: number, length: number, meter: Meter): Piece[] {
  const out: Piece[] = [];
  const compound = meter.beatType === 8 && meter.beats % 3 === 0;
  const beat = compound ? 18 : 12;
  const bar = barTicks(meter);
  let left = length;
  let pos = at;
  while (left > 0) {
    const inBeat = pos % beat;
    const toBeat = beat - inBeat;
    let take = 0;
    let triplet = false;
    if (
      !compound &&
      (inBeat % 3 !== 0 || (Math.min(left, toBeat) % 3 !== 0 && left < toBeat))
    ) {
      // Inside a triplet: never past its beat.
      triplet = true;
      const room = Math.min(left, toBeat);
      for (const l of [8, 4, 2, 1])
        if (
          l <= room &&
          (l !== 8 || inBeat % 4 === 0) &&
          (l !== 4 || inBeat % 4 === 0 || room < 8)
        ) {
          take = l;
          break;
        }
    } else if (compound) {
      const whole = inBeat === 0 ? [36, 18, 12, 9, 6, 3] : [12, 9, 6, 3];
      for (const l of whole) {
        if (l > left) continue;
        if (l === 36 && pos % 36 !== 0) continue;
        if (l < 18 && l > toBeat) continue;
        if (l === 9 && inBeat !== 0 && inBeat !== 9) continue;
        if (l === 12 && inBeat % 6 !== 0) continue;
        if (l === 6 && inBeat % 6 !== 0) continue;
        take = l;
        break;
      }
    } else {
      for (const l of [48, 36, 24, 18, 12, 9, 6, 3]) {
        if (l > left || pos + l > bar) continue;
        // What is left ends in a triplet: that triplet starts on its beat.
        if ((pos + l) % beat !== 0 && (left - l) % 3 !== 0) continue;
        if (l === 48 && pos !== 0) continue;
        if (l === 36 && pos !== 0 && !(bar === 48 && pos === 12)) continue;
        if (l === 36 && bar === 48 && pos === 12) continue;
        if (
          l === 24 &&
          !(
            pos % 24 === 0 ||
            (bar === 36 && pos === 12) ||
            (bar === 48 && pos === 12 && left === 24)
          )
        )
          continue;
        if (l === 18 && pos % 24 !== 0 && !(bar !== 48 && pos % 12 === 0))
          continue;
        // A quarter from an off beat eighth reads well unless it hides the middle of the bar.
        if (
          l === 12 &&
          inBeat !== 0 &&
          !(inBeat === 6 && left === 12 && !(bar === 48 && pos === 18))
        )
          continue;
        if (l === 9 && inBeat !== 0 && inBeat !== 3) continue;
        if (l === 6 && inBeat > 6) continue;
        if (l === 6 && inBeat === 3 && left !== 6) continue;
        take = l;
        break;
      }
    }
    if (!take) take = Math.min(left, toBeat) >= 3 ? 3 : 1;
    if (triplet || !PLAIN[take])
      out.push({
        length: take,
        type: TRIPLET[take] ?? "32nd",
        dots: 0,
        triplet: true,
      });
    else
      out.push({
        length: take,
        type: PLAIN[take]![0],
        dots: PLAIN[take]![1],
        triplet: false,
      });
    pos += take;
    left -= take;
  }
  return out;
}
