import { it, expect, afterEach, vi } from "vitest";
import { createServer } from "node:net";
import { once } from "node:events";
import { ports } from "./e2e-run.mjs";
import verify from "./verify-servers.mjs";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("refuses an occupied server and releases the other port on failure", async () => {
  const pair = await ports({});
  const s = createServer().listen(Number(pair.E2E_SANDBOX_PORT), "127.0.0.1");
  await once(s, "listening");
  try {
    await expect(ports(pair)).rejects.toMatchObject({ code: "EADDRINUSE" });
  } finally {
    await new Promise<void>((resolve) => s.close(() => resolve()));
  }
  expect((await ports(pair)).PL_E2E_ID).not.toBe(pair.PL_E2E_ID);
});
it("rejects a foreign checkout even when its ports answer", async () => {
  vi.stubEnv("PL_E2E_ID", "expected");
  const response = (tag: string) =>
    new Response(null, { headers: { "x-pl-run": tag } });
  const mock = vi
    .fn()
    .mockResolvedValueOnce(response("app-expected"))
    .mockResolvedValueOnce(response("sandbox-foreign"));
  vi.stubGlobal("fetch", mock);
  await expect(verify()).rejects.toThrow("Unexpected sandbox");
  mock
    .mockResolvedValueOnce(response("app-expected"))
    .mockResolvedValueOnce(response("sandbox-expected"));
  await expect(verify()).resolves.toBeUndefined();
});
