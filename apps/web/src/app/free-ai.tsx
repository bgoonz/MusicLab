import type { FreeOffer, FreeStatus, FreeTier } from "@practice-lab/protocol";
import { guideFor } from "../workshop/model-guide";

/** A model's name for people ("Claude Opus 5.5"), from the model guide when it's there. */
export const modelName = (id: string) => guideFor(id)?.name ?? id.replace(/^.*\//, "");

const withTag = (id: string) => {
  const tag = guideFor(id)?.tag;
  return tag ? `${modelName(id)} (${tag.toLowerCase()})` : modelName(id);
};

const sum = (tiers: FreeTier[]) => tiers.reduce((total, tier) => total + tier.builds, 0);

/** "the first 2 on Claude Opus 5.5 (best quality), then 10 on GPT-6.2 Sol (fastest)" */
function tierList(tiers: { model: string; builds: number }[]) {
  return tiers.map((tier, i) => `${i === 0 ? (tiers.length > 1 ? "the first " : "") : "then "}${tier.builds} on ${withTag(tier.model)}`).join(", ");
}

/** The whole offer in a few sentences, for "how free AI works". */
export function explainFree(offer: FreeOffer) {
  return [
    `Every account gets ${sum(offer.tiers)} free AI tool builds: ${tierList(offer.tiers)}.`,
    "Building or changing a tool counts as one; asking the AI to fix a tool's errors doesn't.",
    `You also get ${offer.assists.builds} free AI requests for lesson notes and the practice planner, on ${modelName(offer.assists.model)}.`,
    "They're paid for by Practice Lab from a monthly budget shared by everyone. To use more, or pick the model yourself, add your own OpenRouter key.",
  ].join(" ");
}

/** How many free builds are left on each model, e.g. "1 on Claude Opus 5.5, then 10 on GPT-6.2 Sol". */
export function buildsLeft(status: FreeStatus) {
  let start = 0;
  const left = status.tiers.map((tier) => {
    const remaining = Math.max(0, Math.min(tier.builds, start + tier.builds - Math.max(status.used, start)));
    start += tier.builds;
    return { model: tier.model, builds: remaining };
  }).filter((tier) => tier.builds > 0);
  return left.map((tier, i) => `${i ? "then " : ""}${tier.builds} on ${modelName(tier.model)}`).join(", ");
}

/** A short line with what's left and a "How free AI works" explanation underneath. */
export function FreeAiNote({ status, offer }: { status: FreeStatus | null; offer: FreeOffer | null }) {
  const about = status ?? offer;
  if (!about) return null;
  const explained = explainFree(status ? { limit: status.limit, tiers: status.tiers, assists: { ...status.assists, builds: status.assists.limit } } : offer!);
  return (
    <details className="free-ai muted small" data-testid="free-ai">
      <summary>
        {status
          ? `You have ${status.remaining} free AI tool ${status.remaining === 1 ? "build" : "builds"} left${status.remaining ? `: ${buildsLeft(status)}` : ""}, and ${status.assists.remaining} free AI ${status.assists.remaining === 1 ? "request" : "requests"} for lessons and the planner.`
          : "How free AI works"}
      </summary>
      <p>{explained}</p>
    </details>
  );
}
