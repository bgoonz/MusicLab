import type { ReactNode } from "react";
import { Link } from "react-router";
import { openableHref, parseInline, type Block, type Inline } from "./rich-text";

function renderInline(nodes: Inline[]): ReactNode[] {
  return nodes.map((node, i) => {
    switch (node.kind) {
      case "text":
        return node.text;
      case "code":
        return <code key={i}>{node.text}</code>;
      case "strong":
        return <strong key={i}>{renderInline(node.children)}</strong>;
      case "em":
        return <em key={i}>{renderInline(node.children)}</em>;
      case "link": {
        const where = openableHref(node.href);
        if (where === "app") return <Link key={i} to={node.href}>{renderInline(node.children)}</Link>;
        if (where === "web") return <a key={i} href={node.href} target="_blank" rel="noreferrer">{renderInline(node.children)}</a>;
        return <span key={i}>{renderInline(node.children)}</span>;
      }
    }
  });
}

/** One string of page text, with its bold, emphasis, code and links. */
export function Text({ children }: { children: string }) {
  return <>{renderInline(parseInline(children))}</>;
}

/** Page text from a `messages.ts`: paragraphs, headings and lists (see rich-text.ts). */
export function RichText({ blocks }: { blocks: readonly Block[] }) {
  return (
    <>
      {blocks.map((block, i) => {
        if (typeof block === "string") return <p key={i}><Text>{block}</Text></p>;
        if ("h2" in block) return <h2 key={i}><Text>{block.h2}</Text></h2>;
        const items = "ul" in block ? block.ul : block.ol;
        const list = items.map((item, j) => <li key={j}><Text>{item}</Text></li>);
        return "ul" in block ? <ul key={i}>{list}</ul> : <ol key={i}>{list}</ol>;
      })}
    </>
  );
}
