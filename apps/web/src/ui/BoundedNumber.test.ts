import { expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
vi.stubGlobal("window", new EventTarget());

import { BoundedNumber } from "./BoundedNumber";

function box() {
  const onCommit = vi.fn((next: number) => void (value = next));
  let value = 80;
  const shown = mount(() =>
    BoundedNumber({ value, min: 40, max: 300, onCommit }),
  );
  const input = () =>
    find(shown.result, (e) => e.type === "input")!.props as {
      value: string;
      onChange(event: unknown): void;
      onBlur(): void;
    };
  return {
    onCommit,
    input,
    type: (text: string) => input().onChange({ target: { value: text } }),
    async given(next: number) {
      value = next;
      shown.render();
      await shown.settle();
    },
  };
}

it("shows a number changed elsewhere, and leaving the box doesn't put the old one back", async () => {
  const { onCommit, input, type, given } = box();
  type("100");
  await given(100);
  expect(onCommit).toHaveBeenCalledWith(100);
  await given(90);
  expect(input().value).toBe("90");
  input().onBlur();
  expect(onCommit).toHaveBeenCalledOnce();
});

it("keeps a number still half typed", async () => {
  const { input, type, given } = box();
  type("1");
  await given(90);
  expect(input().value).toBe("1");
});
