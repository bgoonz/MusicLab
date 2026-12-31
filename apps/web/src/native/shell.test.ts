import { describe, expect, it, vi } from "vitest";

// The Capacitor plugins only matter inside the app; leavesApp is plain URL logic.
vi.mock("@capacitor/core", () => ({
  Capacitor: {},
  SystemBars: {},
  SystemBarsStyle: {},
  registerPlugin: () => ({}),
}));
vi.mock("@capacitor/app", () => ({ App: {} }));
vi.mock("@capacitor/browser", () => ({ Browser: {} }));
vi.mock("@capacitor/app-launcher", () => ({ AppLauncher: {} }));
vi.mock("@capacitor/haptics", () => ({
  Haptics: {},
  ImpactStyle: {},
  NotificationType: {},
}));
vi.mock("@capacitor/keyboard", () => ({ Keyboard: {}, KeyboardStyle: {} }));
vi.mock("@capacitor/splash-screen", () => ({ SplashScreen: {} }));
const {
  appPathFor,
  closeForBack,
  followKeyboard,
  KEYBOARD_OPEN,
  keyboardTakesSpace,
  launchLinkToFollow,
  LAST_LINK_KEY,
  leavesApp,
  rememberLinkFollowed,
  urlToOpen,
} = await import("./shell");

describe("links in the app", () => {
  it("keeps the app's own pages in the app", () => {
    expect(leavesApp("/community", "capacitor://localhost")).toBe(false);
    expect(leavesApp("https://localhost/templates", "https://localhost")).toBe(
      false,
    );
  });

  it("opens other sites, and the website itself, in the browser sheet", () => {
    expect(
      leavesApp(
        "https://practicelabmusic.com/live/abc",
        "capacitor://localhost",
      ),
    ).toBe(true);
    expect(
      leavesApp("https://www.youtube.com/watch?v=x", "https://localhost"),
    ).toBe(true);
  });

  it("leaves mail and other non-web links to the system", () => {
    expect(leavesApp("mailto:hello@example.com", "capacitor://localhost")).toBe(
      false,
    );
  });
});

describe("Android's Back", () => {
  // Node has events, but no KeyboardEvent.
  vi.stubGlobal(
    "KeyboardEvent",
    class extends Event {
      readonly key: string;
      constructor(type: string, init: KeyboardEventInit) {
        super(type, init);
        this.key = init.key ?? "";
      }
    },
  );
  /** A dialog; `heard` is what the code that opened it does with "cancel" (app/interaction/dialogs/Modal.tsx stops it). */
  const dialog = (heard?: (event: Event) => void) => {
    const element = Object.assign(new EventTarget(), {
      close: vi.fn(),
      contains: () => false,
    });
    if (heard) element.addEventListener("cancel", heard);
    return element;
  };
  const page = (dialogs: unknown[], drawer = false) => ({
    querySelectorAll: () => dialogs as never,
    querySelector: (selector: string) =>
      (drawer && selector.includes("main-menu") ? {} : null) as never,
    dispatchEvent: vi.fn(() => true),
  });

  it("tells the code that opened a dialog, as Escape does, and leaves the closing to it", () => {
    const heard = vi.fn((event: Event) => event.preventDefault());
    const open = dialog(heard);
    expect(closeForBack(page([open]))).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(open.close).not.toHaveBeenCalled();
  });

  it("closes a dialog nobody listens to itself", () => {
    const open = dialog();
    expect(closeForBack(page([open]))).toBe(true);
    expect(open.close).toHaveBeenCalledTimes(1);
  });

  it("closes the question over a dialog, not the dialog under it", () => {
    const under = vi.fn();
    const over = vi.fn();
    closeForBack(page([dialog(under), dialog(over)]));
    expect(over).toHaveBeenCalledTimes(1);
    expect(under).not.toHaveBeenCalled();
  });

  it("goes back a page when nothing is open", () => {
    expect(closeForBack(page([]))).toBe(false);
  });

  it("closes an open menu from its own button, and page help, instead of leaving the page", () => {
    const escaped = (
      selector: string,
      open: (target: EventTarget) => object,
    ) => {
      const target = new EventTarget();
      const keys: string[] = [];
      target.addEventListener("keydown", (event) =>
        keys.push((event as KeyboardEvent).key),
      );
      const shown = {
        ...page([]),
        querySelector: (asked: string) =>
          (asked === selector ? open(target) : null) as never,
      };
      expect(closeForBack(shown)).toBe(true);
      return keys;
    };
    expect(
      escaped("[data-popover-open]", (target) => ({
        querySelector: () => target,
      })),
    ).toEqual(["Escape"]);
    expect(escaped("[data-help-panel]", (target) => target)).toEqual([
      "Escape",
    ]);
  });

  it("closes a dialog that covers the page itself (Modal.tsx)", () => {
    const heard = vi.fn((event: Event) => event.preventDefault());
    const open = Object.assign(dialog(heard), { contains: () => true });
    const shown = page([open]);
    expect(closeForBack(shown, open as never)).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(shown.dispatchEvent).not.toHaveBeenCalled();
  });

  it("closes a tool's settings with their button, before full page and before leaving the tool", () => {
    vi.stubGlobal(
      "MouseEvent",
      class extends Event {
        readonly detail: number;
        constructor(type: string, init: MouseEventInit) {
          super(type, init);
          this.detail = init.detail ?? 0;
        }
      },
    );
    const button = new EventTarget();
    const pressed: number[] = [];
    button.addEventListener("click", (event) =>
      pressed.push((event as MouseEvent).detail),
    );
    const shown = {
      ...page([]),
      querySelector: (selector: string) =>
        (selector === "[data-tool-panel-open]" ? button : null) as never,
    };
    expect(closeForBack(shown, new EventTarget() as never)).toBe(true);
    expect(pressed).toEqual([1]);
    expect(shown.dispatchEvent).not.toHaveBeenCalled();
  });

  it("leaves full page first, also in a video a dialog holds, but after a question over it", () => {
    const cover = new EventTarget() as never;
    const shown = page([]);
    expect(closeForBack(shown, cover)).toBe(true);
    expect(shown.dispatchEvent).toHaveBeenCalledTimes(1);

    const holds = Object.assign(dialog(), { contains: () => true });
    const inside = page([holds]);
    expect(closeForBack(inside, cover)).toBe(true);
    expect(inside.dispatchEvent).toHaveBeenCalledTimes(1);
    expect(holds.close).not.toHaveBeenCalled();

    const over = dialog();
    const asked = page([over]);
    expect(closeForBack(asked, cover)).toBe(true);
    expect(over.close).toHaveBeenCalledTimes(1);
    expect(asked.dispatchEvent).not.toHaveBeenCalled();
  });
});

describe("links that open the app", () => {
  it("opens the website's pages in the app, keeping the query and hash", () => {
    expect(appPathFor("https://practicelabmusic.com/community/abc")).toBe(
      "/community/abc",
    );
    expect(
      appPathFor("https://www.practicelabmusic.com/practice/x?tempo=90#top"),
    ).toBe("/practice/x?tempo=90#top");
    expect(appPathFor("https://practicelabmusic.com")).toBe("/");
  });

  it("ignores anything else", () => {
    expect(appPathFor("https://example.com/community/abc")).toBeNull();
    expect(appPathFor("http://practicelabmusic.com/community/abc")).toBeNull();
    expect(appPathFor("file:///private/var/song.mid")).toBeNull();
    expect(appPathFor("not a url")).toBeNull();
  });
});

describe("the link that opened the app, after a reload (M13)", () => {
  const store = () => {
    const items = new Map<string, string>();
    return {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    };
  };
  const METRONOME = "https://practicelabmusic.com/practice/online-metronome";
  const TUNER = "https://practicelabmusic.com/practice/chromatic-tuner";

  it("follows a launch link the first time", () => {
    expect(launchLinkToFollow(METRONOME, store())).toBe(METRONOME);
    expect(launchLinkToFollow(undefined, store())).toBeNull();
  });

  it("doesn't follow it again once it has been followed in this run", () => {
    const session = store();
    rememberLinkFollowed(METRONOME, session);
    expect(session.getItem(LAST_LINK_KEY)).toBe(METRONOME);
    expect(launchLinkToFollow(METRONOME, session)).toBeNull();
  });

  it("follows a newer launch link (a shortcut chosen while the app ran, then a reload, then another)", () => {
    const session = store();
    rememberLinkFollowed(METRONOME, session);
    expect(launchLinkToFollow(TUNER, session)).toBe(TUNER);
    // A link that came as appUrlOpen is noted too, so it isn't followed again after a reload.
    rememberLinkFollowed(TUNER, session);
    expect(launchLinkToFollow(TUNER, session)).toBeNull();
  });

  it("follows it as before when storage is missing or throws", () => {
    expect(launchLinkToFollow(METRONOME, null)).toBe(METRONOME);
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(launchLinkToFollow(METRONOME, broken)).toBe(METRONOME);
    expect(() => rememberLinkFollowed(METRONOME, broken)).not.toThrow();
  });
});

describe("the keyboard and the tab bar (M15)", () => {
  it("steps the tab bar aside only for a keyboard that takes space", () => {
    expect(keyboardTakesSpace(336)).toBe(true);
    // An iPad's hardware keyboard shortcut bar, or a floating keyboard: Capacitor reports 0.
    expect(keyboardTakesSpace(0)).toBe(false);
    // No height given: as before, the keyboard is taken to be up.
    expect(keyboardTakesSpace(undefined)).toBe(true);
  });
});

describe("keyboard-open never sticks (pass 3, C1)", () => {
  function setUp() {
    // The tests run in Node: a stand-in for <html>'s class list.
    const classes = new Set<string>();
    const root = {
      classList: {
        contains: (name: string) => classes.has(name),
        remove: (name: string) => void classes.delete(name),
        toggle: (name: string, on: boolean) => {
          if (on) classes.add(name);
          else classes.delete(name);
          return on;
        },
      } as unknown as DOMTokenList,
    };
    const keyboard = new Map<
      string,
      (info: { keyboardHeight?: unknown }) => void
    >();
    let resume = () => {};
    let rotate = () => {};
    followKeyboard(root, {
      onKeyboard: (event, listener) => void keyboard.set(event, listener),
      onResume: (listener) => void (resume = listener),
      onRotate: (listener) => void (rotate = listener),
    });
    const show = () =>
      keyboard.get("keyboardWillShow")!({ keyboardHeight: 336 });
    const open = () => root.classList.contains(KEYBOARD_OPEN);
    return {
      keyboard,
      show,
      open,
      resume: () => resume(),
      rotate: () => rotate(),
    };
  }

  it("sets it on show and clears it on will-hide", () => {
    const k = setUp();
    k.show();
    expect(k.open()).toBe(true);
    k.keyboard.get("keyboardWillHide")!({});
    expect(k.open()).toBe(false);
  });

  it("clears it on did-hide when will-hide never came", () => {
    const k = setUp();
    k.show();
    k.keyboard.get("keyboardDidHide")!({});
    expect(k.open()).toBe(false);
  });

  it("clears it when the app comes back to the front", () => {
    const k = setUp();
    k.show();
    k.resume();
    expect(k.open()).toBe(false);
  });

  it("clears it when the phone turns, and a keyboard still up sets it again", () => {
    const k = setUp();
    k.show();
    k.rotate();
    expect(k.open()).toBe(false);
    k.show();
    expect(k.open()).toBe(true);
  });
});

describe("urlToOpen", () => {
  const token = async () => "id-token";
  const addCode = vi.fn(async (url: string) => `${url}#handoff=code`);

  it("adds a sign-in code only to links to the website", async () => {
    expect(
      await urlToOpen("https://practicelabmusic.com/?from=app", token, addCode),
    ).toBe("https://practicelabmusic.com/?from=app#handoff=code");
    addCode.mockClear();
    expect(await urlToOpen("https://example.com/", token, addCode)).toBe(
      "https://example.com/",
    );
    expect(
      await urlToOpen("http://practicelabmusic.com/", token, addCode),
    ).toBe("http://practicelabmusic.com/");
    expect(addCode).not.toHaveBeenCalled();
  });

  it("opens the plain link when the shell has no account to ask about", async () => {
    expect(
      await urlToOpen("https://practicelabmusic.com/", undefined, addCode),
    ).toBe("https://practicelabmusic.com/");
  });
});
