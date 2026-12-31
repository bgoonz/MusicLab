import { expect, it } from "vitest";
import { exportFileName } from "../../library/export/files";
import { safeFileName } from "../lessons/recordings";
import { cutName } from "./cut-name";

it("never leaves half an emoji at the cut, nor goes over it", () => {
  expect(cutName("Blues 🎸", 8)).toBe("Blues 🎸");
  expect(cutName("Blues 🎸", 7)).toBe("Blues ");
  expect(cutName("Blues", 3)).toBe("Blu");
  const long = `${"a".repeat(79)}🎸 riff`;
  expect(safeFileName(long)).toBe("a".repeat(79));
  const used = new Set<string>();
  expect(exportFileName(long, used)).toBe(`${"a".repeat(79)}.html`);
  // The second one makes room for its number.
  const second = `${"b".repeat(75)}🎸🎸`;
  exportFileName(second, used);
  expect(exportFileName(second, used)).toBe(`${"b".repeat(75)} (2).html`);
});
