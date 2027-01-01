/**
 * Structural checks on a model-written tool, for the failures a lint pattern can't see: a reply cut
 * off part-way (an unclosed <script>, a function missing its closing braces) or script whose
 * brackets don't match. Each problem is phrased for the model, which gets it back to fix.
 *
 * This is a bracket scanner, not a JavaScript parser (the Worker can't run `new Function`, and a
 * parser would add a large dependency). It understands strings, template literals (with `${}`),
 * comments and regular expression literals well enough to read every template without a false
 * alarm (see structure.test.ts), and it only reports what it is sure of.
 */

const PAIRS: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
const CLOSERS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

/** After these characters a `/` starts a regular expression rather than dividing. */
const REGEX_AFTER = new Set([
  "",
  "(",
  ",",
  "=",
  ":",
  "[",
  "!",
  "&",
  "|",
  "?",
  "{",
  "}",
  ";",
  "+",
  "-",
  "*",
  "%",
  "<",
  ">",
  "~",
  "^",
]);
const REGEX_AFTER_WORD =
  /^(?:return|typeof|case|do|else|in|of|new|delete|void|throw|instanceof|yield|await)$/;

export interface ScriptScan {
  /** Brackets still open at the end, innermost last, with the line each opened on. */
  open: { char: string; line: number }[];
  /** A closing bracket with nothing (or the wrong thing) to close. */
  stray?: { char: string; line: number };
  /** The script ended inside a string, template literal, comment or regular expression. */
  unterminated?: "string" | "template" | "comment" | "regex";
}

/** Scan one script's source for bracket balance. */
export function scanScript(source: string): ScriptScan {
  const stack: {
    char: string;
    line: number;
    template?: boolean;
    /** The brackets of an `if (…)`: what follows starts a statement. */
    condition?: boolean;
  }[] = [];
  let line = 1;
  let i = 0;
  let last = ""; // the last significant character outside strings and comments
  let word = ""; // the identifier just read, for `return /re/`
  let property = false; // that identifier came after a dot: `fade.in / 2` divides
  let gap = false; // whitespace or a comment since the last character: a new word starts
  const n = source.length;

  const readString = (quote: string): boolean => {
    i++;
    while (i < n) {
      const c = source[i]!;
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === "\n") {
        line++;
        if (quote !== "`") return false;
      }
      if (c === quote) {
        i++;
        return true;
      }
      i++;
    }
    return false;
  };

  while (i < n) {
    const c = source[i]!;
    if (c === "\n") {
      line++;
      i++;
      gap = true;
      continue;
    }
    if (c === " " || c === "\t" || c === "\r") {
      i++;
      gap = true;
      continue;
    }
    if (c === "/" && source[i + 1] === "/") {
      while (i < n && source[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2);
      if (end < 0) return { open: stack, unterminated: "comment" };
      for (let k = i; k < end; k++) if (source[k] === "\n") line++;
      i = end + 2;
      gap = true;
      continue;
    }
    if (c === '"' || c === "'") {
      if (!readString(c)) return { open: stack, unterminated: "string" };
      last = '"';
      word = "";
      continue;
    }
    if (c === "`" || (c === "}" && stack.at(-1)?.template)) {
      // A template literal, or the rest of one after a `${ … }` closes.
      if (c === "}") stack.pop();
      i++;
      let closed = false;
      while (i < n) {
        const t = source[i]!;
        if (t === "\\") {
          i += 2;
          continue;
        }
        if (t === "\n") line++;
        if (t === "`") {
          i++;
          closed = true;
          break;
        }
        if (t === "$" && source[i + 1] === "{") {
          stack.push({ char: "{", line, template: true });
          i += 2;
          break;
        }
        i++;
      }
      if (!closed && stack.at(-1)?.template !== true)
        return { open: stack, unterminated: "template" };
      if (!closed && i >= n) return { open: stack, unterminated: "template" };
      last = closed ? '"' : "{";
      word = "";
      continue;
    }
    if (
      c === "/" &&
      (REGEX_AFTER.has(last) || (!property && REGEX_AFTER_WORD.test(word)))
    ) {
      // A regular expression literal: skip to its closing slash (classes may hold a slash).
      i++;
      let inClass = false;
      let closed = false;
      while (i < n) {
        const r = source[i]!;
        if (r === "\n") break;
        if (r === "\\") {
          i += 2;
          continue;
        }
        if (r === "[") inClass = true;
        else if (r === "]") inClass = false;
        else if (r === "/" && !inClass) {
          closed = true;
          i++;
          break;
        }
        i++;
      }
      if (!closed) return { open: stack, unterminated: "regex" };
      while (i < n && /[a-z]/i.test(source[i]!)) i++;
      last = '"';
      word = "";
      continue;
    }
    let condition = false;
    if (PAIRS[c]) {
      stack.push({
        char: c,
        line,
        condition:
          c === "(" && !property && /^(?:if|while|for|with)$/.test(word),
      });
    } else if (CLOSERS[c]) {
      const top = stack.at(-1);
      if (!top || top.char !== CLOSERS[c])
        return { open: stack, stray: { char: c, line } };
      condition = Boolean(top.condition);
      stack.pop();
    }
    if (/[\w$]/.test(c)) {
      if (!gap && /[\w$]/.test(last)) word += c;
      else {
        word = c;
        property = last === "." || last === "#";
      }
    } else {
      word = "";
    }
    gap = false;
    // `i++ / 4`: ++ and -- end a value, so a slash after them divides.
    if ((c === "+" || c === "-") && source[i - 1] === c) last = '"';
    else last = condition ? ";" : c;
    i++;
  }
  return { open: stack };
}

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)(<\/script\s*>|$)/gi;

/** Problems with the tool's scripts, for the model to fix; empty when it looks whole. */
export function structureProblems(html: string): string[] {
  const problems: string[] = [];
  let index = 0;
  for (const match of html.matchAll(SCRIPT)) {
    const attributes = match[1] ?? "";
    const body = match[2] ?? "";
    const closed = Boolean(match[3]);
    if (
      /\bsrc\s*=/.test(attributes) ||
      /type\s*=\s*["']?(?!module|text\/javascript|application\/javascript)[\w/+-]+/i.test(
        attributes,
      )
    )
      continue;
    index++;
    const which = `script ${index}`;
    if (!closed) {
      problems.push(
        `The file ends inside <script> ${index}: it was cut off before </script>. Return the whole file, complete.`,
      );
      break;
    }
    const scan = scanScript(body);
    if (scan.unterminated) {
      problems.push(
        `In ${which}, a ${scan.unterminated === "regex" ? "regular expression" : scan.unterminated} is never closed, so the script can't run.`,
      );
    } else if (scan.stray) {
      problems.push(
        `In ${which}, line ${scan.stray.line} has a "${scan.stray.char}" that closes nothing (or the wrong bracket), so the script can't run.`,
      );
    } else if (scan.open.length) {
      const first = scan.open[scan.open.length - 1]!;
      problems.push(
        `In ${which}, ${scan.open.length} bracket${scan.open.length === 1 ? " is" : "s are"} never closed (the innermost "${first.char}" opens on line ${first.line}), so the script can't run. The code may have been cut off.`,
      );
    }
  }
  return problems;
}
