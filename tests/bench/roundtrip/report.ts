/**
 * The round trip: score → audio → the app's listening → written score → is it the same score?
 *
 *   npx tsx tests/bench/roundtrip/report.ts [--writer=new|old] [--piece=id[,id]] [--fresh] [--realism=clean|room|phone]
 *
 * The first run renders every piece twice (exact, human) and runs Basic Pitch on each: slow, so run it
 * through scripts/heavy.sh. Afterwards the caches (.cache/listening-bench/roundtrip/) make it take
 * seconds. `--fresh` renders and listens again. Writes .cache/listening-bench/roundtrip-report.md (or
 * roundtrip-report-old.md for the old writer); makes no sound.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { barTicks } from "../../../packages/sdk/src/song/types";
import { CACHE } from "../tuner/samples";
import { PIECES, type Kind } from "./corpus";
import {
  barLines,
  keyRight,
  meterRight,
  notation,
  noteF,
  readability,
  scoreText,
  tempoVerdict,
  type Notation,
  type TempoVerdict,
  type TimedNote,
} from "./metrics";
import { isClean, realismArg, suffixOf } from "../realism";
import { renderClip, VERSIONS as ALL_VERSIONS, type Version } from "./perform";
import { hear, withTrueBeats, type Heard } from "./pipeline";
import { transcribeToScore, type WriterName, type Written } from "./writer";

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const writer = (arg("writer") ?? "new") as WriterName;
const only = arg("piece");
const fresh = process.argv.includes("--fresh");
/** clean (default), room, phone: tests/bench/realism. A realistic grade does its own humanising, so it plays the exact version only. */
const realism = realismArg();
const VERSIONS: Version[] = isClean(realism) ? ALL_VERSIONS : ["exact"];

export const ERRORS = ["no score", "not heard", "dropped", "octave", "wrong pitch", "place", "length", "right"] as const;
type ErrorKind = (typeof ERRORS)[number];

interface Row {
  id: string;
  kind: Kind;
  heldOut: boolean;
  version: Version;
  bars: number;
  notation: Notation;
  oracle: Notation;
  onset: number;
  onsetOffset: number;
  /** Share of the true notes in decodePoly's notes (pitch, onset within 50 ms): the ceiling. */
  heardRecall: number;
  heardRecallOctave: number;
  /** The same for the single lines given to the writer. */
  lineRecall: number;
  meter: boolean;
  meterText: string;
  tempo: TempoVerdict;
  tempoText: string;
  barF: number;
  phase: boolean;
  pickup: boolean;
  pickupText: string;
  key: boolean;
  keyText: string;
  ties: [number, number];
  tiny: [number, number];
  errors: Record<ErrorKind, number>;
  truthText: string;
  writtenText: string;
  note: string;
}

const pct = (v: number) => (v * 100).toFixed(0);
const mean = (rows: Row[], f: (r: Row) => number) => (rows.length ? rows.reduce((s, r) => s + f(r), 0) / rows.length : 0);

function seconds(written: Written): TimedNote[] {
  return written.score.parts
    .filter((p) => p.clef !== "percussion")
    .flatMap((p) => p.notes)
    .map((n) => {
      const time = written.timeOf(n.start);
      return { midi: n.midi, time, duration: Math.max(0.01, written.timeOf(n.start + n.length) - time) };
    });
}

function classify(heard: Heard, n: Notation, empty: boolean): Record<ErrorKind, number> {
  const out = Object.fromEntries(ERRORS.map((e) => [e, 0])) as Record<ErrorKind, number>;
  const perf = heard.clip.performance;
  n.pairs.forEach((p) => {
    const pl = perf.notes.find((x) => x.tick === p.truth.start && x.midi === p.truth.midi);
    const isHeard = !!pl && heard.notes.some((h) => h.midi === pl.midi && Math.abs(h.time - pl.time) <= 0.07);
    const kind: ErrorKind = empty
      ? "no score"
      : !p.written
        ? isHeard
          ? "dropped"
          : "not heard"
        : p.octave
          ? "octave"
          : !p.pitch
            ? isHeard
              ? "wrong pitch"
              : "not heard"
            : !p.position
              ? "place"
              : !p.length
                ? "length"
                : "right";
    out[kind]++;
  });
  const total = n.pairs.length || 1;
  for (const e of ERRORS) out[e] /= total;
  return out;
}

const rows: Row[] = [];
let modelRuns = 0;
const started = performance.now();
for (const piece of PIECES) {
  if (only && !only.split(",").includes(piece.id)) continue;
  for (const version of VERSIONS) {
    const clip = renderClip(piece, version, { fresh, realism });
    const heard = await hear(clip, { fresh });
    if (heard.modelRan) modelRuns++;
    const truth = clip.truth;
    const written = transcribeToScore(heard, writer);
    const oracleHeard = withTrueBeats(heard, writer === "old" ? 4 : undefined);
    const oracle = transcribeToScore(oracleHeard, writer);
    const n = notation(truth.score, written.score, { truthParts: truth.scored });
    const o = notation(truth.score, oracle.score, { truthParts: truth.scored });
    const ref: TimedNote[] = clip.performance.notes;
    const est = seconds(written);
    const lineNotes =
      piece.kind === "band"
        ? [...heard.lines.melody, ...heard.lines.bass]
        : piece.kind === "piano"
          ? heard.notes
          : heard.lines.solo;
    const ws = written.score;
    const ts = truth.score;
    const empty = ws.bars === 0 || !ws.parts.some((p) => p.notes.length);
    const truthRead = readability(ts, truth.scored);
    const writtenRead = readability(ws);
    const bl = barLines(ws, written.timeOf, clip.performance.downbeats);
    const row: Row = {
      id: piece.id,
      kind: piece.kind,
      heldOut: piece.heldOut,
      version,
      bars: ws.bars,
      notation: n,
      oracle: o,
      onset: noteF(est, ref).f,
      onsetOffset: noteF(est, ref, { offsets: true }).f,
      heardRecall: noteF(heard.notes, ref).recall,
      heardRecallOctave: noteF(heard.notes, ref, { octaves: true }).recall,
      lineRecall: noteF(lineNotes, ref).recall,
      meter: meterRight(ws.meter, ts.meter),
      meterText: `${ws.meter.beats}/${ws.meter.beatType}`,
      tempo: tempoVerdict(ws.tempo, ts.tempo),
      tempoText: `${Math.round(ws.tempo)}/${ts.tempo}`,
      barF: bl.f,
      phase: bl.phaseRight,
      pickup: ws.pickup === ts.pickup,
      pickupText: `${ws.pickup}/${ts.pickup}`,
      key: keyRight(ws.key, ts.key),
      keyText: ws.key?.name ?? "none",
      ties: [writtenRead.tiesPerBar, truthRead.tiesPerBar],
      tiny: [writtenRead.tinyRestsPerBar, truthRead.tinyRestsPerBar],
      errors: classify(heard, n, empty),
      truthText: scoreText(ts, { parts: truth.scored }),
      writtenText: empty ? "(no score)" : scoreText(ws, { from: n.shiftBars < 0 ? -n.shiftBars : ws.pickup ? -1 : 0 }),
      note: heard.analysisError ? `analysis: ${heard.analysisError}` : !heard.map ? "no bars found" : "",
    };
    void barTicks;
    rows.push(row);
    console.log(
      `${(piece.heldOut ? "*" : " ") + piece.id.padEnd(24)} ${version.padEnd(5)} same ${pct(n.same.f).padStart(3)}  all3 ${pct(n.all).padStart(3)}  pitch ${pct(n.pitch).padStart(3)} place ${pct(n.position).padStart(3)} len ${pct(n.length).padStart(3)}  +${n.extra}/-${n.missing}  onsetF ${pct(row.onset).padStart(3)}  heard ${pct(row.heardRecall).padStart(3)}  oracle ${pct(o.same.f).padStart(3)}  meter ${row.meter ? "✓" : "✗ " + row.meterText}  tempo ${row.tempo === "right" ? "✓" : row.tempo + " " + row.tempoText}  bars ${row.phase ? "✓" : "✗"}  pickup ${row.pickup ? "✓" : "✗ " + row.pickupText}  key ${row.key ? "✓" : "✗ " + row.keyText}${row.note ? "  " + row.note : ""}`,
    );
  }
}

const head =
  "| Piece | Set | Version | Same score F | All three | Pitch | Place | Length | Extra / missing | Onset F | Onset+offset F | Heard (ceiling) | Line heard | Oracle beats: same F | Meter | Tempo | Bar lines | Pickup | Key | Ties/bar (written/true) | Tiny rests/bar |";
const line = (r: Row) =>
  `| ${r.id} | ${r.heldOut ? "held out" : "tuned"} | ${r.version} | **${pct(r.notation.same.f)}** | ${pct(r.notation.all)} | ${pct(r.notation.pitch)} | ${pct(r.notation.position)} | ${pct(r.notation.length)} | ${r.notation.extra} / ${r.notation.missing} | ${pct(r.onset)} | ${pct(r.onsetOffset)} | ${pct(r.heardRecall)} | ${pct(r.lineRecall)} | ${pct(r.oracle.same.f)} | ${r.meter ? "✓" : "✗ " + r.meterText} | ${r.tempo === "right" ? "✓" : `${r.tempo} ${r.tempoText}`} | ${r.phase ? "✓" : "✗"} ${pct(r.barF)} | ${r.pickup ? "✓" : "✗ " + r.pickupText} | ${r.key ? "✓" : "✗ " + r.keyText} | ${r.ties[0].toFixed(1)} / ${r.ties[1].toFixed(1)} | ${r.tiny[0].toFixed(1)} / ${r.tiny[1].toFixed(1)} |`;

const summaryHead = "| Group | Pieces | Same score F | All three | Pitch | Place | Length | Onset F | Heard | Oracle same F | Meter ✓ | Tempo ✓ | Bar lines ✓ | Pickup ✓ | Key ✓ |";
const summary = (label: string, rs: Row[]) =>
  `| ${label} | ${rs.length} | **${pct(mean(rs, (r) => r.notation.same.f))}** | ${pct(mean(rs, (r) => r.notation.all))} | ${pct(mean(rs, (r) => r.notation.pitch))} | ${pct(mean(rs, (r) => r.notation.position))} | ${pct(mean(rs, (r) => r.notation.length))} | ${pct(mean(rs, (r) => r.onset))} | ${pct(mean(rs, (r) => r.heardRecall))} | ${pct(mean(rs, (r) => r.oracle.same.f))} | ${rs.filter((r) => r.meter).length} | ${rs.filter((r) => r.tempo === "right").length} | ${rs.filter((r) => r.phase).length} | ${rs.filter((r) => r.pickup).length} | ${rs.filter((r) => r.key).length} |`;

const groups: [string, Row[]][] = [];
for (const version of VERSIONS) {
  const vs = rows.filter((r) => r.version === version);
  groups.push([`all, ${version}`, vs]);
  groups.push([`tuned, ${version}`, vs.filter((r) => !r.heldOut)]);
  groups.push([`held out, ${version}`, vs.filter((r) => r.heldOut)]);
  for (const kind of ["melody", "bass", "piano", "band"] as Kind[])
    groups.push([`${kind}, ${version}`, vs.filter((r) => r.kind === kind)]);
}
const errorHead = `| Group | ${ERRORS.join(" | ")} |`;
const errorRow = (label: string, rs: Row[]) =>
  `| ${label} | ${ERRORS.map((e) => pct(mean(rs, (r) => r.errors[e]))).join(" | ")} |`;
const sep = (h: string) => h.replace(/[^|]+/g, " --- ");

const tempos = new Map<string, number>();
for (const r of rows) tempos.set(r.tempo, (tempos.get(r.tempo) ?? 0) + 1);

const md = [
  `# Round-trip bench (${writer} writer, ${realism} audio)`,
  "",
  `${new Date().toISOString()}. Held-out pieces are marked held out (and * in the console); don't tune on them.`,
  "",
  "Same score F: notes with pitch, place in the bar and written length all right (precision over written notes, recall over true ones), after lining up by whole bars. Heard: share of true notes among every note decoded (pitch, onset within 50 ms), the ceiling. Oracle beats: the same writer given the true beat grid and bar lines.",
  "",
  "## Summary",
  "",
  summaryHead,
  sep(summaryHead),
  ...groups.filter(([, rs]) => rs.length).map(([l, rs]) => summary(l, rs)),
  "",
  `Tempo verdicts: ${[...tempos.entries()].map(([k, v]) => `${k} ${v}`).join(", ")}.`,
  "",
  "## Where the true notes go (% of true notes, first failing check)",
  "",
  errorHead,
  sep(errorHead),
  ...groups.filter(([, rs]) => rs.length).map(([l, rs]) => errorRow(l, rs)),
  "",
  "## Pieces",
  "",
  head,
  sep(head),
  ...rows.map(line),
  "",
  "## First bars, true and written",
  "",
  ...rows.flatMap((r) => [
    `### ${r.id} (${r.version})${r.note ? ` — ${r.note}` : ""}`,
    "",
    "```",
    "TRUE",
    r.truthText,
    `WRITTEN (${r.meterText}, tempo ${r.tempoText}, pickup ${r.pickupText}, moved ${r.notation.shiftBars} bars)`,
    r.writtenText,
    "```",
    "",
  ]),
].join("\n");

const file = join(CACHE, `${writer === "old" ? "roundtrip-report-old" : "roundtrip-report"}${suffixOf(realism)}.md`);
writeFileSync(file, md);
console.log("");
for (const [l, rs] of groups.slice(0, 3)) if (rs.length) console.log(summary(l, rs));
for (const [l, rs] of groups.slice(7, 10)) if (rs.length) console.log(summary(l, rs));
console.log(`\n${rows.length} clips, ${modelRuns} model runs, ${Math.round((performance.now() - started) / 1000)} s. Report: ${file}`);
