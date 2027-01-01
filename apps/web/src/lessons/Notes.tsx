import { Fragment, type ReactNode } from "react";
import { classes } from "../app/interaction/classes";
import { Card } from "../ui";
import styles from "./Notes.module.css";

const c = classes(styles);

/** **bold** inside a line, as React elements (never HTML). */
function inline(text: string): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

type Block =
  | { kind: "heading"; level: 3 | 4 | 5; text: string }
  | { kind: "list"; ordered: boolean; start?: number; items: string[] }
  | { kind: "paragraph"; text: string };

/** `lines`: every line stays its own, for words typed or pasted as they are; Markdown joins a paragraph's lines. */
export function parseNotes(source: string, lines = false): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length)
      blocks.push({ kind: "paragraph", text: paragraph.join(lines ? "\n" : " ") });
    paragraph = [];
  };
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const numbered = /^(\d+)[.)]\s+(.*)$/.exec(line);
    if (!line) {
      flush();
    } else if (heading) {
      flush();
      // The page has h1 and section h2s, so "#" and "##" are h3, "###" h4, "####" h5.
      blocks.push({
        kind: "heading",
        level: Math.min(5, Math.max(3, heading[1]!.length + 1)) as 3 | 4 | 5,
        text: heading[2]!,
      });
    } else if (bullet || numbered) {
      flush();
      const ordered = Boolean(numbered);
      const last = blocks.at(-1);
      const text = bullet?.[1] ?? numbered![2]!;
      if (last?.kind === "list" && last.ordered === ordered)
        last.items.push(text);
      else
        blocks.push({
          kind: "list",
          ordered,
          // A list goes on with its own numbers after a line of text.
          ...(numbered ? { start: Number(numbered[1]) } : {}),
          items: [text],
        });
    } else {
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

/**
 * Lesson notes in light Markdown: headings, bullet and numbered lists, paragraphs and bold. `lines`: notes no AI
 * wrote (a transcript, something pasted) keep their line breaks.
 */
export function Notes({
  source,
  lines = false,
}: {
  source: string;
  lines?: boolean;
}) {
  return (
    <Card
      className={c("lesson-notes")}
      data-testid="lesson-notes"
      data-help-private
    >
      {parseNotes(source, lines).map((block, i) => {
        if (block.kind === "heading") {
          const Tag = `h${block.level}` as const;
          return <Tag key={i}>{inline(block.text)}</Tag>;
        }
        if (block.kind === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag key={i} {...(block.ordered ? { start: block.start } : {})}>
              {block.items.map((item, j) => (
                <li key={j}>{inline(item)}</li>
              ))}
            </Tag>
          );
        }
        return <p key={i}>{inline(block.text)}</p>;
      })}
    </Card>
  );
}
