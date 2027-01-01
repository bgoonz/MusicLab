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
import { RefundRefused } from "../../services/credits/refund-outcome";
import { PaidLimitNotice } from "./PaidLimitNotice";

const bought = { id: "e1", kind: "purchase", amountMicro: 5_000_000 };
const before = { history: [bought] };
const made = {
  ...bought,
  id: "e2",
  kind: "refund",
  amountMicro: -5_000_000,
  ref: "pi_1:500:auto-1",
};
const undone = {
  ...made,
  id: "e3",
  amountMicro: 5_000_000,
  ref: "pi_1:500:auto-1:undo",
};
const setAside = {
  ...made,
  id: "e4",
  kind: "adjustment",
  ref: "refund-request:r1",
};
const since = (...added: object[]) => ({ history: [...added, bought] });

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
    canAskAgain: !find(
      notice.result,
      (e) => e.props["data-testid"] === "paid-limit-refund",
    )!.props.disabled,
  };
}

it("says there is nothing bought to refund, instead of a failure", async () => {
  mocks.refund.mockResolvedValue(null);
  expect(await pressRefund()).toEqual({
    said: "You don't have any unused purchased credits to refund.",
    failed: undefined,
    canAskAgain: false,
  });
});

it("says it couldn't when the refund failed, or without a sign-in to ask with", async () => {
  mocks.refund.mockRejectedValue(new RefundRefused("HTTP 429"));
  expect((await pressRefund()).failed).toContain("Couldn't refund right now.");
  mocks.token = null;
  expect((await pressRefund()).failed).toContain("Couldn't refund right now.");
});

const LOST = new TypeError("Failed to fetch");
const unsure = {
  said: expect.stringContaining("We couldn't confirm the refund."),
  failed: undefined,
  canAskAgain: false,
};

it("says it failed when Stripe refused and the answer was lost", async () => {
  mocks.reads = [before, since(undone, made)];
  mocks.refund.mockRejectedValue(LOST);
  const { said, failed, canAskAgain } = await pressRefund();
  expect(said).toBeUndefined();
  expect(failed).toContain("Couldn't refund right now.");
  expect(canAskAgain).toBe(true);
});

it("says it is finished by hand when Stripe refused and the credits were set aside", async () => {
  mocks.reads = [before, since(setAside, undone, made)];
  mocks.refund.mockRejectedValue(LOST);
  expect(await pressRefund()).toEqual({
    said: "Your refund is on its way; we'll finish it by hand within 10 days.",
    failed: undefined,
    canAskAgain: false,
  });
});

it.each([
  ["Stripe didn't answer, or the refund is still being made", since(made)],
  ["nothing is written yet", before],
  ["the history can't be read", null],
])(
  "never says what happened, nor offers another refund, when %s",
  async (_, now) => {
    mocks.reads = [before, now];
    mocks.refund.mockRejectedValue(LOST);
    expect(await pressRefund()).toEqual(unsure);
  },
);

it("isn't sure either without knowing what had been refunded before", async () => {
  mocks.reads = [null, since(made)];
  mocks.refund.mockRejectedValue(LOST);
  expect(await pressRefund()).toEqual(unsure);
});

it("says refunded only when the Worker answered that it was", async () => {
  mocks.refund.mockResolvedValue({
    amountMicro: 5_000_000,
    refundedCents: 500,
    currency: "usd",
    pendingMicro: 0,
  });
  expect((await pressRefund()).said).toContain("Refunded $5.00 to your card.");
});
