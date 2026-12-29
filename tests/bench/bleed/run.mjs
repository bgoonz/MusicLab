/**
 * node tests/bench/bleed/run.mjs [--set A|B] [--methods "a;b"] [--scenes "a;b"] [--jobs 4] [--out name]
 * One process a scene (up to --jobs at once), a line for each method. Offline: nothing is played.
 */
import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SCENES, scene } from "./scenes.mjs";
import { METHODS } from "./methods.mjs";
import { score } from "./score.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
};
const set = arg("set", "A");
const methods = arg("methods", Object.keys(METHODS).join(";")).split(";");
const one = arg("one", null);
const extra = JSON.parse(arg("options", "{}"));
if (one) {
  const rows = [];
  const made = new Map();
  for (const method of methods) {
    const needs = METHODS[method].needs ?? {};
    const key = JSON.stringify(needs);
    if (!made.has(key)) made.set(key, scene(one, set, { ...extra, ...needs }));
    const s = made.get(key);
    const start = performance.now();
    const did = METHODS[method](s);
    const ms = performance.now() - start;
    rows.push({ scene: one, method, ...score(s, did), ms, mb: Math.round(process.memoryUsage().rss / 1e6), note: did.note });
  }
  process.stdout.write(JSON.stringify(rows));
} else {
  const scenes = arg("scenes", Object.keys(SCENES).join(";")).split(";");
  const jobs = Number(arg("jobs", 4));
  const results = [];
  const queue = [...scenes];
  const worker = async () => {
    for (let name; (name = queue.shift()); )
      await new Promise((done) =>
        execFile(process.execPath, [fileURLToPath(import.meta.url), "--one", name, "--set", set, "--methods", methods.join(";"), "--options", JSON.stringify(extra)], { maxBuffer: 1e8 }, (error, out, err) => {
          if (error) console.error(name, err.slice(-1500));
          else results.push(...JSON.parse(out));
          done();
        }),
      );
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  const f = (v) => (v === null || Number.isNaN(v) ? "   —" : v.toFixed(1).padStart(6));
  for (const name of scenes) {
    console.log(`\n${name}`);
    for (const r of results.filter((r) => r.scene === name))
      console.log(`  ${r.method.padEnd(34)} removed ${f(r.removed)}  heard ${f(r.heard)}  clean ${f(r.clean)}  total ${f(r.total)}  ${(r.ms / 1000).toFixed(1).padStart(5)}s ${r.note ?? ""}`);
  }
  const mean = (rows, key) => {
    const v = rows.map((r) => r[key]).filter((v) => typeof v === "number");
    return v.reduce((a, b) => a + b, 0) / v.length;
  };
  console.log("\nmean of the scenes with bleed and playing");
  for (const method of methods) {
    const rows = results.filter((r) => r.method === method && !/headphones|not playing/.test(r.scene));
    console.log(`  ${method.padEnd(34)} removed ${f(mean(rows, "removed"))}  heard ${f(mean(rows, "heard"))}  clean ${f(mean(rows, "clean"))}  total ${f(mean(rows, "total"))}  ${(mean(rows, "ms") / 1000).toFixed(1)}s`);
  }
  if (arg("out", null)) {
    mkdirSync(new URL("./results/", import.meta.url), { recursive: true });
    writeFileSync(new URL(`./results/${arg("out", "")}.json`, import.meta.url), JSON.stringify(results));
  }
}
