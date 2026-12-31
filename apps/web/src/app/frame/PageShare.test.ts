import { expect, it, vi } from "vitest";
import { canonicalPageUrl } from "../page-meta";
import { messageLinks, sharePage, socialLinks } from "./PageShare";

const page = { title: "About Practice Lab", url: "https://example.org/about" };

it("uses the configured origin or page origin and normalizes the path", () => {
  expect(
    canonicalPageUrl("/about///", "http://localhost", "https://example.org/"),
  ).toBe(page.url);
  expect(canonicalPageUrl("/", "http://localhost", "")).toBe(
    "http://localhost/",
  );
});

it("copies the public URL when sharing is unavailable or fails", async () => {
  const clipboard = { writeText: vi.fn() };
  for (const share of [undefined, vi.fn().mockRejectedValue(new Error())]) {
    expect(
      await sharePage(page, { clipboard, share } as unknown as Navigator),
    ).toBe("copied");
  }
  expect(clipboard.writeText.mock.calls).toEqual([[page.url], [page.url]]);
});

it("says so when the clipboard refuses too, instead of that it was copied", async () => {
  const refuse = vi.fn().mockRejectedValue(new Error("blocked"));
  expect(
    await sharePage(page, {
      clipboard: { writeText: refuse },
      share: refuse,
    } as unknown as Navigator),
  ).toBe("failed");
});

it("quietly handles cancellation", async () => {
  const share = vi.fn().mockRejectedValue(new DOMException("", "AbortError"));
  const clipboard = { writeText: vi.fn() };
  expect(
    await sharePage(page, { clipboard, share } as unknown as Navigator),
  ).toBe("");
  expect(share).toHaveBeenCalledWith(page);
  expect(clipboard.writeText).not.toHaveBeenCalled();
});

it("builds private message links for an invite, with the sentence and the link, spaces as %20", () => {
  const invite = {
    title: "Lesson with Sam",
    url: "https://example.org/live/abc",
    text: 'Join my live lesson "Lesson with Sam" on Practice Lab:',
  };
  const links = Object.fromEntries(
    messageLinks(invite).map((target) => [target.name, target.href]),
  );
  expect(Object.keys(links)).toEqual([
    "Text message",
    "Email",
    "WhatsApp",
    "Telegram",
  ]);
  const body = `${invite.text} ${invite.url}`;
  expect(links["Text message"]).toBe(`sms:?&body=${encodeURIComponent(body)}`);
  expect(links["Text message"]).not.toContain("+");
  expect(links.Email).toBe(
    `mailto:?subject=Lesson%20with%20Sam&body=${encodeURIComponent(body)}`,
  );
  expect(new URL(links.WhatsApp!).searchParams.get("text")).toBe(body);
  const telegram = new URL(links.Telegram!).searchParams;
  expect([telegram.get("url"), telegram.get("text")]).toEqual([
    invite.url,
    invite.text,
  ]);
});

it("falls back to the title when an invite has no sentence, and keeps the social targets' labels", () => {
  const [sms] = messageLinks(page);
  expect(decodeURIComponent(sms!.href)).toBe(
    `sms:?&body=${page.title} ${page.url}`,
  );
  expect(socialLinks(page).map((target) => target.label)).toEqual([
    "Share on X",
    "Share on Facebook",
    "Share on Reddit",
    "Share on Bluesky",
    "Share on LinkedIn",
  ]);
});
