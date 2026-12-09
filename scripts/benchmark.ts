// Model benchmark for choosing the default tool-generation model.
//
//   npm run bench                       every prompt × every setup (spends OpenRouter credit)
//   npm run bench -- --only opus-medium,deepseek-flash --prompts 1,3
//   npm run bench -- --prompt "A drone in D with a fifth"   your own prompt instead of the built-in ones
//   npm run bench -- --dry              no API calls: a fake model, to check the plumbing
//
// Each generation goes through the same code the app uses (generateTool: prompt, validation and one
// automatic fix of an invalid file). Results, including every generated tool, are written to
// bench/results/<run>.json after each one finishes, so a stopped run keeps what it has. Open
// http://localhost:5173/dev/models while `npm run dev` runs to compare them side by side.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  createOpenRouterModel,
  generateTool,
  type ChatModel,
} from "@practice-lab/generator";
import {
  BENCH_PROMPTS,
  BENCH_SETUPS,
  runId,
  type BenchRun,
} from "../apps/web/src/admin/bench-config";
import { ENV_FILE, loadSources } from "../apps/server/src/sources";

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

/** For --dry: a valid little tool after a short pause, no network. */
function fakeChat(): ChatModel {
  return {
    async complete(request) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const text = `A test tool.\n\`\`\`html\n<script type="application/lab-manifest">${JSON.stringify({ id: "x", version: 1, sdkVersion: "0", title: `Dry run (${request.model})`, description: "A placeholder from a dry run.", category: "Rhythm", instructions: "Nothing to do; this checks the benchmark plumbing." })}</script>\n<p style="padding:24px">Dry run for ${request.model} at ${request.effort} effort.</p>\n<script>lab.clock.bpm = 90;</script>\n\`\`\``;
      return {
        text,
        finishReason: "stop",
        usage: {
          model: request.model,
          promptTokens: 1000,
          completionTokens: 200,
          cachedTokens: 0,
          cost: 0,
        },
      };
    },
  };
}

async function main() {
  const dry = process.argv.includes("--dry");
  if (!dry) {
    try {
      process.loadEnvFile(ENV_FILE);
    } catch {
      // no .env: the key may be in the environment
    }
  }
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!dry && !apiKey)
    throw new Error(
      "Set OPENROUTER_API_KEY in .env (or the environment), or use --dry.",
    );

  const only = argument("only")
    ?.split(",")
    .map((s) => s.trim());
  const promptNumbers = argument("prompts")?.split(",").map(Number);
  const custom = argument("prompt")?.trim();
  const setups = BENCH_SETUPS.filter((s) => !only || only.includes(s.id));
  // --prompt "…" compares the setups on your own prompt instead of the built-in ones.
  const prompts = custom
    ? [{ id: "custom", text: custom }]
    : BENCH_PROMPTS.filter(
        (_, i) => !promptNumbers || promptNumbers.includes(i + 1),
      );
  if (!setups.length || !prompts.length)
    throw new Error(
      `Nothing to run. Setups: ${BENCH_SETUPS.map((s) => s.id).join(", ")}; prompts 1-${BENCH_PROMPTS.length}.`,
    );

  const chat = dry
    ? fakeChat()
    : createOpenRouterModel({
        apiKey: apiKey!,
        appTitle: "Practice Lab benchmark",
      });
  const sources = await loadSources();
  const startedAt = new Date();
  const id = runId(startedAt, dry ? "-dry" : "");
  const dir = join(import.meta.dirname, "..", "bench", "results");
  mkdirSync(dir, { recursive: true });
  const run: BenchRun = {
    id,
    title: custom ? `Custom: ${custom.slice(0, 60)}` : "Built-in prompts",
    startedAt: startedAt.toISOString(),
    source: "cli",
    dry,
    prompts,
    setups,
    results: [],
  };
  const save = () =>
    writeFileSync(join(dir, `${id}.json`), JSON.stringify(run, null, 2));

  const jobs = prompts.flatMap((prompt) =>
    setups.map((setup) => ({ prompt, setup })),
  );
  console.log(
    `Run ${id}: ${jobs.length} generations (${prompts.length} prompts × ${setups.length} setups)${dry ? ", dry" : ""}.`,
  );

  let next = 0;
  let spent = 0;
  async function worker() {
    while (next < jobs.length) {
      const { prompt, setup } = jobs[next++]!;
      const started = performance.now();
      let attempts = 0;
      try {
        const result = await generateTool(
          {
            mode: "create",
            prompt: prompt.text,
            model: setup.model,
            effort: setup.effort,
          },
          {
            chat,
            sources,
            onEvent: (event) => {
              if (event.type === "status") attempts += 1;
            },
          },
        );
        const seconds = (performance.now() - started) / 1000;
        spent += result.usage?.cost ?? 0;
        run.results.push({
          promptId: prompt.id,
          setupId: setup.id,
          ok: true,
          seconds,
          attempts,
          usage: result.usage,
          summary: result.summary,
          tool: result.tool,
        });
        console.log(
          `✓ ${setup.label.padEnd(30)} ${prompt.id.padEnd(24)} ${seconds.toFixed(0).padStart(4)}s  $${(result.usage?.cost ?? 0).toFixed(3)}  ${attempts > 1 ? "(fixed once)" : ""}`,
        );
      } catch (error) {
        const seconds = (performance.now() - started) / 1000;
        run.results.push({
          promptId: prompt.id,
          setupId: setup.id,
          ok: false,
          error: (error as Error).message,
          seconds,
          attempts,
        });
        console.log(
          `✗ ${setup.label.padEnd(30)} ${prompt.id.padEnd(24)} ${seconds.toFixed(0).padStart(4)}s  ${(error as Error).message.slice(0, 120)}`,
        );
      }
      save();
    }
  }
  // A few at a time: fast enough, and gentle on rate limits.
  const parallel = Number(argument("parallel") ?? 3);
  await Promise.all(
    Array.from(
      { length: Math.min(Math.max(1, parallel), jobs.length) },
      worker,
    ),
  );
  save();
  console.log(
    `\nDone. Reported cost: $${spent.toFixed(2)}. Results: bench/results/${id}.json`,
  );
  console.log(
    "Compare them at http://localhost:5173/dev/models (with npm run dev running).",
  );
}

main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exit(1);
});
