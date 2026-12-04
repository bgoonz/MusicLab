import { expect, it, vi } from "vitest";
import { canonicalPageUrl } from "./page-meta";
import { sharePage } from "./PageShare";

const page = { title: "About Practice Lab", url: "https://example.org/about" };

it("uses the configured origin or page origin and normalizes the path", () => {
  expect(canonicalPageUrl("/about///", "http://localhost", "https://example.org/")).toBe(page.url);
  expect(canonicalPageUrl("/", "http://localhost", "")).toBe("http://localhost/");
});

it("copies the public URL when sharing is unavailable or fails", async () => {
  const clipboard = { writeText: vi.fn() };
  for (const share of [undefined, vi.fn().mockRejectedValue(new Error())]) {
    expect(await sharePage(page, { clipboard, share } as unknown as Navigator)).toBe("Link copied");
  }
  expect(clipboard.writeText.mock.calls).toEqual([[page.url], [page.url]]);
});

it("quietly handles cancellation", async () => {
  const share = vi.fn().mockRejectedValue(new DOMException("", "AbortError"));
  const clipboard = { writeText: vi.fn() };
  expect(await sharePage(page, { clipboard, share } as unknown as Navigator)).toBe("");
  expect(share).toHaveBeenCalledWith(page);
  expect(clipboard.writeText).not.toHaveBeenCalled();
});
