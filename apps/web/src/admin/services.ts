import { ADS_LINKS } from "./advertising";

/**
 * Every outside service, tool and library Practice Lab is built and run with, for the admin
 * dashboard's Services section: what each is for, where its dashboards are, and whether this
 * build has it set up. Keep this list in step when a service is added or dropped.
 */

export interface ServiceLink {
  label: string;
  url: string;
}

export interface Service {
  name: string;
  group: ServiceGroup;
  /** What Practice Lab uses it for, in a sentence. */
  usedFor: string;
  links: ServiceLink[];
  /** Ids worth having at hand (project, form, measurement id…). */
  details?: string[];
  /** Whether this build is set up to use it; undefined when that can't be told from the app. */
  configured?: boolean;
  /** A public address to check from the browser (it should answer). */
  ping?: string;
  /** Set when it's only on an unmerged branch. */
  branch?: string;
}

export const SERVICE_GROUPS = [
  "Hosting and data",
  "AI",
  "Analytics and search",
  "Messages and code",
  "Payments",
  "Content and assets",
  "Libraries",
  "Building and testing",
] as const;
export type ServiceGroup = (typeof SERVICE_GROUPS)[number];

export interface ServiceConfig {
  firebaseProject: string;
  measurementId: string;
  siteUrl: string;
  sandboxOrigin: string;
  freeApi: string;
  formspreeForm: string;
  cloudflareAnalytics: boolean;
  repo: string;
}

const enc = encodeURIComponent;

export function servicesFor(config: ServiceConfig): Service[] {
  const p = config.firebaseProject;
  const fb = (path: string) =>
    `https://console.firebase.google.com/project/${p}/${path}`;
  const cf = (path: string) =>
    `https://dash.cloudflare.com/?to=/:account/${path}`;
  const site = config.siteUrl.replace(/\/$/, "");
  const gh = `https://github.com/${config.repo}`;
  const bing = (report: string) =>
    `https://www.bing.com/webmasters/${report}?siteUrl=${enc(site)}`;
  const npm = (name: string, usedFor: string): Service => ({
    name,
    group: "Libraries",
    usedFor,
    links: [{ label: "npm", url: `https://www.npmjs.com/package/${name}` }],
  });

  return [
    // ---------- hosting and data ----------
    {
      name: "Firebase Hosting",
      group: "Hosting and data",
      usedFor:
        "Serves the app and its pre-rendered public pages at the live domain.",
      links: [
        { label: "Hosting", url: fb("hosting/sites") },
        { label: "Project overview", url: fb("overview") },
      ],
      details: p ? [`Project: ${p}`, `Site: ${site}`] : undefined,
      configured: Boolean(p),
    },
    {
      name: "Firebase Authentication",
      group: "Hosting and data",
      usedFor: "Google sign-in for accounts.",
      links: [
        { label: "Users", url: fb("authentication/users") },
        { label: "Sign-in methods", url: fb("authentication/providers") },
        { label: "Authorized domains", url: fb("authentication/settings") },
      ],
      configured: Boolean(p),
    },
    {
      name: "Cloud Firestore",
      group: "Hosting and data",
      usedFor:
        "Accounts' tools, lessons, routines, calendar and settings, plus the community, reviews, reports and usage counters.",
      links: [
        { label: "Data", url: fb("firestore/databases/-default-/data") },
        { label: "Rules", url: fb("firestore/databases/-default-/rules") },
        { label: "Indexes", url: fb("firestore/databases/-default-/indexes") },
        { label: "Usage", url: fb("firestore/databases/-default-/usage") },
      ],
      configured: Boolean(p),
    },
    {
      name: "Google Cloud (billing for the Firebase project)",
      group: "Hosting and data",
      usedFor: "The billing account, budgets and quotas behind Firebase.",
      links: [
        {
          label: "Billing",
          url: `https://console.cloud.google.com/billing?project=${enc(p)}`,
        },
        {
          label: "Quotas",
          url: `https://console.cloud.google.com/iam-admin/quotas?project=${enc(p)}`,
        },
      ],
      configured: Boolean(p),
    },
    {
      name: "Cloudflare Pages",
      group: "Hosting and data",
      usedFor:
        "Serves the tool sandbox and the sampled sound library from a separate site, so tools are isolated from the app.",
      links: [
        { label: "Pages project", url: cf("pages/view/practice-lab-sandbox") },
        { label: "Sandbox", url: config.sandboxOrigin },
      ],
      details: [`Origin: ${config.sandboxOrigin}`],
      configured: /^https:/.test(config.sandboxOrigin),
      ping: `${config.sandboxOrigin}/sounds/ms-basic/manifest.json`,
    },
    {
      name: "Cloudflare Workers",
      group: "Hosting and data",
      usedFor:
        "The free-AI API (allowances, budget, streaming builds) and feedback issues.",
      links: [
        {
          label: "Worker",
          url: cf("workers/services/view/practice-lab-free/production"),
        },
        {
          label: "Logs",
          url: cf(
            "workers/services/view/practice-lab-free/production/observability/logs",
          ),
        },
      ],
      details: config.freeApi ? [`API: ${config.freeApi}`] : undefined,
      configured: Boolean(config.freeApi),
      ping: config.freeApi ? `${config.freeApi}/free/offer` : undefined,
    },
    {
      name: "Cloudflare D1",
      group: "Hosting and data",
      usedFor:
        "The Worker's database: free-AI usage, budgets, runs and feedback rate limits (and credits, on the payments branch).",
      links: [{ label: "Databases", url: cf("workers/d1") }],
      details: ["Database: practice-lab-free"],
      configured: Boolean(config.freeApi),
    },
    {
      name: "Cloudflare Realtime (TURN)",
      group: "Hosting and data",
      usedFor:
        "Relays live-lesson calls on networks that block direct peer-to-peer connections.",
      links: [{ label: "Realtime", url: cf("calls") }],
      branch: "feature/live-lessons",
    },

    // ---------- AI ----------
    {
      name: "OpenRouter",
      group: "AI",
      usedFor:
        "Every AI request (building tools, lesson cleanup, the planner), with the app's key for free AI or the musician's own key.",
      links: [
        { label: "Activity", url: "https://openrouter.ai/activity" },
        { label: "Credits", url: "https://openrouter.ai/settings/credits" },
        { label: "Keys", url: "https://openrouter.ai/settings/keys" },
        { label: "Models", url: "https://openrouter.ai/models" },
      ],
      configured: Boolean(config.freeApi),
    },

    // ---------- analytics and search ----------
    {
      name: "Google Analytics",
      group: "Analytics and search",
      usedFor:
        "Web traffic reporting on the live site (through Firebase), without ad signals.",
      links: [
        {
          label: "Analytics",
          url: "https://analytics.google.com/analytics/web/",
        },
        { label: "In Firebase", url: fb("analytics") },
      ],
      details: config.measurementId
        ? [`Measurement id: ${config.measurementId}`]
        : undefined,
      configured: Boolean(config.measurementId),
    },
    {
      name: "Google Search Console",
      group: "Analytics and search",
      usedFor:
        "Search indexing, the sitemap and search performance for the public pages.",
      links: [
        {
          label: "Search Console",
          url: `https://search.google.com/search-console?resource_id=${enc(`${site}/`)}`,
        },
        { label: "Sitemap", url: `${site}/sitemap.xml` },
        {
          label: "Indexing runbook",
          url: `${gh}/blob/main/docs/features/search-and-indexing.md`,
        },
      ],
      details: [`Property: ${site}/`],
      configured: true,
    },
    {
      name: "Bing Webmaster Tools",
      group: "Analytics and search",
      usedFor:
        "Check Bing crawl and indexing status, search performance, and citations across Microsoft Copilot and supported partners.",
      links: [
        { label: "Bing Sitemaps", url: bing("sitemaps") },
        { label: "URL Inspection", url: bing("urlinspection") },
        { label: "Search Performance", url: bing("searchperf") },
        { label: "AI Performance", url: bing("aiperformance") },
        { label: "Recommendations", url: bing("seoreports") },
        { label: "IndexNow", url: bing("indexnow") },
        { label: "Verification file", url: `${site}/BingSiteAuth.xml` },
        {
          label: "Bing runbook",
          url: `${gh}/blob/main/docs/features/search-and-indexing.md#bing-webmaster-tools`,
        },
      ],
      details: [
        `Property: ${site}/`,
        "Open the Bing reports for current status",
      ],
    },
    {
      name: "Rich Results Test and PageSpeed Insights",
      group: "Analytics and search",
      usedFor:
        "Checking the pre-rendered pages' structured data and speed after a deploy.",
      links: [
        {
          label: "Rich Results Test",
          url: `https://search.google.com/test/rich-results?url=${enc(`${site}/`)}`,
        },
        {
          label: "PageSpeed Insights",
          url: `https://pagespeed.web.dev/analysis?url=${enc(`${site}/`)}`,
        },
      ],
    },
    {
      name: "Cloudflare Web Analytics",
      group: "Analytics and search",
      usedFor:
        "Cookie-free page counts on the website, added when a token is set. The phone apps leave it out.",
      links: [{ label: "Web Analytics", url: cf("web-analytics") }],
      configured: config.cloudflareAnalytics,
    },
    {
      name: "Reddit Ads",
      group: "Analytics and search",
      usedFor:
        "The owner's Reddit Ads account for Practice Lab campaigns. Opening it is not approval to spend.",
      links: [
        {
          label: "Campaigns",
          url: "https://ads.reddit.com/account/k4qec00ld4x1/dashboard?context_business_id=7c8a9d42-e4a4-4dbe-9a4f-db95a4361544",
        },
      ],
      details: [
        "Account: k4qec00ld4x1",
        "Business: 7c8a9d42-e4a4-4dbe-9a4f-db95a4361544",
      ],
      configured: true,
    },
    {
      name: "Google Ads",
      group: "Analytics and search",
      usedFor:
        "Whole-site Practice Lab Campaign: published and enabled, $50 campaign total for Dec 5–30, 2026. Billing blocker cleared on recheck; ad review still pending. See Advertising for the dated manual review and management steps.",
      links: ADS_LINKS,
      details: [
        "Account: 541-016-8637",
        "Checked Dec 5, 2026; not live API data",
        "Postpay; $10 manual payment Dec 5; $0 balance; no upcoming payment at recheck",
        "Search partners, Display and AI Max on; Target ROAS 200%; Page views goal",
        "Linked Cloud balance and payments profile isolation unverified",
      ],
    },

    // ---------- messages and code ----------
    {
      name: "Formspree",
      group: "Messages and code",
      usedFor:
        "The feedback and About-page contact forms, emailed to the maintainer.",
      links: config.formspreeForm
        ? [
            {
              label: "Submissions",
              url: `https://formspree.io/forms/${config.formspreeForm}/submissions`,
            },
            {
              label: "Form settings",
              url: `https://formspree.io/forms/${config.formspreeForm}/settings`,
            },
          ]
        : [{ label: "Formspree", url: "https://formspree.io/forms" }],
      details: config.formspreeForm
        ? [`Form: ${config.formspreeForm}`]
        : undefined,
      configured: Boolean(config.formspreeForm),
    },
    {
      name: "GitHub",
      group: "Messages and code",
      usedFor:
        "The code, and the issue queue the feedback page files into (label: feedback).",
      links: [
        { label: "Repository", url: gh },
        {
          label: "Feedback issues",
          url: `${gh}/issues?q=${enc("is:issue label:feedback")}`,
        },
        { label: "Branches", url: `${gh}/branches` },
        { label: "Pull requests", url: `${gh}/pulls` },
      ],
      details: [`Repository: ${config.repo}`],
      configured: true,
    },

    // ---------- payments ----------
    {
      name: "Stripe",
      group: "Payments",
      usedFor:
        "Selling AI credit packs through Checkout, with a webhook that adds credit (switched off until billing goes live).",
      links: [
        { label: "Dashboard", url: "https://dashboard.stripe.com/" },
        { label: "Webhooks", url: "https://dashboard.stripe.com/webhooks" },
        {
          label: "Test mode",
          url: "https://dashboard.stripe.com/test/dashboard",
        },
      ],
      branch: "phase-19-payments",
    },

    // ---------- content and assets ----------
    {
      name: "YouTube (embedded player)",
      group: "Content and assets",
      usedFor:
        "Tools with the youtube permission offer a video; nothing loads until the musician chooses to. Uses youtube-nocookie.com; no account.",
      links: [
        {
          label: "Embed terms",
          url: "https://developers.google.com/youtube/terms/api-services-terms-of-service",
        },
      ],
    },
    {
      name: "TikTok, Facebook and Instagram (embedded players)",
      group: "Content and assets",
      usedFor:
        "Tools with the video permission show public posts in each site's own embedded player (no downloads); nothing loads until the musician chooses to. TikTok and Facebook can be looped from the tool; Instagram can only be shown. No account or app ID.",
      links: [
        {
          label: "TikTok embed player",
          url: "https://developers.tiktok.com/doc/embed-player/",
        },
        {
          label: "Facebook video player API",
          url: "https://developers.facebook.com/docs/plugins/embedded-video-player/api",
        },
        {
          label: "Instagram embeds",
          url: "https://developers.facebook.com/docs/instagram-platform/oembed",
        },
      ],
    },
    {
      name: "MuseScore MS Basic SoundFont",
      group: "Content and assets",
      usedFor:
        "The sampled instruments and drum kit, rendered to MP3 and served with the sandbox (MIT licensed).",
      links: [
        {
          label: "License in the repo",
          url: `${gh}/tree/main/apps/sandbox/public/sounds/ms-basic`,
        },
        { label: "MuseScore", url: "https://musescore.org/" },
      ],
    },
    {
      name: "Salamander Grand Piano and MuldjordKit",
      group: "Content and assets",
      usedFor:
        "The grand piano (Salamander, Alexander Holm, CC-BY 3.0) and the acoustic drum kit (MuldjordKit, Lars Muldjord via FreePats, CC-BY 4.0), rendered to MP3 alongside MS Basic. Credit must stay in the LICENSE.md next to the samples.",
      links: [
        {
          label: "Salamander Grand Piano",
          url: "https://archive.org/details/SalamanderGrandPianoV3",
        },
        {
          label: "FreePats acoustic drum kit",
          url: "https://freepats.zenvoid.org/Percussion/acoustic-drum-kit.html",
        },
      ],
    },

    // ---------- libraries ----------
    npm("react", "The app's interface."),
    npm("react-router", "Pages and links."),
    npm("firebase", "Sign-in, Firestore and Analytics from the browser."),
    npm(
      "idb",
      "Guest storage and recorded takes (lab.takes, /audio) in IndexedDB.",
    ),
    npm(
      "zod",
      "Checking every message between the app, the sandbox and the Worker.",
    ),
    npm(
      "tone",
      "Audio scheduling and synthesis for tools (the SDK clock and sounds).",
    ),
    npm("tonal", "Music theory for tools (lab.theory)."),
    npm("abcjs", "Staff notation in tools (lab.notation and <lab-staff>)."),
    npm("hono", "The Worker's and local API server's routing."),
    npm("jose", "Verifying Firebase sign-in tokens in the Worker."),
    npm(
      "spessasynth_core",
      "Rendering the SoundFont to sample files (npm run sounds).",
    ),
    npm("@breezystack/lamejs", "Encoding the rendered samples as MP3."),

    // ---------- building and testing ----------
    {
      name: "Vite",
      group: "Building and testing",
      usedFor: "Development server and production build.",
      links: [{ label: "Docs", url: "https://vite.dev/" }],
    },
    {
      name: "TypeScript",
      group: "Building and testing",
      usedFor:
        "Types across the app, SDK, Worker and scripts (npm run typecheck).",
      links: [{ label: "Docs", url: "https://www.typescriptlang.org/docs/" }],
    },
    {
      name: "Vitest",
      group: "Building and testing",
      usedFor: "Unit tests (npm test).",
      links: [{ label: "Docs", url: "https://vitest.dev/" }],
    },
    {
      name: "Playwright",
      group: "Building and testing",
      usedFor: "Browser tests (npm run test:e2e) and the pre-render snapshots.",
      links: [{ label: "Docs", url: "https://playwright.dev/" }],
    },
    {
      name: "Firebase CLI",
      group: "Building and testing",
      usedFor: "Deploying hosting and Firestore rules (firebase-tools).",
      links: [{ label: "Docs", url: "https://firebase.google.com/docs/cli" }],
    },
    {
      name: "Wrangler",
      group: "Building and testing",
      usedFor: "Deploying the Worker and sandbox, D1 migrations and secrets.",
      links: [
        {
          label: "Docs",
          url: "https://developers.cloudflare.com/workers/wrangler/",
        },
      ],
    },
  ];
}
