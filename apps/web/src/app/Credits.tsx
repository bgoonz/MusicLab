import { appCheckHeaders } from "../services/app-check";
import { useEffect, useState } from "react";
import { FREE_API } from "../services/generation";
import { useAi } from "./ai";
import { useConfirm } from "./ConfirmDialog";
import { explainFree } from "./free-ai";
import { useServices } from "./services";
import { classes } from "./classes";
import { BILLING as T } from "./Credits.messages";
import { Text } from "./RichText";
import styles from "./Billing.module.css";

const c = classes(styles);

interface HistoryEntry {
  id: string;
  kind: string;
  amountMicro: number;
  ref?: string | null;
  note: string | null;
  createdAt: number;
}

interface CreditsState {
  enabled: boolean;
  purchasesOpen: boolean;
  packs: { id: string; priceCents: number; creditMicro: number }[];
  /** Credits shown for each dollar of model cost: 1 credit per cent a pack costs. */
  creditsPerUsd?: number;
  availableMicro: number;
  history: HistoryEntry[];
}

/** Benchmarked cost of one tool on Claude Opus 5.5 at medium effort (model-guide.ts). */
const OPUS_BUILD_MICRO = 170_000;
const builds = (micro: number) => Math.floor(micro / OPUS_BUILD_MICRO);
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const count = (n: number) => n.toLocaleString();

/**
 * Credits as people see them. The ledger keeps model cost in millionths of a dollar; on screen that
 * becomes credits, 1 for each cent a pack costs, so a $5 pack is 500 credits.
 */
export function toCredits(micro: number, creditsPerUsd = 100) {
  return Math.round((micro / 1_000_000) * creditsPerUsd);
}

export interface RefundResult {
  /** Credit taken off the balance (refunded now, plus any set aside to refund by hand). */
  amountMicro: number;
  /** Money sent back to the card(s) just now, sales tax included. */
  refundedCents: number;
  currency: string;
  /** Credit Stripe couldn't refund automatically, set aside for a person to refund. */
  pendingMicro: number;
}

/**
 * Refund all unused credit you paid for, straight back to the card(s) that paid (decision 13; no
 * approval needed). Null when there was nothing to refund or the request failed.
 */
export async function requestCreditRefund(idToken: string | null, reason: "requested" | "account_deleted", note = ""): Promise<RefundResult | null> {
  if (!FREE_API || !idToken) return null;
  const response = await fetch(`${FREE_API}/free/credits/refund`, {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json", ...(await appCheckHeaders()) },
    body: JSON.stringify({ reason, note }),
  });
  if (!response.ok) return null;
  const json = (await response.json()) as Partial<RefundResult>;
  return { amountMicro: json.amountMicro ?? 0, refundedCents: json.refundedCents ?? 0, currency: json.currency ?? "usd", pendingMicro: json.pendingMicro ?? 0 };
}

function describe(entry: HistoryEntry) {
  switch (entry.kind) {
    case "purchase": return T.activity.kinds.purchase;
    case "usage": return entry.ref?.startsWith("turn:") ? T.activity.kinds.relay : entry.ref?.startsWith("help:") ? T.activity.kinds.help : T.activity.kinds.usage;
    case "refund": return entry.amountMicro > 0 ? T.activity.kinds.refundFailed : T.activity.kinds.refund;
    case "grant": return T.activity.kinds.grant;
    default: return entry.note ? entry.note[0]!.toUpperCase() + entry.note.slice(1) : T.activity.kinds.other;
  }
}

/**
 * Plan & billing: what you have (your plan's free allowance and your credits), what you can buy,
 * and every change to your credits. Credits pay for hosted AI after the free allowance and for the
 * live-lesson relay; your own OpenRouter key always comes first.
 */
export function BillingPanel() {
  const { auth, user } = useServices();
  const ai = useAi();
  const [state, setState] = useState<CreditsState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [refund, setRefund] = useState<"idle" | "busy" | RefundResult>("idle");
  const { confirm, dialog } = useConfirm();
  const returned = new URLSearchParams(location.search).get("credits");

  useEffect(() => {
    if (!FREE_API || user.isGuest) { setLoaded(true); return; }
    let live = true;
    void auth.idToken().then(async (token) => {
      if (!token) return;
      const response = await fetch(`${FREE_API}/free/credits`, { headers: { Authorization: `Bearer ${token}` } });
      if (live && response.ok) setState((await response.json()) as CreditsState);
    }).catch(() => {}).finally(() => { if (live) setLoaded(true); });
    return () => { live = false; };
  }, [auth, user]);

  const rate = state?.creditsPerUsd ?? 100;
  const credits = (micro: number) => toCredits(micro, rate);

  async function confirmRefund() {
    const unused = credits(balance);
    const ok = await confirm({
      title: T.refunds.confirm.title(count(unused)),
      body: <>{T.refunds.confirm.body(count(unused), money(unused)).map((line) => <p key={line}>{line}</p>)}</>,
      action: T.refunds.confirm.action,
    });
    if (ok) await askRefund();
  }

  async function askRefund() {
    setRefund("busy");
    const result = await requestCreditRefund(await auth.idToken().catch(() => null), "requested").catch(() => null);
    if (result === null) {
      setRefund("idle");
      setError(T.refunds.failed);
      return;
    }
    setRefund(result);
    setState((current) => (current ? { ...current, availableMicro: Math.max(0, current.availableMicro - result.amountMicro) } : current));
  }

  async function buy(pack: string) {
    setBusy(pack);
    setError("");
    try {
      const token = await auth.idToken();
      const response = await fetch(`${FREE_API}/free/checkout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(await appCheckHeaders()) },
        body: JSON.stringify({ pack }),
      });
      const json = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !json.url) throw new Error(json.error ?? T.buy.failed(response.status));
      location.assign(json.url);
    } catch (e) {
      setError((e as Error).message);
      setBusy("");
    }
  }

  if (user.isGuest) {
    return (
      <div className={c("billing")} data-testid="billing">
        <BillingHeader />
        <div className={c("billing-card")}>
          <p>{T.guest.body}</p>
          {auth.canSignIn && <button type="button" className={c("primary")} onClick={() => void auth.signIn().catch(() => {})}>{T.guest.signIn}</button>}
        </div>
      </div>
    );
  }

  const free = ai.free;
  const ownKey = ai.keySource !== "none";
  const balance = state?.availableMicro ?? 0;

  return (
    <div className={c("billing")} data-testid="billing">
      <BillingHeader />
      {returned === "bought" && <p className={c("billing-notice")} role="status">{T.returned.bought}</p>}
      {returned === "cancelled" && <p className={c("billing-notice")} role="status">{T.returned.cancelled}</p>}

      <div className={c("billing-summary")}>
        <section className={c("billing-card")} aria-labelledby="plan-title">
          <span className={c("billing-label")} id="plan-title">{T.plan.label}</span>
          <strong className={c("billing-value")}>{T.plan.name}</strong>
          {ownKey ? (
            <p className={c("muted small")}>{T.plan.ownKey}</p>
          ) : free ? (
            <ul className={c("billing-meters")}>
              <Meter label={T.plan.builds} left={free.remaining} total={free.limit} />
              <Meter label={T.plan.assists} left={free.assists.remaining} total={free.assists.limit} />
            </ul>
          ) : (
            <p className={c("muted small")}>{T.plan.fallback}</p>
          )}
          {(free || ai.freeOffer) && (
            <details className={c("billing-details small")} data-testid="free-ai">
              <summary>{T.plan.details}</summary>
              <ul>
                {explainFree(free
                  ? { limit: free.limit, tiers: free.tiers, repairsPerBuild: free.repairsPerBuild, assists: { ...free.assists, builds: free.assists.limit } }
                  : ai.freeOffer!).map((point) => <li key={point}>{point}</li>)}
              </ul>
            </details>
          )}
        </section>

        <section className={c("billing-card")} aria-labelledby="credits-title" data-testid="credits">
          <span className={c("billing-label")} id="credits-title">{T.credits.label}</span>
          <strong className={c("billing-value")} data-testid="credits-balance">{loaded ? count(credits(balance)) : T.credits.loading}</strong>
          <p className={c("muted small")}>
            {balance > 0 ? T.credits.balance(builds(balance)) : T.credits.none}
          </p>
          {state && balance === 0 && state.history.length > 0 && <p className={c("small warn")} role="status" data-testid="credits-low">{T.credits.out}</p>}
        </section>
      </div>

      <section className={c("billing-section")} aria-labelledby="buy-title">
        <h3 id="buy-title">{T.buy.title}</h3>
        <ul className={c("billing-options")}>
          {state?.purchasesOpen && state.packs.map((pack) => (
            <li key={pack.id} className={c("billing-option")}>
              <div>
                <strong>{T.buy.pack(count(pack.priceCents))}</strong>
                <span className={c("muted small")}>{T.buy.packBuilds(builds(pack.creditMicro))}</span>
              </div>
              <span className={c("billing-price")}>{money(pack.priceCents)}</span>
              <button type="button" className={c("primary")} disabled={Boolean(busy)} data-testid={`buy-${pack.id}`} onClick={() => void buy(pack.id)}>
                {busy === pack.id ? T.buy.opening : T.buy.button}
              </button>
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
          <li className={c("billing-option muted")} data-testid="membership-soon">
            <div>
              <strong>{T.buy.membershipTitle}</strong>
              <span className={c("small")}>{T.buy.membership}</span>
            </div>
            <span className={c("billing-badge")}>{T.buy.soon}</span>
          </li>
        </ul>
        {state?.purchasesOpen && <p className={c("muted small")}>{T.buy.tax}</p>}
        {error && <p className={c("error small")} role="alert">{error}</p>}
      </section>

      <section className={c("billing-section")} aria-labelledby="uses-title">
        <h3 id="uses-title">{T.uses.title}</h3>
        <ol className={c("small")} data-testid="credits-explainer">
          {T.uses.steps.map((step) => <li key={step}><Text>{step}</Text></li>)}
        </ol>
      </section>

      <section className={c("billing-section")} aria-labelledby="activity-title">
        <h3 id="activity-title">{T.activity.title}</h3>
        {state && state.history.length > 0 ? (
          <table className={c("billing-table")} data-testid="credits-history">
            <thead><tr><th>{T.activity.columns.date}</th><th>{T.activity.columns.what}</th><th className={c("num")}>{T.activity.columns.credits}</th></tr></thead>
            <tbody>
              {state.history.map((entry) => (
                <tr key={entry.id}>
                  <td>{new Date(entry.createdAt).toLocaleDateString()}</td>
                  <td>{describe(entry)}</td>
                  <td className={c("num", entry.amountMicro > 0 && "plus")}>{entry.amountMicro > 0 ? "+" : "−"}{count(Math.abs(credits(entry.amountMicro)))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className={c("muted small")}>{loaded ? T.activity.empty : T.activity.loading}</p>
        )}
      </section>

      <section className={c("billing-section")} aria-labelledby="refund-title" data-testid="refunds">
        <h3 id="refund-title">{T.refunds.title}</h3>
        <ul className={c("billing-policy small")}>
          {T.refunds.policy.map((line) => <li key={line}><Text>{line}</Text></li>)}
        </ul>
        {typeof refund === "object" ? (
          <p className={c("billing-notice")} role="status" data-testid="refund-done">
            {refund.refundedCents > 0 && T.refunds.refunded(money(refund.refundedCents))}
            {refund.pendingMicro > 0 && T.refunds.pending(count(credits(refund.pendingMicro)))}
          </p>
        ) : balance > 0 && (
          <div className={c("billing-option")}>
            <div>
              <strong>{T.refunds.unused(count(credits(balance)))}</strong>
              <span className={c("muted small")}>{T.refunds.unusedValue(money(credits(balance)))}</span>
            </div>
            <span />
            <button type="button" data-testid="refund-request" disabled={refund === "busy"} onClick={() => void confirmRefund()}>
              {refund === "busy" ? T.refunds.busy : T.refunds.button}
            </button>
          </div>
        )}
      </section>
      {dialog}
    </div>
  );
}

function BillingHeader() {
  return (
    <div className={c("billing-header")}>
      <h1>{T.title}</h1>
      <p className={c("muted")}><Text>{T.intro}</Text></p>
    </div>
  );
}

function Meter({ label, left, total }: { label: string; left: number; total: number }) {
  const share = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  return (
    <li>
      <div className={c("billing-meter-label")}>
        <span>{label}</span>
        <span className={c("muted")}>{T.plan.left(left, total)}</span>
      </div>
      <div className={c("billing-meter")} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={left}>
        <span style={{ width: `${share * 100}%` }} />
      </div>
    </li>
  );
}
