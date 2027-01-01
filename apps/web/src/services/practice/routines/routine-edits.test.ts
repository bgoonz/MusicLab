import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IndexedDbRecords } from "../../records";
import { RoutinesWithEdits } from "./routine-edits";
import { appendVideo } from "../../tools/youtube-library";
import { routineEditsKey } from "../../kept-edits/kept-edits-key";
import {
  changeRoutine,
  editRoutine,
  newDrill,
  newRoutine,
  type Drill,
  type RoutineRecord,
} from "./routines";

let n = 0;
const drill = (id: string, goal = ""): Drill => ({
  ...newDrill({ kind: "template", file: "interval-ear" }, id),
  id,
  goal,
});
const unavailable = () =>
  Object.assign(new Error("offline"), { code: "unavailable" });

/** The account, as another device sees it, and this device's routines on top of it. */
async function setup() {
  const account = new IndexedDbRecords<RoutineRecord>(
    "u",
    "routines",
    `routine-edits-${++n}`,
  );
  const opened = await account.save(
    newRoutine("u", "Morning", [drill("a"), drill("b")]),
  );
  const kept = new Map<string, string>();
  const store = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
  const here = new RoutinesWithEdits(account, "u", store, 20);
  const goals = async (from: { get: typeof account.get } = account) =>
    (await from.get(opened.id))!.drills.map((d) => [d.id, d.goal]);
  return { account, opened, kept, store, here, goals };
}
const offline = () => vi.stubGlobal("navigator", { onLine: false });
afterEach(() => vi.unstubAllGlobals());

describe("a routine edited with no connection (R5-1-7)", () => {
  it("shows the edit here, and keeps what another device added once it is sent", async () => {
    const { account, opened, kept, here, goals } = await setup();
    offline();
    const edited = { ...opened, drills: [drill("a", "slowly"), drill("b")] };
    await editRoutine(here, opened.id, opened, edited);
    expect(await goals()).toEqual([
      ["a", ""],
      ["b", ""],
    ]);
    expect(await goals(here)).toEqual([
      ["a", "slowly"],
      ["b", ""],
    ]);
    expect((await here.list())[0]!.drills[0]!.goal).toBe("slowly");
    await account.patch(opened.id, {
      title: "Evening",
      drills: [drill("a"), drill("new"), drill("b")],
    });

    vi.unstubAllGlobals();
    await here.flush();
    expect(await goals()).toEqual([
      ["a", "slowly"],
      ["new", ""],
      ["b", ""],
    ]);
    expect((await account.get(opened.id))!.title).toBe("Evening");
    expect(kept.size).toBe(0);
  });

  it("puts several edits together, one step added and taken out again among them", async () => {
    const { opened, here, goals } = await setup();
    offline();
    const one = { ...opened, drills: [...opened.drills, drill("c")] };
    const two = { ...one, drills: [drill("b", "x"), drill("c")] };
    const three = { ...one, drills: [drill("b", "x")] };
    await here.edit(opened.id, opened, one);
    await here.edit(opened.id, one, two);
    await here.edit(opened.id, two, three);
    vi.unstubAllGlobals();
    await here.flush();
    expect(await goals()).toEqual([["b", "x"]]);
  });

  it("an answer that comes late doesn't undo what was edited meanwhile", async () => {
    const { account, opened, kept, here, goals } = await setup();
    let arrive = () => {};
    const arrived = new Promise<void>((resolve) => (arrive = resolve));
    const update = account.update.bind(account);
    vi.spyOn(account, "update").mockImplementationOnce(async (...args) => {
      const saved = await update(...args);
      await arrived;
      return saved;
    });
    const one = { ...opened, drills: [...opened.drills, drill("c")] };
    await here.edit(opened.id, opened, one);
    expect(kept.size).toBe(1);
    offline();
    await here.edit(opened.id, one, opened);
    vi.unstubAllGlobals();
    arrive();
    await vi.waitFor(() =>
      expect(kept.get(routineEditsKey("u"))).toContain('"opened":{"title":'),
    );
    await new Promise((resolve) => setTimeout(resolve, 5));
    await here.flush();
    expect((await goals()).map(([id]) => id)).toEqual(["a", "b"]);
    expect(kept.size).toBe(0);
  });

  it("stays kept when the account can't be reached or refuses for now; goes when the routine is gone", async () => {
    const { account, opened, kept, here } = await setup();
    const edited = { ...opened, title: "Evening" };
    const update = vi.spyOn(account, "update");
    update.mockRejectedValueOnce(unavailable());
    expect((await here.edit(opened.id, opened, edited)).title).toBe("Evening");
    expect(kept.size).toBe(1);
    update.mockRejectedValueOnce(
      Object.assign(new Error("no"), { code: "permission-denied" }),
    );
    await expect(here.edit(opened.id, edited, edited)).rejects.toThrow("no");
    expect(kept.size).toBe(1);
    await account.remove(opened.id);
    await expect(here.edit(opened.id, edited, edited)).rejects.toThrow(
      "no longer available",
    );
    expect(kept.size).toBe(0);
  });

  it("a routine made offline keeps its steps: they go again once it has reached the account (R10-5-1)", async () => {
    const { account, opened, kept, store, goals } = await setup();
    let arrive = (_: boolean) => {};
    const settled = vi.fn(
      () => new Promise<boolean>((resolve) => (arrive = resolve)),
    );
    const here = new RoutinesWithEdits(account, "u", store, 20, settled);
    offline();
    const edited = { ...opened, drills: [...opened.drills, drill("c")] };
    await here.edit(opened.id, opened, edited);
    vi.unstubAllGlobals();
    // Firestore's answer while the creation is still queued: this device has the routine, the account doesn't.
    const update = vi.spyOn(account, "update");
    const gone = new Error("This item is no longer available.");
    update.mockRejectedValueOnce(gone).mockRejectedValueOnce(gone);
    await here.flush();
    const shown = await here.edit(opened.id, edited, edited);
    expect(shown.drills.map((d) => d.id)).toEqual(["a", "b", "c"]);
    expect(kept.size).toBe(1);
    expect(settled).toHaveBeenCalledOnce();

    arrive(true);
    await vi.waitFor(() => expect(kept.size).toBe(0));
    expect((await goals()).map(([id]) => id)).toEqual(["a", "b", "c"]);
  });

  it("asks once more, not for ever, and drops the edit when the routine turns out to be gone", async () => {
    const { account, opened, kept, store } = await setup();
    const settled = vi.fn(async () => true);
    const here = new RoutinesWithEdits(account, "u", store, 20, settled);
    const update = vi
      .spyOn(account, "update")
      .mockRejectedValue(new Error("This item is no longer available."));
    // Deleted on another device, but this one still answers with its own copy.
    await here.edit(opened.id, opened, { ...opened, title: "Evening" });
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(update).toHaveBeenCalledTimes(2);
    expect(kept.size).toBe(1);
    await account.remove(opened.id);
    await here.flush();
    expect(kept.size).toBe(0);
  });

  it("an Undo goes on top of the waiting edit; deleting the routine drops it", async () => {
    const { opened, kept, here, goals } = await setup();
    offline();
    await here.edit(opened.id, opened, { ...opened, drills: [drill("a")] });
    await here.update(opened.id, (r) => ({
      ...r,
      drills: [...r.drills, drill("b")],
    }));
    expect((await goals()).map(([id]) => id)).toEqual(["a", "b"]);
    expect(kept.size).toBe(0);
    await here.edit(opened.id, opened, { ...opened, title: "x" });
    await here.remove(opened.id);
    expect(kept.size).toBe(0);
  });

  it("with no room on the device, sends only the part that changed", async () => {
    const { account, opened, store } = await setup();
    const full = new RoutinesWithEdits(account, "u", {
      ...store,
      setItem: () => {
        throw new Error("full");
      },
    });
    const patch = vi.spyOn(account, "patch");
    await full.edit(opened.id, opened, { ...opened, title: "Evening" });
    expect(patch).toHaveBeenCalledWith(opened.id, { title: "Evening" });
  });
});

describe("a video added to a routine, and other changes off its page", () => {
  const video = (videoId: string) => ({ videoId, title: videoId });
  const add = (id: string) => (r: RoutineRecord) => ({
    ...r,
    videos: appendVideo(r.videos ?? [], video(id), 20),
  });
  const ids = (r: RoutineRecord | null) => r?.videos?.map((v) => v.videoId);

  it("waits offline beside an edit of the steps, and joins what another device added", async () => {
    const { account, opened, kept, here, goals } = await setup();
    offline();
    await here.edit(opened.id, opened, {
      ...opened,
      drills: [drill("a", "slowly"), drill("b")],
    });
    const shown = await changeRoutine(here, opened, add("mine"));
    expect(ids(shown)).toEqual(["mine"]);
    expect(ids(await here.get(opened.id))).toEqual(["mine"]);
    expect(ids(await account.get(opened.id))).toBeUndefined();
    await account.patch(opened.id, { videos: [video("theirs")] });

    vi.unstubAllGlobals();
    await here.flush();
    expect(ids(await account.get(opened.id))).toEqual(["theirs", "mine"]);
    expect(await goals()).toEqual([
      ["a", "slowly"],
      ["b", ""],
    ]);
    expect(kept.size).toBe(0);
  });

  it("is kept for a routine made offline that is still on its way to the account", async () => {
    const { account, opened, kept, store } = await setup();
    let arrive = (_: boolean) => {};
    const here = new RoutinesWithEdits(
      account,
      "u",
      store,
      20,
      () => new Promise<boolean>((resolve) => (arrive = resolve)),
    );
    const gone = new Error("This item is no longer available.");
    vi.spyOn(account, "update")
      .mockRejectedValueOnce(gone)
      .mockRejectedValueOnce(gone);
    expect(ids(await changeRoutine(here, opened, add("mine")))).toEqual([
      "mine",
    ]);
    arrive(true);
    await vi.waitFor(() => expect(kept.size).toBe(0));
    expect(ids(await account.get(opened.id))).toEqual(["mine"]);
  });

  it("is there once, and no error, when it arrived but the answer was lost", async () => {
    const { account, opened, kept, here } = await setup();
    const update = account.update.bind(account);
    // No answer in time.
    const spy = vi.spyOn(account, "update");
    spy.mockImplementationOnce(async (...args) => {
      await update(...args);
      return new Promise(() => {});
    });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const first = changeRoutine(here, opened, add("one"));
    await vi.advanceTimersByTimeAsync(60_000);
    vi.useRealTimers();
    expect(ids(await first)).toEqual(["one"]);
    // Firestore runs the step again, on the routine that has it by now.
    spy.mockImplementationOnce(async (...args) => {
      await update(...args);
      return update(...args);
    });
    expect(ids(await changeRoutine(here, opened, add("two")))).toEqual([
      "one",
      "two",
    ]);
    await here.flush();
    expect(ids(await account.get(opened.id))).toEqual(["one", "two"]);
    expect(kept.size).toBe(0);
  });

  it("is refused when the routine has it already, or is gone", async () => {
    const { account, opened, kept, here } = await setup();
    await changeRoutine(here, opened, add("mine"));
    // `opened` was read before the first one went in.
    await expect(changeRoutine(here, opened, add("mine"))).rejects.toThrow(
      "already here",
    );
    await account.remove(opened.id);
    await expect(changeRoutine(here, opened, add("more"))).rejects.toThrow(
      "no longer available",
    );
    expect(kept.size).toBe(0);
  });

  it("an Undo offline takes back a removal that hasn't gone out yet", async () => {
    const { opened, here, goals } = await setup();
    offline();
    await here.edit(opened.id, opened, { ...opened, drills: [drill("b")] });
    const now = (await here.get(opened.id))!;
    await changeRoutine(here, now, (r) => ({
      ...r,
      drills: [drill("a"), ...r.drills],
    }));
    vi.unstubAllGlobals();
    await here.flush();
    expect((await goals()).map(([id]) => id)).toEqual(["a", "b"]);
  });
});
