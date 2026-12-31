import { useEffect, useSyncExternalStore } from "react";
import { useLocation } from "react-router";
import {
  APP_HOME_DESCRIPTION,
  APP_HOME_TITLE,
  HOME_DESCRIPTION,
  HOME_TITLE,
  SITE_NAME,
  robotsContent,
} from "../library/practice-pages/site-meta";
import { IS_NATIVE } from "../platform";

const canonicalOrigin = import.meta.env.VITE_SITE_URL?.replace(/\/$/, "");

/** An absolute share-image URL when the site address is known, otherwise the path. */
export function shareImage(path: string) {
  return canonicalOrigin ? `${canonicalOrigin}${path}` : path;
}

export function canonicalPageUrl(
  pathname: string,
  pageOrigin: string,
  siteUrl = canonicalOrigin,
) {
  const origin = siteUrl ? new URL(siteUrl).origin : pageOrigin;
  return origin + (pathname.replace(/\/+$/, "") || "/");
}

type PublicPage = { title: string; url: string };
let publicPage: PublicPage | null = null;
const listeners = new Set<() => void>();

function publishPage(page: PublicPage | null) {
  publicPage = page;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePublicPage() {
  const { pathname } = useLocation();
  const page = useSyncExternalStore(subscribe, () => publicPage);
  return page?.url === canonicalPageUrl(pathname, location.origin)
    ? page
    : null;
}

/** Set a head tag's attribute, creating the tag if the page doesn't have it (the dev server's page). */
function setHead(
  selector: string,
  create: () => HTMLElement,
  attribute: string,
  value: string,
) {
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
function applyPageMeta(
  title: string,
  description: string,
  url: string,
  index: boolean,
) {
  document.title = title;
  setHead(
    'meta[name="description"]',
    meta("name", "description"),
    "content",
    description,
  );
  setHead(
    'meta[property="og:site_name"]',
    meta("property", "og:site_name"),
    "content",
    SITE_NAME,
  );
  setHead(
    'meta[property="og:title"]',
    meta("property", "og:title"),
    "content",
    title,
  );
  setHead(
    'meta[property="og:description"]',
    meta("property", "og:description"),
    "content",
    description,
  );
  setHead(
    'meta[property="og:url"]',
    meta("property", "og:url"),
    "content",
    url,
  );
  setHead(
    'link[rel="canonical"]',
    () => Object.assign(document.createElement("link"), { rel: "canonical" }),
    "href",
    url,
  );
  // Personal and app pages say "noindex" so search engines keep them out of results; public pages allow
  // large image previews, so search can show the page's picture as a thumbnail.
  setHead(
    'meta[name="robots"]',
    meta("name", "robots"),
    "content",
    robotsContent(index),
  );
}

/**
 * Sets the page's title, description, canonical link and share-preview tags while it's shown, and
 * puts the home page's back when leaving, so moving around the app never leaves another page's tags.
 * Pages that are personal or only make sense inside the app pass `{ index: false }`.
 */
export function usePageMeta(
  title: string,
  description: string,
  { index = true, image }: { index?: boolean; image?: string } = {},
) {
  const { pathname } = useLocation();
  useEffect(() => {
    const url = canonicalPageUrl(pathname, location.origin);
    applyPageMeta(title, description, url, index);
    const restoreImage = image ? applyPageImage(image) : null;
    publishPage(index ? { title, url } : null);
    return () => {
      publishPage(null);
      restoreImage?.();
      applyPageMeta(
        IS_NATIVE ? APP_HOME_TITLE : HOME_TITLE,
        IS_NATIVE ? APP_HOME_DESCRIPTION : HOME_DESCRIPTION,
        canonicalPageUrl("/", location.origin),
        true,
      );
    };
  }, [title, description, index, image, pathname]);
}

const IMAGE_TAGS = [
  ['meta[property="og:image"]', meta("property", "og:image")],
  ['meta[name="twitter:image"]', meta("name", "twitter:image")],
] as const;

/**
 * The page's own share and search picture (og:image, twitter:image), in place of the site's. Returns
 * a function that puts the previous ones back. Pictures of another size drop the 1200 × 630 size tags.
 */
function applyPageImage(image: string) {
  const community = /\/community-image\//.test(image);
  const sizeSelectors = [
    'meta[property="og:image:width"]',
    'meta[property="og:image:height"]',
  ] as const;
  const sizeBefore = sizeSelectors.map(
    (selector) =>
      document.head.querySelector(selector)?.getAttribute("content") ?? null,
  );
  const before = IMAGE_TAGS.map(
    ([selector]) =>
      document.head.querySelector(selector)?.getAttribute("content") ?? null,
  );
  const card =
    document.head
      .querySelector('meta[name="twitter:card"]')
      ?.getAttribute("content") ?? null;
  for (const [selector, create] of IMAGE_TAGS)
    setHead(selector, create, "content", image);
  setHead(
    'meta[name="twitter:card"]',
    meta("name", "twitter:card"),
    "content",
    "summary_large_image",
  );
  if (community) {
    for (const selector of sizeSelectors)
      document.head.querySelector(selector)?.remove();
  } else {
    setHead(
      sizeSelectors[0],
      meta("property", "og:image:width"),
      "content",
      "1200",
    );
    setHead(
      sizeSelectors[1],
      meta("property", "og:image:height"),
      "content",
      "630",
    );
  }
  return () => {
    IMAGE_TAGS.forEach(([selector], i) => {
      const value = before[i];
      if (value)
        document.head.querySelector(selector)?.setAttribute("content", value);
      else document.head.querySelector(selector)?.remove();
    });
    if (card)
      document.head
        .querySelector('meta[name="twitter:card"]')
        ?.setAttribute("content", card);
    sizeSelectors.forEach((selector, i) => {
      const value = sizeBefore[i];
      if (value)
        setHead(
          selector,
          meta(
            "property",
            selector.includes("width") ? "og:image:width" : "og:image:height",
          ),
          "content",
          value,
        );
      else document.head.querySelector(selector)?.remove();
    });
  };
}
