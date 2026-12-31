import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { practiceFile } from "../library/practice-pages/practice-routes";
import {
  RETIRED_PRESETS,
  currentTemplate,
} from "../library/templates/templates";
import { LEGACY_LINKS, legacyLink } from "./legacy-links";

const hosting = JSON.parse(
  readFileSync(new URL("../../../../firebase.json", import.meta.url), "utf8"),
).hosting as { redirects: { source: string; destination: string }[] };
const fromHosting = hosting.redirects.filter((r) =>
  /^\/(practice|templates)\//.test(r.source),
);

describe("old practice and template addresses in the app (K-2)", () => {
  it("are firebase.json's redirects, one for one (add a redirect in both places)", () => {
    expect([...LEGACY_LINKS]).toEqual(
      fromHosting.map((r) => [r.source, r.destination]),
    );
  });

  it("never shadow a page that exists today", () => {
    for (const source of LEGACY_LINKS.keys()) {
      const practice = /^\/practice\/([^/]+)$/.exec(source);
      if (practice) expect(practiceFile(practice[1]!), source).toBeUndefined();
    }
  });

  it("send a practice link on, keeping its query and hash", () => {
    expect(legacyLink("/practice/pitch-matching-practice")).toBe(
      "/practice/sing-back-intervals-melodies",
    );
    expect(
      legacyLink("/practice/pitch-matching-practice/", "?ref=post", "#top"),
    ).toBe("/practice/sing-back-intervals-melodies?ref=post#top");
  });

  it("let the new address's preset win over the old link's", () => {
    expect(
      legacyLink(
        "/practice/long-tones-intonation-tendencies",
        "?settings=old&from=lesson",
      ),
    ).toBe(
      "/practice/chromatic-tuner?settings=eyJ0b29sIjoiZHJvbmUifQ&from=lesson",
    );
  });

  it("leave every other address alone", () => {
    for (const path of [
      "/",
      "/practice/online-metronome",
      "/templates/looper",
      "/templates",
      "/practice",
    ])
      expect(legacyLink(path), path).toBeNull();
  });

  it("open a merged template the way the retired one did, as a routine does", () => {
    const presetOf = (to: string) => {
      const code = new URLSearchParams(to.split("?")[1]).get("settings");
      return code
        ? (JSON.parse(
            Buffer.from(code, "base64url").toString("utf8"),
          ) as Record<string, unknown>)
        : null;
    };
    const rows = [...LEGACY_LINKS];
    for (const [id, preset] of Object.entries(RETIRED_PRESETS)) {
      const at = rows.findIndex(([from]) => from === `/templates/${id}`);
      expect(at, id).toBeGreaterThan(0);
      const link = presetOf(rows[at]![1]);
      expect(link, id).not.toBeNull();
      expect(preset, id).toMatchObject(link!);
      // The practice page's old address is the row before it.
      expect(rows[at - 1]![0]).toMatch(/^\/practice\//);
      expect(presetOf(rows[at - 1]![1]), id).toEqual(link);
    }
  });

  it("go to a template that exists", () => {
    for (const to of LEGACY_LINKS.values()) {
      const [path] = to.split("?");
      const practice = /^\/practice\/([^/]+)$/.exec(path!);
      if (practice) expect(practiceFile(practice[1]!), to).toBeDefined();
      const template = /^\/templates\/([^/]+)(\/edit)?$/.exec(path!);
      if (template) expect(currentTemplate(template[1]!), to).toBe(template[1]);
    }
  });
});
