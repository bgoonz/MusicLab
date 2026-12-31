import { expect, it, vi } from "vitest";
import { oneAtATime } from "./one-at-a-time";

it("a second press while the first is saving gets its answer; a later one saves again", async () => {
  let saved = (_id: string) => {};
  const save = vi.fn(() => new Promise<string>((done) => (saved = done)));
  const run = oneAtATime<string>();
  const presses = [run(save), run(save)];
  saved("copy-1");
  expect(await Promise.all(presses)).toEqual(["copy-1", "copy-1"]);
  expect(save).toHaveBeenCalledOnce();
  const later = run(save);
  saved("copy-2");
  expect(await later).toBe("copy-2");
});

it("one that failed doesn't stop the next", async () => {
  const run = oneAtATime<string>();
  await expect(run(() => Promise.reject(new Error("full")))).rejects.toThrow();
  expect(await run(async () => "saved")).toBe("saved");
});
