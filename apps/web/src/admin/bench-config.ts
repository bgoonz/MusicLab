import type { Effort, GenerateUsage, Tool } from "@practice-lab/protocol";

/**
 * The model comparison (admin dashboard, and `npm run bench` on the command line): the same tool
 * prompts run through several models and effort levels, to choose the default generation model.
 * Plain data only, so the command-line script and the app share it.
 */

export interface BenchPrompt {
  id: string;
  text: string;
}

export interface BenchSetup {
  id: string;
  label: string;
  model: string;
  effort: Effort;
}

export const BENCH_PROMPTS: BenchPrompt[] = [
  {
    id: "gap-metronome",
    text: "A metronome that drops out every four bars so I can check my timing",
  },
  {
    id: "maj7-vs-dom7",
    text: "Ear training for hearing the difference between major 7 and dominant 7 chords",
  },
  {
    id: "fretboard-low-strings",
    text: "A quiz for learning the notes on the low E and A strings of the guitar, up to the 12th fret",
  },
  {
    id: "chord-switch",
    text: "Practice switching between G, C and D chords: a countdown, a strumming click at 70 BPM, and the next chord shown a beat early",
  },
];

export const BENCH_SETUPS: BenchSetup[] = [
  {
    id: "opus-high",
    label: "Opus 5.5 · high",
    model: "anthropic/claude-opus-5.5",
    effort: "high",
  },
  {
    id: "opus-medium",
    label: "Opus 5.5 · medium",
    model: "anthropic/claude-opus-5.5",
    effort: "medium",
  },
  {
    id: "opus-low",
    label: "Opus 5.5 · low",
    model: "anthropic/claude-opus-5.5",
    effort: "low",
  },
  {
    id: "kimi-k3",
    label: "Kimi K3 · medium",
    model: "moonshotai/kimi-k3",
    effort: "medium",
  },
  {
    id: "deepseek-flash",
    label: "DeepSeek V4.1 Flash · medium",
    model: "deepseek/deepseek-v4.1-flash",
    effort: "medium",
  },
  {
    id: "gpt-sol",
    label: "GPT 6.2 Sol · medium",
    model: "openai/gpt-6.2-sol",
    effort: "medium",
  },
];

export interface BenchResult {
  promptId: string;
  setupId: string;
  ok: boolean;
  error?: string;
  seconds: number;
  /** Model calls: 1, or 2 when the first file failed validation and was sent back. */
  attempts: number;
  usage?: GenerateUsage;
  summary?: string;
  tool?: Tool;
  /** Your judgment after playing it: 1–10, and a note. */
  score?: number;
  note?: string;
}

export interface BenchRun {
  id: string;
  title: string;
  startedAt: string;
  /** Where it ran: "cli" (npm run bench) or "dashboard". */
  source: "cli" | "dashboard";
  dry?: boolean;
  prompts: BenchPrompt[];
  setups: BenchSetup[];
  results: BenchResult[];
}

export const resultKey = (promptId: string, setupId: string) =>
  `${promptId}__${setupId}`;

/** A setup id from a model and effort ("openai/gpt-6.2-sol", "medium" → "gpt-6-2-sol-medium"). */
export function setupId(model: string, effort: Effort) {
  return `${model
    .split("/")
    .pop()!
    .replace(/[^a-z0-9]+/gi, "-")
    .toLowerCase()}-${effort}`;
}

export function runId(date = new Date(), suffix = "") {
  return `${date.toISOString().slice(0, 19).replace(/[:T]/g, "-")}${suffix}`;
}
