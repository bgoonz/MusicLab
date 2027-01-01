import { intlLocale, t } from "../../i18n";
import type { RunCost } from "@practice-lab/protocol";

const plural = (n: number, word: string) =>
  `${n.toLocaleString(intlLocale())} ${word}${n === 1 ? "" : "s"}`;

/**
 * One short line on what a finished build cost, for the Workshop's AI bar: credits charged (and
 * what's left), or the free builds left. Null when there's nothing worth saying (fail-soft: no
 * number, no line). Credits are never shown as money.
 */
export function describeCost(cost: RunCost | undefined): string | null {
  if (!cost) return null;
  if (cost.paid) {
    const left =
      cost.balanceCredits === undefined
        ? ""
        : ` · ${plural(cost.balanceCredits, "credit")} left`;
    if (cost.chargedMicro <= 0)
      return cost.finishedFree
        ? t("Our free budget built your tool: no credits were used.")
        : `No credits were used.${left}`;
    const spent =
      cost.credits < 1 ? "under 1 credit" : plural(cost.credits, "credit");
    const line = `Cost ${spent}${left}`;
    return cost.finishedFree
      ? `${line}. ${t("Your credits couldn't cover the rest, so our free budget finished it, at no cost to you.")}`
      : line;
  }
  if (cost.kind === "build")
    return cost.buildsLeft === undefined
      ? "Free build"
      : `Free build: ${cost.buildsLeft} left`;
  if (cost.kind === "repair") return "Free fix: no charge";
  return null;
}

/** How long the cost line waits for the tool's picture, which is part of the build's cost. */
export const COST_WAIT_MS = 120_000;

/** A finished request and what it cost, for adding a build and its automatic fixes up. */
export interface RunSpend {
  run?: string;
  cost: RunCost;
}

interface CostState {
  cost?: RunCost;
  costRun?: string;
  costPending?: boolean;
  /** The build and automatic fixes before the one `cost` is for. */
  earlierCosts?: RunSpend[];
}

/** Whether our free budget finished this build, or a fix of it, after the credits ran out. */
const finishedFree = (spends: RunSpend[]) =>
  spends.some(({ cost }) => cost.paid && cost.finishedFree);

/** What an automatic fix carries over: everything its build has cost so far. */
export function costsSoFar(state: CostState): RunSpend[] {
  return [
    ...(state.earlierCosts ?? []),
    ...(state.cost ? [{ run: state.costRun, cost: state.cost }] : []),
  ];
}

/**
 * What a build and its automatic fixes cost together: each is a request of its own, charged by itself.
 * Free ones add nothing to a paid one; with nothing paid, the last says what it was.
 */
export function totalCost(state: CostState): RunCost | undefined {
  const spends = costsSoFar(state);
  const paid = spends
    .map(({ cost }) => cost)
    .filter((cost): cost is Extract<RunCost, { paid: true }> => cost.paid);
  const last = paid.at(-1);
  if (!last) return state.cost;
  return {
    ...last,
    credits: paid.reduce((sum, cost) => sum + cost.credits, 0),
    chargedMicro: paid.reduce((sum, cost) => sum + cost.chargedMicro, 0),
    ...(finishedFree(spends) ? { finishedFree: true as const } : {}),
  };
}

/** The build's cost once its picture is done with: the total, or the build alone when no picture was charged. */
export function withTotal<S extends CostState>(
  state: S,
  run: string | undefined,
  total?: RunCost,
): S {
  // An automatic fix is under way or done: the picture was its build's.
  if (run && total && state.earlierCosts?.some((spend) => spend.run === run))
    return {
      ...state,
      earlierCosts: state.earlierCosts.map((spend) =>
        spend.run === run ? { ...spend, cost: total } : spend,
      ),
    };
  if (!run || state.costRun !== run) return state;
  return { ...state, costPending: false, ...(total ? { cost: total } : {}) };
}
