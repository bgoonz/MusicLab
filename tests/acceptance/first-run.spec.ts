import { test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { soundsPlanned } from "../../scripts/bench/bench-score";
import { fitsCheck, LoadError, loadTool, stubMidi } from "./probes";

/**
 * The automatic first-run check for a prompt-comparison run (docs/plans/ai-and-money/ai-build-cost-and-speed.md, "How
 * quality is protected"): every tool the run built is opened in the Workshop's sandbox, headless and muted
 * (tests/mute.ts, through the e2e config), its Start or Play is pressed, and any error is collected. It
 * measures "works the first time" directly, for any tool, without a corpus case. Results are recorded, not
 * asserted; nothing runs without FIRST_RUN_BENCH.
 *
 *   FIRST_RUN_BENCH=bench/results/prompt/<run>.json \
 *     scripts/heavy.sh npx playwright test -c playwright.acceptance.config.ts first-run --workers=2
 *
 * Writes bench/results/first-run/<run>.json (not beside the run: the comparison page reads every file in
 * bench/results/prompt/ as a run): per result, whether it loaded, started (the clock ran or a sound
 * played), whether the audio clock then moved, how many error lines it logged, how many of its sounds were given a planned time, whether
 * Stop stopped it and whether it fits a phone (`npm run bench -- --suite score` reads them).
 */

const here = fileURLToPath(new URL(".", import.meta.url));
const root = join(here, "..", "..");
const benchFile = process.env.FIRST_RUN_BENCH;

interface BenchResult {
  fixtureId: string;
  arm: string;
  rep: number;
  tool?: { manifest: unknown; html: string };
}

const run = benchFile
  ? (JSON.parse(readFileSync(join(root, benchFile), "utf8")) as {
      id: string;
      results: BenchResult[];
    })
  : null;
const toolFile = (tool: { manifest: unknown; html: string }) =>
  `<script type="application/lab-manifest">${JSON.stringify(tool.manifest)}</script>\n${tool.html}`;
const outDir = join(root, "test-results", "first-run");

for (const result of run?.results.filter((r) => r.tool) ?? []) {
  const label = `${result.fixtureId}--${result.arm}--${result.rep}`;
  test(label, async ({ page }) => {
    test.setTimeout(60_000);
    await stubMidi(page);
    let record: {
      loaded: boolean;
      started: boolean | null;
      errors: number;
      firstError?: string;
      scheduled?: { sounds: number; ahead: number } | null;
      audioRan?: boolean | null;
      stopped?: boolean | null;
      fitsPhone?: boolean | null;
    };
    try {
      const probe = await loadTool(page, toolFile(result.tool!));
      const sounded = await probe.start();
      const started = sounded || probe.startChanged;
      await page.waitForTimeout(4_000);
      // The browser's own note about a resize it will finish next frame, not a fault in the tool.
      const errors = (await probe.noErrors()).filter(
        (line) => !line.includes("ResizeObserver loop"),
      );
      const scheduled = sounded
        ? soundsPlanned((await probe.recorded()).sounds)
        : null;
      const audioRan = sounded ? await probe.audioRuns() : null;
      const passOf = (id: string) =>
        probe.checks.find((c) => c.id === id)?.pass ?? null;
      if (sounded) await probe.stop();
      await page.setViewportSize({ width: 393, height: 852 });
      await page.waitForTimeout(500);
      await fitsCheck(probe);
      record = {
        loaded: true,
        started,
        errors: errors.length,
        scheduled,
        audioRan,
        stopped: passOf("stop"),
        fitsPhone: passOf("fits"),
        ...(errors[0] ? { firstError: String(errors[0]).slice(0, 300) } : {}),
      };
    } catch (error) {
      if (!(error instanceof LoadError)) throw error;
      record = { loaded: false, started: null, errors: 0 };
    }
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
      join(outDir, `${run!.id}--${label.replace(/[^a-z0-9.+-]+/gi, "_")}.json`),
      JSON.stringify(
        {
          fixtureId: result.fixtureId,
          arm: result.arm,
          rep: result.rep,
          ...record,
        },
        null,
        2,
      ),
    );
  });
}

test.afterAll(() => {
  if (!run) return;
  // One summary beside the run file, from every per-tool result written so far.
  const rows = run.results
    .filter((r) => r.tool)
    .flatMap((r) => {
      const label = `${r.fixtureId}--${r.arm}--${r.rep}`;
      try {
        return [
          JSON.parse(
            readFileSync(
              join(
                outDir,
                `${run.id}--${label.replace(/[^a-z0-9.+-]+/gi, "_")}.json`,
              ),
              "utf8",
            ),
          ) as Record<string, unknown>,
        ];
      } catch {
        return [];
      }
    });
  const summaries = join(root, "bench", "results", "first-run");
  mkdirSync(summaries, { recursive: true });
  writeFileSync(
    join(summaries, basename(benchFile!)),
    JSON.stringify({ run: basename(benchFile!), results: rows }, null, 2),
  );
});
