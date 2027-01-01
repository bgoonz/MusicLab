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

import {
  emptyWeek,
  type CalendarWeek,
} from "../services/practice/calendar/calendar";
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

/** The planner beside a week, on a device that is full or not. */
function planner() {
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
  fake.plan.mockReset();
  const weeks = new Map(
    ["2026-W48", "2026-W49"].map((id) => [id, emptyWeek(id, "u1")]),
  );
  const on = { full: false, fillsUp: true, week: "2026-W48" };
  fake.save.mockImplementation(
    async (id: string, change: (week: CalendarWeek) => CalendarWeek) => {
      if (on.full) throw new DOMException("full", "QuotaExceededError");
      const next = change(weeks.get(id)!);
      weeks.set(id, next);
      return next;
    },
  );
  const chat = mount(() =>
    PlannerChat({
      today: "2026-11-24",
      week: weeks.get(on.week)!,
      // The question is in; then the device fills up.
      onWeekChange: () => {
        if (on.fillsUp) on.full = true;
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
  return {
    on,
    at,
    settle,
    said: (week: string) => weeks.get(week)!.chat?.map((m) => m.text),
    again: async () => {
      (at("planner-save-again")!.props.onRetry as () => void)();
      await settle();
    },
    /** Ask, and wait for an answer that can't be saved. */
    ask: async (question: string, reply: string) => {
      on.full = false;
      fake.plan.mockResolvedValueOnce({ plan: { reply, actions: [] } });
      (at("planner-input")!.props.onChange as (event: unknown) => void)({
        target: { value: question },
      });
      chat.render();
      const form = find(chat.result, (e) => e.type === "form")!;
      (form.props.onSubmit as (event: unknown) => void)({
        preventDefault: () => {},
      });
      await vi.waitFor(async () => {
        await settle();
        expect(
          find(at("planner-unsaved"), (e) => e.props.children === reply),
        ).not.toBeNull();
      });
    },
  };
}

it("an answer that couldn't be saved stays on screen, and Try again only saves it", async () => {
  const { on, at, again, ask, said } = planner();
  await ask("Plan my week", "Scales on Monday.");
  // Still to be collected if the page is reloaded now.
  const open = () => openRequest("u1", "plan", "u1:2026-W48");
  expect(open()).not.toBeNull();

  await again();
  expect(at("planner-unsaved")).not.toBeNull();
  on.full = false;
  await again();
  expect(at("planner-unsaved")).toBeNull();
  expect(said("2026-W48")).toEqual(["Plan my week", "Scales on Monday."]);
  expect(fake.plan).toHaveBeenCalledOnce();
  expect(open()).toBeNull();
});

it("one that waits in another week is still there after the next couldn't be saved either", async () => {
  const { on, at, again, ask, said, settle } = planner();
  await ask("Plan my week", "Scales on Monday.");
  on.week = "2026-W49";
  await settle();
  expect(at("planner-unsaved")).toBeNull();
  await ask("And the week after?", "Arpeggios.");
  on.full = false;
  on.fillsUp = false;
  await again();
  expect(said("2026-W49")).toEqual(["And the week after?", "Arpeggios."]);
  on.week = "2026-W48";
  await settle();
  expect(at("planner-unsaved")).not.toBeNull();
  await again();
  expect(said("2026-W48")).toEqual(["Plan my week", "Scales on Monday."]);
  expect(at("planner-unsaved")).toBeNull();
});
