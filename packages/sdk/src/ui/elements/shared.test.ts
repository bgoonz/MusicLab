import { beforeAll, describe, expect, it, vi } from "vitest";

/** An element with only the attributes given: nameLabel reads nothing else. */
const element = (attributes: Record<string, string>) =>
  ({
    getAttribute: (name: string) => attributes[name] ?? null,
  }) as unknown as Element;

describe("nameLabel", () => {
  let nameLabel: typeof import("./shared").nameLabel;
  beforeAll(async () => {
    vi.stubGlobal("HTMLElement", class {});
    ({ nameLabel } = await import("./shared"));
  });

  it("names a black key as the element's key spells it, however the note is written", () => {
    const degree = (key: string, note: string) =>
      nameLabel(element({ names: "degree", key }), note, false);
    expect(degree("G", "Gb4")).toBe("7");
    expect(degree("D", "Gb4")).toBe("3");
    expect(degree("Eb", "Ab4")).toBe("4");
    expect(
      nameLabel(element({ names: "chromatic-do", key: "G" }), "Gb4", false),
    ).toBe("Ti");
    expect(nameLabel(element({ names: "letter", key: "G" }), "Gb4", true)).toBe(
      "F♯4",
    );
  });

  it("keeps the written letters without a key", () => {
    expect(nameLabel(element({}), "Gb4", false)).toBe("Gb");
    expect(nameLabel(element({ names: "letter" }), "Gb4", false)).toBe("G♭");
  });
});

it("a dot or pad pressed with the mouse lets go of Space, one pressed from the keyboard keeps it", async () => {
  vi.stubGlobal("HTMLElement", class {});
  const { letGo } = await import("./shared");
  const left = (detail: number) => {
    const blur = vi.fn();
    letGo({ detail } as UIEvent, { blur } as unknown as HTMLElement);
    return blur.mock.calls.length > 0;
  };
  expect([left(1), left(0)]).toEqual([true, false]);
});
