import { beforeEach, expect, it, vi } from "vitest";
import { mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));

const { heard, clickBus, recordedClick } = vi.hoisted(() => ({
  recordedClick: { value: 0 },
  heard: [] as unknown[],
  clickBus: { connect: (to: unknown) => to, disconnect: vi.fn() },
}));
vi.mock("../mic-and-camera/audio", () => {
  const node = () => ({
    connect: (to: unknown) => to,
    disconnect: () => {},
    stream: { getAudioTracks: () => [] },
  });
  return {
    resumeLiveAudio: () => {},
    outputDelay: () => 0.18,
    liveAudio: () => ({
      clickBus,
      context: {
        createMediaStreamDestination: node,
        createDelay: () => ({ ...node(), delayTime: recordedClick }),
        createMediaStreamSource: (stream: unknown) => {
          heard.push(stream);
          return node();
        },
      },
    }),
  };
});

import { useRecorder } from "./useRecorder";

const person = () => ({ getAudioTracks: () => [{}] }) as unknown as MediaStream;
let remote: MediaStream | null;
let refuse: boolean;
let started: number;
let clocks: number;
let pick: (folder: unknown) => void;
let cancel: (error: Error) => void;

beforeEach(() => {
  heard.length = 0;
  clickBus.disconnect.mockClear();
  remote = null;
  refuse = false;
  started = 0;
  clocks = 0;
  vi.stubGlobal(
    "MediaRecorder",
    class {
      static isTypeSupported = () => true;
      constructor() {
        if (refuse) throw new Error("no encoder");
      }
      start() {
        started++;
      }
    },
  );
  vi.stubGlobal("MediaStream", class {});
  vi.stubGlobal(
    "Worker",
    class {
      constructor() {
        clocks++;
      }
      terminate() {
        clocks--;
      }
    },
  );
  vi.stubGlobal("document", {
    createElement: () => ({
      play: async () => {},
      getContext: () => ({}),
      captureStream: () => ({ getVideoTracks: () => [] }),
    }),
  });
  vi.stubGlobal("window", {
    showDirectoryPicker: () =>
      new Promise((done, fail) => {
        pick = done;
        cancel = fail;
      }),
  });
});

const recorder = () => {
  const local = person();
  return mount(() =>
    useRecorder({ local, remote, title: "Scales", roomId: "r1" }),
  );
};
const folder = {
  getDirectoryHandle: async (_: string, o?: { create?: boolean }) => {
    if (!o?.create)
      throw Object.assign(new Error("none"), { name: "NotFoundError" });
    return { name: "Scales" };
  },
};

it("records the person who joined while the folder was being chosen, and starts once", async () => {
  const page = recorder();
  const first = page.result.start("folder");
  expect(await page.result.start("folder")).toBe(false);
  remote = person();
  page.render();
  pick(folder);
  expect(await first).toBe(true);
  await page.settle();
  expect(started).toBe(1);
  expect(heard).toContain(remote);
  // The click goes in when it was heard: after the headphones' delay.
  expect(recordedClick.value).toBe(0.18);
  expect(page.result.recording).toBe(true);
});

it("a recorder that can't start says so and leaves nothing running", async () => {
  refuse = true;
  const page = recorder();
  const start = page.result.start("folder");
  pick(folder);
  expect(await start).toBe(false);
  await page.settle();
  expect(page.result.error).toContain("Couldn't start the recording");
  expect(page.result.recording).toBe(false);
  expect(clocks).toBe(0);
  expect(clickBus.disconnect).toHaveBeenCalled();
});

it("closing the folder picker isn't a recording, and another try works", async () => {
  const page = recorder();
  const start = page.result.start("folder");
  cancel(Object.assign(new Error("closed"), { name: "AbortError" }));
  expect(await start).toBe(false);
  await page.settle();
  expect(page.result.error).toBe("");
  const again = page.result.start("folder");
  pick(folder);
  expect(await again).toBe(true);
});

it("joins the whole lesson though some pieces couldn't be written", async () => {
  type Recorder = {
    state: string;
    ondataavailable(event: { data: Blob }): void;
    onstop(): void;
  };
  let tape = null as Recorder | null;
  vi.stubGlobal(
    "MediaRecorder",
    class {
      static isTypeSupported = () => true;
      state = "recording";
      onstop = () => {};
      constructor() {
        tape = this as unknown as Recorder;
      }
      start() {}
      stop() {
        this.state = "inactive";
        this.onstop();
      }
    },
  );
  const files = new Map<string, Blob>();
  let locked = "";
  const lesson = {
    name: "Scales",
    removeEntry: async (name: string) => void files.delete(name),
    getFileHandle: async (name: string, o?: { create?: boolean }) => {
      if (!o?.create && !files.has(name)) throw new Error("NotFoundError");
      if (o?.create && locked && name.includes(locked))
        throw new Error("locked");
      const parts: Blob[] = [];
      return {
        getFile: async () => files.get(name)!,
        createWritable: async () => ({
          write: async (data: Blob) => void parts.push(data),
          close: async () => void files.set(name, new Blob(parts)),
        }),
      };
    },
  };
  const page = recorder();
  const start = page.result.start("folder");
  pick({
    getDirectoryHandle: async (_: string, o?: { create?: boolean }) => {
      if (!o?.create)
        throw Object.assign(new Error("none"), { name: "NotFoundError" });
      return lesson;
    },
  });
  await start;
  await page.settle();
  const piece = async (text: string) => {
    tape!.ondataavailable({ data: new Blob([text]) });
    await page.settle();
  };
  await piece("a");
  // From here on no new piece can be written: they wait in memory, and go into the video.
  locked = "part-";
  await piece("b");
  expect(page.result.error).toContain("tried again");
  await piece("c");
  await page.result.stop();
  await page.settle();
  const [[name, video]] = [...files] as [[string, Blob]];
  expect(name).toMatch(/Scales\.webm$/);
  expect(await video.text()).toBe("abc");
  expect(page.result.saved).toMatch(/^Saved to Scales\/.*webm\.$/);
  expect(page.result.error).toBe("");
});
