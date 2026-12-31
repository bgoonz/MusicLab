import { lowerTags } from "@practice-lab/protocol";

/**
 * Linear HTML scans for tool files. These replace regular expressions that CodeQL flags as
 * super-linear or as tag filters that miss `</script >` and `</script foo>`.
 */

export interface ScriptBlock {
  /** Attribute text inside the opening tag, excluding `<script` and `>`. */
  attrs: string;
  body: string;
  start: number;
  /** Index just after the closing tag. */
  end: number;
}

const MANIFEST_TYPE = "application/lab-manifest";

function isNameChar(char: string | undefined): boolean {
  return char !== undefined && /[a-z0-9]/i.test(char);
}

/** The next complete `<script>…</script>` block. An unclosed tag is skipped. */
export function nextScript(html: string, from = 0): ScriptBlock | null {
  const lower = lowerTags(html);
  let i = from;
  while (i < html.length) {
    const start = lower.indexOf("<script", i);
    if (start < 0) return null;
    if (isNameChar(html[start + 7])) {
      i = start + 7;
      continue;
    }
    const openEnd = html.indexOf(">", start + 7);
    if (openEnd < 0) return null;
    let closeFrom = openEnd + 1;
    while (closeFrom < html.length) {
      const close = lower.indexOf("</script", closeFrom);
      if (close < 0) break;
      if (!isNameChar(html[close + 8])) {
        const closeEnd = html.indexOf(">", close + 8);
        if (closeEnd >= 0) {
          return {
            attrs: html.slice(start + 7, openEnd),
            body: html.slice(openEnd + 1, close),
            start,
            end: closeEnd + 1,
          };
        }
      }
      closeFrom = close + 8;
    }
    i = start + 7;
  }
  return null;
}

export function scriptBlocks(html: string): ScriptBlock[] {
  const out: ScriptBlock[] = [];
  let from = 0;
  while (from < html.length) {
    const block = nextScript(html, from);
    if (!block) break;
    out.push(block);
    from = block.end;
  }
  return out;
}

/** The `type` attribute of a script tag, or "" when it has none. */
export function scriptType(attrs: string): string {
  const lower = lowerTags(attrs);
  let i = 0;
  while (i < attrs.length) {
    const at = lower.indexOf("type", i);
    if (at < 0) return "";
    if (isNameChar(at === 0 ? undefined : attrs[at - 1])) {
      i = at + 4;
      continue;
    }
    let j = at + 4;
    while (j < attrs.length && /\s/.test(attrs[j]!)) j++;
    if (attrs[j] !== "=") {
      i = at + 4;
      continue;
    }
    j++;
    while (j < attrs.length && /\s/.test(attrs[j]!)) j++;
    const quote = attrs[j];
    if (quote === '"' || quote === "'") {
      const end = attrs.indexOf(quote, j + 1);
      return end < 0 ? attrs.slice(j + 1) : attrs.slice(j + 1, end);
    }
    let end = j;
    while (end < attrs.length && !/[\s>'"]/.test(attrs[end]!)) end++;
    return attrs.slice(j, end);
  }
  return "";
}

/** Remove complete `<!-- … -->` comments. An unclosed comment stays. */
export function stripComments(html: string): string {
  let out = "";
  let i = 0;
  while (i < html.length) {
    const start = html.indexOf("<!--", i);
    if (start < 0) return out + html.slice(i);
    const end = html.indexOf("-->", start + 4);
    if (end < 0) return out + html.slice(start);
    out += html.slice(i, start);
    i = end + 3;
  }
  return out;
}

/**
 * The first manifest script, matching `<script type="application/lab-manifest">` with flexible
 * whitespace and either quote, through a `</script>` close. Case-insensitive, like the old scan.
 */
export function manifestSpan(
  html: string,
): { start: number; end: number; body: string } | null {
  const lower = lowerTags(html);
  let i = 0;
  while (i < html.length) {
    const start = lower.indexOf("<script", i);
    if (start < 0) return null;
    let j = start + 7;
    if (!/\s/.test(html[j] ?? "")) {
      i = start + 7;
      continue;
    }
    while (j < html.length && /\s/.test(html[j]!)) j++;
    if (lower.slice(j, j + 5) !== "type=") {
      i = start + 7;
      continue;
    }
    j += 5;
    const quote = html[j];
    if (quote !== '"' && quote !== "'") {
      i = start + 7;
      continue;
    }
    const typeEnd = html.indexOf(quote, j + 1);
    if (
      typeEnd < 0 ||
      html.slice(j + 1, typeEnd).toLowerCase() !== MANIFEST_TYPE
    ) {
      i = start + 7;
      continue;
    }
    let k = typeEnd + 1;
    while (k < html.length && /\s/.test(html[k]!)) k++;
    if (html[k] !== ">") {
      i = start + 7;
      continue;
    }
    const bodyStart = k + 1;
    const close = lower.indexOf("</script>", bodyStart);
    if (close < 0) return null;
    return {
      start,
      end: close + "</script>".length,
      body: html.slice(bodyStart, close),
    };
  }
  return null;
}

/** Manifest body for the exact template spelling, or null. */
export function exactManifestBody(source: string): string | null {
  const open = '<script type="application/lab-manifest">';
  const close = "</script>";
  const start = source.indexOf(open);
  if (start < 0) return null;
  const bodyStart = start + open.length;
  const end = source.indexOf(close, bodyStart);
  if (end < 0) return null;
  return source.slice(bodyStart, end);
}

/** Markdown fenced blocks. The info string on the opening line is ignored. */
export function fencedBlocks(text: string): { body: string; index: number }[] {
  const blocks: { body: string; index: number }[] = [];
  let i = 0;
  while (i < text.length) {
    const start = text.indexOf("```", i);
    if (start < 0) break;
    const lineEnd = text.indexOf("\n", start + 3);
    if (lineEnd < 0) break;
    const close = text.indexOf("```", lineEnd + 1);
    if (close < 0) break;
    blocks.push({ body: text.slice(lineEnd + 1, close), index: start });
    i = close + 3;
  }
  return blocks;
}
