/**
 * Static checks for tool code: things the sandbox would block anyway, caught before running
 * so the AI can be told exactly what to change. Shared by the generator and the template tests.
 */
export const LINT_RULES = [
  { id: "network", pattern: /\bfetch\s*\(|XMLHttpRequest|new WebSocket|sendBeacon|EventSource\s*\(/, message: "Tools have no network access: remove fetch/XHR/WebSocket/sendBeacon and inline everything the tool needs." },
  { id: "storage", pattern: /localStorage|sessionStorage|indexedDB|document\.cookie/, message: "Browser storage is unavailable: use `await lab.save(data)` and `await lab.load()` instead." },
  { id: "dialogs", pattern: /(?<![.\w])(alert|confirm|prompt)\s*\(/, message: "alert/confirm/prompt are blocked: show messages in the page instead." },
  { id: "eval", pattern: /(?<![.\w])eval\s*\(|new Function\s*\(/, message: "eval and new Function are blocked." },
  { id: "external", pattern: /<script[^>]+\bsrc\s*=|<link[^>]+\bhref\s*=|@import\s|<iframe\b/i, message: "External scripts, stylesheets, imports and iframes cannot load: everything must be inline or come from `lab`." },
  { id: "navigation", pattern: /(?<![\w$])(?:window\.|document\.|self\.|top\.|parent\.)?location\s*(?:\.\s*(?:href|assign|replace|search|pathname|host|hostname|protocol|port)\s*(?:=(?!=)|\()|=(?!=))|http-equiv\s*=\s*["']?refresh|<base\b/i, message: "Tools can't change their page's address or load another page: keep everything on one page and switch views by showing and hiding elements." },
  { id: "audio-context", pattern: /new\s+(AudioContext|webkitAudioContext|OfflineAudioContext)\b/, message: "Don't create an AudioContext: use lab.sound and lab.clock, which share one audio engine." },
] as const;

export interface LintProblem {
  rule: (typeof LINT_RULES)[number]["id"];
  message: string;
}

export function lintToolHtml(html: string): LintProblem[] {
  return LINT_RULES.filter((rule) => rule.pattern.test(html)).map((rule) => ({ rule: rule.id, message: rule.message }));
}
