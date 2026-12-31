import { useLayoutEffect, useRef, useState } from "react";
import { t } from "../../i18n";

/**
 * A site banner's text, kept short so it doesn't push the page down (one line, two on a phone; see
 * SiteBanner.module.css). More appears only when the text really doesn't fit, and shows the rest.
 * Warnings (maintenance, outages) always show whole.
 */
export function BannerText({
  text,
  whole = false,
}: {
  text: string;
  whole?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || whole || open) return;
    const measure = () =>
      setOverflows(
        element.scrollHeight > element.clientHeight + 1 ||
          element.scrollWidth > element.clientWidth + 1,
      );
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, whole, open]);

  const clamped = !whole && !open;
  return (
    <>
      <span
        ref={ref}
        className={clamped ? "announcement-text clamped" : "announcement-text"}
      >
        {text}
      </span>
      {!whole && (open || overflows) && (
        <button
          type="button"
          className="link"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? t("Less") : t("More")}
        </button>
      )}
    </>
  );
}
