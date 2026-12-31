import { describe, expect, it } from "vitest";
import { InputCheck } from "./input-check";

const deferred = () => {
  let resolve!: (input: { stopped: boolean; stop(): void }) => void;
  const promise = new Promise<{ stopped: boolean; stop(): void }>((r) => {
    resolve = r;
  });
  const input = {
    stopped: false,
    stop() {
      this.stopped = true;
    },
  };
  return { promise, open: () => resolve(input), input };
};

describe("InputCheck", () => {
  it("ignores a second Check while the first input is opening", async () => {
    const check = new InputCheck<{ stopped: boolean; stop(): void }>();
    const first = deferred();
    const second = deferred();
    let opens = 0;
    const a = check.start(() => {
      opens++;
      return first.promise;
    });
    const b = check.start(() => {
      opens++;
      return second.promise;
    });
    expect(check.opening).toBe(true);
    first.open();
    expect(await a).toBe(first.input);
    expect(await b).toBeNull();
    expect(opens).toBe(1);
    check.stop();
    expect(first.input.stopped).toBe(true);
  });

  it("shuts an input that opens after the check was stopped (the panel closed during the prompt)", async () => {
    const check = new InputCheck<{ stopped: boolean; stop(): void }>();
    const late = deferred();
    const pending = check.start(() => late.promise);
    check.stop();
    expect(check.opening).toBe(false);
    late.open();
    expect(await pending).toBeNull();
    expect(late.input.stopped).toBe(true);
    expect(check.current).toBeNull();
  });

  it("can check again after a failed open", async () => {
    const check = new InputCheck<{ stopped: boolean; stop(): void }>();
    await expect(
      check.start(() => Promise.reject(new Error("NotAllowedError"))),
    ).rejects.toThrow();
    expect(check.opening).toBe(false);
    const next = deferred();
    const pending = check.start(() => next.promise);
    next.open();
    expect(await pending).toBe(next.input);
  });
});
