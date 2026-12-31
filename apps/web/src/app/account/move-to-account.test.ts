import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
// Any language but English.
vi.mock("../../i18n", async (original) => ({
  ...(await original<typeof import("../../i18n")>()),
  t: (english: string) => `«${english}»`,
  tn: (count: number) => `«${count}»`,
}));

const services = vi.hoisted(() => {
  const none = { list: async () => [] };
  return {
    user: { id: "u1", isGuest: false },
    tools: {},
    device: {
      tools: { list: async () => [{ id: "t1" }] },
      lessons: none,
      routines: none,
      sessions: none,
      calendar: none,
      excerpts: none,
      videos: none,
      playlists: none,
      scores: none,
      memory: none,
      setups: none,
    },
  };
});
vi.mock("../services", () => ({ useServices: () => services }));
const moveDeviceTools = vi.hoisted(() => vi.fn());
vi.mock("../../services/account/move", async (original) => ({
  ...(await original<typeof import("../../services/account/move")>()),
  otherProgressCount: async () => 0,
  moveDeviceTools,
}));

import { MoveBanner, MoveButton } from "./move-to-account";

it("offers Move to my account again after a move failed, in every language", async () => {
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  });
  let fail: (error: Error) => void = () => {};
  moveDeviceTools.mockImplementation(
    () => new Promise((_, reject) => (fail = reject)),
  );
  const page = mount(() => MoveButton({ onMoved: () => {} }));
  await page.settle();
  const button = () =>
    find(page.result, (e) => e.props.children === "«Move to my account»")!
      .props;
  (button().onClick as () => void)();
  await page.settle();
  expect(button().disabled).toBe(true);
  fail(new Error("offline"));
  await page.settle();
  expect(button().disabled).toBe(false);
});

it("offers the move to someone signed in with things on this device, and to nobody else", async () => {
  const banner = mount(() => MoveBanner({ onMoved: () => {} }));
  await banner.settle();
  expect(
    (banner.result?.props as { "data-testid"?: string })["data-testid"],
  ).toBe("move-banner");
  services.user.isGuest = true;
  const guest = mount(() => MoveBanner({ onMoved: () => {} }));
  await guest.settle();
  expect(guest.result).toBeNull();
  services.user.isGuest = false;
});

it("offers it when only a setup is left on this device", async () => {
  const { device } = services;
  const { tools, setups } = device;
  device.setups = tools as typeof setups;
  device.tools = setups as typeof tools;
  const banner = mount(() => MoveBanner({ onMoved: () => {} }));
  await banner.settle();
  Object.assign(device, { tools, setups });
  expect(banner.result).not.toBeNull();
});

it("with no room left on this device the move goes on, and a retry knows the tools already moved", async () => {
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: () => {},
  });
  const seen: Record<string, string>[] = [];
  moveDeviceTools.mockImplementation(
    async (
      _from: unknown,
      _to: unknown,
      onProgress: (done: number, total: number) => void,
      renamed: Map<string, string>,
    ) => {
      seen.push(Object.fromEntries(renamed));
      renamed.set("t1", "t1-copy");
      onProgress(1, 2);
      throw new Error("offline");
    },
  );
  const page = mount(() => MoveButton({ onMoved: () => {} }));
  const press = async () => {
    const button = find(
      page.result,
      (e) => e.props.children === "«Move to my account»",
    )!;
    (button.props.onClick as () => void)();
    await page.settle();
  };
  await press();
  await press();
  expect(seen).toEqual([{}, { t1: "t1-copy" }]);
});
