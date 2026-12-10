import { describe, expect, it } from "vitest";
import { defaultPayer, effectivePayer } from "./ai-payer";

const none = { key: false, free: false, credits: false };
const can = (build: Partial<typeof none>, assist: Partial<typeof none> = build) => ({
  build: { ...none, ...build },
  assist: { ...none, ...assist },
});

describe("defaultPayer", () => {
  it("prefers a key, then free, then credits, else key", () => {
    expect(defaultPayer({ key: true, free: true, credits: true })).toBe("key");
    expect(defaultPayer({ ...none, free: true, credits: true })).toBe("free");
    expect(defaultPayer({ ...none, credits: true })).toBe("credits");
    expect(defaultPayer(none)).toBe("key");
  });
});

describe("effectivePayer", () => {
  it("shows the default when nothing is saved", () => {
    expect(effectivePayer(null, can({ free: true }), true)).toBe("free");
    expect(effectivePayer(null, can({ credits: true }), true)).toBe("credits");
  });

  it("keeps the musician's choice over the default", () => {
    expect(effectivePayer("credits", can({ free: true, credits: true }), true)).toBe("credits");
    expect(effectivePayer("key", can({ free: true }), true)).toBe("key");
    expect(effectivePayer("free", can({ key: true, free: true }), true)).toBe("free");
  });

  it("drops a used-up free allowance for the default once it is known", () => {
    expect(effectivePayer("free", can({ credits: true }), true)).toBe("credits");
    expect(effectivePayer("free", can({}), true)).toBe("key");
  });

  it("keeps free while lesson requests remain or the allowance is still loading", () => {
    expect(effectivePayer("free", can({ credits: true }, { free: true }), true)).toBe("free");
    expect(effectivePayer("free", can({ credits: true }), false)).toBe("free");
  });

  it("keeps credits that ran out: the message says to buy more", () => {
    expect(effectivePayer("credits", can({ free: true }), true)).toBe("credits");
  });
});
