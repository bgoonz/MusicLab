import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const fake = vi.hoisted(() => ({
  /** What reading the credits answers, in turn (the last one stays); null: it fails. */
  reads: [] as unknown[],
  refund: vi.fn(),
  refreshFree: vi.fn(),
}));
vi.mock("../../services/ai/builds/generation", () => ({
  FREE_API: "https://worker.test",
}));
vi.mock("../../services/worker-request", () => ({
  workerFetch: async () => {
    const read = fake.reads.length > 1 ? fake.reads.shift() : fake.reads.at(0);
    if (!read) throw new TypeError("Failed to fetch");
    return Response.json(read);
  },
}));
vi.mock("../../services/credits/billing", () => ({
  requestCreditRefund: fake.refund,
  CheckoutError: class extends Error {},
}));
vi.mock("../../services/analytics/funnel", () => ({
  funnelConnected: () => false,
  reportFunnelOnce: () => {},
}));
vi.mock("./checkout-measurement-deps", () => ({}));
vi.mock("../ai/ai", () => ({
  useAi: () => ({
    free: null,
    keySource: "none",
    payer: "credits",
    refreshFree: fake.refreshFree,
  }),
  useFreeOffer: () => null,
}));
vi.mock("../interaction/dialogs/ConfirmDialog", () => ({
  useConfirm: () => ({ confirm: async () => true, dialog: null }),
}));
vi.mock("../services", () => {
  const services = {
    auth: { idToken: async () => "token" },
    user: { id: "u1", isGuest: false },
  };
  return { useServices: () => services };
});
vi.mock("../account/useWarmAppCheck", () => ({ useWarmAppCheck: () => {} }));
vi.mock("../interaction/action", () => ({
  ActionError: () => null,
  useResetOnReturn: () => {},
  useSignIn: () => ({ signIn: async () => {}, error: "" }),
}));

import { BillingPanel } from "./Credits";

const bought = {
  id: "e1",
  kind: "purchase",
  amountMicro: 5_000_000,
  balanceAfterMicro: 5_000_000,
  note: null,
  createdAt: 1,
};
const before = {
  enabled: true,
  purchasesOpen: true,
  packs: [],
  availableMicro: 5_000_000,
  history: [bought],
};
const after = {
  ...before,
  availableMicro: 0,
  history: [
    {
      ...bought,
      id: "e2",
      kind: "refund",
      amountMicro: -5_000_000,
      balanceAfterMicro: 0,
      createdAt: 2,
    },
    bought,
  ],
};

beforeEach(() => {
  vi.stubGlobal("location", { search: "", pathname: "/settings", hash: "" });
  vi.stubGlobal("window", globalThis);
  fake.refund.mockReset();
  fake.refreshFree.mockReset();
});

const byId = (root: unknown, id: string) =>
  find(root, (e) => e.props["data-testid"] === id);

async function billing() {
  const panel = mount(() => BillingPanel());
  await panel.settle();
  return panel;
}

async function refundFails(reads: unknown[]) {
  fake.reads = reads;
  fake.refund.mockRejectedValue(new TypeError("Failed to fetch"));
  const panel = await billing();
  (byId(panel.result, "refund-request")!.props.onClick as () => void)();
  await panel.settle();
  await panel.settle();
  return byId(panel.result, "refunds");
}

it("says a refund failed in the refund card, where its button is", async () => {
  const card = await refundFails([before]);
  const alert = find(card, (e) => e.props.role === "alert");
  expect(alert?.props.children).toMatch(/^Couldn't refund your credits/);
  expect(byId(card, "refund-request")).not.toBeNull();
});

it("says a refund went through when only its answer was lost", async () => {
  const card = await refundFails([before, after]);
  expect(find(card, (e) => e.props.role === "alert")).toBeNull();
  expect(byId(card, "refund-done")?.props.children).toBe(
    "Refunded to your card",
  );
  expect(byId(card, "refund-request")).toBeNull();
  // The builder no longer offers to pay with them.
  expect(fake.refreshFree).toHaveBeenCalledTimes(1);
});

it("shows credits just bought once Stripe has confirmed them, without a reload", async () => {
  vi.stubGlobal("location", {
    search: "?credits=bought",
    pathname: "/settings",
    hash: "",
  });
  const none = { ...before, availableMicro: 0, history: [] };
  fake.reads = [none, none, before];
  const later: (() => void)[] = [];
  const realTimeout = globalThis.setTimeout;
  const timer = vi
    .spyOn(globalThis, "setTimeout")
    .mockImplementation(((run: () => void, ms?: number) =>
      ms && ms >= 2_000
        ? later.push(run)
        : realTimeout(run, ms)) as typeof setTimeout);
  const panel = await billing();
  const balance = () =>
    byId(panel.result, "credits-balance")!.props.children as string;
  expect(balance()).toBe("0");
  for (const run of later) {
    run();
    await panel.settle();
    // The balance stays on screen while it is read again.
    expect(balance()).toMatch(/^\d/);
  }
  timer.mockRestore();
  expect(balance()).toBe("500");
  expect(fake.refreshFree).toHaveBeenCalled();
});

it("doesn't say there is no activity when it couldn't be loaded", async () => {
  fake.reads = [null];
  const panel = await billing();
  const text = JSON.stringify(
    find(panel.result, (e) => e.props["aria-labelledby"] === "activity-title"),
  );
  expect(text).toContain("Your credits didn't load.");
  expect(text).not.toContain("Nothing yet");
});

it("promises page help only with enough credits for a question", async () => {
  const shown = async (availableMicro: number) => {
    fake.reads = [{ ...before, availableMicro }];
    const panel = await billing();
    return JSON.stringify(byId(panel.result, "credits"));
  };
  expect(await shown(90_000)).toContain("Credits never expire.");
  expect(await shown(90_000)).not.toContain("page help");
  expect(await shown(100_000)).toContain("They pay for page help");
});
