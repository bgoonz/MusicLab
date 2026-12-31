// Machine-local aggregate only. Never record command lines, environment, paths or test output.
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { sharedDir } from "./shared-dir.mjs";

export function summary(rows) {
  const lines = [];
  for (const [job, runs] of Map.groupBy(rows, (x) => x.job)) {
    const percentile = (key, p) =>
      runs.map((x) => x[key]).sort((a, b) => a - b)[
        Math.ceil(p * runs.length) - 1
      ];
    lines.push(
      job +
        " " +
        runs.length +
        " runs, " +
        runs.filter((x) => x.code !== 0).length +
        " unsuccessful, queue p50/p90 " +
        percentile("queue", 0.5) +
        "/" +
        percentile("queue", 0.9) +
        "s, run p50/p90 " +
        percentile("run", 0.5) +
        "/" +
        percentile("run", 0.9) +
        "s",
    );
  }
  return lines;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const file = join(sharedDir(process.cwd()), "heavy.jsonl");
  if (process.argv[2] === "record") {
    const [job, commit, queued, start, end, slot, code] = process.argv.slice(3);
    if (
      !["checks", "browser", "deploy", "other"].includes(job) ||
      !/^[a-f0-9]{40,64}$/.test(commit)
    )
      process.exit(1);
    appendFileSync(
      file,
      JSON.stringify({
        job,
        commit,
        start: +start,
        queue: +start - +queued,
        run: +end - +start,
        slot: +slot,
        code: +code,
      }) + "\n",
      { mode: 0o600 },
    );
  } else {
    let text = "";
    try {
      text = readFileSync(file, "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    const rows = text
      .trim()
      .split("\n")
      .flatMap((line) => {
        try {
          return [JSON.parse(line)];
        } catch {
          return [];
        }
      })
      .slice(-100);
    console.log(summary(rows).join("\n") || "No heavy runs recorded yet.");
  }
}
