import { describe, expect, it } from "vitest";
import { legalIntro, PRIVACY, TERMS, type LegalDocument } from "./messages";
import { defaultPayer } from "../app/ai/ai-payer";
import { youtubeThumbnailUrl } from "../services/tools/youtube-library";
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
  it("the terms name the website and the app (put back for App Review, A24)", () => {
    expect(text(TERMS)).toContain(
      "Practice Lab is a music practice service: a website and an iPhone and iPad app.",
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
    // Straight after those that do set cookies, not after the one that doesn't.
    expect(section(PRIVACY, "Cookies and on-device storage")).toContain(
      "Stripe Checkout may set cookies of their own. So may the video players",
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

  it("says how long our server keeps an AI result, and what stays of feedback sent for credits (31 December)", () => {
    // The Worker removes results a day after they started, in a sweep that runs once a day (ai/store.ts).
    expect(section(PRIVACY, "AI requests")).toContain(
      "keeps the result under your account for up to two days after sending it to you",
    );
    // forgetSender in the Worker's feedback/reward-feedback.ts.
    expect(section(PRIVACY, "How long we keep it")).toContain(
      "Feedback you sent to earn credits is kept, without your account ID, your account's name or any email address in it.",
    );
  });

  it("says a key is used first by default, and that Options can change it (F)", () => {
    expect(defaultPayer({ key: true, free: true, credits: true })).toBe("key");
    expect(text(TERMS)).toContain(
      "it is used first by default and credits aren't; you can choose otherwise in the **Options**",
    );
  });

  it("says who finishes a tool whose credits ran out (Bryan, 31 December)", () => {
    expect(text(TERMS)).toContain(
      "we finish the tool from our free AI budget at no charge to you, while that budget and its limits have room; this counts as one of your free builds.",
    );
  });

  it("says what the usage counts count and the two dates kept on the device (E23, 11 December)", () => {
    // Bryan approved this wording before the return and error counters were built (plan task 0.8,
    // docs/plans/product/professional-tool.md). When they are built, check them against it: fixed names, no
    // ids or text, and the two dates never leave the device.
    const stores = section(PRIVACY, "What Practice Lab stores");
    expect(stores).toContain(
      "how often a tool shows an error, a sound doesn't start or the microphone can't be opened",
    );
    expect(stores).toContain(
      "how many people come back to practice in the days and weeks after their first practice",
    );
    expect(stores).toContain(
      "your browser keeps two dates on your device (the day you first practiced and the last day it counted you); they are not sent to us and are not tied to an account",
    );
    expect(stores).toContain(
      "These counts have no account ids, email addresses or text.",
    );
  });

  it("says a song Song Studio separates or writes down goes to Modal, and how long a copy can stay", () => {
    // 28 December 2026: MuScriptor live on Modal beside the separation service (live since 17 December).
    const stores = section(PRIVACY, "What Practice Lab stores");
    expect(stores).toContain("sent to our processing service (Modal)");
    expect(stores).toContain(
      "Our service deletes the recording when the job is done",
    );
    expect(stores).toContain("for up to 7 days, and then deletes it");
    expect(stores).not.toContain("keeps no copy");
    expect(section(PRIVACY, "Who else sees it")).toContain("**Modal:**");
    expect(section(PRIVACY, "Where data is processed")).toContain("Modal");
  });

  it("says the website counts page views with Cloudflare and the app does not", () => {
    const stores = section(PRIVACY, "What Practice Lab stores");
    expect(stores).toContain(
      "the live website also counts page views with Cloudflare Web Analytics",
    );
    expect(stores).toContain("It does not use cookies");
    expect(stores).toContain("The iPhone and iPad app doesn't load it.");
    expect(section(PRIVACY, "Who else sees it")).toContain(
      "cookie-free page counts on the website (Cloudflare Web Analytics)",
    );
    expect(section(PRIVACY, "Cookies and on-device storage")).toContain(
      "does not set a cookie",
    );
    expect(section(PRIVACY, "Where data is processed")).toContain("Cloudflare");
    expect(section(PRIVACY, "Cookies and on-device storage")).toContain(
      "firebase-language-override",
    );
    expect(PRIVACY.updated).toBe("31 December 2026");
    expect(legalIntro(PRIVACY.updated)).toContain(
      "Last updated 31 December 2026",
    );
    expect(TERMS.updated).toBe("31 December 2026");
    expect(legalIntro()).toContain("Last updated 11 December 2026");
  });

  it("says how long a tool built while its page was closed waits, in Bryan's words of 31 December (A37)", () => {
    expect(section(PRIVACY, "What Practice Lab stores")).toContain(
      "**Tools built by our AI service:** When you're signed in and build with our AI, you can close the page while a tool is being built. The finished tool then waits on our server, under your account, until you next open Practice Lab, which saves it to your tools. Our copy is then deleted within two days; one you never come back for is deleted after 30 days. Deleting your account deletes them all.",
    );
  });

  it("says where the month's free builds go and what is kept to share them (A36)", () => {
    const ai = section(PRIVACY, "AI requests");
    expect(ai).toContain("straight to Anthropic");
    expect(ai).toContain("for up to 35 days");
    expect(section(PRIVACY, "Who else sees it")).toContain("**Anthropic:**");
  });

  it("says what connecting Google Drive keeps, as Bryan accepted it on 29 December (A34)", () => {
    const stores = section(PRIVACY, "What Practice Lab stores");
    expect(stores).toContain("**Google Drive (only if you connect it):**");
    expect(stores).toContain("we don't receive or store them");
    expect(stores).toContain("an encrypted key for the connection");
    expect(stores).toContain("A key nobody has used for six months is deleted");
    expect(section(PRIVACY, "Who else sees it")).toContain(
      "the key for a Google Drive or Dropbox you connect",
    );
    // No sentence still promises that recordings never leave the device.
    expect(
      text(PRIVACY).match(/saved only on your (own )?device(?!, unless)/),
    ).toBeNull();
  });

  it("says what connecting Dropbox keeps, as Bryan accepted it on 30 December (A35)", () => {
    const stores = section(PRIVACY, "What Practice Lab stores");
    const dropbox = stores
      .split("\n")
      .find((line) => line.startsWith("**Dropbox (only if you connect it):**"));
    expect(dropbox).toContain("we don't receive or store them");
    // An "App folder" app: all in that folder is seen, and nothing outside it (files/dropbox.ts in the Worker).
    expect(dropbox).toContain(
      "only its own folder there (Apps › Practice Lab), with everything in it, also files you put there yourself",
    );
    expect(dropbox).toContain("an encrypted key for the connection");
    expect(dropbox).toContain(
      "A key nobody has used for six months is deleted",
    );
    // A lesson's recording saved as a download goes through My files too (live/recording/useRecorder.ts).
    expect(stores).toContain(
      "Recordings you make stay on your device, unless you connect Google Drive or Dropbox.",
    );
    // Wherever recordings are said to stay here "unless", both services are named.
    expect(text(PRIVACY)).not.toMatch(/unless you connect Google Drive(?! or)/);
  });

  it("says what Settings → Your data exports (B)", () => {
    expect(section(PRIVACY, "Your choices")).toContain(
      "scores and practice history as one JSON file, and the files you've kept as a zip",
    );
    expect(text(TERMS)).toContain("download the files you've kept");
    expect(text(TERMS) + text(PRIVACY)).not.toContain("export everything");
  });

  it("says feedback pictures are emailed, never posted or stored", () => {
    const stores = section(PRIVACY, "What Practice Lab stores");
    expect(stores).toContain(
      "They are never posted on GitHub or kept in our database, and we delete them once we've dealt with your feedback.",
    );
    expect(section(PRIVACY, "Who else sees it")).toContain(
      "emails us the pictures you add to feedback",
    );
  });
});
