import type { ReactNode } from "react";
import { markdownBlocks } from "../app/text/markdown";
import { Text } from "../app/text/RichText";
import { sitePathOnly } from "../app/text/rich-text";

/**
 * An answer from page help, as light Markdown (the shared splitter, one paragraph per line), plus
 * [[show:N]]: a "Show me" button for a control on the page. That token is help's alone, so a guide
 * can't grow a button by accident. Only links to this site's own pages become links
 * (`sitePathOnly`); anything else is shown as plain text, so text planted in a community tool can
 * never turn into a link here.
 */
export function Answer({
  text,
  onShow,
  canShow = () => true,
}: {
  text: string;
  onShow?: (ref: number) => void;
  /** Whether that control is still on the page; without it there's nothing to show, so no button. */
  canShow?: (ref: number) => boolean;
}) {
  const inline = (part: string) => withButtons(part, onShow, canShow);
  return (
    <>
      {markdownBlocks(text, { lines: "paragraphs" }).map((block, i) => {
        switch (block.kind) {
          case "h":
            return (
              <p key={i}>
                <strong>{inline(block.text)}</strong>
              </p>
            );
          case "p":
            return <p key={i}>{inline(block.text)}</p>;
          case "code":
            return (
              <pre key={i}>
                <code>{block.text}</code>
              </pre>
            );
          case "ul":
            return (
              <ul key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ol>
            );
        }
      })}
    </>
  );
}

const SHOW = /\[\[show:(\d{1,4})\]\]/g;

function withButtons(
  text: string,
  onShow: ((ref: number) => void) | undefined,
  canShow: (ref: number) => boolean,
): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(SHOW)) {
    const at = match.index ?? 0;
    if (at > last)
      out.push(
        <Text key={`t${last}`} links={sitePathOnly}>
          {text.slice(last, at)}
        </Text>,
      );
    const ref = Number(match[1]);
    if (onShow && canShow(ref)) {
      out.push(
        <button
          key={at}
          type="button"
          className="link help-show"
          data-testid="help-show"
          onClick={() => onShow(ref)}
        >
          Show me
        </button>,
      );
    }
    last = at + match[0].length;
  }
  if (last < text.length)
    out.push(
      <Text key={`t${last}`} links={sitePathOnly}>
        {text.slice(last)}
      </Text>,
    );
  return out;
}
