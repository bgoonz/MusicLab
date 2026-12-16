/**
 * A small XML reader for MusicXML: elements, attributes and text, enough for well-formed files.
 * Written here (not DOMParser) so the parser runs the same in the browser and in unit tests.
 */

export interface XmlElement {
  name: string;
  attrs: Record<string, string>;
  children: XmlElement[];
  text: string;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decode(value: string) {
  return value.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (whole, entity: string) => {
      if (entity[0] === "#") {
        const code =
          entity[1] === "x" || entity[1] === "X"
            ? parseInt(entity.slice(2), 16)
            : parseInt(entity.slice(1), 10);
        // Past U+10FFFF isn't a character (fromCodePoint would throw): keep the text as written.
        return Number.isFinite(code) && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : whole;
      }
      return ENTITIES[entity.toLowerCase()] ?? whole;
    },
  );
}

/** Parse XML text into its root element. Throws a readable error when it isn't XML. */
export function parseXml(source: string): XmlElement {
  const root: XmlElement = {
    name: "#document",
    attrs: {},
    children: [],
    text: "",
  };
  const stack: XmlElement[] = [root];
  let i = 0;
  const length = source.length;
  while (i < length) {
    const lt = source.indexOf("<", i);
    if (lt === -1) break;
    if (lt > i) stack[stack.length - 1]!.text += decode(source.slice(i, lt));
    if (source.startsWith("<!--", lt)) {
      const end = source.indexOf("-->", lt + 4);
      i = end === -1 ? length : end + 3;
    } else if (source.startsWith("<![CDATA[", lt)) {
      const end = source.indexOf("]]>", lt + 9);
      stack[stack.length - 1]!.text += source.slice(
        lt + 9,
        end === -1 ? length : end,
      );
      i = end === -1 ? length : end + 3;
    } else if (source.startsWith("<?", lt)) {
      const end = source.indexOf("?>", lt + 2);
      i = end === -1 ? length : end + 2;
    } else if (source.startsWith("<!", lt)) {
      // DOCTYPE, possibly with an internal subset in brackets.
      let depth = 0;
      let j = lt + 2;
      for (; j < length; j++) {
        const ch = source[j];
        if (ch === "[") depth++;
        else if (ch === "]") depth--;
        else if (ch === ">" && depth <= 0) break;
      }
      i = j + 1;
    } else if (source[lt + 1] === "/") {
      const end = source.indexOf(">", lt);
      // Without its ">", end would be -1 and the reader would start over from the beginning forever.
      if (end === -1)
        throw new Error("This isn't valid XML: a tag never ends.");
      const name = source.slice(lt + 2, end).trim();
      const open = stack.pop();
      if (!open || open.name !== name)
        throw new Error(
          `This isn't valid XML: </${name}> doesn't match <${open?.name ?? "nothing"}>.`,
        );
      i = end + 1;
    } else {
      // A start tag: find its end, respecting quoted attribute values.
      let j = lt + 1;
      let quote: string | null = null;
      for (; j < length; j++) {
        const ch = source[j];
        if (quote) {
          if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === ">") break;
      }
      if (j >= length)
        throw new Error("This isn't valid XML: a tag never ends.");
      let body = source.slice(lt + 1, j);
      const selfClosing = body.endsWith("/");
      if (selfClosing) body = body.slice(0, -1);
      const nameMatch = /^[^\s/>]+/.exec(body);
      if (!nameMatch)
        throw new Error("This isn't valid XML: a tag has no name.");
      const element: XmlElement = {
        name: nameMatch[0],
        attrs: {},
        children: [],
        text: "",
      };
      const attrPattern = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
      let match: RegExpExecArray | null;
      const rest = body.slice(nameMatch[0].length);
      while ((match = attrPattern.exec(rest)))
        element.attrs[match[1]!] = decode(match[3] ?? match[4] ?? "");
      stack[stack.length - 1]!.children.push(element);
      if (!selfClosing) stack.push(element);
      i = j + 1;
    }
  }
  if (stack.length > 1)
    throw new Error(
      `This isn't valid XML: <${stack[stack.length - 1]!.name}> is never closed.`,
    );
  const top = root.children[0];
  if (!top) throw new Error("This file is empty or isn't XML.");
  return top;
}

/** The first child with this name. */
export const child = (element: XmlElement | undefined, name: string) =>
  element?.children.find((c) => c.name === name);
/** Every child with this name. */
export const children = (element: XmlElement | undefined, name: string) =>
  element?.children.filter((c) => c.name === name) ?? [];
/** Trimmed text of the first child with this name, or undefined. */
export const textOf = (element: XmlElement | undefined, name: string) => {
  const found = child(element, name);
  return found ? found.text.trim() : undefined;
};
