import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
vi.mock("./ai", () => ({
  useAi: () => ({ ready: true, toolSource: "none", free: null }),
  useBuildPoolStatus: () => null,
  useFreeOffer: () => ({
    tiers: [{ model: "m", builds: 2 }],
    assists: { model: "m", builds: 10 },
  }),
}));
vi.mock("../settings/settings", () => ({ useAiOff: () => false }));
vi.mock("../account/useWarmAppCheck", () => ({ useWarmAppCheck: () => {} }));
vi.mock("../services", () => {
  const auth = {
    canSignIn: true,
    signIn: () => Promise.reject({ code: "auth/popup-blocked" }),
  };
  return { useServices: () => ({ auth, user: { isGuest: true } }) };
});

import { AiUsage } from "./free-ai";

it.each([true, false])(
  "says why signing in from the free AI line failed (compact: %s)",
  async (compact) => {
    const line = mount(() => AiUsage({ kind: "build", compact }));
    const signIn = find(line.result, (e) => e.props.children === "Sign in")!;
    (signIn.props.onClick as () => void)();
    await line.settle();
    const alert = find(line.result, (e) => e.props.role === "alert");
    expect(JSON.stringify(alert?.props.children)).toContain(
      "Your browser blocked the sign-in window.",
    );
  },
);
