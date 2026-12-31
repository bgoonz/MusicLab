import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const check = vi.hoisted(() => vi.fn());
vi.mock("@practice-lab/generator", async (original) => ({
  ...(await original<typeof import("@practice-lab/generator")>()),
  checkApiKey: check,
}));

import { KeySettings } from "./KeySettings";

beforeEach(() => void check.mockReset().mockResolvedValue("Key works."));

function settings(props: Partial<Parameters<typeof KeySettings>[0]>) {
  const mounted = mount(() =>
    KeySettings({
      savedKey: null,
      server: null,
      inline: true,
      payer: null,
      onSave: async () => {},
      onRemove: async () => {},
      ...props,
    }),
  );
  return {
    message: () =>
      find(mounted.result, (e) => e.props["data-testid"] === "key-message")
        ?.props.children as string,
    async save() {
      const input = find(
        mounted.result,
        (e) => e.type === "input" && e.props.type === "password",
      )!;
      (input.props.onChange as (event: unknown) => void)({
        target: { value: "sk-or-test" },
      });
      mounted.render();
      const form = find(mounted.result, (e) => e.type === "form")!;
      (form.props.onSubmit as (event: unknown) => void)({
        preventDefault: () => {},
      });
      await mounted.settle();
    },
    async remove() {
      const button = find(
        mounted.result,
        (e) => e.props.children === "Remove",
      )!;
      (button.props.onClick as () => void)();
      await mounted.settle();
    },
  };
}
const refused = () =>
  Promise.reject(new DOMException("The quota was exceeded", "UnknownError"));

it("says so when this device couldn't keep the key, or let go of it", async () => {
  const saving = settings({ onSave: refused });
  await saving.save();
  expect(saving.message()).toContain("Couldn't save the key.");
  const removing = settings({ savedKey: "sk-or-test", onRemove: refused });
  await removing.remove();
  expect(removing.message()).toContain("Couldn't remove the key.");
});

it("never shows the browser's own words when OpenRouter can't be reached", async () => {
  check.mockRejectedValue(new TypeError("Load failed"));
  const saving = settings({});
  await saving.save();
  expect(saving.message()).toContain("Practice Lab couldn't be reached.");
});
