import { scriptBlocks, scriptType, stripComments } from "./html-scan";
import { SDK_ELEMENTS, SDK_NAMESPACES } from "./sdk-names";

/**
 * The SDK-name check (step 2 of docs/plans/ai-and-money/ai-build-cost-and-speed.md; on for everyone since
 * 11 December, Bryan's choice). Before a generated tool is accepted, every `lab.x` / `lab.x.y` in its
 * script and every `<lab-*>` element in it is looked up in a list generated from the SDK itself
 * (sdk-names.ts). A made-up name, such as `lab.mic.onNote` (the real one is `lab.midi.onNote`) or a
 * `<lab-metronome>` element, goes back to the model in the same request with the part of the reference
 * that covers it, instead of reaching the musician as a tool that breaks when they press Start or shows
 * an empty space. Static checks can't run a tool, so this only knows names: wrong arguments, wrong
 * logic or a wrong method on something a call returned are not its business.
 */

/** Turn the check off here to roll it back (it only ever adds a correction call). */
export const SDK_NAME_CHECK = true;

export interface UnknownSdkName {
  /** As the tool wrote it: `lab.mic.onNote`, `lab.soundz` or `<lab-metronome>`. */
  name: string;
  kind: "api" | "element";
  /** The namespace (for `api`), so the right reference section can be attached. */
  namespace?: string;
  /** A real name it was probably meant to be. */
  suggestion?: string;
}

/** Names every object or function has (toString, hasOwnProperty, call, bind…): never flagged. */
const UNIVERSAL = new Set([
  ...Object.getOwnPropertyNames(Object.prototype),
  ...Object.getOwnPropertyNames(Function.prototype),
]);

/** Script types that hold JavaScript; anything else (the manifest, JSON, templates) is data. */
const JS_TYPE = /^(?:|text\/javascript|application\/javascript|module)$/i;

/** After these, a `/` starts a regular expression rather than dividing (as in structure.ts). */
const REGEX_AFTER = new Set("(,=:[!&|?{};+-*%<>~^".split(""));
const REGEX_AFTER_WORD =
  /(?:^|[^\w$.])(?:return|typeof|case|do|else|in|of|new|delete|void|throw|instanceof|yield|await)$/;

/**
 * The script with everything that isn't code blanked out: strings, comments, regular expressions and
 * the text of template literals (their `${…}` parts stay, since those are code). Line breaks are kept.
 */
export function codeOnly(source: string): string {
  const out = source.split("");
  const blank = (from: number, to: number) => {
    for (let k = from; k < to && k < out.length; k++)
      if (out[k] !== "\n") out[k] = " ";
  };
  const n = source.length;
  // Open template literals; each holds the brace depth its current `${` started at (or -1 in text).
  const templates: number[] = [];
  let depth = 0;
  let last = "";
  let i = 0;

  /** Skips template text from `i`; stops after the closing backtick or at a `${`. */
  const templateText = () => {
    const start = i;
    while (i < n) {
      const c = source[i]!;
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === "`") {
        blank(start, i);
        i++;
        templates.pop();
        last = "x";
        return;
      }
      if (c === "$" && source[i + 1] === "{") {
        blank(start, i);
        i += 2;
        templates[templates.length - 1] = depth;
        depth++;
        last = "{";
        return;
      }
      i++;
    }
    blank(start, n);
  };

  while (i < n) {
    const c = source[i]!;
    const next = source[i + 1];
    if (c === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      const stop = end < 0 ? n : end;
      blank(i, stop);
      i = stop;
      continue;
    }
    if (c === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end < 0 ? n : end + 2;
      blank(i, stop);
      i = stop;
      continue;
    }
    if (c === "'" || c === '"') {
      const start = i;
      i++;
      while (i < n && source[i] !== c && source[i] !== "\n") {
        if (source[i] === "\\") i++;
        i++;
      }
      i++;
      blank(start + 1, Math.min(i - 1, n));
      last = "x";
      continue;
    }
    if (c === "`") {
      templates.push(-1);
      i++;
      templateText();
      continue;
    }
    if (c === "/") {
      const before = source.slice(Math.max(0, i - 24), i).trimEnd();
      if (
        REGEX_AFTER.has(last) ||
        last === "" ||
        REGEX_AFTER_WORD.test(before)
      ) {
        const start = i;
        i++;
        let inClass = false;
        while (i < n && source[i] !== "\n") {
          const r = source[i]!;
          if (r === "\\") i++;
          else if (r === "[") inClass = true;
          else if (r === "]") inClass = false;
          else if (r === "/" && !inClass) break;
          i++;
        }
        i++;
        while (i < n && /[a-z]/i.test(source[i]!)) i++;
        blank(start + 1, i);
        last = "x";
        continue;
      }
    }
    if (c === "{") depth++;
    if (c === "}") {
      depth--;
      // The end of a template's `${…}`: back to its text.
      if (templates.length && templates[templates.length - 1] === depth) {
        templates[templates.length - 1] = -1;
        i++;
        templateText();
        continue;
      }
    }
    // `i++ / 4`: ++ and -- end a value, so the slash divides.
    if ((c === "+" || c === "-") && source[i - 1] === c) last = "x";
    else if (!/\s/.test(c)) last = /[\w$]/.test(c) ? "x" : c;
    i++;
  }
  return out.join("");
}

/** The JavaScript in a tool's HTML, script by script. */
function scriptsOf(html: string): string[] {
  const found: string[] = [];
  for (const block of scriptBlocks(html)) {
    if (JS_TYPE.test(scriptType(block.attrs))) found.push(block.body);
  }
  return found;
}

/** Script types that are data, never run. */
const DATA_TYPE =
  /^(?:application\/lab-manifest|(?:application|text)\/(?:[\w.-]+\+)?json)$/i;

/** An inline handler (onclick="…"), in the page or in markup a script writes, or a javascript: address. */
const HANDLERS =
  /\bon[a-z]+\s*=\s*\\?(["'`])([\s\S]*?)\\?\1|\bon[a-z]+\s*=\s*([^\s"'`>\\]+)|\bjavascript:([^"'`>]*)/gi;

/**
 * Everything a tool runs, for the lint: its scripts and inline handlers, with comments and the text in
 * strings blanked out. A name looked up as a string (`window["localStorage"]`) is written as `.name`.
 */
export function toolCode(html: string): string {
  const pieces = [
    ...scriptBlocks(html)
      .filter((block) => !DATA_TYPE.test(scriptType(block.attrs)))
      .map((block) => block.body),
    ...[...stripComments(html).matchAll(HANDLERS)].map((m) =>
      (m[2] ?? m[3] ?? m[4] ?? "")
        .replace(/&quot;|&#34;/g, '"')
        .replace(/&apos;|&#39;/g, "'"),
    ),
  ];
  return pieces
    .map((source) => {
      const code = codeOnly(source).split("");
      for (const m of source.matchAll(/\[\s*(["'`])([\w$]+)\1\s*\]/g)) {
        const at = m.index;
        // In a comment or a string itself: blanked out already.
        if (code[at] !== "[" || code[at + m[0].length - 1] !== "]") continue;
        const name = `.${m[2]!}`.padEnd(m[0].length);
        for (let k = 0; k < name.length; k++) code[at + k] = name[k]!;
      }
      return code.join("");
    })
    .join("\n;\n");
}

/**
 * Markup the element check reads: comments gone, and data scripts (the manifest, JSON) gone.
 * JavaScript scripts stay, because a tool may build elements from strings in them.
 */
function markupOf(html: string): string {
  const source = stripComments(html);
  let out = "";
  let cursor = 0;
  for (const block of scriptBlocks(source)) {
    out += source.slice(cursor, block.start);
    if (JS_TYPE.test(scriptType(block.attrs)))
      out += source.slice(block.start, block.end);
    cursor = block.end;
  }
  return out + source.slice(cursor);
}

/** A script that makes its own `lab` (a variable or parameter) can't be checked against the SDK. */
const DECLARES_LAB =
  /\b(?:const|let|var|function)\s+lab\b|\bfunction\b[^(]*\([^)]*\blab\b[^)]*\)|\blab\s*=>|\(\s*(?:[\w$]+\s*,\s*)*lab\s*(?:,[^)]*)?\)\s*=>/;

const API =
  /(?:^|[^\w$.])lab\??\.([A-Za-z_$][\w$]*)(?:\??\.([A-Za-z_$][\w$]*))?/g;

/** Edit distance, for suggesting the name a typo meant. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const kept = row[j]!;
      row[j] = Math.min(
        row[j]! + 1,
        row[j - 1]! + 1,
        previous + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      previous = kept;
    }
  }
  return row[b.length]!;
}

function closest(name: string, choices: readonly string[]): string | undefined {
  let best: string | undefined;
  let bestDistance = Math.max(2, Math.floor(name.length / 3)) + 1;
  for (const choice of choices) {
    const d = distance(name.toLowerCase(), choice.toLowerCase());
    if (d < bestDistance) {
      best = choice;
      bestDistance = d;
    }
  }
  return best;
}

/** Namespaces whose members are listed, for "did you mean lab.midi.onNote". */
function membersOf(space: string): readonly string[] | null {
  const members = SDK_NAMESPACES[space];
  return Array.isArray(members) ? members : null;
}

/**
 * Every `lab.*` name and `<lab-*>` element in a tool that the SDK doesn't have, each once, in the
 * order they first appear (at most 12).
 */
export function unknownSdkNames(html: string): UnknownSdkName[] {
  const found = new Map<string, UnknownSdkName>();
  const add = (entry: UnknownSdkName) => {
    if (!found.has(entry.name) && found.size < 12) found.set(entry.name, entry);
  };
  const spaces = Object.keys(SDK_NAMESPACES);

  for (const script of scriptsOf(html)) {
    const code = codeOnly(script);
    if (DECLARES_LAB.test(code)) continue;
    for (const m of code.matchAll(API)) {
      const space = m[1]!;
      const member = m[2];
      if (!(space in SDK_NAMESPACES) && !UNIVERSAL.has(space)) {
        add({
          name: `lab.${space}`,
          kind: "api",
          namespace: space,
          ...suggestion(closest(space, spaces), (s) => `lab.${s}`),
        });
        continue;
      }
      const members = membersOf(space);
      if (
        !member ||
        !members ||
        members.includes(member) ||
        UNIVERSAL.has(member)
      )
        continue;
      const elsewhere = spaces.find((s) => membersOf(s)?.includes(member));
      const near = closest(member, members);
      add({
        name: `lab.${space}.${member}`,
        kind: "api",
        namespace: space,
        ...(elsewhere
          ? { suggestion: `lab.${elsewhere}.${member}` }
          : suggestion(near, (s) => `lab.${space}.${s}`)),
      });
    }
  }

  // Elements: in the markup and in markup a script writes, but not in comments. A tool may define
  // its own lab-* element.
  // Data scripts (the manifest, JSON) aren't markup: their text may mention anything.
  const markup = markupOf(html);
  const own = new Set(
    [
      ...markup.matchAll(/customElements\.define\(\s*["'`](lab-[a-z0-9-]+)/g),
    ].map((m) => m[1]!),
  );
  const used = [
    ...[...markup.matchAll(/<(lab-[a-z0-9-]*[a-z0-9])/g)].map((m) => m[1]!),
    ...[
      ...markup.matchAll(
        /createElement\(\s*["'`](lab-[a-z0-9-]*[a-z0-9])["'`]/g,
      ),
    ].map((m) => m[1]!),
  ];
  for (const element of used) {
    if (SDK_ELEMENTS.includes(element) || own.has(element)) continue;
    add({
      name: `<${element}>`,
      kind: "element",
      ...suggestion(closest(element, SDK_ELEMENTS), (s) => `<${s}>`),
    });
  }
  return [...found.values()];
}

function suggestion(
  name: string | undefined,
  format: (name: string) => string,
): { suggestion?: string } {
  return name ? { suggestion: format(name) } : {};
}

/** How an unknown name is put to the model. */
export function describeUnknown(entry: UnknownSdkName): string {
  const hint = entry.suggestion ? ` Did you mean \`${entry.suggestion}\`?` : "";
  return entry.kind === "element"
    ? `\`${entry.name}\` isn't an SDK element, so it would show nothing.${hint} Use only the <lab-*> elements the reference lists, or build it from ordinary HTML.`
    : `\`${entry.name}\` doesn't exist in the SDK, so the tool would fail when it runs.${hint} Use only what the reference documents.`;
}

/** Sections of REFERENCE.md: a `##` heading with its `###` subsections. */
function sections(reference: string): string[] {
  return reference.split(/^(?=## )/m).filter((s) => s.startsWith("## "));
}

/**
 * The parts of the SDK reference that cover the unknown names (and their suggestions), for the
 * correction message, at most `maxChars` long. With today's prompt the model has the whole reference
 * already; with a smaller prompt these are the parts it may not have.
 */
export function referenceFor(
  reference: string,
  unknown: readonly UnknownSdkName[],
  maxChars = 14_000,
): string {
  const all = sections(reference);
  const wanted = new Set<string>();
  for (const entry of unknown) {
    const spaces = [
      entry.namespace,
      entry.suggestion?.match(/^lab\.(\w+)/)?.[1],
    ].filter((s): s is string => Boolean(s));
    for (const space of spaces) {
      const heading = new RegExp(`^## .*\`lab\\.${space}[\`.(]`);
      const section = all.find((s) => heading.test(s));
      if (section) wanted.add(section);
    }
    if (entry.kind === "element") {
      const tag = (entry.suggestion ?? entry.name).replace(/[<>]/g, "");
      const own = reference
        .split(/^(?=#{2,3} )/m)
        .find(
          (s) => /^### /.test(s) && s.split("\n", 1)[0]!.includes(`<${tag}>`),
        );
      const components = all.find((s) => /^## UI components/.test(s));
      for (const section of [own, components]) if (section) wanted.add(section);
    }
    if (entry.kind === "api" && !entry.suggestion) {
      const list = all.find((s) => /^## What the SDK gives you/.test(s));
      if (list) wanted.add(list);
    }
  }
  let text = "";
  for (const section of wanted) {
    const piece = section.trim().slice(0, 6_000);
    if (text.length + piece.length > maxChars) break;
    text += `${piece}\n\n`;
  }
  return text.trim();
}
