import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ToolManifestSchema } from "@practice-lab/protocol";
import { PRACTICE_PAGES } from "../library/practice-pages/seo";
import { decodeSettings } from "../tool/settings/settings-link";
import { GUIDES } from "./guides";

/** Every ready-made link in the guides: its guide, the tool's page and the settings it carries. */
const links = GUIDES.flatMap((guide) =>
  [
    ...JSON.stringify(guide.body).matchAll(
      /\]\((\/practice\/[\w-]+)\?settings=([\w-]+)\)/g,
    ),
  ].map(([, path = "", param = ""]) => ({ guide: guide.slug, path, param })),
);

describe("the guides' ready-made links", () => {
  it("are found", () => {
    expect(links.length).toBeGreaterThan(8);
  });

  it.each(links)("$guide: $path opens with all its settings", (link) => {
    const page = PRACTICE_PAGES.find(
      (p) => `/practice/${p.slug}` === link.path,
    );
    expect(page, link.path).toBeDefined();
    const html = readFileSync(
      new URL(`../../../../templates/${page!.file}.html`, import.meta.url),
      "utf8",
    );
    const manifest = ToolManifestSchema.parse(
      JSON.parse(
        /<script[^>]*type="application\/[^"]*"[^>]*>([^]*?)<\/script>/.exec(
          html,
        )![1]!,
      ),
    );
    const asked = JSON.parse(
      Buffer.from(link.param, "base64url").toString(),
    ) as Record<string, unknown>;
    const got = decodeSettings(manifest.settings, link.param);
    // A setting the tool no longer has, or an option it dropped, would open it with something else.
    expect(got).toMatchObject(asked);
  });
});
