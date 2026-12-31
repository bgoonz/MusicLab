// usePromptImages without a browser: refs and state are plain values here, and reading a picture ends
// only when the test says so.
import { expect, it, vi } from "vitest";

const react = vi.hoisted(() => ({ values: [] as unknown[] }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useRef: <T>(current: T) => ({ current }),
  useCallback: <T>(callback: T) => callback,
  useState: <T>(initial: T | (() => T)) => {
    const at = react.values.length;
    react.values.push(
      typeof initial === "function" ? (initial as () => T)() : initial,
    );
    return [
      react.values[at],
      (next: unknown) => {
        react.values[at] = next;
      },
    ];
  },
}));
const reading = vi.hoisted(() => ({ done: (_: string) => {} }));
vi.mock("./prompt-images", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./prompt-images")>()),
  addPromptImages: (current: readonly string[]) =>
    new Promise((resolve) => {
      reading.done = (image) => resolve({ images: [...current, image] });
    }),
}));

import { afterRemoving, usePromptImages } from "./PromptPictures";

const jpeg = (name: string) => `data:image/jpeg;base64,${name}`;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

it("a picture removed or sent while another is read stays gone (10-17, 10-8)", async () => {
  const [a, b, c] = [jpeg("AAAA"), jpeg("BBBB"), jpeg("CCCC")];
   
  const pictures = usePromptImages([a, b]);
  const images = () => react.values[0];
  expect(images()).toEqual([a, b]);
  pictures.add([{} as File]);
  await flush();
  pictures.remove(0);
  reading.done(c);
  await flush();
  expect(images()).toEqual([b, c]);
  pictures.clear([b]);
  expect(images()).toEqual([c]);
  pictures.clear();
  expect(images()).toEqual([]);
});

it("moves the keyboard to the next picture, or to Add a picture after the last one", () => {
  const add = { name: "add" };
  const list = {
    isConnected: true,
    buttons: ["b", "c"] as unknown[],
    querySelectorAll: () => list.buttons,
    parentElement: {
      querySelector: () => null,
      parentElement: { querySelector: () => add },
    },
  };
  const pressed = { closest: () => list as never };
  expect(afterRemoving(pressed, 0)()).toBe("b");
  expect(afterRemoving(pressed, 2)()).toBe("c");
  list.buttons = [];
  expect(afterRemoving(pressed, 0)()).toBe(add);
  list.isConnected = false;
  expect(afterRemoving(pressed, 0)()).toBe(add);
});
