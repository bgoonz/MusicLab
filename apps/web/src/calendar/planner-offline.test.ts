import { afterEach, expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
const fake = vi.hoisted(() => ({
  plan: vi.fn(),
  save: vi.fn(),
  runStatus: undefined as undefined | (() => Promise<unknown>),
}));
vi.mock("../app/ai/ai", () => ({
  useAi: () => ({
    ready: true,
    assistSource: "free",
    assistGenerator: () => ({
      kind: "free",
      plan: fake.plan,
      runStatus: fake.runStatus,
    }),
    runLookup: () => null,
    refreshFree: () => {},
  }),
}));
vi.mock("../app/services", () => {
  const services = {
    user: { id: "u1" },
    calendar: { get: async () => null, save: fake.save, update: fake.save },
    tools: { list: async () => [] },
    routines: { list: async () => [] },
    sessions: { list: async () => [] },
    lessons: { list: async () => [] },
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

import { emptyWeek, type CalendarWeek } from "../services/practice/calendar/calendar";
import { openRequest } from "../services/ai/open-request";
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

it("an answer that couldn't be saved stays on screen, and Try again only saves it", async () => {
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("document", {
    visibilityState: "visible",
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  });
  fake.runStatus = async () => ({ status: "unknown" });
  fake.plan.mockResolvedValue({
    plan: { reply: "Scales on Monday.", actions: [] },
  });
  let week = emptyWeek("2026-W48", "u1");
  let full = false;
  fake.save.mockImplementation(
    async (_id: string, change: (week: CalendarWeek) => CalendarWeek) => {
      if (full) throw new DOMException("full", "QuotaExceededError");
      return change(week);
    },
  );
  const chat = mount(() =>
    PlannerChat({
      today: "2026-11-24",
      week,
      onWeekChange: (next) => {
        week = next;
        // The question is in; then the device fills up.
        full = true;
      },
      onDataChange: () => {},
      routines: [],
    }),
  );
  const at = (id: string) =>
    find(chat.result, (e) => e.props["data-testid"] === id);
  const settle = async () => {
    for (let i = 0; i < 5; i++) {
      await chat.settle();
      chat.render();
    }
  };
  (at("planner-input")!.props.onChange as (event: unknown) => void)({
    target: { value: "Plan my week" },
  });
  chat.render();
  const form = find(chat.result, (e) => e.type === "form")!;
  (form.props.onSubmit as (event: unknown) => void)({
    preventDefault: () => {},
  });
  await vi.waitFor(async () => {
    await settle();
    expect(at("planner-unsaved")).not.toBeNull();
  });
  expect(
    find(
      at("planner-unsaved"),
      (e) => e.props.children === "Scales on Monday.",
    ),
  ).not.toBeNull();
  // Still to be collected if the page is reloaded now.
  const open = () => openRequest("u1", "plan", "u1:2026-W48");
  expect(open()).not.toBeNull();

  const again = () => (at("planner-save-again")!.props.onRetry as () => void)();
  again();
  await settle();
  expect(at("planner-unsaved")).not.toBeNull();
  full = false;
  again();
  await settle();
  expect(at("planner-unsaved")).toBeNull();
  expect(week.chat?.map((m) => m.text)).toEqual([
    "Plan my week",
    "Scales on Monday.",
  ]);
  expect(fake.plan).toHaveBeenCalledOnce();
  expect(open()).toBeNull();
});
