import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { parseToolFile, type UserSettings } from "@practice-lab/protocol";
import { deleteAllTools, exportAll, importAll, parseExport } from "../data";
import { IndexedDbLessonRepository } from "../lessons/lessons";
import { DeviceMemoryRepository } from "./memory";
import type { ProgressRepository } from "./progress";
import { IndexedDbRecords } from "../records";
import type { RoutineRecord, SessionRecord } from "../practice/routines/routines";
import {
  cleanSetupName,
  createSetup,
  isSetupId,
  nextSetupName,
  removeSetup,
  restoreSetup,
  setupFits,
  setupKey,
  setupPath,
  setupProgress,
  type SetupRecord,
} from "./setups";
import { IndexedDbToolRepository } from "./tools";
import type { SettingsRepository } from "../account/user-settings";

class MemoryProgress implements ProgressRepository {
  data = new Map<string, unknown>();
  async load(id: string) {
    return this.data.get(id) ?? null;
  }
  async save(id: string, value: unknown) {
    this.data.set(id, structuredClone(value));
  }
  async clear(id: string) {
    this.data.delete(id);
  }
  async list() {
    return [...this.data.entries()].map(([toolId, data]) => ({ toolId, data }));
  }
  async clearAll() {
    this.data.clear();
  }
}

let n = 0;
const make = (owner = "guest-a") => {
  n += 1;
  return {
    setups: new IndexedDbRecords<SetupRecord>(owner, "setups", `setups-${n}`),
    progress: new MemoryProgress(),
  };
};
const METRONOME = { kind: "template", file: "standard-metronome" } as const;

describe("named setups", () => {
  it("keeps two setups of one tool apart: editing one changes neither the other nor the tool", async () => {
    const stores = make();
    // The tool as the musician left it: 7/8 at 100.
    await stores.progress.save("standard-metronome", { bpm: 100, beats: 7 });
    const etude = await createSetup(stores, {
      name: "Étude 3 · 7/8 at 100",
      tool: METRONOME,
      toolTitle: "Metronome",
      fromKey: "standard-metronome",
      settings: null,
    });
    // Then 4/4 at 80, saved as a second setup.
    await stores.progress.save("standard-metronome", { bpm: 80, beats: 4 });
    const scales = await createSetup(stores, {
      name: "Scales",
      tool: METRONOME,
      toolTitle: "Metronome",
      fromKey: "standard-metronome",
      settings: null,
    });

    expect(await stores.progress.load(setupKey(etude.id))).toEqual({
      bpm: 100,
      beats: 7,
    });
    expect(await stores.progress.load(setupKey(scales.id))).toEqual({
      bpm: 80,
      beats: 4,
    });

    // Practising in the étude setup saves under its own key only.
    await stores.progress.save(setupKey(etude.id), { bpm: 112, beats: 7 });
    expect(await stores.progress.load(setupKey(scales.id))).toEqual({
      bpm: 80,
      beats: 4,
    });
    expect(await stores.progress.load("standard-metronome")).toEqual({
      bpm: 80,
      beats: 4,
    });
    expect((await stores.setups.list()).map((s) => s.name).sort()).toEqual([
      "Scales",
      "Étude 3 · 7/8 at 100",
    ]);
    expect(etude.ownerId).toBe("guest-a");
    expect(isSetupId(etude.id)).toBe(true);
    expect(etude.id).not.toBe(scales.id);
  });

  it("removes a setup with its state, and Undo brings both back", async () => {
    const stores = make();
    await stores.progress.save("standard-metronome", { bpm: 90 });
    const setup = await createSetup(stores, {
      name: "Warm-up",
      tool: METRONOME,
      toolTitle: "Metronome",
      fromKey: "standard-metronome",
      settings: null,
    });
    const removed = await removeSetup(stores, setup);
    expect(await stores.setups.get(setup.id)).toBeNull();
    expect(await stores.progress.load(setupKey(setup.id))).toBeNull();
    await restoreSetup(stores, removed);
    expect((await stores.setups.get(setup.id))?.name).toBe("Warm-up");
    expect(await stores.progress.load(setupKey(setup.id))).toEqual({ bpm: 90 });
  });

  it("starts from a link's settings until the tool first saves in the setup", async () => {
    const stores = make();
    const setup = await createSetup(stores, {
      name: "From my teacher",
      tool: METRONOME,
      toolTitle: "Metronome",
      fromKey: "standard-metronome",
      settings: { bpm: 72 },
    });
    const store = setupProgress(stores.progress, setup, stores.setups);
    // Another key (a different tool's) leaves the settings alone.
    await store.save("chromatic-tuner", { a4: 440 });
    expect((await stores.setups.get(setup.id))?.settings).toEqual({ bpm: 72 });
    await store.save(setupKey(setup.id), { bpm: 72, beats: 4 });
    expect((await stores.setups.get(setup.id))?.settings).toBeNull();
    // Without pending settings the store is the plain one.
    const plain = { ...setup, settings: null };
    expect(setupProgress(stores.progress, plain, stores.setups)).toBe(
      stores.progress,
    );
  });

  it("names, paths and which tool a setup belongs to", () => {
    expect(nextSetupName("Metronome", [])).toBe("Metronome 1");
    expect(
      nextSetupName("Metronome", [{ name: "Metronome 1" }, { name: "Mine" }]),
    ).toBe("Metronome 2");
    expect(cleanSetupName("  Étude   3 \n")).toBe("Étude 3");
    expect(cleanSetupName("x".repeat(200))).toHaveLength(80);
    const id = `setup-${"ab".repeat(16)}`;
    expect(setupPath({ id, tool: METRONOME })).toBe(
      `/practice/online-metronome?setup=${id}`,
    );
    expect(setupPath({ id, tool: { kind: "template", file: "x-y" } })).toBe(
      `/templates/x-y?setup=${id}`,
    );
    expect(setupPath({ id, tool: { kind: "saved", id: "my tool" } })).toBe(
      `/t/my%20tool?setup=${id}`,
    );
    const setup = { tool: METRONOME } as SetupRecord;
    expect(setupFits(setup, METRONOME)).toBe(true);
    expect(
      setupFits(setup, { kind: "template", file: "chromatic-tuner" }),
    ).toBe(false);
    expect(setupFits(setup, { kind: "saved", id: "standard-metronome" })).toBe(
      false,
    );
  });
});

class NoSettings implements SettingsRepository {
  async load(): Promise<UserSettings | null> {
    return null;
  }
  async save() {}
  async clear() {}
}

describe("setups in an export", () => {
  const stores = (owner: string) => {
    n += 1;
    return {
      ...make(owner),
      tools: new IndexedDbToolRepository(owner, `setups-tools-${n}`),
      lessons: new IndexedDbLessonRepository(owner, `setups-lessons-${n}`),
      routines: new IndexedDbRecords<RoutineRecord>(
        owner,
        "routines",
        `setups-routines-${n}`,
      ),
      sessions: new IndexedDbRecords<SessionRecord>(
        owner,
        "sessions",
        `setups-sessions-${n}`,
      ),
      settings: new NoSettings(),
    };
  };

  it("round-trips setups and their state, skips one already there, and goes with Delete all tools", async () => {
    const source = stores("a");
    await source.progress.save("standard-metronome", { bpm: 100 });
    const setup = await createSetup(source, {
      name: "Étude 3",
      tool: METRONOME,
      toolTitle: "Metronome",
      fromKey: "standard-metronome",
      settings: null,
    });
    const data = parseExport(JSON.stringify(await exportAll(source)));
    expect(data.setups).toHaveLength(1);
    expect(data.setups![0]).not.toHaveProperty("ownerId");

    const target = stores("b");
    expect(await importAll(target, data)).toMatchObject({ setups: 1 });
    expect(await target.setups.get(setup.id)).toMatchObject({
      name: "Étude 3",
      tool: METRONOME,
      ownerId: "b",
    });
    expect(await target.progress.load(setupKey(setup.id))).toEqual({
      bpm: 100,
    });
    expect(await importAll(target, data)).toMatchObject({ setups: 0 });

    await deleteAllTools(target);
    expect(await target.setups.list()).toEqual([]);
  });

  it("a tool that comes in as a copy brings its own setups and kept items", async () => {
    const source = {
      ...stores("a"),
      memory: new DeviceMemoryRepository("a"),
    };
    await source.tools.addVersion({
      tool: parseToolFile(
        `<script type="application/lab-manifest">{"id":"mine","version":1,"sdkVersion":"0","title":"Mine","category":"Rhythm"}</script><p></p>`,
      ),
      label: "Built",
      kind: "created",
    });
    await source.progress.save("mine", { bpm: 70 });
    const setup = await createSetup(source, {
      name: "Slow",
      tool: { kind: "saved", id: "mine" },
      toolTitle: "Mine",
      fromKey: "mine",
      settings: null,
    });
    await source.memory.save({
      id: "mem-aaaaaaaa",
      tool: "mine",
      shelf: "riffs",
      name: "Riff",
      json: "1",
      size: 1,
      file: null,
      createdAt: 1,
      updatedAt: 1,
    });
    await importAll(source, await exportAll(source));
    const copy = (await source.tools.list()).find((t) => t.id !== "mine")!.id;
    const setups = await source.setups.list();
    expect(setups).toHaveLength(2);
    const theirs = setups.find((s) => s.id !== setup.id)!;
    expect(theirs.tool).toEqual({ kind: "saved", id: copy });
    expect(await source.progress.load(setupKey(theirs.id))).toEqual({
      bpm: 70,
    });
    expect(
      (await source.memory.list()).map((item) => item.tool).sort(),
    ).toEqual([copy, "mine"].sort());
  });

  it("refuses an export whose setup is damaged", async () => {
    const source = stores("a");
    const data = await exportAll(source);
    const bad = {
      ...data,
      setups: [{ id: "setup-1", name: "x", tool: METRONOME }],
    };
    expect(() => parseExport(JSON.stringify(bad))).toThrow(/setup/);
  });
});
