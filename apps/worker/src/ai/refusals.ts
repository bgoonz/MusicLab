import { OpenRouterError } from "@practice-lab/generator";

/**
 * Why OpenRouter refused a request (8 December 2026: the account balance ran out and every paid
 * request showed "Paid AI reached a limit"; a moderation refusal would have shown the same).
 *
 * - `spending_limit`: a 402 (the account or key is out of credit) or a 403 that isn't moderation
 *   (the key's own limit). Paid runs answer `paid_limit`.
 * - `content_refused`: a 403 from the provider's content check ("your input was flagged"). Nothing
 *   was charged, and it's not ours to refund or reward: the app says so (`content_refused`).
 */
export type UpstreamRefusal = "spending_limit" | "content_refused";

/** The HTTP status, or a numeric code OpenRouter sent mid-stream. */
function statusOf(error: OpenRouterError): number | undefined {
  if (error.status !== undefined) return error.status;
  const code = error.upstream?.code;
  const n =
    typeof code === "number"
      ? code
      : typeof code === "string" && /^\d{3}$/.test(code)
        ? Number(code)
        : undefined;
  return n === 402 || n === 403 ? n : undefined;
}

const MODERATION = /flagged|moderat|content (policy|filter)|violat/i;

export function classifyRefusal(error: unknown): UpstreamRefusal | null {
  if (!(error instanceof OpenRouterError)) return null;
  const status = statusOf(error);
  if (status === 402) return "spending_limit";
  if (status !== 403) return null;
  const said = `${error.upstream?.message ?? ""} ${error.upstream?.code ?? ""}`;
  if (error.upstream?.reasons?.length || MODERATION.test(said))
    return "content_refused";
  return "spending_limit";
}

/** Shown to the person whose request the provider's content check refused (free or paid). */
export const CONTENT_REFUSED =
  "The AI provider's content check refused this request, so it wasn't run. No credits were used. Try rewording it.";

/**
 * One short line saying why a request failed upstream, for `wrangler tail` and D1: status, code,
 * OpenRouter's message and moderation reasons. Never the prompt or any user data.
 */
export function upstreamReason(error: unknown): string {
  if (error instanceof OpenRouterError) {
    const parts = [
      error.status !== undefined ? `status ${error.status}` : "no status",
      error.upstream?.code !== undefined ? `code ${error.upstream.code}` : "",
      error.upstream?.reasons?.length
        ? `reasons ${error.upstream.reasons.join(",")}`
        : "",
      error.upstream?.provider ? `provider ${error.upstream.provider}` : "",
      error.upstream?.message ?? error.message,
    ].filter(Boolean);
    const refusal = classifyRefusal(error);
    return `${refusal ? `${refusal}: ` : ""}${parts.join("; ")}`.slice(0, 300);
  }
  return `${error instanceof Error ? error.name : "error"}: ${error instanceof Error ? error.message : String(error)}`.slice(
    0,
    300,
  );
}
