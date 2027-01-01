import { expect, it, vi } from "vitest";

const answer = vi.hoisted(() => ({ body: {} as object }));
vi.mock("../../services/worker-request", () => ({
  workerFetch: async () => Response.json(answer.body),
}));

import { buyRelayHour } from "./useIceServers";

it("counts the bought hour from now, whatever this device's clock says", async () => {
  const iceServers = [{ urls: ["turn:turn.example"] }];
  // The server's time is two hours behind this device's: by it, the hour would be over already.
  const expiresAt = Date.now() - 3_600_000;
  answer.body = { iceServers, expiresAt, expiresInMs: 3_600_000 };
  const { expiresAt: ends } = await buyRelayHour("token");
  expect(ends - Date.now()).toBeGreaterThan(3_590_000);
  // A Worker from before doesn't say what is left.
  answer.body = { iceServers, expiresAt };
  expect((await buyRelayHour("token")).expiresAt).toBe(expiresAt);
});
