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
  querySelector() {
    return { focus() {}, addEventListener() {} };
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
  return { body, press, begun, measurement, result };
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
