import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

// The Score Player template (Bryan, 19 December 2026): the first screen is Open a score, Try a sample and
// Your scores; an open score has Play, the speed and the bar right under the music. <lab-sheet> draws the
// MusicXML with OpenSheetMusicDisplay (loaded on demand from the sandbox) and plays it.

const fixture = (name: string) =>
  fileURLToPath(
    new URL(
      `../../../../apps/web/src/excerpts/fixtures/${name}`,
      import.meta.url,
    ),
  );
const library = (name: string) =>
  fileURLToPath(
    new URL(
      `../../../../apps/sandbox/public/scores/musicxml/${name}`,
      import.meta.url,
    ),
  );

async function start(page: Page, path = "/templates/score-player/edit") {
  await page.goto(path);
  if (path.endsWith("edit")) await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#open")).toBeVisible({ timeout: 20_000 });
  return frame;
}
const settingsParam = (values: Record<string, unknown>) =>
  Buffer.from(JSON.stringify(values))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
type Tool = ReturnType<typeof toolFrame>;
async function openFile(frame: Tool, file: string, title: string) {
  await frame.locator("#file").setInputFiles(file);
  await expect(frame.locator("#title")).toHaveText(title, { timeout: 20_000 });
  await expect(frame.locator("#sheet svg").first()).toBeVisible({
    timeout: 20_000,
  });
  // Kept: its name is on the shelf.
  await expect(
    frame.locator("#scores .lab-shelf-name", { hasText: title }),
  ).toHaveCount(1);
}
const realm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;
const back = (frame: Tool) =>
  frame.getByRole("button", { name: "← Your scores" }).press("Enter");

test("the first screen opens a score, tries a sample, and lists only the musician's own scores", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 659 });
  const frame = await start(page, "/templates/score-player");
  await expect(frame.locator("#scores")).toContainText("No scores yet");
  await expect(frame.locator("#home select")).toHaveCount(0);

  // The samples are a list with who wrote each, narrowed by kind.
  await frame.getByRole("button", { name: "Try a sample" }).press("Enter");
  const samples = frame.locator("#sampleList button");
  await expect(samples).toHaveCount(23);
  await expect(samples.first()).toContainText("Ode to Joy");
  await expect(samples.first()).toContainText("Ludwig van Beethoven");
  await frame
    .getByRole("button", { name: "Piano", exact: true })
    .press("Enter");
  await expect(samples).toHaveCount(4);

  // One opened isn't the musician's own score, unless they keep it.
  await samples.filter({ hasText: "Minuet in A minor" }).press("Enter");
  await expect(frame.locator("#sheet svg").first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(frame.locator("#creditText")).toContainText("Public domain");
  await back(frame);
  await expect(frame.locator("#scores")).toContainText("No scores yet");

  await frame.getByRole("button", { name: "Try a sample" }).press("Enter");
  await samples.first().press("Enter");
  await expect(frame.locator("#title")).toHaveText("Ode to Joy");
  await frame
    .getByRole("button", { name: "Keep in your scores" })
    .press("Enter");
  await expect(frame.locator("#keep")).toBeHidden();
  await back(frame);
  await expect(frame.locator("#scores .lab-shelf-item")).toHaveCount(1);
  await expect(frame.locator("#scores .lab-shelf-name")).toHaveText(
    "Ode to Joy",
  );
});

/** True when the element sits inside an 800 px high window, without scrolling. */
async function aboveTheFold(target: Locator) {
  await expect(target).toBeVisible();
  // boundingBox() is relative to the main page, also for elements in frames.
  const box = await target.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(800);
}

// From the friction pass on the media templates (6 December 2026): one obvious first action, and nothing
// that can't do anything yet.
test("Score Player: a sample plays without a file of your own, with Play on the first screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const samples = frame.getByRole("button", { name: "Try a sample" });
  await aboveTheFold(frame.getByRole("button", { name: "Open a score" }));
  await aboveTheFold(samples);

  await samples.press("Enter");
  await frame.locator("#sampleList button").first().press("Enter");
  const sheet = frame.locator("lab-sheet");
  await expect(sheet.locator("svg").first()).toBeVisible({ timeout: 20_000 });
  await expect(frame.locator("#title")).toHaveText("Ode to Joy");
  // Two staves: the line under the score says what a press does.
  await expect(frame.locator("#hint")).toHaveText(
    "Press a bar to go there, or a clef to see its stave alone.",
  );
  // Two parts, so either can be silenced.
  await expect(frame.locator("#hear input")).toHaveCount(2);

  const play = frame.locator("#play button");
  await aboveTheFold(play);
  await play.press("Enter");
  await expect(sheet).toHaveAttribute("playing", "");
  await play.press("Enter");
  await expect(sheet).not.toHaveAttribute("playing", "");
  // The sample isn't kept as the musician's own score.
  expect(
    await realm(page).evaluate(
      "lab.memory('scores').list().then((items) => items.length)",
    ),
  ).toBe(0);
});

test("a routine goes on with the sample that was open last, in its own bars", async ({
  page,
}) => {
  const frame = await start(page, "/templates/score-player");
  await frame.getByRole("button", { name: "Try a sample" }).press("Enter");
  await frame.locator("#sampleList button").first().press("Enter");
  await expect(frame.locator("#title")).toHaveText("Ode to Joy");
  await expect
    .poll(() => realm(page).evaluate("saved.lastSample"))
    .toBe("ode-to-joy");
  await page.goto(
    `/templates/score-player?settings=${settingsParam({ from: 5, to: 8 })}`,
  );
  const again = toolFrame(page);
  await expect(again.locator("#title")).toHaveText("Ode to Joy", {
    timeout: 20_000,
  });
  await expect
    .poll(() => realm(page).evaluate("loop ?? once"))
    .toMatchObject({
      from: 5,
      to: 8,
    });
});

test("a file that isn't MusicXML says what to do instead", async ({ page }) => {
  const frame = await start(page);
  const open = (name: string, text = "not a score") =>
    frame
      .locator("#file")
      .setInputFiles({ name, mimeType: "", buffer: Buffer.from(text) });
  await open("Waltz.mscz");
  await expect(frame.getByRole("alert")).toContainText(
    "In MuseScore, choose File, Export, MusicXML",
    { timeout: 20_000 },
  );
  await expect(frame.locator("#open")).toBeVisible();
  await open("Waltz.pdf");
  await expect(frame.getByRole("alert")).toContainText("picture of the score");
  await open("Waltz.musicxml", "<nothing/>");
  await expect(frame.getByRole("alert")).toContainText(
    '"Waltz.musicxml" couldn\'t be opened',
  );
  await expect(frame.locator("#scores")).toContainText("No scores yet");
});

test("loops the bars tapped, changes speed while it plays, and comes back next time as it was left", async ({
  page,
}) => {
  let frame = await start(page);
  const sheet = frame.locator("lab-sheet");
  await openFile(
    frame,
    library("bach-minuet-a-minor-piano.musicxml"),
    "Minuet in A minor, BWV Anh. 120",
  );

  // Tap bar n as the musician would: on the lower staff, in its middle.
  const tap = (bar: number) =>
    sheet.evaluate((el, bar) => {
      const boxes = [...el.querySelectorAll<SVGGElement>(".vf-measure")]
        .filter(
          (g) => g.id.startsWith(`osmd-m${bar - 1}-`) || g.id === String(bar),
        )
        .map((g) => g.getBoundingClientRect());
      const box = boxes.at(-1)!;
      el.querySelector("svg")!.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          clientX: box.left + box.width / 2,
          clientY: box.top + box.height / 2,
        }),
      );
    }, bar);
  const shaded = sheet.locator(".lab-sheet-marks > div");

  const loop = frame.getByRole("button", { name: "Loop bars" });
  await loop.press("Enter");
  await expect(loop).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#from")).toHaveValue("1");
  await expect(frame.locator("#to")).toHaveValue("4");
  await expect(shaded.first()).toBeVisible();
  await tap(3);
  await expect(frame.locator("#hint")).toHaveText(
    "From bar 3. Now tap the last bar.",
  );
  await tap(2);
  await expect(frame.locator("#from")).toHaveValue("2");
  await expect(frame.locator("#to")).toHaveValue("3");
  await expect(sheet).not.toHaveAttribute("isolated", "");

  // Twice as fast, without the count-in (in Settings).
  await frame.locator("#rate").selectOption("200");
  await frame.locator("#advanced summary").press("Enter");
  await frame.getByLabel("Count-in").selectOption("0");
  const play = frame.locator("#play button");
  await play.press("Enter");
  await expect(play).toContainText("Stop");
  await expect(sheet).toHaveAttribute("data-bar", "2");
  await expect(frame.locator("#now")).toContainText("pass 2", {
    timeout: 15_000,
  });
  // A new speed comes in at the next bar line; it doesn't start again (the pass goes on counting).
  await frame.getByRole("button", { name: "Slower" }).press("Enter");
  await expect(frame.locator("#now")).toContainText("195%", {
    timeout: 10_000,
  });
  await expect(frame.locator("#now")).toContainText(/pass [2-9]/);
  await play.press("Enter");
  await expect(play).toContainText("Play");
  await expect(sheet).not.toHaveAttribute("playing", "");

  // Next time the first screen comes first, and the score has its own speed and loop.
  await page.waitForTimeout(600);
  await page.reload();
  await expect(status(page)).toHaveText("running");
  frame = toolFrame(page);
  await expect(frame.locator("#open")).toBeVisible({ timeout: 20_000 });
  await expect(frame.locator("#reader")).toBeHidden();
  await frame.locator("#scores .lab-shelf-open").press("Enter");
  await expect(frame.locator("#sheet svg").first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(frame.locator("#rate")).toHaveValue("195");
  await expect(frame.locator("#from")).toHaveValue("2");
  await expect(frame.locator("#to")).toHaveValue("3");
  // The whole piece again.
  await frame.getByRole("button", { name: "Loop bars" }).press("Enter");
  await expect(frame.locator("#position")).toBeVisible();
  await expect(frame.locator("#passage")).toBeHidden();
});

test("the bar slider starts from another bar, and each hand can be silenced", async ({
  page,
}) => {
  const frame = await start(page);
  await realm(page).evaluate(() => {
    const sent: number[] = [];
    Object.assign(window, { sent });
    const note = window.lab.sound.note;
    window.lab.sound.note = (midi, seconds, time, options) => {
      sent.push(Number(midi));
      return note(midi, seconds, time, options);
    };
  });
  await openFile(
    frame,
    library("bach-invention-8-piano.musicxml"),
    "Invention No. 8 in F major, BWV 779",
  );
  await expect(frame.locator("#hear label")).toHaveText([
    "Right hand",
    "Left hand",
  ]);
  await frame.getByLabel("Right hand").press("Space");
  await frame.locator("#position").fill("5");
  await expect(frame.locator("#now")).toContainText("Bar 5 of 34");
  await frame.locator("#play button").press("Enter");
  await expect(frame.locator("lab-sheet")).toHaveAttribute("data-bar", "6", {
    timeout: 15_000,
  });
  // The left hand alone: its highest note in bars 5 and 6 is a C, and the right hand stays above it.
  const sent = await realm(page).evaluate<number[]>("window.sent");
  expect(sent.length).toBeGreaterThan(5);
  expect(Math.max(...sent)).toBeLessThanOrEqual(72);
  // Stopped, it goes on from where it was.
  await frame.locator("#play button").press("Enter");
  await expect(frame.locator("#now")).toContainText(/Bar [67] of 34/);
});

/** A key on a MIDI keyboard, posted to the tool frame the way the app forwards it. */
async function key(page: import("@playwright/test").Page, midi: number) {
  await page.evaluate((midi) => {
    const tool = document.querySelector<HTMLIFrameElement>(
      'iframe[data-testid="tool-iframe"]',
    )!.contentWindow!;
    const at = performance.timeOrigin + performance.now();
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
          at,
        },
      },
      "*",
    );
    tool.postMessage(
      {
        type: "input",
        event: {
          kind: "midi",
          type: "note-off",
          midi,
          velocity: 0,
          channel: 1,
          input: "Test keyboard",
          at: at + 10,
        },
      },
      "*",
    );
  }, midi);
}

test("wait mode holds the cursor until each note is played on a MIDI keyboard", async ({
  page,
}) => {
  // A browser with MIDI but no keyboard plugged in; the notes come from key() below.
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
  const frame = await start(page);
  const sheet = frame.locator("lab-sheet");
  await openFile(frame, fixture("melody.mxl"), "Little Tune & Friends");

  // Keys, not clicks: the tool frame resizes as the score draws.
  await frame.locator("#advanced summary").press("Enter");
  await frame.getByRole("checkbox", { name: /Wait for me/ }).press("Space");
  await frame.locator("#play button").press("Enter");
  await expect(sheet).toHaveAttribute("waiting", "");
  const expected = () =>
    sheet.evaluate(
      (el) => (el as HTMLElement & { expected: number[] }).expected,
    );
  const first = await expected();
  expect(first.length).toBeGreaterThan(0);

  // A wrong key doesn't move the cursor.
  await key(page, first[0]! + 1);
  await page.waitForTimeout(100);
  expect(await expected()).toEqual(first);

  // Every right note, to the end.
  for (let i = 0; i < 200; i++) {
    if (!((await sheet.getAttribute("waiting")) === "")) break;
    const want = await expected();
    for (const midi of want) await key(page, midi);
    await expect
      .poll(
        async () =>
          JSON.stringify(await expected()) !== JSON.stringify(want) ||
          (await sheet.getAttribute("waiting")) === null,
      )
      .toBe(true);
  }
  await expect(sheet).not.toHaveAttribute("waiting", "");
  await expect(sheet).not.toHaveAttribute("playing", "");
  await expect(frame.locator("#play button")).toContainText("Play");
});

test.describe("on a phone", () => {
  // The page iPhone Safari shows, as in phone-fit.spec.ts; under the app's bars the tool gets about 524px.
  test.use({ viewport: { width: 393, height: 659 }, hasTouch: true });
  const TOOL_HEIGHT = 524;
  /** The tool's height once it settles. */
  const toolHeight = (page: Page) =>
    page
      .locator('iframe[data-testid="tool-iframe"]')
      .evaluate((iframe) => iframe.getBoundingClientRect().height);

  for (const [file, title] of [
    ["bach-invention-4-piano.musicxml", "Invention No. 4 in D minor, BWV 775"], // a grand staff, 52 bars
    [
      "mozart-eine-kleine-nachtmusik-quartet.musicxml",
      "Eine kleine Nachtmusik, K. 525: Allegro (opening)",
    ],
  ] as const)
    test(`${title}: the music and its controls fit one screen, and Play stays put while it scrolls`, async ({
      page,
    }) => {
      const frame = await start(page, "/templates/score-player");
      await openFile(frame, library(file), title);
      const box = async (selector: string) =>
        (await frame.locator(selector).first().boundingBox())!;
      // Nothing wider than the screen, and the whole tool on one page.
      expect(
        await frame
          .locator("html")
          .evaluate((html) => html.scrollWidth <= innerWidth),
      ).toBe(true);
      await expect
        .poll(() => toolHeight(page))
        .toBeLessThanOrEqual(TOOL_HEIGHT);
      const play = await box("#play button");
      const view = await box(".lab-sheet-view");
      expect(play.height).toBeGreaterThanOrEqual(44);
      // Right under the music.
      expect(play.y - (view.y + view.height)).toBeLessThan(60);

      // Starting near the end scrolls the music in its own box; Play doesn't move.
      await frame.locator("#position").fill("18");
      await expect
        .poll(() =>
          frame.locator(".lab-sheet-view").evaluate((el) => el.scrollTop),
        )
        .toBeGreaterThan(50);
      await frame.locator("#play button").press("Enter");
      await expect(frame.locator("lab-sheet")).toHaveAttribute(
        "data-bar",
        "19",
        {
          timeout: 20_000,
        },
      );
      expect((await box("#play button")).y).toBe(play.y);
      // The notes playing are inside the box.
      await expect
        .poll(() =>
          frame.locator("lab-sheet").evaluate((el) => {
            const view = el
              .querySelector(".lab-sheet-view")!
              .getBoundingClientRect();
            const lit = (
              getComputedStyle(el).getPropertyValue("--lab-key-lit") ?? ""
            ).trim();
            const head = [...el.querySelectorAll(".vf-notehead")].find(
              (one) => one.getAttribute("fill") === lit,
            );
            const at = head?.getBoundingClientRect();
            return !!at && at.top >= view.top && at.bottom <= view.bottom;
          }),
        )
        .toBe(true);
      await frame.locator("#play button").press("Enter");
    });

  test("the first screen, the samples and a sample with its credit each fit one screen", async ({
    page,
  }) => {
    const frame = await start(page, "/templates/score-player");
    const fits = () =>
      expect.poll(() => toolHeight(page)).toBeLessThanOrEqual(TOOL_HEIGHT);
    await fits();
    await frame.getByRole("button", { name: "Try a sample" }).press("Enter");
    await expect(frame.locator("#sampleList button")).toHaveCount(23);
    await fits();
    await frame
      .locator("#sampleList button", { hasText: "Frühlingslied" })
      .press("Enter");
    await expect(frame.locator("#sheet svg").first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(frame.locator("#creditText")).toContainText("CC0");
    await fits();
    await expect(frame.locator("#keep")).toBeVisible();
  });

  test("full screen gives the music the room, with Play still under it", async ({
    page,
  }) => {
    const frame = await start(page);
    await openFile(
      frame,
      library("bach-invention-4-piano.musicxml"),
      "Invention No. 4 in D minor, BWV 775",
    );
    const before = (await frame.locator(".lab-sheet-view").boundingBox())!;
    await page.getByTestId("tool-full-screen").press("Enter");
    await expect(page.getByTestId("full-page-bar")).toBeVisible();
    await expect
      .poll(
        async () =>
          (await frame.locator(".lab-sheet-view").boundingBox())!.height,
      )
      .toBeGreaterThan(before.height + 60);
    const parts = (await frame.locator("#parts").boundingBox())!;
    expect(parts.y + parts.height).toBeLessThanOrEqual(659);
    await page.getByTestId("full-page-exit").press("Enter");
    await expect(page.getByTestId("full-page-bar")).toHaveCount(0);
  });
});

test("every score opened is kept with its own speed, and can be renamed and deleted", async ({
  page,
}) => {
  const frame = await start(page);
  const shelf = frame.locator("#scores");
  const items = shelf.locator(".lab-shelf-item");
  await openFile(frame, fixture("trio.musicxml"), "Trio");
  await expect(frame.locator("#hear label")).toHaveText([
    "Violin",
    "Cello",
    "Right hand",
    "Left hand",
  ]);
  await frame.locator("#rate").selectOption("60");
  await back(frame);
  await openFile(frame, fixture("melody.mxl"), "Little Tune & Friends");
  await expect(frame.locator("#rate")).toHaveValue("100");
  await back(frame);
  await expect(items).toHaveCount(2);
  // Newest first; opening the same file again doesn't keep a second copy.
  await expect(items.first()).toContainText("Little Tune & Friends");
  await openFile(frame, fixture("melody.mxl"), "Little Tune & Friends");
  await back(frame);
  await expect(items).toHaveCount(2);

  await items
    .filter({ hasText: "Trio" })
    .locator(".lab-shelf-open")
    .press("Enter");
  await expect(frame.locator("#title")).toHaveText("Trio");
  await expect(frame.locator("#rate")).toHaveValue("60", { timeout: 20_000 });
  await back(frame);

  // Rename, then delete in one press (rule 9), Undo, and delete again.
  await items
    .filter({ hasText: "Trio" })
    .getByRole("button", { name: /^Rename/ })
    .press("Enter");
  await shelf.locator("input[name=name]").fill("Trio for practice");
  await shelf.locator("input[name=name]").press("Enter");
  const renamed = items.filter({ hasText: "Trio for practice" });
  await expect(renamed).toHaveCount(1);
  const deleteTrio = () =>
    renamed.getByRole("button", { name: /^Delete/ }).press("Enter");
  await deleteTrio();
  await expect(items).toHaveCount(1);
  await shelf
    .getByRole("button", { name: "Undo deleting Trio for practice" })
    .press("Enter");
  await expect(items).toHaveCount(2);
  await expect(renamed).toHaveCount(1);
  await deleteTrio();
  await expect(items).toHaveCount(1);

  // Settings lists what the tool keeps, and can delete it.
  await page.goto("/settings");
  const row = page.getByTestId("tool-memory-row");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Score Player");
  await expect(row).toContainText("1 item");
  await row
    .getByRole("button", { name: "Delete what Score Player keeps" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByTestId("tool-memory-empty")).toBeVisible();
});

test("a score kept by version 2 moves onto Your scores", async ({ page }) => {
  await start(page);
  // What version 2 saved: one score, gzipped and base64-encoded, with its speed.
  await realm(page).evaluate(
    async (xml) => {
      const bytes = new Uint8Array(
        await new Response(
          new Blob([xml]).stream().pipeThrough(new CompressionStream("gzip")),
        ).arrayBuffer(),
      );
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      await window.lab.save({
        name: "trio.musicxml",
        gz: btoa(binary),
        rate: 0.75,
        loop: false,
        ramp: 0,
      });
    },
    readFileSync(fixture("trio.musicxml"), "utf8"),
  );
  await page.reload();
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame
    .locator("#scores .lab-shelf-open", { hasText: "trio.musicxml" })
    .press("Enter");
  await expect(frame.locator("#rate")).toHaveValue("75", { timeout: 20_000 });
  // Asked again if the app is busy: opening has just used its ten requests a second.
  await expect
    .poll(() =>
      realm(page)
        .evaluate<unknown>("lab.load().then((s) => s.gz ?? null)")
        .catch(() => "busy"),
    )
    .toBeNull();
});

test("samples that version 10 kept among Your scores go back to the samples, with their speed", async ({
  page,
}) => {
  await start(page);
  await realm(page).evaluate(
    async (files) => {
      const shelf = window.lab.memory("scores");
      for (const [fileName, xml] of files)
        await shelf.add({
          name: fileName!,
          data: { rate: 0.5, loop: false, ramp: 0, isolate: null },
          file: new Uint8Array(
            await new Response(
              new Blob([xml!])
                .stream()
                .pipeThrough(new CompressionStream("gzip")),
            ).arrayBuffer(),
          ),
          fileName: `${fileName}.gz`,
          fileType: "application/gzip",
        });
      await window.lab.save({ last: null, layout: "pages" });
    },
    [
      ...[
        "soldiers-joy-fiddle.musicxml",
        "bach-minuet-a-minor-piano.musicxml",
      ].map((name) => [
        name,
        // The minuet was changed by the musician: theirs, though it has a sample's file name.
        readFileSync(library(name), "utf8") +
          (name.startsWith("bach") ? "<!-- my fingering -->" : ""),
      ]),
      ["trio.musicxml", readFileSync(fixture("trio.musicxml"), "utf8")],
    ],
  );
  await page.reload();
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#scores .lab-shelf-item")).toHaveCount(2);
  await expect(frame.locator("#scores")).toContainText("trio.musicxml");
  await expect(frame.locator("#scores")).toContainText(
    "bach-minuet-a-minor-piano.musicxml",
  );
  await frame.getByRole("button", { name: "Try a sample" }).press("Enter");
  await frame
    .locator("#sampleList button", { hasText: "Soldier's Joy" })
    .press("Enter");
  await expect(frame.locator("#rate")).toHaveValue("50", { timeout: 20_000 });
});
