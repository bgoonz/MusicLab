import { describe, expect, it } from "vitest";
import { PRIVACY, TERMS, type LegalDocument } from "./messages";
import { defaultPayer } from "../app/ai-payer";
import { youtubeThumbnailUrl } from "../services/youtube-library";
import { PLAYERS } from "../../../sandbox/headers.mjs";

/** A legal page's whole text, one string, for checking that a sentence is there. */
function text(doc: LegalDocument): string {
  const flatten = (block: unknown): string[] =>
    typeof block === "string"
      ? [block]
      : Array.isArray(block)
        ? block.flatMap(flatten)
        : block && typeof block === "object"
          ? Object.values(block).flatMap(flatten)
          : [];
  return doc.sections
    .flatMap((section) => [section.heading, ...section.body.flatMap(flatten)])
    .join("\n");
}

/** One section's text, found by its heading. */
function section(doc: LegalDocument, heading: string): string {
  const found = doc.sections.find((s) => s.heading === heading);
  if (!found) throw new Error(`No section "${heading}"`);
  return text({ ...doc, sections: [found] });
}

// Bug hunt 10 December, batch 7 (C–F and B's wording): each sentence is checked against what the
// code does, so a change to the code that makes a sentence untrue fails here.
describe("legal wording matches the app", () => {
  it("the terms describe the web service (C; put the app back before App Review, A24)", () => {
    expect(text(TERMS)).toContain(
      "Practice Lab is a music practice service on the web at practicelabmusic.com.",
    );
    // The App Store terms stay for the day the app is submitted.
    expect(text(TERMS)).toContain("Apple's App Store");
  });

  it("names every video player the sandbox allows, and YouTube's thumbnails (D)", () => {
    const players = section(PRIVACY, "Who else sees it");
    const names: Record<string, string> = {
      youtube: "YouTube",
      tiktok: "TikTok",
      instagram: "Instagram",
      facebook: "Facebook",
    };
    for (const player of PLAYERS) {
      expect(names[player], `a name for the "${player}" player`).toBeDefined();
      expect(players).toContain(names[player]);
    }
    // Saved YouTube videos show a still before anything plays: the policy must say so.
    expect(new URL(youtubeThumbnailUrl("dQw4w9WgXcQ")!).hostname).toBe(
      "i.ytimg.com",
    );
    expect(players).toContain("YouTube's image server");
    expect(section(PRIVACY, "Cookies and on-device storage")).toContain(
      "So may the video players",
    );
  });

  it("describes live lessons and Cloudflare's relay (E)", () => {
    const stores = section(PRIVACY, "What Practice Lab stores");
    expect(stores).toContain("Live lessons (beta, on the website only)");
    expect(stores).toContain("Google's speech recognition service");
    // Live lessons have no chat: only the room and the transcript are stored.
    expect(stores).not.toMatch(/room, chat/);
    expect(section(PRIVACY, "Who else sees it")).toContain(
      "the relay for live-lesson calls",
    );
  });

  it("says a key is used first by default, and that Options can change it (F)", () => {
    expect(defaultPayer({ key: true, free: true, credits: true })).toBe("key");
    expect(text(TERMS)).toContain(
      "it is used first by default and credits aren't; you can choose otherwise in the **Options**",
    );
  });

  it("says what Settings → Your data exports (B)", () => {
    expect(section(PRIVACY, "Your choices")).toContain(
      "scores and practice history as one JSON file, and the files you've kept as a zip",
    );
    expect(text(TERMS)).toContain("download the files you've kept");
    expect(text(TERMS) + text(PRIVACY)).not.toContain("export everything");
  });
});
