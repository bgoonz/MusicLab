import { expect, it, vi } from "vitest";
import { cloudSyncApp, type CloudSyncPlugin } from "./cloud-sync";

// It watches the page, which Node has none of; screen-awake.test.ts tests it.
vi.mock("../sandbox/tool-view/wake-lock", () => ({
  createScreenAwake: () => ({ set: () => {} }),
}));

function phone(first: boolean | Error = false) {
  let tell: (now: { metered: boolean }) => void = () => {};
  const plugin = {
    signIn: vi.fn<CloudSyncPlugin["signIn"]>(),
    network: async () => {
      if (first instanceof Error) throw first;
      return { metered: first };
    },
    addListener: async (_: "network", listener: typeof tell) => {
      tell = listener;
    },
  } satisfies CloudSyncPlugin;
  return { plugin, tell: (metered: boolean) => tell({ metered }) };
}

it("is nothing in an app without the plugin", async () => {
  expect(await cloudSyncApp(phone().plugin, false)).toBeNull();
});

it("tells of mobile data, once per change", async () => {
  const { plugin, tell } = phone(false);
  const { network } = (await cloudSyncApp(plugin, true))!;
  const heard = vi.fn();
  const stop = network.onChange(heard);
  expect(network.metered()).toBe(false);
  tell(true);
  tell(true);
  expect(network.metered()).toBe(true);
  expect(heard).toHaveBeenCalledTimes(1);
  stop();
  tell(false);
  expect(heard).toHaveBeenCalledTimes(1);
});

it("holds big files while the phone can't say", async () => {
  const { plugin } = phone(new Error("no answer"));
  expect((await cloudSyncApp(plugin, true))!.network.metered()).toBe(true);
});

it("gives the answer of the sign-in window, and null when it was closed", async () => {
  const { plugin } = phone();
  const app = (await cloudSyncApp(plugin, true))!;
  const url = "https://accounts.google.com/allow";
  plugin.signIn.mockResolvedValueOnce({ state: "ios.s", code: "c" });
  expect(await app.signIn(url)).toEqual({ state: "ios.s", code: "c" });
  expect(plugin.signIn).toHaveBeenCalledWith({ url });
  // Cancel on the service's own page.
  plugin.signIn.mockResolvedValueOnce({ state: "ios.s" });
  expect(await app.signIn(url)).toEqual({ state: "ios.s", code: null });
  plugin.signIn.mockRejectedValueOnce(
    Object.assign(new Error("closed"), { code: "cancelled" }),
  );
  expect(await app.signIn(url)).toBeNull();
  plugin.signIn.mockRejectedValueOnce(new Error("broken"));
  await expect(app.signIn(url)).rejects.toThrow("broken");
});
