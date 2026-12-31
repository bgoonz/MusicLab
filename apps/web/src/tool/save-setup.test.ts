import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

const read = vi.hoisted(() => ({ now: {} as Record<string, unknown> }));
vi.mock("../app/load", () => ({ useLoad: () => read.now }));
vi.mock("../app/services", () => ({
  useServices: () => ({ setups: {}, progress: {} }),
}));
// The notice floats once the page runs (tests/e2e/tool-page/setups.spec.ts); here, what it is given.
vi.mock("../app/interaction/RetryNotice", () => ({
  RetryNotice: (p: { testId: string; message: string; extra: ReactNode }) =>
    createElement("div", { "data-testid": p.testId }, p.message, p.extra),
}));
import { useToolSetup } from "./SaveSetup";

let waiting = false;
function Page() {
  const setup = useToolSetup(
    { ref: { kind: "template", file: "looper" }, title: "Looper" },
    null,
  );
  waiting = setup.waiting;
  return createElement("div", null, setup.notice);
}
const show = (query: string) =>
  renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/practice/looper${query}`] },
      createElement(Page),
    ),
  );
const SETUP = `?setup=setup-${"a".repeat(32)}`;
const FAILED = {
  status: "failed",
  error: new Error("offline"),
  retry: () => {},
};

beforeEach(() => {
  read.now = { status: "loaded", value: null, retry: () => {} };
});

it("holds the tool back and says why when its setup couldn't be read", () => {
  read.now = FAILED;
  const html = show(SETUP);
  expect(waiting).toBe(true);
  expect(html).toContain('data-testid="setup-failed"');
  expect(html).toContain("The tool didn&#x27;t load.");
  expect(html).toContain("Open the tool without it");
});

it("opens the tool by itself when the setup is gone, or none was asked for", () => {
  expect(show(SETUP)).toContain('data-testid="setup-missing"');
  expect(waiting).toBe(false);
  read.now = FAILED;
  expect(show("")).toBe("<div></div>");
  expect(waiting).toBe(false);
});
