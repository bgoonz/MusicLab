import { ADS_LINKS, ADS_REVIEW } from "../money/advertising";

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
  /** The first link opens the dashboard. Omit for reference-only entries. */
  dashboard?: DashboardGroup;
}

export const DASHBOARD_GROUPS = [
  "Song Studio and AI",
  "Payments and accounts",
  "App releases",
  "Email and feedback",
  "Cloudflare",
  "Traffic and ads",
] as const;
type DashboardGroup = (typeof DASHBOARD_GROUPS)[number];

export const SERVICE_GROUPS = [
  "Hosting and data",
  "AI and audio",
  "Analytics and search",
  "Messages and code",
  "Payments",
  "App distribution",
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
  appCheck: boolean;
  repo: string;
}

const enc = encodeURIComponent;

export function servicesFor(config: ServiceConfig): Service[] {
  const p = config.firebaseProject;
  const fb = (path: string) =>
    p
      ? `https://console.firebase.google.com/project/${p}/${path}`
      : "https://console.firebase.google.com/";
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
      dashboard: "App releases",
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
      dashboard: "Payments and accounts",
      group: "Hosting and data",
      usedFor: "Google and Apple sign-in, account access and approved domains.",
      links: [
        { label: "Users", url: fb("authentication/users") },
        { label: "Sign-in methods", url: fb("authentication/providers") },
        { label: "Authorized domains", url: fb("authentication/settings") },
      ],
      configured: Boolean(p),
    },
    {
      name: "Cloud Firestore",
      dashboard: "Payments and accounts",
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
      name: "Google Cloud",
      dashboard: "Payments and accounts",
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
      dashboard: "Cloudflare",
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
      dashboard: "Cloudflare",
      group: "Hosting and data",
      usedFor:
        "API logs for AI builds, payments, Song Studio tickets, live lessons and feedback.",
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
      dashboard: "Cloudflare",
      group: "Hosting and data",
      usedFor:
        "Stores AI usage, credits, payments, Song Studio allowances and email delivery records.",
      links: [{ label: "Databases", url: cf("workers/d1") }],
      details: ["Database: practice-lab-free"],
      configured: Boolean(config.freeApi),
    },
    {
      name: "Cloudflare Realtime (TURN)",
      dashboard: "Cloudflare",
      group: "Hosting and data",
      usedFor:
        "Relays live-lesson calls on networks that block direct peer-to-peer connections.",
      links: [{ label: "Realtime", url: cf("realtime/turn") }],
      details: ["Check relay configuration in Setup."],
    },

    {
      name: "Firebase App Check",
      dashboard: "Payments and accounts",
      group: "Hosting and data",
      usedFor:
        "Checks requests for paid AI, checkout and Song Studio with reCAPTCHA Enterprise.",
      links: [
        { label: "App Check", url: fb("appcheck") },
        {
          label: "reCAPTCHA",
          url: `https://console.cloud.google.com/security/recaptcha?project=${enc(p)}`,
        },
      ],
      configured: config.appCheck,
    },
    {
      name: "Cloudflare DNS",
      dashboard: "Cloudflare",
      group: "Hosting and data",
      usedFor: "Domain records, email verification and the www redirect.",
      links: [
        { label: "DNS records", url: cf(":zone/dns/records") },
        {
          label: "Redirect Worker",
          url: cf("workers/services/view/practice-lab-www-redirect/production"),
        },
      ],
      details: [site],
    },

    // ---------- AI and audio ----------
    {
      name: "Modal",
      dashboard: "Song Studio and AI",
      group: "AI and audio",
      usedFor:
        "Song Studio stem separation and note transcription with MuScriptor.",
      links: [
        { label: "Apps", url: "https://modal.com/apps" },
        { label: "Usage and billing", url: "https://modal.com/settings/usage" },
      ],
      details: [
        "Workspace: bryan-guner",
        "practice-lab-stems",
        "practice-lab-notes",
      ],
    },
    {
      name: "OpenRouter",
      dashboard: "Song Studio and AI",
      group: "AI and audio",
      usedFor:
        "Free and paid AI, tool pictures, page help, admin chat and requests using a musician’s own key.",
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
      dashboard: "Traffic and ads",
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
      dashboard: "Traffic and ads",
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
          url: `${gh}/blob/main/docs/features/operations/search-and-indexing.md`,
        },
      ],
      details: [`Property: ${site}/`],
      configured: true,
    },
    {
      name: "Bing Webmaster Tools",
      dashboard: "Traffic and ads",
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
          url: `${gh}/blob/main/docs/features/operations/search-and-indexing.md#bing-webmaster-tools`,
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
      dashboard: "Cloudflare",
      group: "Analytics and search",
      usedFor:
        "Cookie-free page counts on the website, added when a token is set. The phone apps leave it out.",
      links: [{ label: "Web Analytics", url: cf("web-analytics") }],
      configured: config.cloudflareAnalytics,
    },
    {
      name: "Reddit Ads",
      dashboard: "Traffic and ads",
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
      dashboard: "Traffic and ads",
      group: "Analytics and search",
      usedFor:
        "Search campaign, billing and ad review. Check Google Ads for current spend.",
      links: ADS_LINKS,
      details: [
        `Account: ${ADS_REVIEW.account}`,
        `${ADS_REVIEW.checked}: ${ADS_REVIEW.status}`,
      ],
    },

    // ---------- messages and code ----------
    {
      name: "Resend",
      dashboard: "Email and feedback",
      group: "Messages and code",
      usedFor:
        "Welcome email delivery, bounces and sending domain verification.",
      links: [
        { label: "Emails", url: "https://resend.com/emails" },
        { label: "Domains", url: "https://resend.com/domains" },
      ],
    },
    {
      name: "Cloudflare Email Routing",
      dashboard: "Email and feedback",
      group: "Messages and code",
      usedFor:
        "Daily admin alerts and immediate community report notifications.",
      links: [
        {
          label: "Email Routing",
          url: cf("email-service/routing"),
        },
      ],
    },
    {
      name: "Formspree",
      dashboard: "Email and feedback",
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
      dashboard: "App releases",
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
      dashboard: "Payments and accounts",
      group: "Payments",
      usedFor:
        "Credit packs, Checkout, refunds, disputes, tax and webhook deliveries.",
      links: [
        { label: "Dashboard", url: "https://dashboard.stripe.com/" },
        { label: "Payments", url: "https://dashboard.stripe.com/payments" },
        { label: "Disputes", url: "https://dashboard.stripe.com/disputes" },
        { label: "Webhooks", url: "https://dashboard.stripe.com/webhooks" },
        {
          label: "Test mode",
          url: "https://dashboard.stripe.com/test/dashboard",
        },
      ],
    },

    {
      name: "App Store Connect",
      dashboard: "App releases",
      group: "App distribution",
      usedFor:
        "Practice Lab Music on iOS, TestFlight builds, App Review and releases.",
      links: [{ label: "Apps", url: "https://appstoreconnect.apple.com/apps" }],
    },
    {
      name: "Apple Developer",
      dashboard: "App releases",
      group: "App distribution",
      usedFor:
        "iOS signing certificates, app identifiers, provisioning and membership.",
      links: [
        { label: "Account", url: "https://developer.apple.com/account/" },
      ],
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
    npm("idb", "Guest storage and recorded takes (lab.takes) in IndexedDB."),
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
