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
