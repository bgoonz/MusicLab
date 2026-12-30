/**
 * How well decodeLine hears single lines: note F (pitch, onset within 50 ms after the clip's own constant
 * shift) per piece, and a sweep of SOLO's prices. `npx tsx tests/bench/roundtrip/lines.ts [--sweep]`.
 * Run report.ts once first. Makes no sound.
 */
import {
  decodeLine,
  SOLO,
  type LineOptions,
} from "../../../apps/web/src/sandbox/transcription/note-lines";
import { toNotes } from "../../../apps/web/src/sandbox/transcription/transcribe";
import { PIECES } from "./corpus";
import { noteF } from "./metrics";
import { renderClip, VERSIONS } from "./perform";
import { hear } from "./pipeline";

const clips: { piece: (typeof PIECES)[number]; version: (typeof VERSIONS)[number]; heard: Awaited<ReturnType<typeof hear>> }[] = [];
for (const piece of PIECES)
  if (piece.kind === "melody" || piece.kind === "bass")
    for (const version of VERSIONS)
      clips.push({
        piece,
        version,
        heard: await hear(renderClip(piece, version)),
      });
const grade = (c: (typeof clips)[number], o: LineOptions) => {
  const est = toNotes(decodeLine(c.heard.posterior, o), 0);
  const ref = c.heard.clip.performance.notes;
  let best = { f: 0, n: est.length };
  for (let d = -0.06; d <= 0.061; d += 0.01) {
    const f = noteF(
      est.map((n) => ({ ...n, time: n.time + d })),
      ref,
    ).f;
    if (f > best.f) best = { f, n: est.length };
  }
  return best;
};
const mean = (o: LineOptions, held: boolean) => {
  const list = clips.filter((c) => c.piece.heldOut === held);
  return (100 * list.reduce((s, c) => s + grade(c, o).f, 0)) / list.length;
};
for (const c of clips) {
  const g = grade(c, SOLO);
  console.log(
    `${c.piece.heldOut ? "*" : " "}${c.piece.id.padEnd(24)} ${c.version}  F ${(100 * g.f).toFixed(0)}  notes ${g.n}/${c.heard.clip.performance.notes.length}`,
  );
}
console.log(
  `now: tuned ${mean(SOLO, false).toFixed(1)}  held out ${mean(SOLO, true).toFixed(1)}`,
);
if (process.argv.includes("--sweep"))
  for (const [key, values] of Object.entries({
    again: [0.3, 0.4, 0.5, 0.6, 0.8],
    rise: [3, 4, 5, 6, 7, 8],
    strike: [0, 1, 2, 3, 5],
    start: [1.4, 1.8, 2.2, 2.8, 3.4],
    onset: [2.2, 3.2, 4.2],
    floor: [0.12, 0.2, 0.28],
    leap: [0, 0.4, 1, 2],
  }))
    for (const v of values) {
      const o = { ...SOLO, [key]: v };
      console.log(
        `${key} ${v}: tuned ${mean(o, false).toFixed(1)}  (held out ${mean(o, true).toFixed(1)})`,
      );
    }
if (process.argv.includes("--grid")) {
  const found: { o: Partial<LineOptions>; v: number }[] = [];
  for (const start of [2.5, 2.8, 3.2])
    for (const again of [0.4, 0.5, 0.6, 0.8])
      for (const rise of [6, 7, 8, 10])
        for (const strike of [1, 2, 3]) {
          const o = { start, again, rise, strike };
          found.push({ o, v: mean({ ...SOLO, ...o }, false) });
        }
  found.sort((a, b) => b.v - a.v);
  for (const f of found.slice(0, 12))
    console.log(JSON.stringify(f.o), `tuned ${f.v.toFixed(1)}`);
  console.log(
    `held out with the best: ${mean({ ...SOLO, ...found[0]!.o }, true).toFixed(1)}`,
  );
}
