/** Renders all eight synthetic songs (cached) and prints a line each: `npx tsx tests/bench/song/build-all.ts`. */
import { RATE } from "../tuner/samples";
import { renderSong } from "./render";
import { SONGS } from "./songs";

for (const spec of SONGS) {
  const song = renderSong(spec);
  console.log(
    [
      spec.id,
      `${spec.tempo} BPM`,
      song.truth.key.name,
      `${(song.mix.length / RATE).toFixed(1)} s`,
      song.cached ? "cached" : "rendered",
      song.dir,
    ].join("  "),
  );
}
