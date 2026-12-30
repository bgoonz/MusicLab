import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

// The practice controls Bryan approved from the Aria plan (docs/plans/aria-sheet-music.md, sections 1 and 2):
// the Hear row's cue (A01), a two-bar count-in (A02), where the speed ramp stops (A03), the tempo playing (A06),
// starting from a bar touched on the music (A07), Play once (A08), looking ahead (A09), swung sixteenths (A12).

// Real playing time, in seconds: room for a busy computer.
test.describe.configure({ timeout: 90_000 });

type Tool = ReturnType<typeof toolFrame>;
type Move = { bar: number; pass: number; rate: number; bpm: number };

const quartet = fileURLToPath(
  new URL(
    "../../../../apps/sandbox/public/scores/musicxml/mozart-eine-kleine-nachtmusik-quartet.musicxml",
    import.meta.url,
  ),
);

/** One part in quarter notes: `beats`/4, a bar an entry ("C4 D4 E4 F4", or rests), with a direction before it. */
function score(
  bars: { notes?: string; before?: string; rests?: number }[],
  { beats = 4, type = "quarter", divisions = 1, name = "Flute" } = {},
) {
  const body = bars
    .map(({ notes, before = "", rests }, i) => {
      const start = i
        ? ""
        : `<attributes><divisions>${divisions}</divisions><key><fifths>0</fifths></key><time><beats>${beats}</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>`;
      const joined = rests
        ? `<attributes><measure-style><multiple-rest>${rests}</multiple-rest></measure-style></attributes>`
        : "";
      const music = notes
        ? notes
            .split(" ")
            .map(
              (note) =>
                `<note><pitch><step>${note[0]}</step><octave>${note[1]}</octave></pitch><duration>1</duration><voice>1</voice><type>${type}</type></note>`,
            )
            .join("")
        : `<note><rest measure="yes"/><duration>${beats * divisions}</duration><voice>1</voice></note>`;
      return `<measure number="${i + 1}">${start}${joined}${before}${music}</measure>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>${name}</part-name></score-part></part-list><part id="P1">${body}</part></score-partwise>`;
}
const at = (bpm: number) =>
  `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>`;
/** Two bars at 120, two at 60, three bars of rest drawn as one, and a last bar. */
const eightBars = score([
  { notes: "C4 D4 E4 F4", before: at(120) },
  { notes: "G4 A4 B4 C5" },
  { notes: "C5 B4 A4 G4", before: at(60) },
  { notes: "F4 E4 D4 C4" },
  { rests: 3 },
  {},
  {},
  { notes: "C4 E4 G4 C5" },
]);

const realm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

/** Open the tool on a file, recording what it plays and where the cursor goes. */
async function open(page: Page, file: string | { name: string; xml: string }) {
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running", { timeout: 40_000 });
  const frame = toolFrame(page);
  await expect(frame.locator("#open")).toBeVisible({ timeout: 20_000 });
  await listen(page);
  await frame.locator("#file").setInputFiles(
    typeof file === "string"
      ? file
      : {
          name: `${file.name}.musicxml`,
          mimeType: "",
          buffer: Buffer.from(file.xml),
        },
  );
  await expect(frame.locator("#sheet svg").first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(frame.locator("#scores .lab-shelf-item")).toHaveCount(1);
  return frame;
}
async function listen(page: Page) {
  await realm(page).evaluate(() => {
    const log = {
      moves: [] as unknown[],
      notes: [] as { midi: number; time: number; seconds: number }[],
      clicks: [] as number[],
      accents: [] as boolean[],
    };
    Object.assign(window, { log });
    document
      .getElementById("sheet")!
      .addEventListener("move", (event) =>
        log.moves.push((event as CustomEvent).detail),
      );
    const { note, click } = window.lab.sound;
    window.lab.sound.note = (midi, seconds, time, options) => {
      log.notes.push({
        midi: Number(midi),
        time: Number(time),
        seconds: Number(seconds),
      });
      return note(midi, seconds, time, options);
    };
    window.lab.sound.click = (time, options) => {
      log.clicks.push(Number(time));
      log.accents.push(!!options?.accent);
      return click(time, options);
    };
  });
}
const log = <T>(page: Page, what: "moves" | "notes" | "clicks" | "accents") =>
  realm(page).evaluate<T[]>(`window.log.${what}`);
const clear = (page: Page) =>
  realm(page).evaluate(
    "window.log.moves.length = window.log.notes.length = window.log.clicks.length = 0",
  );
/** The speeds of the passes played, in order. */
const speeds = async (page: Page) => {
  const passes = new Map<number, number>();
  for (const { pass, rate } of await log<Move>(page, "moves"))
    passes.set(pass, rate);
  return [...passes.values()];
};
/** Tap the `n`th bar drawn (from 0; a joined rest is one) in its middle, as the musician would. */
const tapDrawn = (frame: Tool, n: number) =>
  frame.locator("lab-sheet").evaluate((el, n) => {
    const box = el
      .querySelectorAll<SVGGElement>(".vf-measure")
      [n]!.getBoundingClientRect();
    el.querySelector("svg")!.dispatchEvent(
      new MouseEvent("click", {
        bubbles: true,
        clientX: box.left + box.width / 2,
        clientY: box.top + box.height / 2,
      }),
    );
  }, n);
const settings = (frame: Tool) =>
  frame.locator("#advanced summary").press("Enter");
const play = (frame: Tool) => frame.locator("#play button");
const toolHeight = (page: Page) =>
  page
    .locator('iframe[data-testid="tool-iframe"]')
    .evaluate((iframe) => iframe.getBoundingClientRect().height);

/** The tool's height once it has stopped changing: the line that says it is drawing goes as a score opens. */
async function settledHeight(page: Page) {
  let last = -1;
  await expect
    .poll(
      async () => {
        const before = last;
        last = await toolHeight(page);
        return last === before;
      },
      { intervals: [500] },
    )
    .toBe(true);
  return last;
}

test.describe("more instruments than fit (A01)", () => {
  test.use({ viewport: { width: 360, height: 659 }, hasTouch: true });
  test("an arrow shows at the end of the Hear row only while there are more, and taps go through it", async ({
    page,
  }) => {
    const frame = await open(page, quartet);
    const row = frame.locator("#parts");
    const boxes = frame.locator("#hear input");
    await expect(boxes).toHaveCount(4);
    await expect(row).toHaveClass(/more/);
    // A tap where the arrow is reaches the switch under it.
    const under = await row.evaluate((el) => {
      el.scrollIntoView({ block: "center" });
      const { right, top, height } = el.getBoundingClientRect();
      return !!document
        .elementFromPoint(right - 12, top + height / 2)
        ?.closest("label");
    });
    expect(under).toBe(true);
    // To the last switch with the keyboard: it is clear of the fade, which goes at the end.
    await boxes.nth(2).focus();
    await expect
      .poll(async () => {
        const label = (await frame
          .locator("#hear label")
          .nth(2)
          .boundingBox())!;
        const box = (await boxes.nth(2).boundingBox())!;
        const edge = (await row.boundingBox())!;
        return label.width > 0 && box.x + box.width <= edge.x + edge.width - 40;
      })
      .toBe(true);
    await row.evaluate((el) => (el.scrollLeft = el.scrollWidth));
    await expect(row).not.toHaveClass(/more/);
    await row.evaluate((el) => (el.scrollLeft = 0));
    await expect(row).toHaveClass(/more/);
    // On its side everything fits.
    await page.setViewportSize({ width: 900, height: 420 });
    await expect(row).not.toHaveClass(/more/);
    await page.setViewportSize({ width: 360, height: 659 });
    await expect(row).toHaveClass(/more/);
    // Everything on the one phone page.
    await page.goto("/templates/score-player");
    await frame.locator("#scores .lab-shelf-open").press("Enter");
    await expect(frame.locator("#sheet svg").first()).toBeVisible({
      timeout: 20_000,
    });
    await expect.poll(() => toolHeight(page)).toBeLessThanOrEqual(524);
    expect(
      await frame
        .locator("html")
        .evaluate((html) => html.scrollWidth <= innerWidth),
    ).toBe(true);
    await expect(row).toHaveClass(/more/);
    // Two parts fit.
    await frame.getByRole("button", { name: "← Your scores" }).press("Enter");
    await frame.getByRole("button", { name: "Try a sample" }).press("Enter");
    await frame.locator("#sampleList button").first().press("Enter");
    await expect(boxes).toHaveCount(2);
    await expect(row).not.toHaveClass(/more/);
  });
});

test("a two-bar count-in, once, in three at half speed; an old switch still counts (A02)", async ({
  page,
}) => {
  const frame = await open(page, {
    name: "Three",
    xml: score(
      [{ notes: "C4 D4 E4", before: at(180) }, { notes: "F4 E4 D4" }],
      { beats: 3 },
    ),
  });
  await expect(frame.locator("#countIn")).toHaveValue("1");
  await settings(frame);
  await frame.getByLabel("Count-in").selectOption("2");
  await frame.locator("#rate").selectOption("50");
  await frame.getByRole("button", { name: "Loop bars" }).press("Enter");
  await play(frame).press("Enter");
  await expect(frame.locator("#now")).toContainText("pass 2", {
    timeout: 20_000,
  });
  await play(frame).press("Enter");
  const clicks = await log<number>(page, "clicks");
  const notes = await log<{ time: number }>(page, "notes");
  // Six beats at 90 a minute, then the music on the seventh; the second pass isn't counted in.
  expect(clicks).toHaveLength(6);
  expect(clicks[5]! - clicks[0]!).toBeCloseTo((5 * 60) / 90, 2);
  expect(notes[0]!.time - clicks[0]!).toBeCloseTo((6 * 60) / 90, 2);

  // Saved, and the true and false kept before version 12 are one bar and none.
  const reopened = async (countIn?: boolean) => {
    if (countIn !== undefined)
      await realm(page).evaluate(
        `lab.load().then((s) => lab.save({ ...s, settings: { ...s.settings, countIn: ${countIn} } }))`,
      );
    await page.waitForTimeout(600);
    await page.reload();
    await expect(status(page)).toHaveText("running");
    await expect(frame.locator("#open")).toBeVisible({ timeout: 20_000 });
    return frame.locator("#countIn");
  };
  await expect(await reopened()).toHaveValue("2");
  await expect(await reopened(false)).toHaveValue("0");
  await expect(await reopened(true)).toHaveValue("1");
});

test("a little faster each loop stops at the speed chosen, and a faster start keeps its speed (A03)", async ({
  page,
}) => {
  const frame = await open(page, { name: "Tempo", xml: eightBars });
  await settings(frame);
  await expect(frame.locator("#rampTo")).toHaveValue("100");
  await frame.getByLabel("Count-in").selectOption("0");
  await frame.getByRole("button", { name: "Loop bars" }).press("Enter");
  await frame.locator("#to").fill("1");
  await frame.locator("#to").press("Enter");
  await frame.locator("#rate").selectOption("60");
  await frame.getByRole("checkbox", { name: /A little faster/ }).press("Space");
  await frame.getByLabel("Stop getting faster at").selectOption("80");
  await play(frame).press("Enter");
  await expect
    .poll(async () => (await speeds(page)).length, { timeout: 40_000 })
    .toBeGreaterThanOrEqual(7);
  await play(frame).press("Enter");
  expect((await speeds(page)).slice(0, 7)).toEqual([
    0.6, 0.65, 0.7, 0.75, 0.8, 0.8, 0.8,
  ]);
  await frame.locator("#rate").selectOption("200");
  await clear(page);
  await play(frame).press("Enter");
  await expect
    .poll(async () => (await speeds(page)).length, { timeout: 20_000 })
    .toBeGreaterThanOrEqual(3);
  await play(frame).press("Enter");
  expect(new Set(await speeds(page))).toEqual(new Set([2]));

  // Kept with the score; one kept before there was a choice stops at 100%.
  const reopen = async () => {
    await page.waitForTimeout(600);
    await page.reload();
    await expect(status(page)).toHaveText("running");
    await frame.locator("#scores .lab-shelf-open").press("Enter");
    await expect(frame.locator("#sheet svg").first()).toBeVisible({
      timeout: 20_000,
    });
  };
  await reopen();
  await expect(frame.locator("#rampTo")).toHaveValue("80");
  await expect(frame.locator("#ramp")).toBeChecked();
  await frame.getByRole("button", { name: "← Your scores" }).press("Enter");
  await page.waitForTimeout(600);
  await realm(page).evaluate(`(async () => {
    const shelf = lab.memory("scores");
    const [item] = await shelf.list();
    const { rampTo, ...data } = (await shelf.get(item)).data;
    await shelf.update(item, { data });
  })()`);
  await reopen();
  await expect(frame.locator("#rampTo")).toHaveValue("100");
  await expect(frame.locator("#ramp")).toBeChecked();
});

test("the tempo shown is the one playing: 120 then 60 at 75% (A06)", async ({
  page,
}) => {
  const frame = await open(page, { name: "Tempo", xml: eightBars });
  const now = frame.locator("#now");
  await expect(now).toHaveText("Bar 1 of 8 · ♩ = 120");
  await frame.locator("#rate").selectOption("75");
  await expect(now).toHaveText("Bar 1 of 8 · ♩ = 90");
  await frame.locator("#position").fill("2");
  await play(frame).press("Enter");
  await expect(now).toHaveText("Bar 2 of 8 · ♩ = 90", { timeout: 15_000 });
  await expect(now).toHaveText("Bar 3 of 8 · ♩ = 45", { timeout: 15_000 });
  await play(frame).press("Enter");
  // Stopped there, it still says how fast Play starts.
  await expect(now).toHaveText("Bar 3 of 8 · ♩ = 45");
});

test("Pick start bar: the next tap on the music starts there, a joined rest too, and Cancel changes nothing (A07)", async ({
  page,
}) => {
  const frame = await open(page, { name: "Tempo", xml: eightBars });
  const sheet = frame.locator("lab-sheet");
  const pick = frame.locator("#pick");
  const hint = frame.locator("#hint");
  const now = frame.locator("#now");
  const height = await settledHeight(page);
  await pick.press("Enter");
  await expect(pick).toHaveText("Cancel");
  await expect(hint).toHaveText("Tap the bar you want to start from.");
  expect(await toolHeight(page)).toBe(height);
  await tapDrawn(frame, 2);
  await expect(now).toContainText("Bar 3 of 8");
  await expect(hint).toHaveText("Play starts from bar 3.");
  await expect(pick).toHaveText("Pick start bar");
  await expect(frame.locator("#position")).toHaveValue("3");
  await expect(sheet).not.toHaveAttribute("tap", "bars");
  // One tap only: the next is an ordinary one.
  await tapDrawn(frame, 0);
  await expect(now).toContainText("Bar 3 of 8");

  // Three bars of rest drawn as one: from the first of them.
  await pick.press("Enter");
  await tapDrawn(frame, 4);
  await expect(now).toContainText("Bar 5 of 8");

  // Cancel, and Escape.
  for (const cancel of [
    () => pick.press("Enter"),
    () => pick.press("Escape"),
  ]) {
    await pick.press("Enter");
    await expect(sheet).toHaveAttribute("tap", "bars");
    await cancel();
    await expect(sheet).not.toHaveAttribute("tap", "bars");
    await expect(now).toContainText("Bar 5 of 8");
  }

  // While it plays, the music goes there. Then Loop bars has its own taps, from the bar it was at.
  await settings(frame);
  await frame.getByLabel("Count-in").selectOption("0");
  await play(frame).press("Enter");
  await expect(sheet).toHaveAttribute("playing", "");
  await pick.press("Enter");
  await tapDrawn(frame, 1);
  await expect(sheet).toHaveAttribute("data-bar", "2");
  await expect(sheet).toHaveAttribute("playing", "");
  await play(frame).press("Enter");
  await frame.getByRole("button", { name: "Loop bars" }).press("Enter");
  await expect(pick).toBeHidden();
  await expect(frame.locator("#from")).toHaveValue("2");
});

test("Play once plays the chosen bars one time and goes back to the first; Play still loops them (A08)", async ({
  page,
}) => {
  const frame = await open(page, { name: "Tempo", xml: eightBars });
  const sheet = frame.locator("lab-sheet");
  const once = frame.getByRole("button", { name: "Play once" });
  await expect(once).toBeHidden();
  await settings(frame);
  await frame.getByLabel("Count-in").selectOption("0");
  await frame.locator("#rate").selectOption("200");
  const height = await settledHeight(page);
  await frame.getByRole("button", { name: "Loop bars" }).press("Enter");
  await frame.locator("#from").fill("8");
  await frame.locator("#from").press("Enter");
  expect(await toolHeight(page)).toBe(height);
  // The last bar of the piece.
  await clear(page);
  await once.press("Enter");
  await expect(frame.locator("#hint")).toHaveText("Plays bar 8 once.");
  await expect(sheet).toHaveAttribute("playing", "");
  await expect(sheet).not.toHaveAttribute("playing", "", { timeout: 15_000 });
  await expect(play(frame)).toContainText("Play");
  expect(await log(page, "notes")).toHaveLength(4);
  await expect(frame.locator("#now")).toContainText("Bar 8 of 8");
  await expect(frame.locator("#from")).toHaveValue("8");

  // Two bars: back at the first, both still chosen, and Play goes round them.
  await frame.locator("#from").fill("1");
  await frame.locator("#from").press("Enter");
  await frame.locator("#to").fill("2");
  await frame.locator("#to").press("Enter");
  await clear(page);
  await once.press("Enter");
  await expect(sheet).toHaveAttribute("data-bar", "2", { timeout: 10_000 });
  await expect(sheet).not.toHaveAttribute("playing", "", { timeout: 15_000 });
  expect(await log(page, "notes")).toHaveLength(8);
  await expect(frame.locator("#now")).toContainText("Bar 1 of 8");
  await play(frame).press("Enter");
  await expect(frame.locator("#now")).toContainText("pass 2", {
    timeout: 15_000,
  });
  await play(frame).press("Enter");
  // The whole piece again.
  await frame.getByRole("button", { name: "Loop bars" }).press("Enter");
  await expect(once).toBeHidden();
  await expect(frame.locator("#position")).toBeVisible();
});

test.describe("looking ahead (A09)", () => {
  const view = (frame: Tool) => frame.locator(".lab-sheet-view");
  const scrollTop = (frame: Tool) => view(frame).evaluate((el) => el.scrollTop);
  const back = (frame: Tool) =>
    frame.getByRole("button", { name: "Back to playing" });
  /** Whether the notes coloured now show inside the music's box. */
  const litInView = (frame: Tool) =>
    frame.locator("lab-sheet").evaluate((el) => {
      const box = el.querySelector(".lab-sheet-view")!.getBoundingClientRect();
      const lit = getComputedStyle(el).getPropertyValue("--lab-key-lit").trim();
      const head = [...el.querySelectorAll(".vf-notehead")].find(
        (one) => one.getAttribute("fill") === lit,
      );
      const at = head?.getBoundingClientRect();
      return at ? at.top >= box.top && at.bottom <= box.bottom : null;
    });

  test("scrolling while it plays stays put with the notes lighting, until Back to playing", async ({
    page,
  }) => {
    const frame = await open(page, quartet);
    const sheet = frame.locator("lab-sheet");
    await settings(frame);
    await frame.getByLabel("Count-in").selectOption("0");
    // Before it plays, scrolling is only scrolling.
    await view(frame).hover();
    await page.mouse.wheel(0, 300);
    await expect.poll(() => scrollTop(frame)).toBeGreaterThan(200);
    await expect(back(frame)).toBeHidden();
    await play(frame).press("Enter");
    await expect.poll(() => scrollTop(frame)).toBeLessThan(60);
    const height = await settledHeight(page);
    await view(frame).hover();
    await page.mouse.wheel(0, 900);
    await expect(back(frame)).toBeVisible();
    expect(await toolHeight(page)).toBe(height);
    await page.waitForTimeout(400);
    const there = await scrollTop(frame);
    const bar = Number(await sheet.getAttribute("data-bar"));
    // On to another line of music: the notes light where they are, out of sight, and the view stays.
    await expect
      .poll(async () => Number(await sheet.getAttribute("data-bar")), {
        timeout: 25_000,
      })
      .toBeGreaterThan(bar + 3);
    expect(await scrollTop(frame)).toBe(there);
    expect(await litInView(frame)).toBe(false);
    await back(frame).press("Enter");
    await expect(back(frame)).toBeHidden();
    await expect.poll(() => litInView(frame)).toBe(true);
    await expect(sheet).toHaveAttribute("playing", "");

    // Within the same line, after a change of size too, it still comes back to the line playing.
    await frame.locator("#size").selectOption("1.3");
    await view(frame).hover();
    await page.mouse.wheel(0, 900);
    await expect(back(frame)).toBeVisible();
    await back(frame).press("Enter");
    await expect.poll(() => litInView(frame)).toBe(true);
    // Stopping ends it, and leaves the view alone.
    await page.mouse.wheel(0, 600);
    await expect(back(frame)).toBeVisible();
    await play(frame).press("Enter");
    await expect(back(frame)).toBeHidden();
  });

  test("Wait for me: the notes go on lighting while the musician looks ahead", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "requestMIDIAccess", {
        value: async () => ({
          inputs: new Map(),
          outputs: new Map(),
          onstatechange: null,
          addEventListener() {},
          removeEventListener() {},
        }),
      });
    });
    const frame = await open(page, quartet);
    const sheet = frame.locator("lab-sheet");
    await settings(frame);
    await frame.getByRole("checkbox", { name: /Wait for me/ }).press("Space");
    await play(frame).press("Enter");
    await expect(sheet).toHaveAttribute("waiting", "");
    await expect(frame.locator("#now")).not.toContainText("♩");
    await view(frame).hover();
    await page.mouse.wheel(0, 700);
    await expect(back(frame)).toBeVisible();
    await page.waitForTimeout(400);
    const there = await scrollTop(frame);
    const before = await log<Move>(page, "moves");
    const want = await sheet.evaluate(
      (el) => (el as HTMLElement & { expected: number[] }).expected,
    );
    await page.evaluate((midis) => {
      const tool = document.querySelector<HTMLIFrameElement>(
        'iframe[data-testid="tool-iframe"]',
      )!.contentWindow!;
      for (const midi of midis)
        tool.postMessage(
          {
            type: "input",
            event: {
              kind: "midi",
              type: "note-on",
              midi,
              velocity: 0.8,
              channel: 1,
              input: "Test keyboard",
              at: performance.timeOrigin + performance.now(),
            },
          },
          "*",
        );
    }, want);
    await expect
      .poll(async () => (await log<Move>(page, "moves")).length)
      .toBeGreaterThan(before.length);
    expect(await scrollTop(frame)).toBe(there);
    await back(frame).press("Enter");
    await expect.poll(() => litInView(frame)).toBe(true);
    await expect(sheet).toHaveAttribute("waiting", "");
  });

  test.describe("with a finger", () => {
    test.use({ viewport: { width: 393, height: 659 }, hasTouch: true });
    test("a drag looks ahead, a tap doesn't", async ({ page }) => {
      const frame = await open(page, quartet);
      await play(frame).press("Enter");
      await expect(frame.locator("lab-sheet")).toHaveAttribute("playing", "");
      const box = (await view(frame).boundingBox())!;
      const x = box.x + box.width / 2;
      const touch = await page.context().newCDPSession(page);
      const finger = (type: string, y?: number) =>
        touch.send("Input.dispatchTouchEvent", {
          type: type as "touchStart",
          touchPoints: y === undefined ? [] : [{ x, y }],
        });
      // Off the staves, at the foot of the box: nothing to show alone.
      const y = box.y + box.height - 12;
      await finger("touchStart", y);
      await finger("touchMove", y - 3);
      await finger("touchEnd");
      await expect(back(frame)).toBeHidden();
      await finger("touchStart", y);
      for (let up = 10; up <= 150; up += 10) {
        await finger("touchMove", y - up);
        await page.waitForTimeout(16);
      }
      // Still when it lifts: a tap that stops a flick isn't a press.
      await page.waitForTimeout(200);
      await finger("touchEnd");
      await expect(back(frame)).toBeVisible();
      expect((await back(frame).boundingBox())!.height).toBeGreaterThanOrEqual(
        44,
      );
      await expect.poll(() => scrollTop(frame)).toBeGreaterThan(50);
      await back(frame).tap();
      await expect(back(frame)).toBeHidden();
      await expect.poll(() => scrollTop(frame)).toBeLessThan(50);
    });
  });
});

test("a file that can't be drawn leaves nothing of the score before it, and the next one opens", async ({
  page,
}) => {
  const frame = await open(page, { name: "Good", xml: eightBars });
  await frame.locator("#file").setInputFiles({
    name: "Broken.musicxml",
    mimeType: "",
    buffer: Buffer.from("<score-partwise><part"),
  });
  await expect(frame.locator("#problem")).toContainText("couldn't be opened");
  await clear(page);
  // The reader itself: asked to play, it has nothing to play.
  const left = await frame.locator("lab-sheet").evaluate(async (el) => {
    const sheet = el as HTMLElement & {
      info: unknown;
      xml: string;
      playing: boolean;
      play(): Promise<void>;
    };
    await sheet.play();
    return { info: sheet.info, xml: sheet.xml, playing: sheet.playing };
  });
  expect(left).toEqual({ info: null, xml: "", playing: false });
  expect(await log(page, "notes")).toEqual([]);
  await frame.locator("#scores .lab-shelf-open").press("Enter");
  await expect(frame.locator("#sheet svg").first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(frame.locator("#now")).toContainText("of 8");
});

test("a slow file that fails after a newer score has opened leaves the newer one alone", async ({
  page,
}) => {
  const frame = await open(page, { name: "Good", xml: eightBars });
  const after = await frame.locator("lab-sheet").evaluate(async (el, xml) => {
    const sheet = el as HTMLElement & {
      info: { bars: number } | null;
      xml: string;
      load(input: string | Blob): Promise<unknown>;
    };
    let fail = (_: Error) => {};
    const slow = new Blob([""]);
    slow.arrayBuffer = () =>
      new Promise((_, reject) => {
        fail = reject;
      });
    const failed = sheet.load(slow).then(
      () => "opened",
      () => "failed",
    );
    await sheet.load(xml);
    fail(new Error("unreadable"));
    return {
      slow: await failed,
      bars: sheet.info?.bars,
      kept: sheet.xml === xml,
      drawn: !!sheet.querySelector("svg"),
      bad: !!sheet.querySelector(".lab-bad"),
    };
  }, eightBars);
  expect(after).toEqual({
    slow: "failed",
    bars: 8,
    kept: true,
    drawn: true,
    bad: false,
  });
});

test("after a pickup the click falls on the beats, and only a downbeat is accented", async ({
  page,
}) => {
  // One beat, then two bars of three, at 120: a click every half second, seven in all.
  const frame = await open(page, {
    name: "Pickup",
    xml: score(
      [
        { notes: "G4", before: at(120) },
        { notes: "C5 B4 A4" },
        { notes: "G4 F4 E4" },
      ],
      { beats: 3 },
    ),
  });
  await settings(frame);
  await frame.getByLabel("Count-in").selectOption("0");
  await frame.locator("#click").press("Space");
  await play(frame).press("Enter");
  await expect(frame.locator("lab-sheet")).toHaveAttribute("playing", "");
  await expect(frame.locator("lab-sheet")).not.toHaveAttribute("playing", "", {
    timeout: 20_000,
  });
  const clicks = await log<number>(page, "clicks");
  const notes = await log<{ time: number }>(page, "notes");
  expect(clicks).toHaveLength(7);
  clicks.forEach((time, i) => expect(time).toBeCloseTo(notes[i]!.time, 2));
  expect(await log<boolean>(page, "accents")).toEqual([
    false,
    true,
    false,
    false,
    true,
    false,
    false,
  ]);
});

test("sixteenths under a swing direction play long and short; the bar lasts as long (A12)", async ({
  page,
}) => {
  const swing = `<direction><direction-type><words>Swung 16ths</words></direction-type><sound><swing><first>2</first><second>1</second><swing-type>16th</swing-type></swing></sound></direction>`;
  const bar = Array(16).fill("C4").join(" ");
  const starts = async (direction: string) => {
    const frame = await open(page, {
      name: direction ? "Swung" : "Straight",
      xml: score(
        [{ notes: bar, before: at(120) + direction }, { notes: bar }],
        {
          type: "16th",
          divisions: 4,
        },
      ),
    });
    await settings(frame);
    await frame.getByLabel("Count-in").selectOption("0");
    await play(frame).press("Enter");
    await expect
      .poll(async () => (await log(page, "notes")).length, { timeout: 20_000 })
      .toBe(32);
    const notes = await log<{ time: number }>(page, "notes");
    await realm(page).evaluate(
      `lab.memory("scores").list().then((all) => Promise.all(all.map((one) => lab.memory("scores").remove(one))))`,
    );
    return notes.map(({ time }) => time - notes[0]!.time);
  };
  const swung = await starts(swing);
  const straight = await starts("");
  expect(swung).toHaveLength(32);
  expect(straight[1]).toBeCloseTo(0.125, 3);
  expect(swung[1]).toBeCloseTo(1 / 6, 3);
  expect(swung[2]).toBeCloseTo(0.25, 3);
  expect(swung[16]).toBeCloseTo(2, 3);
  expect(swung[16]).toBeCloseTo(straight[16]!, 3);
});
