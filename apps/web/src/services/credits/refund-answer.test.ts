import { expect, it, vi } from "vitest";

const answer = vi.hoisted(() => ({ status: 200 }));
vi.mock("../ai/builds/generation", () => ({ FREE_API: "https://worker.test" }));
vi.mock("../worker-request", () => ({
  workerFetch: async () =>
    Response.json({ error: "No." }, { status: answer.status }),
}));

import { requestCreditRefund } from "./billing";
import { RefundRefused } from "./refund-outcome";

it.each([
  [401, true],
  [403, true],
  [429, true],
  // One is being made already, or it stopped part-way: money may have gone back.
  [409, false],
  [500, false],
  [503, false],
])("HTTP %i: turned down before it began: %s", async (status, refused) => {
  answer.status = status;
  const error: unknown = await requestCreditRefund("token", "requested").catch(
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(Error);
  expect(error instanceof RefundRefused).toBe(refused);
});
