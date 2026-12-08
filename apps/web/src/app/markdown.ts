/**
 * Light Markdown from a model (admin chat and page help answers), split into the few block kinds
 * they use: code blocks, headings, lists and paragraphs. Inline bold, emphasis, code and links are
 * left to `parseInline` (rich-text.ts), and each caller passes its own link rule to `Text`.
 */
export type MarkdownBlock =
  | { kind: "p"; text: string }
  | { kind: "h"; text: string }
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "code"; text: string; lang: string };

export interface MarkdownOptions {
  /**
   * "join" (the default): lines next to each other make one paragraph, and a line indented under a
   * list item carries on that item. "paragraphs": every line is its own paragraph (page help, where
   * answers are a few short lines).
   */
  lines?: "join" | "paragraphs";
}

export function markdownBlocks(
  source: string,
  options: MarkdownOptions = {},
): MarkdownBlock[] {
  const join = options.lines !== "paragraphs";
  const blocks: MarkdownBlock[] = [];
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "p", text: paragraph.join(" ") });
    paragraph = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const fence = /^\s*```(\S*)/.exec(line);
    if (fence) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !/^\s*```/.test(lines[i]!); i++)
        code.push(lines[i]!);
      blocks.push({
        kind: "code",
        text: code.join("\n"),
        lang: fence[1] ?? "",
      });
      continue;
    }
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: "h", text: heading[1]! });
      continue;
    }
    const item = /^\s*(?:([-*+•])|(\d+)[.)])\s+(.*)$/.exec(line);
    if (item) {
      flush();
      const kind = item[1] ? "ul" : "ol";
      const text = item[3]!.trim();
      const last = blocks.at(-1);
      if (last && last.kind === kind) last.items.push(text);
      else blocks.push({ kind, items: [text] });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    // A line indented under a list item carries on that item.
    const last = blocks.at(-1);
    if (
      join &&
      !paragraph.length &&
      /^\s{2,}\S/.test(line) &&
      last &&
      (last.kind === "ul" || last.kind === "ol")
    ) {
      last.items[last.items.length - 1] += ` ${line.trim()}`;
      continue;
    }
    paragraph.push(line.trim());
    if (!join) flush();
  }
  flush();
  return blocks;
}
