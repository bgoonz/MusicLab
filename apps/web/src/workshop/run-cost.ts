import type { RunCost } from "@practice-lab/protocol";

const plural = (n: number, word: string) =>
  `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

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
    if (cost.chargedMicro <= 0) return `No credits were used.${left}`;
    const spent =
      cost.credits < 1 ? "under 1 credit" : plural(cost.credits, "credit");
    return `Cost ${spent}${left}`;
  }
  if (cost.kind === "build")
    return cost.buildsLeft === undefined
      ? "Free build"
      : `Free build: ${cost.buildsLeft} left`;
  if (cost.kind === "repair") return "Free fix: no charge";
  return null;
}
