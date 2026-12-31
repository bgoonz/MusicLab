import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";
import {
  openableHref,
  parseInline,
  type Block,
  type Inline,
  type LinkPolicy,
} from "./rich-text";

function renderInline(nodes: Inline[], links: LinkPolicy): ReactNode[] {
  return nodes.map((node, i) => {
    switch (node.kind) {
      case "text":
        return node.text;
      case "code":
        return <code key={i}>{node.text}</code>;
      case "strong":
        return <strong key={i}>{renderInline(node.children, links)}</strong>;
      case "em":
        return <em key={i}>{renderInline(node.children, links)}</em>;
      case "link": {
        const where = links(node.href);
        if (where === "app")
          return (
            <Link key={i} to={node.href}>
              {renderInline(node.children, links)}
            </Link>
          );
        if (where === "web")
          return (
            <a key={i} href={node.href} target="_blank" rel="noreferrer">
              {renderInline(node.children, links)}
            </a>
          );
        return <span key={i}>{renderInline(node.children, links)}</span>;
      }
    }
  });
}

/**
 * One string of text, with its bold, emphasis, code and links. `links` decides where a link may
 * open; the default is page copy's rule (in-app paths and http/https).
 */
export function Text({
  children,
  links = openableHref,
}: {
  children: string;
  links?: LinkPolicy;
}) {
  return <>{renderInline(parseInline(children), links)}</>;
}

/**
 * A translated sentence with parts that are elements, so it stays one sentence in every language
 * (docs/plans/product/i18n.md): `<Sentence text={t("This page couldn't be shown. {reload} or go back.")}
 * reload={<Button …>{t("Reload")}</Button>} />`. Each `{name}` is replaced by the prop of that name;
 * the text between keeps its page-text markup (links, bold).
 */
export function Sentence({
  text,
  links,
  ...parts
}: {
  text: string;
  links?: LinkPolicy;
  [part: string]: ReactNode | LinkPolicy;
}) {
  const pieces = text.split(/\{([A-Za-z_]\w*)\}/);
  return (
    <>
      {pieces.map((piece, i) =>
        i % 2 === 1 && Object.hasOwn(parts, piece) ? (
          <Fragment key={i}>{parts[piece] as ReactNode}</Fragment>
        ) : piece ? (
          <Text key={i} links={links}>
            {i % 2 === 1 ? `{${piece}}` : piece}
          </Text>
        ) : null,
      )}
    </>
  );
}

/**
 * Page text from a `messages.ts`: paragraphs, headings and lists (see rich-text.ts). `heading` is the level its
 * headings take, for text that sits under an h2 of the page's own.
 */
export function RichText({
  blocks,
  heading: Heading = "h2",
}: {
  blocks: readonly Block[];
  heading?: "h2" | "h3";
}) {
  return (
    <>
      {blocks.map((block, i) => {
        if (typeof block === "string")
          return (
            <p key={i}>
              <Text>{block}</Text>
            </p>
          );
        if ("h2" in block)
          return (
            <Heading key={i}>
              <Text>{block.h2}</Text>
            </Heading>
          );
        const items = "ul" in block ? block.ul : block.ol;
        const list = items.map((item, j) => (
          <li key={j}>
            <Text>{item}</Text>
          </li>
        ));
        return "ul" in block ? (
          <ul key={i}>{list}</ul>
        ) : (
          <ol key={i}>{list}</ol>
        );
      })}
    </>
  );
}
