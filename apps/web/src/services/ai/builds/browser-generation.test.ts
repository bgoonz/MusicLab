import { expect, it, vi } from "vitest";

const load = vi.hoisted(() => vi.fn());
vi.mock("../../../library/templates/templates", async (original) => ({
  ...(await original<typeof import("../../../library/templates/templates")>()),
  loadTemplateSources: load,
}));

import { createBrowserGenerator } from "./browser-generation";

it("downloads the templates again after a failed try, and only once after that", async () => {
  vi.stubGlobal("window", { location: { origin: "https://example.test" } });
  load.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  load.mockResolvedValue([]);
  await expect(createBrowserGenerator("key")).rejects.toThrow(
    "Failed to fetch",
  );
  await expect(createBrowserGenerator("key")).resolves.toMatchObject({
    kind: "browser",
  });
  await createBrowserGenerator("key");
  expect(load).toHaveBeenCalledTimes(2);
});
