import { useEffect, useId, useRef, useState } from "react";
import { usePublicPage } from "./page-meta";

type Page = { title: string; url: string };

async function copyPageLink(url: string, browser = navigator) {
  try {
    await browser.clipboard.writeText(url);
    return "Link copied";
  } catch {
    return "Couldn’t copy automatically";
  }
}

export async function sharePage(page: Page, browser = navigator) {
  if (browser.share) {
    try {
      await browser.share(page);
      return "";
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return "";
    }
  }
  return copyPageLink(page.url, browser);
}

function socialLinks({ title, url }: Page) {
  return [
    { name: "X", href: `https://x.com/intent/tweet?${new URLSearchParams({ text: title, url })}` },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?${new URLSearchParams({ u: url })}` },
    { name: "Reddit", href: `https://www.reddit.com/submit?${new URLSearchParams({ title, url })}` },
    { name: "Bluesky", href: `https://bsky.app/intent/compose?${new URLSearchParams({ text: `${title} ${url}` })}` },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url })}` },
  ];
}

function ShareButton({ page }: { page: Page }) {
  const id = useId();
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return (
    <div className="page-share" ref={container} onKeyDown={(event) => {
      if (!open || event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    }}>
      <button ref={trigger} className="page-share-toggle" type="button" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => { setMessage(""); setOpen(!open); }}>Share</button>
      {open && (
        <div className="page-share-panel" id={id} role="group" aria-label="Share this page">
          {socialLinks(page).map(({ name, href }) => (
            <a key={name} href={href} target="_blank" rel="noopener noreferrer">Share on {name}</a>
          ))}
          <div className="page-share-actions">
            <button type="button" onClick={async () => setMessage(await copyPageLink(page.url))}>Copy link</button>
            {typeof navigator.share === "function" && (
              <button type="button" onClick={async () => setMessage(await sharePage(page))}>More sharing options</button>
            )}
          </div>
          <span role="status">{message}</span>
          {message === "Couldn’t copy automatically" && (
            <input readOnly aria-label="Page link" value={page.url} onFocus={(event) => event.currentTarget.select()} />
          )}
        </div>
      )}
    </div>
  );
}

export function PageShare() {
  const page = usePublicPage();
  return page && <ShareButton key={page.url} page={page} />;
}
