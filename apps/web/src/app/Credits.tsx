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

/**
 * AI credits (phase 19): the balance, what packs cost, and the ledger. Credits pay for hosted AI
 * after the free allowance; bring-your-own-key stays free. Hidden when billing isn't set up.
 */
export function CreditsPanel() {
  const { auth, user } = useServices();
  const [state, setState] = useState<CreditsState | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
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
      <p className={c("muted small")}>
        Credits pay for hosted AI after your free allowance, on the model you choose. You're charged what the model actually
        cost; requests that fail cost nothing. Your own OpenRouter key always stays free to use.
      </p>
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
