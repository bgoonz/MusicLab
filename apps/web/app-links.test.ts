import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BETA_FEATURES } from "@practice-lab/protocol";

/**
 * The universal links the iPhone app claims (public/app-links/apple-app-site-association.json, served at
 * /.well-known/apple-app-site-association by firebase.json). A claimed link opens the app instead of
 * Safari, so the app must claim only pages it really shows (M-3 of professionalization pass 3): Live is
 * website-only, and Lessons, Videos and the Calendar are beta pages the app hides until they're turned
 * on, so their links open the website. Every installed app version reads this one file: claiming fewer
 * paths is always safe, claiming a page an old app can't show is not.
 */
const file = JSON.parse(
  readFileSync(
    new URL(
      "public/app-links/apple-app-site-association.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as {
  applinks: {
    details: { components: { "/": string; exclude?: boolean }[] }[];
  };
};
const components = file.applinks.details.flatMap((d) => d.components);

/** Apple's matching for a component's path: `*` is any run of characters, `?` one character. */
function matches(pattern: string, path: string): boolean {
  const re = pattern
    .split("")
    .map((ch) =>
      ch === "*"
        ? ".*"
        : ch === "?"
          ? "."
          : ch.replace(/[.+^${}()|[\]\\]/g, "\\$&"),
    )
    .join("");
  return new RegExp(`^${re}$`).test(path);
}

/** Whether a link to `path` opens the app: the first component that matches decides. */
function opensApp(path: string): boolean {
  const first = components.find((c) => matches(c["/"], path));
  return Boolean(first && !first.exclude);
}

describe("the app's universal links", () => {
  it("open the pages the app shows", () => {
    for (const path of [
      "/practice/online-metronome",
      "/templates/looper",
      "/community/abc123",
      "/t/abc123",
      "/shared/abc123",
      "/routines/abc123",
    ])
      expect(opensApp(path), path).toBe(true);
  });

  it("leave Live, the beta pages and the website-only pages to Safari", () => {
    const beta = BETA_FEATURES.flatMap((name) => [
      `/${name}`,
      `/${name}/abc123`,
    ]);
    for (const path of [
      ...beta,
      "/live/room-1",
      "/lessons/new",
      "/calendar",
      "/new",
      "/admin",
      "/settings",
      "/feedback",
      "/t/abc123/edit",
      "/templates/looper/edit",
      "/pricing",
    ])
      expect(opensApp(path), path).toBe(false);
  });

  it("is served at the address Apple reads, as JSON", () => {
    const hosting = JSON.parse(
      readFileSync(new URL("../../firebase.json", import.meta.url), "utf8"),
    ).hosting as {
      rewrites: { source: string; destination: string }[];
    };
    expect(
      hosting.rewrites.find(
        (r) => r.source === "/.well-known/apple-app-site-association",
      )?.destination,
    ).toBe("/app-links/apple-app-site-association.json");
  });
});
