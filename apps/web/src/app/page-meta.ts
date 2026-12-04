import { useEffect, useSyncExternalStore } from "react";
import { useLocation } from "react-router";
import { HOME_DESCRIPTION, HOME_TITLE, SITE_NAME } from "../library/site-meta";

const canonicalOrigin = import.meta.env.VITE_SITE_URL?.replace(/\/$/, "");

export function canonicalPageUrl(pathname: string, pageOrigin: string, siteUrl = canonicalOrigin) {
  const origin = siteUrl ? new URL(siteUrl).origin : pageOrigin;
  return origin + (pathname.replace(/\/+$/, "") || "/");
}

type PublicPage = { title: string; url: string };
let publicPage: PublicPage | null = null;
const listeners = new Set<() => void>();

function publishPage(page: PublicPage | null) {
  publicPage = page;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function usePublicPage() {
  const { pathname } = useLocation();
  const page = useSyncExternalStore(subscribe, () => publicPage);
  return page?.url === canonicalPageUrl(pathname, location.origin) ? page : null;
}

/** Set a head tag's attribute, creating the tag if the page doesn't have it (the dev server's page). */
function setHead(selector: string, create: () => HTMLElement, attribute: string, value: string) {
  let element = document.head.querySelector<HTMLElement>(selector);
  if (!element) {
    element = create();
    document.head.append(element);
  }
  element.setAttribute(attribute, value);
}

const meta = (key: "name" | "property", value: string) => () => {
  const element = document.createElement("meta");
  element.setAttribute(key, value);
  return element;
};

/** Title, description, canonical link, share-preview tags and robots rule for the page being shown. */
function applyPageMeta(title: string, description: string, url: string, index: boolean) {
  document.title = title;
  setHead('meta[name="description"]', meta("name", "description"), "content", description);
  setHead('meta[property="og:site_name"]', meta("property", "og:site_name"), "content", SITE_NAME);
  setHead('meta[property="og:title"]', meta("property", "og:title"), "content", title);
  setHead('meta[property="og:description"]', meta("property", "og:description"), "content", description);
  setHead('meta[property="og:url"]', meta("property", "og:url"), "content", url);
  setHead('link[rel="canonical"]', () => Object.assign(document.createElement("link"), { rel: "canonical" }), "href", url);
  // Personal and app pages say "noindex" so search engines keep them out of results.
  if (index) document.head.querySelector('meta[name="robots"]')?.remove();
  else setHead('meta[name="robots"]', meta("name", "robots"), "content", "noindex");
}

/**
 * Sets the page's title, description, canonical link and share-preview tags while it's shown, and
 * puts the home page's back when leaving, so moving around the app never leaves another page's tags.
 * Pages that are personal or only make sense inside the app pass `{ index: false }`.
 */
export function usePageMeta(title: string, description: string, { index = true }: { index?: boolean } = {}) {
  const { pathname } = useLocation();
  useEffect(() => {
    const url = canonicalPageUrl(pathname, location.origin);
    applyPageMeta(title, description, url, index);
    publishPage(index ? { title, url } : null);
    return () => {
      publishPage(null);
      applyPageMeta(HOME_TITLE, HOME_DESCRIPTION, canonicalPageUrl("/", location.origin), true);
    };
  }, [title, description, index, pathname]);
}
