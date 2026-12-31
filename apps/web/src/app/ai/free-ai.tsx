import type { FreeOffer, FreeStatus, FreeTier } from "@practice-lab/protocol";
import { useAiOff } from "../settings/settings";
import { useEffect, type ReactNode } from "react";
import { Link } from "react-router";
import { guideFor } from "../../workshop/models/model-guide";
import { useAi, useBuildPoolStatus, useFreeOffer } from "./ai";
import { useServices } from "../services";
import { useSignIn } from "../interaction/action";
import { useWarmAppCheck } from "../account/useWarmAppCheck";
import { BuyCreditsButton } from "../credits/BuyCredits";
import { reportFunnelOnce } from "../../services/analytics/funnel";
import { classes } from "../interaction/classes";
import styles from "./free-ai.module.css";
import { currentLanguage, t, tn } from "../../i18n";
import { Sentence, Text } from "../text/RichText";

const c = classes(styles);

/** A model's name for people ("Claude Opus 5.5"), from the model guide when it's there. */
export const modelName = (id: string) =>
  guideFor(id)?.name ?? id.replace(/^.*\//, "");

const withTag = (id: string) => {
  const tag = guideFor(id)?.tag;
  if (!tag) return modelName(id);
  // In a sentence the tag is lower case ("best quality"); German keeps its nouns' capitals.
  const label = t(tag);
  const inline =
    currentLanguage() === "de"
      ? label
      : label.charAt(0).toLowerCase() + label.slice(1);
  return `${modelName(id)} (${inline})`;
};

const sum = (tiers: FreeTier[]) =>
  tiers.reduce((total, tier) => total + tier.builds, 0);

/** Several models: "the first 2 on Claude Opus 5.5 (best quality), then 10 on GPT-6.2 Sol (fastest)". */
function tierList(tiers: { model: string; builds: number }[]) {
  return tiers
    .map((tier, i) =>
      i === 0
        ? t("the first {count} on {model}", {
            count: tier.builds,
            model: withTag(tier.model),
          })
        : t("then {count} on {model}", {
            count: tier.builds,
            model: withTag(tier.model),
          }),
    )
    .join(", ");
}

/**
 * "2 free AI tool builds on Claude Opus 5.5 (best quality)", for the pricing page; with several models,
 * "12 free AI tool builds: the first 2 on …, then 10 on …".
 */
export function freeBuildsSummary(offer: FreeOffer) {
  const count = sum(offer.tiers);
  return offer.tiers.length === 1
    ? tn(
        count,
        "{count} free AI tool build on {model}",
        "{count} free AI tool builds on {model}",
        { model: withTag(offer.tiers[0]!.model) },
      )
    : tn(
        count,
        "{count} free AI tool build: {models}",
        "{count} free AI tool builds: {models}",
        { models: tierList(offer.tiers) },
      );
}

/** The whole offer, point by point, for "How free AI works". */
export function explainFree(offer: FreeOffer & { repairsPerBuild?: number }) {
  const fixes = offer.repairsPerBuild ?? 2;
  return [
    offer.tiers.length === 1
      ? tn(
          sum(offer.tiers),
          "Every account gets {count} free AI tool build on {model}. Building or changing a tool counts as one.",
          "Every account gets {count} free AI tool builds on {model}. Building or changing a tool counts as one.",
          { model: withTag(offer.tiers[0]!.model) },
        )
      : tn(
          sum(offer.tiers),
          "Every account gets {count} free AI tool build: {models}. Building or changing a tool counts as one.",
          "Every account gets {count} free AI tool builds: {models}. Building or changing a tool counts as one.",
          { models: tierList(offer.tiers) },
        ),
    ...(offer.pool
      ? [
          t(
            "A few more tool builds are free each day for anyone, signed in or not, while the month's shared pool lasts: up to {count} a day each, with a limit for the month. They don't use up your account's own. One that fails can still count.",
            { count: offer.pool.perDay },
          ),
          t(
            "Other free AI needs an account: sign in with Google to use it. Without signing in, you can always build with your own OpenRouter key.",
          ),
        ]
      : [
          t(
            "Free AI needs an account: sign in with Google to use it. Without signing in, you can still build with your own OpenRouter key.",
          ),
        ]),
    t(
      "Fixing errors in a tool the free AI made for you is free: {count} fixes per build, on the model that built it. Fixing any other tool (a template, or one you've edited) counts as a build.",
      { count: fixes },
    ),
    t(
      "You also get {count} free AI requests for lesson notes and the practice planner, where AI picks the model for each one. They don't cover building: after your free builds, build with paid credits (packs from $5) or your own OpenRouter key.",
      { count: offer.assists.builds },
    ),
    t(
      "If your credits run out part-way through a build, free AI finishes it while its budget has room. You pay for the part your credits did, the rest is free, and it counts as one of your free builds.",
    ),
    t(
      "Requests that fail don't use up anything, but after several, free AI pauses for your account.",
    ),
    t(
      "Your free builds and requests are once per account. They do not come back next month, or ever.",
    ),
    t(
      "Free AI chooses the model, whatever you pick. Practice Lab pays for it from a monthly budget shared by everyone. That shared budget can come back next month for people who still have their own allowance. To choose the model yourself, use Options and pick your key or paid credits.",
    ),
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
          ...(offer?.pool ? { pool: offer.pool } : {}),
        }
      : offer!,
  );
  return (
    <details className={c("free-ai muted small")} data-testid="free-ai">
      <summary>
        {status
          ? `${tn(
              status.remaining,
              "You have {count} free AI tool build left,",
              "You have {count} free AI tool builds left,",
            )} ${tn(
              status.assists.remaining,
              "and {count} free AI request for lessons and the planner.",
              "and {count} free AI requests for lessons and the planner.",
            )}`
          : t("How free AI works")}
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
  const { signIn, error: signInError } = useSignIn();
  const aiOff = useAiOff();
  const freeOffer = useFreeOffer(aiOff ? "never" : compact ? "idle" : "now");
  // Next to an AI feature (not the Library's one-line summary), a signed-in person may use free AI or credits.
  useWarmAppCheck(!compact && !aiOff && !user.isGuest);
  const source = kind === "build" ? ai.toolSource : ai.assistSource;
  const status = useBuildPoolStatus(
    kind === "build" &&
      !compact &&
      !aiOff &&
      ai.ready &&
      (source === "none" || (source === "free" && !ai.free?.remaining)),
  );
  // The monthly pool is what makes building free now: signed out, or with the account's own used up.
  const pool =
    kind === "build" && source === "free" && !ai.free?.remaining
      ? status
      : null;
  // A signed-in person whose free builds are used and who isn't on their own key or credits: the paid moment.
  const outOfBuilds = Boolean(
    ai.ready &&
    !aiOff &&
    kind === "build" &&
    !user.isGuest &&
    ai.free &&
    ai.free.remaining === 0 &&
    !pool?.open &&
    (source === "free" || source === "none"),
  );
  useEffect(() => {
    if (outOfBuilds) reportFunnelOnce("free_builds_used");
  }, [outOfBuilds]);
  if (!ai.ready || aiOff) return null;
  const why = kind === "build" ? ai.freeMessage : ai.assistMessage;
  // Nothing left of the free allowance, and known to be: only then is it "used up".
  const usedUp =
    (kind === "build" ? ai.free?.remaining : ai.free?.assists.remaining) === 0;
  const what =
    kind === "build" ? t("Building tools") : t("Lesson notes and the planner");
  const note =
    explain && (ai.free || freeOffer) ? (
      <FreeAiNote status={ai.free} offer={freeOffer} />
    ) : null;

  let line: ReactNode;
  if (source === "browser")
    line = (
      <>
        {t(
          "Uses your OpenRouter key: you pay OpenRouter for each request, at the model you choose.",
        )}{" "}
        {children}
      </>
    );
  else if (source === "server")
    line = (
      <>
        {t("Uses this server's OpenRouter key.")} {children}
      </>
    );
  else if (source === "credits")
    line = (
      <>
        <Text>
          {t(
            "Uses your paid credits, at the model and effort in Options. [Plan & billing](/settings#billing) shows what's left.",
          )}
        </Text>{" "}
        {children}
      </>
    );
  else if (pool?.open)
    line = t(
      "Free build, from the month's shared pool. Fixing errors in a tool it made is free.",
    );
  else if (source === "free" && user.isGuest)
    line = (
      <Sentence
        text={t(
          "Fixing errors in the tool you just built is still free. For a new build, {signIn} or {addKey}.",
        )}
        signIn={
          <button
            type="button"
            className={c("link")}
            onClick={() => void signIn()}
          >
            {t("sign in")}
          </button>
        }
        addKey={
          <button
            type="button"
            className={c("link")}
            onClick={ai.openKeySettings}
          >
            {t("add your own key")}
          </button>
        }
      />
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
        <Text>
          {t(
            "Your free AI is used up, so this uses your credits. [Plan & billing](/settings#billing) shows what's left.",
          )}
        </Text>{" "}
        {children}
      </>
    );
  } else if (source === "free" && ai.free) {
    line =
      kind === "build" ? (
        ai.free.remaining > 0 ? (
          <>
            {t(
              "Free build: {left} of {limit} left. Fixing a tool the free AI made is free ({fixes} per build).",
              {
                left: ai.free.remaining,
                limit: ai.free.limit,
                fixes: ai.free.repairsPerBuild,
              },
            )}
          </>
        ) : (
          <>
            <Sentence
              text={t(
                "Your {limit} free tool builds are used. Fixing errors in them stays free ({left} left); for a new build or a change, buy credits or {addKey}.",
                {
                  limit: ai.free.limit,
                  left: ai.free.repairsRemaining ?? 0,
                },
              )}
              addKey={
                <button
                  type="button"
                  className={c("link")}
                  onClick={ai.openKeySettings}
                >
                  {t("add your own key")}
                </button>
              }
            />{" "}
            <BuyCreditsButton
              offer={freeOffer}
              placement="free_builds_used"
              returnTo={location.pathname}
            />
          </>
        )
      ) : (
        <>
          {t(
            "Free AI request: {left} of {limit} left for lesson notes and the planner.",
            { left: ai.free.assists.remaining, limit: ai.free.assists.limit },
          )}
        </>
      );
  } else {
    line = (
      <>
        {why ?? t("{what} needs an OpenRouter API key.", { what })}{" "}
        {user.isGuest && auth.canSignIn && freeOffer && (
          <>
            <button
              type="button"
              className={c("link")}
              onClick={() => void signIn()}
            >
              {t("Sign in")}
            </button>
            {" · "}
          </>
        )}
        <button
          type="button"
          className={c("link")}
          onClick={ai.openKeySettings}
        >
          {t("Add a key")}
        </button>
        {outOfBuilds && (
          <>
            {" "}
            <BuyCreditsButton
              offer={freeOffer}
              placement="free_builds_used"
              returnTo={location.pathname}
            />
          </>
        )}
      </>
    );
  }
  // A blocked window or no connection: said beside the line, never swallowed.
  const signInFailed = signInError ? (
    <span className="error" role="alert">
      {" "}
      {signInError}
    </span>
  ) : null;
  // Compact (the Library): one quiet line. The whole story is in Settings › Plan & billing.
  if (compact) {
    const builds = freeOffer
      ? freeOffer.tiers.reduce((total, tier) => total + tier.builds, 0)
      : 0;
    const billing = <Link to="/settings#billing">{t("Plan & billing")}</Link>;
    let short: ReactNode;
    if (source === "credits") {
      short = (
        <>
          {t("Uses your paid credits")} · {billing}
        </>
      );
    } else if (source === "free" && ai.free) {
      short =
        kind === "build" && ai.free.remaining > 0 ? (
          <>
            {t("{left} of {limit} free tool builds left", {
              left: ai.free.remaining,
              limit: ai.free.limit,
            })}{" "}
            · {billing}
          </>
        ) : kind === "build" ? (
          <>
            {t("Your {limit} free tool builds are used", {
              limit: ai.free.limit,
            })}{" "}
            ·{" "}
            <Text>
              {t("[Buy credits](/settings#billing) to keep building")}
            </Text>
          </>
        ) : ai.free.assists.remaining > 0 ? (
          <>
            {t("{left} of {limit} free AI requests left", {
              left: ai.free.assists.remaining,
              limit: ai.free.assists.limit,
            })}{" "}
            · {billing}
          </>
        ) : (
          <>
            {t("Your free AI is used up, so building uses your credits")} ·{" "}
            {billing}
          </>
        );
    } else if (user.isGuest) {
      // Until the offer loads (and in the pre-rendered page) say "free builds" without a number, not "needs a key".
      const signInLink = (
        <button
          type="button"
          className={c("link")}
          onClick={() => void signIn()}
        >
          {t("Sign in")}
        </button>
      );
      const addKey = (
        <button
          type="button"
          className={c("link")}
          onClick={ai.openKeySettings}
        >
          {t("add your own key")}
        </button>
      );
      short = auth.canSignIn ? (
        <Sentence
          text={
            freeOffer
              ? tn(
                  builds,
                  "{signIn} to get {count} free AI tool build, or {addKey}.",
                  "{signIn} to get {count} free AI tool builds, or {addKey}.",
                )
              : t("{signIn} to get free AI tool builds, or {addKey}.")
          }
          signIn={signInLink}
          addKey={addKey}
        />
      ) : (
        <>
          {t("Building tools needs an OpenRouter key.")}{" "}
          <button
            type="button"
            className={c("link")}
            onClick={ai.openKeySettings}
          >
            {t("Add a key")}
          </button>
        </>
      );
    } else if (why && !usedUp) {
      // Out of reach rather than used up (the allowance couldn't be read, the month's budget is spent): say which.
      short = (
        <>
          {why}{" "}
          <button
            type="button"
            className={c("link")}
            onClick={ai.openKeySettings}
          >
            {t("Add a key")}
          </button>
        </>
      );
    } else {
      short =
        kind === "build" && freeOffer?.pool ? (
          <>
            {t(
              "Your own free tool builds are used. A few more are free each day while the month's shared pool lasts.",
            )}{" "}
            · {billing}
          </>
        ) : ai.free?.credits ? (
          <Sentence
            text={t(
              "You've used all your free AI. Buy credits in {billing}, or {addKey}.",
            )}
            billing={billing}
            addKey={
              <button
                type="button"
                className={c("link")}
                onClick={ai.openKeySettings}
              >
                {t("add your own key")}
              </button>
            }
          />
        ) : (
          <Sentence
            text={t("You've used all your free AI. {addKey} to keep building.")}
            addKey={
              <button
                type="button"
                className={c("link")}
                onClick={ai.openKeySettings}
              >
                {t("Add your own key")}
              </button>
            }
          />
        );
    }
    return (
      <p
        className={c("ai-usage muted small")}
        data-testid={`ai-usage-${kind}`}
        data-source={source}
      >
        {short}
        {signInFailed}
      </p>
    );
  }
  return (
    <div
      className={c("ai-usage muted small")}
      data-testid={`ai-usage-${kind}`}
      data-source={source}
    >
      <p>
        {line}
        {signInFailed}
      </p>
      {source === "free" && note}
    </div>
  );
}
