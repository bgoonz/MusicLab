import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

// The picture on your own tool's card: drawing another one, and taking it off.
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));

const mocks = vi.hoisted(() => ({
  redraw: vi.fn(),
  replace: vi.fn(async () => {}),
  phone: false,
  aiOff: false,
  guest: false,
}));
vi.mock("../app/services", () => {
  const user = { id: "u1", name: "Ana", isGuest: false };
  const services = {
    community: { canWrite: () => false },
    tools: { current: async () => null },
    auth: { idToken: async () => null },
    user,
  };
  return {
    useServices: () => {
      user.isGuest = mocks.guest;
      return services;
    },
  };
});
vi.mock("../app/settings/settings", () => ({ useAiOff: () => mocks.aiOff }));
vi.mock("../app/interaction/action", () => ({
  useSignIn: () => ({ signIn: () => {}, error: null }),
}));
vi.mock("../art/Art", () => ({
  Art: () => null,
  useNoDrawings: () => mocks.phone,
}));
vi.mock("../tool/useDeleteTool", () => ({
  useDeleteTool: () => ({ deleteTool: async () => false, dialog: null }),
}));
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useNavigate: () => () => {},
}));
vi.mock("../services/tools/drawings", () => ({
  redrawTool: mocks.redraw,
  replaceDrawing: mocks.replace,
}));

import { currentUndo } from "../app/interaction/undo-and-retry/undo";
import { ToolCard } from "./ToolCard";

const OLD = "engraving1;640 328;iM8 8L632 8L632 320Z";
const NEW = "engraving1;640 328;iM9 9L632 8L632 320Z";

function card(drawing: string | undefined = OLD, source = "yours" as const) {
  const mounted = mount(() =>
    ToolCard({
      variant: "card",
      source,
      tool: {
        id: "t1",
        title: "Drone",
        category: "Theory",
        versionCount: 1,
        createdAt: 1,
        updatedAt: 1,
        drawing,
      } as never,
    }),
  );
  const item = (testId: string) =>
    find(mounted.result, (e) => e.props.testId === testId);
  return {
    ...mounted,
    item,
    shown: () => item("card-picture")!.props.drawing,
    note: () =>
      find(mounted.result, (e) => e.props.role === "status")?.props.children,
    async press(testId: string) {
      (item(testId)!.props.onSelect as () => void)();
      await mounted.settle();
    },
  };
}

beforeEach(() => {
  Object.assign(mocks, { phone: false, aiOff: false, guest: false });
  mocks.redraw.mockReset().mockResolvedValue({ image: NEW });
  mocks.replace.mockReset().mockResolvedValue(undefined);
});

it("one press draws a different picture, and the old one stays when none comes", async () => {
  const t = card();
  await t.settle();
  mocks.redraw.mockResolvedValueOnce({ none: "limit" });
  await t.press("card-redraw");
  expect(t.shown()).toBe(OLD);
  expect(t.note()).toBe("No more pictures for now. Try again later.");
  await t.press("card-redraw");
  expect(t.shown()).toBe(NEW);
  expect(t.note()).toBeUndefined();
});

it("one press takes the picture off, and then it can be drawn again", async () => {
  const t = card();
  await t.settle();
  await t.press("card-remove-picture");
  expect(mocks.replace).toHaveBeenCalledWith(expect.anything(), "t1", "");
  expect(t.shown()).toBe("");
  expect(t.item("card-remove-picture")).toBeNull();
  expect(t.item("card-redraw")!.props.children).toBe("Draw a picture");

  // Undo puts the same one back: drawing another would give a different picture.
  await currentUndo()!.onUndo!();
  await t.settle();
  expect(mocks.replace).toHaveBeenLastCalledWith(expect.anything(), "t1", OLD);
  expect(t.shown()).toBe(OLD);
});

it("offers neither where the picture isn't shown, and no drawing signed out or with No AI on", async () => {
  mocks.phone = true;
  const phone = card();
  await phone.settle();
  expect(phone.item("card-redraw")).toBeNull();
  expect(phone.item("card-remove-picture")).toBeNull();
  for (const off of [{ guest: true }, { aiOff: true }]) {
    Object.assign(mocks, { phone: false, guest: false, aiOff: false }, off);
    const t = card();
    await t.settle();
    expect(t.item("card-redraw")).toBeNull();
    expect(t.item("card-remove-picture")).not.toBeNull();
  }
});

it("says so when the tool to export can't be read", async () => {
  const t = card();
  await t.settle();
  await t.press("card-export");
  expect(currentUndo()?.message).toBe("“Drone” couldn't be exported.");
});
