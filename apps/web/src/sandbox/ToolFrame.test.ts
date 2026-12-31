import { expect, it, vi } from "vitest";
import {
  DEFAULT_USER_SETTINGS,
  type SettingValues,
  type Tool,
} from "@practice-lab/protocol";
import { mount } from "../testing/mini-react";

const page = vi.hoisted(() => ({
  settings: {} as Record<string, unknown>,
  loaded: false,
  made: [] as {
    defaults: () => SettingValues;
    startAfter: () => Promise<void> | null;
  }[],
  closed: 0,
  container: false,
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
    onLevel() {}
  },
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
  createScreenAwake: () => ({ set() {}, dispose() {} }),
}));

import { ToolFrame } from "./ToolFrame";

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
