import { describe, expect, it, vi } from "vitest";
import { askBeforeLeaving, leavePage, leavingHref } from "./leave-warning";

const here = { origin: "https://x.test", pathname: "/workshop", search: "" };
const plain = {
  button: 0,
  defaultPrevented: false,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
};
const link = (href: string, extra = {}) => ({
  href,
  target: "",
  download: false,
  ...extra,
});

describe("leavingHref", () => {
  it("returns the address of a plain click on a link to another page", () => {
    expect(leavingHref(plain, link("https://x.test/tools?a=1#b"), here)).toBe(
      "/tools?a=1#b",
    );
  });
  it("ignores clicks that don't leave the page", () => {
    expect(leavingHref(plain, null, here)).toBeNull();
    expect(
      leavingHref(plain, link("https://x.test/workshop#code"), here),
    ).toBeNull();
    expect(
      leavingHref(plain, link("https://other.test/tools"), here),
    ).toBeNull();
    expect(
      leavingHref(plain, link("/tools", { target: "_blank" }), here),
    ).toBeNull();
    expect(
      leavingHref(plain, link("/tools", { download: true }), here),
    ).toBeNull();
    expect(
      leavingHref({ ...plain, ctrlKey: true }, link("/tools"), here),
    ).toBeNull();
    expect(
      leavingHref({ ...plain, button: 1 }, link("/tools"), here),
    ).toBeNull();
    expect(
      leavingHref({ ...plain, defaultPrevented: true }, link("/tools"), here),
    ).toBeNull();
  });
});

describe("leavePage, the app's own ←", () => {
  it("leaves at once when nothing is unsaved", () => {
    const leave = vi.fn();
    leavePage(leave);
    expect(leave).toHaveBeenCalledOnce();
  });

  it("asks first while a page has unsaved work, and stays on a no", async () => {
    let answer = false;
    const stop = askBeforeLeaving(async () => answer);
    const leave = vi.fn();
    leavePage(leave);
    await new Promise((resolve) => setTimeout(resolve));
    expect(leave).not.toHaveBeenCalled();
    answer = true;
    leavePage(leave);
    await vi.waitFor(() => expect(leave).toHaveBeenCalledOnce());
    stop();
    leavePage(leave);
    expect(leave).toHaveBeenCalledTimes(2);
  });
});
