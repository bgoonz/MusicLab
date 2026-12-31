import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MicBlocked } from "./MicBlocked";

describe("the refused microphone's note", () => {
  const button = (native: boolean, android: boolean) =>
    renderToStaticMarkup(
      createElement(MicBlocked, { onClose: () => {}, native, android }),
    ).includes("mic-open-settings");

  it("offers Settings only where the button can open them", () => {
    expect(button(true, false)).toBe(true);
    expect(button(true, true)).toBe(false);
    expect(button(false, false)).toBe(false);
  });
});
