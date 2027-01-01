import { expect, it, vi } from "vitest";
import { createSheet, NOT_LOADED, type SheetOptions } from "./sheet";

vi.stubGlobal("cancelAnimationFrame", () => {});
let asked = 0;
vi.mock("opensheetmusicdisplay", () => {
  asked += 1;
  throw new Error("Failed to fetch dynamically imported module");
});

it("a score whose drawing code didn't arrive says so, and the next one asks for it again", async () => {
  const container = { addEventListener() {}, ownerDocument: new EventTarget() };
  const sheet = createSheet(
    container as unknown as HTMLElement,
    { voice: {} } as SheetOptions,
  );
  await expect(sheet.load("<score-partwise/>")).rejects.toThrow(NOT_LOADED);
  await expect(sheet.load("<score-partwise/>")).rejects.toThrow(NOT_LOADED);
  expect(asked).toBe(2);
});
