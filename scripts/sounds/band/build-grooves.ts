/**
 * Builds the band's recorded drum grooves from Google Magenta's Groove MIDI Dataset (CC BY 4.0): real
 * drummers playing to a click, captured as MIDI. For each lab.patterns groove it takes one performance,
 * finds the eight bars in a row that best play that groove (no fills, steady time), plus the drummer's
 * own fills, and writes them as a few KB of JSON the SDK plays through the kit's samples
 * (packages/sdk/src/music/drums/recorded.ts). Only these bars are shipped, never the dataset.
 *
 *   npx tsx scripts/sounds/band/build-grooves.ts [--report]
 *
 * Expects the dataset's MIDI-only zip unpacked at ~/.cache/practice-lab-band-sound/gmd/groove
 * (https://storage.googleapis.com/magentadata/datasets/groove/groove-v1.0.0-midionly.zip, 3 MB).
 * Run it after render-sounds.ts / render-drums.ts: it adds `grooves` to the sound manifest.
 */
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { GROOVES } from "../../../packages/sdk/src/music/patterns";
import { feelFor } from "../../../packages/sdk/src/music/feel";
import {
  RECORDED_DRUMS,
  grooveSlug,
  type RecordedGrooveFile,
  type RecordedHit,
} from "../../../packages/sdk/src/music/drums/recorded";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const DATASET = `${homedir()}/.cache/practice-lab-band-sound/gmd/groove/`;
const OUT = `${ROOT}apps/sandbox/public/sounds/ms-basic/`;
const REPORT = process.argv.includes("--report");

/** The dataset's Roland TD-11 notes as the kit's drums. */
const NOTE: Record<number, string> = {
  36: "kick",
  38: "snare",
  40: "snare",
  37: "rim",
  48: "tom-high",
  50: "tom-high",
  45: "tom-mid",
  47: "tom-mid",
  43: "tom-low",
  58: "tom-low",
  46: "openhat",
  26: "openhat",
  42: "hat",
  22: "hat",
  44: "pedal-hat",
  49: "crash",
  55: "crash",
  57: "crash",
  52: "crash",
  51: "ride",
  59: "ride",
  53: "ride-bell",
};

/** How loud each drum's strong hits (its 90th percentile in the take) play, 0–1: the band's balance. */
const LEVEL: Record<string, number> = {
  kick: 0.86,
  snare: 0.88,
  rim: 0.62,
  hat: 0.7,
  openhat: 0.62,
  "pedal-hat": 0.45,
  ride: 0.7,
  "ride-bell": 0.62,
  crash: 0.6,
  "tom-high": 0.8,
  "tom-mid": 0.8,
  "tom-low": 0.82,
};

interface Pick {
  /** The performance: "drummer/session/number" (the start of its file name in the dataset). */
  take: string;
  /** Another take (same style and tempo range) to borrow fills from when this one has none. */
  fillsFrom?: string;
  /** The groove is in triplets (swing, shuffle, 12/8). */
  triplet?: boolean;
  /** Played straight whatever the off-beats measure (a samba's "a" of the beat isn't swing). */
  straight?: boolean;
}

/**
 * One performance per groove, chosen by how closely and how steadily it plays the groove (10 Dec 2026).
 * Grooves not listed keep their programmed pattern: the dataset's jazz swing, bossa, reggae, country
 * and Latin percussion takes were too loose or too far from the groove to pick without listening.
 */
const PICKS: Record<string, Pick> = {
  rock: { take: "drummer9/session1/14_" },
  pop: { take: "drummer1/session3/18_" },
  ballad: {
    take: "drummer1/eval_session/4_",
    fillsFrom: "drummer7/session3/11_",
  },
  funk: {
    take: "drummer7/eval_session/2_",
    fillsFrom: "drummer7/session3/65_",
  },
  fusion: { take: "drummer1/session3/16_" },
  "hip-hop": { take: "drummer8/session2/9_" },
  shuffle: { take: "drummer8/session2/22_", triplet: true },
  "12/8 blues": { take: "drummer1/session2/180_", triplet: true },
  gospel: { take: "drummer1/session2/180_", triplet: true },
  disco: { take: "drummer1/session3/6_" },
  samba: { take: "drummer1/session1/28_", straight: true },
};

interface Hit {
  beat: number;
  drum: string;
  velocity: number;
}

function parseMidi(data: Uint8Array): Hit[] {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const division = view.getUint16(12);
  const tracks = view.getUint16(10);
  const hits: Hit[] = [];
  let p = 14;
  for (let track = 0; track < tracks; track++) {
    const end = p + 8 + view.getUint32(p + 4);
    let q = p + 8;
    let tick = 0;
    let status = 0;
    const varint = () => {
      let value = 0;
      for (;;) {
        const byte = data[q++]!;
        value = (value << 7) | (byte & 127);
        if (!(byte & 128)) return value;
      }
    };
    while (q < end) {
      tick += varint();
      const byte = data[q]!;
      if (byte === 0xff) {
        q += 2;
        const length = varint();
        q += length;
      } else if (byte === 0xf0 || byte === 0xf7) {
        q += 1;
        const length = varint();
        q += length;
      } else {
        if (byte & 128) {
          status = byte;
          q++;
        }
        const kind = status & 0xf0;
        if (kind === 0xc0 || kind === 0xd0) q += 1;
        else {
          const note = data[q]!;
          const velocity = data[q + 1]!;
          q += 2;
          if (kind === 0x90 && velocity > 0 && NOTE[note])
            hits.push({ beat: tick / division, drum: NOTE[note]!, velocity });
        }
      }
    }
    p = end;
  }
  return hits.sort((a, b) => a.beat - b.beat);
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)]! : 0;
};
const mean = (values: number[]) =>
  values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);
const KEEPERS = new Set(["hat", "ride", "openhat", "ride-bell"]);

async function findTake(prefix: string) {
  const slash = prefix.lastIndexOf("/");
  const folder = prefix.slice(0, slash + 1);
  const start = prefix.slice(slash + 1);
  const file = (await readdir(DATASET + folder)).find(
    (name) =>
      name.startsWith(start) &&
      name.includes("_beat_4-4") &&
      name.endsWith(".mid"),
  );
  if (!file) throw new Error(`no 4/4 beat take starts with ${prefix}`);
  return folder + file;
}

/** A take as bars of hits: time moved so the drummer sits on the click, loudness set per drum. */
async function loadTake(prefix: string, triplet: boolean) {
  const file = await findTake(prefix);
  const bpm = Number(/_(\d+)_beat_/.exec(file)![1]);
  let hits = parseMidi(new Uint8Array(await readFile(DATASET + file)));
  // The whole take sits a little ahead of or behind the click (the player and the kit's latency):
  // centre it, and keep how the hits sit against each other.
  const step = triplet ? 1 / 3 : 0.25;
  const offset = median(
    hits
      .filter(
        (h) =>
          h.velocity > 50 && ["kick", "snare", "ride", "hat"].includes(h.drum),
      )
      .map((h) => h.beat - Math.round(h.beat / step) * step),
  );
  hits = hits.map((h) => ({ ...h, beat: h.beat - offset }));
  // A pad that triggers twice: keep the louder hit.
  hits = hits.filter(
    (h, i) =>
      !hits.some(
        (other, j) =>
          j !== i &&
          other.drum === h.drum &&
          Math.abs(other.beat - h.beat) < 0.03 &&
          (other.velocity > h.velocity ||
            (other.velocity === h.velocity && j < i)),
      ),
  );
  for (const drum of new Set(hits.map((h) => h.drum))) {
    const own = hits.filter((h) => h.drum === drum);
    const sorted = own.map((h) => h.velocity).sort((a, b) => a - b);
    const strong = sorted[Math.floor(sorted.length * 0.9)] ?? 100;
    for (const h of own)
      h.velocity = Math.min(1, (h.velocity / strong) * (LEVEL[drum] ?? 0.7));
  }
  const bars: Hit[][] = [];
  for (const h of hits) {
    // A hit just before the bar line belongs to the next bar.
    const bar = Math.floor((h.beat + 0.12) / 4);
    (bars[bar] ??= []).push({ ...h, beat: h.beat - bar * 4 });
  }
  for (let i = 0; i < bars.length; i++) bars[i] ??= [];
  const snares = bars.map((b) => b.filter((h) => h.drum === "snare").length);
  const sizes = bars.map((b) => b.length);
  const usualSnares = median(snares);
  const usualSize = median(sizes);
  /** Bars that aren't the plain groove: fills, crashes mid-bar, stops. */
  const odd = bars.map(
    (b, i) =>
      b.some((h) => h.drum.startsWith("tom")) ||
      snares[i]! >= usualSnares + 3 ||
      b.some((h) => h.drum === "crash" && h.beat > 0.3) ||
      sizes[i]! < usualSize * 0.6 ||
      sizes[i]! > usualSize * 1.5,
  );
  return { file, bpm, bars, odd, step };
}

const grid = (beat: number, step: number) =>
  ((Math.round(beat / step) % Math.round(4 / step)) + Math.round(4 / step)) %
  Math.round(4 / step);
const f1 = (a: Set<number>, b: Set<number>) => {
  if (!a.size && !b.size) return 1;
  let both = 0;
  for (const x of a) if (b.has(x)) both++;
  return (2 * both) / (a.size + b.size);
};

/** How closely a bar plays the written groove: kick, backbeat and how busy the cymbals are. */
function likeness(bar: Hit[], name: string, step: number) {
  const written = GROOVES[name]!.events.filter((e) => e.drum);
  const at = (hits: { beat: number }[]) =>
    new Set(hits.map((h) => grid(h.beat, step)));
  const kick = f1(
    at(bar.filter((h) => h.drum === "kick")),
    at(written.filter((e) => e.drum === "kick")),
  );
  const snare = f1(
    at(
      bar.filter(
        (h) => (h.drum === "snare" || h.drum === "rim") && h.velocity >= 0.45,
      ),
    ),
    at(
      written.filter(
        (e) =>
          (e.drum === "snare" || e.drum === "rim") && (e.velocity ?? 0.8) > 0.4,
      ),
    ),
  );
  const keepers = bar.filter((h) => KEEPERS.has(h.drum)).length;
  const writtenKeepers = written.filter(
    (e) => KEEPERS.has(e.drum!) || e.drum === "shaker" || e.drum === "cowbell",
  ).length;
  const busy =
    Math.min(keepers, writtenKeepers) / Math.max(keepers, writtenKeepers, 1);
  return 0.4 * kick + 0.4 * snare + 0.2 * busy;
}

/** The start of the `length` plain bars in a row that best play the groove, steadiest first. */
function bestRun(
  take: Awaited<ReturnType<typeof loadTake>>,
  name: string,
  length: number,
) {
  const msPerBeat = 60_000 / take.bpm;
  let best: { start: number; score: number } | null = null;
  for (let start = 1; start + length < take.bars.length; start++) {
    if (take.odd.slice(start, start + length).some(Boolean)) continue;
    const run = take.bars.slice(start, start + length);
    const spread = run
      .flat()
      .filter(
        (h) => (h.drum === "kick" || h.drum === "snare") && h.velocity > 0.4,
      )
      .map(
        (h) =>
          (h.beat - Math.round(h.beat / take.step) * take.step) * msPerBeat,
      );
    const centre = mean(spread);
    const loose = Math.sqrt(mean(spread.map((ms) => (ms - centre) ** 2)));
    const score =
      mean(run.map((bar) => likeness(bar, name, take.step))) -
      Math.max(0, loose - 8) / 100;
    if (!best || score > best.score) best = { start, score };
  }
  return best;
}

/** Swing as lab.band counts it (0 straight, 1 triplets), from where the off-beats of `step` fall. */
function swingOf(bars: Hit[][], step: 0.5 | 0.25) {
  const pair = step * 2;
  const places = bars
    .flat()
    .filter((h) => ["hat", "ride", "snare", "kick"].includes(h.drum))
    .map((h) => (((h.beat % pair) + pair) % pair) / pair)
    .filter((f) => f > 0.42 && f < 0.72);
  if (places.length < 8) return 0;
  const swing = Math.min(1, Math.max(0, (median(places) - 0.5) * 6));
  return swing < 0.12 ? 0 : Math.round(swing * 100) / 100;
}

const pack = (bar: Hit[]): RecordedHit[] =>
  bar
    .filter((h) => RECORDED_DRUMS.includes(h.drum as never))
    .map(
      (h) =>
        [
          Math.round(Math.max(-0.02, h.beat) * 1000) / 1000,
          RECORDED_DRUMS.indexOf(h.drum as never),
          Math.round(Math.max(0.05, h.velocity) * 100) / 100,
        ] as RecordedHit,
    )
    .sort((a, b) => a[0] - b[0]);

/** The take's fills: bars that leave the groove and lead into a plain bar; small ones and big ones. */
function fillsOf(take: Awaited<ReturnType<typeof loadTake>>) {
  const found: { bar: Hit[]; size: number }[] = [];
  for (let i = 1; i + 1 < take.bars.length; i++) {
    if (!take.odd[i] || take.odd[i + 1]) continue;
    // The crash that ends a fill is the next bar's; one inside the bar isn't a fill we can loop.
    const bar = take.bars[i]!.filter((h) => h.drum !== "crash" || h.beat < 0.3);
    const busy = bar.filter(
      (h) =>
        h.beat >= 2 &&
        (h.drum === "snare" || h.drum.startsWith("tom")) &&
        h.velocity > 0.3,
    ).length;
    const early = bar.filter(
      (h) => h.beat < 2 && h.drum.startsWith("tom"),
    ).length;
    // A fill lives in the second half of the bar; skip bars that wander from the start.
    if (busy < 3 || early > 1 || bar.length < 6) continue;
    found.push({ bar, size: busy });
  }
  found.sort((a, b) => a.size - b.size);
  const short = found.slice(0, Math.min(2, Math.ceil(found.length / 2)));
  const long = found.slice(short.length).slice(-2);
  return { short: short.map((f) => f.bar), long: long.map((f) => f.bar) };
}

function tab(bar: RecordedHit[]) {
  const lines: string[] = [];
  RECORDED_DRUMS.forEach((drum, index) => {
    const row = Array.from({ length: 48 }, () => ".");
    let any = false;
    for (const [beat, d, v] of bar) {
      if (d !== index) continue;
      const k = Math.round(beat * 12);
      if (k >= 0 && k < 48) {
        row[k] = v < 0.35 ? "g" : v < 0.7 ? "x" : "X";
        any = true;
      }
    }
    if (any)
      lines.push(
        `${drum.padStart(10)} |${[0, 12, 24, 36].map((i) => row.slice(i, i + 12).join("")).join("|")}|`,
      );
  });
  return lines.join("\n");
}

async function main() {
  await rm(`${OUT}grooves`, { recursive: true, force: true });
  await mkdir(`${OUT}grooves`, { recursive: true });
  const listed: Record<string, string> = {};
  const credits: string[] = [];
  let bytes = 0;
  for (const [name, pick] of Object.entries(PICKS)) {
    if (!GROOVES[name]) throw new Error(`no groove "${name}"`);
    const take = await loadTake(pick.take, Boolean(pick.triplet));
    if (process.env.DEBUG === name)
      console.log(
        take.bars
          .map(
            (b, i) =>
              `${i}:${take.odd[i] ? "F" : likeness(b, name, take.step).toFixed(2)}`,
          )
          .join(" "),
      );
    const run = bestRun(take, name, 8) ?? bestRun(take, name, 4);
    if (!run) throw new Error(`${name}: no plain run of bars in ${take.file}`);
    const length = bestRun(take, name, 8) ? 8 : 4;
    const bars = take.bars
      .slice(run.start, run.start + length)
      // Crashes come from the arranger (the top of a chorus, after a fill).
      .map((bar) => bar.filter((h) => h.drum !== "crash"));
    let fills = fillsOf(take);
    let fillsFile = take.file;
    if (!fills.short.length && !fills.long.length && pick.fillsFrom) {
      const other = await loadTake(pick.fillsFrom, Boolean(pick.triplet));
      fills = fillsOf(other);
      fillsFile = other.file;
    }
    const swing = pick.straight
      ? 0
      : swingOf(bars, feelFor(undefined, name).swingStep);
    const file: RecordedGrooveFile = {
      version: 1,
      groove: name,
      source: take.file.replace(/\.mid$/, ""),
      bpm: take.bpm,
      swing,
      drums: [...RECORDED_DRUMS],
      bars: bars.map(pack),
      fills: { short: fills.short.map(pack), long: fills.long.map(pack) },
    };
    const path = `grooves/${grooveSlug(name)}.json`;
    const json = JSON.stringify(file);
    bytes += json.length;
    await writeFile(`${OUT}${path}`, json);
    listed[name] = path;
    credits.push(
      `- ${name}: ${take.file}${fillsFile !== take.file ? ` (fills: ${fillsFile})` : ""}`,
    );
    console.log(
      `${name.padEnd(11)} ${take.file}  bars ${run.start}–${run.start + length - 1}  likeness ${run.score.toFixed(2)}  swing ${swing}  fills ${fills.short.length}+${fills.long.length}  ${(json.length / 1024).toFixed(1)} KB`,
    );
    if (REPORT) {
      console.log(`${tab(file.bars[0]!)}\n\n${tab(file.bars[1]!)}`);
      for (const fill of [...file.fills.short, ...file.fills.long])
        console.log(`  fill:\n${tab(fill)}`);
    }
  }

  const manifestPath = `${OUT}manifest.json`;
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    source: string;
    license: string;
    grooves?: Record<string, string>;
  };
  manifest.grooves = listed;
  if (!manifest.source.includes("Groove MIDI")) {
    manifest.source +=
      "; drum grooves played by the drummers of Google Magenta's Groove MIDI Dataset";
    manifest.license += "; Groove MIDI Dataset CC-BY 4.0";
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const licensePath = `${OUT}LICENSE.md`;
  const current = await readFile(licensePath, "utf8");
  const marker = "\n\n---\n\n# Drum grooves: Groove MIDI Dataset\n";
  const section = `${marker}
The drum grooves and fills in grooves/*.json are excerpts (eight bars and a few fills each) of
performances from the **Groove MIDI Dataset** by Jon Gillick, Adam Roberts, Jesse Engel, Douglas Eck
and David Bamman (Google Magenta, https://magenta.tensorflow.org/datasets/groove; "Learning to Groove
with Inverse Sequence Transformations", ICML 2019), licensed under **Creative Commons Attribution 4.0
International** (https://creativecommons.org/licenses/by/4.0/). Changes: cut to the bars used, moved
onto the click, loudness set per drum, crashes removed, stored as JSON. Takes used:

${credits.join("\n")}
`;
  const start = current.indexOf(marker);
  const rest = start < 0 ? "" : current.slice(start + marker.length);
  const next = rest.indexOf("\n\n---\n\n# ");
  await writeFile(
    licensePath,
    start < 0
      ? current.trimEnd() + section
      : current.slice(0, start) + section + (next < 0 ? "" : rest.slice(next)),
  );
  console.log(`total ${(bytes / 1024).toFixed(0)} KB of grooves`);
}

await main();
