import { afterEach, expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
vi.mock("../services", () => ({
  useServices: () => ({ auth: { canSignIn: true }, user: { isGuest: true } }),
}));
vi.mock("../interaction/action", () => ({
  useSignIn: () => ({ signIn: async () => true, error: "" }),
}));

import { SignInNudge } from "./SignInNudge";

afterEach(() => vi.unstubAllGlobals());

it("shows, and goes when dismissed, where the browser blocks storage", () => {
  const blocked = () => {
    throw new DOMException("Access is denied", "SecurityError");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  const nudge = mount(() => SignInNudge());
  const notNow = find(nudge.result, (e) => e.props.children === "Not now")!;
  (notNow.props.onClick as () => void)();
  nudge.render();
  expect(nudge.result).toBeNull();
});
