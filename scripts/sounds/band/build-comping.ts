/**
 * Builds the band's recorded comping from GuitarSet (Xi, Bittner, Pauwels, Ye and Bello, ISMIR 2018;
 * CC BY 4.0; https://zenodo.org/records/3371780): six guitarists comping in five styles, with every
 * note of every string annotated. For each style it picks the steadiest take and keeps how the player
 * strummed twelve bars (when, how long, how many strings, down or up), not the notes: the band voices
 * the chart's own chords. Writes apps/sandbox/public/sounds/ms-basic/comping/<name>.json and lists
 * them in the sound manifest.
 *
 *   npx tsx scripts/sounds/band/build-comping.ts [--report]
 *
 * Needs the dataset's annotation.zip (39 MB) unpacked in
 * ~/.cache/practice-lab-band-sound/guitarset/jams/. Run it after build-grooves.ts.
 */
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve } from "node:path";
import type {
  RecordedCompFile,
  RecordedStrumData,
} from "../../../packages/sdk/src/music/comping/recorded-comp";

const SOURCE = resolve(
  homedir(),
  ".cache/practice-lab-band-sound/guitarset/jams",
);
const OUT = resolve("apps/sandbox/public/sounds/ms-basic");
const REPORT = process.argv.includes("--report");

/** GuitarSet's style codes, the file each becomes, and whether its off-beats are swung. */
const STYLES: Record<
  string,
  { name: string; triplet?: boolean; take?: string }
> = {
  Rock: { name: "rock" },
  SS: { name: "singer-songwriter" },
  BN: { name: "bossa" },
  Jazz: { name: "jazz", triplet: true },
  Funk: { name: "funk" },
};

interface Jams {
  annotations: {
    namespace: string;
    annotation_metadata?: { data_source?: string };
    data: { time: number; duration: number; value: number }[];
  }[];
}
interface Strum {
  beat: number;
  duration: number;
  strings: number[];
  spread: number;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)]! : 0;
};

function strumsOf(jams: Jams) {
  const bpm = Number(
    jams.annotations.find((a) => a.namespace === "tempo")?.data[0]?.value,
  );
  const beats = jams.annotations.find((a) => a.namespace === "beat_position")
    ?.data.length;
  if (!bpm || !beats) return null;
  const perBeat = 60 / bpm;
  const notes = jams.annotations
    .filter((a) => a.namespace === "note_midi")
    .flatMap((a) =>
      a.data.map((n) => ({
        string: Number(a.annotation_metadata?.data_source ?? 0),
        time: n.time,
        duration: n.duration,
      })),
    )
    .sort((a, b) => a.time - b.time);
  // Notes that start within 60 ms of a strum's first string are that strum.
  const strums: Strum[] = [];
  let group: typeof notes = [];
  const flush = () => {
    if (!group.length) return;
    const first = group[0]!;
    const last = group.at(-1)!;
    // Down (low strings first) is positive, up negative.
    const down =
      group.length < 2 || last.string === first.string
        ? 1
        : last.string > first.string
          ? 1
          : -1;
    strums.push({
      beat: first.time / perBeat,
      duration: median(group.map((n) => n.duration)) / perBeat,
      strings: [...new Set(group.map((n) => n.string))].sort(),
      spread: down * (last.time - first.time) * 1000,
    });
    group = [];
  };
  for (const note of notes) {
    if (group.length && note.time - group[0]!.time > 0.06) flush();
    group.push(note);
  }
  flush();
  return { bpm, bars: Math.floor(beats / 4), strums };
}

/** The nearest place on the grid: sixteenths, or swung eighths (thirds of a beat) for jazz. */
const gridOf = (beat: number, triplet: boolean) =>
  triplet ? Math.round(beat * 3) / 3 : Math.round(beat * 4) / 4;

async function main() {
  const files = (await readdir(SOURCE)).filter((f) => f.endsWith("_comp.jams"));
  await rm(resolve(OUT, "comping"), { recursive: true, force: true });
  await mkdir(resolve(OUT, "comping"), { recursive: true });
  const listed: Record<string, string> = {};
  let bytes = 0;
  for (const [code, style] of Object.entries(STYLES)) {
    const takes: {
      file: string;
      bpm: number;
      bars: RecordedStrumData[][];
      error: number;
      density: number;
    }[] = [];
    for (const file of files.filter((f) => f.split("_")[1]!.startsWith(code))) {
      const parsed = strumsOf(
        JSON.parse(await readFile(resolve(SOURCE, file), "utf8")) as Jams,
      );
      if (!parsed || parsed.bars < 12) continue;
      // Centre the take: the player's strums on the beat sit, on average, on the click.
      const onBeat = parsed.strums
        .map((s) => s.beat - Math.round(s.beat))
        .filter((d) => Math.abs(d) < 0.15);
      const offset = median(onBeat);
      const strums = parsed.strums.map((s) => ({
        ...s,
        beat: s.beat - offset,
      }));
      const error = Math.sqrt(
        strums.reduce(
          (sum, s) =>
            sum + (s.beat - gridOf(s.beat, Boolean(style.triplet))) ** 2,
          0,
        ) / Math.max(1, strums.length),
      );
      const bars: RecordedStrumData[][] = Array.from({ length: 12 }, () => []);
      for (const s of strums) {
        // A strum just ahead of a bar line belongs to the bar it leads into.
        const bar = Math.floor((s.beat + 0.12) / 4);
        if (bar < 0 || bar >= 12) continue;
        const count = s.strings.length;
        const part =
          count === 2 && s.strings.every((x) => x <= 2)
            ? 3
            : count === 1 && s.strings[0]! <= 2
              ? 1
              : count >= 2 && s.strings.every((x) => x >= 3)
                ? 2
                : count === 1
                  ? 2
                  : 0;
        bars[bar]!.push([
          Math.round((s.beat - bar * 4) * 1000) / 1000,
          Math.round(Math.min(4, Math.max(0.1, s.duration)) * 100) / 100,
          Math.round((0.44 + 0.045 * count) * 100) / 100,
          Math.round(s.spread),
          part,
        ]);
      }
      takes.push({
        file: file.replace("_comp.jams", ""),
        bpm: parsed.bpm,
        bars,
        error,
        density: strums.length / 12,
      });
    }
    const typical = median(takes.map((t) => t.density));
    // The steadiest take that is about as busy as the style's takes usually are, and has no empty bar.
    const ranked = takes
      .filter((t) => t.bars.every((bar) => bar.length))
      .map((t) => ({
        ...t,
        score: t.error + 0.02 * Math.abs(t.density - typical),
      }))
      .sort((a, b) => a.score - b.score);
    const pick = style.take
      ? ranked.find((t) => t.file === style.take)
      : ranked[0];
    if (!pick) {
      console.warn(`${code}: no usable take`);
      continue;
    }
    const data: RecordedCompFile = {
      version: 1,
      name: style.name,
      source: `GuitarSet ${pick.file}_comp`,
      bpm: pick.bpm,
      bars: pick.bars,
    };
    const path = `comping/${style.name}.json`;
    const text = JSON.stringify(data);
    await writeFile(resolve(OUT, path), text);
    bytes += text.length;
    listed[style.name] = path;
    console.log(
      `${style.name.padEnd(18)} ${pick.file.padEnd(22)} ${pick.bpm} bpm, ${pick.density.toFixed(1)} strums a bar (style median ${typical.toFixed(1)}), timing error ${pick.error.toFixed(3)} beats, ${takes.length} takes`,
    );
    if (REPORT)
      pick.bars.forEach((bar, i) => {
        const cells = Array.from({ length: 16 }, () => ".");
        for (const [beat, , , spread, part] of bar) {
          const at = Math.max(0, Math.min(15, Math.round(beat * 4)));
          cells[at] =
            part === 1
              ? "b"
              : part === 3
                ? "B"
                : part === 2
                  ? "h"
                  : spread < 0
                    ? "u"
                    : "D";
        }
        console.log(`   ${String(i + 1).padStart(2)} ${cells.join("")}`);
      });
  }
  const manifestPath = resolve(OUT, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    comping?: Record<string, string>;
    license?: string;
  };
  manifest.comping = listed;
  const note =
    "; comping rhythms played by the guitarists of GuitarSet (CC BY 4.0)";
  if (manifest.license && !manifest.license.includes("GuitarSet"))
    manifest.license += note;
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  const licensePath = resolve(OUT, "LICENSE.md");
  const marker = "\n\n---\n\n# Comping rhythms: GuitarSet\n";
  const license = (await readFile(licensePath, "utf8")).split(marker)[0]!;
  await writeFile(
    licensePath,
    `${license}${marker}
The strumming in comping/*.json (twelve bars a style: when each strum falls, how long it rings, how
many strings, down or up) is taken from the note annotations of **GuitarSet** by Qingyang Xi, Rachel
M. Bittner, Johan Pauwels, Xuzhou Ye and Juan P. Bello ("GuitarSet: A Dataset for Guitar
Transcription", ISMIR 2018), https://zenodo.org/records/3371780, licensed under the Creative Commons
Attribution 4.0 International licence (https://creativecommons.org/licenses/by/4.0/). Changes: one
take per style, timing centred on the beat, pitches left out (the band plays its own chord voicings).

${Object.entries(listed)
  .map(([name, path]) => `- ${path}: ${name}`)
  .join("\n")}
`,
  );
  console.log(`total ${(bytes / 1024).toFixed(1)} KB of comping`);
}

void main();
