import { beforeEach, expect, it, vi } from "vitest";
import {
  forgetSession,
  lastMedia,
  lastSession,
  rememberMedia,
  rememberSession,
} from "./this-tab";

let kept: Map<string, string>;
let full: boolean;
beforeEach(() => {
  kept = new Map();
  full = false;
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new DOMException("Full", "QuotaExceededError");
      kept.set(key, value);
    },
    removeItem: (key: string) => kept.delete(key),
  });
});

it("a reload finds the microphone and the camera as they were, for this lesson and this person only", () => {
  rememberMedia("room", "ana", { mic: true, camera: false, music: true });
  expect(lastMedia("room", "ana")).toEqual({
    mic: true,
    camera: false,
    music: true,
  });
  const off = { mic: false, camera: false, music: true };
  expect(lastMedia("room", "sam")).toEqual(off);
  expect(lastMedia("other", "ana")).toEqual(off);
});

it("a reload keeps music mode off when it was, and on when it isn't known", () => {
  rememberMedia("room", "ana", { mic: true, camera: true, music: false });
  expect(lastMedia("room", "ana").music).toBe(false);
  // Kept by an older version, without music mode.
  for (const key of kept.keys()) kept.set(key, '{"mic":true,"camera":true}');
  expect(lastMedia("room", "ana")).toEqual({
    mic: true,
    camera: true,
    music: true,
  });
});

it("both are off when it isn't known", () => {
  const off = { mic: false, camera: false, music: true };
  // A page opened by an older version kept only its session.
  rememberSession("room", "ana", "s1");
  expect(lastMedia("room", "ana")).toEqual(off);
  for (const odd of ["", "null", "{", "[]", '{"mic":"yes","camera":1}']) {
    rememberMedia("room", "ana", { mic: true, camera: true, music: true });
    for (const key of kept.keys())
      if (key.includes("media")) kept.set(key, odd);
    expect(lastMedia("room", "ana"), odd).toEqual(off);
  }
  // Turning them off couldn't be kept: then not "on" from before either.
  rememberMedia("room", "ana", { mic: true, camera: true, music: true });
  full = true;
  rememberMedia("room", "ana", { mic: false, camera: false, music: true });
  expect(lastMedia("room", "ana")).toEqual(off);
});

it("Leave forgets that this tab was in the lesson", () => {
  rememberSession("room", "ana", "s1");
  rememberMedia("room", "ana", { mic: true, camera: true, music: true });
  forgetSession("room", "ana");
  expect(lastSession("room", "ana")).toBeNull();
  expect(kept.size).toBe(0);
});
