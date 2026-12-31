import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));

import { ModelPicker } from "./ModelPicker";
import { MODEL_GUIDE } from "./model-guide";

function picker(value = "auto") {
  vi.stubGlobal("document", { activeElement: null });
  const onChange = vi.fn();
  const mounted = mount(() =>
    ModelPicker({
      models: [],
      value,
      onChange,
      label: "Model",
      testId: "m",
      access: "free",
      defaultOpen: true,
    }),
  );
  /** Whether the key's own effect (an arrow in a radio group also chooses) was stopped. */
  const press = (key: string, id: string) => {
    const radio = find(
      mounted.result,
      (e) => e.type === "input" && e.props.value === id,
    )!;
    const preventDefault = vi.fn();
    (radio.props.onKeyDown as (event: unknown) => void)({
      key,
      currentTarget: radio,
      preventDefault,
    });
    mounted.render();
    return preventDefault.mock.calls.length > 0;
  };
  const isOpen = () =>
    find(mounted.result, (e) => e.props["data-testid"] === "m-panel") !== null;
  return { onChange, press, isOpen };
}

it("moves with the arrow keys without choosing, and keeps the list open", () => {
  const { onChange, press, isOpen } = picker();
  for (const key of ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"])
    expect(press(key, "auto")).toBe(true);
  expect(onChange).not.toHaveBeenCalled();
  expect(isOpen()).toBe(true);
});

it("chooses with Enter, and closes; Tab and Space on another model are the browser's", () => {
  const { onChange, press, isOpen } = picker();
  const model = MODEL_GUIDE[1]!.id;
  expect(press("Tab", model)).toBe(false);
  expect(press(" ", model)).toBe(false);
  expect(isOpen()).toBe(true);
  press("Enter", model);
  expect(onChange).toHaveBeenCalledWith(model);
  expect(isOpen()).toBe(false);
});

it("Space on the model already in use closes the list", () => {
  const { press, isOpen } = picker();
  press(" ", "auto");
  expect(isOpen()).toBe(false);
});
