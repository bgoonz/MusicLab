import { apiFetch, lowerTags } from "@practice-lab/protocol";
import type { Tool } from "@practice-lab/protocol";
import { appCheckHeaders } from "../sign-in/app-check";

/**
 * The publish-time check (decision 7): before a tool goes into the community, the Worker has a
 * low-cost model read its title, description and visible text. "block" stops the publish with a
 * reason; "flag" publishes and files a report for the admins; "ok" or "unchecked" (no budget, the
 * Worker unreachable) just publishes. Musicians with No AI on skip it.
 */
export type CheckVerdict = "ok" | "flag" | "block" | "unchecked";

export interface CheckResult {
  verdict: CheckVerdict;
  reason: string;
}

/** The words a person would see in a tool, plus its outside links: what the check reads. */
export function toolText(html: string): string {
  const links = httpsLinks(html);
  const text = decodeEntities(
    stripTags(
      stripComments(stripElement(stripElement(html, "script"), "style")),
    ),
  )
    .replace(/\s+/g, " ")
    .trim();
  return [text.slice(0, 7000), ...new Set(links)].join("\n").slice(0, 8000);
}

/** `https` links in href or src attributes. */
function httpsLinks(html: string): string[] {
  const links: string[] = [];
  const lower = lowerTags(html);
  for (const name of ["href", "src"]) {
    let i = 0;
    while (i < html.length) {
      const at = lower.indexOf(name, i);
      if (at < 0) break;
      const before = at === 0 ? " " : html[at - 1]!;
      if (/[a-z0-9]/i.test(before)) {
        i = at + name.length;
        continue;
      }
      let j = at + name.length;
      while (j < html.length && /\s/.test(html[j]!)) j++;
      if (html[j] !== "=") {
        i = at + name.length;
        continue;
      }
      j++;
      while (j < html.length && /\s/.test(html[j]!)) j++;
      const quote = html[j];
      if (quote !== '"' && quote !== "'") {
        i = j;
        continue;
      }
      const end = html.indexOf(quote, j + 1);
      if (end < 0) break;
      const value = html.slice(j + 1, end);
      if (value.startsWith("http://") || value.startsWith("https://"))
        links.push(value);
      i = end + 1;
    }
  }
  return links;
}

/** Drop one kind of element, including a close tag like `</script >` or `</SCRIPT>`. */
function stripElement(html: string, name: string): string {
  const lower = lowerTags(html);
  const open = `<${name}`;
  const close = `</${name}`;
  let out = "";
  let i = 0;
  while (i < html.length) {
    const start = lower.indexOf(open, i);
    if (start < 0) return out + html.slice(i);
    if (/[a-z0-9]/i.test(lower[start + open.length] ?? "")) {
      out += html.slice(i, start + open.length);
      i = start + open.length;
      continue;
    }
    const gt = lower.indexOf(">", start);
    if (gt < 0) return out + html.slice(i);
    let closeFrom = gt + 1;
    let end = -1;
    while (closeFrom < html.length) {
      const endTag = lower.indexOf(close, closeFrom);
      if (endTag < 0) break;
      if (/[a-z0-9]/i.test(lower[endTag + close.length] ?? "")) {
        closeFrom = endTag + close.length;
        continue;
      }
      const endGt = lower.indexOf(">", endTag + close.length);
      if (endGt < 0) break;
      end = endGt + 1;
      break;
    }
    if (end < 0) return out + html.slice(i);
    out += html.slice(i, start) + " ";
    i = end;
  }
  return out;
}

function stripComments(html: string): string {
  let out = "";
  let i = 0;
  while (i < html.length) {
    const start = html.indexOf("<!--", i);
    if (start < 0) return out + html.slice(i);
    const end = html.indexOf("-->", start + 4);
    if (end < 0) return out + html.slice(start);
    out += html.slice(i, start) + " ";
    i = end + 3;
  }
  return out;
}

function stripTags(html: string): string {
  let out = "";
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt < 0) return out + html.slice(i);
    const gt = html.indexOf(">", lt + 1);
    if (gt < 0) return out + html.slice(lt);
    out += html.slice(i, lt) + " ";
    i = gt + 1;
  }
  return out;
}

/** One pass, so `&amp;lt;` stays `&lt;` instead of becoming `<`. */
function decodeEntities(text: string): string {
  return text.replace(/&(?:nbsp|amp|lt|gt);/g, (entity) => {
    if (entity === "&nbsp;") return " ";
    if (entity === "&amp;") return "&";
    if (entity === "&lt;") return "<";
    return ">";
  });
}

export async function checkBeforePublish(
  api: string,
  idToken: string | null,
  tool: Tool,
  title: string,
): Promise<CheckResult> {
  if (!api || !idToken) return { verdict: "unchecked", reason: "" };
  try {
    const response = await apiFetch("never", `${api}/free/moderate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
        ...(await appCheckHeaders()),
      },
      body: JSON.stringify({
        title,
        description: tool.manifest.description ?? "",
        text: toolText(tool.html),
      }),
    });
    if (!response.ok) return { verdict: "unchecked", reason: "" };
    const json = (await response.json()) as Partial<CheckResult>;
    const verdict =
      json.verdict === "ok" ||
      json.verdict === "flag" ||
      json.verdict === "block"
        ? json.verdict
        : "unchecked";
    return {
      verdict,
      reason: typeof json.reason === "string" ? json.reason : "",
    };
  } catch {
    return { verdict: "unchecked", reason: "" };
  }
}
