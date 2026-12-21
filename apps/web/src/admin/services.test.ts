import { describe, expect, it } from "vitest";
import { SERVICE_GROUPS, servicesFor } from "./services";

const config = {
  firebaseProject: "practice-lab-dev-9d0aa3",
  measurementId: "G-TEST",
  siteUrl: "https://practicelabmusic.com",
  sandboxOrigin: "https://practice-lab-sandbox.pages.dev",
  freeApi: "https://free.example.workers.dev",
  formspreeForm: "abc123",
  cloudflareAnalytics: false,
  appCheck: true,
  repo: "bgoonz/MusicLab",
};

describe("servicesFor", () => {
  const services = servicesFor(config);
  it("puts the operating services in the dashboard directory, separate from reference links", () => {
    const dashboards = services.filter((s) => s.dashboard);
    expect(dashboards.map((s) => s.name)).toEqual(
      expect.arrayContaining([
        "Modal",
        "OpenRouter",
        "Stripe",
        "Resend",
        "Cloudflare Email Routing",
        "App Store Connect",
        "Apple Developer",
        "Firebase App Check",
        "GitHub",
        "Cloudflare Workers",
        "Cloudflare D1",
        "Cloudflare DNS",
        "Cloudflare Pages",
        "Cloudflare Realtime (TURN)",
        "Cloud Firestore",
        "Formspree",
      ]),
    );
    expect(dashboards.find((s) => s.name === "Modal")?.details).toEqual(
      expect.arrayContaining(["practice-lab-stems", "practice-lab-notes"]),
    );
    expect(dashboards.some((s) => s.group === "Libraries")).toBe(false);
    for (const s of dashboards) {
      expect(s.links[0]!.url).not.toContain(".modal.run");
      expect(s.links[0]!.url).not.toContain("/project//");
    }
  });
  it("links Bing reports to the canonical property", () => {
    const service = servicesFor({
      ...config,
      siteUrl: `${config.siteUrl}/`,
    }).find((s) => s.name === "Bing Webmaster Tools")!;
    const links = new Map(service.links.map(({ label, url }) => [label, url]));
    expect(service.group).toBe("Analytics and search");
    expect(links.get("Bing Sitemaps")).toBe(
      `https://www.bing.com/webmasters/sitemaps?siteUrl=${encodeURIComponent(config.siteUrl)}`,
    );
    expect(links.get("AI Performance")).toContain("/webmasters/aiperformance?");
    expect(links.get("Verification file")).toBe(
      `${config.siteUrl}/BingSiteAuth.xml`,
    );
    expect(links.get("Bing runbook")).toMatch(
      /search-and-indexing\.md#bing-webmaster-tools$/,
    );
  });

  it("lists each service once, in a known group, with at least one https link", () => {
    expect(new Set(services.map((s) => s.name)).size).toBe(services.length);
    for (const s of services) {
      expect(SERVICE_GROUPS).toContain(s.group);
      expect(s.links.length).toBeGreaterThan(0);
      for (const link of s.links) expect(link.url).toMatch(/^https:\/\//);
    }
  });
  it("points the dashboards at this project, form and site", () => {
    const find = (name: string) => services.find((s) => s.name === name)!;
    expect(find("Cloud Firestore").links[0]!.url).toContain(
      "/project/practice-lab-dev-9d0aa3/firestore",
    );
    expect(find("Formspree").links[0]!.url).toBe(
      "https://formspree.io/forms/abc123/submissions",
    );
    expect(find("Google Search Console").links[0]!.url).toContain(
      encodeURIComponent("https://practicelabmusic.com/"),
    );
    expect(find("Google Analytics").configured).toBe(true);
    expect(find("Cloudflare Web Analytics").configured).toBe(false);
    expect(find("Reddit Ads").links[0]!.url).toBe(
      "https://ads.reddit.com/account/k4qec00ld4x1/dashboard?context_business_id=7c8a9d42-e4a4-4dbe-9a4f-db95a4361544",
    );
    expect(find("Reddit Ads").details).toContain("Account: k4qec00ld4x1");
    expect(find("Google Ads").links[0]!.url).toBe(
      "https://ads.google.com/aw/campaigns?ocid=667684736",
    );
    expect(
      find("Google Ads").links.some((link) => link.label.includes("Billing")),
    ).toBe(true);
  });
});
