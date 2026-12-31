import { describe, expect, it } from "vitest";
import { cutScript, runScript } from "./cut-script";

/** Both tools that listen while they click have the same isClickEcho: the speaker's click is no note of the player's. */
const FILES = ["rhythm-reading.html", "gap-click-ramp.html"];
const cut = (file: string) => cutScript(file, "function isClickEcho(");

/** Four clicks counted in and two more, half a second apart, the first and fifth accented. */
const CLICKS = [0, 1, 2, 3, 4, 5].map((n) => ({
  ...{ n, time: 10 + n / 2, loud: n % 4 ? 0.6 : 1, countingIn: n < 4 },
}));

/** What it says of later sounds, after hearing the count-in come back this late (ms) and this loud. */
function after(file: string, late: number[], loudness = 0.1) {
  const isClickEcho = runScript(`${cut(file)} return isClickEcho;`, {
    ...{ clicks: CLICKS, firstClicks: {}, echo: null },
  });
  late.forEach((ms, n) =>
    expect(
      isClickEcho({
        time: CLICKS[n]!.time + ms / 1000,
        level: loudness * CLICKS[n]!.loud,
      }),
    ).toBe(true),
  );
  /** A sound this late (ms) after the accented fifth click, or the plain sixth. */
  return (ms: number, level: number, click = 4) =>
    isClickEcho({ time: CLICKS[click]!.time + ms / 1000, level });
}

it("is the same in both", () => {
  const [one, other] = FILES.map((file) => cut(file).replace(/\s+/g, " "));
  expect(one).toBe(other);
});

describe.each(FILES)("%s: the click through the speaker", (file) => {
  it("isn't a note, accented or plain", () => {
    const echo = after(file, [21, 20, 22, 21]);
    expect(echo(21, 0.13)).toBe(true);
    expect(echo(21, 0.07, 5)).toBe(true);
  });

  it("leaves louder notes and those at another moment", () => {
    const echo = after(file, [21, 20, 22, 21]);
    expect(echo(21, 0.4)).toBe(false);
    expect(echo(-20, 0.05)).toBe(false);
    expect(echo(60, 0.05)).toBe(false);
    expect(echo(250, 0.05)).toBe(false);
  });

  it("isn't mistaken for someone clapping along with the count-in", () => {
    const claps = after(file, [5, -12, 14, 2]);
    expect(claps(5, 0.1)).toBe(false);
  });

  it("with headphones, nothing is taken for it", () => {
    expect(after(file, [])(21, 0.05)).toBe(false);
  });
});
