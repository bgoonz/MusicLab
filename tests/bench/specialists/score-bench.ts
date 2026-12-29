/**
 * The joined notes written down by Song Studio's own score writer and graded as sheet music, on the four whole band
 * scores (../roundtrip/band.ts): `npx tsx tests/bench/specialists/score-bench.ts` after `score.py dump scores`.
 *
 * Every setup's notes go in as MuScriptor's do in the app (`instruments` and `drums` of songScore), with the app's own
 * beats from the whole song. A note counts when its pitch, its place in the bar and its length are all as in the score
 * ("same"). "Every part" is all pitched parts together; the tune, the bass and the drums are graded as the band bench does.
 * The first run listens to each mix once for the beats (about a minute a piece); no sound.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  songScore,
  type ScoreOptions,
} from "../../../packages/sdk/src/song/score";
import type { SongScore } from "../../../packages/sdk/src/song/types";
import {
  BAND_PIECES,
  gradeBand,
  renderBand,
  type Timing,
  TIMINGS,
  type WrittenBand,
} from "../roundtrip/band";
import { barLines, notation } from "../roundtrip/metrics";
import type { Clip } from "../roundtrip/perform";
import { hear, withTrueBeats } from "../roundtrip/pipeline";
import { fitTimeOf } from "../roundtrip/writer";
import { RATE } from "../tuner/samples";

const WORK =
  process.env.SPECIALISTS ??
  join(homedir(), "Developer/Music Tool/scratch/split-specialists");
const setups: string[] = JSON.parse(
  readFileSync(join(WORK, "joined/setups.json"), "utf8"),
);
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
const pct = (l: number[]) => (100 * mean(l)).toFixed(0);
const rows = new Map<
  string,
  {
    all: number[];
    bass: number[];
    drums: number[];
    bars: number[];
    tempo: number;
  }
>();

for (const piece of BAND_PIECES) {
  const rendered = renderBand(piece);
  const { truth } = rendered;
  const heard = await hear({
    id: piece.id,
    version: "exact",
    truth: {
      piece: { kind: "band" },
      score: truth.score,
      scored: ["Lead", "Bass"],
    },
    performance: truth.performance,
    audio: rendered.mix,
    rate: RATE,
    dir: join(rendered.dir, "mix"),
    cached: rendered.cached,
  } as unknown as Clip);
  setups.forEach((name, i) => {
    const file = join(WORK, "joined", String(i), `${piece.id}.json`);
    if (!existsSync(file)) return;
    const { instruments, drums } = JSON.parse(
      readFileSync(file, "utf8"),
    ) as Pick<ScoreOptions, "drums"> & {
      instruments: NonNullable<ScoreOptions["instruments"]>;
    };
    const notes = instruments
      .flatMap((x) => [...x.notes])
      .sort((a, b) => a.time - b.time || a.midi - b.midi);
    const write = (timing: Timing, shift = 0): WrittenBand => {
      const base = timing === "true beats" ? withTrueBeats(heard) : heard;
      const score = songScore(notes, base.analysis, base.map, {
        layout: "auto",
        instruments: instruments.filter((x) => x.notes.length >= 8),
        drums,
        ...(timing === "fixed"
          ? {
              tempo: truth.score.tempo,
              meter: truth.score.meter,
              ...(shift ? { shift } : {}),
            }
          : {}),
      });
      return { score, timeOf: score.timeOf ?? fitTimeOf(score, notes) };
    };
    for (const timing of TIMINGS) {
      let written = write(timing);
      if (timing === "fixed") {
        // The bar line a musician would pick (band.ts writeFixed).
        const on = (w: WrittenBand) =>
          barLines(w.score, w.timeOf, truth.performance.downbeats).f;
        for (let s = 1; s < truth.score.meter.beats; s++) {
          const other = write(timing, s);
          if (on(other) > on(written) + 1e-9) written = other;
        }
      }
      const pitched = (s: SongScore) =>
        s.parts.filter((p) => p.clef !== "percussion").map((p) => p.name);
      // The bench's "Lead" is a line picked out of the lead parts; the whole score is what was played, part by part.
      const played: SongScore = { ...truth.score, parts: wholeScore(truth) };
      const bassNames = written.score.parts
        .filter((p) => /bass/i.test(p.name))
        .map((p) => p.name);
      const grade = gradeBand(truth, written, { drumsExpected: true });
      const key = `${name}|${timing}`;
      const row = rows.get(key) ?? {
        all: [],
        bass: [],
        drums: [],
        bars: [],
        tempo: 0,
      };
      rows.set(key, row);
      row.all.push(
        notation(played, written.score, {
          truthParts: pitched(played),
          writtenParts: pitched(written.score),
        }).same.f,
      );
      row.bass.push(
        notation(truth.score, written.score, {
          truthParts: ["Bass"],
          writtenParts: bassNames.length ? bassNames : ["(none)"],
        }).same.f,
      );
      row.drums.push(grade.drums?.exact ?? 0);
      row.bars.push(grade.barLines);
      if (grade.tempo.verdict === "right") row.tempo++;
    }
  });
  console.log(piece.id, "done");
}

/** Every pitched part of the piece in score ticks, from the parts as they sound. */
function wholeScore(
  truth: ReturnType<typeof renderBand>["truth"],
): SongScore["parts"] {
  const { beats, pickupBeats } = truth.performance;
  const step = (beats.at(-1)! - beats[0]!) / (beats.length - 1);
  const ticksABeat =
    truth.score.meter.beatType === 8 && truth.score.meter.beats % 3 === 0
      ? 18
      : 12;
  const tick = (t: number) =>
    Math.round(((t - beats[0]!) / step - pickupBeats) * ticksABeat);
  return truth.sounds
    .filter((s) => s.role !== "drums")
    .map((s) => ({
      name: s.name,
      clef: "treble" as const,
      notes: s.notes.map((n) => ({
        midi: n.midi,
        start: tick(n.time),
        length: Math.max(1, tick(n.time + n.duration) - tick(n.time)),
      })),
    }));
}

const lines = [
  "| Setup | Timing | Every part, same % | Bass same % | Drums same % | Bar lines % | Tempo right |",
  "| --- | --- | --- | --- | --- | --- | --- |",
];
for (const timing of TIMINGS)
  for (const name of setups) {
    const r = rows.get(`${name}|${timing}`);
    if (r)
      lines.push(
        `| ${name} | ${timing} | ${pct(r.all)} | ${pct(r.bass)} | ${pct(r.drums)} | ${pct(r.bars)} | ${r.tempo}/${r.all.length} |`,
      );
  }
writeFileSync(join(WORK, "score-bench.md"), lines.join("\n"));
console.log(lines.join("\n"));
