import type { FreeOffer, FreeStatus, FreeTier } from "@practice-lab/protocol";
import type { ReactNode } from "react";
import { guideFor } from "../workshop/model-guide";
import { useAi } from "./ai";
import { useServices } from "./services";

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

/**
 * What an AI feature will use, shown next to every one: your key, the free AI (which model, how many
 * left), or why it can't run, with sign-in and key buttons and the "How free AI works" explanation.
 * `kind` is "build" for making and changing tools, "assist" for everything else (lesson notes, the planner).
 */
export function AiUsage({ kind, explain = true, children }: { kind: "build" | "assist"; explain?: boolean; children?: ReactNode }) {
  const ai = useAi();
  const { user, auth } = useServices();
  if (!ai.ready) return null;
  const source = kind === "build" ? ai.toolSource : ai.assistSource;
  const why = kind === "build" ? ai.freeMessage : ai.assistMessage;
  const what = kind === "build" ? "Building tools" : "Lesson notes and the planner";
  const note = explain && (ai.free || ai.freeOffer) ? <FreeAiNote status={ai.free} offer={ai.freeOffer} /> : null;

  let line: ReactNode;
  if (source === "browser") line = <>Uses your OpenRouter key: you pay OpenRouter for each request, at the model you choose. {children}</>;
  else if (source === "server") line = <>Uses this server's OpenRouter key. {children}</>;
  else if (source === "free" && ai.free) {
    line = kind === "build"
      ? <>Free build on {modelName(ai.free.model)}: {ai.free.remaining} of {ai.free.limit} left{ai.free.tiers.length > 1 ? ` (${buildsLeft(ai.free)})` : ""}. Free builds always use this model, whatever you pick.</>
      : <>Free AI request on {modelName(ai.free.assists.model)}: {ai.free.assists.remaining} of {ai.free.assists.limit} left for lesson notes and the planner. Free requests always use this model.</>;
  } else {
    line = (
      <>
        {why ?? `${what} needs an OpenRouter API key.`}{" "}
        {user.isGuest && auth.canSignIn && ai.freeOffer && <><button type="button" className="link" onClick={() => void auth.signIn()}>Sign in</button>{" · "}</>}
        <button type="button" className="link" onClick={ai.openKeySettings}>Add a key</button>
      </>
    );
  }
  return (
    <div className="ai-usage muted small" data-testid={`ai-usage-${kind}`} data-source={source}>
      <p>{line}</p>
      {source !== "browser" && source !== "server" && note}
    </div>
  );
}
