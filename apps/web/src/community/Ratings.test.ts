import { expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
const services = vi.hoisted(() => ({
  user: { id: "guest", name: "Guest", isGuest: true },
  auth: {},
  community: {
    canWrite: () => true,
    summary: async () => ({ average: null, count: 0 }),
    reviews: async () => [],
    review: async () => null,
  },
}));
vi.mock("../app/services", () => ({ useServices: () => services }));
vi.mock("../services/after-startup", () => ({
  afterFirstTool: (run: () => void) => {
    run();
    return () => {};
  },
}));
vi.mock("./blocking", () => ({
  canBlock: () => false,
  useBlocking: () => ({ isBlocked: () => false }),
  useBlockPerson: () => ({ dialog: null, askToBlock: async () => true }),
}));

import { Ratings, RatingsOf, ScoreInput } from "./Ratings";

it("starts an empty form for another tool on the same page", () => {
  expect(Ratings({ toolKey: "a" }).key).not.toBe(Ratings({ toolKey: "b" }).key);
});

it("keeps a rating picked before signing in, and clears it for another account", async () => {
  const form = mount(() => RatingsOf({ toolKey: "a" }));
  await form.settle();
  const score = () => find(form.result, (e) => e.type === ScoreInput)!.props;
  (score().onChange as (value: number) => void)(8);
  await form.settle();
  const as = async (id: string) => {
    services.user = { id, name: id, isGuest: false };
    form.render();
    await form.settle();
  };
  await as("ana");
  expect(score().value).toBe(8);
  await as("ben");
  expect(score().value).toBe(0);
});

it("waits for the review you wrote before, and never posts over it unseen", async () => {
  type Own = { uid: string; rating: number; text: string };
  let answer: (own: Own) => void = () => {};
  services.user = { id: "ana", name: "Ana", isGuest: false };
  services.community.review = (() =>
    new Promise<Own>((resolve) => (answer = resolve))) as never;
  const saveReview = vi.fn(async (review: object) => review);
  Object.assign(services.community, { saveReview });
  const form = mount(() => RatingsOf({ toolKey: "a" }));
  await form.settle();
  const byTestId = (id: string) =>
    find(form.result, (e) => e.props["data-testid"] === id);
  const score = () => find(form.result, (e) => e.type === ScoreInput)!.props;
  (score().onChange as (value: number) => void)(8);
  await form.settle();
  expect(byTestId("save-review")!.props.disabled).toBe(true);
  answer({ uid: "ana", rating: 3, text: "Helped a lot" });
  await form.settle();
  // The number picked meanwhile stays; the words written before are there again.
  expect(score().value).toBe(8);
  expect(byTestId("review-text")!.props.value).toBe("Helped a lot");
  expect(byTestId("save-review")!.props.disabled).toBe(false);
});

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
