import { beforeAll, describe, expect, it, vi } from "vitest";
import type { TapMeasurement } from "../timing/timing";

// Minimal fake DOM, enough for the dialog's buttons.
class FakeEl extends EventTarget {
  innerHTML = "";
  className = "";
  open = false;
  setAttribute() {}
  append() {}
  remove() {}
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
  }
  querySelectorAll() {
    return [];
  }
  /** The Tap button, while the dialog shows one. */
  tap = Object.assign(new EventTarget(), {
    focus() {},
    offsetWidth: 0,
    classList: { add() {}, remove() {} },
  });
  querySelector(selector: string) {
    return selector === ".lab-timing-tap"
      ? this.tap
      : { focus() {}, addEventListener() {} };
  }
}

let openTimingDialog: typeof import("./timing-dialog").openTimingDialog;
beforeAll(async () => {
  vi.stubGlobal("HTMLElement", FakeEl);
  ({ openTimingDialog } = await import("./timing-dialog"));
});

function open() {
  const made: FakeEl[] = [];
  const doc = {
    createElement() {
      const el = new FakeEl();
      made.push(el);
      return el;
    },
    body: new FakeEl(),
    defaultView: new EventTarget(),
  };
  /** Each begin() waits for the sound until the test lets it go. */
  const begun: ((measurement: TapMeasurement) => void)[] = [];
  const result = openTimingDialog(
    {
      kind: "speaker",
      begin: () =>
        new Promise<TapMeasurement>((resolve) => begun.push(resolve)),
    } as never,
    doc as never,
  );
  const body = made[1]!;
  /** A key pressed with the focus on `on`; true when the browser's own use of it was called off. */
  const key = (name: string, on: "tap" | "stop") => {
    const event = new Event("keydown", { cancelable: true });
    Object.assign(event, { key: name, repeat: false });
    Object.defineProperty(event, "target", {
      value: {
        closest: (selector: string) =>
          selector.includes(`"${on}"`) ? {} : null,
      },
    });
    doc.defaultView.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const press = (action: string) => {
    const event = new Event("click");
    Object.defineProperty(event, "target", {
      value: { closest: () => ({ getAttribute: () => action }) },
    });
    body.dispatchEvent(event);
  };
  const measurement = () => {
    let fail: (error: Error) => void = () => {};
    const done = new Promise<never>((_, reject) => (fail = reject));
    done.catch(() => {});
    return { tap: vi.fn(), done, cancel: vi.fn(() => fail(new Error("off"))) };
  };
  return { body, press, key, begun, measurement, result };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("the timing dialog's Stop", () => {
  it("works while the sound is still starting: back to the start, and nothing begins later", async () => {
    const { body, press, begun, measurement, result } = open();
    press("start");
    expect(body.innerHTML).toContain("Listen…");
    press("stop");
    expect(body.innerHTML).toContain("You'll hear 12 clicks");
    const late = measurement();
    begun[0]!(late as never);
    await settle();
    expect(late.cancel).toHaveBeenCalledOnce();
    expect(body.innerHTML).toContain("You'll hear 12 clicks");
    // Stopped and started again before the sound came: the one on its way runs, and no second is asked for.
    press("start");
    press("stop");
    press("start");
    expect(begun).toHaveLength(2);
    const wanted = measurement();
    begun[1]!(wanted as never);
    await settle();
    expect(wanted.cancel).not.toHaveBeenCalled();
    expect(body.innerHTML).toContain("Listen…");
    press("stop");
    await settle();
    expect(wanted.cancel).toHaveBeenCalledOnce();
    expect(body.innerHTML).toContain("You'll hear 12 clicks");
    press("close");
    expect(await result).toBeNull();
  });
});

describe("the timing dialog without a mouse", () => {
  const running = async () => {
    const opened = open();
    opened.press("start");
    const measuring = opened.measurement();
    opened.begun[0]!(measuring as never);
    await settle();
    return { ...opened, measuring };
  };

  it("Enter and Space on Stop press it; anywhere else they tap", async () => {
    const { key, press, measuring, result } = await running();
    expect(key("Enter", "stop")).toBe(false);
    expect(key(" ", "stop")).toBe(false);
    expect(measuring.tap).not.toHaveBeenCalled();
    expect(key("x", "stop")).toBe(true);
    expect(key("Enter", "tap")).toBe(true);
    expect(key(" ", "tap")).toBe(true);
    expect(measuring.tap).toHaveBeenCalledTimes(3);
    press("close");
    await result;
  });

  it("a screen reader's press on Tap counts, and no press counts twice", async () => {
    const { body, key, press, measuring, result } = await running();
    const send = (type: string, over: object) => {
      const event = Object.assign(new Event(type, { cancelable: true }), over);
      body.tap.dispatchEvent(event);
      return event.defaultPrevented;
    };
    send("click", { detail: 0 });
    expect(measuring.tap).toHaveBeenCalledTimes(1);
    send("pointerdown", { button: 0 });
    send("click", { detail: 1 });
    expect(measuring.tap).toHaveBeenCalledTimes(2);
    send("pointerdown", { button: 0 });
    send("click", { detail: 0 }); // both at once, from some screen readers
    expect(measuring.tap).toHaveBeenCalledTimes(3);
    key(" ", "tap");
    expect(send("keyup", { key: " " })).toBe(true); // or it would click as well
    expect(measuring.tap).toHaveBeenCalledTimes(4);
    press("close");
    await result;
  });
});
