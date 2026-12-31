import type { FreeStatus } from "@practice-lab/protocol";
import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));

const fake = vi.hoisted(() => ({
  user: { id: "guest", isGuest: true },
  status: (() =>
    Promise.reject(new Error("not set"))) as () => Promise<unknown>,
  payer: undefined as string | undefined,
}));
vi.mock("../../services/ai/generation", () => ({
  FREE_API: "https://worker.test",
  fetchFreeStatus: () => fake.status(),
  fetchServerStatus: async () => null,
  fetchFreeOffer: async () => null,
  fetchModels: async () => [],
}));
vi.mock("../services", () => {
  const auth = { canSignIn: true, idToken: async () => "token" };
  const secrets = { get: async () => null };
  return { useServices: () => ({ auth, secrets, user: fake.user }) };
});
vi.mock("../settings/settings", () => ({
  useUserSettings: () => ({
    settings: {
      aiPayer: fake.payer,
      instrument: "",
      generationInstructions: "",
    },
    loaded: true,
    update: () => {},
  }),
}));
vi.mock("../../services/ai/build-choices", () => ({
  readBuildChoices: () => ({}),
  saveBuildChoices: () => ({}),
}));
vi.mock("../../ui/TryAgain", () => ({ useWhenBackOnline: () => {} }));
vi.mock("../../i18n", async (original) => ({
  ...(await original<typeof import("../../i18n")>()),
  useLanguage: () => "en",
}));

import { AiProvider } from "./ai";

interface Value {
  ready: boolean;
  free: FreeStatus | null;
  freeMessage: string | null;
  assistMessage: string | null;
}

const allowance = (change: Partial<FreeStatus> = {}) =>
  ({
    remaining: 2,
    limit: 2,
    repairsRemaining: 0,
    assists: { remaining: 10, limit: 10 },
    budgetOpen: true,
    paused: false,
    resetsAt: "2027-01-01T00:00:00Z",
    ...change,
  }) as FreeStatus;

function provider() {
  const mounted = mount(() => AiProvider({ children: null }));
  const value = () =>
    find(mounted.result, (e) => "value" in e.props)!.props.value as Value;
  return { mounted, value };
}

beforeEach(() => {
  fake.user = { id: "u1", isGuest: false };
  fake.payer = undefined;
});

it("says the allowance couldn't be checked, not that a key is needed", async () => {
  fake.status = () => Promise.reject(new TypeError("Failed to fetch"));
  const { mounted, value } = provider();
  await mounted.settle();
  expect(value().ready).toBe(true);
  for (const message of [value().freeMessage, value().assistMessage])
    expect(message).toMatch(/^Your free AI allowance couldn't be checked\./);
});

it("says the month's shared budget is spent while free builds are left", async () => {
  fake.status = async () => allowance({ budgetOpen: false });
  const { mounted, value } = provider();
  await mounted.settle();
  expect(value().freeMessage).toMatch(/^Other people have used up .*January 1/);
});

it("waits for a new account's own allowance after signing in", async () => {
  fake.user = { id: "guest", isGuest: true };
  let answer = (_status: FreeStatus) => {};
  fake.status = () => new Promise((resolve) => (answer = resolve as never));
  const { mounted, value } = provider();
  await mounted.settle();
  expect(value().ready).toBe(true);
  fake.user = { id: "u1", isGuest: false };
  mounted.render();
  await mounted.settle();
  expect(value().ready).toBe(false);
  answer(allowance());
  await mounted.settle();
  expect(value()).toMatchObject({ ready: true, freeMessage: null });
  // Another account: the last one's allowance is not shown for it.
  fake.user = { id: "u2", isGuest: false };
  mounted.render();
  expect(value()).toMatchObject({ ready: false, free: null });
});
