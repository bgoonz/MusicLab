import { afterEach, expect, it, vi } from "vitest";
import { currentUndo, dismissUndo, runUndo } from "../../../app/interaction/undo-and-retry/undo";
import { listSavedRecordings } from "../../../services/recordings/saved-recordings";
import { memoryTakeStore } from "../../../services/recordings/tool-takes";

vi.mock("../../../services/account/keep-data", () => ({ keepDataOnDevice() {} }));
import { keepRecording } from "./keep-recording";

afterEach(() => dismissUndo());

const recording = () =>
  new File(["sound"], "My recording 14.05.32.webm", { type: "audio/webm" });
const tool = { id: "song-studio", title: "Song Studio" };

it("lists a recording that was left among the saved recordings, and Delete takes it away", async () => {
  const store = memoryTakeStore();
  await keepRecording(recording(), 95, tool, store);
  const { recordings } = await listSavedRecordings({
    toolTakes: () => store.all(),
    practiceTakes: async () => [],
    files: async () => ({ status: "none" }),
  });
  expect(recordings).toMatchObject([
    { name: "My recording 14.05.32", from: "Song Studio", seconds: 95 },
  ]);
  expect((await recordings[0]!.file()).size).toBe(5);
  await runUndo(currentUndo()!);
  expect(await store.all()).toEqual([]);
});

it("holds it for this page, and offers to save it, when the device has no room", async () => {
  const store = memoryTakeStore([], () => true);
  await keepRecording(recording(), 95, tool, store);
  const [take] = await store.all();
  expect(store.held(take!.id)).toBe(true);
  expect(currentUndo()!.undoLabel).toBe("Save");
});
