/**
 * What the after-deploy check does on each daily-five page: press Play (or Record, or Start), make sure the
 * sound graph really runs, press Stop, make sure it stopped. Each step is something a musician presses.
 */
import type { Frame, Locator, Page } from "@playwright/test";
import type { DailyPage } from "../daily-five";

/** Above this (about -50 dBFS) something is playing; the graph at rest reads exactly zero. */
export const HEARD_PEAK = 0.003;
const STEP_MS = 15_000;
const LOOP_MS = 45_000;

interface Reading {
  peak: number;
  contexts: number;
  running: number;
  media: { playing: boolean; time: number }[];
}

/** Every frame's graph together (the tool's sounds in its frame, the app's players in the page). */
export async function listen(page: Page): Promise<Reading> {
  const readings = await Promise.all(
    page.frames().map((frame) =>
      frame
        .evaluate(() =>
          (
            window as unknown as { __golden?: { read(): Reading } }
          ).__golden?.read(),
        )
        // A frame that is navigating or gone plays nothing.
        .catch(() => undefined),
    ),
  );
  const all: Reading = { peak: 0, contexts: 0, running: 0, media: [] };
  for (const reading of readings) {
    if (!reading) continue;
    all.peak = Math.max(all.peak, reading.peak);
    all.contexts += reading.contexts;
    all.running += reading.running;
    all.media.push(...reading.media);
  }
  return all;
}

/** Waits until something sounds, and answers its peak. */
export async function heard(page: Page, timeout = STEP_MS): Promise<number> {
  const deadline = Date.now() + timeout;
  let last: Reading | undefined;
  while (Date.now() < deadline) {
    last = await listen(page);
    if (last.peak > HEARD_PEAK) return last.peak;
    await page.waitForTimeout(100);
  }
  throw new Error(
    `no sound after Play (${last?.contexts ?? 0} audio graphs, ${last?.running ?? 0} running, peak ${(last?.peak ?? 0).toFixed(4)})`,
  );
}

/** Waits until nothing has sounded for a second. */
export async function quiet(page: Page, timeout = STEP_MS): Promise<void> {
  const deadline = Date.now() + timeout;
  let since: number | null = null;
  while (Date.now() < deadline) {
    const { peak } = await listen(page);
    if (peak > HEARD_PEAK) since = null;
    else {
      since ??= Date.now();
      if (Date.now() - since >= 1000) return;
    }
    await page.waitForTimeout(100);
  }
  throw new Error("still sounding after Stop");
}

/**
 * Waits until a media element is playing and its time moves: a recording plays through the browser's own
 * player (the app builds an audio graph for it only to transpose or filter), so there is no graph to hear.
 */
export async function mediaMoves(page: Page, timeout = STEP_MS): Promise<void> {
  const deadline = Date.now() + timeout;
  let from: number | null = null;
  let last: Reading["media"] = [];
  while (Date.now() < deadline) {
    last = (await listen(page)).media;
    const playing = last.find((m) => m.playing);
    if (!playing) from = null;
    else if (from === null) from = playing.time;
    else if (playing.time - from > 0.5) return;
    await page.waitForTimeout(100);
  }
  throw new Error(
    `the recording didn't play after Play (${last.length} players: ${last.map((m) => `${m.playing ? "playing" : "paused"} at ${m.time.toFixed(2)} s`).join(", ") || "none started"})`,
  );
}

/** Waits until no media element is playing. */
export async function mediaStops(page: Page, timeout = STEP_MS): Promise<void> {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (!(await listen(page)).media.some((m) => m.playing)) return;
    await page.waitForTimeout(100);
  }
  throw new Error("still playing after Stop");
}

/**
 * A tool's frame is resized to fit its content, and a click made just after a button appears can land on the
 * frame and never reach the tool's page (seen on the local build, on a busy machine even after a pause). A
 * person is slower than that. So the check waits a moment, then makes sure the press arrived and presses
 * again only if it did not: a tool that gets a press and ignores it still fails.
 *
 * The same happens after a scroll (16 December, Loop a Passage's Play, about 1 run in 25 on a busy machine,
 * before and after pass 3 H2): Playwright scrolled the app's page to the button and clicked at once, and
 * Chromium delivered the click to the `<iframe>` element on the app's page instead of the tool inside it,
 * sometimes for every retry. A person never clicks in the same moment the page scrolls. So the button is
 * scrolled into view first and both pages draw a couple of frames before the click, and again after a miss.
 */
const SETTLE_MS = 300;
const PRESSES = 3;
type Pressed = Window & { __goldenPressed?: boolean };

/** Resolves after the page has drawn two more frames (or after a second, where it draws none). */
const painted = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 1000);
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

/** A press, with the step named when it can't be made. */
async function press(target: Locator, what: string) {
  const attempt = async () => {
    await target.waitFor({ state: "visible", timeout: STEP_MS });
    await target.scrollIntoViewIfNeeded({ timeout: STEP_MS });
    await target.page().waitForTimeout(SETTLE_MS);
    // Read through the frame: the button itself may be renamed or gone once pressed.
    const handle = await target.elementHandle({ timeout: STEP_MS });
    const frame = (await handle!.ownerFrame())!;
    // Both pages draw the scrolled position, so the click is routed into the tool's frame.
    await target.page().evaluate(painted);
    await frame.evaluate(painted);
    await frame.evaluate(() => {
      const w = window as Pressed;
      w.__goldenPressed = false;
      window.addEventListener("pointerdown", () => (w.__goldenPressed = true), {
        capture: true,
        once: true,
      });
    });
    await target.click({ timeout: STEP_MS });
    return frame.evaluate(() => (window as Pressed).__goldenPressed === true);
  };
  try {
    for (let presses = 1; presses <= PRESSES; presses += 1) {
      if (await attempt()) return;
      console.log(
        `golden path: a press of ${what} never reached the tool (${presses} of ${PRESSES})`,
      );
    }
  } catch (error) {
    throw new Error(`couldn't press ${what}: ${firstLine(error)}`);
  }
  throw new Error(`couldn't press ${what}: the press never reached the tool`);
}
async function shows(target: Locator, what: string, timeout = STEP_MS) {
  await target.waitFor({ state: "visible", timeout }).catch(() => {
    throw new Error(`${what} never showed`);
  });
}
/** The tool SDK's global, as far as the check reads it. */
type ToolWindow = {
  lab: {
    video: {
      state: { loaded: boolean; playing: boolean; time: number };
      play(): Promise<void>;
      pause(): Promise<void>;
    };
  };
};

/** Waits for a test in the tool frame. A function, not a string: the sandbox's policy refuses eval. */
async function holds(
  frame: Frame,
  test: () => boolean,
  what: string,
  timeout = STEP_MS,
) {
  await frame
    .waitForFunction(test, undefined, { timeout, polling: 100 })
    .catch(() => {
      throw new Error(what);
    });
}
export const firstLine = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).split("\n")[0]!;

/** A 4 s 440 Hz mono WAV, the recording the Transcribe check opens. */
export function toneWav(seconds = 4, rate = 22050): Buffer {
  const count = Math.round(seconds * rate);
  const wav = Buffer.alloc(44 + count * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + count * 2, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i += 1)
    wav.writeInt16LE(
      Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 8000),
      44 + i * 2,
    );
  return wav;
}

/** The first public video ever put on YouTube that stays up and embeds: Big Buck Bunny. */
export const CHECK_VIDEO = "https://www.youtube.com/watch?v=aqz-KE-bpKQ";

export interface Outcome {
  /** What was checked, in a few words. */
  did: string;
  /** The loudest sample heard, when the page plays through our own graph. */
  peak?: number;
  /** Something worth saying about a pass. */
  note?: string;
  /** Play and Stop couldn't be checked, and it isn't ours to fail (YouTube not playing). */
  unchecked?: boolean;
}

/** Play and Stop on a tool's one <lab-play-button>. */
async function playAndStop(
  page: Page,
  frame: Frame,
  name: string,
): Promise<Outcome> {
  const button = frame.locator("lab-play-button button").first();
  await press(button, name);
  const peak = await heard(page);
  await shows(
    frame.locator('lab-play-button button[data-playing="true"]').first(),
    "the Stop button",
  );
  await press(button, "Stop");
  await shows(
    frame.locator('lab-play-button button[data-playing="false"]').first(),
    "the Play button again",
  );
  await quiet(page);
  return { did: `${name}, heard it, Stop`, peak };
}

export async function drive(
  id: DailyPage["id"],
  page: Page,
  frame: Frame,
): Promise<Outcome> {
  switch (id) {
    case "metronome":
    case "play-along":
      return playAndStop(page, frame, "Play");

    case "drone":
      return playAndStop(page, frame, "Start drone");

    case "tuner": {
      await press(
        frame.getByRole("button", { name: "Start listening" }),
        "Start listening",
      );
      // The sine standing in for the microphone is A4: the tuner hearing it is its graph running.
      await shows(
        frame
          .locator("lab-tuner .lab-tuner-note strong")
          .filter({ hasText: /^A4$/ }),
        "the note A4 from the test tone",
      );
      await press(
        frame.getByRole("button", { name: "Stop listening" }),
        "Stop listening",
      );
      await shows(
        frame.getByRole("button", { name: "Start listening" }),
        "Start listening again",
      );
      await press(frame.locator("#play"), "Play A4");
      const peak = await heard(page);
      await quiet(page);
      return { did: "listened to A4, Stop, played A4", peak };
    }

    case "transcribe": {
      // One press opens the file chooser (lab.media.offer `open: "file"`).
      const chooser = page.waitForEvent("filechooser", { timeout: STEP_MS });
      // Awaited below; a failed press is the error to report, not this.
      chooser.catch(() => {});
      await press(
        frame.getByRole("button", { name: "Open a recording" }),
        "Open a recording",
      );
      await (
        await chooser
      ).setFiles(
        { name: "golden-path.wav", mimeType: "audio/wav", buffer: toneWav() },
        { timeout: STEP_MS },
      );
      const button = frame.locator("#play");
      await shows(button, "the Play button");
      await press(button, "Play");
      await mediaMoves(page).catch(async (error: unknown) => {
        // What the tool itself shows says why nothing started.
        const says = await frame.locator("body").innerText();
        const status = await frame.locator("#status").textContent();
        throw new Error(
          `${firstLine(error)}; the button reads "${await button.textContent()}", the tool says "${status?.trim() || says.replace(/\s+/g, " ").slice(0, 120)}"`,
        );
      });
      await press(button, "Stop");
      await mediaStops(page);
      return { did: "opened a recording, Play, it moved, Stop" };
    }

    case "looper": {
      // Record with the click: a count-in, then the loop records, closes by itself and stops.
      await press(frame.locator("#pedal"), "Record");
      await heard(page); // the count-in's clicks
      const play = frame.locator("#play");
      await holds(
        frame,
        () =>
          !document.querySelector<HTMLButtonElement>("#play")!.disabled &&
          ["ready", "stopped"].includes(
            document.querySelector<HTMLElement>("#pedal")!.dataset.state ?? "",
          ),
        "the loop never finished recording",
        LOOP_MS,
      );
      await quiet(page);
      await press(play, "Play");
      const peak = await heard(page);
      await press(frame.locator("#stop"), "Stop");
      await quiet(page);
      return { did: "recorded a loop, Play, heard it, Stop", peak };
    }

    case "video-loop": {
      // The video plays in YouTube's own frame: our part is loading its player and driving it.
      await frame.locator("#link").fill(CHECK_VIDEO, { timeout: STEP_MS });
      const player = page.locator('iframe[title="YouTube practice video"]');
      await shows(player, "the YouTube player");
      await holds(
        frame,
        () => (window as unknown as ToolWindow).lab.video.state.loaded,
        "the YouTube player never answered",
        30_000,
      );
      // A player that has only just loaded sometimes ignores the first Play, so press again as a person would.
      let presses = 0;
      let played = false;
      while (!played && presses < 3) {
        presses += 1;
        await frame.evaluate(() =>
          (window as unknown as ToolWindow).lab.video.play(),
        );
        played = await holds(
          frame,
          () => {
            const { state } = (window as unknown as ToolWindow).lab.video;
            return state.playing && state.time > 0.3;
          },
          "not playing",
          6000,
        ).then(
          () => true,
          () => false,
        );
      }
      await frame.evaluate(() =>
        (window as unknown as ToolWindow).lab.video.pause(),
      );
      if (!played)
        return {
          did: "loaded the YouTube player",
          unchecked: true,
          note: "YouTube did not play the video in this browser, so Play and Stop weren't checked",
        };
      await holds(
        frame,
        () => !(window as unknown as ToolWindow).lab.video.state.playing,
        "the video kept playing after pause",
      );
      return {
        did: "loaded the video, Play, it moved, Stop",
        ...(presses > 1
          ? { note: `the video started on Play ${presses}` }
          : {}),
      };
    }
  }
}
