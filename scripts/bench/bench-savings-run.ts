// The savings benchmark in one step (docs/proposals/ai-and-money/ai-call-savings.md): each step runs only if the one before
// it worked, and each paid step has its own cap.
//   npx tsx scripts/bench/bench-savings-run.ts --size small            what it would do and cost; spends nothing
//   npx tsx scripts/bench/bench-savings-run.ts --size small --dry      the whole chain with stand-in answers
//   npx tsx scripts/bench/bench-savings-run.ts --size small --paid     the real run: only with Bryan's own yes
// small: does the shorter prompt, on today's Sonnet and on 5.6, still build working tools? No judge.
// full: five setups, a calibrated blind judge and a few close calls.
// The browser check runs muted through scripts/heavy.sh; --no-browser leaves it out.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { NOVEL } from "./bench-fixtures";

const root = join(import.meta.dirname, "../..");
const flag = (name: string) => process.argv.includes(`--${name}`);
const at = process.argv.indexOf("--size");
const size = at < 0 ? undefined : process.argv[at + 1];

export const SIZES = {
  small: {
    arms: "short,sonnet56",
    fixtures: [
      "n-rudiments",
      "n-chord-tone-targets",
      "n-strumming",
      "n-dynamics",
    ],
    capUsd: 4,
    judge: null,
  },
  full: {
    arms: "live-free,live-auto,sonnet56,sonnet56-low,haiku",
    fixtures: NOVEL.map((f) => f.id),
    capUsd: 20,
    judge: { calibrate: 6, auto: 4.5, free: 1.5 },
  },
} as const;

interface Step {
  name: string;
  command: string[];
  env?: Record<string, string>;
}

/** The steps in order. `mode` "paid" adds the caps; "dry" uses stand-in answers. */
export function stepsFor(
  name: keyof typeof SIZES,
  mode: "paid" | "dry",
  run: string,
  browser = true,
): Step[] {
  const plan = SIZES[name];
  const bench = (...more: string[]) => [
    "npx",
    "tsx",
    "scripts/bench/benchmark.ts",
    ...more,
  ];
  const pay = (cap: number) =>
    mode === "paid" ? ["--cap-usd", String(cap)] : ["--dry"];
  const judge = plan.judge;
  const baseline = judge ? [] : ["--baseline", "short"];
  return [
    ...(judge
      ? [
          {
            name: "Check the judge",
            command: bench(
              "--suite",
              "judge",
              "--calibrate",
              ...(mode === "paid" ? ["--must-pass"] : []),
              ...pay(judge.calibrate),
            ),
          },
        ]
      : []),
    {
      name: "Build the tools",
      command: bench(
        "--suite",
        "savings",
        "--run",
        run,
        "--arms",
        plan.arms,
        "--fixtures",
        plan.fixtures.join(","),
        ...pay(plan.capUsd),
      ),
    },
    ...(browser
      ? [
          {
            name: "Open every tool in a browser, muted",
            command: [
              "scripts/heavy.sh",
              "npx",
              "playwright",
              "test",
              "-c",
              "playwright.acceptance.config.ts",
              "first-run",
              "--project=chromium",
              "--workers=2",
            ],
            env: {
              FIRST_RUN_BENCH: `bench/results/prompt/${run}.json`,
              // Another chat's servers are often on the usual ports.
              E2E_APP_PORT: "5273",
              E2E_SANDBOX_PORT: "5274",
            },
          },
        ]
      : []),
    ...(judge
      ? [
          {
            name: "Compare with today's Auto builds",
            command: bench(
              "--suite",
              "judge",
              "--run",
              run,
              "--arms",
              "sonnet56,sonnet56-low,haiku",
              ...pay(judge.auto),
            ),
          },
          {
            name: "Compare with today's free builds",
            command: bench(
              "--suite",
              "judge",
              "--run",
              run,
              "--baseline",
              "live-free",
              "--arms",
              "sonnet56",
              ...pay(judge.free),
            ),
          },
        ]
      : []),
    {
      name: "Score",
      command: bench("--suite", "score", "--run", run, ...baseline),
    },
    ...(judge
      ? [
          {
            name: "Score against free builds",
            command: bench(
              "--suite",
              "score",
              "--run",
              run,
              "--baseline",
              "live-free",
            ),
          },
        ]
      : []),
  ];
}

function main() {
  if (size !== "small" && size !== "full")
    throw new Error("Say which: --size small or --size full.");
  if (flag("paid") && flag("dry"))
    throw new Error("--paid or --dry, not both.");
  const plan = SIZES[size];
  const caps =
    plan.capUsd +
    (plan.judge ? plan.judge.calibrate + plan.judge.auto + plan.judge.free : 0);
  const mode = flag("paid") ? "paid" : "dry";
  const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
  const run = `${stamp}-savings-${size}${mode === "dry" ? "-dry" : ""}`;
  const steps = stepsFor(size, mode, run, !flag("no-browser"));
  console.log(
    `${size}: ${steps.map((s) => s.name).join(" → ")}. Capped at $${caps}.`,
  );
  if (!flag("paid") && !flag("dry")) {
    const planned = spawnSync(
      "npx",
      [
        "tsx",
        "scripts/bench/benchmark.ts",
        "--suite",
        "savings",
        "--plan",
        "--arms",
        plan.arms,
        "--fixtures",
        plan.fixtures.join(","),
      ],
      { cwd: root, stdio: "inherit" },
    );
    process.exit(planned.status ?? 1);
  }
  for (const step of steps) {
    console.log(`\n=== ${step.name}`);
    const [command, ...rest] = step.command;
    const { status } = spawnSync(command!, rest, {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, ...step.env },
    });
    if (status !== 0) {
      console.error(`Stopped at "${step.name}".`);
      process.exit(1);
    }
  }
}

if (import.meta.main) main();
