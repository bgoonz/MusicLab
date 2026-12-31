import { beforeEach, expect, it, vi } from "vitest";
import { mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
const services = vi.hoisted(() => ({
  user: { id: "u1", isGuest: false },
  device: {
    tools: { get: async (id: string) => (id === "mine" ? { id } : null) },
  },
}));
vi.mock("./services", () => ({ useServices: () => services }));

import { MissingItem, deviceTool } from "./MissingItem";
import { NotFoundPage } from "./load";

const show = async (id: string, find: typeof deviceTool = deviceTool) => {
  const page = mount(() => MissingItem({ id, find, detail: "Gone." }));
  await page.settle();
  return page.result as {
    type: unknown;
    props: { "data-testid"?: string; detail?: string };
  };
};
beforeEach(() => {
  services.user.isGuest = false;
});

it("says a tool made before signing in is still on this device, not deleted", async () => {
  expect((await show("mine")).props["data-testid"]).toBe("only-on-device");
});

it("says not found for anything else, a guest's own missing tool, or a device that can't be read", async () => {
  expect((await show("other")).type).toBe(NotFoundPage);
  const broken = async () => Promise.reject(new Error("blocked"));
  expect((await show("mine", broken)).type).toBe(NotFoundPage);
  services.user.isGuest = true;
  const guest = await show("mine");
  expect(guest.type).toBe(NotFoundPage);
  expect(guest.props.detail).toBe("Gone.");
});
