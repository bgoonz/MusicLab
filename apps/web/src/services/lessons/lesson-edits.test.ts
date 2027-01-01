import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import {
  forgetKeptEdits,
  lessonEditsKey,
  routineEditsKey,
  settingsEditsKey,
} from "../kept-edits/kept-edits-key";
import { LessonsWithEdits } from "./lesson-edits";
import {
  IndexedDbLessonRepository,
  changeLesson,
  newLesson,
  type LessonRecord,
  type PlanItem,
} from "./lessons";

let n = 0;
const item = (id: string): PlanItem => ({
  id,
  title: id,
  details: "",
  minutes: null,
  toolIdea: "",
  template: null,
  toolId: null,
  done: false,
});
const video = (videoId: string) => ({ videoId, title: videoId });
const change =
  (id: string, to: Partial<PlanItem>) =>
  (lesson: LessonRecord): LessonRecord => ({
    ...lesson,
    plan: lesson.plan.map((p) => (p.id === id ? { ...p, ...to } : p)),
  });

/** The account, as another device sees it, and this device's lessons on top of it. */
async function setup(settled = async () => true) {
  const account = new IndexedDbLessonRepository("u", `lesson-edits-${++n}`);
  const opened = await account.save({
    ...newLesson({ ownerId: "u", transcript: "x", lessonDate: "2026-12-01" }),
    plan: [item("a"), item("b"), item("c")],
  });
  const kept = new Map<string, string>();
  const store = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
  const here = new LessonsWithEdits(account, "u", store, 20, settled);
  return { account, opened, kept, here };
}
const offline = () => vi.stubGlobal("navigator", { onLine: false });
afterEach(() => vi.unstubAllGlobals());

it("a tick made offline keeps what another device did to the plan meanwhile (R10-5-2)", async () => {
  const { account, opened, kept, here } = await setup();
  offline();
  const ticked = await changeLesson(here, opened, change("a", { done: true }));
  expect(ticked.plan.map((p) => p.done)).toEqual([true, false, false]);
  const noted = await changeLesson(here, ticked, (l) => ({
    ...l,
    notes: "Mine",
    videos: [video("mine")],
  }));
  expect(await here.get(opened.id)).toMatchObject({
    notes: "Mine",
    plan: noted.plan,
  });
  // The other device: another tick, a tool linked, an item and a video added.
  await account.update(opened.id, (l) => {
    const next = change("c", { toolId: "tool" })(
      change("b", { done: true })(l),
    );
    return {
      ...next,
      title: "Renamed",
      videos: [video("theirs")],
      plan: [...next.plan, item("d")],
    };
  });

  vi.unstubAllGlobals();
  await here.flush();
  const now = (await account.get(opened.id))!;
  expect(now).toMatchObject({ title: "Renamed", notes: "Mine" });
  expect(now.plan.map((p) => [p.id, p.done, p.toolId])).toEqual([
    ["a", true, null],
    ["b", true, null],
    ["c", false, "tool"],
    ["d", false, null],
  ]);
  expect(now.videos).toEqual([video("theirs"), video("mine")]);
  expect(kept.size).toBe(0);
});

it("a change made just after reconnecting takes the waiting one along", async () => {
  const { account, opened, kept, here } = await setup();
  offline();
  const ticked = await changeLesson(here, opened, change("a", { done: true }));
  vi.unstubAllGlobals();
  await changeLesson(here, ticked, change("b", { done: true }));
  expect((await account.get(opened.id))!.plan.map((p) => p.done)).toEqual([
    true,
    true,
    false,
  ]);
  expect(kept.size).toBe(0);
});

it("a lesson still on its way to the account keeps its changes, and they go once it is there", async () => {
  let arrive = (_: boolean) => {};
  const { account, opened, kept, here } = await setup(
    () => new Promise<boolean>((resolve) => (arrive = resolve)),
  );
  // Firestore's answer while the lesson, made offline, is still queued.
  const gone = new Error("This item is no longer available.");
  vi.spyOn(account, "update")
    .mockRejectedValueOnce(gone)
    .mockRejectedValueOnce(gone);
  const ticked = await changeLesson(here, opened, change("a", { done: true }));
  expect(ticked.plan[0]!.done).toBe(true);
  expect(kept.size).toBe(1);
  arrive(true);
  await vi.waitFor(() => expect(kept.size).toBe(0));
  expect((await account.get(opened.id))!.plan[0]!.done).toBe(true);
});

it("a lesson deleted elsewhere stays deleted, and nothing is kept for it", async () => {
  const { account, opened, kept, here } = await setup();
  offline();
  await changeLesson(here, opened, change("a", { done: true }));
  await account.remove(opened.id);
  vi.unstubAllGlobals();
  await expect(
    changeLesson(here, opened, change("b", { done: true })),
  ).rejects.toThrow("no longer available");
  await here.flush();
  expect(await account.get(opened.id)).toBeNull();
  expect(kept.size).toBe(0);
});

it("everything waiting goes with a deleted account", () => {
  const removeItem = vi.fn();
  vi.stubGlobal("localStorage", { removeItem });
  forgetKeptEdits("u");
  expect(removeItem.mock.calls.flat()).toEqual([
    routineEditsKey("u"),
    lessonEditsKey("u"),
    settingsEditsKey("u"),
  ]);
});
