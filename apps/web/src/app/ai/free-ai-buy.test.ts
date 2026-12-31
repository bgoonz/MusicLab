import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const fake = vi.hoisted(() => ({ ai: {} as Record<string, unknown> }));
vi.mock("./ai", () => ({
  useAi: () => fake.ai,
  useFreeOffer: () => null,
  useBuildPoolStatus: () => null,
}));
vi.mock("../settings/settings", () => ({ useAiOff: () => false }));
vi.mock("../account/useWarmAppCheck", () => ({ useWarmAppCheck: () => {} }));
vi.mock("../../services/analytics/funnel", () => ({
  reportFunnelOnce: () => {},
}));
vi.mock("../services", () => ({
  useServices: () => ({ auth: { canSignIn: true }, user: { isGuest: false } }),
}));

import { AiUsage } from "./free-ai";

it("comes back from paying to the page it was bought on, where the request was typed", () => {
  vi.stubGlobal("location", { pathname: "/templates/looper/edit" });
  const free = {
    remaining: 0,
    limit: 2,
    repairsRemaining: 1,
    assists: { remaining: 1, limit: 10 },
  };
  for (const toolSource of ["free", "none"]) {
    fake.ai = { ready: true, toolSource, free };
    const { result } = mount(() => AiUsage({ kind: "build", explain: false }));
    const button = find(
      result,
      (e) => e.props.placement === "free_builds_used",
    );
    expect(button?.props.returnTo).toBe("/templates/looper/edit");
  }
});
