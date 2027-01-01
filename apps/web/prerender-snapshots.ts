/**
 * Second pre-render step, run after the production build (scripts/build-prod.mjs):
 *   tsx apps/web/prerender-snapshots.ts <dist dir> <site URL>
 *
 * Opens the built app in headless Chromium, renders each public page the way a visitor's browser
 * would, and saves the result as that page's HTML, so search engines and link previews get the real
 * text and links before any JavaScript runs (static pre-rendering: the search benefit of server
 * rendering without a server). It covers the home page, About, Guides, Templates, Terms, Privacy, the Community list and
 * every built-in tool's practice page, and every published community tool.
 * Community tools too thin to be useful in search are marked noindex and left out of the sitemap.
 * It also writes llms.txt, a plain-text map of the public pages for AI search (llmstxt.org).
 *
 * It also writes the shells the hosting rewrites serve (firebase.json):
 * - shell.html: public pages that aren't pre-rendered (community tools published after the build);
 * - app.html: personal and app-only pages, marked noindex;
 * - 404.html: any other address, served with a real 404 status, also noindex.
 * Each shell starts the full app, so every address still works for people.
 */
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { GUIDE_DATES } from "./src/guides/dates";
import { GUIDE_SLUGS } from "./src/guides/slugs";
import { TOOL_GUIDES, toolGuidePath } from "./src/guides/tools/tool-guides";
import { chromium } from "@playwright/test";
import {
  communityJsonLd,
  dateModified,
  fillShell,
  headTags,
  homeJsonLd,
  llmsTxt,
  pageImagePath,
  practiceJsonLd,
  primaryImage,
  pageChanged,
  siteOrganization,
  sitemapEntry,
  toolGuideJsonLd,
  canHeadStart,
  headStartMessage,
  pageScripts,
  sitemapUrl,
  withHeadStart,
  type CommunityFacts,
  type HeadStartFacts,
} from "./prerender.ts";
import {
  communityRead,
  communityToolGone,
  communityToolUnread,
  liveRead,
  UnreadError,
} from "./live-read.ts";
import { llmsFullTxt } from "./llms.ts";
import { sandboxAddress } from "@practice-lab/sdk/source";
import { ABOUT_FAQ, GUIDES_FAQ } from "./src/app/credits/public-faq.ts";
import {
  HOME_DESCRIPTION,
  HOME_TITLE,
  PAGE_ART,
  PRACTICE_PAGES,
  guideArt,
} from "./src/library/practice-pages/seo.ts";
import {
  ABOUT_DETAIL,
  COMMUNITY_DETAIL,
  GUIDES_DETAIL,
  PRIVACY_DETAIL,
  TEMPLATES_DETAIL,
  TERMS_DETAIL,
  guideDetail,
} from "./src/library/practice-pages/search-details.ts";
import {
  EMPTY_TEMPLATE_STATUS,
  fetchTemplateStatus,
  templateListed,
  templateState,
} from "../../templates/catalog-status.ts";

const [distArg, siteArg] = process.argv.slice(2);
if (!distArg || !siteArg) {
  console.error(
    "Usage: tsx apps/web/prerender-snapshots.ts <dist dir> <site URL>",
  );
  process.exit(1);
}
const dist = resolve(distArg);
const site = siteArg.replace(/\/$/, "");
/** Where tools run (deploy.json's sandboxOrigin); without it, practice pages get no head start. */
const sandbox = process.env.VITE_SANDBOX_ORIGIN;
/** The media query sandbox/controller.ts asks before it tells a tool it is on a phone. */
const PANEL_PHONE = "(max-width: 520px)";
/** The sandbox page's address: its host strips .html (sandbox/offline-sandbox.ts, sandboxPage). */
const sandboxPage = (origin: string) =>
  origin.startsWith("https:") ? "/run" : "/run.html";
/** PRERENDER_ONLY="/practice" keeps to the pages below it: the speed checks need no others. */
const only = process.env.PRERENDER_ONLY;
const shell = readFileSync(join(dist, "index.html"), "utf8");
const PAGE_META = /<!-- page-meta -->[\s\S]*?<!-- \/page-meta -->/;

/**
 * Templates admins hid or deleted on the live site (templates/catalog-status.ts), read from the
 * project in .firebaserc: a hidden one's page is still pre-rendered but noindex and out of the sitemap
 * and llms.txt; a deleted one isn't pre-rendered (the app sends its address to /templates). Not being able
 * to read it stops the build: "nothing is hidden" would publish the hidden ones. Without a project (the
 * speed and layout checks) nothing is hidden, and nothing is asked.
 */
const firebaseProject = (): string => {
  try {
    return (
      process.env.PRERENDER_FIREBASE_PROJECT ??
      JSON.parse(readFileSync(resolve(".firebaserc"), "utf8")).projects.default
    );
  } catch {
    return "";
  }
};
const project = firebaseProject();
const catalog = project
  ? (await liveRead(
      "which templates are hidden",
      () => fetchTemplateStatus(project),
      (status) => status === null,
    ))!
  : EMPTY_TEMPLATE_STATUS;
if (catalog.hidden.length || catalog.deleted.length)
  console.log(
    `Templates hidden: ${catalog.hidden.join(", ") || "none"}; deleted: ${catalog.deleted.join(", ") || "none"}.`,
  );
const listedPractice = PRACTICE_PAGES.filter((p) =>
  templateListed(catalog, p.file),
);

type PageMeta = { title: string; description: string; url: string };

function faqJsonLd(
  meta: PageMeta,
  detail: string,
  type: "AboutPage" | "CollectionPage",
  entries: { question: string; answer: string }[],
  image?: string,
) {
  return {
    "@context": "https://schema.org",
    "@type": [type, "FAQPage"],
    name: meta.title,
    description: detail,
    abstract: meta.description,
    url: meta.url,
    ...(image
      ? { image, primaryImageOfPage: primaryImage(image, meta.title) }
      : {}),
    mainEntity: entries.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
}

/** Public pages rendered from the app, with the structured data each one describes. */
const PAGE_LIST: {
  path: string;
  jsonLd?: (meta: PageMeta) => object;
  noindex?: boolean;
}[] = [
  { path: "/", jsonLd: () => homeJsonLd(site) },
  {
    path: "/about",
    jsonLd: (meta) =>
      faqJsonLd(
        meta,
        ABOUT_DETAIL,
        "AboutPage",
        Object.values(ABOUT_FAQ),
        `${site}${PAGE_ART.about}`,
      ),
  },
  {
    path: "/guides",
    jsonLd: (meta) =>
      faqJsonLd(
        meta,
        GUIDES_DETAIL,
        "CollectionPage",
        GUIDES_FAQ,
        `${site}${PAGE_ART.guides}`,
      ),
  },
  ...GUIDE_SLUGS.map((slug) => ({
    path: `/guides/${slug}`,
    jsonLd: ({ title, description, url }: PageMeta) => ({
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: title.split(" · ")[0],
      description: guideDetail(slug),
      abstract: description,
      url,
      image: `${site}${guideArt(slug)}`,
      datePublished: GUIDE_DATES[slug].published,
      dateModified: GUIDE_DATES[slug].updated,
      author: siteOrganization(site),
      publisher: siteOrganization(site),
    }),
  })),
  // The guide to each tool, kept out of search with its tool when an admin hides that.
  ...TOOL_GUIDES.filter(
    ({ file }) => templateState(catalog, file) !== "deleted",
  ).map((guide) => ({
    path: toolGuidePath(guide),
    jsonLd: () => toolGuideJsonLd(guide, site),
    noindex: !templateListed(catalog, guide.file),
  })),
  {
    path: "/accuracy",
    jsonLd: ({ title, description, url }: PageMeta) => ({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url,
      image: `${site}${PAGE_ART.accuracy}`,
      primaryImageOfPage: primaryImage(`${site}${PAGE_ART.accuracy}`, title),
      ...dateModified("/accuracy"),
    }),
  },
  {
    path: "/pricing",
    jsonLd: ({ title, description, url }: PageMeta) => ({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url,
      image: `${site}${PAGE_ART.pricing}`,
      primaryImageOfPage: primaryImage(`${site}${PAGE_ART.pricing}`, title),
      ...dateModified("/pricing"),
    }),
  },
  {
    path: "/terms",
    jsonLd: ({ title, description, url }: PageMeta) => ({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description: TERMS_DETAIL,
      abstract: description,
      url,
      ...dateModified("/terms"),
    }),
  },
  {
    path: "/privacy",
    jsonLd: ({ title, description, url }: PageMeta) => ({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description: PRIVACY_DETAIL,
      abstract: description,
      url,
      ...dateModified("/privacy"),
    }),
  },
  {
    path: "/community",
    jsonLd: ({ title, description, url }) => ({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description: COMMUNITY_DETAIL,
      abstract: description,
      url,
      image: `${site}${PAGE_ART.community}`,
      primaryImageOfPage: primaryImage(`${site}${PAGE_ART.community}`, title),
    }),
  },
  {
    path: "/templates",
    jsonLd: ({ title, description, url }) => ({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description: TEMPLATES_DETAIL,
      abstract: description,
      url,
      image: `${site}${PAGE_ART.templates}`,
      primaryImageOfPage: primaryImage(`${site}${PAGE_ART.templates}`, title),
    }),
  },
  // One page per built-in tool.
  ...PRACTICE_PAGES.filter(
    (p) => templateState(catalog, p.file) !== "deleted",
  ).map((p) => ({
    path: `/practice/${p.slug}`,
    jsonLd: () => practiceJsonLd(p, site),
    noindex: templateState(catalog, p.file) !== "listed",
  })),
];
/** Each page's own picture, the same one its sitemap entry lists (pageImagePath). */
const PAGES = PAGE_LIST.map((entry) => {
  const image = pageImagePath(entry.path);
  return { ...entry, image: image ? `${site}${image}` : undefined };
});

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml",
  ".txt": "text/plain",
  ".woff2": "font/woff2",
};

/** Serves the build like the hosting does, with the plain shell for every app address. */
function serve(): Promise<{ origin: string; close: () => void }> {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(
      new URL(request.url ?? "/", "http://x").pathname,
    );
    const file = normalize(join(dist, path));
    if (file.startsWith(dist) && existsSync(file) && statSync(file).isFile()) {
      response.writeHead(200, {
        "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
      });
      createReadStream(file).pipe(response);
    } else {
      response.writeHead(200, { "Content-Type": TYPES[".html"] });
      response.end(shell);
    }
  });
  return new Promise((done) =>
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string")
        throw new Error("No server address");
      // "localhost", not 127.0.0.1: Firebase sign-in allows localhost by default.
      done({
        origin: `http://localhost:${address.port}`,
        close: () => server.close(),
      });
    }),
  );
}

interface Snapshot {
  title: string;
  description: string;
  /** The page's own og:image when it sets one (a community tool with a picture), else empty. */
  image: string;
  html: string;
  links: string[];
  /** A community tool page's data-* attributes (see CommunityToolPage), else null. */
  entry: Record<string, string> | null;
  /** Every stylesheet the page had loaded, its lazily loaded page code's included (pageStyles). */
  styles: string[];
  /** The font files it loaded (fontPreloads). */
  fonts: string[];
  /** The scripts it had loaded when it first drew itself (pageScripts), later and idle ones left out. */
  scripts: string[];
  /** The message its tool was started with (sandbox/head-start.ts), where the page runs one. */
  start: HeadStartFacts["start"] | null;
}

/** In the page before its scripts: note what it has loaded as it draws, and how it starts its tool. */
const WATCH_START = `(() => {
  const scripts = () => performance.getEntriesByType("resource")
    .map((entry) => new URL(entry.name))
    .filter((url) => url.origin === location.origin && url.pathname.endsWith(".js"))
    .map((url) => url.pathname);
  window.__toolStart = (init) => {
    window.__toolStart = undefined;
    window.__start = JSON.parse(JSON.stringify({ ...init, tool: { manifest: init.tool.manifest } }));
    window.__scripts = scripts();
  };
  new MutationObserver((_changes, observer) => {
    if (!document.querySelector("#root main")) return;
    observer.disconnect();
    window.__scripts ??= scripts();
  }).observe(document, { childList: true, subtree: true });
})()`;

async function snapshot(
  browser: import("@playwright/test").Browser,
  url: string,
): Promise<Snapshot> {
  const page = await browser.newPage();
  await page.addInitScript(WATCH_START);
  try {
    await page.goto(url, { waitUntil: "load" });
    await page.waitForSelector("#root main", { timeout: 15_000 });
    // Wait for loading messages to go and the page to stop changing. (The in-page code is a string:
    // tsx would otherwise add helpers to it that don't exist in the browser.)
    await page.evaluate(`new Promise((done) => {
      const started = Date.now();
      let last = Date.now();
      const observer = new MutationObserver(() => { last = Date.now(); });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
      (function check() {
        // The Community list shows 24 cards at a time: open them all, so every tool's page is pre-rendered.
        const more = document.querySelector('[data-testid="community-more"]');
        if (more && Date.now() - started < 15000) { more.click(); last = Date.now(); }
        // A Community tool's page has a loading state of its own, which also holds a failed read's Retry.
        const loading = [...document.querySelectorAll("#root main p")].some((p) => p.textContent.trim() === "Loading…")
          || (document.querySelector('[data-testid="community-tool-loading"]') && !document.querySelector('[data-testid="community-load-failed"]'));
        if ((!loading && Date.now() - last > 1000) || Date.now() - started > 15000) {
          observer.disconnect();
          done();
        } else setTimeout(check, 100);
      })();
    })`);
    return await page.evaluate<Snapshot>(`(() => {
      const root = document.getElementById("root").cloneNode(true);
      // Tool frames and scripts start when the app does; the snapshot only needs the text and links.
      root.querySelectorAll("iframe, script").forEach((element) => element.remove());
      // The engravings (art/engraved.ts) are files of their own. Phones hide them but would still download
      // them from here, so the app adds them, on larger screens only.
      root.querySelectorAll("svg.art use").forEach((element) => element.remove());
      // A tool page holds back what is under the tool until the tool's height is known; the snapshot shows it.
      root.querySelectorAll("[data-height-pending]").forEach((element) => element.removeAttribute("data-height-pending"));
      // Site banners depend on the visitor (what they dismissed) and on live data; the app draws them.
      root.querySelectorAll("[data-site-banner]").forEach((element) => element.remove());
      return {
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
        image: document.querySelector('meta[property="og:image"]')?.getAttribute("content") ?? "",
        html: root.innerHTML,
        links: [...document.querySelectorAll("#root a[href]")].map((a) => a.getAttribute("href")),
        // As site paths: Vite adds the lazily loaded ones with this server's address in front.
        styles: [...document.querySelectorAll('link[rel="stylesheet"]')]
          .map((link) => new URL(link.href, location.href))
          .filter((url) => url.origin === location.origin)
          .map((url) => url.pathname),
        fonts: performance.getEntriesByType("resource")
          .map((entry) => new URL(entry.name))
          .filter((url) => url.origin === location.origin && url.pathname.endsWith(".woff2"))
          .map((url) => url.pathname),
        scripts: window.__scripts ?? [],
        start: window.__start ?? null,
        entry: (() => {
          const article = document.querySelector('[data-testid="community-entry"]');
          return article ? { ...article.dataset } : null;
        })(),
      };
    })()`);
  } finally {
    await page.close();
  }
}

/** How a practice page starts its tool before the app has loaded, or null for any other page. */
function headStart(
  path: string,
  snap: Snapshot,
): Omit<HeadStartFacts, "app"> | null {
  const file = PRACTICE_PAGES.find((p) => path === `/practice/${p.slug}`)?.file;
  if (!file || !snap.start || !sandbox) return null;
  const source = readFileSync(resolve(`templates/${file}.html`), "utf8");
  if (!canHeadStart(source)) return null;
  const tool = snap.scripts.find((script) =>
    new RegExp(`^/assets/${file}-[\\w-]{8}\\.js$`).test(script),
  );
  if (!tool) throw new Error(`${path} started its tool without its file.`);
  return {
    scripts: pageScripts(shell, snap.scripts),
    fonts: [...new Set(snap.fonts)],
    tool,
    frame: sandboxAddress(new URL(sandboxPage(sandbox), sandbox).href, source),
    phone: PANEL_PHONE,
    start: headStartMessage(snap.start),
  };
}

function write(path: string, html: string) {
  const dir = path === "/" ? dist : join(dist, path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), html);
}

const page = (
  snap: Snapshot,
  path: string,
  jsonLd?: (meta: PageMeta) => object,
  image = `${site}/social/home.png`,
  noindex = false,
) => {
  const url = sitemapUrl(site, path);
  const meta = { title: snap.title, description: snap.description, url };
  return fillShell(
    shell,
    PAGE_META,
    headTags({ ...meta, image, jsonLd: jsonLd?.(meta), noindex }),
    snap.html,
    snap.styles,
    // A practice page's fonts and scripts are head-start.js's to ask for.
    headStart(path, snap) ? [] : snap.fonts,
    headStart(path, snap) ? [] : snap.scripts,
  );
};

const { origin, close } = await serve();
const browser = await chromium.launch({ args: ["--mute-audio"] });
try {
  const community: string[] = [];
  const guides: { path: string; title: string }[] = [];
  const published: CommunityFacts[] = [];
  for (const { path, jsonLd, image, noindex } of PAGES) {
    if (only && path !== "/" && !path.startsWith(only)) continue;
    const read = () => snapshot(browser, `${origin}${path}`);
    // An unread list would drop every published tool's page, and its place in the sitemap.
    const snap =
      project && path === "/community"
        ? await liveRead(
            "the Community tools",
            read,
            (s) => !communityRead(s.html),
          )
        : await read();
    if (!snap.html.includes("<h1"))
      throw new Error(
        `${path} rendered without a heading; is the build broken?`,
      );
    if (/^(Guide not|Not) found/.test(snap.title))
      throw new Error(
        `${path} rendered "Not found": does its template still exist?`,
      );
    const html = page(snap, path, jsonLd, image, noindex);
    const facts = headStart(path, snap);
    write(path, facts ? withHeadStart(html, facts) : html);
    console.log(`Pre-rendered ${path}: ${snap.title}`);
    if (path.startsWith("/guides") && !noindex)
      guides.push({
        path,
        title: snap.title.split(" · ")[0]!.split(" | ")[0]!,
      });
    if (path === "/community")
      community.push(
        ...new Set(
          snap.links.filter((href) => /^\/community\/[\w-]+$/.test(href)),
        ),
      );
  }

  for (const path of community) {
    // One tool that can't be read doesn't hold up a deploy (an unread list does): said, and left out until the next.
    const snap = await liveRead(
      path,
      () => snapshot(browser, `${origin}${path}`),
      (s) => communityToolUnread(s.html),
    ).catch((error: unknown) => {
      if (error instanceof UnreadError) return null;
      throw error;
    });
    if (!snap) {
      console.warn(
        `WARNING: couldn't read ${path} from the live site, so it has no page of its own and isn't in the sitemap until the next deploy.`,
      );
      continue;
    }
    if (communityToolGone(snap.html)) {
      console.log(`Skipped ${path}: it isn't published any more.`);
      continue;
    }
    // A tool built with AI has a picture of itself (served by the Worker); others keep the site's.
    const picture = /\/community-image\/[\w-]+\.jpg$/.test(snap.image)
      ? snap.image
      : undefined;
    // Without its data-* attributes every tool would quietly drop out of search; stop the build instead.
    if (!snap.entry)
      throw new Error(
        `${path} rendered without its community-entry details; did CommunityToolPage change?`,
      );
    const data = snap.entry;
    const facts: CommunityFacts = {
      path,
      title: snap.title.replace(/ \| Practice Lab community$/, ""),
      description: snap.description,
      // Thin pages stay up for people but are kept out of search (searchIndexable in services/community/community.ts).
      indexable: data.indexable === "true",
      category: data.category ?? "",
      instrument: data.instrument ?? "",
      level: data.level ?? "",
      version: data.version ?? "",
      published: data.published ?? "",
      updated: data.updated ?? "",
      ratingAverage: data.ratingAverage ?? "",
      ratingCount: data.ratingCount ?? "",
      owner: data.owner ?? "",
      image: picture,
    };
    published.push(facts);
    write(
      path,
      page(
        snap,
        path,
        () => communityJsonLd(facts, site),
        picture,
        !facts.indexable,
      ),
    );
    console.log(
      `Pre-rendered ${path}: ${snap.title}${facts.indexable ? "" : " (thin: noindex, not in the sitemap)"}`,
    );
  }

  // prerender.ts listed every practice page; take out the ones admins hid or deleted.
  {
    const sitemap = join(dist, "sitemap.xml");
    const gone = [
      ...PRACTICE_PAGES.filter((p) => !listedPractice.includes(p)).map(
        (p) => `/practice/${p.slug}`,
      ),
      ...TOOL_GUIDES.filter(({ file }) => !templateListed(catalog, file)).map(
        toolGuidePath,
      ),
    ].map((path) => `<loc>${sitemapUrl(site, path)}</loc>`);
    // A build with no site address has no sitemap (scripts/checks/speed/layout-shift-site.mjs).
    if (gone.length && existsSync(sitemap))
      writeFileSync(
        sitemap,
        readFileSync(sitemap, "utf8")
          .split("\n")
          .filter((line) => !gone.some((loc) => line.includes(loc)))
          .join("\n"),
      );
  }

  // The Community page also changes when a tool on it does: date it by the newest, if that is later.
  {
    const sitemap = join(dist, "sitemap.xml");
    const newest = published
      .map((tool) => tool.updated)
      .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day))
      .sort()
      .at(-1);
    const own = pageChanged("/community");
    if (newest && own && newest > own && existsSync(sitemap))
      writeFileSync(
        sitemap,
        readFileSync(sitemap, "utf8").replace(
          `<loc>${sitemapUrl(site, "/community")}</loc><lastmod>${own}</lastmod>`,
          `<loc>${sitemapUrl(site, "/community")}</loc><lastmod>${newest}</lastmod>`,
        ),
      );
  }

  // Published community tools join the sitemap that prerender.ts wrote, dated by their last update.
  const listed = published.filter((tool) => tool.indexable);
  if (listed.length) {
    const sitemap = join(dist, "sitemap.xml");
    const entries = listed
      .map((tool) =>
        sitemapEntry(
          site,
          tool.path,
          /^\d{4}-\d{2}-\d{2}$/.test(tool.updated) ? tool.updated : undefined,
          tool.image ? [tool.image] : [],
        ),
      )
      .join("\n");
    writeFileSync(
      sitemap,
      readFileSync(sitemap, "utf8").replace(
        "</urlset>",
        () => `${entries}\n</urlset>`,
      ),
    );
  }
  writeFileSync(
    join(dist, "llms.txt"),
    llmsTxt(site, { practice: listedPractice, guides, community: published }),
  );
  writeFileSync(
    join(dist, "llms-full.txt"),
    llmsFullTxt(site, { practice: listedPractice, guides }),
  );
  console.log(
    `Sitemap, llms.txt and llms-full.txt: ${listed.length} of ${published.length} community tools added.`,
  );
} finally {
  await browser.close();
  close();
}

// The shells. None has a canonical link; the app sets one for the page it shows.
const shellHead = (title: string, index: boolean) =>
  headTags({
    title,
    description: HOME_DESCRIPTION,
    image: `${site}/social/home.png`,
    noindex: !index,
  });
writeFileSync(
  join(dist, "shell.html"),
  shell.replace(PAGE_META, shellHead(HOME_TITLE, true)),
);
writeFileSync(
  join(dist, "app.html"),
  shell.replace(PAGE_META, shellHead("Practice Lab", false)),
);
writeFileSync(
  join(dist, "404.html"),
  shell.replace(PAGE_META, shellHead("Not found | Practice Lab", false)),
);
console.log("Wrote shell.html, app.html and 404.html");
