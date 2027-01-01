import type { MediaControl, MediaState } from "@practice-lab/protocol";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
vi.mock("react-router", () => ({ Link: "a", useNavigate: () => () => {} }));
const { decodeAudio, gap } = vi.hoisted(() => ({
  decodeAudio: vi.fn(),
  gap: { next: null as (() => void) | null },
}));
vi.mock("../../services/recordings/decode-audio", async (original) => ({
  ...(await original<
    typeof import("../../services/recordings/decode-audio")
  >()),
  decodeAudio,
}));
// The passage's end and the quiet after it come when the test says so.
const ends: { finish: () => void } = { finish: () => {} };
vi.mock("./pass-gap", () => ({
  createEndWatch: (_left: unknown, finish: () => void) => {
    ends.finish = finish;
    return { check: () => {}, stop: () => {} };
  },
  createPassGap: () => ({
    get waiting() {
      return gap.next !== null;
    },
    wait: (next: () => void) => {
      gap.next = () => {
        gap.next = null;
        next();
      };
    },
    cancel: () => void (gap.next = null),
  }),
}));

const { startRecording } = vi.hoisted(() => ({ startRecording: vi.fn() }));
vi.mock("./recording/media-recorder", async (original) => {
  const real = await original<typeof import("./recording/media-recorder")>();
  return {
    ...real,
    recordingStarter: () => real.recordingStarter(startRecording),
  };
});

import { MediaPanel } from "./MediaPanel";

const sound = (level: number) => ({
  numberOfChannels: 1,
  getChannelData: () => new Float32Array(800).fill(level),
});

beforeEach(() => {
  decodeAudio.mockReset().mockResolvedValue(sound(0.5));
  gap.next = null;
  vi.stubGlobal("window", {
    addEventListener() {},
    removeEventListener() {},
  });
  vi.stubGlobal("URL", {
    createObjectURL: () => `blob:${Math.random()}`,
    revokeObjectURL() {},
  });
});

/** The panel with a player that plays what it is told. */
function panel(
  options: {
    link?: boolean;
    separator?: boolean | (() => Promise<never>);
    record?: boolean;
    mode?: "media" | "audio";
    onLeftRecording?: (file: File, seconds: number) => void;
  } = {},
) {
  const states: MediaState[] = [];
  let commands: { id: number; command: MediaControl; pressed?: boolean }[] = [];
  const el = {
    currentTime: 0,
    duration: 0,
    videoWidth: 0,
    paused: true,
    volume: 1,
    readyState: 4,
    dataset: {},
    play: async () => void (el.paused = false),
    pause: () => void (el.paused = true),
  };
  const page = mount(() =>
    MediaPanel({
      offer: {
        stems: true,
        ...(options.link ? { open: "link", link: "https://youtu.be/x" } : {}),
        ...(options.record ? { open: "record", record: true } : {}),
      },
      ...(options.link
        ? { linkAvailable: true, ask: { id: 1, pressed: true } }
        : {}),
      ...(options.record ? { ask: { id: 1, pressed: true } } : {}),
      onLeftRecording: options.onLeftRecording,
      mode: options.mode ?? "media",
      commands,
      onState: (state: MediaState) => states.push(state),
      ...(options.separator
        ? {
            separator: options.separator === true ? vi.fn() : options.separator,
          }
        : {}),
    } as unknown as Parameters<typeof MediaPanel>[0]),
  );
  const props = (matches: (props: Record<string, unknown>) => boolean) =>
    find(page.result, (element) => matches(element.props))!.props;
  const box = () => props((p) => p["data-testid"] === "media-panel");
  return {
    el,
    states,
    page,
    drop: (file: File) =>
      (box().onDrop as (event: unknown) => void)({
        preventDefault() {},
        dataTransfer: { files: [file] },
      }),
    /** Opens a file and tells the panel its length, as the browser does. */
    async open(name: string | File, type: string, duration: number) {
      this.drop(
        typeof name === "string" ? new File(["x"], name, { type }) : name,
      );
      await page.settle();
      const video = props((p) => Boolean(p.onLoadedMetadata));
      (video.ref as { current: unknown }).current = el;
      el.duration = duration;
      (video.onLoadedMetadata as () => void)();
      await page.settle();
    },
    async send(...sent: MediaControl[]) {
      commands = [
        ...commands,
        ...sent.map((command, i) => ({
          id: commands.length + i + 1,
          command,
        })),
      ];
      page.render();
      await page.settle();
    },
    /** "Separate the instruments" in the tool; `pressed` when the app saw the press (ToolFrame). */
    async separate(pressed: boolean) {
      commands = [
        ...commands,
        {
          id: commands.length + 1,
          command: { action: "separate" },
          ...(pressed ? { pressed } : {}),
        },
      ];
      page.render();
      await page.settle();
    },
    /** The player says it plays: the panel watches for the passage's end. */
    async play() {
      await this.send({ action: "play" });
      (props((p) => Boolean(p.onPlay)).onPlay as () => void)();
      await page.settle();
    },
    /** The player's own Play or Pause button. */
    async press(name: "Play" | "Pause") {
      const button = find(
        page.result,
        ({ type, props }) =>
          type === "button" && String(props.children).endsWith(name),
      )!;
      (button.props.onClick as () => void)();
      await page.settle();
    },
    async end() {
      ends.finish();
      await page.settle();
    },
  };
}

it("takes the last song's waveform away when the next one opens", async () => {
  const t = panel();
  await t.open("a.mp3", "audio/mpeg", 60);
  expect(t.states.at(-1)!.peaks![0]).toBeCloseTo(0.5);
  t.states.length = 0;
  decodeAudio.mockRejectedValue(new Error("EncodingError"));
  await t.open("b.mp3", "audio/mpeg", 60);
  const sent = t.states.filter((state) => state.peaks);
  expect(sent.map((state) => state.peaks)).toEqual([[]]);
  expect(sent[0]!.name).toBe("b.mp3");
});

it("draws the waveform again when the same file is opened again", async () => {
  const t = panel();
  const file = new File(["x"], "a.mp3", { type: "audio/mpeg" });
  await t.open(file, "", 60);
  await t.open(file, "", 60);
  expect(t.states.at(-1)!.peaks![0]).toBeCloseTo(0.5);
});

it("plays a very long recording without decoding it for a waveform", async () => {
  const t = panel();
  await t.open("lesson.mp3", "audio/mpeg", 3 * 60 * 60);
  expect(decodeAudio).not.toHaveBeenCalled();
  await t.play();
  expect(t.el.paused).toBe(false);
  expect(t.states.at(-1)).toMatchObject({ loaded: true, playing: true });
});

it("offers to separate a .webm with no picture, as the recording it is", async () => {
  vi.stubGlobal("navigator", {
    storage: { getDirectory: () => Promise.reject(new Error("none")) },
  });
  const t = panel({ separator: true });
  await t.open("Take 1.webm", "video/webm", 60);
  expect(t.states.at(-1)).toMatchObject({
    kind: "audio",
    stems: { status: "ready-to-ask" },
  });
});

it("sends the song on a press in the tool, also after one that didn't count", async () => {
  vi.stubGlobal("navigator", {
    storage: { getDirectory: () => Promise.reject(new Error("none")) },
  });
  const send = vi.fn(() => new Promise<never>(() => {}));
  const t = panel({ separator: send });
  await t.open("song.mp3", "audio/mpeg", 60);
  // Not counted as a press: the player asks, and nothing is sent, however often.
  await t.separate(false);
  await t.separate(false);
  expect(t.states.at(-1)?.stems?.status).toBe("asking");
  expect(send).not.toHaveBeenCalled();
  await t.separate(true);
  expect(t.states.at(-1)?.stems?.status).toBe("working");
  await t.separate(true);
  expect(send).toHaveBeenCalledTimes(1);
});

it("starts the next pass where the passage begins by then", async () => {
  const t = panel();
  await t.open("a.mp3", "audio/mpeg", 60);
  await t.send(
    { action: "range", start: 10, end: 20 },
    { action: "gap", gap: 2 },
  );
  await t.play();
  await t.end();
  await t.send({ action: "range", start: 30, end: 40 });
  gap.next!();
  expect(t.el.currentTime).toBe(30);
});

it("counts no pass, and trains no faster, for a press past the passage's end", async () => {
  const t = panel();
  await t.open("a.mp3", "audio/mpeg", 60);
  await t.send(
    { action: "range", start: 10, end: 20 },
    { action: "trainer", trainer: { from: 0.5, to: 1, step: 0.1 } },
  );
  await t.play();
  await t.send({ action: "seek", time: 45 });
  await t.end();
  expect(t.states.at(-1)).toMatchObject({ passes: 0, rate: 0.5 });
  expect(t.el.currentTime).toBe(10);
  await t.end();
  expect(t.states.at(-1)).toMatchObject({ passes: 1, rate: 0.6 });
});

it("keeps a video link's recording when a file is dropped on it", async () => {
  const t = panel({ link: true });
  const capture = find(t.page.result, ({ props }) =>
    Boolean(props.onRecording),
  )!.props;
  (capture.onRecording as (seconds: number) => void)(5);
  await t.page.settle();
  t.drop(new File(["x"], "a.mp3", { type: "audio/mpeg" }));
  await t.page.settle();
  expect(
    find(t.page.result, ({ props }) => Boolean(props.onRecording)),
  ).toBeTruthy();
  expect(t.states.at(-1)!.name).toBeUndefined();
});

it("plays the passage again from its start with the player's own button, once it ended with Loop off", async () => {
  const t = panel();
  await t.open("a.mp3", "audio/mpeg", 60);
  await t.send(
    { action: "range", start: 10, end: 20 },
    { action: "loop", loop: false },
  );
  await t.play();
  // The panel looks ten times a second: it saw 19.95, and the passage ended before its next look.
  t.el.currentTime = 20.01;
  await t.end();
  expect(t.el.paused).toBe(true);
  await t.press("Play");
  expect(t.el.currentTime).toBe(10);
  expect(t.el.paused).toBe(false);
});

it("starts no new pass when Loop is turned off in the gap", async () => {
  const t = panel();
  await t.open("a.mp3", "audio/mpeg", 60);
  await t.send(
    { action: "range", start: 10, end: 20 },
    { action: "gap", gap: 2 },
  );
  await t.play();
  await t.end();
  await t.send({ action: "loop", loop: false });
  gap.next!();
  expect(t.el.paused).toBe(true);
});

it("starts the next pass where the musician pressed in the gap, and only that one", async () => {
  const t = panel();
  await t.open("a.mp3", "audio/mpeg", 60);
  await t.send(
    { action: "range", start: 10, end: 20 },
    { action: "gap", gap: 2 },
  );
  await t.play();
  // Moved while it played: the next pass still begins at the start.
  await t.send({ action: "seek", time: 12 });
  await t.end();
  gap.next!();
  expect(t.el.currentTime).toBe(10);
  await t.end();
  await t.send({ action: "seek", time: 15 });
  gap.next!();
  expect(t.el.currentTime).toBe(15);
  await t.end();
  await t.send({ action: "seek", time: 45 });
  gap.next!();
  expect(t.el.currentTime).toBe(10);
});

it("says Play again when Pause is pressed while a new mix loads", async () => {
  const t = panel();
  await t.open("a.mp3", "audio/mpeg", 60);
  await t.play();
  // The browser pauses a player whose address changes, without an event.
  t.el.paused = true;
  await t.press("Pause");
  await t.press("Play");
  expect(t.el.paused).toBe(false);
});

it("waits at Play when another song is opened over one that plays, which a refused video leaves playing", async () => {
  const t = panel();
  await t.open("a.mp3", "audio/mpeg", 60);
  await t.play();
  expect(t.states.at(-1)).toMatchObject({ playing: true });
  // The browser says nothing for a player taken off the page: no onPause here either.
  t.drop(new File(["x"], "b.mp3", { type: "audio/mpeg" }));
  await t.page.settle();
  expect(t.el.paused).toBe(true);
  expect(t.states.at(-1)).toMatchObject({ name: "b.mp3", playing: false });

  const audio = panel({ mode: "audio" });
  await audio.open("a.mp3", "audio/mpeg", 60);
  await audio.play();
  audio.drop(new File(["x"], "b.mp4", { type: "video/mp4" }));
  await audio.page.settle();
  expect(audio.el.paused).toBe(false);
  expect(audio.states.at(-1)).toMatchObject({ name: "a.mp3", playing: true });
});

describe("Record yourself, while it runs", () => {
  const file = new File(["sound"], "My recording 1.webm", {
    type: "audio/webm",
  });
  const close = (t: ReturnType<typeof panel>) =>
    find(
      t.page.result,
      ({ type, props }) => type === "button" && props.children === "Close",
    );
  async function recording(
    onLeftRecording?: (file: File, seconds: number) => void,
  ) {
    const running = { stop: vi.fn(async () => file), cancel: vi.fn() };
    startRecording.mockResolvedValue(running);
    const t = panel({
      record: true,
      ...(onLeftRecording && { onLeftRecording }),
    });
    await t.page.settle();
    expect(t.states.at(-1)!.recording).toBeTruthy();
    return { t, running };
  }

  it("has no Close beside it, with or without a song open", async () => {
    const { t } = await recording();
    expect(close(t)).toBeNull();
    // Stopped: it opens, and Close is back. (The timer that shows its time goes with it.)
    await t.send({ action: "stop-recording" });
    await t.page.settle();
    expect(t.states.at(-1)!.name).toBe(file.name);
    expect(close(t)).toBeTruthy();
    const again = find(
      t.page.result,
      ({ props }) => props["data-testid"] === "media-panel-record",
    )!;
    (again.props.onClick as () => void)();
    await t.page.settle();
    expect(t.states.at(-1)!.recording).toBeTruthy();
    expect(close(t)).toBeNull();
    t.page.unmount();
  });

  it("hands over a finished one too, so the next recording or leaving doesn't lose it", async () => {
    const left = vi.fn();
    const { t } = await recording(left);
    await t.send({ action: "stop-recording" });
    await t.page.settle();
    expect(left).toHaveBeenCalledExactlyOnceWith(file, expect.any(Number));
    expect(t.states.at(-1)!.name).toBe(file.name);
    t.page.unmount();
    await Promise.resolve();
    expect(left).toHaveBeenCalledOnce();
  });

  it("hands over what it has when the page is left, instead of throwing it away", async () => {
    const left = vi.fn();
    const { t, running } = await recording(left);
    t.page.unmount();
    await vi.waitFor(() => expect(left).toHaveBeenCalledOnce());
    expect(left).toHaveBeenCalledWith(file, expect.any(Number));
    expect(running.cancel).not.toHaveBeenCalled();
  });
});
