import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const load = vi.hoisted(() => vi.fn());
vi.mock("../../library/templates/templates", () => ({ loadTemplate: load }));
vi.mock("../ToolFrame", () => ({ ToolFrame: () => null }));

import { TunerDialog } from "./TunerDialog";

it("says when the tuner can't be downloaded, and tries again", async () => {
  load.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  load.mockResolvedValueOnce({ manifest: {} });
  const dialog = mount(() =>
    TunerDialog({ theme: "light", progress: {} as never, onClose: () => {} }),
  );
  const alert = () => find(dialog.result, (e) => e.props.role === "alert");
  await dialog.settle();
  expect(JSON.stringify(alert())).toContain("The tuner couldn't be opened.");
  const again = find(alert(), (e) => Boolean(e.props.onRetry))!;
  (again.props.onRetry as () => void)();
  await dialog.settle();
  expect(alert()).toBeNull();
  expect(find(dialog.result, (e) => Boolean(e.props.tool))).not.toBeNull();
});
