import { describe, expect, it } from "vitest";
import { IS_NATIVE, siteUrl } from "./platform";

describe("platform", () => {
  it("is the website unless the build says native", () => {
    expect(IS_NATIVE).toBe(false);
  });

  it("builds share links from the page's own origin on the website", () => {
    expect(
      siteUrl("/live/abc", false, "https://practice-lab-dev-9d0aa3.web.app"),
    ).toBe("https://practice-lab-dev-9d0aa3.web.app/live/abc");
    expect(siteUrl("shared/x", false, "http://localhost:5173")).toBe(
      "http://localhost:5173/shared/x",
    );
  });

  it("never builds a link to the app's own origin, which opens nowhere else", () => {
    // In tests VITE_SITE_URL is unset, so a native build with no site address falls back to the origin;
    // build-prod.mjs always sets it from deploy.json.
    const link = siteUrl("/live/abc", true, "capacitor://localhost");
    const site = String(import.meta.env.VITE_SITE_URL ?? "");
    expect(link).toBe(
      site
        ? `${site.replace(/\/+$/, "")}/live/abc`
        : "capacitor://localhost/live/abc",
    );
  });
});
