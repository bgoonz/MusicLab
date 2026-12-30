import { describe, expect, it } from "vitest";
import type { InputEvent } from "@practice-lab/protocol";
import { createView } from "./view";
import { sheetScale } from "./score/sheet";

function setup(answer: (params: { fullPage: boolean }) => unknown) {
  const requests: [string, unknown][] = [];
  let listener: (event: InputEvent) => void = () => {};
  const view = createView(
    async (method, params) => {
      requests.push([method, params]);
      return answer(params as { fullPage: boolean });
    },
    (fn) => {
      listener = fn;
    },
  );
  return { view, requests, send: (event: InputEvent) => listener(event) };
}

describe("lab.view", () => {
  it("asks the app for full page and follows its answer", async () => {
    const { view, requests } = setup((params) => params.fullPage);
    const seen: boolean[] = [];
    view.onChange((on) => seen.push(on));
    expect(await view.setFullPage(true)).toBe(true);
    expect(view.fullPage).toBe(true);
    expect(requests).toEqual([["view", { fullPage: true }]]);
    expect(await view.setFullPage(false)).toBe(false);
    expect(seen).toEqual([true, false]);
  });

  it("stays put when the app says no (no press, or no room for it)", async () => {
    const { view } = setup(() => false);
    const seen: boolean[] = [];
    view.onChange((on) => seen.push(on));
    expect(await view.setFullPage(true)).toBe(false);
    expect(seen).toEqual([]);
  });

  it("hears the app's Exit button", async () => {
    const { view, send } = setup(() => true);
    await view.setFullPage(true);
    const seen: boolean[] = [];
    const stop = view.onChange((on) => seen.push(on));
    send({ kind: "view", fullPage: false });
    expect(view.fullPage).toBe(false);
    expect(seen).toEqual([false]);
    stop();
    send({ kind: "view", fullPage: true });
    expect(seen).toEqual([false]);
  });
});

describe("sheetScale", () => {
  it("shrinks the scroll layout on phones but not past readable", () => {
    expect(sheetScale("scroll", 1200)).toBe(1);
    expect(sheetScale("scroll", 582)).toBeCloseTo(582 / 760);
    expect(sheetScale("scroll", 320)).toBe(0.6);
  });
  it("fits a printed page's width in the pages layout", () => {
    expect(sheetScale("pages", 820)).toBe(1);
    expect(sheetScale("pages", 410)).toBe(0.5);
  });
  it("draws at full size before the container has a width", () => {
    expect(sheetScale("scroll", 0)).toBe(1);
    expect(sheetScale("pages", Number.NaN)).toBe(1);
  });
});
