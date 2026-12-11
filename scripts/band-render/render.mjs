#!/usr/bin/env node
/**
 * Render lab.band to audio files, offline, in headless Chromium with its output muted (nothing is
 * ever heard): the charts Bryan compares before and after a change to the band's sound.
 *   node scripts/band-render/render.mjs --out DIR --tag before [--only blues]
 * Writes DIR/<chart>-<tag>.wav and, with macOS's afconvert, a small .m4a beside it (the .wav is removed).
 */
import { createServer } from "vite";
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) =>
  args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const out = flag("--out") ?? join(here, "../../.cache/band-renders");
const tag = flag("--tag") ?? "render";
const only = flag("--only");
mkdirSync(out, { recursive: true });

const times = (chords, n) => Array.from({ length: n }, () => chords).flat();
/** The charts: Improv Jam Tracks' vamps, with the electric piano it uses. */
const BLUES = [
  "C7",
  "F7",
  "C7",
  "C7",
  "F7",
  "F7",
  "C7",
  "C7",
  "G7",
  "F7",
  "C7",
  "G7",
];
/**
 * The charts: Improv Jam Tracks' vamps, with the electric piano it uses, and the guitar. `chords` is
 * the form (the band plays it round and round, building as it goes); `bars` is how much to render.
 */
export const JOBS = [
  {
    id: "blues-C-96",
    bpm: 96,
    chords: BLUES,
    bars: 24,
    band: { style: "blues", instrument: "electric-piano" },
  },
  {
    id: "blues-guitar-C-96",
    bpm: 96,
    chords: BLUES,
    bars: 24,
    band: { style: "blues", instrument: "electric-guitar" },
  },
  {
    id: "funk-Cm-100",
    bpm: 100,
    chords: ["Cm7", "Cm7", "F7", "F7", "Cm7", "Cm7", "F7", "G7"],
    bars: 16,
    band: { style: "funk", instrument: "electric-piano" },
  },
  {
    id: "funk-guitar-Cm-100",
    bpm: 100,
    chords: ["Cm7", "Cm7", "F7", "F7", "Cm7", "Cm7", "F7", "G7"],
    bars: 16,
    band: { style: "funk", instrument: "electric-guitar" },
  },
  {
    id: "pop-C-104",
    bpm: 104,
    chords: times(["C", "G", "Am", "F"], 2),
    bars: 16,
    band: { style: "pop", instrument: "piano" },
  },
  {
    id: "pop-guitar-C-104",
    bpm: 104,
    chords: times(["C", "G", "Am", "F"], 2),
    bars: 16,
    band: { style: "pop", instrument: "electric-guitar" },
  },
  {
    id: "ballad-C-70",
    bpm: 70,
    chords: ["C", "Am", "F", "G", "C", "Em", "F", "G"],
    bars: 12,
    band: { style: "ballad", instrument: "piano" },
  },
  {
    id: "swing-C-132",
    bpm: 132,
    chords: times(["Dm7", "G7", "Cmaj7", "A7"], 2),
    bars: 24,
    band: {
      style: "medium swing",
      instrument: "piano",
      bassInstrument: "acoustic-bass",
    },
  },
  {
    id: "swing-guitar-C-132",
    bpm: 132,
    chords: times(["Dm7", "G7", "Cmaj7", "A7"], 2),
    bars: 24,
    band: {
      style: "medium swing",
      instrument: "electric-guitar",
      bassInstrument: "acoustic-bass",
    },
  },
  {
    id: "bossa-guitar-Dm-130",
    bpm: 130,
    chords: ["Dm7", "G7", "Cmaj7", "Cmaj7", "Dm7", "G7", "Em7", "A7"],
    bars: 16,
    band: {
      style: "bossa",
      instrument: "electric-guitar",
      bassInstrument: "acoustic-bass",
    },
  },
  {
    id: "rock-A-120",
    bpm: 120,
    chords: times(["A", "D", "E", "D"], 2),
    bars: 16,
    band: { style: "rock", instrument: "electric-guitar" },
  },
];
// --written: the parts as they were before the live players (for a before/after pair).
const written = process.argv.includes("--written");

const server = await createServer({ configFile: join(here, "vite.config.ts") });
await server.listen();
const browser = await chromium.launch({
  headless: true,
  args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error("page error:", e.message));
  page.on("console", (m) => {
    if (m.type() === "warning" || m.type() === "error")
      console.error(`[page ${m.type()}]`, m.text());
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => document.title === "ready", null, {
    timeout: 60_000,
  });
  for (const job of JOBS.filter((j) => !only || j.id.startsWith(only))) {
    const result = await page.evaluate(
      (j) => window.renderBand(j),
      written ? { ...job, band: { ...job.band, players: "written" } } : job,
    );
    if (!(result.peak > 0.05))
      throw new Error(`${job.id}: silent (peak ${result.peak})`);
    const wav = join(out, `${job.id}-${tag}.wav`);
    writeFileSync(wav, Buffer.from(result.wav, "base64"));
    let file = wav;
    try {
      const m4a = wav.replace(/\.wav$/, ".m4a");
      execFileSync("afconvert", [
        "-f",
        "m4af",
        "-d",
        "aac",
        "-b",
        "128000",
        wav,
        m4a,
      ]);
      rmSync(wav);
      file = m4a;
    } catch {
      // No afconvert (not a Mac): keep the WAV.
    }
    console.log(
      `${file}  ${result.seconds.toFixed(1)} s, peak ${result.peak.toFixed(2)}, ${result.recorded ? "recorded drummer" : "programmed drums"}, ${written ? "written parts" : result.comp ? "live players, recorded comping" : "live players"}, ${result.layered} layered and ${result.plain} plain sampler notes`,
    );
  }
} finally {
  await browser.close();
  await server.close();
}
