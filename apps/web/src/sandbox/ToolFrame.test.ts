import { expect, it, vi } from "vitest";
import {
  DEFAULT_USER_SETTINGS,
  type SettingValues,
  type Tool,
} from "@practice-lab/protocol";
import { find, mount } from "../testing/mini-react";

const page = vi.hoisted(() => ({
  settings: {} as Record<string, unknown>,
  loaded: false,
  made: [] as {
    defaults: () => SettingValues;
    startAfter: () => Promise<void> | null;
    onEvent: (event: Record<string, unknown>) => void;
  }[],
  closed: 0,
  container: false,
  /** Screens kept on now. */
  awake: new Set<object>(),
}));

vi.mock("react", async (original) => {
  const { hooks } = await import("../testing/mini-react");
  return {
    ...(await original<typeof import("react")>()),
    ...hooks,
    // The first empty one is the element the tool's frame goes in.
    useRef: (first: unknown) => {
      if (first !== null || page.container) return hooks.useRef(first);
      page.container = true;
      return hooks.useRef({ clientWidth: 400 });
    },
    useSyncExternalStore: (_: unknown, now: () => unknown) => now(),
  };
});
vi.mock("../app/settings/settings", () => ({
  useUserSettings: () => ({ settings: page.settings, loaded: page.loaded }),
}));
vi.mock("../app/services", () => ({
  useOptionalServices: () => ({
    user: { isGuest: false },
    device: {},
    memory: {},
    memoryFiles: {},
  }),
}));
vi.mock("./controller", () => ({
  SandboxController: class {
    constructor(options: (typeof page.made)[number]) {
      page.made.push(options);
    }
    dispose() {
      page.closed += 1;
    }
    setTheme() {}
    sendMyFiles() {}
    sendMediaState() {}
    sendMediaParts() {}
    onLevel() {}
  },
}));
const Panel = vi.hoisted(() => () => null);
vi.mock("./media/media-kit", () => ({
  MediaPanel: Panel,
  localStemsOrigin: () => null,
  localPartsOrigin: () => null,
  notesAreOffered: async () => false,
  createEars: () => ({ transcribe: null, analyze: null, cancel() {} }),
  sixParts: () => false,
  pianoAlone: () => false,
}));
vi.mock("./tool-view/full-page", () => ({
  useFullPage: () => ({ on: false, leave() {}, request: () => false }),
}));
vi.mock("./tool-view/tool-bar", () => ({
  ToolBar: () => null,
  useBackLeavesFullPage: () => {},
}));
vi.mock("./tool-view/page-keys", () => ({ passPageKeys: () => () => {} }));
vi.mock("./tool-view/wake-lock", () => ({
  createScreenAwake: () => {
    const screen = {
      set: (on: boolean) =>
        void (on ? page.awake.add(screen) : page.awake.delete(screen)),
      dispose: () => void page.awake.delete(screen),
    };
    return screen;
  },
}));

import { preloadFrame, ToolFrame } from "./ToolFrame";

it("goes on with the tool being played when the account's settings come late", () => {
  vi.stubGlobal("window", globalThis);
  const settings = { ...DEFAULT_USER_SETTINGS };
  page.settings = settings;
  const props = {
    tool: {
      manifest: { id: "t", title: "T", permissions: [] },
      html: "",
    } as unknown as Tool,
    theme: "light" as const,
    progress: {} as never,
  };
  const outer = ToolFrame as (p: typeof props) => {
    type: (p: typeof props) => unknown;
  };
  const running = mount(() => outer(props)).result.type;
  const frame = mount(() => running(props));
  expect(page.made).toHaveLength(1);
  // Signed in and not read yet: a tool that is ready waits a moment for them.
  expect(page.made[0]!.startAfter()).not.toBeNull();

  page.settings = { ...settings, defaultTempo: 72 };
  page.loaded = true;
  frame.render();
  expect(page.made).toHaveLength(1);
  expect(page.closed).toBe(0);
  // Its next start has them, and waits for nothing.
  expect(page.made[0]!.defaults()).toMatchObject({ bpm: 72 });
  expect(page.made[0]!.startAfter()).toBeNull();
});

it("asks before the tab closes, and keeps the screen on, while the media player records", async () => {
  const asks = new Set<unknown>();
  vi.stubGlobal("window", {
    setTimeout,
    clearTimeout,
    addEventListener: (type: string, listener: unknown) =>
      type === "beforeunload" && asks.add(listener),
    removeEventListener: (_: string, listener: unknown) =>
      asks.delete(listener),
  });
  page.container = false;
  const tool = {
    manifest: { id: "t", title: "T", permissions: ["media"] },
    html: "",
  } as unknown as Tool;
  await preloadFrame(tool);
  const props = { tool, theme: "light" as const, progress: {} as never };
  const running = mount(() =>
    (ToolFrame as (p: typeof props) => { type: (p: typeof props) => unknown })(
      props,
    ),
  ).result.type;
  const frame = mount(() => running(props));
  page.made.at(-1)!.onEvent({
    kind: "media-offer",
    mode: "media",
    pressed: true,
    offer: { open: "record", record: true },
  });
  await frame.settle();
  const player = () =>
    find(frame.result, ({ type }) => (type as unknown) === Panel)!.props as {
      onState: (state: object) => void;
      onClose: () => void;
    };
  player().onState({ recording: { seconds: 1 } });
  await frame.settle();
  expect(asks.size).toBe(1);
  expect(page.awake.size).toBe(1);
  player().onState({ recording: null });
  await frame.settle();
  expect(asks.size).toBe(0);
  expect(page.awake.size).toBe(0);
});

it("keeps the screen on for a minute after a sound, in a tool with no clock", () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  page.container = false;
  page.awake.clear();
  const props = {
    tool: {
      manifest: { id: "t", title: "T", permissions: [] },
      html: "",
    } as unknown as Tool,
    theme: "light" as const,
    progress: {} as never,
  };
  const running = mount(() =>
    (ToolFrame as (p: typeof props) => { type: (p: typeof props) => unknown })(
      props,
    ),
  ).result.type;
  mount(() => running(props));
  const sound = () =>
    page.made.at(-1)!.onEvent({
      kind: "activity",
      source: "sound",
      active: true,
    });
  sound();
  expect(page.awake.size).toBe(1);
  vi.advanceTimersByTime(50_000);
  sound();
  vi.advanceTimersByTime(50_000);
  expect(page.awake.size).toBe(1);
  vi.advanceTimersByTime(10_000);
  expect(page.awake.size).toBe(0);
  vi.useRealTimers();
});
