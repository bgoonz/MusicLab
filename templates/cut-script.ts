import { readFileSync } from "node:fs";

/**
 * A piece of a template's script, for tests that run it with stand-ins for the page: from `head` to the
 * bracket that closes a function's body, or to the semicolon that ends anything else. `after` skips to a
 * later part of the file first (one mode of a merged tool).
 */
export function cutScript(file: string, head: string, after = ""): string {
  const source = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
  const from = source.indexOf(after);
  const start = from < 0 ? -1 : source.indexOf(head, from);
  if (start < 0) throw new Error(`${head} not found in ${file}`);
  const isFunction = /^(async )?function /.test(head);
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const char = source[i]!;
    if ("([{".includes(char)) depth++;
    else if (")]}".includes(char)) {
      depth--;
      if (depth === 0 && isFunction && char === "}")
        return source.slice(start, i + 1);
    } else if (char === ";" && depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`${head} doesn't end in ${file}`);
}

/** Anything at all: a page's element, a list, a function. Calls, reads and awaits work and mean nothing. */
export function standIn(over: Record<string, unknown> = {}): any {
  const own: Record<PropertyKey, unknown> = { ...over };
  return new Proxy(function () {}, {
    get(_, key) {
      if (key in own) return own[key];
      if (key === "then") return undefined;
      if (key === Symbol.toPrimitive) return () => 0;
      if (key === Symbol.iterator) return function* () {};
      return (own[key] = standIn());
    },
    set(_, key, value) {
      own[key] = value;
      return true;
    },
    apply: () => standIn(),
    construct: () => standIn(),
  });
}

/**
 * Runs cut-out script with `scope` for its variables, reading and writing them there. A name not in
 * `scope` (nor a JavaScript one) is a stand-in, so a test gives only what it is about.
 */
export function runScript(code: string, scope: Record<string, any>): any {
  const names = new Proxy(scope, {
    has: (own, key) => key in own || !(key in globalThis),
    get(own, key: string) {
      if ((key as unknown) === Symbol.unscopables) return undefined;
      return key in own ? own[key] : (own[key] = standIn());
    },
  });
  return new Function("scope", `with (scope) { ${code} }`)(names);
}
