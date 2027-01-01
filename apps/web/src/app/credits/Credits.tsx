import { intlLocale, t } from "../../i18n";
import { HELP_NEEDS_CREDITS } from "@practice-lab/protocol";
import { useEffect, useMemo, useRef, useState } from "react";
import { FREE_API } from "../../services/ai/builds/generation";
import { workerFetch } from "../../services/worker-request";
import {
  checkoutParams,
  funnelConnected,
  reportFunnel,
  reportFunnelOnce,
} from "../../services/analytics/funnel";
import {
  checkoutCreated,
  checkoutFailed,
  measureCheckoutReturn,
  withoutOrderDetails,
} from "../../services/credits/checkout-measurement";
import { checkoutMeasurement } from "./checkout-measurement-deps";
import { useAi, useFreeOffer } from "../ai/ai";
import { useConfirm } from "../interaction/dialogs/ConfirmDialog";
import { explainFree } from "../ai/free-ai";
import { useServices } from "../services";
import { useWarmAppCheck } from "../account/useWarmAppCheck";
import { classes } from "../interaction/classes";
import { localize } from "../../i18n";
import { BILLING } from "./Credits.messages";
import { Text } from "../text/RichText";
import styles from "./Billing.module.css";
import { LoadFailed, explainError, useLoad } from "../load";
import {
  ActionError,
  useResetOnReturn,
  useSignIn,
} from "../interaction/action";
import { Button, Card, Notice, PageHeader } from "../../ui";
import { DataGrid, type GridColumn } from "../../ui/DataGrid";

const c = classes(styles);

interface HistoryEntry {
  id: string;
  kind: string;
  amountMicro: number;
  balanceAfterMicro?: number;
  ref?: string | null;
  note: string | null;
  createdAt: number;
}

interface CreditsState {
  enabled: boolean;
  purchasesOpen: boolean;
  packs: { id: string; priceCents: number; creditMicro: number }[];
  /** Absent on older Workers, which add applicable tax at checkout. */
  packPricesIncludeTax?: boolean;
  /** Credits shown for each dollar of model cost: 1 credit per cent a pack costs. */
  creditsPerUsd?: number;
  availableMicro: number;
  history: HistoryEntry[];
}

import {
  count,
  creditChange,
  estimatedBuilds as builds,
  money,
  REQUEST_HOLD_MICRO,
  refundableMicro,
  toCredits,
} from "./credit-math";

export { toCredits };
export {
  requestCreditRefund,
  type RefundResult,
} from "../../services/credits/billing";
import {
  lookUpOrder,
  requestCreditRefund,
  startCheckout,
  CheckoutError,
  type RefundResult,
} from "../../services/credits/billing";
import { pricingScene } from "../../art/scenes";

function describe(entry: HistoryEntry) {
  const T = localize(BILLING);
  switch (entry.kind) {
    case "purchase":
      return T.activity.kinds.purchase;
    case "usage":
      return entry.ref?.startsWith("turn:")
        ? T.activity.kinds.relay
        : entry.ref?.startsWith("help:")
          ? T.activity.kinds.help
          : T.activity.kinds.usage;
    case "refund":
      return entry.amountMicro > 0
        ? T.activity.kinds.refundFailed
        : T.activity.kinds.refund;
    case "grant":
      return T.activity.kinds.grant;
    default:
      return entry.note
        ? entry.note[0]!.toUpperCase() + entry.note.slice(1)
        : T.activity.kinds.other;
  }
}

/**
 * Plan & billing: what you have (your plan's free allowance and your credits), what you can buy,
 * and every change to your credits. Credits pay for hosted AI after the free allowance and for the
 * live-lesson relay; your own OpenRouter key always comes first.
 */
export function BillingPanel() {
  const T = localize(BILLING);
  const { auth, user } = useServices();
  const ai = useAi();
  const freeOffer = useFreeOffer();
  // Buying credits (checkout) and refunds need an App Check token.
  useWarmAppCheck(!user.isGuest);
  // The balance, packs and history. A failed read says so with Retry; it used to read as "0 credits"
  // and "Buying credits isn't open yet" (pass 3, E-1).
  const readCredits = async (signal?: AbortSignal) => {
    if (!FREE_API || user.isGuest) return null;
    const token = await auth.idToken();
    if (!token) return null;
    const response = await workerFetch("/free/credits", {
      idToken: token,
      appCheck: false,
      signal,
    });
    if (!response.ok)
      throw Object.assign(new Error(`HTTP ${response.status}`), {
        code: response.status === 429 ? "resource-exhausted" : "",
      });
    return (await response.json()) as CreditsState;
  };
  const credits = useLoad<CreditsState | null>(readCredits, [auth, user]);
  const state = credits.value ?? null;
  const loaded = credits.status === "loaded";
  const setState = (
    change: (current: CreditsState | null) => CreditsState | null,
  ) => credits.set((current) => change(current ?? null));
  const [busy, setBusy] = useState("");
  // Back from Stripe with the browser's Back button: Buy works again, and the balance is read afresh.
  useResetOnReturn(() => {
    setBusy("");
    credits.retry();
  });
  const [returnSearch] = useState(() => location.search);
  // Credits just bought: Stripe's word to the Worker can come seconds later. Read again behind the balance shown, and
  // the builder is told, as the Workshop does (useGeneration.ts).
  const { refreshFree } = ai;
  useEffect(() => {
    if (user.isGuest) return;
    if (new URLSearchParams(returnSearch).get("credits") !== "bought") return;
    const leaving = new AbortController();
    const timers = [2_000, 6_000, 15_000, 40_000].map((ms) =>
      setTimeout(() => {
        refreshFree();
        void readCredits(leaving.signal)
          .then((now) => {
            if (now && !leaving.signal.aborted) credits.set(now);
          })
          .catch(() => {});
      }, ms),
    );
    return () => {
      leaving.abort();
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- readCredits and credits.set are the same for one account
  }, [returnSearch, auth, user, refreshFree]);
  const [error, setError] = useState("");
  const [refund, setRefund] = useState<
    "idle" | "busy" | "failed" | "nothing" | "went-through" | RefundResult
  >("idle");
  const { confirm, dialog } = useConfirm();
  const { signIn, error: signInError } = useSignIn();
  const returned = new URLSearchParams(location.search).get("credits");

  // Back from Stripe: say so once (checkout_returned), then send GA4's `purchase` (a Google Ads conversion)
  // only once the Worker confirms this account's order was paid, with its one analytics order id
  // (investigation 06). The order, pack and price leave the address so a reload or copied link carries none.
  const measured = useRef(false);
  useEffect(() => {
    if (returnSearch !== location.search) return;
    if (new URLSearchParams(returnSearch).get("credits") === "cancelled")
      reportFunnelOnce("checkout_cancelled");
    const cleaned = withoutOrderDetails(returnSearch);
    if (cleaned !== returnSearch)
      history.replaceState(
        history.state,
        "",
        `${location.pathname}${cleaned}${location.hash}`,
      );
  }, [returnSearch]);
  useEffect(() => {
    // Wait for the sign-in to be restored: only a signed-in buyer's own orders can be looked up.
    if (measured.current || user.isGuest || !funnelConnected()) return;
    measured.current = true;
    void measureCheckoutReturn(
      checkoutMeasurement(async (order) =>
        lookUpOrder(await auth.idToken(), order),
      ),
      returnSearch,
      Boolean(FREE_API),
    );
  }, [auth, user.isGuest, returnSearch]);

  const rate = state?.creditsPerUsd ?? 100;
  const inCredits = (micro: number) => toCredits(micro, rate);
  const historyColumns = useMemo<GridColumn<HistoryEntry>[]>(
    () => [
      {
        field: "createdAt",
        headerName: T.activity.columns.date,
        minWidth: 100,
        flex: 1,
        initialSort: "desc",
        valueFormatter: (p) =>
          new Date(p.value as number).toLocaleDateString(intlLocale()),
      },
      {
        colId: "what",
        headerName: T.activity.columns.what,
        minWidth: 140,
        flex: 2,
        wrapText: true,
        autoHeight: true,
        valueGetter: (p) => (p.data ? describe(p.data) : ""),
      },
      {
        field: "amountMicro",
        headerName: T.activity.columns.credits,
        minWidth: 100,
        flex: 1,
        type: "rightAligned",
        cellClass: (p) => c("num", (p.value as number) > 0 && "plus"),
        valueFormatter: (p) => creditChange(p.value as number, rate),
      },
    ],
    // T is the same object for the whole visit in one language (localize caches it).
    [rate, T],
  );

  async function confirmRefund() {
    const unused = refundable === null ? null : inCredits(refundable);
    const [removed, notRefunded] = T.refunds.confirm.body(
      count(unused ?? 0),
      money(unused ?? 0),
    );
    const ok = await confirm({
      title:
        unused === null
          ? `${T.refunds.button}?`
          : T.refunds.confirm.title(count(unused)),
      body: (
        <>
          <p>
            {unused === null
              ? t(
                  "The credits you bought and haven't used are removed from your balance, and what you paid for them goes back to the card you paid with, including any sales tax.",
                )
              : removed}
          </p>
          <p>{notRefunded}</p>
        </>
      ),
      action: T.refunds.confirm.action,
    });
    if (ok) await askRefund();
  }

  async function askRefund() {
    setRefund("busy");
    const known = new Set(state?.history.map((entry) => entry.id));
    const token = await auth.idToken().catch(() => null);
    const result = token
      ? await requestCreditRefund(token, "requested").catch(
          () => "failed" as const,
        )
      : "failed";
    if (result === "failed") {
      setRefund("failed");
      // The answer can be lost after the refund was made. The balance is read again, with the page left as it is.
      const now = await readCredits().catch(() => null);
      if (!now) return;
      setState(() => now);
      if (
        now.history.some(
          (entry) =>
            entry.kind === "refund" &&
            entry.amountMicro < 0 &&
            !known.has(entry.id),
        )
      ) {
        setRefund("went-through");
        refreshFree();
      }
      return;
    }
    // The Worker looked and there is no bought credit left: an answer, not a failure to try again.
    if (result === null) {
      setRefund("nothing");
      return;
    }
    setRefund(result);
    refreshFree();
    setState((current) =>
      current
        ? {
            ...current,
            availableMicro: Math.max(
              0,
              current.availableMicro - result.amountMicro,
            ),
          }
        : current,
    );
  }

  async function buy(pack: string) {
    setBusy(pack);
    setError("");
    const priced = state?.packs?.find((p) => p.id === pack);
    if (priced)
      reportFunnel("begin_checkout", checkoutParams(priced, "settings"));
    try {
      const { url, order } = await startCheckout(
        await auth.idToken(),
        pack,
        T.buy.failed,
        "settings",
      );
      checkoutCreated(checkoutMeasurement(), order, pack, "settings");
      location.assign(url);
    } catch (e) {
      checkoutFailed(checkoutMeasurement(), pack, "settings", e);
      // The server's own answer is already plain; a dropped connection says so, not "Load failed".
      setError(e instanceof CheckoutError ? e.message : explainError(e));
      setBusy("");
    }
  }

  if (user.isGuest) {
    return (
      <div className={c("billing")} data-testid="billing">
        <BillingHeader />
        <Card className={c("billing-card")}>
          <p>{T.guest.body}</p>
          {auth.canSignIn && (
            <Button variant="primary" onClick={() => void signIn()}>
              {T.guest.signIn}
            </Button>
          )}
          <ActionError error={signInError} />
        </Card>
      </div>
    );
  }

  const free = ai.free;
  const balance = state?.availableMicro ?? 0;
  // Only what was bought is offered back; null: the history shown doesn't say how much that is.
  const refundable = refundableMicro(state?.history ?? [], balance);

  return (
    <div className={c("billing")} data-testid="billing">
      <BillingHeader />
      {returned === "bought" && (
        <Notice role="status">{T.returned.bought}</Notice>
      )}
      {returned === "cancelled" && (
        <Notice role="status">{T.returned.cancelled}</Notice>
      )}
      {credits.status === "failed" && (
        <LoadFailed
          error={credits.error}
          onRetry={credits.retry}
          what={t("Your credits didn't load.")}
        />
      )}

      <div className={c("billing-summary")}>
        <Card
          as="section"
          className={c("billing-card")}
          aria-labelledby="plan-title"
        >
          <span className="eyebrow" id="plan-title">
            {T.plan.label}
          </span>
          <strong className={c("billing-value")}>{T.plan.name}</strong>
          {ai.keySource !== "none" && ai.payer === "key" && (
            <p className={c("muted small")}>{T.plan.ownKey}</p>
          )}
          {free ? (
            <ul className={c("billing-meters")}>
              <Meter
                label={T.plan.builds}
                left={free.remaining}
                total={free.limit}
              />
              <Meter
                label={T.plan.assists}
                left={free.assists.remaining}
                total={free.assists.limit}
              />
            </ul>
          ) : (
            <p className={c("muted small")}>{T.plan.fallback}</p>
          )}
          {(free || freeOffer) && (
            <details
              className={c("billing-details small")}
              data-testid="free-ai"
            >
              <summary>{T.plan.details}</summary>
              <ul>
                {explainFree(
                  free
                    ? {
                        limit: free.limit,
                        tiers: free.tiers,
                        repairsPerBuild: free.repairsPerBuild,
                        assists: {
                          ...free.assists,
                          builds: free.assists.limit,
                        },
                      }
                    : freeOffer!,
                ).map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </details>
          )}
        </Card>

        <Card
          as="section"
          className={c("billing-card")}
          aria-labelledby="credits-title"
          data-testid="credits"
        >
          <span className="eyebrow" id="credits-title">
            {T.credits.label}
          </span>
          <strong className={c("billing-value")} data-testid="credits-balance">
            {loaded
              ? count(inCredits(balance))
              : credits.status === "failed"
                ? "—"
                : T.credits.loading}
          </strong>
          {loaded && (
            <p className={c("muted small")}>
              {balance > 0
                ? balance < REQUEST_HOLD_MICRO
                  ? T.credits.tooFew(
                      count(inCredits(REQUEST_HOLD_MICRO)),
                      inCredits(balance) >= HELP_NEEDS_CREDITS,
                    )
                  : builds(balance) === 1
                    ? T.credits.one
                    : T.credits.balance(builds(balance))
                : T.credits.none}
            </p>
          )}
          {state && balance === 0 && state.history.length > 0 && (
            <p
              className={c("small warn")}
              role="status"
              data-testid="credits-low"
            >
              {T.credits.out}
            </p>
          )}
        </Card>
      </div>

      <Card as="section" aria-labelledby="buy-title">
        <h3 id="buy-title">{T.buy.title}</h3>
        <ul className={c("billing-options")}>
          {state?.purchasesOpen &&
            state.packs.map((pack) => (
              <li key={pack.id} className={c("billing-option")}>
                <div>
                  <strong>{T.buy.pack(count(pack.priceCents))}</strong>
                  <span className={c("muted small")}>
                    {T.buy.packBuilds(builds(pack.creditMicro))}
                  </span>
                </div>
                <div className={c("billing-pack-price")}>
                  <span className={c("billing-price")}>
                    {money(pack.priceCents)}
                  </span>
                  <span className={c("muted small")}>
                    {state.packPricesIncludeTax
                      ? T.buy.taxIncluded
                      : T.buy.plusTax}
                  </span>
                </div>
                <Button
                  variant="primary"
                  disabled={Boolean(busy)}
                  data-testid={`buy-${pack.id}`}
                  onClick={() => void buy(pack.id)}
                >
                  {busy === pack.id ? T.buy.opening : T.buy.button}
                </Button>
              </li>
            ))}
          {loaded && !state?.purchasesOpen && (
            <li className={c("billing-option muted")}>
              <div>
                <strong>{T.buy.closedTitle}</strong>
                <span className={c("small")}>{T.buy.closed}</span>
              </div>
            </li>
          )}
        </ul>
        {state?.purchasesOpen && (
          <p className={c("muted small")}>{T.buy.checkout}</p>
        )}
        {error && (
          <p className={c("error small")} role="alert">
            {error}
          </p>
        )}
      </Card>

      <Card as="section" aria-labelledby="uses-title">
        <h3 id="uses-title">{T.uses.title}</h3>
        <ol className={c("small")} data-testid="credits-explainer">
          {T.uses.steps.map((step) => (
            <li key={step}>
              <Text>{step}</Text>
            </li>
          ))}
        </ol>
      </Card>

      <Card
        as="section"
        className={c("billing-activity")}
        aria-labelledby="activity-title"
      >
        <h3 id="activity-title">{T.activity.title}</h3>
        {state && state.history.length > 0 ? (
          <div data-help-private>
            <DataGrid
              rows={state.history}
              columns={historyColumns}
              rowId={(entry) => entry.id}
              label={T.activity.title}
              testId="credits-history"
              pageSize={20}
            />
          </div>
        ) : (
          <p className={c("muted small")}>
            {credits.status === "loading"
              ? T.activity.loading
              : credits.status === "failed"
                ? t("Your credits didn't load.")
                : T.activity.empty}
          </p>
        )}
      </Card>

      <Card as="section" aria-labelledby="refund-title" data-testid="refunds">
        <h3 id="refund-title">{T.refunds.title}</h3>
        <ul className={c("billing-policy small")}>
          {T.refunds.policy.map((line) => (
            <li key={line}>
              <Text>{line}</Text>
            </li>
          ))}
        </ul>
        {refund === "nothing" ? (
          <Notice role="status" data-testid="refund-nothing">
            {t("You don't have any unused purchased credits to refund.")}
          </Notice>
        ) : refund === "went-through" ? (
          <Notice role="status" data-testid="refund-done">
            {T.activity.kinds.refund}
          </Notice>
        ) : typeof refund === "object" ? (
          <Notice role="status" data-testid="refund-done" data-help-private>
            {refund.refundedCents > 0 &&
              T.refunds.refunded(money(refund.refundedCents))}
            {refund.pendingMicro > 0 &&
              T.refunds.pending(count(inCredits(refund.pendingMicro)))}
          </Notice>
        ) : (
          balance > 0 &&
          (refundable === null || inCredits(refundable) > 0) && (
            <div className={c("billing-option")}>
              <div data-help-private>
                <strong>
                  {T.refunds.unused(count(inCredits(refundable ?? balance)))}
                </strong>
                <span className={c("muted small")}>
                  {refundable === null
                    ? t("Only the credits you bought are refunded.")
                    : T.refunds.unusedValue(money(inCredits(refundable)))}
                </span>
              </div>
              <span />
              <Button
                data-testid="refund-request"
                disabled={refund === "busy"}
                onClick={() => void confirmRefund()}
              >
                {refund === "busy" ? T.refunds.busy : T.refunds.button}
              </Button>
            </div>
          )
        )}
        {refund === "failed" && (
          <p className={c("error small")} role="alert">
            {T.refunds.failed}
          </p>
        )}
      </Card>
      {dialog}
    </div>
  );
}

function BillingHeader() {
  const T = localize(BILLING);
  return (
    <PageHeader
      art={pricingScene}
      size="small"
      title={T.title}
      lede={<Text>{T.intro}</Text>}
    />
  );
}

function Meter({
  label,
  left,
  total,
}: {
  label: string;
  left: number;
  total: number;
}) {
  const share = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  return (
    <li>
      <div className={c("billing-meter-label")}>
        <span>{label}</span>
        <span className={c("muted")}>
          {localize(BILLING).plan.left(left, total)}
        </span>
      </div>
      <div
        className={c("billing-meter")}
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={left}
      >
        <span style={{ width: `${share * 100}%` }} />
      </div>
    </li>
  );
}
