/**
 * The admin chat's knowledge: a compact bundle of the repo's own docs (architecture, integrations,
 * where things stand), sent as the system prompt. It's built from files bundled into the Worker at
 * build time (admin-docs.ts), so it is refreshed every time the Worker is built and deployed.
 *
 * Only docs go in, never `.env` files or secrets, and every part passes through `scrubSecrets` on
 * the way, so a key or an email address pasted into a doc by mistake doesn't reach the model.
 */

export interface ContextDoc {
  /** The repo path, shown to the model so it can cite where things are. */
  path: string;
  text: string;
  /**
   * full: the whole file. outline: only its headings (for long references). sections: only the
   * `## ` sections named in `sections`.
   */
  mode?: "full" | "outline" | "sections";
  sections?: readonly string[];
}

export interface AdminContext {
  text: string;
  chars: number;
  /** About how many tokens the bundle is (4 characters a token). */
  approxTokens: number;
  /** The docs included, in order, and those left out to stay within the budget. */
  included: string[];
  skipped: string[];
}

/**
 * About 90k tokens: enough for every doc in `adminDocs` to fit with room to grow, and still cheap
 * because the bundle is sent as one cached prefix (a cache read costs a fraction of the input).
 * Raised from 240k on 4 December 2026, when the architecture docs gained the authentication and
 * integrated-services chapters and `apps/web/src/admin/system/services.ts` started falling off the end.
 * Raised from 320k on 8 December 2026, when the session handoff's current sections (now HANDOFF.md) and the
 * architecture docs grew and `apps/worker/wrangler.toml` fell off the end.
 * If the docs grow much further, outline the long ones rather than raising this again.
 */
export const ADMIN_CONTEXT_BUDGET_CHARS = 360_000;

const REDACTED = "[redacted]";

/** Patterns that look like secrets or personal data. */
const SECRET_PATTERNS: RegExp[] = [
  // Email addresses.
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  // OpenRouter, OpenAI and Anthropic style keys.
  /\bsk-(?:or-v1-|ant-|proj-)?[A-Za-z0-9_-]{16,}/g,
  // Stripe secret, restricted and publishable keys, and webhook secrets.
  /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{8,}/g,
  /\bwhsec_[A-Za-z0-9]{8,}/g,
  // GitHub tokens.
  /\b(?:ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{16,}/g,
  // Google API keys.
  /\bAIza[0-9A-Za-z_-]{30,}/g,
  // Bearer tokens and JWTs.
  /\bBearer\s+[A-Za-z0-9._~+/-]{20,}=*/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
  // Private key blocks.
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
];

/** `NAME = "value"` / `NAME=value` lines whose name says it's a secret. */
const SECRET_ASSIGNMENT =
  /^(\s*[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|API_KEY|PRIVATE_KEY|MANAGEMENT_KEY|PAID_KEY)[A-Z0-9_]*\s*[=:]\s*)(["']?)[^\s"'#]{6,}\2/gm;

export function scrubSecrets(text: string): string {
  let out = text.replace(
    SECRET_ASSIGNMENT,
    (_match, name: string) => `${name}${REDACTED}`,
  );
  for (const pattern of SECRET_PATTERNS) out = out.replace(pattern, REDACTED);
  return out;
}

/** Only the headings of a markdown file, as an indented outline. */
export function markdownOutline(text: string): string {
  return text
    .split("\n")
    .filter((line) => /^#{1,4} /.test(line))
    .map((line) => {
      const depth = /^#+/.exec(line)![0].length;
      return `${"  ".repeat(depth - 1)}- ${line.replace(/^#+\s*/, "")}`;
    })
    .join("\n");
}

/** The `## ` sections of a markdown file whose titles are in `titles`, in file order. */
export function markdownSections(
  text: string,
  titles: readonly string[],
): string {
  const wanted = new Set(titles.map((t) => t.toLowerCase()));
  const parts = text.split(/^(?=## )/m);
  return parts
    .filter(
      (part) =>
        part.startsWith("## ") &&
        wanted.has(part.split("\n", 1)[0]!.slice(3).trim().toLowerCase()),
    )
    .map((part) => part.trimEnd())
    .join("\n\n");
}

function render(doc: ContextDoc): string {
  const body =
    doc.mode === "outline"
      ? markdownOutline(doc.text)
      : doc.mode === "sections"
        ? markdownSections(doc.text, doc.sections ?? [])
        : doc.text;
  const note =
    doc.mode === "outline"
      ? "headings only"
      : doc.mode === "sections"
        ? `only these sections: ${(doc.sections ?? []).join(", ")}`
        : "";
  return `<doc path="${doc.path}"${note ? ` note="${note}"` : ""}>\n${scrubSecrets(body).trim()}\n</doc>`;
}

/**
 * Put the docs together in the order given (most important first). A doc that would take the
 * bundle past `budgetChars` is left out, and the ones after it are still tried.
 */
export function buildAdminContext(
  docs: readonly ContextDoc[],
  budgetChars = ADMIN_CONTEXT_BUDGET_CHARS,
): AdminContext {
  const included: string[] = [];
  const skipped: string[] = [];
  const parts: string[] = [];
  let chars = 0;
  for (const doc of docs) {
    const part = render(doc);
    if (chars + part.length + 2 > budgetChars) {
      skipped.push(doc.path);
      continue;
    }
    parts.push(part);
    included.push(doc.path);
    chars += part.length + 2;
  }
  const text = parts.join("\n\n");
  return {
    text,
    chars: text.length,
    approxTokens: Math.ceil(text.length / 4),
    included,
    skipped,
  };
}
