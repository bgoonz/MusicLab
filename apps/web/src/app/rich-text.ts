/**
 * Page text kept out of JSX (in a feature's `messages.ts`) and turned into elements by `RichText.tsx`.
 *
 * A block is a paragraph (a plain string), a `## heading`, or a list. Inside any string:
 * `**bold**`, `*emphasis*`, `` `code` `` and `[label](/path)`. Links that start with `/` stay inside
 * the app; anything else opens as an ordinary link.
 */
export type Block = string | { h2: string } | { ul: readonly string[] } | { ol: readonly string[] };

export type Inline =
  | { kind: "text"; text: string }
  | { kind: "strong" | "em"; children: Inline[] }
  | { kind: "code"; text: string }
  | { kind: "link"; href: string; children: Inline[] };

const TOKEN = /\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;

/**
 * Where a page-text link may open. `javascript:` and other schemes are dropped by the renderer.
 * In-app paths stay inside the app; http(s) opens as a normal link.
 */
export function openableHref(href: string): "app" | "web" | null {
  if (href.startsWith("/") && !href.startsWith("//") && !href.includes("\\")) return "app";
  try {
    const url = new URL(href);
    if (url.protocol === "https:" || url.protocol === "http:") return "web";
  } catch {
    return null;
  }
  return null;
}

/** Splits one string of page text into plain text, bold, emphasis, code and links. */
export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const match of source.matchAll(TOKEN)) {
    const start = match.index ?? 0;
    if (start > last) out.push({ kind: "text", text: source.slice(last, start) });
    const [, strong, em, code, label, href] = match;
    if (strong !== undefined) out.push({ kind: "strong", children: parseInline(strong) });
    else if (em !== undefined) out.push({ kind: "em", children: parseInline(em) });
    else if (code !== undefined) out.push({ kind: "code", text: code });
    else out.push({ kind: "link", href: href!, children: parseInline(label!) });
    last = start + match[0].length;
  }
  if (last < source.length) out.push({ kind: "text", text: source.slice(last) });
  return out;
}

