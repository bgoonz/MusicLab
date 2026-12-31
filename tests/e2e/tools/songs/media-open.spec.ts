import { expect, test, type Page } from "@playwright/test";
import { mockYouTubePlayer, status, toolFrame } from "../../helpers";

// Song Studio 2, item 5: "Open a song" opens the file chooser at once (lab.media.offer `open`), the
// player's Saved recordings, and recording a video link's sound. Chromium only, muted by the config.

test.skip(
  ({ browserName }) => browserName !== "chromium",
  "The file chooser event and tab capture are checked in Chromium.",
);

/** Loop a Passage in My recording. */
async function openRecording(page: Page) {
  await page.goto("/templates/video-loop-practice/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const mode = frame.locator('[data-switch="recording"]');
  await mode.press("Enter");
  await expect(mode).toHaveAttribute("aria-pressed", "true");
  return frame;
}

/** The tool's own frame, for calling lab.* directly (a press there counts as the musician's). */
const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

/** A second of a quiet tone as a WAV, made in the page. */
const TONE_WAV = `(() => {
  const rate = 8000, n = rate;
  const bytes = new Uint8Array(44 + n * 2);
  const view = new DataView(bytes.buffer);
  const ascii = (at, s) => { for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i); };
  ascii(0, "RIFF"); view.setUint32(4, 36 + n * 2, true); ascii(8, "WAVE"); ascii(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true);
  view.setUint16(34, 16, true); ascii(36, "data"); view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) view.setInt16(44 + i * 2, Math.round(Math.sin(i / 8) * 3000), true);
  return new Blob([bytes], { type: "audio/wav" });
})()`;

test("one press on Open a recording opens the file chooser, and the file plays", async ({
  page,
}) => {
  const frame = await openRecording(page);
  const chooser = page.waitForEvent("filechooser");
  await frame.getByRole("button", { name: "Open a recording" }).press("Enter");
  const files = await chooser;
  await files.setFiles({
    name: "solo.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from(
      await page.evaluate(async (code) => {
        const blob = (0, eval)(code) as Blob;
        return [...new Uint8Array(await blob.arrayBuffer())];
      }, TONE_WAV),
    ),
  });
  const panel = page.getByTestId("media-panel");
  await expect(frame.locator("#file")).toHaveText("solo.wav");
  // Calmer with a file open: its name, Play and the position come first; the notes about the file go.
  await expect(panel.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(panel).not.toContainText("The file stays on this device");
  await expect(panel).not.toContainText("or drop a file here");
  // Open another: the chooser opens again from one press, with a file already open.
  const again = page.waitForEvent("filechooser");
  await frame.locator("#open-again").press("Enter");
  await again;
});

test("cancelling the chooser with nothing open leaves no stray player", async ({
  page,
}) => {
  const frame = await openRecording(page);
  const chooser = page.waitForEvent("filechooser");
  await frame.getByRole("button", { name: "Open a recording" }).press("Enter");
  const files = await chooser;
  // No box behind the chooser either (Bryan, 29 December): the player comes with the file.
  await expect(page.getByTestId("media-panel")).toHaveCount(0);
  await page.waitForTimeout(400);
  // The browser's cancel event, as Chrome fires it when the chooser is closed.
  await files
    .element()
    .evaluate((input) => input.dispatchEvent(new Event("cancel")));
  await expect(page.getByTestId("media-panel")).toHaveCount(0);
});

test("an offer the tool makes by itself while the chooser is open doesn't lose the file", async ({
  page,
}) => {
  const frame = await openRecording(page);
  const chooser = page.waitForEvent("filechooser");
  await frame.getByRole("button", { name: "Open a recording" }).press("Enter");
  const files = await chooser;
  await page.mouse.click(2, 2);
  await toolRealm(page).evaluate(() =>
    (
      window as unknown as {
        lab: { media: { offer(o: object): Promise<void> } };
      }
    ).lab.media.offer({ kind: "any" }),
  );
  await expect(page.getByTestId("media-panel")).toBeVisible();
  await files.setFiles({
    name: "solo.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from(
      await page.evaluate(async (code) => {
        const blob = (0, eval)(code) as Blob;
        return [...new Uint8Array(await blob.arrayBuffer())];
      }, TONE_WAV),
    ),
  });
  await expect(frame.locator("#file")).toHaveText("solo.wav");
});

test("a cancel nobody could have pressed keeps the player, and a file that follows it opens", async ({
  page,
}) => {
  // As automated Firefox does: "cancel" within milliseconds of the click.
  await page.addInitScript(() => {
    const click = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function () {
      click.call(this);
      if (this.type === "file")
        setTimeout(() => this.dispatchEvent(new Event("cancel")), 5);
    };
  });
  const frame = await openRecording(page);
  const chooser = page.waitForEvent("filechooser");
  await frame.getByRole("button", { name: "Open a recording" }).press("Enter");
  const files = await chooser;
  await page.waitForTimeout(400);
  await expect(page.getByTestId("media-panel-open")).toBeVisible();
  await files.setFiles({
    name: "solo.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from(
      await page.evaluate(async (code) => {
        const blob = (0, eval)(code) as Blob;
        return [...new Uint8Array(await blob.arrayBuffer())];
      }, TONE_WAV),
    ),
  });
  await expect(frame.locator("#file")).toHaveText("solo.wav");
});

test("an offer made as the tool loads only shows the player", async ({
  page,
}) => {
  await openRecording(page);
  // Focus leaves the tool (a press on the app itself), so the offer below comes with no press in it.
  await page.mouse.click(2, 2);
  let opened = false;
  page.on("filechooser", () => (opened = true));
  await toolRealm(page).evaluate(() =>
    (
      window as unknown as {
        lab: { media: { offer(o: object): Promise<void> } };
      }
    ).lab.media.offer({ open: "file" }),
  );
  await expect(page.getByTestId("media-panel")).toBeVisible();
  await expect(page.getByTestId("media-panel-open")).toBeVisible();
  await page.waitForTimeout(300);
  expect(opened).toBe(false);
});

test("a saved take appears under Saved recordings and opens in the player", async ({
  page,
}) => {
  const frame = await openRecording(page);
  // A take kept by the Looper, as lab.looper.keep() stores it.
  await page.evaluate(async (code) => {
    const blob = (0, eval)(code) as Blob;
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("practice-lab-tool-takes", 1);
      open.onupgradeneeded = () =>
        open.result
          .createObjectStore("takes", { keyPath: "id" })
          .createIndex("byOwner", "owner");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("takes", "readwrite");
      tx.objectStore("takes").put({
        id: "take-seeded",
        owner: "looper",
        tool: "Bryan's Looper",
        name: "Loop 7",
        note: "",
        createdAt: Date.now(),
        duration: 1,
        startBar: null,
        bpm: 100,
        rate: 1,
        refStart: null,
        offset: 0,
        mime: "audio/wav",
        bytes: blob.size,
        blob,
        peaks: [],
        data: { looper: { layer: null, layers: 1, bars: 2 } },
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, TONE_WAV);
  await frame.getByRole("button", { name: "Saved recordings" }).press("Enter");
  const dialog = page.getByTestId("saved-recordings");
  await expect(
    dialog.getByRole("heading", { name: "Your saved recordings" }),
  ).toBeVisible();
  const row = dialog
    .getByTestId("saved-recording")
    .filter({ hasText: "Loop 7" });
  await expect(row).toContainText("Bryan's Looper, loop");
  await expect(
    dialog.getByRole("button", { name: "Play Loop 7" }),
  ).toBeVisible();
  await row.click();
  await expect(dialog).toHaveCount(0);
  await expect(frame.locator("#file")).toHaveText("Loop 7.wav");
});

test("Record starts at once and shows one recording state; Stop opens the recording", async ({
  page,
}) => {
  const frame = await openRecording(page);
  await frame.getByRole("button", { name: "Record yourself" }).press("Enter");
  const recording = page.getByTestId("media-recording");
  await expect(recording).toBeVisible();
  // The tool hears it too, and shows its own Stop.
  await expect(frame.locator("#recording-now")).toBeVisible();
  await expect(frame.locator("#recording-time")).toContainText("0:0");
  await page.waitForTimeout(1200);
  await frame.locator("#stop-recording").press("Enter");
  await expect(recording).toHaveCount(0);
  await expect(frame.locator("#file")).toContainText("My recording");
});

test("a recording is never thrown away: no Close while it runs, and one left for another page is kept", async ({
  page,
}) => {
  const frame = await openRecording(page);
  await frame.getByRole("button", { name: "Record yourself" }).press("Enter");
  await expect(page.getByTestId("media-recording")).toBeVisible();
  await expect(
    page.getByTestId("media-panel").getByRole("button", { name: "Close" }),
  ).toHaveCount(0);
  await expect(
    frame.locator('#source-switch [data-switch="video"]'),
  ).toBeDisabled();
  await page.waitForTimeout(1200);
  await page.locator('a[href="/templates"]').first().press("Enter");
  await expect(page).toHaveURL(/\/templates$/);
  await expect(page.getByText("It's in Saved recordings.")).toBeVisible();
  const again = await openRecording(page);
  await again.getByRole("button", { name: "Saved recordings" }).press("Enter");
  const row = page.getByTestId("saved-recording");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("My recording");
  // No tool lists it, so it is deleted here, with Undo.
  await page.getByTestId("saved-delete").press("Enter");
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(again.locator("#file")).toContainText("My recording");
});

// A stop the app didn't take must not look like one: the tool goes on showing that it records, and says so.
for (const slug of ["video-loop-practice", "song-studio"])
  test(`a refused Stop leaves ${slug} showing that it's still recording`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { refuseStops: boolean };
      w.refuseStops = true;
      // Before the app's own listener: turned away as the app does it.
      window.addEventListener("message", (event) => {
        const { id, params } = event.data ?? {};
        if (!w.refuseStops || params?.action !== "stop-recording") return;
        event.stopImmediatePropagation();
        (event.source as Window).postMessage(
          { type: "response", id, ok: false, error: "Too many requests." },
          "*",
        );
      });
    });
    // Video Loop Practice opens on its videos: openRecording goes to its My recording side.
    if (slug === "song-studio") await page.goto(`/templates/${slug}`);
    else await openRecording(page);
    const frame = toolFrame(page);
    await frame.getByRole("button", { name: "Record yourself" }).press("Enter");
    await expect(frame.locator("#recording-now")).toBeVisible({
      timeout: 20_000,
    });
    await page.waitForTimeout(1200);
    await frame.locator("#stop-recording").press("Enter");
    await expect(frame.locator("#stop-failed")).toHaveText(
      "Still recording. Press Stop again.",
    );
    await expect(page.getByTestId("media-recording")).toBeVisible();
    await expect(frame.locator("#recording-now")).toBeVisible();
    await page.evaluate(() => {
      (window as unknown as { refuseStops: boolean }).refuseStops = false;
    });
    await frame.locator("#stop-recording").press("Enter");
    await expect(page.getByTestId("media-recording")).toHaveCount(0);
    await expect(frame.locator("#recording-now")).toBeHidden();
  });

const offerLink = (page: Page) =>
  toolRealm(page).evaluate(() => {
    const lab = (
      window as unknown as {
        lab: { media: { offer(o: object): Promise<void> } };
      }
    ).lab;
    const button = document.createElement("button");
    button.id = "test-link";
    button.textContent = "Record the video";
    button.onclick = () =>
      void lab.media.offer({
        open: "link",
        link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      });
    document.body.prepend(button);
  });

/** The microphone, answering only when the test says so; every track it gave is kept. */
async function slowMicrophone(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as {
      micAsked: number;
      micTracks: MediaStreamTrack[];
      allowMic: () => void;
    };
    w.micAsked = 0;
    w.micTracks = [];
    const allowed = new Promise<void>((resolve) => (w.allowMic = resolve));
    const real = MediaDevices.prototype.getUserMedia;
    MediaDevices.prototype.getUserMedia = async function (options) {
      w.micAsked++;
      await allowed;
      const stream = await real.call(this, options);
      w.micTracks.push(...stream.getTracks());
      return stream;
    };
  });
}
const microphone = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as {
      micAsked: number;
      micTracks: MediaStreamTrack[];
    };
    return {
      asked: w.micAsked,
      live: w.micTracks.filter((t) => t.readyState === "live").length,
      given: w.micTracks.length,
    };
  });
const allowMicrophone = (page: Page) =>
  page.evaluate(() => (window as unknown as { allowMic(): void }).allowMic());

test("pressing Record twice while the browser asks makes one recording", async ({
  page,
}) => {
  await slowMicrophone(page);
  const frame = await openRecording(page);
  const record = frame.getByRole("button", { name: "Record yourself" });
  await record.press("Enter");
  await expect.poll(async () => (await microphone(page)).asked).toBe(1);
  await record.press("Enter");
  await page.waitForTimeout(300);
  await allowMicrophone(page);
  await expect(page.getByTestId("media-recording")).toBeVisible();
  expect(await microphone(page)).toEqual({ asked: 1, live: 1, given: 1 });
  await page.waitForTimeout(800);
  await frame.locator("#stop-recording").press("Enter");
  await expect(frame.locator("#file")).toContainText("My recording");
  expect((await microphone(page)).live).toBe(0);
});

test("leaving the tool while the browser asks lets the microphone go", async ({
  page,
}) => {
  await slowMicrophone(page);
  const frame = await openRecording(page);
  await frame.getByRole("button", { name: "Record yourself" }).press("Enter");
  await expect.poll(async () => (await microphone(page)).asked).toBe(1);
  await page
    .getByTestId("media-panel")
    .getByRole("button", { name: "Close" })
    .click();
  await expect(page.getByTestId("media-panel")).toHaveCount(0);
  await allowMicrophone(page);
  await expect.poll(async () => (await microphone(page)).given).toBe(1);
  await expect.poll(async () => (await microphone(page)).live).toBe(0);
});

test("a video link falls back to the microphone where tab sound can't be recorded", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("practice-lab:features", "videoLink");
    // A browser without getDisplayMedia (Safari on a phone, say).
    Object.defineProperty(MediaDevices.prototype, "getDisplayMedia", {
      value: undefined,
      configurable: true,
    });
  });
  const frame = await openRecording(page);
  expect(
    await toolRealm(page).evaluate(
      () =>
        (window as unknown as { lab: { media: { canOpenLink: boolean } } }).lab
          .media.canOpenLink,
    ),
  ).toBe(false);
  await offerLink(page);
  await frame.locator("#test-link").press("Enter");
  const fallback = page.getByTestId("media-link-unavailable");
  await expect(fallback).toContainText("can't record a video's sound");
  await fallback
    .getByRole("button", { name: "Record with the microphone" })
    .click();
  await expect(page.getByTestId("media-recording")).toBeVisible();
  await page.waitForTimeout(1200);
  await page.getByTestId("media-recording-stop").click();
  await expect(frame.locator("#file")).toContainText("My recording");
});

test("a video link records the tab's sound (stubbed capture) and opens it, kept in memory only", async ({
  page,
}) => {
  await mockYouTubePlayer(page);
  await page.addInitScript(() => {
    localStorage.setItem("practice-lab:features", "videoLink");
    (window as unknown as { displayAsked: unknown[] }).displayAsked = [];
    Object.defineProperty(MediaDevices.prototype, "getDisplayMedia", {
      configurable: true,
      value: async (options: unknown) => {
        (window as unknown as { displayAsked: unknown[] }).displayAsked.push(
          options,
        );
        const context = new AudioContext();
        const oscillator = context.createOscillator();
        const out = context.createMediaStreamDestination();
        oscillator.connect(out);
        oscillator.start();
        const canvas = document.createElement("canvas");
        const picture = canvas.captureStream(1).getVideoTracks();
        return new MediaStream([...out.stream.getAudioTracks(), ...picture]);
      },
    });
  });
  const frame = await openRecording(page);
  expect(
    await toolRealm(page).evaluate(
      () =>
        (window as unknown as { lab: { media: { canOpenLink: boolean } } }).lab
          .media.canOpenLink,
    ),
  ).toBe(true);
  await offerLink(page);
  await frame.locator("#test-link").press("Enter");
  const link = page.getByTestId("media-link");
  await expect(link).toContainText("Choose this tab");
  await link.getByTestId("media-link-share").click();
  const recording = page.getByTestId("media-recording");
  await expect(recording).toContainText("Recording the video's sound");
  const asked = await page.evaluate(
    () =>
      (window as unknown as { displayAsked: Record<string, unknown>[] })
        .displayAsked[0],
  );
  expect(asked).toMatchObject({
    preferCurrentTab: true,
    selfBrowserSurface: "include",
    systemAudio: "exclude",
    audio: { suppressLocalAudioPlayback: false, echoCancellation: false },
  });
  await page.waitForTimeout(1500);
  await recording.getByRole("button", { name: "That's enough" }).click();
  await expect(frame.locator("#file")).toHaveText(
    /^YouTube video dQw4w9WgXcQ\./,
  );
  // Held in memory only: nothing was kept as a take.
  const kept = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const open = indexedDB.open("practice-lab-tool-takes", 1);
        open.onupgradeneeded = () =>
          open.result.createObjectStore("takes", { keyPath: "id" });
        open.onsuccess = () => {
          const count = open.result
            .transaction("takes")
            .objectStore("takes")
            .count();
          count.onsuccess = () => resolve(count.result);
        };
      }),
  );
  expect(kept).toBe(0);
});
