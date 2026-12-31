import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BASE_CSS } from "./styles";

// Tools mirror the app's design tokens (docs/design-system.md). The two stylesheets can't share a file
// (tools run in a sandbox and in exported files), so this test keeps them the same.
const APP_CSS = readFileSync(
  new URL("../../../../apps/web/src/global.css", import.meta.url),
  "utf8",
);

/** The custom properties declared in the first block that starts with `selector {`. */
function tokens(css: string, selector: string) {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block`);
  const body = css.slice(start, css.indexOf("\n}", start));
  const found = new Map<string, string>();
  for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g))
    found.set(name!, value!.trim());
  return found;
}

const SHARED_COLOURS = [
  "surface",
  "surface-2",
  "sunken",
  "ink",
  "muted",
  "subtle",
  "line",
  "line-strong",
  "accent",
  "accent-hover",
  "accent-ink",
  "good",
  "good-soft",
  "good-line",
  "warn",
  "bad",
];
const SHARED_SCALES = [
  "radius",
  "radius-xs",
  "radius-sm",
  "radius-lg",
  "radius-xl",
  "radius-pill",
  "space-0",
  "space-1",
  "space-1h",
  "space-2",
  "space-3",
  "space-4",
  "space-5",
  "space-6",
  "space-8",
  "space-10",
  "space-12",
  "text-xs",
  "text-sm",
  "text-md",
  "text-base",
  "text-lg",
  "text-xl",
  "text-2xl",
  "text-3xl",
  "shadow",
  "shadow-sm",
  "shadow-pop",
];

/** The same in both themes, so only :root declares them. */
const ONE_VALUE = ["highlight", "highlight-hover", "highlight-ink"];

describe("tool tokens", () => {
  it("match the app's marigold", () => {
    const app = tokens(APP_CSS, ":root");
    const lab = tokens(BASE_CSS, ":root");
    for (const name of ONE_VALUE) {
      expect(app.get(`--${name}`), name).toBeDefined();
      expect(lab.get(`--lab-${name}`), name).toBe(app.get(`--${name}`));
    }
  });

  for (const [theme, selector] of [
    ["light", ":root"],
    ["dark", ':root[data-theme="dark"]'],
  ] as const) {
    it(`match the app's ${theme} colours`, () => {
      const app = tokens(APP_CSS, selector);
      const lab = tokens(BASE_CSS, selector);
      for (const name of SHARED_COLOURS) {
        expect(
          app.get(`--${name}`),
          `--${name} in global.css (${theme})`,
        ).toBeDefined();
        expect(lab.get(`--lab-${name}`), `--lab-${name} (${theme})`).toBe(
          app.get(`--${name}`),
        );
      }
      // A tool is drawn inside the app's tool card, so its page is the app's surface, not the app's page.
      expect(lab.get("--lab-bg"), `--lab-bg (${theme})`).toBe(
        app.get("--surface"),
      );
    });
  }

  it("match the app's space, radius, type and shadow scales", () => {
    const app = tokens(APP_CSS, ":root");
    const lab = tokens(BASE_CSS, ":root");
    for (const name of SHARED_SCALES)
      expect(lab.get(`--lab-${name}`), `--lab-${name}`).toBe(
        app.get(`--${name}`),
      );
    const appDark = tokens(APP_CSS, ':root[data-theme="dark"]');
    const labDark = tokens(BASE_CSS, ':root[data-theme="dark"]');
    for (const name of ["shadow", "shadow-sm", "shadow-pop"])
      expect(labDark.get(`--lab-${name}`), `--lab-${name} (dark)`).toBe(
        appDark.get(`--${name}`),
      );
  });

  it("use the app's fonts", () => {
    const lab = tokens(BASE_CSS, ":root");
    // The site's stand-in, shown until its font arrives (global.css), isn't in the tools' frames.
    expect(lab.get("--lab-display")).toBe(
      tokens(APP_CSS, ":root")
        .get("--display")
        ?.replace(/\s+/g, " ")
        .replace('"Space Grotesk Stand-in", ', ""),
    );
    expect(lab.get("--lab-mono")).toBe(tokens(APP_CSS, ":root").get("--mono"));
    expect(lab.get("--lab-font")).toContain('"Inter Variable"');
  });

  it("draw falling notes and marked keys in high-contrast mode, and slide no keys with reduced motion", () => {
    const forced = BASE_CSS.slice(
      BASE_CSS.indexOf("@media (forced-colors: active)"),
    );
    expect(forced).toMatch(
      /\.lab-highway-note \{ forced-color-adjust: none; background: Highlight/,
    );
    expect(forced).toMatch(/\.lab-key:is\(\.active, \.pressed, \.good\)/);
    expect(forced).toMatch(/\.lab-key\.bad \{ outline/);
    expect(BASE_CSS).toMatch(
      /prefers-reduced-motion: reduce\) \{ lab-keyboard \.lab-keys \{ transition: none; \} \}/,
    );
  });

  // White text on the dark theme's light green and red was about 2:1. Text on good, bad and warn uses their ink.
  it("keep text on good, bad and warn readable (4.5:1) in both themes", () => {
    for (const selector of [":root", ':root[data-theme="dark"]']) {
      const lab = tokens(BASE_CSS, selector);
      for (const tone of ["good", "bad", "warn", "accent"]) {
        const ratio = contrast(
          lab.get(`--lab-${tone}`)!,
          lab.get(`--lab-${tone}-ink`)!,
        );
        expect(ratio, `${tone} in ${selector}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(BASE_CSS).not.toMatch(/var\(--lab-(good|bad)\);\s*color:\s*#fff/);
  });
});

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
