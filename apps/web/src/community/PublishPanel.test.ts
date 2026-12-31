import { expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));

const community = vi.hoisted(() => ({
  canWrite: () => true,
  get: vi.fn(),
  summary: async () => null,
  publish: vi.fn(),
}));
const services = vi.hoisted(() => ({
  community: null as unknown,
  tools: {},
  auth: { idToken: async () => null },
  user: { id: "u1", name: "Ana Real-Name", isGuest: false },
}));
vi.mock("../app/services", () => ({
  useServices: () => Object.assign(services, { community }),
}));
vi.mock("../app/settings/settings", () => ({ useAiOff: () => true }));
vi.mock("../app/account/useWarmAppCheck", () => ({
  useWarmAppCheck: () => {},
}));
vi.mock("../app/interaction/dialogs/ConfirmDialog", () => ({
  useConfirm: () => ({ confirm: async () => true, dialog: null }),
}));
vi.mock("../app/interaction/action", () => ({
  ActionError: () => null,
  useSignIn: () => ({ signIn: () => {}, error: null }),
}));

import { PublishPanel } from "./PublishPanel";

// Where the keyboard is, which the panel looks at after a press.
vi.stubGlobal("document", { activeElement: null });

const manifest = {
  id: "t1",
  title: "Drone",
  description: "",
  category: "theory",
};
const published = {
  id: "u1_t1",
  ownerId: "u1",
  ownerName: "Cello Fan",
  toolId: "t1",
  version: 1,
  category: "ear training",
  instrument: "cello",
  level: "beginner",
};

it("publishing a newer version keeps the name, category and tags chosen before", async () => {
  community.get.mockResolvedValue(published);
  community.publish.mockImplementation(async (entry) => entry);
  const panel = mount(() =>
    PublishPanel({
      record: { id: "t1" } as never,
      version: { id: "v2", number: 2, tool: { manifest } } as never,
    }),
  );
  await panel.settle();
  // The button beside the published version: publish this one instead.
  const instead = find(
    panel.result,
    (e) => e.props.children === "Publish version 2 instead",
  )!;
  (instead.props.onClick as () => void)();
  await panel.settle();
  expect(community.publish).toHaveBeenCalledWith(
    expect.objectContaining({
      version: 2,
      ownerName: "Cello Fan",
      category: "ear training",
      instrument: "cello",
      level: "beginner",
    }),
  );
});

it("publishes under the name of whoever signed in on the page, not the guest's", async () => {
  community.get.mockResolvedValue(null);
  const ana = services.user;
  services.user = { id: "guest", name: "Guest", isGuest: true };
  const panel = mount(() =>
    PublishPanel({
      record: { id: "t1" } as never,
      version: { id: "v1", number: 1, tool: { manifest } } as never,
      openRequest: 1,
    }),
  );
  await panel.settle();
  services.user = ana;
  panel.render();
  await panel.settle();
  expect(
    find(panel.result, (e) => e.props["data-testid"] === "publish-name")!.props
      .value,
  ).toBe("Ana");
});

it("doesn't offer Publish while it can't tell whether the tool is published, and looks again", async () => {
  community.get.mockRejectedValueOnce(new Error("unavailable"));
  const panel = mount(() =>
    PublishPanel({
      record: { id: "t1" } as never,
      version: { id: "v1", number: 1, tool: { manifest } } as never,
    }),
  );
  await panel.settle();
  expect(
    find(panel.result, (e) => e.props["data-testid"] === "publish"),
  ).toBeNull();
  community.get.mockResolvedValue(published);
  const again = find(panel.result, (e) => "onRetry" in e.props)!;
  (again.props.onRetry as () => void)();
  await panel.settle();
  expect(
    find(panel.result, (e) => e.props["data-testid"] === "view-published"),
  ).not.toBeNull();
});
