import type { ReactNode } from "react";
import { Link } from "react-router";

/**
 * An answer from page help, as light Markdown: paragraphs, numbered and bulleted lines, **bold**,
 * links, and [[show:N]] (a "Show me" button for a control on the page). Only links to this site's
 * own pages become links; anything else is shown as plain text, so text planted in a community tool
 * can never turn into a link here.
 */
export function Answer({ text, onShow }: { text: string; onShow?: (ref: number) => void }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const items = list.items.map((item, i) => <li key={i}>{inline(item, onShow)}</li>);
    blocks.push(list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
    list = null;
  };
  for (const raw of text.split("\n")) {
    const lineText = raw.trim();
    const item = /^(\d+[.)]|[-*•])\s+(.*)$/.exec(lineText);
    if (item) {
      const ordered = /^\d/.test(item[1]!);
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push(item[2]!);
      continue;
    }
    flush();
    if (lineText) blocks.push(<p key={blocks.length}>{inline(lineText, onShow)}</p>);
  }
  flush();
  return <>{blocks}</>;
}

const TOKEN = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]*)\)|\[\[show:(\d{1,4})\]\]/g;

function inline(text: string, onShow?: (ref: number) => void): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const [, bold, label, href, show] = match;
    if (bold !== undefined) out.push(<strong key={at}>{bold}</strong>);
    else if (label !== undefined) out.push(isSitePath(href ?? "") ? <Link key={at} to={href!}>{label}</Link> : label);
    else if (show !== undefined && onShow) {
      out.push(
        <button key={at} type="button" className="link help-show" data-testid="help-show" onClick={() => onShow(Number(show))}>
          Show me
        </button>,
      );
    }
    last = at + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** A path on this site: one leading slash, not "//host" or "/\host". */
export function isSitePath(href: string): boolean {
  return /^\/(?![/\\])\S*$/.test(href.trim());
}
