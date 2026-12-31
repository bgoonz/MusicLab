import { expect, it, vi } from "vitest";
import { find } from "../testing/mini-react";
import { ScoreInput } from "./Ratings";

it("an arrow key in the rating takes the focus to the new number", () => {
  const onChange = vi.fn();
  const buttons = Array.from({ length: 10 }, () => ({ focus: vi.fn() }));
  const press = (value: number, key: string) => {
    const on = find(
      ScoreInput({ value, onChange }),
      (e) => e.props.tabIndex === 0,
    )!;
    (on.props.onKeyDown as (event: unknown) => void)({
      key,
      preventDefault: () => {},
      currentTarget: { parentElement: { children: buttons } },
    });
  };
  press(4, "ArrowRight");
  expect(onChange).toHaveBeenLastCalledWith(5);
  expect(buttons[4]!.focus).toHaveBeenCalledOnce();
  press(4, "ArrowLeft");
  expect(onChange).toHaveBeenLastCalledWith(3);
  expect(buttons[2]!.focus).toHaveBeenCalledOnce();
  press(10, "ArrowUp");
  expect(buttons[9]!.focus).toHaveBeenCalledOnce();
});
