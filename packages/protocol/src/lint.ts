/**
 * Static checks for tool code: things the sandbox would block anyway, caught before running
 * so the AI can be told exactly what to change. Shared by the generator and the template tests.
 * No lookbehinds: this is in the app's own code, which has to run on iOS 16.0 (scripts/old-safari.test.ts).
 */

// The browser's sound engine by any of its names, from the page or on its own: `window.AudioContext`.
const ENGINE = String.raw`(?:[\w$]+\s*\.\s*)?(?:webkit)?(?:Offline)?AudioContext\b`;

export const LINT_RULES = [
  {
    id: "network",
    pattern:
      /\bfetch\s*\(|XMLHttpRequest|new WebSocket|sendBeacon|EventSource\s*\(/,
    message:
      "Tools have no network access: remove fetch/XHR/WebSocket/sendBeacon and inline everything the tool needs.",
  },
  {
    id: "storage",
    pattern: /localStorage|sessionStorage|indexedDB|document\.cookie/,
    message:
      "Browser storage is unavailable: use `await lab.save(data)` and `await lab.load()` instead.",
  },
  {
    id: "dialogs",
    pattern:
      /(?:^|[^.\w]|\b(?:window|globalThis)\s*\??\.\s*)(alert|confirm|prompt)\s*\(/,
    message:
      "alert/confirm/prompt are blocked: show messages in the page instead.",
  },
  {
    id: "eval",
    pattern: /(?:^|[^.\w])eval\s*\(|new Function\s*\(/,
    message: "eval and new Function are blocked.",
  },
  {
    id: "external",
    pattern: /<script[^>]+\bsrc\s*=|<link[^>]+\bhref\s*=|@import\s|<iframe\b/i,
    message:
      "External scripts, stylesheets, imports and iframes cannot load: everything must be inline or come from `lab`.",
  },
  {
    id: "audio-context",
    // Made on the spot, `new (window.AudioContext || window.webkitAudioContext)()` too, or under a name given to it
    // first (`const Ctx = window.AudioContext; … new Ctx()`). Only asking whether there is one is fine.
    pattern: new RegExp(
      String.raw`\bnew(?:\s+|\s*\(\s*)${ENGINE}|(?:^|[^\w$])([\w$]+)\s*=\s*\(?\s*${ENGINE}(?!\s*\()[\s\S]*?\bnew\s+(?:this\s*\.\s*)?\1(?![\w$])`,
    ),
    message:
      "Don't create an AudioContext: use lab.sound and lab.clock, which share one audio engine.",
  },
] as const;

export interface LintProblem {
  rule: (typeof LINT_RULES)[number]["id"];
  message: string;
}

/**
 * The code without a tool's own function or method called alert, confirm or prompt: writing one is fine,
 * and so is calling a function of that name the tool declares. One asked of the window is the browser's all the same.
 */
function withoutOwnDialogs(code: string): string {
  let left = code;
  for (const name of ["alert", "confirm", "prompt"]) {
    const declared = new RegExp(
      `\\b(?:function\\s*\\*?\\s*|(?:const|let|var)\\s+)${name}\\b`,
    ).test(left);
    left = left.replace(
      declared
        ? new RegExp(
            `(\\b(?:window|globalThis)\\s*\\??\\.\\s*)?\\b${name}\\s*\\(`,
            "g",
          )
        : new RegExp(`\\b${name}\\s*\\([^()]*\\)\\s*\\{`, "g"),
      (call, browsers?: unknown) =>
        declared && typeof browsers === "string" ? call : " (",
    );
  }
  return left;
}

/**
 * `code` is what the tool runs, without comments and the text in strings, so a word people read
 * ("Red alert (loud)") isn't taken for a call; without it, the whole file is read. Outside files are looked
 * for in the whole file either way.
 */
export function lintToolHtml(html: string, code = html): LintProblem[] {
  const textFor = (id: LintProblem["rule"]) =>
    id === "external"
      ? html
      : id === "dialogs"
        ? withoutOwnDialogs(code)
        : code;
  return LINT_RULES.filter((rule) => rule.pattern.test(textFor(rule.id))).map(
    (rule) => ({
      rule: rule.id,
      message: rule.message,
    }),
  );
}
