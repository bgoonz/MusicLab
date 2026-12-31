/**
 * How much do a few taps buy? (errors.ts, "Taps" block; cached data only, no model runs.)
 *
 * For systems O (truth notes) and A (Basic Pitch, struck 0.6/0.4) the page is written under these beat
 * conditions and scored with the existing metrics (page and attacks, fixed origin):
 *   a  own beats (the app's analysis and song map as hints)
 *   b  own beats + the true tempo and meter + the best whole-beat `shift` in -3..3 chosen by an oracle
 *      (what Fix timing can do today)
 *   c  simulated taps: N consecutive truth beats from the first downbeat at or after 25 % of the clip, each
 *      moved by uniform +-40 ms and a constant -15 ms (anticipation), the middle one dropped, through
 *      `beatsFromTaps`; `grid: { beats, loose: 0.045, downbeats: [one true downbeat near the middle, tapped
 *      the same way] }`; N = 8, 16, 32, all beats; mean of 5 seeds
 *   d  c with no downbeat (bar phase left to the reader), N = 16
 *   e  c with `loose: 0`, N = 16
 *   f  the true beats and downbeats as the known grid (the ceiling)
 * For c to e also the written score's beats and bar lines against the truth over the whole clip (beat F and
 * downbeat F at 70 ms) and the clips where the carried beats lose the pulse (beat F under 60 %).
 */
import type { TranscribedNote } from "@practice-lab/protocol";
import {
  songScore,
  type SongScore,
} from "../../../packages/sdk/src/song/score";
import { beatsFromTaps } from "../../../packages/sdk/src/song/rhythm/taps";
import { barTicks } from "../../../packages/sdk/src/song/types";
import { beatF, pageMetrics, type Heard } from "./bench";
import type { Truth } from "./clips";

type Options = Parameters<typeof songScore>[3];
export interface TapClip {
  clip: { id: string; mode: "comp" | "solo"; style: string };
  truth: Truth;
  h: Heard;
}
export interface TapSystem {
  name: string;
  notes: (c: TapClip) => TranscribedNote[];
  options: (c: TapClip) => Options;
}

const SEEDS = [1, 2, 3, 4, 5];
const LOSE = 0.6;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A tap's error: uniform +-40 ms and a constant 15 ms early. */
const wobble = (r: () => number) => (r() * 2 - 1) * 0.04 - 0.015;

/** Simulated taps over `count` beats from the first downbeat at or after 25 % of the clip (0: all beats). */
function tapped(truth: Truth, count: number, seed: number) {
  const r = rng(
    seed * 7919 + Math.round(truth.tempo * 13) + truth.beats.length,
  );
  let from = 0;
  let to = truth.beats.length;
  if (count) {
    const d = truth.barBeats.find(
      (i) => truth.beats[i]! >= 0.25 * truth.seconds,
    );
    from = d ?? truth.barBeats.at(-1)!;
    to = Math.min(truth.beats.length, from + count);
    if (to - from < 4) {
      to = truth.beats.length;
      from = Math.max(0, to - count);
    }
  }
  const idx = Array.from({ length: to - from }, (_, i) => from + i);
  const mid = Math.floor(idx.length / 2);
  const taps = idx
    .filter((_, i) => i !== mid)
    .map((i) => truth.beats[i]! + wobble(r));
  const centre = (truth.beats[from]! + truth.beats[to - 1]!) / 2;
  const down = truth.downbeats.reduce((b, t) =>
    Math.abs(t - centre) < Math.abs(b - centre) ? t : b,
  );
  return { tb: beatsFromTaps(taps), downbeat: down + wobble(r) };
}

interface Measure {
  hit: number;
  written: number;
  truthN: number;
  aHit: number;
  aWritten: number;
  attackN: number;
  beatF: number;
  downF: number;
}
function measure(c: TapClip, score: SongScore | null): Measure {
  const comp = c.clip.mode === "comp";
  if (!score)
    return {
      hit: 0,
      written: 0,
      truthN: c.truth.notes.length,
      aHit: 0,
      aWritten: 0,
      attackN: 0,
      beatF: 0,
      downF: 0,
    };
  const page = pageMetrics(c.truth, score, c.clip.style, comp);
  const perBar = barTicks(score.meter);
  const perBeat = (12 * 4) / score.meter.beatType;
  const beats: number[] = [];
  for (
    let k = -Math.ceil(score.pickup / perBeat);
    k * perBeat <= score.bars * perBar;
    k++
  )
    beats.push(score.timeOf!(k * perBeat));
  const lines: number[] = [];
  for (let k = -Math.ceil(score.pickup / perBar); k <= score.bars; k++)
    lines.push(score.timeOf!(k * perBar));
  return {
    hit: page.fixed.hit,
    written: page.fixed.written,
    truthN: page.truthN,
    aHit: page.fixed.attackHit,
    aWritten: page.fixed.attackWritten,
    attackN: page.attackN,
    beatF: beatF(c.truth.beats, beats),
    downF: beatF(c.truth.downbeats, lines),
  };
}

const f1 = (r: number, p: number) => (r + p ? (2 * r * p) / (r + p) : 0);
const pct = (v: number) => (Number.isFinite(v) ? (v * 100).toFixed(1) : "–");
const mean = (xs: number[]) =>
  xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : NaN;
const table = (head: string[], body: (string | number)[][]) =>
  [
    `| ${head.join(" | ")} |`,
    `|${head.map(() => " --- ").join("|")}|`,
    ...body.map((r) => `| ${r.join(" | ")} |`),
  ].join("\n");

const CONDS = [
  ["a", "a own beats"],
  ["b", "b own + true tempo, meter, oracle shift"],
  ["c8", "c taps N=8, downbeat"],
  ["c16", "c taps N=16, downbeat"],
  ["c32", "c taps N=32, downbeat"],
  ["call", "c taps all beats, downbeat"],
  ["d16", "d taps N=16, no downbeat"],
  ["e16", "e taps N=16, downbeat, loose 0"],
  ["f", "f true beats (ceiling)"],
] as const;
type Cond = (typeof CONDS)[number][0];
const TAPPED: Record<string, { n: number; down: boolean; loose: number }> = {
  c8: { n: 8, down: true, loose: 0.045 },
  c16: { n: 16, down: true, loose: 0.045 },
  c32: { n: 32, down: true, loose: 0.045 },
  call: { n: 0, down: true, loose: 0.045 },
  d16: { n: 16, down: false, loose: 0.045 },
  e16: { n: 16, down: true, loose: 0 },
};

/** Measures per condition and clip (one per seed for the tapped ones). */
export function runTaps(
  clips: TapClip[],
  systems: TapSystem[],
  log: (s: string) => void = () => {},
) {
  const out = new Map<string, Measure[]>(); // key: system|cond|clip
  const nullTaps = new Map<string, number>();
  const put = (s: string, cond: Cond, clip: string, m: Measure) => {
    const k = `${s}|${cond}|${clip}`;
    out.set(k, [...(out.get(k) ?? []), m]);
  };
  for (const c of clips) {
    for (const sys of systems) {
      const notes = sys.notes(c);
      const base = sys.options(c);
      const write = (extra: Options): SongScore | null => {
        try {
          return songScore(notes, c.h.analysis, c.h.map, {
            ...base,
            ...extra,
          });
        } catch {
          return null;
        }
      };
      put(sys.name, "a", c.clip.id, measure(c, write({})));
      // b: the oracle picks the whole-beat shift that puts most bar lines on true downbeats (the fixed-origin page
      // score takes its offset from the time map, so it cannot tell one shift from another), then the best page F1.
      const pf = (m: Measure) =>
        f1(m.truthN ? m.hit / m.truthN : 0, m.written ? m.hit / m.written : 0);
      let bestM: Measure | null = null;
      for (let shift = -3; shift <= 3; shift++) {
        const m = measure(
          c,
          write({ tempo: c.truth.tempo, meter: c.truth.meter, shift }),
        );
        if (
          !bestM ||
          m.downF > bestM.downF ||
          (m.downF === bestM.downF && pf(m) > pf(bestM))
        )
          bestM = m;
      }
      put(sys.name, "b", c.clip.id, bestM!);
      put(
        sys.name,
        "f",
        c.clip.id,
        measure(
          c,
          write({
            grid: { beats: c.truth.beats, downbeats: c.truth.downbeats },
          }),
        ),
      );
      for (const [cond, spec] of Object.entries(TAPPED))
        for (const seed of SEEDS) {
          const t = tapped(c.truth, spec.n, seed);
          if (!t.tb) {
            // The taps could not be read: the app would ignore them, so the page is the own-beats one.
            nullTaps.set(cond, (nullTaps.get(cond) ?? 0) + 1);
            put(sys.name, cond as Cond, c.clip.id, measure(c, write({})));
            continue;
          }
          put(
            sys.name,
            cond as Cond,
            c.clip.id,
            measure(
              c,
              write({
                grid: {
                  beats: t.tb.beats,
                  loose: spec.loose,
                  ...(spec.down ? { downbeats: [t.downbeat] } : {}),
                },
              }),
            ),
          );
        }
      log(`taps ${sys.name} ${c.clip.id}`);
    }
  }
  return { out, nullTaps };
}

export function tapsBlock(
  clips: TapClip[],
  systems: TapSystem[],
  run: ReturnType<typeof runTaps>,
): string {
  const { out, nullTaps } = run;
  const get = (s: string, cond: Cond, id: string) =>
    out.get(`${s}|${cond}|${id}`) ?? [];
  /** R / P / F1 over the clips of a mode, per seed, then the mean of the seeds. */
  const score = (
    s: string,
    cond: Cond,
    mode: "comp" | "solo",
    kind: "page" | "attacks",
  ) => {
    const ids = clips.filter((c) => c.clip.mode === mode).map((c) => c.clip.id);
    const seeds = Math.max(...ids.map((id) => get(s, cond, id).length));
    const rs: number[] = [];
    const ps: number[] = [];
    const fs: number[] = [];
    for (let k = 0; k < seeds; k++) {
      let hit = 0;
      let wr = 0;
      let tr = 0;
      for (const id of ids) {
        const list = get(s, cond, id);
        const m = list[Math.min(k, list.length - 1)]!;
        if (kind === "page") {
          hit += m.hit;
          wr += m.written;
          tr += m.truthN;
        } else {
          hit += m.aHit;
          wr += m.aWritten;
          tr += m.attackN;
        }
      }
      const r = tr ? hit / tr : 0;
      const p = wr ? hit / wr : 0;
      rs.push(r);
      ps.push(p);
      fs.push(f1(r, p));
    }
    return { r: mean(rs), p: mean(ps), f: mean(fs) };
  };
  const pulse = (s: string, cond: Cond, mode: "comp" | "solo") => {
    const ms = clips
      .filter((c) => c.clip.mode === mode)
      .flatMap((c) =>
        get(s, cond, c.clip.id).map((m) => ({ id: c.clip.id, m })),
      );
    const lost = ms.filter((x) => x.m.beatF < LOSE);
    const byClip = new Map<string, number>();
    for (const x of lost) byClip.set(x.id, (byClip.get(x.id) ?? 0) + 1);
    return {
      beat: mean(ms.map((x) => x.m.beatF)),
      down: mean(ms.map((x) => x.m.downF)),
      lost: lost.length,
      of: ms.length,
      byClip,
    };
  };
  const names = systems.map((s) => s.name);
  const top: (string | number)[][] = [];
  for (const [cond, label] of CONDS)
    for (const s of names)
      for (const mode of ["comp", "solo"] as const) {
        const pg = score(s, cond, mode, "page");
        const at = score(s, cond, mode, "attacks");
        const pl = cond in TAPPED ? pulse(s, cond, mode) : pulse(s, cond, mode);
        top.push([
          label,
          s,
          mode,
          pct(pg.r),
          pct(pg.p),
          pct(pg.f),
          pct(at.f),
          pct(pl.beat),
          pct(pl.down),
          cond in TAPPED ? `${pl.lost} of ${pl.of}` : "",
        ]);
      }
  const head = [
    "Beats",
    "System",
    "Mode",
    "page fixed R",
    "P",
    "F1",
    "attacks fixed F1",
    "written beat F",
    "downbeat F",
    "clip-runs with beat F < 60 %",
  ];
  const lostList: string[] = [];
  for (const cond of Object.keys(TAPPED))
    for (const s of names)
      for (const mode of ["comp", "solo"] as const) {
        const pl = pulse(s, cond as Cond, mode);
        if (pl.lost)
          lostList.push(
            `- ${CONDS.find((c) => c[0] === cond)![1]}, ${s} ${mode}: ${[...pl.byClip].map(([id, n]) => `${id} (${n} of ${SEEDS.length})`).join(", ")}`,
          );
      }
  const perClip: (string | number)[][] = [];
  const perClipBeats: (string | number)[][] = [];
  for (const c of clips)
    for (const s of names) {
      const row: (string | number)[] = [c.clip.id, c.clip.mode, s];
      for (const [cond] of CONDS) {
        const ms = get(s, cond, c.clip.id);
        row.push(pct(mean(ms.map((m) => (m.truthN ? m.hit / m.truthN : 0)))));
      }
      perClip.push(row);
      const r2: (string | number)[] = [c.clip.id, c.clip.mode, s];
      for (const cond of ["c8", "c16", "c32", "call", "d16", "e16"] as const) {
        const ms = get(s, cond, c.clip.id);
        const lost = ms.filter((m) => m.beatF < LOSE).length;
        r2.push(
          `${pct(mean(ms.map((m) => m.beatF)))} / ${pct(mean(ms.map((m) => m.downF)))}${lost ? ` (${lost} lost)` : ""}`,
        );
      }
      perClipBeats.push(r2);
    }
  const nulls = Object.keys(TAPPED)
    .map((k) => `${k}: ${nullTaps.get(k) ?? 0}`)
    .join(", ");
  return [
    "## Taps: how much do a few taps buy?",
    `Systems ${names.join(" and ")}; page written under each beat condition and scored with the metrics above (fixed origin, from the score's own time map; R / P / F1 summed over the clips of a mode, tapped rows the mean of ${SEEDS.length} seeds). **a** own beats (the app's analysis and map as hints). **b** own beats with the true tempo and meter and the best whole-beat \`shift\` in -3...3 picked by an oracle as the one that puts most written bar lines on true downbeats, then best page F1 (what \"A bar starts here\" can do today; the fixed-origin page score takes its offset from the score's own time map, so it is blind to bar phase, which shows in the downbeat F column). **c** simulated taps: N consecutive truth beats from the first downbeat at or after 25 % of the clip (N = all: every beat), each moved by uniform +-40 ms and a constant -15 ms (anticipation), one tap in the middle dropped, through \`beatsFromTaps\`; \`grid: { beats, loose: 0.045, downbeats: [the true downbeat nearest the middle of the window, tapped the same way] }\`. **d** as c without the downbeat (N = 16). **e** as c with \`loose: 0\` (N = 16). **f** the true beats and downbeats as the known grid (the ceiling). Written beat F and downbeat F: the written score's beats and bar lines (from its time map, pickup included) against the whole clip's truth, +-70 ms (the mean over clip-runs; for a, b and f too). A clip-run is one clip with one seed; it loses the pulse when its written beat F is under 60 %. Seeds that \`beatsFromTaps\` could not read (counted as own beats): ${nulls}. Nothing in the SDK was tuned to these clips.`,
    table(head, top),
    "### Where carrying the beats on loses the pulse (beat F under 60 %)",
    lostList.length ? lostList.join("\n") : "None.",
    "### Per clip: page fixed recall % (truth notes right; mean of seeds for the tapped columns)",
    table(["Clip", "Mode", "System", ...CONDS.map((c) => c[1])], perClip),
    "### Per clip: written beat F % / downbeat F % (mean of seeds; lost = seeds under 60 % beat F)",
    table(
      ["Clip", "Mode", "System", "c8", "c16", "c32", "c all", "d16", "e16"],
      perClipBeats,
    ),
  ].join("\n\n");
}
