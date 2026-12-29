import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { GUIDE_SLUGS } from "./src/guides/slugs.ts";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import {
  APP_HOME_DESCRIPTION,
  APP_HOME_TITLE,
  HOME_DESCRIPTION,
  HOME_TITLE,
  PAGE_ART,
  PRACTICE_PAGES,
  SITE_NAME,
  guideArt,
  practiceImageSrc,
  robotsContent,
  type PracticePage,
} from "./src/library/seo.ts";
import { HOME_DETAIL, practiceDetail } from "./src/library/search-details.ts";
import { appStoreUrl, keyFacts, questionLines } from "./llms.ts";

/** The website's viewport, and the app's (prerender's `native` option). */
export const WEB_VIEWPORT = 'content="width=device-width, initial-scale=1"';
export const NATIVE_VIEWPORT =
  'content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"';

/**
 * Build step for search engines and link previews. It puts the home page's tags in the app shell and,
 * after the app is built, writes:
 * - sitemap.xml and robots.txt when a site URL is set;
 * - the Cloudflare Web Analytics beacon in every website page when a token is set (no cookies).
 *   The phone app's build never gets one, even if a token is set.
 * The public pages themselves, including each built-in tool's /practice/{slug}, are rendered from the
 * real app by prerender-snapshots.ts, so their HTML always matches the app's (scoped) styles.
 */

const escape = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** The address of a page on the live site, as used in canonical links and the sitemap. */
export const sitemapUrl = (site: string, path: string) =>
  path === "/" ? `${site}/` : `${site}${path}`;

const REPO = join(dirname(fileURLToPath(import.meta.url)), "../..");

/**
 * The day (YYYY-MM-DD) of the last commit that changed any of these repository paths, for a sitemap
 * <lastmod>. Undefined outside a git checkout, so the entry simply has no date rather than a wrong one.
 */
export function lastChanged(paths: string[]): string | undefined {
  try {
    return (
      execFileSync("git", ["log", "-1", "--format=%cs", "--", ...paths], {
        cwd: REPO,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim() || undefined
    );
  } catch {
    return undefined;
  }
}

/** The sitemap's opening tag, with the image extension (Google's image sitemaps) for <image:image> entries. */
export const SITEMAP_OPEN = `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`;

/**
 * The page's own picture (its og:image path), for its sitemap entry: the home, About, Guides, Community and
 * Templates art, each guide's and each built-in tool's. Pages that only borrow the site's picture (Pricing,
 * Terms, Privacy) have none. A community tool's picture comes from the pre-render instead.
 */
export function pageImagePath(path: string): string | undefined {
  const art: Record<string, string> = {
    "/": PAGE_ART.home,
    "/about": PAGE_ART.about,
    "/guides": PAGE_ART.guides,
    "/community": PAGE_ART.community,
    "/templates": PAGE_ART.templates,
  };
  if (art[path]) return art[path];
  const guide = /^\/guides\/([\w-]+)$/.exec(path);
  if (guide) return guideArt(guide[1]!);
  const practice = /^\/practice\/([\w-]+)$/.exec(path);
  const page = practice && PRACTICE_PAGES.find((p) => p.slug === practice[1]);
  return page ? practiceImageSrc(page) : undefined;
}

/**
 * One sitemap <url> entry, with an <image:image> for each of the page's pictures (absolute URLs, or paths
 * on the site), so search can pick the page's picture as its thumbnail.
 */
export const sitemapEntry = (
  site: string,
  path: string,
  lastmod?: string,
  images: string[] = [],
) =>
  `  <url><loc>${sitemapUrl(site, path)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}${images
    .map(
      (image) =>
        `<image:image><image:loc>${escape(image.startsWith("/") ? `${site}${image}` : image)}</image:loc></image:image>`,
    )
    .join("")}</url>`;

/** A sitemap entry for one of the site's own pages, with its picture when it has one. */
const ownPageEntry = (site: string, path: string, lastmod?: string) => {
  const image = pageImagePath(path);
  return sitemapEntry(site, path, lastmod, image ? [image] : []);
};

/**
 * The App Store id of the iPhone app, from its listing (`ios.url` in public/app-versions.json), for Safari's
 * Smart App Banner (phone app plan M16). Only the website is pre-rendered, so the app's own pages never carry it.
 */
const IOS_APP_ID = /\/id(\d+)/.exec(appStoreUrl() ?? "")?.[1];

/**
 * Safari's Smart App Banner on an indexable page: "Open" in the app when it's installed (the page's own
 * address, which the app opens as a universal link), else "Get" from the App Store. Safari alone shows it.
 */
export function appBannerTag(
  url: string | undefined,
  appId: string | null | undefined = IOS_APP_ID,
) {
  if (!appId) return "";
  const argument = url ? `, app-argument=${url}` : "";
  return `<meta name="apple-itunes-app" content="${escape(`app-id=${appId}${argument}`)}" />`;
}

/** The page's title, description, canonical link, share-preview tags and structured data. */
export function headTags(meta: {
  title: string;
  description: string;
  url?: string;
  image?: string;
  jsonLd?: object;
  noindex?: boolean;
}) {
  // The site's own share images are 1200 × 630; a community tool's picture is 800 × 420.
  const [width, height] =
    meta.image && /\/community-image\//.test(meta.image)
      ? [800, 420]
      : [1200, 630];
  return [
    "<!-- page-meta -->",
    `<title>${escape(meta.title)}</title>`,
    `<meta name="description" content="${escape(meta.description)}" />`,
    `<meta name="robots" content="${robotsContent(!meta.noindex)}" />`,
    meta.url ? `<link rel="canonical" href="${escape(meta.url)}" />` : "",
    meta.noindex ? "" : appBannerTag(meta.url),
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escape(SITE_NAME)}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:title" content="${escape(meta.title)}" />`,
    `<meta property="og:description" content="${escape(meta.description)}" />`,
    meta.url ? `<meta property="og:url" content="${escape(meta.url)}" />` : "",
    meta.image
      ? `<meta property="og:image" content="${escape(meta.image)}" />`
      : "",
    meta.image ? `<meta property="og:image:width" content="${width}" />` : "",
    meta.image ? `<meta property="og:image:height" content="${height}" />` : "",
    meta.image
      ? `<meta property="og:image:alt" content="${escape(meta.title)}" />`
      : "",
    `<meta name="twitter:card" content="${meta.image ? "summary_large_image" : "summary"}" />`,
    meta.image
      ? `<meta name="twitter:image" content="${escape(meta.image)}" />`
      : "",
    // "<" is escaped so the JSON can't close the script element.
    meta.jsonLd
      ? `<script type="application/ld+json">${JSON.stringify(meta.jsonLd).replace(/</g, "\\u003c")}</script>`
      : "",
    "<!-- /page-meta -->",
  ]
    .filter(Boolean)
    .join("\n    ");
}

/**
 * A page's main picture as a schema.org ImageObject, for `primaryImageOfPage`: with the page's og:image and
 * the max-image-preview robots rule, one of the signals Google uses to pick a result's thumbnail. The site's
 * own art is 1200 × 630; a community tool's picture is 800 × 420.
 */
export function primaryImage(url: string, caption?: string) {
  const [width, height] = /\/community-image\//.test(url)
    ? [800, 420]
    : [1200, 630];
  return {
    "@type": "ImageObject",
    url,
    contentUrl: url,
    width,
    height,
    ...(caption ? { caption } : {}),
  };
}

export function homeJsonLd(site?: string) {
  const url = site ? sitemapUrl(site, "/") : undefined;
  const alternateName = ["Practice Lab", "practicelabmusic.com"];
  const website = {
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName,
    description: HOME_DETAIL,
    abstract: HOME_DESCRIPTION,
  };
  if (!url) return { "@context": "https://schema.org", ...website };

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        ...website,
        "@id": `${url}#website`,
        url,
        publisher: { "@id": `${url}#organization` },
      },
      {
        "@type": "Organization",
        "@id": `${url}#organization`,
        name: SITE_NAME,
        alternateName,
        url,
        logo: `${url}icon-512.png`,
        // The iPhone app's listing, once public/app-versions.json has it (docs/plans/ai-search-discoverability.md).
        ...(appStoreUrl() ? { sameAs: [appStoreUrl()] } : {}),
      },
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: HOME_TITLE,
        isPartOf: { "@id": `${url}#website` },
        about: { "@id": `${url}#organization` },
        primaryImageOfPage: primaryImage(`${url}social/home.jpg`, SITE_NAME),
        mainEntity: { "@id": `${url}#app` },
      },
      {
        "@type": "WebApplication",
        "@id": `${url}#app`,
        name: SITE_NAME,
        url,
        description: HOME_DETAIL,
        abstract: HOME_DESCRIPTION,
        image: `${url}social/home.jpg`,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Any (web browser)",
        isAccessibleForFree: true,
        featureList: [
          "Build a custom music practice tool from a sentence",
          "Turn lesson notes into a practice plan",
          "Schedule timed routines on your practice calendar",
          "Play tools shared by other musicians",
          "Play built-in metronomes, ear trainers, rhythm drills and more",
        ],
        offers: {
          "@type": "Offer",
          name: "Free practice tools and limited hosted AI",
          price: "0",
          priceCurrency: "USD",
          description:
            "Built-in tools are free without an account. Signed-in musicians can use a limited free AI allowance when available. Optional paid credits cover additional hosted AI.",
          url,
        },
      },
    ],
  };
}

/** Structured data for a built-in tool's practice page: the app itself, and where it sits on the site. */
export function practiceJsonLd(page: PracticePage, site: string) {
  const url = `${site}/practice/${page.slug}`;
  const image = `${site}${practiceImageSrc(page)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: page.title,
        isPartOf: { "@id": `${site}/#website` },
        primaryImageOfPage: primaryImage(image, page.title),
        mainEntity: { "@id": `${url}#app` },
      },
      {
        "@type": "WebApplication",
        "@id": `${url}#app`,
        name: page.title,
        description: practiceDetail(page.file),
        abstract: page.description,
        url,
        image: {
          "@type": "ImageObject",
          url: image,
          width: 1200,
          height: 630,
          caption: page.title,
        },
        applicationCategory: "EducationalApplication",
        operatingSystem: "Any (web browser)",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        // Which site makes it, so a tool page alone says it is part of Practice Lab Music.
        publisher: {
          "@type": "Organization",
          "@id": `${site}/#organization`,
          name: SITE_NAME,
          url: `${site}/`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: SITE_NAME,
            item: `${site}/`,
          },
          { "@type": "ListItem", position: 2, name: page.title, item: url },
        ],
      },
    ],
  };
}

/** What the pre-render reads from a community tool's page (its data-* attributes; see CommunityToolPage). */
export interface CommunityFacts {
  path: string;
  title: string;
  description: string;
  indexable: boolean;
  category: string;
  instrument: string;
  level: string;
  version: string;
  /** YYYY-MM-DD. */
  published: string;
  updated: string;
  ratingAverage: string;
  ratingCount: string;
  /** The publisher's name as the page shows it ("by …"); "" when unknown. */
  owner?: string;
  /** The tool's own picture (served by the Worker), when it has one. */
  image?: string;
}

/** Fewest ratings before a tool's average goes into its structured data, so one rating isn't shown as a verdict. */
export const MIN_RATINGS_FOR_STRUCTURED_DATA = 3;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Structured data for a published community tool: the app, with its category, who it's for, dates and
 * (only with enough real ratings) its average out of 10, the publisher's name as the page shows it (Bryan,
 * 7 December), and where it sits on the site.
 */
export function communityJsonLd(tool: CommunityFacts, site: string) {
  const url = sitemapUrl(site, tool.path);
  const count = Number(tool.ratingCount);
  const average = Number(tool.ratingAverage);
  const rated =
    tool.ratingAverage !== "" &&
    Number.isInteger(count) &&
    count >= MIN_RATINGS_FOR_STRUCTURED_DATA &&
    average >= 1 &&
    average <= 10;
  const audience = [tool.instrument, tool.level].filter(Boolean).join(", ");
  const owner = tool.owner?.trim();
  return {
    "@context": "https://schema.org",
    "@graph": [
      ...(tool.image
        ? [
            {
              "@type": "WebPage",
              "@id": `${url}#webpage`,
              url,
              name: tool.title,
              primaryImageOfPage: primaryImage(tool.image, tool.title),
              mainEntity: { "@id": `${url}#app` },
            },
          ]
        : []),
      {
        "@type": "WebApplication",
        ...(tool.image ? { "@id": `${url}#app` } : {}),
        name: tool.title,
        description: tool.description,
        url,
        applicationCategory: "EducationalApplication",
        applicationSubCategory: tool.category || undefined,
        operatingSystem: "Any (web browser)",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        ...(/^\d+$/.test(tool.version)
          ? { softwareVersion: tool.version }
          : {}),
        ...(DAY.test(tool.published) ? { datePublished: tool.published } : {}),
        ...(DAY.test(tool.updated) ? { dateModified: tool.updated } : {}),
        ...(audience
          ? { audience: { "@type": "Audience", audienceType: audience } }
          : {}),
        ...(owner ? { author: { "@type": "Person", name: owner } } : {}),
        ...(tool.image ? { image: tool.image, screenshot: tool.image } : {}),
        ...(rated
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: Math.round(average * 10) / 10,
                ratingCount: count,
                bestRating: 10,
                worstRating: 1,
              },
            }
          : {}),
        isPartOf: {
          "@type": "CollectionPage",
          name: "Community tools",
          url: `${site}/community`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: SITE_NAME,
            item: `${site}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Community tools",
            item: `${site}/community`,
          },
          { "@type": "ListItem", position: 3, name: tool.title, item: url },
        ],
      },
    ],
  };
}

/**
 * /llms.txt (https://llmstxt.org): a plain-text map of the site for AI assistants and AI search, with
 * one line per public page they can quote. Only indexable community tools are listed.
 */
export function llmsTxt(
  site: string,
  options: {
    practice: PracticePage[];
    guides: { path: string; title: string }[];
    community: CommunityFacts[];
  },
) {
  const line = (title: string, path: string, description?: string) =>
    `- [${title.replace(/[[\]]/g, "")}](${sitemapUrl(site, path)})${description ? `: ${description.replace(/\s+/g, " ").trim()}` : ""}`;
  const community = options.community.filter((tool) => tool.indexable);
  return [
    `# ${SITE_NAME}`,
    "",
    `> ${HOME_DESCRIPTION}`,
    "",
    `${SITE_NAME} is a free, browser-based practice lab for musicians. The built-in tools below open with no account and keep progress in the browser. Musicians can also build their own tools from a sentence with AI, and share them with the community. Every tool runs in a sandbox and, when it uses the microphone, receives pitch and timing from the app, never the raw audio.`,
    "",
    // Quotable facts (a detail list, before the first section, as llmstxt.org allows) and a
    // question-to-page map for assistants (llms.ts).
    "Key facts:",
    "",
    ...keyFacts(options.practice.length).map((fact) => `- ${fact}`),
    "",
    "## Looking for…",
    "",
    ...questionLines(options.practice, line),
    "",
    "## Site",
    "",
    line("Home", "/", HOME_DESCRIPTION),
    line(
      "About",
      "/about",
      "What Practice Lab Music is, how data is handled, and how to get in touch.",
    ),
    line("All free practice tools", "/templates"),
    line(
      "Community tools",
      "/community",
      "Practice tools other musicians built and shared, rated out of 10.",
    ),
    line(
      "How accurate Practice Lab is",
      "/accuracy",
      "Measured accuracy of the tuner and the timing tools, how it was measured, and what the numbers leave out.",
    ),
    line(
      "Pricing",
      "/pricing",
      "Practicing is free. An account adds free AI tool builds, and optional credit packs pay for more.",
    ),
    line(
      "Full descriptions of every tool",
      "/llms-full.txt",
      "The same site in more detail, for AI assistants.",
    ),
    "",
    "## Free practice tools",
    "",
    ...options.practice.map((page) =>
      line(page.title, `/practice/${page.slug}`, page.description),
    ),
    "",
    "## Guides",
    "",
    ...options.guides.map((guide) => line(guide.title, guide.path)),
    ...(community.length
      ? [
          "",
          "## Community tools",
          "",
          ...community.map((tool) =>
            line(tool.title, tool.path, tool.description),
          ),
        ]
      : []),
    "",
    "## Optional",
    "",
    line("Terms of use", "/terms"),
    line("Privacy policy", "/privacy"),
    "",
  ].join("\n");
}

/**
 * The app shell with a page's head tags and pre-rendered markup in place. The replacements are
 * functions, so `$&`, `` $` `` or `$'` in a page's text (a community tool's title, say) stays literal
 * instead of being read as a replacement pattern.
 */
export function fillShell(
  shell: string,
  pageMeta: RegExp,
  head: string,
  root: string,
  styles: string[] = [],
  fonts: string[] = [],
  scripts: string[] = [],
) {
  return shell
    .replace(pageMeta, () => head)
    .replace(
      "</head>",
      () =>
        `${pageStyles(shell, styles)}${fontPreloads(fonts)}${pageScripts(
          shell,
          scripts,
        )
          .map(
            (href) => `<link rel="modulepreload" crossorigin href="${href}">`,
          )
          .join("")}</head>`,
    )
    .replace('<div id="root"></div>', () => `<div id="root">${root}</div>`);
}

/** What a practice page tells head-start.js: how the app itself starts this tool for someone new. */
export interface HeadStartFacts {
  /** The app's entry script, and the files this page loads beside it. */
  app: string;
  scripts: string[];
  /** The fonts it draws with (fontPreloads), left until the tool plays. */
  fonts: string[];
  /** The tool's file (a module whose default export is its source). */
  tool: string;
  /** The sandbox page the tool runs in. */
  frame: string;
  /** The media query for a phone (sandbox/controller.ts). */
  phone: string;
  /** The app's start message, its tool without the HTML. */
  start: { tool: { manifest: unknown } } & Record<string, unknown>;
}

/**
 * Whether a tool may start before the app. Not one that asks whether the app's note service is there (Song Studio):
 * only the running app knows, a moment later each time, and a tool told otherwise would be started again.
 */
export const canHeadStart = (source: string) =>
  !source.includes("canHearParts");

/** The recorded start message without what changes from one visit to the next (sandbox/head-start.ts). */
export function headStartMessage(start: HeadStartFacts["start"]) {
  const { mediaParts: _service, ...message } = start;
  return message as HeadStartFacts["start"];
}

const ENTRY_SCRIPT =
  /\s*<script type="module" crossorigin src="(\/assets\/[\w.-]+\.js)"><\/script>/;

/** head-start.js as it goes in the page. The same text every time: the CSP names its hash. */
export const headStartScript = () =>
  readFileSync(new URL("./head-start.js", import.meta.url), "utf8")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\n\s*/g, "\n")
    .trim();

/** A practice page that starts its tool before the app: head-start.js loads the app instead of the page. */
export function withHeadStart(
  html: string,
  facts: Omit<HeadStartFacts, "app">,
): string {
  const app = ENTRY_SCRIPT.exec(html)?.[1];
  if (!app) throw new Error("The page has no app script to start later.");
  const json = JSON.stringify({ app, ...facts }).replace(/</g, "\\u003c");
  const origin = new URL(facts.frame).origin;
  // Ahead of the stylesheets: a script after one waits for it.
  const first = html.indexOf('<link rel="stylesheet"');
  const at = first < 0 ? html.indexOf("</head>") : first;
  const start = `<link rel="preconnect" href="${escape(origin)}"><script type="application/json" id="head-start">${json}</script><script>${headStartScript()}</script>`;
  return (html.slice(0, at) + start + html.slice(at)).replace(ENTRY_SCRIPT, "");
}

/** The scripts a page loads after the app's entry has run, asked for beside it. */
export function pageScripts(html: string, hrefs: string[]) {
  return [...new Set(hrefs)]
    .filter((href) => /^\/assets\/[\w.-]+\.js$/.test(href))
    .filter((href) => !html.includes(`src="${href}"`));
}

/**
 * The font files the page drew with, fetched from the start alongside its CSS, so its text is usually
 * drawn in them at once instead of moving when they swap in (layout shift on the home page: 0.025 to
 * 0.057). Only the build's own .woff2 files.
 */
export function fontPreloads(hrefs: string[]) {
  return [...new Set(hrefs)]
    .filter((href) => /^\/assets\/[\w.-]+\.woff2$/.test(href))
    .map(
      (href) =>
        `<link rel="preload" as="font" type="font/woff2" crossorigin href="${href}">`,
    )
    .join("");
}

/**
 * The page's own stylesheets for its pre-rendered HTML (layout shift, docs/plans/layout-shift-e1.md):
 * each page's CSS comes with its lazily loaded code, so without these the pre-rendered page is drawn
 * with the shared styles only and jumps when the app starts (a tool box 99 px tall became 600 px).
 * Only the build's own files that the shell doesn't already link, in the order the app loaded them.
 * Vite's loader finds them already in the head and doesn't add them twice.
 */
export function pageStyles(shell: string, hrefs: string[]) {
  return [...new Set(hrefs)]
    .filter((href) => /^\/assets\/[\w.-]+\.css$/.test(href))
    .filter((href) => !shell.includes(`href="${href}"`))
    .map((href) => `<link rel="stylesheet" crossorigin href="${href}">`)
    .join("");
}

export function publicPages(options: {
  templatesDir: string;
  siteUrl?: string;
  analyticsToken?: string;
  native?: boolean;
}): Plugin {
  const site = options.siteUrl?.replace(/\/$/, "");
  return {
    name: "practice-lab:public-pages",
    apply: "build",
    transformIndexHtml(html) {
      let out = html.replace(/<title>[\s\S]*?<\/title>/, () =>
        headTags({
          // The iOS and Android app has no AI builder, so its page head doesn't promise one.
          title: options.native ? APP_HOME_TITLE : HOME_TITLE,
          description: options.native ? APP_HOME_DESCRIPTION : HOME_DESCRIPTION,
          url: site ? `${site}/` : undefined,
          image: site ? `${site}/social/home.jpg` : undefined,
          jsonLd: homeJsonLd(site),
        }),
      );
      // The app draws edge to edge, under the status bar and home bar; the page pads itself with
      // env(safe-area-inset-*). It doesn't pinch-zoom like a web page either (iOS's own Zoom, in
      // Accessibility settings, still magnifies everything). The website keeps the browser's default.
      if (options.native) out = out.replace(WEB_VIEWPORT, NATIVE_VIEWPORT);
      // spa: client-side route changes count as page views. The phone app's privacy
      // labels say it collects no usage data, so a token there is ignored.
      if (options.analyticsToken && !options.native) {
        const beacon = JSON.stringify({
          token: options.analyticsToken,
          spa: true,
        });
        out = out.replace(
          "</body>",
          `  <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${escape(beacon)}'></script>\n  </body>`,
        );
      }
      return out;
    },
    writeBundle(output) {
      const dir = output.dir!;
      if (site) {
        // prerender-snapshots.ts adds the published community tools.
        // Each page is dated by the last commit that changed what it shows: a practice page by its
        // template and copy, the rest by the app's source.
        const appChanged = lastChanged(["apps/web/src"]);
        const entries = [
          ...[
            "/",
            "/about",
            "/accuracy",
            "/pricing",
            "/community",
            "/templates",
          ].map((path) => ownPageEntry(site, path, appChanged)),
          ...PRACTICE_PAGES.map((page) =>
            ownPageEntry(
              site,
              `/practice/${page.slug}`,
              lastChanged([
                `templates/${page.file}.html`,
                "apps/web/src/library/seo.ts",
                "apps/web/src/library/practice-routes.ts",
              ]),
            ),
          ),
          ...["/guides", ...GUIDE_SLUGS.map((slug) => `/guides/${slug}`)].map(
            (path) =>
              ownPageEntry(site, path, lastChanged(["apps/web/src/guides"])),
          ),
          ...["/terms", "/privacy"].map((path) =>
            ownPageEntry(site, path, appChanged),
          ),
        ];
        writeFileSync(
          join(dir, "sitemap.xml"),
          `<?xml version="1.0" encoding="UTF-8"?>\n${SITEMAP_OPEN}\n${entries.join("\n")}\n</urlset>\n`,
        );
        writeFileSync(
          join(dir, "robots.txt"),
          `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`,
        );
      }
    },
  };
}
