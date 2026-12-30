import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { runTool, status, toolFile, toolFrame } from "../../helpers";

// Bryan, 10 December: the Looper records its own click, and earlier layers come back through the
// speaker into overdubs. The click now counts in and then stops while the microphone records (a
// setting keeps it on), and the app's loop strip suggests headphones when the sound comes out of
// the speaker, without moving anything in the tool.

const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

/** Count the template's clicks by the looper's status when each was scheduled. */
async function countClicks(page: Page) {
  await toolRealm(page).evaluate(() => {
    const w = window as unknown as { __clicks: string[] };
    w.__clicks = [];
    const sound = window.lab.sound as unknown as {
      click: (...args: unknown[]) => unknown;
    };
    const original = sound.click.bind(sound);
    sound.click = (...args: unknown[]) => {
      w.__clicks.push(window.lab.looper.state.status);
      return original(...args);
    };
  });
}
const clicks = (page: Page) =>
  toolRealm(page).evaluate(
    () => (window as unknown as { __clicks: string[] }).__clicks,
  );

async function recordOneBar(page: Page, headphones: boolean) {
  await page.setViewportSize({ width: 1280, height: 2000 });
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await frame.locator('input[name="length"][value="1"]').check({ force: true });
  await frame.locator("#bpm").fill("180");
  await frame.locator("#bpm").press("Tab");
  if (headphones) {
    await frame.locator("#more-options summary").click();
    // Opening Advanced makes the tool's frame taller. For a moment Chromium still sends a click in
    // the new part to the app's <iframe> element, not into the tool (it runs in another process),
    // so the tick can miss under load: tick until it holds.
    await expect(async () => {
      await frame.locator("#headphones").check({ timeout: 2_000 });
    }).toPass({ timeout: 10_000 });
  }
  await countClicks(page);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  await frame.locator("#play").click();
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 10_000,
  });
  // A few beats of the loop playing.
  await page.waitForTimeout(1_200);
  return clicks(page);
}

test("the click counts in, stops while the first layer records, and comes back when the loop plays", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const heard = await recordOneBar(page, false);
  // The count-in clicks (the looper is waiting for its start then), none while it records.
  const firstPlaying = heard.indexOf("playing");
  // Exactly a bar of them: lab.clock clicks its own count-in, and the tool no longer adds a second
  // click on each of those beats (the first may come before the app has answered: "empty").
  expect(
    heard.slice(0, firstPlaying).filter((s) => s === "waiting" || s === "empty")
      .length,
  ).toBe(4);
  expect(heard.filter((s) => s === "recording")).toEqual([]);
  expect(heard.filter((s) => s === "playing").length).toBeGreaterThan(0);
});

test("I'm wearing headphones, in settings, keeps the click on throughout", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const heard = await recordOneBar(page, true);
  expect(heard.filter((s) => s === "recording").length).toBeGreaterThan(0);
});

const PROBE = toolFile(
  "looper-tip",
  `
  <button id="record">Record</button>
  <pre id="out"></pre>
  <script>
    document.getElementById("record").onclick = () => lab.looper.record({ bars: 1, bpm: 240 }).then((r) => { document.getElementById("out").textContent = "started " + r.id; });
  </script>`,
  { permissions: ["record"] },
);

async function outputIs(page: Page, label: string) {
  await page.addInitScript((name) => {
    if (window.top !== window) return;
    const devices = navigator.mediaDevices;
    const real = devices.enumerateDevices.bind(devices);
    devices.enumerateDevices = async () => [
      ...(await real()).filter((d) => d.kind !== "audiooutput"),
      {
        kind: "audiooutput",
        deviceId: "default",
        groupId: "",
        label: name,
        toJSON() {
          return this;
        },
      } as MediaDeviceInfo,
    ];
  }, label);
}

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("on the speaker, the loop strip suggests headphones once there's a layer, and the tool doesn't move", async ({
    page,
  }) => {
    await outputIs(page, "Default - MacBook Pro Speakers (Built-in)");
    await runTool(page, PROBE);
    const iframe = page.getByTestId("tool-iframe");
    await toolFrame(page).getByRole("button", { name: "Record" }).click();
    const stopLoop = page
      .getByTestId("looper-panel")
      .getByRole("button", { name: "Stop loop" });
    await expect(page.getByTestId("looper-panel")).toContainText("1 layer", {
      timeout: 10_000,
    });
    const tip = page.getByTestId("looper-headphones-tip");
    await expect(tip).toContainText("Use headphones for clean overdubs");
    const withTip = [await iframe.boundingBox(), await stopLoop.boundingBox()];
    await tip.getByRole("button", { name: "Got it" }).click();
    await expect(tip).toHaveCount(0);
    // The tip sits at the end of the strip: the tool and the strip's buttons are where they were.
    expect([await iframe.boundingBox(), await stopLoop.boundingBox()]).toEqual(
      withTip,
    );
    expect(
      await page.evaluate(() =>
        localStorage.getItem("practice-lab:looper-headphones-tip"),
      ),
    ).toBe("dismissed");
  });

  test("with headphones, no tip", async ({ page }) => {
    await outputIs(page, "Bryan's AirPods Pro");
    await runTool(page, PROBE);
    await toolFrame(page).getByRole("button", { name: "Record" }).click();
    await expect(page.getByTestId("looper-panel")).toContainText("1 layer", {
      timeout: 10_000,
    });
    await page.waitForTimeout(500);
    await expect(page.getByTestId("looper-headphones-tip")).toHaveCount(0);
  });
});
