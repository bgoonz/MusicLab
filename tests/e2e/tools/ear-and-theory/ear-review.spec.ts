import { expect, test, type Page } from "@playwright/test";
import { status, toolFrame } from "../../helpers";

// I-4 (Bryan, 16 December 2026): Ear Trainer's review items said only "Major", which is a chord and a
// scale ("Phrygian" is a scale and a progression), so a miss in one mode came back in another. Chords,
// scales and progressions now report "Major chord", "Major scale", "… progression", and read the bare
// names of before too, for a while.

/** Hands the tool `review` as a routine would (the init message's review items), in every frame. */
async function reviewing(page: Page, review: string[]) {
  await page.addInitScript((items) => {
    const read = Object.getOwnPropertyDescriptor(
      MessageEvent.prototype,
      "data",
    )!.get!;
    Object.defineProperty(MessageEvent.prototype, "data", {
      configurable: true,
      get() {
        const data = read.call(this) as { type?: string; review?: string[] };
        if (data && typeof data === "object" && data.type === "init")
          data.review = items;
        return data;
      },
    });
  }, review);
}

/** Every result the tool reports, as the host page receives it. */
async function collectResults(page: Page) {
  await page.addInitScript(() => {
    const results: unknown[] = [];
    (window as unknown as { results: unknown[] }).results = results;
    window.addEventListener("message", ({ data }) => {
      if (data?.type === "result") results.push(data.result);
    });
  });
}
const lastResult = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { results: Record<string, unknown>[] }).results.at(
        -1,
      ) ?? null,
  );

const sandbox = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;
const modeButton = (page: Page, mode: string) =>
  toolFrame(page).locator(`[data-switch="${mode}"]`);
async function choose(page: Page, mode: string) {
  await modeButton(page, mode).press("Enter");
  await expect(modeButton(page, mode)).toHaveAttribute("aria-pressed", "true");
}

/** Starts a question in the current mode and gives back the right answer's name. */
async function question(page: Page, what: "quality" | "scale") {
  await toolFrame(page).locator("#start button").press("Enter");
  await expect
    .poll(() => sandbox(page).evaluate(`current?.${what}?.name ?? null`))
    .not.toBeNull();
  return (await sandbox(page).evaluate(`current.${what}.name`)) as string;
}

test("chords and scales report their kind, and read review items in either form (I-4)", async ({
  page,
}) => {
  await reviewing(page, ["Dominant 7th chord", "Augmented"]);
  await collectResults(page);
  await page.goto("/templates/interval-ear/edit");
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  const frame = toolFrame(page);
  await choose(page, "chords");
  // Both come back: the new "… chord" and a bare name saved before.
  const type = (name: string) =>
    frame.locator("#types label").filter({ hasText: new RegExp(`^${name}$`) });
  await expect(type("Dominant 7th").locator("input")).toBeChecked();
  await expect(type("Augmented").locator("input")).toBeChecked();
  await expect(type("Diminished").locator("input")).not.toBeChecked();

  // Right: reported as "… chord", for the review box to move up.
  let name = await question(page, "quality");
  await frame
    .locator("#choices button")
    .filter({ hasText: new RegExp(`^${name}$`) })
    .click();
  await expect
    .poll(() => lastResult(page))
    .toMatchObject({ correctItems: expect.arrayContaining([`${name} chord`]) });

  // Wrong, in Scales: reported as "… scale".
  await choose(page, "scales");
  name = await question(page, "scale");
  await frame
    .locator("#choices button")
    .filter({ hasNotText: new RegExp(`^${name}$`) })
    .first()
    .click();
  await expect
    .poll(() => lastResult(page))
    .toMatchObject({ missed: [`${name} scale`] });
});
