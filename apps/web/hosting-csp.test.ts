import { headStartScript } from "./prerender.ts";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HSTS } from "../sandbox/headers.mjs";

/**
 * The live site's Content-Security-Policy (firebase.json) is enforced: the browser blocks whatever it
 * doesn't list. These checks keep it in step with the page and deploy.json, so a change there doesn't
 * break the theme script, the sandbox, sign-in or the Worker.
 */
const root = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

const hosting = JSON.parse(read("firebase.json")).hosting as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
  redirects: { source: string; destination: string; type: number }[];
};
const deploy = JSON.parse(read("deploy.json")) as {
  firebaseProject: string;
  appOrigins: string[];
  sandboxOrigin: string;
  freeApi: string;
  stemsOrigin: string;
};

const headers = hosting.headers.flatMap((rule) =>
  rule.headers.map((header) => ({ ...header, source: rule.source })),
);
const policy = headers.find(
  (header) => header.key === "Content-Security-Policy",
);
const directives = new Map(
  (policy?.value ?? "")
    .split(";")
    .map((part) => part.trim().split(/\s+/))
    .filter((words) => words[0])
    .map(([name, ...sources]) => [name, sources] as const),
);
const sources = (name: string) => directives.get(name) ?? [];

describe("the app's Content-Security-Policy", () => {
  it("is enforced on every page", () => {
    expect(policy?.source).toBe("**");
    expect(
      headers.some(
        (header) => header.key === "Content-Security-Policy-Report-Only",
      ),
    ).toBe(false);
  });

  it("allows each inline script in the page by its hash", () => {
    const html = read("apps/web/index.html");
    const inline = [
      ...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g),
    ].map((match) => match[1] ?? "");
    expect(inline.length).toBeGreaterThan(0);
    for (const script of inline) {
      const hash = `'sha256-${createHash("sha256").update(script).digest("base64")}'`;
      expect(sources("script-src")).toContain(hash);
    }
    expect(sources("script-src")).not.toContain("'unsafe-inline'");
  });

  it("allows the head start each practice page has in its HTML, by its hash", () => {
    // The page's facts are JSON beside it, so the script, and its hash, are the same everywhere. After a change
    // to head-start.js, put the hash this test names in firebase.json.
    const hash = `'sha256-${createHash("sha256").update(headStartScript()).digest("base64")}'`;
    expect(sources("script-src")).toContain(hash);
  });

  it("lets the app reach the sandbox, the Worker and its own hosts", () => {
    expect(sources("frame-src")).toContain(deploy.sandboxOrigin);
    expect(sources("connect-src")).toContain(deploy.sandboxOrigin);
    expect(sources("connect-src")).toContain(new URL(deploy.freeApi).origin);
    // Song Studio posts a song straight to the stems service (services/stems/app.py, E27).
    expect(sources("connect-src")).toContain(
      new URL(deploy.stemsOrigin).origin,
    );
    // Google sign-in runs its helper frame on the auth domain, one of the app's hosts.
    // The iOS and Android apps' origins (capacitor://localhost, https://localhost) are also in appOrigins, so the
    // sandbox lets them frame it, but they aren't website hosts and the website never frames them.
    const webHosts = deploy.appOrigins.filter(
      (origin) =>
        !["capacitor://localhost", "https://localhost"].includes(origin),
    );
    expect(webHosts.length).toBeGreaterThan(0);
    for (const origin of webHosts)
      expect(sources("frame-src")).toContain(origin);
    expect(sources("frame-src")).not.toContain("capacitor://localhost");
    expect(sources("frame-src")).toContain(
      `https://${deploy.firebaseProject}.firebaseapp.com`,
    );
  });

  it("lets My files reach Dropbox exactly while Dropbox is switched on for the website", () => {
    // It goes straight to the musician's own Dropbox (files/sync/clouds/dropbox.ts). Switching it on takes both hosts in
    // firebase.json in the same change, parts worker and app.
    const setting = /^CLOUD_SYNC_DROPBOX = "([^"]*)"/m.exec(
      read("apps/worker/wrangler.toml"),
    );
    expect(setting).not.toBeNull();
    const on = setting![1]!.split(/[\s,]+/).includes("web");
    const dropbox = sources("connect-src").filter((host) =>
      host.includes("dropbox"),
    );
    expect(dropbox.sort()).toEqual(
      on
        ? ["https://api.dropboxapi.com", "https://content.dropboxapi.com"]
        : [],
    );
  });

  it("lets Google Analytics send its hits from every browser", () => {
    // GA4 also sends each hit to analytics.google.com, stats.g.doubleclick.net and www.google.com/g/collect,
    // which *.analytics.google.com doesn't cover (pass 3, I1: scripts/checks/csp-sweep.ts found them in every
    // browser). Only that one path of www.google.com.
    // Opening checkout and coming back from it send a purchase hit to www.google.com/measurement/conversion
    // (found signed in, 29 December, on a real $5 purchase).
    for (const host of [
      "https://analytics.google.com",
      "https://*.analytics.google.com",
      "https://*.google-analytics.com",
      "https://stats.g.doubleclick.net",
      "https://www.google.com/g/collect",
      "https://www.google.com/measurement/conversion",
      "https://*.googletagmanager.com",
    ])
      expect(sources("connect-src")).toContain(host);
    expect(sources("script-src")).toContain("https://www.googletagmanager.com");
  });

  it("keeps the app out of other sites' frames and blocks plugins", () => {
    expect(sources("frame-ancestors")).toEqual(["'none'"]);
    expect(sources("object-src")).toEqual(["'none'"]);
    expect(sources("base-uri")).toEqual(["'self'"]);
  });

  it("allows the camera only on live lessons, and the microphone on the app", () => {
    const policyFor = (source: string) =>
      headers.find(
        (header) =>
          header.key === "Permissions-Policy" && header.source === source,
      )?.value ?? "";
    expect(policyFor("**")).toMatch(/camera=\(\)/);
    expect(policyFor("**")).not.toMatch(/camera=\(self\)/);
    expect(policyFor("**")).toMatch(/microphone=\(self\)/);
    expect(policyFor("/live")).toMatch(/camera=\(self\)/);
    expect(policyFor("/live/**")).toMatch(/camera=\(self\)/);
  });

  it("sends HSTS and a private security contact", () => {
    const hsts = headers.find(
      (header) =>
        header.key === "Strict-Transport-Security" && header.source === "**",
    );
    // A year, on every subdomain too, and the same on the sandbox (pass 3, I1). Not preloaded: that is
    // hard to take back.
    expect(hsts?.value).toBe(HSTS);
    expect(Number(/max-age=(\d+)/.exec(HSTS)?.[1])).toBeGreaterThanOrEqual(
      31536000,
    );
    expect(HSTS).toContain("includeSubDomains");
    expect(hsts?.value).not.toMatch(/preload/);
    expect(read("apps/web/public/security.txt")).toContain(
      "Contact: https://practicelabmusic.com/about#contact",
    );
    expect(hosting.redirects).toContainEqual({
      source: "/.well-known/security.txt",
      destination: "/security.txt",
      type: 301,
    });
  });
});
