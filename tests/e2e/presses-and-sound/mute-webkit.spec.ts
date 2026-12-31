import { expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";

// Bryan heard WebKit's test runs through the Mac at night (29 December): the mute has to reach every page.
// Nothing here is played before the mute is seen in place, so a fault in it is a failure, not a noise.
test.use({ browserName: "webkit", launchOptions: {} });

const frames = (page: Page) =>
  Promise.all(
    page.frames().map((frame) =>
      frame.evaluate(() => ({
        sound: Boolean(
          (AudioNode.prototype as unknown as { __muted?: boolean }).__muted,
        ),
        media: Boolean(
          (HTMLMediaElement.prototype as unknown as { __muted?: boolean })
            .__muted,
        ),
      })),
    ),
  );
const MUTED = { sound: true, media: true };

test("a tool's sound in WebKit goes through the silent gain", async ({
  page,
}) => {
  await page.goto("/templates/standard-metronome");
  const view = toolFrame(page);
  const play = view.getByRole("button", { name: "Play" });
  await expect(play).toBeVisible();
  const each = await frames(page);
  expect(each.length).toBeGreaterThan(1);
  expect(each).toEqual(each.map(() => MUTED));

  await play.click();
  await expect(view.getByRole("button", { name: "Stop" })).toBeVisible();
  const tool = page.frames().find((frame) => frame.url().includes("/run"))!;
  const gains = () =>
    tool.evaluate(() =>
      (window as unknown as { __silenced: GainNode[] }).__silenced.map(
        (gain) => ({
          gain: gain.gain.value,
          own:
            (gain.context as unknown as { __silence: GainNode }).__silence ===
            gain,
        }),
      ),
    );
  await expect.poll(async () => (await gains()).length).toBeGreaterThan(0);
  for (const each of await gains())
    expect(each).toEqual({ gain: 0, own: true });
  await view.getByRole("button", { name: "Stop" }).click();
});

test("a page and a context a test opens itself are muted too", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const pages = [await context.newPage(), await browser.newPage()];
  for (const page of pages) {
    await page.setContent("<p>Quiet</p>");
    expect(await frames(page)).toEqual([MUTED]);
    await page.close();
  }
  await context.close();
});

test("the mute leaves a page's own readings and an offline render alone", async ({
  page,
}) => {
  await page.setContent("<p>Quiet</p>");
  expect(await frames(page)).toEqual([MUTED]);
  const read = await page.evaluate(async () => {
    const audio = new Audio();
    audio.volume = 0.5;
    const offline = new OfflineAudioContext(1, 64, 44_100);
    const one = offline.createConstantSource();
    one.connect(offline.destination);
    one.start();
    const rendered = (await offline.startRendering()).getChannelData(0)[32];
    const context = new AudioContext();
    const gain = context.createGain();
    gain.connect(context.destination);
    gain.disconnect(context.destination);
    await context.close();
    return { volume: audio.volume, rendered };
  });
  expect(read).toEqual({ volume: 0.5, rendered: 1 });
});
