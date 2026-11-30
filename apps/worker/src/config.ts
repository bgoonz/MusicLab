import { EFFORTS, type Effort } from "@practice-lab/protocol";
import type { Limits } from "./store";

/** Settings from wrangler.toml [vars] (and the OPENROUTER_API_KEY secret). */
export interface FreeConfig {
  limits: Limits;
  model: string;
  effort: Effort;
  /** Monthly cap in US dollars after the launch period. */
  monthlyCapUsd: number;
  /** A higher cap for the launch period, which runs until the end of `launchEnds` (UTC, YYYY-MM-DD). */
  launchCapUsd: number;
  launchEnds: string;
  /** Held from the budget while a run is in progress; the real cost is charged when it ends. */
  reserveUsd: number;
  firebaseProjectId: string;
  appOrigins: string[];
}

export function readConfig(env: Record<string, unknown>): FreeConfig {
  const number = (name: string, fallback: number) => {
    const value = Number(env[name] ?? fallback);
    if (!Number.isFinite(value) || value < 0) throw new Error(`${name} must be a number`);
    return value;
  };
  const effort = String(env.FREE_EFFORT ?? "low") as Effort;
  if (!EFFORTS.includes(effort)) throw new Error(`FREE_EFFORT must be one of ${EFFORTS.join(", ")}`);
  const projectId = String(env.FIREBASE_PROJECT_ID ?? "");
  if (!projectId) throw new Error("FIREBASE_PROJECT_ID is required");
  return {
    limits: { builds: number("FREE_BUILDS", 2), repairsPerBuild: number("FREE_REPAIRS_PER_BUILD", 2) },
    model: String(env.FREE_MODEL ?? "anthropic/claude-opus-5.5"),
    effort,
    monthlyCapUsd: number("MONTHLY_CAP_USD", 10),
    launchCapUsd: number("LAUNCH_CAP_USD", 50),
    launchEnds: String(env.LAUNCH_ENDS ?? ""),
    reserveUsd: number("RESERVE_USD", 0.5),
    firebaseProjectId: projectId,
    appOrigins: String(env.APP_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean),
  };
}

export const toMicro = (usd: number) => Math.round(usd * 1_000_000);

/**
 * The budget period a moment falls in, and its cap. Everything up to the end of the launch day
 * shares one "launch" budget; after that each UTC calendar month ("2027-01") has its own.
 */
export function budgetPeriod(config: FreeConfig, now: Date): { period: string; capMicro: number; resetsAt: string } {
  const day = now.toISOString().slice(0, 10);
  const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
  if (config.launchEnds && day <= config.launchEnds) {
    const [y, m, d] = config.launchEnds.split("-").map(Number);
    return { period: "launch", capMicro: toMicro(config.launchCapUsd), resetsAt: new Date(Date.UTC(y!, m! - 1, d! + 1)).toISOString() };
  }
  return { period: day.slice(0, 7), capMicro: toMicro(config.monthlyCapUsd), resetsAt: nextMonth };
}
