import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const fake = vi.hoisted(() => ({ ai: {} as Record<string, unknown> }));
vi.mock("./ai", () => ({
  useAi: () => ({ ready: true, toolSource: "none", ...fake.ai }),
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

vi.stubGlobal("location", { pathname: "/" });

/** The home page's line, with its sentences' words. */
function line(ai: Record<string, unknown>) {
  fake.ai = ai;
  const { result } = mount(() => AiUsage({ kind: "build", compact: true }));
  const sentence = find(result, (e) => typeof e.props.text === "string");
  return `${JSON.stringify(result)} ${String(sentence?.props.text ?? "")}`;
}

it("says free AI is used up only when it is", () => {
  const usedUp = "You've used all your free AI";
  const unread = "Your free AI allowance couldn't be checked.";
  expect(line({ free: null, freeMessage: unread })).toContain(unread);
  expect(line({ free: null, freeMessage: unread })).not.toContain(usedUp);
  const budget = "Other people have used up this month's budget.";
  expect(line({ free: { remaining: 2 }, freeMessage: budget })).toContain(
    budget,
  );
  expect(
    line({ free: { remaining: 0 }, freeMessage: "Add your key." }),
  ).toContain(usedUp);
});
