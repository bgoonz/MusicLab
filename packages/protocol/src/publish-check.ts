import { lintToolHtml } from "./lint";
import type { Tool } from "./manifest";

/**
 * Checks a tool must pass before it goes into the public community, on top of the lint rules
 * the generator already applies. Published tools are the first time a stranger's code runs on
 * other people's screens, and a sandboxed tool can still navigate its own frame (see
 * docs/sandbox-security.md, "Known gaps"). The dangerous combination is a tool that asks for
 * something private and then sends it away in a page address, so published tools may neither ask
 * for credentials or contact details nor change their page's address.
 *
 * Static checks can be dodged by a determined author; they stop the obvious cases, and
 * firestore.rules repeats the most important ones so a direct write can't skip them.
 */
export const PUBLISH_RULES = [
  {
    id: "credentials",
    pattern: /\btype\s*=\s*["']?(?:password|email|tel)\b|["']type["']\s*,\s*["'](?:password|email|tel)["']|\bautocomplete\s*=\s*["']?(?:current-password|new-password|username|email|tel|one-time-code|cc-)/i,
    message: "Published tools can't ask for passwords, email addresses, phone numbers, codes or payment details.",
  },
] as const;

export interface PublishProblem {
  rule: string;
  message: string;
}

export function checkPublishable(tool: Pick<Tool, "html">): PublishProblem[] {
  const lint = lintToolHtml(tool.html).map((problem) => ({ rule: problem.rule as string, message: problem.message }));
  const extra = PUBLISH_RULES.filter((rule) => rule.pattern.test(tool.html)).map((rule) => ({ rule: rule.id as string, message: rule.message }));
  return [...lint, ...extra];
}
