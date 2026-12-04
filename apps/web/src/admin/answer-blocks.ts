/**
 * The admin chat's answers are Markdown. This splits one into the few block kinds it uses (code
 * blocks, headings, lists, paragraphs); inline bold, code and links are left to `Text` (RichText.tsx).
 */
export type AnswerBlock =
  | { kind: "p"; text: string }
  | { kind: "h"; text: string }
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "code"; text: string; lang: string };

export function answerBlocks(source: string): AnswerBlock[] {
  const blocks: AnswerBlock[] = [];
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
      for (i++; i < lines.length && !/^\s*```/.test(lines[i]!); i++) code.push(lines[i]!);
      blocks.push({ kind: "code", text: code.join("\n"), lang: fence[1] ?? "" });
      continue;
    }
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: "h", text: heading[1]! });
      continue;
    }
    const item = /^\s*(?:([-*+])|(\d+)[.)])\s+(.*)$/.exec(line);
    if (item) {
      flush();
      const kind = item[1] ? "ul" : "ol";
      const last = blocks.at(-1);
      if (last && last.kind === kind) last.items.push(item[3]!);
      else blocks.push({ kind, items: [item[3]!] });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    // A line indented under a list item carries on that item.
    const last = blocks.at(-1);
    if (!paragraph.length && /^\s{2,}\S/.test(line) && last && (last.kind === "ul" || last.kind === "ol")) {
      last.items[last.items.length - 1] += ` ${line.trim()}`;
      continue;
    }
    paragraph.push(line.trim());
  }
  flush();
  return blocks;
}
