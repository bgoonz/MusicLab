import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const fake = vi.hoisted(() => ({ left: 0 }));
vi.mock("./ai", () => ({
  useAi: () => {
    const can = { key: false, free: true, credits: false };
    return {
      ready: true,
      optionsOpen: true,
      model: "auto",
      effort: "medium",
      choices: {},
      keySource: "none",
      payers: { build: "free", fix: "free", assist: "free" },
      canPay: { build: can, assist: can },
      free: {
        model: "m",
        effort: "high",
        remaining: fake.left,
        assists: { model: "m", effort: "low", remaining: fake.left },
      },
    };
  },
  useModels: () => [],
}));
vi.mock("../services", () => ({
  useServices: () => ({ user: { isGuest: false } }),
}));
vi.mock("../settings/settings", () => ({
  useUserSettings: () => ({ settings: {}, update: () => {} }),
}));

import { AiOptions } from "./AiOptions";

it.each([
  ["build", 1, "1 build left, once. It does not reset."],
  ["build", 2, "2 builds left, once. It does not reset."],
  ["assist", 1, "1 request left, once. It does not reset."],
  ["assist", 0, "0 requests left, once. It does not reset."],
] as const)("says how many are left: %s, %i", (kind, left, words) => {
  fake.left = left;
  const options = mount(() => AiOptions({ kind }));
  expect(
    find(
      options.result,
      (e) =>
        Array.isArray(e.props.children) && e.props.children.includes(words),
    ),
  ).not.toBeNull();
});
