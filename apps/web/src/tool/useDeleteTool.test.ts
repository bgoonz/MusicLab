import { expect, it, vi } from "vitest";
import { mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
const confirm = vi.hoisted(() => vi.fn(async () => true));
vi.mock("../app/interaction/dialogs/ConfirmDialog", () => ({
  useConfirm: () => ({ confirm, dialog: null }),
}));
const services = vi.hoisted(() => ({
  user: { id: "u1", isGuest: false },
  community: { canWrite: () => true, get: vi.fn() },
  tools: { trash: vi.fn(async () => {}) },
}));
vi.mock("../app/services", () => ({ useServices: () => services }));

import { useDeleteTool } from "./useDeleteTool";

it("doesn't delete a tool while it can't tell whether it's published", async () => {
  services.community.get.mockRejectedValue(new Error("no connection"));
  const { deleteTool } = mount(() => useDeleteTool()).result;
  expect(await deleteTool({ id: "t1", title: "Mine" })).toBe(false);
  expect(services.tools.trash).not.toHaveBeenCalled();
  expect(confirm).toHaveBeenCalledOnce();

  services.community.get.mockResolvedValue(null);
  expect(await deleteTool({ id: "t1", title: "Mine" })).toBe(true);
  expect(services.tools.trash).toHaveBeenCalledWith("t1");
});
