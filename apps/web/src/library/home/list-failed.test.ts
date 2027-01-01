import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

// A list that couldn't be read isn't an empty one: it says so and offers Try again.
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const list = vi.hoisted(() => vi.fn());
vi.mock("../../app/services", () => {
  const services = {
    routines: { list },
    setups: { list },
    tools: {},
    progress: {},
    memory: {},
    memoryFiles: {},
    user: { id: "u1" },
  };
  return { useServices: () => services };
});
vi.mock("../../app/interaction/dialogs/ConfirmDialog", () => ({
  useConfirm: () => ({ confirm: async () => true, dialog: null }),
}));
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useNavigate: () => () => {},
  useLocation: () => ({ hash: "" }),
}));
vi.mock("../../services/tools/tools", async (original) => ({
  ...(await original<typeof import("../../services/tools/tools")>()),
  remainingDeleted: list,
}));
vi.mock("../../services/tools/memory", async (original) => ({
  ...(await original<typeof import("../../services/tools/memory")>()),
  savedByTool: () => ({}),
}));

import { RecentlyDeleted } from "../your-tools/RecentlyDeleted";
import { HomeRoutines } from "./HomeSections";
import { YourSetups } from "./YourSetups";

beforeEach(() => void list.mockReset());

const PARTS: [string, () => unknown][] = [
  ["Your routines didn't load.", () => HomeRoutines({ myTools: [] })],
  ["Your setups didn't load.", () => YourSetups({ myTools: null })],
  ["Recently deleted didn't load.", () => RecentlyDeleted({})],
];

it.each(PARTS)("%s", async (what, part) => {
  list.mockRejectedValueOnce(new Error("unavailable"));
  const shown = mount(part);
  await shown.settle();
  const failed = () => find(shown.result, (e) => e.props.what === what);
  // The starter routine is for someone who has none.
  const starter = () =>
    find(
      shown.result,
      (e) => e.props["data-testid"] === "home-starter-routine",
    );
  expect(failed()).not.toBeNull();
  expect(starter()).toBeNull();

  list.mockResolvedValue([]);
  (failed()!.props.onRetry as () => void)();
  await shown.settle();
  expect(failed()).toBeNull();
  if (what === "Your routines didn't load.") expect(starter()).not.toBeNull();
});
