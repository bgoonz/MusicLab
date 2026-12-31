import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";

const read = vi.hoisted(() => ({
  now: {} as Record<string, unknown>,
  /** Whether this device has it (the notice's own read); the reads and what they answered. */
  asked: [] as (() => Promise<unknown>)[],
  onDevice: {} as Record<string, unknown>,
}));
vi.mock("../../app/load", () => ({
  useLoad: (ask: () => Promise<unknown>) =>
    read.asked.push(ask) % 2 ? read.now : read.onDevice,
}));
const services = vi.hoisted(() => ({
  setups: {},
  progress: {},
  user: { id: "u1", isGuest: true },
  auth: { canSignIn: false },
  device: { setups: { get: async (): Promise<unknown> => null } },
}));
vi.mock("../../app/services", () => ({ useServices: () => services }));
// The notice floats once the page runs (tests/e2e/tool-page/settings/setups.spec.ts); here, what it is given.
vi.mock("../../app/interaction/undo-and-retry/RetryNotice", () => ({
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

// The missing setup's notice is downloaded only once one is missing.
beforeAll(async () => {
  read.now = { status: "loaded", value: null, retry: () => {} };
  expect(show(SETUP)).toBe("<div></div>");
  await vi.waitFor(() => {
    read.asked = [];
    expect(show(SETUP)).toContain("setup-missing");
  });
});
beforeEach(() => {
  read.asked = [];
  read.onDevice = { status: "loaded", value: false };
  services.user.isGuest = true;
  services.auth.canSignIn = false;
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
  read.asked = [];
  read.now = FAILED;
  expect(show("")).toBe("<div></div>");
  expect(waiting).toBe(false);
});

it("says a setup saved before signing in is still on this device, and offers to move it (R10-2-2)", async () => {
  services.user.isGuest = false;
  read.onDevice = { status: "loading" };
  expect(show(SETUP)).toBe("<div></div>");
  // Only one of this tool counts.
  const tool = { kind: "template", file: "looper" };
  services.device.setups.get = async () => ({ tool });
  expect(await read.asked[1]!()).toBe(true);
  services.device.setups.get = async () => ({ tool: { ...tool, file: "x" } });
  expect(await read.asked[1]!()).toBe(false);

  read.asked = [];
  read.onDevice = { status: "loaded", value: true };
  const html = show(SETUP);
  expect(html).toContain("You saved that setup before you signed in");
  expect(html).toContain("Move to my account</button>");
  read.asked = [];
  read.onDevice = { status: "loaded", value: false };
  expect(show(SETUP)).toContain("in your Library any more");
});

it("signed out, says the setup may be in the account and offers to sign in", () => {
  services.auth.canSignIn = true;
  const html = show(SETUP);
  expect(html).toContain("If you saved it in your account, sign in");
  expect(html).toContain('data-testid="sign-in-button"');
});
