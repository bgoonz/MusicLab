import { parseSync } from "@babel/core";
import { sharedMessages } from "./shared";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Finds the text to translate in the app's code, for the catalog check (catalogs.test.ts) and
 * scripts/i18n.ts. Node only (it reads files and parses them with Babel); the app never imports it.
 *
 * It reads every call of `t`, `tn` and `msg` imported from the i18n module. Their English must be a
 * plain string (or `cond ? "a" : "b"`); `t(label)` with a variable is allowed, for text marked with
 * `msg` where it was written.
 */

export type Message = {
  /** The English as written; a counted message's plural form. */
  key: string;
  /** A counted message's English singular form. */
  one?: string;
  /** Where it is used, as "path:line" from the app's src folder. */
  places: string[];
};

type Node = { type: string; loc?: { start: { line: number } } } & Record<
  string,
  unknown
>;

const I18N_MODULE = /(^|\/)i18n(\/index(\.ts)?)?$/;
const CALLS = new Set(["t", "tn", "msg"]);

function isNode(value: unknown): value is Node {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as Node).type === "string"
  );
}

function walk(node: Node, visit: (node: Node) => void) {
  visit(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === "loc" || key.endsWith("Comments")) continue;
    if (Array.isArray(value)) {
      for (const item of value) if (isNode(item)) walk(item, visit);
    } else if (isNode(value)) walk(value, visit);
  }
}

/** The plain strings an argument can be: a literal, or each branch of `?:` and `||`/`??`. */
function strings(node: Node | undefined): string[] | null {
  if (!node) return null;
  if (node.type === "StringLiteral") return [node.value as string];
  if (node.type === "TemplateLiteral") {
    const quasis = node.quasis as { value: { cooked: string } }[];
    return (node.expressions as unknown[]).length === 0
      ? [quasis[0]!.value.cooked]
      : null;
  }
  if (node.type === "ConditionalExpression") {
    const a = strings(node.consequent as Node);
    const b = strings(node.alternate as Node);
    return a && b ? [...a, ...b] : null;
  }
  if (node.type === "TSAsExpression" || node.type === "TSSatisfiesExpression")
    return strings(node.expression as Node);
  return null;
}

/** The messages in one file's code. */
export function extractMessages(
  code: string,
  file: string,
): {
  found: { key: string; one?: string; line: number }[];
  problems: string[];
} {
  const ast = parseSync(code, {
    filename: file,
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: ["typescript", "jsx"], sourceType: "module" },
  }) as unknown as { program: { body: Node[] } };
  const names = new Map<string, string>();
  for (const node of ast.program.body) {
    if (node.type !== "ImportDeclaration") continue;
    if (!I18N_MODULE.test((node.source as { value: string }).value)) continue;
    for (const spec of node.specifiers as Node[]) {
      if (spec.type !== "ImportSpecifier") continue;
      const imported = spec.imported as Node;
      const name =
        imported.type === "Identifier"
          ? (imported.name as string)
          : (imported.value as string);
      if (CALLS.has(name)) names.set((spec.local as Node).name as string, name);
    }
  }
  const found: { key: string; one?: string; line: number }[] = [];
  const problems: string[] = [];
  if (!names.size) return { found, problems };
  walk(ast as unknown as Node, (node) => {
    if (node.type !== "CallExpression") return;
    const callee = node.callee as Node;
    if (callee.type !== "Identifier") return;
    const call = names.get(callee.name as string);
    if (!call) return;
    const args = node.arguments as Node[];
    const line = node.loc?.start.line ?? 0;
    const where = `${file}:${line}`;
    if (call === "tn") {
      const one = strings(args[1]);
      const other = strings(args[2]);
      if (one?.length !== 1 || other?.length !== 1) {
        problems.push(
          `${where}: tn() needs its two English forms as plain strings`,
        );
        return;
      }
      found.push({ key: other[0]!, one: one[0]!, line });
      return;
    }
    const text = strings(args[0]);
    if (text) {
      for (const key of text) found.push({ key, line });
      return;
    }
    // t(label) shows text marked with msg() elsewhere; msg() itself must hold the text.
    if (call === "msg")
      problems.push(`${where}: msg() needs its English as a plain string`);
    else if (args[0]?.type === "TemplateLiteral")
      problems.push(
        `${where}: t() with \${…} can't be translated; write {name} and pass the value`,
      );
  });
  return { found, problems };
}

/** The app's code files that can hold text: not tests, not the catalogs. */
export function sourceFiles(srcDir: string): string[] {
  return (readdirSync(srcDir, { recursive: true }) as string[])
    .filter(
      (file) =>
        /\.(ts|tsx)$/.test(file) &&
        !/\.(test|spec)\.tsx?$/.test(file) &&
        !file.includes("i18n/locales/") &&
        !file.endsWith(".d.ts"),
    )
    .sort();
}

/** Every message in the app, in the order the files and their lines come, with any problems. */
export function collectMessages(srcDir: string): {
  messages: Map<string, Message>;
  problems: string[];
} {
  const messages = new Map<string, Message>();
  const problems: string[] = [];
  for (const file of sourceFiles(srcDir)) {
    const name = relative(srcDir, join(srcDir, file));
    const code = readFileSync(join(srcDir, file), "utf8");
    if (!/\b(t|tn|msg)\b/.test(code)) continue;
    const result = extractMessages(code, name);
    problems.push(...result.problems);
    for (const { key, one, line } of result.found) {
      const place = `${name}:${line}`;
      const known = messages.get(key);
      if (!known) {
        messages.set(key, {
          key,
          ...(one !== undefined ? { one } : {}),
          places: [place],
        });
        continue;
      }
      known.places.push(place);
      if ((known.one === undefined) !== (one === undefined))
        problems.push(
          `${place}: "${key}" is both a counted message (tn) and plain text (t/msg); word one differently`,
        );
      else if (one !== undefined && known.one !== one)
        problems.push(
          `${place}: "${key}" has two different singular forms ("${known.one}", "${one}")`,
        );
    }
  }
  // Text shown with t(value) from modules that can't mark it (shared.ts).
  sharedMessages((file, ...texts) => {
    for (const key of texts) {
      const known = messages.get(key);
      if (known) known.places.push(file);
      else messages.set(key, { key, places: [file] });
    }
  });
  return { messages, problems };
}
