import type { Tool } from "@practice-lab/protocol";
import { appCheckHeaders } from "./app-check";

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
  const links = [
    ...html.matchAll(/\b(?:href|src)\s*=\s*["'](https?:[^"']+)["']/gi),
  ].map((m) => m[1]!);
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  return [text.slice(0, 7000), ...new Set(links)].join("\n").slice(0, 8000);
}

export async function checkBeforePublish(
  api: string,
  idToken: string | null,
  tool: Tool,
  title: string,
): Promise<CheckResult> {
  if (!api || !idToken) return { verdict: "unchecked", reason: "" };
  try {
    const response = await fetch(`${api}/free/moderate`, {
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
