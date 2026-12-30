import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { t } from "../../i18n";
import { useConfirm } from "../interaction/ConfirmDialog";

/**
 * The address a click on a link would go to, when that leaves the page you're on: a plain click on an
 * in-app link to another page. Null for anything else (a new tab, a download, another site, the same page,
 * a "#" jump), which needs no warning.
 */
export function leavingHref(
  click: {
    button: number;
    defaultPrevented: boolean;
    metaKey: boolean;
    ctrlKey: boolean;
    shiftKey: boolean;
    altKey: boolean;
  },
  link: { href: string; target: string; download: boolean } | null,
  here: { origin: string; pathname: string; search: string },
): string | null {
  if (!link || click.defaultPrevented || click.button !== 0) return null;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey)
    return null;
  if (link.download || (link.target && link.target !== "_self")) return null;
  let url: URL;
  try {
    url = new URL(link.href, here.origin);
  } catch {
    return null;
  }
  if (url.origin !== here.origin) return null;
  if (url.pathname === here.pathname && url.search === here.search) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Asks before leaving a page that holds unsaved work (interaction standard rule 6). While `dirty`:
 * closing or reloading the tab shows the browser's own question, and a click on a link to another page of
 * the app asks first ("Leave without saving?"). Render the returned `dialog`.
 *
 * Browser Back isn't caught: the router has already moved by the time the page hears of it.
 */
export function useLeaveWarning(dirty: boolean) {
  const { confirm, dialog } = useConfirm();
  const navigate = useNavigate();
  const asking = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as
        | HTMLAnchorElement
        | null
        | undefined;
      const href = leavingHref(
        event,
        anchor
          ? {
              href: anchor.href,
              target: anchor.target,
              download: anchor.hasAttribute("download"),
            }
          : null,
        window.location,
      );
      if (!href) return;
      // Before the router's own link handler hears of it.
      event.preventDefault();
      event.stopPropagation();
      if (asking.current) return;
      asking.current = true;
      void confirm({
        title: t("Leave without saving?"),
        body: (
          <p>
            {t(
              "You have changes that aren't saved. If you leave now, you'll lose them.",
            )}
          </p>
        ),
        action: t("Leave"),
      }).then((ok) => {
        asking.current = false;
        if (ok) void navigate(href);
      });
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, confirm, navigate]);

  return { dialog };
}
