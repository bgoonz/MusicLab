/**
 * The full-score bench's report (band.ts): `scripts/heavy.sh npx tsx tests/bench/roundtrip/band-report.ts`
 * (`--piece=<id>[,<id>]`; `--fresh` renders and listens again; `--realism=room|phone` for the messier takes of tests/bench/realism). The first run listens to every piece and
 * stem with Basic Pitch, about half an hour; later runs take seconds. Writes
 * `.cache/listening-bench/band-report.md` and `.json`, and each piece's scores as MusicXML beside its
 * audio (`.cache/listening-bench/band/<piece>/`: `true.musicxml`, `written-<source>-<timing>.musicxml`).
 * Makes no sound.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { toMusicXML } from "../../../packages/sdk/src/song/musicxml";
import { CACHE } from "../tuner/samples";
import {
  BAND_PIECES,
  gradeBand,
  gradeHeard,
  hearBand,
  TIMINGS,
  writeBand,
  writeFixed,
  type Grade,
  type HeardGrade,
  type Source,
  type Timing,
} from "./band";
import { scoreText } from "./metrics";
import { realismArg, suffixOf } from "../realism";

/** `--piece=a` or `--piece=a,b`. */
const only = process.argv.find((a) => a.startsWith("--piece="))?.slice(8);
/** clean (default), room or phone: tests/bench/realism. */
const realism = realismArg();
const fresh = process.argv.includes("--fresh");
const pct = (v: number) => Math.round(v * 100);
const SOURCES: Source[] = ["mix", "stems"];

interface Row {
  piece: string;
  source: Source;
  timing: Timing;
  heard: HeardGrade;
  grade: Grade;
}
const rows: Row[] = [];
const notes: string[] = [];
for (const piece of BAND_PIECES) {
  if (only && !only.split(",").includes(piece.id)) continue;
  const started = Date.now();
  const heard = await hearBand(piece, { fresh, realism });
  const truth = heard.rendered.truth;
  const save = (name: string, xml: () => string) => {
    try {
      writeFileSync(join(heard.rendered.dir, name), xml());
    } catch (error) {
      console.log(`  (${name} not written: ${error instanceof Error ? error.message : error})`);
    }
  };
  save("true.musicxml", () => toMusicXML(truth.score));
  console.log(
    `\n${piece.title}: ${truth.score.bars} bars at ${truth.score.tempo}, ${truth.staves.all} staves, ${truth.noteCount.all} notes` +
      ` (${heard.modelRan ? "listened" : "cached"}, ${Math.round((Date.now() - started) / 1000)} s)`,
  );
  for (const source of SOURCES) {
    const heardGrade = gradeHeard(heard, source);
    for (const timing of TIMINGS) {
      const written = timing === "fixed" ? writeFixed(heard, source) : writeBand(heard, source, timing);
      const grade = gradeBand(truth, written, { drumsExpected: source === "stems" });
      rows.push({ piece: piece.id, source, timing, heard: heardGrade, grade });
      save(`written-${source}-${timing.replace(" ", "-")}.musicxml`, () => toMusicXML(written.score));
      console.log(
        `  ${source.padEnd(5)} ${timing.padEnd(10)} tempo ${grade.tempo.found}/${grade.tempo.truth} ${grade.tempo.verdict}  ${grade.meter.found}  bars ${grade.bars.found}/${grade.bars.truth}  bar lines ${pct(grade.barLines)}` +
          `  key ${grade.key.found ?? "none"}${grade.key.right === null ? "" : grade.key.right ? " ✓" : " ✗"}` +
          `  melody ${pct(grade.melody.same)} (pitch ${pct(grade.melody.pitch)}, place ${pct(grade.melody.position)}; ${grade.melody.written}/${grade.melody.truth} notes)` +
          `  bass ${pct(grade.bass.same)} (pitch ${pct(grade.bass.pitch)}, place ${pct(grade.bass.position)}; ${grade.bass.written}/${grade.bass.truth})` +
          (grade.drums ? `  drums ${pct(grade.drums.exact)} (near ${pct(grade.drums.near)}; ${grade.drums.written}/${grade.drums.truth})` : "") +
          `  → ${pct(grade.overall)}`,
      );
      if (timing === "heard" && source === "stems") {
        const names = written.score.parts.filter((p) => p.clef !== "percussion").map((p) => p.name);
        notes.push(
          `### ${piece.title}, bars 1 to 4\n\nThe score:\n\n\`\`\`\n${scoreText(truth.score, { from: 0, count: 4, parts: ["Lead", "Bass"] })}\n\`\`\`\n\nSong Studio, from stems, as heard:\n\n\`\`\`\n${scoreText(written.score, { from: 0, count: 4, parts: names })}\n\`\`\`\n`,
        );
      }
    }
    console.log(
      `  ${source.padEnd(5)} heard      melody F ${pct(heardGrade.melody)} (any octave ${pct(heardGrade.melodyAnyOctave)})  bass F ${pct(heardGrade.bass)} (any octave ${pct(heardGrade.bassAnyOctave)})` +
        (heardGrade.drums ? `  kick ${pct(heardGrade.drums.kick)} snare ${pct(heardGrade.drums.snare)} hat ${pct(heardGrade.drums.hat)}` : ""),
    );
  }
}

const head =
  "| Piece | From | Timing | Tempo found / true | Beats in a bar | Bars found / true | Bar lines F % | Key | Melody same % | Bass same % | Drums same % | Score % |";
const line = (r: Row) =>
  `| ${r.piece} | ${r.source} | ${r.timing} | ${r.grade.tempo.found} / ${r.grade.tempo.truth}${r.grade.tempo.verdict === "right" ? "" : ` (${r.grade.tempo.verdict})`} | ${r.grade.meter.found}${r.grade.meter.right ? "" : " ✗"} | ${r.grade.bars.found} / ${r.grade.bars.truth} | ${pct(r.grade.barLines)} | ${r.grade.key.found ?? "none"}${r.grade.key.right === null ? "" : r.grade.key.right ? " ✓" : " ✗"} | ${pct(r.grade.melody.same)} | ${pct(r.grade.bass.same)} | ${r.grade.drums ? pct(r.grade.drums.exact) : "—"} | **${pct(r.grade.overall)}** |`;
const mean = (list: number[]) => (list.length ? list.reduce((s, v) => s + v, 0) / list.length : 0);
const summary = SOURCES.flatMap((source) =>
  TIMINGS.map((timing) => {
    const of = rows.filter((r) => r.source === source && r.timing === timing);
    return `| all | ${source} | ${timing} | ${of.filter((r) => r.grade.tempo.verdict === "right").length}/${of.length} right | ${of.filter((r) => r.grade.meter.right).length}/${of.length} | | ${pct(mean(of.map((r) => r.grade.barLines)))} | ${of.filter((r) => r.grade.key.right).length}/${of.filter((r) => r.grade.key.right !== null).length} | ${pct(mean(of.map((r) => r.grade.melody.same)))} | ${pct(mean(of.map((r) => r.grade.bass.same)))} | ${of.some((r) => r.grade.drums) ? pct(mean(of.map((r) => r.grade.drums?.exact ?? 0))) : "—"} | **${pct(mean(of.map((r) => r.grade.overall)))}** |`;
  }),
);
const heardHead = "| Piece | From | Melody F % | Melody, any octave | Bass F % | Bass, any octave | Kick F % | Snare F % | Hi-hat F % |";
const heardRows = rows
  .filter((r) => r.timing === "heard")
  .map(
    (r) =>
      `| ${r.piece} | ${r.source} | ${pct(r.heard.melody)} | ${pct(r.heard.melodyAnyOctave)} | ${pct(r.heard.bass)} | ${pct(r.heard.bassAnyOctave)} | ${r.heard.drums ? pct(r.heard.drums.kick) : "—"} | ${r.heard.drums ? pct(r.heard.drums.snare) : "—"} | ${r.heard.drums ? pct(r.heard.drums.hat) : "—"} |`,
  );
const sep = (h: string) => h.replace(/[^|]+/g, " --- ");
const report = [
  `# Full-score bench (${realism} audio)`,
  "",
  "A finished band score with a drum kit, played with the app's recorded instruments, heard by Song Studio and written down again (tests/bench/roundtrip/band.ts).",
  "",
  '"Same %" is the F score over notes with the right pitch, the right place in the right bar and the right length (drums: the right line at the right place). "Score %" is the mean of the lines written.',
  '"mix" is the song as opened; "stems" is after a perfect separation. "heard" is the first result; "fixed" is after the Fix timing presses; "true beats" gives the writer the true beat grid.',
  "",
  head,
  sep(head),
  ...rows.map(line),
  ...summary,
  "",
  "## What was heard, before writing",
  "",
  "Note F: the pitch right and the start within 50 ms.",
  "",
  heardHead,
  sep(heardHead),
  ...heardRows,
  "",
  "## A look",
  "",
  ...notes,
].join("\n");
if (!only) {
  writeFileSync(join(CACHE, `band-report${suffixOf(realism)}.md`), report);
  writeFileSync(join(CACHE, `band-report${suffixOf(realism)}.json`), JSON.stringify(rows, null, 1));
}
console.log(`\n${[head, sep(head), ...summary].join("\n")}`);
