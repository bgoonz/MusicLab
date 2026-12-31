import { shareImage, usePageMeta } from "../page-meta";
import { PAGE_ART } from "../../library/practice-pages/site-meta";
import { useFreeOffer } from "../ai/ai";
import { freeBuildsSummary, modelName } from "../ai/free-ai";
import { count, estimatedBuilds, money } from "./credit-math";
import { classes } from "../interaction/classes";
import styles from "./PricingPage.module.css";
import { Art } from "../../art/Art";
import {
  checkedArt,
  cloudArt,
  coinsArt,
  deviceArt,
  pricingScene,
} from "../../art/scenes";
import { ButtonLink, Card, PageHeader } from "../../ui";
import { msg, t } from "../../i18n";
import { Text } from "../text/RichText";
import { modelAtEffort } from "../ai/ai-progress";

const c = classes(styles);

const TITLE = msg("Pricing");
const DESCRIPTION = msg(
  "Practicing on Practice Lab Music is free. An account adds free AI tool builds, and optional credit packs pay for more. Your own OpenRouter key is free and unlimited.",
);

/**
 * The public pricing page: what's free, what an account adds, and the credit packs. The numbers come
 * from the Worker's public offer (GET /free/offer), so they match what it charges; without them (an
 * older Worker, the pre-rendered page, offline) the page says the same things without numbers.
 * Credits are shown as credits and builds, never as dollars of AI (docs/rules.md).
 */
export function PricingPage() {
  usePageMeta(
    t("{page} · Practice Lab Music", { page: t(TITLE) }),
    t(DESCRIPTION),
    { image: shareImage(PAGE_ART.pricing) },
  );
  const offer = useFreeOffer();
  const packs = offer?.packs ?? [];

  return (
    <main className={c("page pricing")}>
      <PageHeader
        glow="marigold"
        title={t(TITLE)}
        art={pricingScene}
        lede={t(
          "Practicing is free. You only pay if you want more AI tool builds than your account's free ones, and you pay once, for credits that never expire.",
        )}
      />

      <div className={c("plans")} data-testid="pricing-plans">
        <Card
          as="section"
          pad="lg"
          className={c("plan")}
          aria-labelledby="plan-free"
        >
          <Art drawing={deviceArt} className={c("plan-art")} />
          <h2 id="plan-free">{t("Free, no account")}</h2>
          <p className={c("price")}>$0</p>
          <ul>
            <li>{t("Every built-in practice tool and template")}</li>
            <li>{t("The community library")}</li>
            <li>{t("Routines, the practice calendar and recaps")}</li>
            <li>{t("Saved in this browser")}</li>
            <li>
              {offer?.pool
                ? t("AI tool builds with your own OpenRouter key")
                : t(
                    "AI tool builds with your own OpenRouter key (free AI needs an account)",
                  )}
            </li>
            {offer?.pool && (
              <li data-testid="pricing-pool">
                {t(
                  "Up to {count} free AI tool builds a day, while the month's shared pool lasts",
                  { count: offer.pool.perDay },
                )}
              </li>
            )}
          </ul>
          <ButtonLink to="/practice/online-metronome" size="lg">
            {t("Try a two-minute drill")}
          </ButtonLink>
        </Card>

        <Card
          as="section"
          pad="lg"
          className={c("plan picked")}
          aria-labelledby="plan-account"
        >
          <Art drawing={cloudArt} className={c("plan-art")} />
          <h2 id="plan-account">{t("Free account")}</h2>
          <p className={c("price")}>$0</p>
          <ul>
            <li>{t("Everything free, synced across your devices")}</li>
            <li data-testid="pricing-free-builds">
              {offer ? freeBuildsSummary(offer) : t("Free AI tool builds")}
            </li>
            <li>
              {offer
                ? t(
                    "{count} free AI requests for lesson notes and the practice planner",
                    { count: offer.assists.builds },
                  )
                : t(
                    "Free AI requests for lesson notes and the practice planner",
                  )}
            </li>
            <li>
              {offer?.pool
                ? t(
                    "Your account's free AI is once per account, while the shared free budget lasts",
                  )
                : t(
                    "Free AI needs an account: once per account, while the shared free budget lasts",
                  )}
            </li>
          </ul>
          <ButtonLink to="/" variant="primary" size="lg">
            {t("Build a tool")}
          </ButtonLink>
        </Card>

        <Card
          as="section"
          pad="lg"
          className={c("plan")}
          aria-labelledby="plan-credits"
        >
          <Art drawing={coinsArt} className={c("plan-art")} />
          <h2 id="plan-credits">{t("Credit packs")}</h2>
          <p className={c("price")}>
            {packs.length
              ? t("From {price}", {
                  price: money(Math.min(...packs.map((p) => p.priceCents))),
                })
              : t("Pay once")}
          </p>
          {packs.length > 0 ? (
            <ul data-testid="pricing-packs">
              {packs.map((pack) => (
                <li key={pack.id}>
                  <Text>
                    {t(
                      "**{price}**: {credits} credits, about {builds} tool builds on {model}",
                      {
                        price: money(pack.priceCents),
                        credits: count(pack.priceCents),
                        builds: count(estimatedBuilds(pack.creditMicro)),
                        model: modelAtEffort(
                          modelName("anthropic/claude-opus-5.5"),
                          "medium",
                        ),
                      },
                    )}
                  </Text>
                </li>
              ))}
            </ul>
          ) : (
            <ul>
              <li>
                {t("Buy a pack of credits when your free builds run out")}
              </li>
            </ul>
          )}
          <ul>
            <li>{t("Any recommended model, at the effort you choose")}</li>
            <li>{t("Credits never expire")}</li>
          </ul>
          <ButtonLink to="/settings#billing" size="lg">
            {t("Plan & billing")}
          </ButtonLink>
        </Card>
      </div>

      <Card as="section" pad="lg" className={c("good")} aria-labelledby="good">
        <h2 id="good">{t("Good to know")}</h2>
        <ul className={c("facts")}>
          {[
            t("**Prices include sales tax** where it applies."),
            // Bryan, 30 December: with credits and no payer chosen, they are used without another question.
            t(
              "**Credits take over from free AI.** When your free AI is used up or paused, AI requests use the credits you have. Your own OpenRouter key, if you added one, comes first.",
            ),
            t(
              "**A build that fails costs nothing.** Automatic fixes (up to two) are charged like any other change; on a free build they're free. If your credits run out part-way, you pay for the part that was done, and our free AI budget finishes your tool. When it has no room left, you can add credits to carry on.",
            ),
            t(
              "**Unused credits are refundable.** Ask in Settings and the unused part goes back to your card straight away. Deleting your account refunds them too.",
            ),
            t(
              "**Your own OpenRouter key is free and unlimited.** Add it in Settings and you pay OpenRouter directly; Practice Lab charges nothing.",
            ),
            t("**No subscriptions.** Nothing renews."),
            t(
              "**Credit packs are sold in the United States only for now.** Everything free works everywhere.",
            ),
          ].map((fact) => (
            <li key={fact}>
              <Text>{fact}</Text>
            </li>
          ))}
        </ul>
        <p className={c("muted small")}>
          <Text>
            {t(
              "Questions? [Get in touch](/about#contact), or read [how building a tool works](/guides/build-a-tool).",
            )}
          </Text>
        </p>
        <Art drawing={checkedArt} className={c("good-art")} />
      </Card>
    </main>
  );
}
