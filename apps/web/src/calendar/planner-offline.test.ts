import { afterEach, expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
const fake = vi.hoisted(() => ({ plan: vi.fn(), save: vi.fn() }));
vi.mock("../app/ai/ai", () => ({
  useAi: () => ({
    ready: true,
    assistSource: "free",
    assistGenerator: () => ({ kind: "free", plan: fake.plan }),
    runLookup: () => null,
    refreshFree: () => {},
  }),
}));
vi.mock("../app/services", () => {
  const services = {
    user: { id: "u1" },
    calendar: { get: async () => null, save: fake.save },
    tools: { list: async () => [] },
  };
  return { useServices: () => services };
});
vi.mock("../app/settings/settings", () => ({
  useUserSettings: () => ({ settings: {} }),
}));
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useNavigate: () => () => {},
}));

import { emptyWeek } from "../services/practice/calendar";
import { PlannerChat } from "./PlannerChat";

afterEach(() => vi.unstubAllGlobals());

it("offline, says so and keeps the question in the box, unsent", async () => {
  vi.stubGlobal("navigator", { onLine: false });
  const week = emptyWeek("2026-W48", "u1");
  const chat = mount(() =>
    PlannerChat({
      today: "2026-11-24",
      week,
      onWeekChange: () => {},
      onDataChange: () => {},
      routines: [],
    }),
  );
  const box = () =>
    find(chat.result, (e) => e.props["data-testid"] === "planner-input")!;
  (box().props.onChange as (event: unknown) => void)({
    target: { value: "Plan my week" },
  });
  chat.render();
  const form = find(chat.result, (e) => e.type === "form")!;
  (form.props.onSubmit as (event: unknown) => void)({
    preventDefault: () => {},
  });
  await chat.settle();
  expect(box().props.value).toBe("Plan my week");
  expect(fake.save).not.toHaveBeenCalled();
  expect(fake.plan).not.toHaveBeenCalled();
  expect(
    find(chat.result, (e) => String(e.props.message).startsWith("You're off")),
  ).not.toBeNull();
});
