import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

// Publishing and the tool's picture: the check comes first, and publishing never waits for the picture.
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));

const mocks = vi.hoisted(() => ({
  check: vi.fn(),
  drawTool: vi.fn(),
  community: {
    canWrite: () => true,
    get: vi.fn(async () => null),
    summary: async () => null,
    publish: vi.fn(async (entry: object) => entry),
    report: vi.fn(async () => {}),
  },
}));
const services = {
  community: mocks.community,
  tools: {},
  auth: { idToken: async () => null },
  user: { id: "u1", name: "Ana", isGuest: false },
};
vi.mock("../app/services", () => ({ useServices: () => services }));
vi.mock("../app/settings/settings", () => ({ useAiOff: () => false }));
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
vi.mock("../services/community/publish-check", () => ({
  checkBeforePublish: mocks.check,
}));
vi.mock("../services/tools/drawings", () => ({ drawTool: mocks.drawTool }));

import { PublishPanel } from "./PublishPanel";

// Where the keyboard is, which the panel looks at after a press.
vi.stubGlobal("document", { activeElement: null });

const manifest = {
  id: "t1",
  title: "Drone",
  description: "",
  category: "Theory",
};

async function publish(drawing?: string) {
  const panel = mount(() =>
    PublishPanel({
      record: {
        id: "t1",
        ...(drawing === undefined ? {} : { drawing }),
      } as never,
      version: { id: "v1", number: 1, tool: { manifest } } as never,
      openRequest: 1,
    }),
  );
  await panel.settle();
  const form = find(panel.result, (e) => e.type === "form")!;
  (form.props.onSubmit as (e: object) => void)({ preventDefault: () => {} });
  await panel.settle();
  return panel;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.check.mockResolvedValue({ verdict: "ok", reason: "" });
  mocks.drawTool.mockResolvedValue(undefined);
});

it("is published while the picture is still being drawn, and when drawing fails", async () => {
  for (const drawing of [
    () => new Promise(() => {}),
    () => Promise.reject(new Error("no")),
  ]) {
    mocks.drawTool.mockImplementationOnce(drawing);
    const panel = await publish();
    expect(mocks.drawTool).toHaveBeenCalled();
    expect(
      find(panel.result, (e) => e.props.children === "Unpublish")!.props
        .disabled,
    ).toBe(false);
  }
  expect(mocks.community.publish).toHaveBeenCalledTimes(2);
});

it("draws nothing for a tool the check blocks", async () => {
  mocks.check.mockResolvedValue({ verdict: "block", reason: "No." });
  await publish();
  expect(mocks.community.publish).not.toHaveBeenCalled();
  expect(mocks.drawTool).not.toHaveBeenCalled();
});

it("draws nothing for a tool whose owner took the picture off, and says so on its entry", async () => {
  await publish("");
  expect(mocks.community.publish).toHaveBeenCalledWith(
    expect.objectContaining({ drawing: "" }),
  );
  expect(mocks.drawTool).not.toHaveBeenCalled();
});
