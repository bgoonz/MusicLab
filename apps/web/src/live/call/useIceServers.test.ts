import { expect, it, vi } from "vitest";

const answer = vi.hoisted(() => ({ body: {} as object }));
vi.mock("../../services/worker-request", () => ({
  workerFetch: async () => Response.json(answer.body),
}));

import { buyRelayHour, canKeep } from "./useIceServers";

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

it("knows before paying that this tab can't keep the hour", () => {
  const kept = new Map<string, string>();
  const storage = {
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
  vi.stubGlobal("sessionStorage", storage);
  expect(canKeep("room")).toBe(true);
  expect(kept.size).toBe(0);
  vi.stubGlobal("sessionStorage", {
    ...storage,
    setItem: () => {
      throw new DOMException("no", "SecurityError");
    },
  });
  expect(canKeep("room")).toBe(false);
  vi.unstubAllGlobals();
});
