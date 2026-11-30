import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { HOME_DESCRIPTION, HOME_TITLE, PRACTICE_PAGES, SKILL_NAMES, relatedPages, type PracticePage } from "./src/library/seo.ts";

/**
 * Build step for search engines and link previews. After the app is built it writes:
 * - practice/{slug}/index.html for every built-in tool: the app shell with that page's title, meta
 *   description, canonical link, Open Graph tags, structured data and the page's text already in
 *   the HTML (the app replaces it when it starts);
 * - sitemap.xml and robots.txt when a site URL is set;
 * - the Cloudflare Web Analytics beacon in every page when a token is set (no cookies).
 */

interface Manifest {
  title: string;
  description?: string;
  instructions?: string;
}

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function manifests(templatesDir: string): Map<string, Manifest> {
  const result = new Map<string, Manifest>();
  for (const file of readdirSync(templatesDir).filter((f) => f.endsWith(".html"))) {
    const match = /<script\s+type=["']application\/lab-manifest["']\s*>([\s\S]*?)<\/script>/i.exec(readFileSync(join(templatesDir, file), "utf8"));
    if (match) result.set(file.replace(/\.html$/, ""), JSON.parse(match[1]!) as Manifest);
  }
  return result;
}

/** The address of a page on the live site, as used in canonical links and the sitemap. */
export const sitemapUrl = (site: string, path: string) => (path === "/" ? `${site}/` : `${site}${path}`);

/** The page's title, description, canonical link, share-preview tags and structured data. */
export function headTags(meta: { title: string; description: string; url?: string; image?: string; jsonLd?: object; noindex?: boolean }) {
  return [
    "<!-- page-meta -->",
    `<title>${escape(meta.title)}</title>`,
    `<meta name="description" content="${escape(meta.description)}" />`,
    meta.noindex ? `<meta name="robots" content="noindex" />` : "",
    meta.url ? `<link rel="canonical" href="${escape(meta.url)}" />` : "",
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Practice Lab" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:title" content="${escape(meta.title)}" />`,
    `<meta property="og:description" content="${escape(meta.description)}" />`,
    meta.url ? `<meta property="og:url" content="${escape(meta.url)}" />` : "",
    meta.image ? `<meta property="og:image" content="${escape(meta.image)}" />` : "",
    meta.image ? `<meta property="og:image:width" content="1200" />` : "",
    meta.image ? `<meta property="og:image:height" content="630" />` : "",
    meta.image ? `<meta property="og:image:alt" content="${escape(meta.title)}" />` : "",
    `<meta name="twitter:card" content="${meta.image ? "summary_large_image" : "summary"}" />`,
    meta.image ? `<meta name="twitter:image" content="${escape(meta.image)}" />` : "",
    // "<" is escaped so the JSON can't close the script element.
    meta.jsonLd ? `<script type="application/ld+json">${JSON.stringify(meta.jsonLd).replace(/</g, "\\u003c")}</script>` : "",
    "<!-- /page-meta -->",
  ].filter(Boolean).join("\n    ");
}

/** The page's text, in the same structure the app renders. */
function pageBody(page: PracticePage, manifest: Manifest) {
  const related = relatedPages(page).map((other) => `<li><a href="/practice/${other.slug}">${escape(other.title)}</a></li>`).join("");
  return `<main class="page tool-page practice-page">
      <div class="tool-head"><div>
        <p class="crumbs"><a href="/">Practice Lab</a> / ${escape(page.skills.map((s) => SKILL_NAMES[s]).join(" · "))}</p>
        <h1>${escape(page.title)}</h1>
        <p class="muted">${escape(page.description)}</p>
        <p class="muted small">Free, no account needed.</p>
      </div></div>
      ${manifest.instructions ? `<p class="instructions">${escape(manifest.instructions)}</p>` : ""}
      <div class="practice-copy">
        <section><h2>What it trains</h2><p>${escape(page.trains)}</p></section>
        <section><h2>Try this</h2><p>${escape(page.example)}</p></section>
        <section><h2>Related practice</h2><ul>${related}</ul></section>
        <section><h2>Need something different?</h2><p>Describe what you want to practice, or paste notes from a lesson, and Practice Lab builds a tool for it. <a href="/">Build your own</a>.</p></section>
      </div>
    </main>`;
}

export function publicPages(options: { templatesDir: string; siteUrl?: string; analyticsToken?: string }): Plugin {
  const site = options.siteUrl?.replace(/\/$/, "");
  return {
    name: "practice-lab:public-pages",
    apply: "build",
    transformIndexHtml(html) {
      let out = html.replace(/<title>[\s\S]*?<\/title>/, headTags({
        title: HOME_TITLE,
        description: HOME_DESCRIPTION,
        url: site ? `${site}/` : undefined,
        image: site ? `${site}/social/home.png` : undefined,
        jsonLd: { "@context": "https://schema.org", "@type": "WebSite", name: "Practice Lab", url: site ? `${site}/` : undefined, description: HOME_DESCRIPTION },
      }));
      if (options.analyticsToken) {
        const beacon = JSON.stringify({ token: options.analyticsToken, spa: true });
        out = out.replace("</body>", `  <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${escape(beacon)}'></script>\n  </body>`);
      }
      return out;
    },
    writeBundle(output) {
      const dir = output.dir!;
      const shell = readFileSync(join(dir, "index.html"), "utf8");
      const tools = manifests(options.templatesDir);
      // The home page's title and meta tags, replaced on each practice page.
      const homeHead = /<!-- page-meta -->[\s\S]*?<!-- \/page-meta -->/;
      mkdirSync(join(dir, "practice"), { recursive: true });
      for (const page of PRACTICE_PAGES) {
        const manifest = tools.get(page.file);
        if (!manifest) throw new Error(`Practice page ${page.slug} points to a missing template: ${page.file}`);
        const url = site ? `${site}/practice/${page.slug}` : undefined;
        const html = shell
          .replace(homeHead, headTags({
            title: `${page.title} | Practice Lab`,
            description: page.description,
            url,
            image: site ? `${site}/social/${page.slug}.png` : undefined,
            jsonLd: {
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "WebApplication",
                  name: page.title,
                  description: page.description,
                  url,
                  image: site ? `${site}/social/${page.slug}.png` : undefined,
                  applicationCategory: "EducationalApplication",
                  operatingSystem: "Any (web browser)",
                  isAccessibleForFree: true,
                  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
                },
                {
                  "@type": "BreadcrumbList",
                  itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Practice Lab", item: site ? `${site}/` : undefined },
                    { "@type": "ListItem", position: 2, name: page.title, item: url },
                  ],
                },
              ],
            },
          }))
          .replace('<div id="root"></div>', `<div id="root">${pageBody(page, manifest)}</div>`);
        // practice/{slug}/index.html: served at /practice/{slug} without a redirect.
        mkdirSync(join(dir, "practice", page.slug), { recursive: true });
        writeFileSync(join(dir, "practice", page.slug, "index.html"), html);
      }
      if (site) {
        // prerender-snapshots.ts adds the published community tools.
        const urls = ["/", "/about", "/community", ...PRACTICE_PAGES.map((page) => `/practice/${page.slug}`), "/terms", "/privacy"];
        writeFileSync(join(dir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${sitemapUrl(site, u)}</loc></url>`).join("\n")}\n</urlset>\n`);
        writeFileSync(join(dir, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
      }
    },
  };
}
