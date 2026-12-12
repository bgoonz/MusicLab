import { Link } from "react-router";
import { usePageMeta } from "./page-meta";
import { useFreeOffer } from "./ai";
import { freeBuildsSummary, modelName } from "./free-ai";
import { count, estimatedBuilds, money } from "./credit-math";
import { classes } from "./classes";
import styles from "./PricingPage.module.css";
import { ButtonLink, Card, PageHeader, Section } from "../ui";

const c = classes(styles);

const TITLE = "Pricing";
const DESCRIPTION =
  "Practicing on Practice Lab Music is free. An account adds free AI tool builds, and optional credit packs pay for more. Your own OpenRouter key is free and unlimited.";

/**
 * The public pricing page: what's free, what an account adds, and the credit packs. The numbers come
 * from the Worker's public offer (GET /free/offer), so they match what it charges; without them (an
 * older Worker, the pre-rendered page, offline) the page says the same things without numbers.
 * Credits are shown as credits and builds, never as dollars of AI (docs/rules.md).
 */
export function PricingPage() {
  usePageMeta(`${TITLE} · Practice Lab Music`, DESCRIPTION);
  const offer = useFreeOffer();
  const packs = offer?.packs ?? [];

  return (
    <main className={c("page pricing")}>
      <PageHeader
        title={TITLE}
        lede="Practicing is free. You only pay if you want more AI tool builds than your account's free ones, and you pay once, for credits that never expire."
      />

      <div className={c("plans")} data-testid="pricing-plans">
        <Card
          as="section"
          pad="lg"
          className={c("plan")}
          aria-labelledby="plan-free"
        >
          <h2 id="plan-free">Free, no account</h2>
          <p className={c("price")}>$0</p>
          <ul>
            <li>Every built-in practice tool and template</li>
            <li>The community library</li>
            <li>Routines, the practice calendar and recaps</li>
            <li>Saved in this browser</li>
            <li>
              AI tool builds with your own OpenRouter key (free AI needs an
              account)
            </li>
          </ul>
          <ButtonLink
            to="/practice/metronome-with-silent-bars"
            variant="secondary"
          >
            Try a two-minute drill
          </ButtonLink>
        </Card>

        <Card
          as="section"
          pad="lg"
          className={c("plan")}
          aria-labelledby="plan-account"
        >
          <h2 id="plan-account">Free account</h2>
          <p className={c("price")}>$0</p>
          <ul>
            <li>Everything free, synced across your devices</li>
            <li data-testid="pricing-free-builds">
              {offer ? freeBuildsSummary(offer) : "Free AI tool builds"}
            </li>
            <li>
              {offer
                ? `${offer.assists.builds} free AI requests for lesson notes and the practice planner`
                : "Free AI requests for lesson notes and the practice planner"}
            </li>
            <li>
              Once per account; they don't reset. If the shared monthly budget
              runs out, free AI pauses until the next month
            </li>
          </ul>
          <ButtonLink to="/" variant="primary">
            Build a tool
          </ButtonLink>
        </Card>

        <Card
          as="section"
          pad="lg"
          className={c("plan")}
          aria-labelledby="plan-credits"
        >
          <h2 id="plan-credits">Credit packs</h2>
          <p className={c("price")}>
            {packs.length
              ? `From ${money(Math.min(...packs.map((p) => p.priceCents)))}`
              : "Pay once"}
          </p>
          {packs.length > 0 ? (
            <ul data-testid="pricing-packs">
              {packs.map((pack) => (
                <li key={pack.id}>
                  <strong>{money(pack.priceCents)}</strong>:{" "}
                  {count(pack.priceCents)} credits, about{" "}
                  {count(estimatedBuilds(pack.creditMicro))} tool builds on{" "}
                  {modelName("anthropic/claude-opus-5.5")} at medium effort
                </li>
              ))}
            </ul>
          ) : (
            <ul>
              <li>Buy a pack of credits when your free builds run out</li>
            </ul>
          )}
          <ul>
            <li>Any recommended model, at the effort you choose</li>
            <li>Credits never expire</li>
          </ul>
          <ButtonLink to="/settings#billing" variant="secondary">
            Plan &amp; billing
          </ButtonLink>
        </Card>
      </div>

      <Section title="Good to know">
        <ul className={c("facts")}>
          <li>
            <strong>Prices include sales tax</strong> where it applies.
          </li>
          <li>
            <strong>A build that fails costs nothing.</strong> Automatic fixes
            are part of the same build.
          </li>
          <li>
            <strong>Unused credits are refundable.</strong> Ask in Settings and
            the unused part goes back to your card straight away. Deleting your
            account refunds them too.
          </li>
          <li>
            <strong>Your own OpenRouter key is free and unlimited.</strong> Add
            it in Settings and you pay OpenRouter directly; Practice Lab charges
            nothing.
          </li>
          <li>
            <strong>No subscriptions.</strong> Nothing renews.
          </li>
        </ul>
        <p className={c("muted small")}>
          Questions? <Link to="/about#contact">Get in touch</Link>, or read{" "}
          <Link to="/guides/build-a-tool">how building a tool works</Link>.
        </p>
      </Section>
    </main>
  );
}
