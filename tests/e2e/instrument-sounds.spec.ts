import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

/** Every sound file the page and its tools ask the sandbox for, as paths under the sound library. */
function soundRequests(page: Page) {
  const paths: string[] = [];
  page.on("request", (request) => {
    const match = /\/sounds\/ms-basic\/(.+\.mp3)/.exec(request.url());
    if (match) paths.push(match[1]!);
  });
  return paths;
}

test("Settings › Instrument sounds: hear a set, choose it, and tools play it (only it downloads)", async ({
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

test("Settings › Instrument sounds: the electric piano offers the Rhodes and the Wurlitzer, MS Basic by default", async ({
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
