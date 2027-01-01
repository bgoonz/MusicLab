import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useNavigate: () => () => {},
}));

import { coverPage } from "../../app/interaction/dialogs/cover";
import { announce } from "./announce";
import { SavedToast } from "./SavedToast";

it("is drawn inside what covers the window, and on the page again after it", async () => {
  vi.stubGlobal("window", globalThis);
  const page = mount(() => SavedToast());
  announce({ type: "failed", name: "take.wav", reason: "" });
  await page.settle();
  const isToast = (e: { props: Record<string, unknown> }) =>
    e.props["data-testid"] === "saved-toast";
  expect(find(page.result, isToast)).not.toBeNull();

  const tool = { nodeType: 1 } as unknown as HTMLElement;
  const leave = coverPage(tool);
  page.render();
  const moved = page.result as unknown as {
    containerInfo: unknown;
    children: unknown;
  };
  expect(moved.containerInfo).toBe(tool);
  expect(find(moved.children, isToast)).not.toBeNull();

  leave();
  page.render();
  expect(find(page.result, isToast)).not.toBeNull();
  vi.unstubAllGlobals();
});
