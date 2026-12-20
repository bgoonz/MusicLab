/**
 * The song bench's report: `npx tsx tests/bench/song/report.ts` (analysis only, about a minute; `--realism=room|phone` for the messier takes of tests/bench/realism) or
 * `scripts/heavy.sh npx tsx tests/bench/song/report.ts --notes` (adds Basic Pitch on each mix and stem,
 * several minutes). Writes .cache/listening-bench/song-report.md (git-ignored); makes no sound.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { CACHE, RATE } from "../tuner/samples";
import { realismArg, suffixOf } from "../realism";
import { renderRealSong } from "../realism/song";
import { renderSong } from "./render";
import { scoreSong, type SongResult } from "./score";
import { SONGS } from "./songs";

const notes = process.argv.includes("--notes");
const only = process.argv.find((a) => a.startsWith("--song="))?.slice(7);
/** clean (default), room or phone: tests/bench/realism. */
const realism = realismArg();
const pct = (v: number) => (v * 100).toFixed(1);
const results: SongResult[] = [];
for (const spec of SONGS) {
  if (only && spec.id !== only) continue;
  const song = realism === "clean" ? renderSong(spec) : renderRealSong(spec, realism);
  const r = await scoreSong(song, RATE, { notes });
  results.push(r);
  console.log(
    `${r.id.padEnd(14)} tempo ${r.tempo.found}/${r.tempo.truth}  key ${r.key.right ? "✓" : "✗ " + r.key.found}  tuning ${r.tuning.found}/${r.tuning.truth}  beats ${pct(r.beats)}  bars ${pct(r.downbeats)}  root ${pct(r.chart.root)}  majmin ${pct(r.chart.majmin)}  bounds ${pct(r.sections.boundaries)}  labels ${pct(r.sections.labels)}  ${r.sections.form}` +
      (r.notes
        ? `  melody ${pct(r.notes.melody.mix)}/${pct(r.notes.melody.stem)}  bass ${pct(r.notes.bass.mix)}/${pct(r.notes.bass.stem)}`
        : "") +
      `  ${r.seconds}s`,
  );
}
const mean = (f: (r: SongResult) => number) =>
  results.reduce((s, r) => s + f(r), 0) / results.length;
const rows = results.map(
  (r) =>
    `| ${r.id} | ${r.tempo.found} / ${r.tempo.truth} | ${r.key.right ? "✓" : `✗ ${r.key.found}`} | ${r.tuning.found} / ${r.tuning.truth} | ${pct(r.beats)} | ${pct(r.downbeats)} | ${pct(r.chart.root)} | ${pct(r.chart.majmin)} | ${pct(r.sections.boundaries)} | ${pct(r.sections.labels)} |` +
    (r.notes
      ? ` ${pct(r.notes.melody.mix)} | ${pct(r.notes.melody.mixPitchClass)} | ${pct(r.notes.melody.stem)} | ${pct(r.notes.bass.mix)} | ${pct(r.notes.bass.mixPitchClass)} | ${pct(r.notes.bass.stem)} |`
      : ""),
);
const head =
  "| Song | Tempo found / true | Key | Tuning found / true | Beats F % | Bar lines F % | Chord root % | Chord maj/min % | Section bounds F % | Section names % |" +
  (notes
    ? " Melody F % (mix) | Melody, any octave | Melody F % (stem) | Bass F % (mix) | Bass, any octave | Bass F % (stem) |"
    : "");
const all =
  `| all | ${results.filter((r) => Math.abs(r.tempo.found - r.tempo.truth) <= 1).length}/${results.length} within ±1 | ${results.filter((r) => r.key.right).length}/${results.length} | | ${pct(mean((r) => r.beats))} | ${pct(mean((r) => r.downbeats))} | ${pct(mean((r) => r.chart.root))} | ${pct(mean((r) => r.chart.majmin))} | ${pct(mean((r) => r.sections.boundaries))} | ${pct(mean((r) => r.sections.labels))} |` +
  (notes
    ? ` ${pct(mean((r) => r.notes!.melody.mix))} | ${pct(mean((r) => r.notes!.melody.mixPitchClass))} | ${pct(mean((r) => r.notes!.melody.stem))} | ${pct(mean((r) => r.notes!.bass.mix))} | ${pct(mean((r) => r.notes!.bass.mixPitchClass))} | ${pct(mean((r) => r.notes!.bass.stem))} |`
    : "");
const table = [head, head.replace(/[^|]+/g, " --- "), ...rows, all].join("\n");
const forms = results
  .map((r) => `- ${r.id}: ${r.sections.form}; progression ${r.progression}`)
  .join("\n");
const file = join(CACHE, `song-report${suffixOf(realism)}.md`);
writeFileSync(
  file,
  `# Song bench (${realism} audio)\n\n${new Date().toISOString()}\n\n${table}\n\n${forms}\n`,
);
console.log(`\n${all}\nReport: ${file}`);
