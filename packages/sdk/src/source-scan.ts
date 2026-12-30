/**
 * Reading a tool's source for source.ts: its scripts without their comments, and whether `lab` goes anywhere a name
 * could be taken from it that the source doesn't spell out. Not a parser. Where it can't tell, it says so, and the
 * tool gets every part.
 */

/** After one of these a slash starts a regular expression, not a division. */
const BEFORE_REGEX =
  /(?:^|[=(,:[!&|?{};+\-*%<>~^\n]|\b(?:return|typeof|case|in|of|do|else|void))\s*$/;

/**
 * JavaScript without its comments, and the same with the text inside plain strings blanked as well; null when it
 * ends inside a comment or a template, so something here was misread.
 */
export function withoutComments(
  code: string,
): { code: string; bare: string } | null {
  let out = "";
  let bare = "";
  const add = (text: string, plain = text) => {
    out += text;
    bare += plain;
  };
  /** Open templates: how deep in braces each one's `${` is; -1 while in its text. */
  const templates: number[] = [];
  let i = 0;
  while (i < code.length) {
    const char = code[i]!;
    const depth = templates.at(-1);
    if (depth === -1) {
      if (char === "\\") {
        add(code.slice(i, i + 2));
        i += 2;
      } else if (code.startsWith("${", i)) {
        templates[templates.length - 1] = 0;
        add("${");
        i += 2;
      } else {
        if (char === "`") templates.pop();
        add(char);
        i += 1;
      }
      continue;
    }
    const two = code.slice(i, i + 2);
    if (two === "//") {
      const end = code.indexOf("\n", i);
      add(" ");
      i = end < 0 ? code.length : end;
      continue;
    }
    if (two === "/*") {
      const end = code.indexOf("*/", i + 2);
      if (end < 0) return null;
      add(" ");
      i = end + 2;
      continue;
    }
    const closes =
      char === '"' || char === "'"
        ? char
        : char === "/" && BEFORE_REGEX.test(out.slice(-24))
          ? "/"
          : null;
    if (closes) {
      let end = i + 1;
      let inClass = false;
      while (end < code.length && code[end] !== "\n") {
        const at = code[end];
        if (at === "\\") end += 1;
        else if (closes === "/" && at === "[") inClass = true;
        else if (closes === "/" && at === "]") inClass = false;
        else if (at === closes && !inClass) break;
        end += 1;
      }
      // A line that ends first: not a string or expression after all, or a broken one. Read on after the mark.
      if (code[end] !== closes) {
        add(char);
        i += 1;
        continue;
      }
      add(code.slice(i, end + 1), closes + closes);
      i = end + 1;
      continue;
    }
    if (char === "`") templates.push(-1);
    else if (depth !== undefined && char === "{")
      templates[templates.length - 1] = depth + 1;
    else if (depth !== undefined && char === "}")
      templates[templates.length - 1] = depth === 0 ? -1 : depth - 1;
    add(char);
    i += 1;
  }
  return templates.length ? null : { code: out, bare };
}

/** The scripts in a tool's HTML. */
export const scriptsOf = (html: string) =>
  [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
    .filter(
      ([, attributes]) => !/application\/(?:ld\+)?json|lab-/.test(attributes!),
    )
    .map(([, , code]) => code!)
    .join("\n;\n");

const ID = "[A-Za-z_$][\\w$]*";
/** Before a name, these make it the end of a longer one, or a property. */
const JOINED = /[\w$.]/;

/**
 * Every match of `pattern` (global, never empty) that `allowed` takes, given the character before it; after one it
 * turns down, the search goes on from the next character. The same as a lookbehind at the start of the pattern, which
 * Safari reads only from 16.4: before that, one lookbehind stops the whole file.
 */
export function* matchesAfter(
  text: string,
  pattern: RegExp,
  allowed: (before: string, match: RegExpExecArray) => boolean,
): Generator<RegExpExecArray> {
  pattern.lastIndex = 0;
  for (let match; (match = pattern.exec(text)); ) {
    if (allowed(text.charAt(match.index - 1), match)) yield match;
    else pattern.lastIndex = match.index + 1;
  }
}

/** Whether what's at `at` is taken from something (`x.lab`, `x. lab`), not spread (`...lab`). */
function takenAt(text: string, at: number): boolean {
  let i = at - 1;
  while (i >= 0 && /\s/.test(text[i]!)) i -= 1;
  return text[i] === "." && text.slice(Math.max(0, i - 2), i) !== "..";
}
/**
 * The merged templates' own copier (scripts/merges/merge_template.py; saved copies keep it): it makes a getter for
 * each name lab has and takes none of them.
 */
const COPIER =
  /function tracked\(\s*real,\s*offs,?\s*\)\s*\{[\s\S]*?\breturn out;\s*\}/g;

/** The arguments or parameters in the brackets that open at `open`, split at their own commas. */
function listAt(code: string, open: number): string[] | null {
  const parts: string[] = [];
  let depth = 0;
  let from = open + 1;
  for (let i = open; i < code.length; i += 1) {
    const char = code[i]!;
    if ("([{".includes(char)) depth += 1;
    else if (")]}".includes(char)) {
      depth -= 1;
      if (depth === 0) {
        parts.push(code.slice(from, i));
        return parts.map((part) => part.trim());
      }
    } else if (char === "," && depth === 1) {
      parts.push(code.slice(from, i));
      from = i + 1;
    }
  }
  return null;
}

/** The parameter lists of every function called `name` here. */
function parametersOf(code: string, name: string): string[][] {
  const safe = name.replace(/\$/g, "\\$");
  const starts = new RegExp(
    `(?:\\bfunction\\s*\\*?\\s*${safe}\\s*|(${safe}\\s*=\\s*(?:async\\s*)?(?:function\\s*[\\w$]*\\s*)?))\\(`,
    "g",
  );
  const found = matchesAfter(
    code,
    starts,
    (before, match) => match[1] === undefined || !JOINED.test(before),
  );
  return [...found].flatMap((match) => {
    const list = listAt(code, match.index + match[0].length - 1);
    return list ? [list] : [];
  });
}

const NOTHING = /^(?:|undefined|null)$/;

/**
 * Whether a name could be taken from `lab` that the source doesn't spell out: `lab` under another name indexed with
 * something worked out, or handed on in a way this can't follow while anything at all is indexed like that.
 */
export function hidesNames(bare: string): boolean {
  const text = bare.replace(COPIER, "function tracked(){}");
  const names = new Set(["lab"]);
  const queue = ["lab"];
  let lost = false;
  const follow = (name: string) => {
    if (names.has(name)) return;
    names.add(name);
    queue.push(name);
  };
  while (queue.length) {
    const name = queue.pop()!.replace(/\$/g, "\\$");
    // On its own: not `lab.x`, `x.lab`, `lab-x`, `{ lab: … }`.
    const alone = new RegExp(
      `${name}(?![\\w$-])(?!\\s*(?:\\?\\.|\\.(?!\\.)|\\[|:(?!:)|=(?!=|>)))`,
      "g",
    );
    for (const match of matchesAfter(
      text,
      alone,
      (char, { index }) => !/[\w$-]/.test(char) && !takenAt(text, index),
    )) {
      const before = text.slice(Math.max(0, match.index - 200), match.index);
      const after = text.slice(
        match.index + match[0].length,
        match.index + match[0].length + 80,
      );
      // `const { … } = lab`: the names are spelled out.
      if (/\}\s*=\s*(?:(?:window|self|globalThis)\s*\.\s*)?$/.test(before))
        continue;
      // `typeof lab`, `if (lab)`, `lab && …`, `!lab`, `lab === …`: looked at, not handed on.
      if (
        /(?:\btypeof\s+|!\s*)$/.test(before) ||
        /^\s*(?:&&|===?|!==?|\?(?!\.))/.test(after)
      )
        continue;
      if (/\b(?:if|while)\s*\(\s*$/.test(before) && /^\s*\)/.test(after))
        continue;
      // `(lab, …) =>` and `function f(lab, …)`: a parameter of that name, already followed.
      if (
        new RegExp(
          `\\bfunction\\s*\\*?\\s*(?:${ID})?\\s*\\((?:\\s*${ID}\\s*,)*\\s*$`,
        ).test(before)
      )
        continue;
      // `x = lab`, `x = { ...lab`, `x = Object.assign({}, lab`, `x = () => lab`, `x = new Proxy(lab`.
      const given = new RegExp(
        `(?:^|[^\\w$.])(${ID})\\s*=\\s*(?:(?:window|self|globalThis)\\s*\\.\\s*|\\{[^{}]*\\.\\.\\.\\s*|Object\\s*\\.\\s*(?:assign|create|freeze)\\s*\\((?:[^()]*,)?\\s*|(?:async\\s*)?\\(\\s*\\)\\s*=>\\s*\\(?\\s*|new\\s+Proxy\\s*\\(\\s*)?$`,
      ).exec(before);
      if (given) {
        follow(given[1]!);
        continue;
      }
      // `f(a, lab)`, where f is a function here: its parameter in that place.
      const call = new RegExp(`(?:^|[^\\w$.])(${ID})\\s*\\(([^()]*)$`).exec(
        before,
      );
      const functions = call ? parametersOf(text, call[1]!) : [];
      if (call && call[1] === "tracked") continue;
      if (call && functions.length) {
        const place = call[2]!.split(",").length - 1;
        for (const parameters of functions) {
          const parameter = new RegExp(`^(${ID})`).exec(
            parameters[place] ?? "",
          );
          if (parameter) follow(parameter[1]!);
          else if (!NOTHING.test(parameters[place] ?? "")) {
            // Taken apart in the parameter list (names spelled out), or `...rest`.
            if (!/^\{/.test(parameters[place]!)) lost = true;
          }
        }
        continue;
      }
      lost = true;
    }
  }
  // Read whole, or by a name worked out, without an index: `Reflect.get(lab, name)`, `Object.values(lab)`,
  // `const { ...rest } = lab`, `const { [name]: part } = lab`, `with (lab)`.
  const any = [...names].map((name) => name.replace(/\$/g, "\\$")).join("|");
  const own = `(?:(?:window|self|globalThis)\\s*\\.\\s*)?(?:${any})(?![\\w$-])(?!\\s*(?:\\?\\.|\\.|\\[))`;
  if (
    new RegExp(
      `\\b(?:Reflect\\s*\\.\\s*get|Object\\s*\\.\\s*(?:values|entries)|with)\\s*\\(\\s*${own}`,
    ).test(text) ||
    new RegExp(
      `[{,]\\s*(?:\\.\\.\\.\\s*${ID}|\\[[^\\]]*\\]\\s*:[^{}]*)\\s*\\}\\s*=\\s*${own}`,
    ).test(text)
  )
    return true;
  // Indexed with anything but a number or a whole string.
  const KEY = `\\[(?!\\s*(?:\\d+|["'\`][\\w$]*["'\`])\\s*\\])`;
  for (const name of names)
    if (name !== "lab") {
      const one = name.replace(/\$/g, "\\$");
      for (const match of matchesAfter(
        text,
        new RegExp(
          `${one}\\s*(?:\\(\\s*\\)\\s*)?(?:\\?\\.\\s*)?${KEY}\\s*(${ID})?`,
          "g",
        ),
        (before) => !JOINED.test(before),
      ))
        if (!match[1] || !walksNames(text, match[1], match.index)) return true;
    }
  return lost && new RegExp(`[\\w$)\\]]\\s*${KEY}`).test(text);
}

/**
 * `for (const key of ["mic", "clock"]) … lab[key]`: a key that takes only the names listed, which the source spells
 * out. The nearest place before `at` that sets the key decides.
 */
function walksNames(text: string, key: string, at: number): boolean {
  const name = key.replace(/\$/g, "\\$");
  const sets = [
    ...matchesAfter(
      text.slice(0, at),
      new RegExp(
        `${name}\\s*(?:=(?![=>])|\\bof\\b|\\bin\\b|=>|[,)][^;{}]*(?:=>|\\)\\s*\\{))`,
        "g",
      ),
      (before) => !JOINED.test(before),
    ),
  ];
  const last = sets.at(-1);
  return (
    !!last &&
    /^[\w$]+\s*of\s*\[(?:\s*(["'`])\1\s*,?)*\s*\]/.test(text.slice(last.index))
  );
}
