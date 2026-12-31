import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import {
  addChunk,
  finishRecording,
  finishedRecordings,
  startRecording,
} from "./recordings";

it("lists a recording a crash cut off, and not one still being recorded", async () => {
  const start = (id: string) =>
    startRecording({
      id,
      roomId: "r1",
      title: "Scales",
      mimeType: "video/webm",
      startedAt: Date.now(),
    });
  for (const id of ["done", "cut"]) {
    await start(id);
    await addChunk(id, 0, new Blob(["x"]));
  }
  await finishRecording("done");
  const ids = async (now: number) =>
    (await finishedRecordings(now)).map((r) => r.id).sort();
  expect(await ids(Date.now())).toEqual(["done"]);
  expect(await ids(Date.now() + 5 * 60_000)).toEqual(["cut", "done"]);
});
