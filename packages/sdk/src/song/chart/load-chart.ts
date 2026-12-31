import type { SongChart, SongChartOptions } from "./chart";
import type { SongScore } from "../types";

/**
 * lab.notation.songChart: the printed chart or lead sheet of a score. Its drawing and its music font (75 KB)
 * load the first time a tool asks, so nobody else pays for them.
 */
export async function songChart(
  score: SongScore,
  options: SongChartOptions,
): Promise<SongChart> {
  if (!score || !Array.isArray(score.parts))
    throw new TypeError(
      "lab.notation.songChart needs a score from lab.notation.songScore.",
    );
  const { songChart: draw } = await import("./chart");
  return draw(score, options);
}
