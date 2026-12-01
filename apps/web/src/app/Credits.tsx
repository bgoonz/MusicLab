import { appCheckHeaders } from "../services/app-check";
import { useEffect, useState } from "react";
import { FREE_API } from "../services/generation";
import { useServices } from "./services";
import { classes } from "./classes";

const c = classes();

interface CreditsState {
  enabled: boolean;
  purchasesOpen: boolean;
  packs: { id: string; priceCents: number; creditMicro: number }[];
  availableMicro: number;
  history: { id: string; kind: string; amountMicro: number; note: string | null; createdAt: number }[];
}

/** Benchmarked cost of one tool on Claude Opus 5.5 at medium effort (model-guide.ts). */
const OPUS_BUILD_MICRO = 170_000;
const dollars = (micro: number) => `$${(micro / 1_000_000).toFixed(2)}`;
const builds = (micro: number) => Math.floor(micro / OPUS_BUILD_MICRO);

/** Set aside all unused credit to be refunded (decision 13). The amount, or null when there was none. */
export async function requestCreditRefund(idToken: string | null, reason: "requested" | "account_deleted", note = ""): Promise<number | null> {
  if (!FREE_API || !idToken) return null;
  const response = await fetch(`${FREE_API}/free/credits/refund`, {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json", ...(await appCheckHeaders()) },
    body: JSON.stringify({ reason, note }),
  });
  if (!response.ok) return null;
  return ((await response.json()) as { amountMicro?: number }).amountMicro ?? null;
}

/**
 * AI credits (phase 19): the balance, what packs cost, and the ledger. Credits pay for hosted AI
 * after the free allowance; bring-your-own-key stays free. Hidden when billing isn't set up.
 */
export function CreditsPanel() {
  const { auth, user } = useServices();
  const [state, setState] = useState<CreditsState | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [refund, setRefund] = useState<"idle" | "confirm" | "busy" | number>("idle");
  const returned = new URLSearchParams(location.search).get("credits");

  useEffect(() => {
    if (!FREE_API || user.isGuest) return;
    let live = true;
    void auth.idToken().then(async (token) => {
      if (!token) return;
      const response = await fetch(`${FREE_API}/free/credits`, { headers: { Authorization: `Bearer ${token}` } });
      if (live && response.ok) setState((await response.json()) as CreditsState);
    }).catch(() => {});
    return () => { live = false; };
  }, [auth, user]);

  if (!state?.enabled || (!state.purchasesOpen && state.availableMicro === 0 && state.history.length === 0)) return null;

  async function askRefund() {
    setRefund("busy");
    const amount = await requestCreditRefund(await auth.idToken().catch(() => null), "requested").catch(() => null);
    if (amount === null) {
      setRefund("idle");
      setError("Couldn't request the refund. Try again, or use the contact form on the About page.");
      return;
    }
    setRefund(amount);
    setState((current) => (current ? { ...current, availableMicro: 0 } : current));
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

  return (
    <div data-testid="credits">
      <h3>AI credits</h3>
      {returned === "bought" && <p className={c("small")} role="status">Thanks! Your credits appear here as soon as the payment is confirmed (usually a few seconds; reload if not).</p>}
      <p>
        <strong>{dollars(state.availableMicro)}</strong> of AI usage left
        <span className={c("muted small")}> · about {builds(state.availableMicro)} tool builds on Claude Opus 5.5</span>
      </p>
      {state.availableMicro < 2 * OPUS_BUILD_MICRO && (state.history.length > 0 || state.availableMicro > 0) && (
        <p className={c("small warn")} role="status" data-testid="credits-low">
          {state.availableMicro === 0 ? "You're out of credits." : "Credits are running low (fewer than 2 builds on Opus)."}{" "}
          {state.purchasesOpen ? "Buy a pack below, use a cheaper model, or add your own OpenRouter key." : "Use a cheaper model or add your own OpenRouter key."}
        </p>
      )}
      <div className={c("small")} data-testid="credits-explainer">
        <strong>How paying for AI works</strong>
        <ol>
          <li><strong>Your own OpenRouter key comes first.</strong> If you've added one, every AI request uses it and OpenRouter bills you directly. Your free allowance and credits aren't touched.</li>
          <li><strong>Then your free allowance</strong>, on the models Practice Lab offers.</li>
          <li><strong>Then credits</strong>, on the model you choose. You're charged exactly what the model cost, shown in the history below; a request that fails costs nothing.</li>
        </ol>
        <p className={c("muted")}>
          Packs cost what the AI costs plus 40%, which pays for card fees and running the site. Credits never expire. Ask for a refund of unused
          credit any time, and it's refunded automatically if you delete your account. Sales tax is added at checkout where it applies.
        </p>
      </div>
      {state.purchasesOpen && (
        <div className={c("row")}>
          {state.packs.map((pack) => (
            <button key={pack.id} type="button" disabled={Boolean(busy)} data-testid={`buy-${pack.id}`} onClick={() => void buy(pack.id)}>
              {busy === pack.id ? "Opening checkout…" : `${dollars(pack.priceCents * 10_000)} for ${dollars(pack.creditMicro)} of AI (~${builds(pack.creditMicro)} builds)`}
            </button>
          ))}
        </div>
      )}
      {state.purchasesOpen && <p className={c("muted small")}>The difference between the price and the AI usage covers card fees, the AI provider's fee and running Practice Lab. Payments go through Stripe.</p>}
      {error && <p className={c("error small")} role="alert">{error}</p>}
      {state.availableMicro > 0 && (
        <p className={c("small")}>
          {refund === "idle" && <button type="button" className={c("link")} data-testid="refund-request" onClick={() => setRefund("confirm")}>Request a refund of unused credit</button>}
          {refund === "confirm" && (
            <>
              Refund {dollars(state.availableMicro)} of unused credit? It's removed from your balance now and refunded to the card you paid with within 10 days.{" "}
              <button type="button" data-testid="refund-confirm" onClick={() => void askRefund()}>Yes, refund it</button>{" "}
              <button type="button" className={c("link")} onClick={() => setRefund("idle")}>Cancel</button>
            </>
          )}
          {refund === "busy" && "Sending…"}
        </p>
      )}
      {typeof refund === "number" && <p className={c("small")} role="status">Refund requested for {dollars(refund)}. It goes back to your card within 10 days.</p>}
      {state.history.length > 0 && (
        <details>
          <summary className={c("small")}>History</summary>
          <ul className={c("small")}>
            {state.history.map((entry) => (
              <li key={entry.id}>
                {new Date(entry.createdAt).toLocaleDateString()} · {entry.kind} · {entry.amountMicro > 0 ? "+" : "−"}{dollars(Math.abs(entry.amountMicro))}
                {entry.note ? ` · ${entry.note}` : ""}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
