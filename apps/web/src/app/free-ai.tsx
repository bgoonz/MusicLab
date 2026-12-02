import type { FreeOffer, FreeStatus, FreeTier } from "@practice-lab/protocol";
import { useAiOff } from "./settings";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { guideFor } from "../workshop/model-guide";
import { useAi } from "./ai";
import { useServices } from "./services";
import { classes } from "./classes";
import styles from "./free-ai.module.css";

const c = classes(styles);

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

/** The whole offer, point by point, for "How free AI works". */
export function explainFree(offer: FreeOffer & { repairsPerBuild?: number }) {
  const fixes = offer.repairsPerBuild ?? 2;
  const backup = modelName(offer.assists.model);
  return [
    `Every account gets ${sum(offer.tiers)} free AI tool builds: ${tierList(offer.tiers)}. Building or changing a tool counts as one.`,
    `Fixing errors in a tool the free AI made for you is free: ${fixes} fixes per build, on the model that built it. Fixing any other tool (a template, or one you've edited) counts as a build.`,
    `You also get ${offer.assists.builds} free AI requests on ${backup} for lesson notes and the practice planner. Once your tool builds, or a tool's free fixes, run out, building and fixing carry on with these.`,
    "Requests that fail don't use up anything, but after several, free AI pauses for your account.",
    "Free AI always uses these models, whatever you pick. It's paid for by Practice Lab from a monthly budget shared by everyone. To use more, or choose the model yourself, buy credits or add your own OpenRouter key.",
  ];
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
  const explained = explainFree(status ? { limit: status.limit, tiers: status.tiers, repairsPerBuild: status.repairsPerBuild, assists: { ...status.assists, builds: status.assists.limit } } : offer!);
  return (
    <details className={c("free-ai muted small")} data-testid="free-ai">
      <summary>
        {status
          ? `You have ${status.remaining} free AI tool ${status.remaining === 1 ? "build" : "builds"} left${status.remaining ? `: ${buildsLeft(status)}` : ""}, and ${status.assists.remaining} free AI ${status.assists.remaining === 1 ? "request" : "requests"} for lessons and the planner.`
          : "How free AI works"}
      </summary>
      <ul>{explained.map((point) => <li key={point}>{point}</li>)}</ul>
    </details>
  );
}

/**
 * What an AI feature will use, shown next to every one: your key, the free AI (which model, how many
 * left), or why it can't run, with sign-in and key buttons and the "How free AI works" explanation.
 * `kind` is "build" for making and changing tools, "assist" for everything else (lesson notes, the planner).
 */
export function AiUsage({ kind, explain = true, compact = false, children }: { kind: "build" | "assist"; explain?: boolean; compact?: boolean; children?: ReactNode }) {
  const ai = useAi();
  const { user, auth } = useServices();
  const aiOff = useAiOff();
  if (!ai.ready || aiOff) return null;
  const source = kind === "build" ? ai.toolSource : ai.assistSource;
  const why = kind === "build" ? ai.freeMessage : ai.assistMessage;
  const what = kind === "build" ? "Building tools" : "Lesson notes and the planner";
  const note = explain && (ai.free || ai.freeOffer) ? <FreeAiNote status={ai.free} offer={ai.freeOffer} /> : null;

  let line: ReactNode;
  if (source === "browser") line = <>Uses your OpenRouter key: you pay OpenRouter for each request, at the model you choose. {children}</>;
  else if (source === "server") line = <>Uses this server's OpenRouter key. {children}</>;
  else if (source === "free" && ai.free && (kind === "build" ? ai.free.remaining + ai.free.assists.remaining : ai.free.assists.remaining) === 0) {
    // The free allowance is used up and the account has credits: the same service now charges them.
    line = <>Your free AI is used up, so this uses your credits, on the model you choose. <Link to="/settings#billing">Plan &amp; billing</Link> shows what's left. {children}</>;
  } else if (source === "free" && ai.free) {
    line = kind === "build"
      ? ai.free.remaining > 0
        ? <>Free build on {modelName(ai.free.model)}: {ai.free.remaining} of {ai.free.limit} left{ai.free.tiers.length > 1 ? ` (${buildsLeft(ai.free)})` : ""}. Fixing a tool the free AI made is free ({ai.free.repairsPerBuild} per build). Free builds always use this model, whatever you pick.</>
        : <>Your {ai.free.limit} free tool builds are used up, so building and fixing now use your free requests on {modelName(ai.free.assists.model)}: {ai.free.assists.remaining} of {ai.free.assists.limit} left.</>
      : <>Free AI request on {modelName(ai.free.assists.model)}: {ai.free.assists.remaining} of {ai.free.assists.limit} left for lesson notes and the planner. Free requests always use this model.</>;
  } else {
    line = (
      <>
        {why ?? `${what} needs an OpenRouter API key.`}{" "}
        {user.isGuest && auth.canSignIn && ai.freeOffer && <><button type="button" className={c("link")} onClick={() => void auth.signIn()}>Sign in</button>{" · "}</>}
        <button type="button" className={c("link")} onClick={ai.openKeySettings}>Add a key</button>
      </>
    );
  }
  // Compact (the Library): one quiet line. The whole story is in Settings › Plan & billing.
  if (compact) {
    const builds = ai.freeOffer ? ai.freeOffer.tiers.reduce((total, tier) => total + tier.builds, 0) : 0;
    const billing = <Link to="/settings#billing">Plan &amp; billing</Link>;
    let short: ReactNode;
    if (source === "free" && ai.free) {
      short = kind === "build" && ai.free.remaining > 0
        ? <>{ai.free.remaining} of {ai.free.limit} free tool builds left · {billing}</>
        : ai.free.assists.remaining > 0
          ? <>{ai.free.assists.remaining} of {ai.free.assists.limit} free AI requests left · {billing}</>
          : <>Your free AI is used up, so building uses your credits · {billing}</>;
    } else if (user.isGuest) {
      short = auth.canSignIn && ai.freeOffer
        ? <><button type="button" className={c("link")} onClick={() => void auth.signIn()}>Sign in</button> to get {builds} free AI tool builds, or <button type="button" className={c("link")} onClick={ai.openKeySettings}>add your own key</button>.</>
        : <>Building tools needs an OpenRouter key. <button type="button" className={c("link")} onClick={ai.openKeySettings}>Add a key</button></>;
    } else {
      short = ai.free?.credits
        ? <>You've used all your free AI. Buy credits in {billing}, or <button type="button" className={c("link")} onClick={ai.openKeySettings}>add your own key</button>.</>
        : <>You've used all your free AI. <button type="button" className={c("link")} onClick={ai.openKeySettings}>Add your own key</button> to keep building.</>;
    }
    return <p className={c("ai-usage muted small")} data-testid={`ai-usage-${kind}`} data-source={source}>{short}</p>;
  }
  return (
    <div className={c("ai-usage muted small")} data-testid={`ai-usage-${kind}`} data-source={source}>
      <p>{line}</p>
      {source !== "browser" && source !== "server" && note}
    </div>
  );
}
