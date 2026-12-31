import { expect, it } from "vitest";
import { fileText } from "./text";
import { xmlText } from "./zip";

const latin1 = (text: string) =>
  Uint8Array.from(text, (char) => char.charCodeAt(0));
const utf8 = (text: string) => new TextEncoder().encode(text);

it("reads an older file in the encoding it names, accents and all", () => {
  const xml = (encoding: string) =>
    `<?xml version="1.0" encoding="${encoding}"?><work-title>Fauré</work-title>`;
  expect(fileText(latin1(xml("ISO-8859-1")))).toBe(xml("ISO-8859-1"));
  expect(xmlText(latin1(xml("iso-8859-1")))).toContain("Fauré");
  // Greek: 0xE1 is alpha in ISO-8859-7.
  expect(
    fileText(latin1(xml("ISO-8859-7").replace("Fauré", "\xE1"))),
  ).toContain("α");
  // It names one but is UTF-8 all the same, or names one nobody knows.
  expect(fileText(utf8(xml("ISO-8859-1")))).toContain("Fauré");
  expect(fileText(latin1(xml("x-unheard-of")))).toContain("Fauré");
});

it("reads a text tab, UTF-8 or older, and one cut or damaged UTF-8 file as before", () => {
  expect(fileText(utf8("Garçon ♭"))).toBe("Garçon ♭");
  expect(fileText(latin1("Garçon"))).toBe("Garçon");
  const marked = Uint8Array.of(0xef, 0xbb, 0xbf, 0x3c, 0x61, 0xc3);
  expect(fileText(marked)).toMatch(/^<a/);
  const damaged = [
    ...utf8('<?xml version="1.0" encoding="UTF-8"?>Fauré'),
    0xff,
  ];
  expect(fileText(Uint8Array.from(damaged))).toContain("Fauré");
  expect(fileText(Uint8Array.of(0xff, 0xfe, 0x41, 0x00))).toBe("A");
});
