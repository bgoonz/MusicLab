import { appCheckHeaders } from "../services/app-check";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { FREE_API } from "../services/generation";
import { useAi } from "./ai";
import { useConfirm } from "./ConfirmDialog";
import { explainFree } from "./free-ai";
import { useServices } from "./services";
import { classes } from "./classes";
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
    case "purchase": return "Credit pack";
    case "usage": return entry.ref?.startsWith("turn:") ? "Live-lesson relay, 1 hour" : "AI request";
    case "refund": return entry.amountMicro > 0 ? "Refund didn't go through; credits restored" : "Refunded to your card";
    case "grant": return "Added by Practice Lab";
    default: return entry.note ? entry.note[0]!.toUpperCase() + entry.note.slice(1) : "Adjustment";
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
      title: `Refund ${count(unused)} unused credits?`,
      body: (
        <>
          <p>Your {count(unused)} unused credits are removed from your balance, and about {money(unused)}, plus any sales tax you paid on them, goes straight back to the card you paid with. There's nothing to approve.</p>
          <p>Credits you've already used, and credits Practice Lab added for you, can't be refunded. You can buy credits again any time.</p>
        </>
      ),
      action: "Refund now",
    });
    if (ok) await askRefund();
  }

  async function askRefund() {
    setRefund("busy");
    const result = await requestCreditRefund(await auth.idToken().catch(() => null), "requested").catch(() => null);
    if (result === null) {
      setRefund("idle");
      setError("Couldn't refund your credits. Try again, or use the contact form on the About page.");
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
      if (!response.ok || !json.url) throw new Error(json.error ?? `The server answered ${response.status}`);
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
          <p>Your plan and credits belong to your account.</p>
          {auth.canSignIn && <button type="button" className={c("primary")} onClick={() => void auth.signIn().catch(() => {})}>Sign in with Google</button>}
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
      {returned === "bought" && <p className={c("billing-notice")} role="status">Thanks for your purchase. Your credits appear below as soon as Stripe confirms the payment, usually within a few seconds. Reload if they don't.</p>}
      {returned === "cancelled" && <p className={c("billing-notice")} role="status">Checkout was cancelled. You weren't charged.</p>}

      <div className={c("billing-summary")}>
        <section className={c("billing-card")} aria-labelledby="plan-title">
          <span className={c("billing-label")} id="plan-title">Your plan</span>
          <strong className={c("billing-value")}>Free</strong>
          {ownKey ? (
            <p className={c("muted small")}>You've added your own OpenRouter key, so AI requests use it and OpenRouter bills you directly. Your free allowance and credits aren't used.</p>
          ) : free ? (
            <ul className={c("billing-meters")}>
              <Meter label="Tool builds" left={free.remaining} total={free.limit} />
              <Meter label="Lesson notes and planner requests" left={free.assists.remaining} total={free.assists.limit} />
            </ul>
          ) : (
            <p className={c("muted small")}>Includes free tool builds and AI requests to get you started.</p>
          )}
          {(free || ai.freeOffer) && (
            <details className={c("billing-details small")} data-testid="free-ai">
              <summary>What the free plan includes</summary>
              <ul>
                {explainFree(free
                  ? { limit: free.limit, tiers: free.tiers, repairsPerBuild: free.repairsPerBuild, assists: { ...free.assists, builds: free.assists.limit } }
                  : ai.freeOffer!).map((point) => <li key={point}>{point}</li>)}
              </ul>
            </details>
          )}
        </section>

        <section className={c("billing-card")} aria-labelledby="credits-title" data-testid="credits">
          <span className={c("billing-label")} id="credits-title">Credits</span>
          <strong className={c("billing-value")} data-testid="credits-balance">{loaded ? count(credits(balance)) : "…"}</strong>
          <p className={c("muted small")}>
            {balance > 0 ? `About ${builds(balance)} tool builds on Claude Opus 5.5. Credits never expire.` : "Credits pay for AI once your free allowance is used. They never expire."}
          </p>
          {state && balance === 0 && state.history.length > 0 && <p className={c("small warn")} role="status" data-testid="credits-low">You're out of credits.</p>}
        </section>
      </div>

      <section className={c("billing-section")} aria-labelledby="buy-title">
        <h3 id="buy-title">Buy</h3>
        <ul className={c("billing-options")}>
          {state?.purchasesOpen && state.packs.map((pack) => (
            <li key={pack.id} className={c("billing-option")}>
              <div>
                <strong>{count(pack.priceCents)} credits</strong>
                <span className={c("muted small")}>About {builds(pack.creditMicro)} tool builds</span>
              </div>
              <span className={c("billing-price")}>{money(pack.priceCents)}</span>
              <button type="button" className={c("primary")} disabled={Boolean(busy)} data-testid={`buy-${pack.id}`} onClick={() => void buy(pack.id)}>
                {busy === pack.id ? "Opening checkout…" : "Buy"}
              </button>
            </li>
          ))}
          {loaded && !state?.purchasesOpen && (
            <li className={c("billing-option muted")}>
              <div>
                <strong>Credit packs</strong>
                <span className={c("small")}>Buying credits isn't open yet.</span>
              </div>
            </li>
          )}
          <li className={c("billing-option muted")} data-testid="membership-soon">
            <div>
              <strong>Membership</strong>
              <span className={c("small")}>A monthly plan with more included. Coming later; cancel any time.</span>
            </div>
            <span className={c("billing-badge")}>Coming soon</span>
          </li>
        </ul>
        {state?.purchasesOpen && <p className={c("muted small")}>Sales tax is added at checkout where it applies. Payments are handled by Stripe; Practice Lab never sees your card.</p>}
        {error && <p className={c("error small")} role="alert">{error}</p>}
      </section>

      <section className={c("billing-section")} aria-labelledby="uses-title">
        <h3 id="uses-title">How credits are used</h3>
        <ol className={c("small")} data-testid="credits-explainer">
          <li><strong>Your own OpenRouter key comes first.</strong> With one added, AI uses it and OpenRouter bills you; credits aren't touched.</li>
          <li><strong>Then your plan's free allowance.</strong></li>
          <li><strong>Then credits</strong>, for building and changing tools, lesson notes and the planner, and the live-lesson relay when a direct call can't connect. Each request uses credits according to the model and how much work it does, and a request that fails uses none.</li>
        </ol>
      </section>

      <section className={c("billing-section")} aria-labelledby="activity-title">
        <h3 id="activity-title">Activity</h3>
        {state && state.history.length > 0 ? (
          <table className={c("billing-table")} data-testid="credits-history">
            <thead><tr><th>Date</th><th>What</th><th className={c("num")}>Credits</th></tr></thead>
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
          <p className={c("muted small")}>{loaded ? "Nothing yet. Purchases and the credits each request uses appear here." : "Loading…"}</p>
        )}
      </section>

      <section className={c("billing-section")} aria-labelledby="refund-title" data-testid="refunds">
        <h3 id="refund-title">Refunds and cancellations</h3>
        <ul className={c("billing-policy small")}>
          <li><strong>Credits:</strong> refund the credits you haven't used whenever you like. It happens straight away, with nothing to approve: the money (including the sales tax you paid on it) goes back to the card you paid with, and banks usually show it within 5–10 business days. Credits you've used, and credits Practice Lab added for you, aren't refundable.</li>
          <li><strong>Memberships</strong> (coming later): cancel any time and you won't be charged again. The month you've already paid for isn't refunded; your membership keeps working until that month ends.</li>
          <li><strong>Deleting your account</strong> refunds your unused credits automatically.</li>
        </ul>
        {typeof refund === "object" ? (
          <p className={c("billing-notice")} role="status" data-testid="refund-done">
            {refund.refundedCents > 0 && <>Refunded {money(refund.refundedCents)} to your card. Banks usually show it within 5–10 business days. </>}
            {refund.pendingMicro > 0 && <>We couldn't refund {count(credits(refund.pendingMicro))} credits automatically, so we'll refund them to your card by hand within 10 days.</>}
          </p>
        ) : balance > 0 && (
          <div className={c("billing-option")}>
            <div>
              <strong>{count(credits(balance))} unused credits</strong>
              <span className={c("muted small")}>About {money(credits(balance))}, plus the sales tax you paid on them</span>
            </div>
            <span />
            <button type="button" data-testid="refund-request" disabled={refund === "busy"} onClick={() => void confirmRefund()}>
              {refund === "busy" ? "Refunding…" : "Refund unused credits"}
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
      <h1>Plan &amp; billing</h1>
      <p className={c("muted")}>What you have, what's left, and what you can buy. Questions about a payment? <Link to="/feedback">Contact us</Link>.</p>
    </div>
  );
}

function Meter({ label, left, total }: { label: string; left: number; total: number }) {
  const share = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  return (
    <li>
      <div className={c("billing-meter-label")}>
        <span>{label}</span>
        <span className={c("muted")}>{left} of {total} left</span>
      </div>
      <div className={c("billing-meter")} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={left}>
        <span style={{ width: `${share * 100}%` }} />
      </div>
    </li>
  );
}
