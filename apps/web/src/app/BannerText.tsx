import { useState } from "react";

/** Longer than this, a banner shows one line and a More button; short notices show whole. */
const ONE_LINE = 80;

/**
 * A site banner's text, kept to one line so it doesn't push the page down; More shows the rest.
 * Warnings (maintenance, outages) always show whole.
 */
export function BannerText({ text, whole = false }: { text: string; whole?: boolean }) {
  const [open, setOpen] = useState(false);
  const long = !whole && text.length > ONE_LINE;
  return (
    <>
      <span className={long && !open ? "announcement-text clamped" : "announcement-text"}>{text}</span>
      {long && (
        <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Less" : "More"}
        </button>
      )}
    </>
  );
}
