import { expect, it, vi } from "vitest";
import { loadAgain } from "./load-again";

it("asks again after a failure, and only once when it worked", async () => {
  const load = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(new Error("no connection"))
    .mockResolvedValue("recorder");
  const recorder = loadAgain(load);
  const first = [recorder(), recorder()];
  await expect(first[0]).rejects.toThrow("no connection");
  await expect(first[1]).rejects.toThrow("no connection");
  expect(load).toHaveBeenCalledTimes(1);
  expect(await recorder()).toBe("recorder");
  expect(await recorder()).toBe("recorder");
  expect(load).toHaveBeenCalledTimes(2);
});
