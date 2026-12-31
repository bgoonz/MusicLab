import { beforeEach, expect, it, vi } from "vitest";
import { find as findElement, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const services = vi.hoisted(() => ({
  user: { id: "u1", isGuest: false },
  device: {
    tools: { get: async (id: string) => (id === "mine" ? { id } : null) },
  },
}));
vi.mock("../services", () => ({ useServices: () => services }));
const navigate = vi.hoisted(() => vi.fn());
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useNavigate: () => navigate,
  useLocation: () => ({ pathname: "/t/mine/edit" }),
}));

import { MissingItem, deviceTool } from "./MissingItem";
import { NotFoundPage } from "../load";
import { MoveButton } from "./move-to-account";

const onMoved = vi.fn();
const show = async (id: string, find: typeof deviceTool = deviceTool) => {
  const page = mount(() => MissingItem({ id, find, detail: "Gone.", onMoved }));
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

it("moves it from here: the page is read again, or opened at its new address if it had to get one", async () => {
  const button = findElement(await show("mine"), (e) => e.type === MoveButton);
  const moved = button!.props.onMoved as (r: Map<string, string>) => void;
  moved(new Map());
  expect(onMoved).toHaveBeenCalledOnce();
  expect(navigate).not.toHaveBeenCalled();
  moved(new Map([["mine", "mine-2"]]));
  expect(navigate).toHaveBeenCalledWith("/t/mine-2/edit", { replace: true });
  expect(onMoved).toHaveBeenCalledOnce();
});
