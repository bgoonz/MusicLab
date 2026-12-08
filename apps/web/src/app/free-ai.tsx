import type { FreeOffer, FreeStatus, FreeTier } from "@practice-lab/protocol";
import { useAiOff } from "./settings";
import { useEffect, type ReactNode } from "react";
import { Link } from "react-router";
import { guideFor } from "../workshop/model-guide";
import { useAi, useFreeOffer } from "./ai";
import { useServices } from "./services";
import { useWarmAppCheck } from "./useWarmAppCheck";
import { BuyCreditsButton } from "./BuyCredits";
import { reportFunnelOnce } from "../services/funnel";
import { classes } from "./classes";
import styles from "./free-ai.module.css";

const c = classes(styles);

/** A model's name for people ("Claude Opus 5.5"), from the model guide when it's there. */
export const modelName = (id: string) =>
  guideFor(id)?.name ?? id.replace(/^.*\//, "");

const withTag = (id: string) => {
  const tag = guideFor(id)?.tag;
  return tag ? `${modelName(id)} (${tag.toLowerCase()})` : modelName(id);
};

const sum = (tiers: FreeTier[]) =>
  tiers.reduce((total, tier) => total + tier.builds, 0);

/** "the first 2 on Claude Opus 5.5 (best quality), then 10 on GPT-6.2 Sol (fastest)" */
function tierList(tiers: { model: string; builds: number }[]) {
  return tiers
    .map(
      (tier, i) =>
        `${i === 0 ? (tiers.length > 1 ? "the first " : "") : "then "}${tier.builds} on ${withTag(tier.model)}`,
    )
    .join(", ");
}

/** After "N free AI tool builds": " on Claude Opus 5.5 (best quality)" for one model, else ": the first 2 on …, then …". */
export function buildsOn(tiers: { model: string; builds: number }[]) {
  return tiers.length === 1
    ? ` on ${withTag(tiers[0]!.model)}`
    : `: ${tierList(tiers)}`;
}

/** "2 free AI tool builds on Claude Opus 5.5 (best quality)", for the pricing page. */
export function freeBuildsSummary(offer: FreeOffer) {
  return `${sum(offer.tiers)} free AI tool ${sum(offer.tiers) === 1 ? "build" : "builds"}${buildsOn(offer.tiers)}`;
}

/** The whole offer, point by point, for "How free AI works". */
export function explainFree(offer: FreeOffer & { repairsPerBuild?: number }) {
  const fixes = offer.repairsPerBuild ?? 2;
  const backup = modelName(offer.assists.model);
  return [
    `Every account gets ${sum(offer.tiers)} free AI tool builds${buildsOn(offer.tiers)}. Building or changing a tool counts as one.`,
    `Fixing errors in a tool the free AI made for you is free: ${fixes} fixes per build, on the model that built it. Fixing any other tool (a template, or one you've edited) counts as a build.`,
    `You also get ${offer.assists.builds} free AI requests on ${backup} for lesson notes and the practice planner. They don't cover building: after your free builds, build with paid credits (packs from $5) or your own OpenRouter key.`,
    "Requests that fail don't use up anything, but after several, free AI pauses for your account.",
    "Your free builds and requests are once per account. They do not come back next month, or ever.",
    "Free AI always uses these models, whatever you pick. Practice Lab pays for them from a monthly budget shared by everyone. That shared budget can come back next month for people who still have their own allowance. To choose the model yourself, use Options and pick your key or paid credits.",
  ];
}

/** A short line with what's left and a "How free AI works" explanation underneath. */
export function FreeAiNote({
  status,
  offer,
}: {
  status: FreeStatus | null;
  offer: FreeOffer | null;
}) {
  const about = status ?? offer;
  if (!about) return null;
  const explained = explainFree(
    status
      ? {
          limit: status.limit,
          tiers: status.tiers,
          repairsPerBuild: status.repairsPerBuild,
          assists: { ...status.assists, builds: status.assists.limit },
        }
      : offer!,
  );
  return (
    <details className={c("free-ai muted small")} data-testid="free-ai">
      <summary>
        {status
          ? `You have ${status.remaining} free AI tool ${status.remaining === 1 ? "build" : "builds"} left, and ${status.assists.remaining} free AI ${status.assists.remaining === 1 ? "request" : "requests"} for lessons and the planner.`
          : "How free AI works"}
      </summary>
      <ul>
        {explained.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </details>
  );
}

/**
 * What an AI feature will use, shown next to every one: your key, the free AI (which model, how many
 * left), or why it can't run, with sign-in and key buttons and the "How free AI works" explanation.
 * `kind` is "build" for making and changing tools, "assist" for everything else (lesson notes, the planner).
 */
export function AiUsage({
  kind,
  explain = true,
  compact = false,
  children,
}: {
  kind: "build" | "assist";
  explain?: boolean;
  compact?: boolean;
  children?: ReactNode;
}) {
  const ai = useAi();
  const { user, auth } = useServices();
  const aiOff = useAiOff();
  const freeOffer = useFreeOffer(aiOff ? "never" : compact ? "idle" : "now");
  // Next to an AI feature (not the Library's one-line summary), a signed-in person may use free AI or credits.
  useWarmAppCheck(!compact && !aiOff && !user.isGuest);
  const source = kind === "build" ? ai.toolSource : ai.assistSource;
  // A signed-in person whose free builds are used and who isn't on their own key or credits: the paid moment.
  const outOfBuilds = Boolean(
    ai.ready &&
    !aiOff &&
    kind === "build" &&
    !user.isGuest &&
    ai.free &&
    ai.free.remaining === 0 &&
    (source === "free" || source === "none"),
  );
  useEffect(() => {
    if (outOfBuilds) reportFunnelOnce("free_builds_used");
  }, [outOfBuilds]);
  if (!ai.ready || aiOff) return null;
  const why = kind === "build" ? ai.freeMessage : ai.assistMessage;
  const what =
    kind === "build" ? "Building tools" : "Lesson notes and the planner";
  const note =
    explain && (ai.free || freeOffer) ? (
      <FreeAiNote status={ai.free} offer={freeOffer} />
    ) : null;

  let line: ReactNode;
  if (source === "browser")
    line = (
      <>
        Uses your OpenRouter key: you pay OpenRouter for each request, at the
        model you choose. {children}
      </>
    );
  else if (source === "server")
    line = <>Uses this server's OpenRouter key. {children}</>;
  else if (source === "credits")
    line = (
      <>
        Uses your paid credits, at the model and effort in Options.{" "}
        <Link to="/settings#billing">Plan &amp; billing</Link> shows what's
        left. {children}
      </>
    );
  else if (
    source === "free" &&
    ai.free &&
    (kind === "build"
      ? ai.free.remaining + (ai.free.repairsRemaining ?? 0)
      : ai.free.assists.remaining) === 0
  ) {
    // The free allowance is used up and the account has credits: the same service now charges them.
    line = (
      <>
        Your free AI is used up, so this uses your credits.{" "}
        <Link to="/settings#billing">Plan &amp; billing</Link> shows what's
        left. {children}
      </>
    );
  } else if (source === "free" && ai.free) {
    line =
      kind === "build" ? (
        ai.free.remaining > 0 ? (
          <>
            Free build: {ai.free.remaining} of {ai.free.limit} left. Fixing a
            tool the free AI made is free ({ai.free.repairsPerBuild} per build).
          </>
        ) : (
          <>
            Your {ai.free.limit} free tool builds are used. Fixing errors in
            them stays free ({ai.free.repairsRemaining ?? 0} left); for a new
            build or a change, buy credits or{" "}
            <button
              type="button"
              className={c("link")}
              onClick={ai.openKeySettings}
            >
              add your own key
            </button>
            .{" "}
            <BuyCreditsButton offer={freeOffer} placement="free_builds_used" />
          </>
        )
      ) : (
        <>
          Free AI request: {ai.free.assists.remaining} of{" "}
          {ai.free.assists.limit} left for lesson notes and the planner.
        </>
      );
  } else if (source === "free" && kind === "build" && user.isGuest) {
    // A visitor's one trial build runs on the free AI without an account: say so, not "needs a key".
    line = (
      <>
        One free build to try, no account needed.
        {auth.canSignIn && (
          <>
            {" "}
            <button
              type="button"
              className={c("link")}
              onClick={() => void auth.signIn()}
            >
              Sign in
            </button>{" "}
            for more.
          </>
        )}
      </>
    );
  } else {
    line = (
      <>
        {why ?? `${what} needs an OpenRouter API key.`}{" "}
        {user.isGuest && auth.canSignIn && freeOffer && (
          <>
            <button
              type="button"
              className={c("link")}
              onClick={() => void auth.signIn()}
            >
              Sign in
            </button>
            {" · "}
          </>
        )}
        <button
          type="button"
          className={c("link")}
          onClick={ai.openKeySettings}
        >
          Add a key
        </button>
        {outOfBuilds && (
          <>
            {" "}
            <BuyCreditsButton offer={freeOffer} placement="free_builds_used" />
          </>
        )}
      </>
    );
  }
  // Compact (the Library): one quiet line. The whole story is in Settings › Plan & billing.
  if (compact) {
    const builds = freeOffer
      ? freeOffer.tiers.reduce((total, tier) => total + tier.builds, 0)
      : 0;
    const billing = <Link to="/settings#billing">Plan &amp; billing</Link>;
    let short: ReactNode;
    if (source === "credits") {
      short = <>Uses your paid credits · {billing}</>;
    } else if (source === "free" && ai.free) {
      short =
        kind === "build" && ai.free.remaining > 0 ? (
          <>
            {ai.free.remaining} of {ai.free.limit} free tool builds left ·{" "}
            {billing}
          </>
        ) : kind === "build" ? (
          <>
            Your {ai.free.limit} free tool builds are used ·{" "}
            <Link to="/settings#billing">Buy credits</Link> to keep building
          </>
        ) : ai.free.assists.remaining > 0 ? (
          <>
            {ai.free.assists.remaining} of {ai.free.assists.limit} free AI
            requests left · {billing}
          </>
        ) : (
          <>
            Your free AI is used up, so building uses your credits · {billing}
          </>
        );
    } else if (user.isGuest) {
      // Until the offer loads (and in the pre-rendered page) say "free builds" without a number, not "needs a key".
      short = auth.canSignIn ? (
        <>
          <button
            type="button"
            className={c("link")}
            onClick={() => void auth.signIn()}
          >
            Sign in
          </button>{" "}
          to get {freeOffer ? `${builds} ` : ""}free AI tool builds, or{" "}
          <button
            type="button"
            className={c("link")}
            onClick={ai.openKeySettings}
          >
            add your own key
          </button>
          .
        </>
      ) : (
        <>
          Building tools needs an OpenRouter key.{" "}
          <button
            type="button"
            className={c("link")}
            onClick={ai.openKeySettings}
          >
            Add a key
          </button>
        </>
      );
    } else {
      short = ai.free?.credits ? (
        <>
          You've used all your free AI. Buy credits in {billing}, or{" "}
          <button
            type="button"
            className={c("link")}
            onClick={ai.openKeySettings}
          >
            add your own key
          </button>
          .
        </>
      ) : (
        <>
          You've used all your free AI.{" "}
          <button
            type="button"
            className={c("link")}
            onClick={ai.openKeySettings}
          >
            Add your own key
          </button>{" "}
          to keep building.
        </>
      );
    }
    return (
      <p
        className={c("ai-usage muted small")}
        data-testid={`ai-usage-${kind}`}
        data-source={source}
      >
        {short}
      </p>
    );
  }
  return (
    <div
      className={c("ai-usage muted small")}
      data-testid={`ai-usage-${kind}`}
      data-source={source}
    >
      <p>{line}</p>
      {source === "free" && note}
    </div>
  );
}
