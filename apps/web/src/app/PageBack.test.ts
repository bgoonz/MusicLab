import { expect, it } from "vitest";
import { hasPageBefore } from "./PageBack";

it("knows a jump link on a page from the first page of a visit", () => {
  const at = (key: string, pathname: string, hash = "") => ({
    key,
    pathname,
    hash,
  });
  expect(hasPageBefore(at("default", "/templates"), null)).toBe(false);
  expect(hasPageBefore(at("k1", "/templates"), null)).toBe(true);
  // "#rhythm" pressed on a page come to from another, and on the first page of the visit.
  const jump = at("default", "/templates", "#rhythm");
  expect(hasPageBefore(jump, { pathname: "/templates", back: true })).toBe(
    true,
  );
  expect(hasPageBefore(jump, { pathname: "/templates", back: false })).toBe(
    false,
  );
  // Back at the first page.
  expect(
    hasPageBefore(at("default", "/"), { pathname: "/templates", back: true }),
  ).toBe(false);
});
