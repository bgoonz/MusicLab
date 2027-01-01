import { workerFetch } from "../worker-request";

export interface HistoryEntry {
  id: string;
  kind: string;
  amountMicro: number;
  balanceAfterMicro?: number;
  ref?: string | null;
  note: string | null;
  createdAt: number;
}

export interface CreditsState {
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

/** The balance, packs and history of whoever `idToken` belongs to. */
export async function readCreditsState(
  idToken: string,
  signal?: AbortSignal,
): Promise<CreditsState> {
  const response = await workerFetch("/free/credits", {
    idToken,
    appCheck: false,
    signal,
  });
  if (!response.ok)
    throw Object.assign(new Error(`HTTP ${response.status}`), {
      code: response.status === 429 ? "resource-exhausted" : "",
    });
  return (await response.json()) as CreditsState;
}

/** Whether a refund was made since `before` was read (its answer can be lost on the way). No, when that isn't known. */
export function refundedSince(
  before: CreditsState | null,
  now: CreditsState,
): boolean {
  if (!before) return false;
  const known = new Set(before.history.map((entry) => entry.id));
  return now.history.some(
    (entry) =>
      entry.kind === "refund" && entry.amountMicro < 0 && !known.has(entry.id),
  );
}
