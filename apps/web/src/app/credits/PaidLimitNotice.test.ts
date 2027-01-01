import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const mocks = vi.hoisted(() => ({
  refund: vi.fn(),
  token: "token" as string | null,
  /** What reading the credits answers, in turn (the last one stays); null: it fails. */
  reads: [] as (object | null)[],
}));
vi.mock("../../services/worker-request", () => ({
  workerFetch: async () => {
    const read =
      mocks.reads.length > 1 ? mocks.reads.shift() : mocks.reads.at(0);
    if (!read) throw new TypeError("Failed to fetch");
    return Response.json(read);
  },
}));
vi.mock("../../services/credits/billing", () => ({
  requestCreditRefund: mocks.refund,
}));
vi.mock("../services", () => ({
  useServices: () => ({ auth: { idToken: async () => mocks.token } }),
}));
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useNavigate: () => () => {},
  useLocation: () => ({ pathname: "/" }),
}));

import { notifyPaidLimit } from "../../services/credits/paid-limit";
import { PaidLimitNotice } from "./PaidLimitNotice";

const bought = { id: "e1", kind: "purchase", amountMicro: 5_000_000 };
const before = { history: [bought] };
const after = {
  history: [{ id: "e2", kind: "refund", amountMicro: -5_000_000 }, bought],
};

vi.stubGlobal("window", new EventTarget());
beforeEach(() => {
  mocks.token = "token";
  mocks.reads = [before];
  mocks.refund.mockReset();
});

async function pressRefund() {
  const host = mount(() => PaidLimitNotice());
  notifyPaidLimit("The limit is reached.");
  host.render();
  const dialog = host.result!;
  const Notice = dialog.type as (props: unknown) => unknown;
  const notice = mount(() => Notice(dialog.props));
  const refund = find(
    notice.result,
    (e) => e.props["data-testid"] === "paid-limit-refund",
  )!;
  (refund.props.onClick as () => void)();
  await notice.settle();
  await notice.settle();
  const text = (key: string, value: string) =>
    find(notice.result, (e) => e.props[key] === value)?.props.children;
  return {
    said: text("data-testid", "paid-limit-refunded"),
    failed: text("role", "alert"),
  };
}

it("says there is nothing bought to refund, instead of a failure", async () => {
  mocks.refund.mockResolvedValue(null);
  expect(await pressRefund()).toEqual({
    said: "You don't have any unused purchased credits to refund.",
    failed: undefined,
  });
});

it("says it couldn't when the refund failed, or without a sign-in to ask with", async () => {
  mocks.refund.mockRejectedValue(new Error("HTTP 500"));
  expect((await pressRefund()).failed).toContain("Couldn't refund right now.");
  mocks.token = null;
  expect((await pressRefund()).failed).toContain("Couldn't refund right now.");
});

it("says a refund went through when only its answer was lost", async () => {
  mocks.reads = [before, after];
  mocks.refund.mockRejectedValue(new TypeError("Failed to fetch"));
  expect(await pressRefund()).toEqual({
    said: "Refunded to your card",
    failed: undefined,
  });
  // Pressed again after that answer was lost: there is nothing left, because it went through.
  mocks.reads = [before, after];
  mocks.refund.mockResolvedValue(null);
  expect((await pressRefund()).said).toBe("Refunded to your card");
});

it("doesn't say so without knowing what had been refunded before", async () => {
  mocks.reads = [null, after];
  mocks.refund.mockRejectedValue(new TypeError("Failed to fetch"));
  expect((await pressRefund()).failed).toContain("Couldn't refund right now.");
});
