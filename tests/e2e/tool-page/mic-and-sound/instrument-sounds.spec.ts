import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../../helpers";

/** Every sound file the page and its tools ask the sandbox for, as paths under the sound library. */
function soundRequests(page: Page) {
  const paths: string[] = [];
  page.on("request", (request) => {
    const match = /\/sounds\/ms-basic\/(.+\.mp3)/.exec(request.url());
    if (match) paths.push(match[1]!);
  });
  return paths;
}

test("Settings, Instrument sounds: hear a set, choose it, and tools play it (only it downloads)", async ({
  page,
}) => {
  const asked = soundRequests(page);
  await page.goto("/settings");
  const list = page.getByTestId("instrument-sounds");
  await list.locator("summary").click();
  const violin = list.getByTestId("sound-violin");
  await expect(violin.locator("select")).toHaveValue("vsco");
  // The guitar plays its recorded soft takes unless the musician picks another.
  await expect(
    list.getByTestId("sound-electric-guitar").locator("select"),
  ).toHaveValue("recorded-soft");
  // Nothing is downloaded until a sound is asked for.
  expect(asked).toEqual([]);

  await violin.locator("select").selectOption("ms-basic");
  await violin.getByRole("button", { name: /Violin/ }).click();
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  expect(asked.every((path) => path.startsWith("sets/violin/ms-basic/"))).toBe(
    true,
  );

  // The choice is kept, and a tool plays the chosen set.
  await page.waitForTimeout(300);
  asked.length = 0;
  await runTool(
    page,
    toolFile(
      "violin",
      `
    <output id="result">loading</output>
    <script>
      lab.sound.load("violin").then((ok) => {
        document.getElementById("result").textContent = "loaded";
      });
    </script>`,
    ),
  );
  await expect(toolFrame(page).locator("#result")).toHaveText("loaded", {
    timeout: 15_000,
  });
  const violinFiles = asked.filter((path) => path.includes("violin/"));
  expect(violinFiles.length).toBeGreaterThan(0);
  expect(
    violinFiles.every((path) => path.startsWith("sets/violin/ms-basic/")),
  ).toBe(true);

  // Back to the default: the Settings list shows it.
  await page.goto("/settings");
  await page.getByTestId("instrument-sounds").locator("summary").click();
  const select = page
    .getByTestId("instrument-sounds")
    .getByTestId("sound-violin")
    .locator("select");
  await expect(select).toHaveValue("ms-basic");
  await select.selectOption("vsco");
  await expect(select).toHaveValue("vsco");
});

test("Settings, Instrument sounds: the electric piano offers the Rhodes and the Wurlitzer, MS Basic by default", async ({
  page,
}) => {
  const asked = soundRequests(page);
  await page.goto("/settings");
  const list = page.getByTestId("instrument-sounds");
  await list.locator("summary").click();
  const keys = list.getByTestId("sound-electric-piano").locator("select");
  await expect(keys).toHaveValue("ms-basic");
  await expect(keys.locator("option")).toHaveText([
    "MuseScore Basic (default)",
    "Rhodes (1977 Mark I, jRhodes3d)",
    "Wurlitzer (EP200, Greg Sullivan)",
  ]);
  // The organ, saxes, vibraphone, marimba and banjo are listed now too.
  for (const id of ["organ", "alto-sax", "vibraphone", "marimba", "banjo"])
    await expect(list.getByTestId(`sound-${id}`), id).toBeVisible();
  // Listing them downloads none of their sounds.
  expect(asked).toEqual([]);
});

test("the first key plays the real piano from its own sample, without waiting for the other files", async ({
  page,
}) => {
  // Only the first piano file gets through; the others wait until let in, as on a slow connection.
  const asked: string[] = [];
  let letIn = () => {};
  const open = new Promise<void>((done) => (letIn = done));
  await page.route(/\/sounds\/.*piano.*\.mp3/, async (route) => {
    asked.push(route.request().url());
    if (asked.length > 1) await open;
    await route.continue().catch(() => {});
  });
  await page.goto("/templates/keyboard-shapes");
  const key = toolFrame(page).locator("lab-keyboard .lab-key").first();
  await expect(key).toBeVisible();
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const loaded = () => sandbox.evaluate(`lab.sound.isLoaded("piano")`);
  expect(await loaded()).toBe(false);
  await key.click();
  await expect.poll(loaded).toBe(true);
  // The rest still comes, once it can.
  const before = asked.length;
  letIn();
  await expect.poll(() => asked.length).toBeGreaterThan(before);
});

for (const always of [false, true])
  test(`a piano file near the first key ${always ? "keeps failing" : "fails once"}: the key still plays, the rest loads, and the file is asked for twice`, async ({
    page,
  }) => {
    const asked = new Map<string, number>();
    let failing = "";
    await page.route(/\/sounds\/.*piano.*\.mp3/, async (route) => {
      const url = route.request().url();
      const times = (asked.get(url) ?? 0) + 1;
      asked.set(url, times);
      // The second file asked for is one of the octave around the key.
      if (asked.size === 2 && !failing) failing = url;
      if (url === failing && (always || times === 1))
        await route.fulfill({ status: 503, body: "" });
      else await route.continue().catch(() => {});
    });
    await page.goto("/templates/keyboard-shapes");
    const key = toolFrame(page).locator("lab-keyboard .lab-key").first();
    await expect(key).toBeVisible();
    const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
    await key.click();
    await expect
      .poll(() => sandbox.evaluate(`lab.sound.isLoaded("piano")`))
      .toBe(true);
    // The whole piano: more files than the octave has, then nothing more.
    await expect.poll(() => asked.size).toBeGreaterThan(20);
    await page.waitForTimeout(2_500);
    expect(asked.get(failing)).toBe(2);
    expect([...asked.values()].filter((times) => times > 1)).toHaveLength(1);
  });
